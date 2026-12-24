/**
 * Vybase Calls (MASTER_PLAN item 27): voice and video calls between your app's signed-in users.
 *
 * Ready-made call screen (ringing, incoming call, in-call controls), one line:
 *   zyv.calls.mountUI();                                  // once, after sign-in: incoming calls ring on screen
 *   await zyv.calls.start({ to: userId, video: true });   // call someone; the screen opens by itself
 *
 * Your own screen:
 *   const { data: call } = await zyv.calls.start({ to: userId, video: true });
 *   call.on("remoteStream", (s) => (remoteVideo.srcObject = s));
 *   call.on("ended", ({ reason }) => close());
 *   zyv.calls.onIncoming(async (inc) => { const { data: call } = await inc.accept(); ... ; inc.decline() });
 *   call.mute(true); call.camera(false); call.hangUp();
 *
 * Low level (your own WebRTC code): zyv.calls.iceServers() gives STUN + relay servers (6 hours), and
 * zyv.calls.signal(callId, "offer", sdp) / zyv.calls.onEvent(fn) pass connection details between the two sides.
 */
import type { Result } from "./index.js";
type Raw = <T>(method: string, path: string, body?: BodyInit, contentType?: string) => Promise<Result<T>>;
interface Ctx {
    raw: Raw;
    channel(name: string): {
        on(kind: "broadcast", event: string, fn: (p: any) => void): unknown;
        subscribe(): Promise<void>;
        unsubscribe(): void;
    };
    userId(): Promise<string | null>;
    onAuthChange(fn: () => void): void;
}
export interface IceServer {
    urls: string | string[];
    username?: string;
    credential?: string;
}
export interface CallInfo {
    id: string;
    from: string;
    to: string;
    video: boolean;
    status: "ringing" | "active" | "ended";
    end_reason: string | null;
    data: Record<string, unknown> | null;
    created_at: string;
    answered_at: string | null;
    ended_at: string | null;
    duration_s: number;
}
export interface Caller {
    id: string;
    name: string;
    avatar: string | null;
}
export type CallEvent = {
    type: "ring";
    call: CallInfo;
    caller: Caller;
} | {
    type: "accepted" | "declined" | "cancelled" | "missed" | "ended";
    call: CallInfo;
    reason?: string;
} | {
    type: "signal";
    call_id: string;
    signal: "offer" | "answer" | "candidate" | "renegotiate";
    payload: any;
    from: string;
};
type CallEvents = {
    state: CallState;
    accepted: CallInfo;
    connected: void;
    ended: {
        reason: string;
    };
    localStream: MediaStream;
    remoteStream: MediaStream;
    reconnecting: void;
};
export type CallState = "ringing" | "connecting" | "connected" | "reconnecting" | "ended";
export interface Call {
    readonly id: string;
    readonly video: boolean;
    /** You started it (true) or answered it (false). */
    readonly outgoing: boolean;
    /** The other person's user id. */
    readonly peer: string;
    readonly info: CallInfo;
    state: CallState;
    localStream: MediaStream | null;
    remoteStream: MediaStream | null;
    /** When the call connected (for a timer). */
    connectedAt: number | null;
    on<K extends keyof CallEvents>(event: K, fn: (v: CallEvents[K]) => void): () => void;
    /** Mutes (true) or unmutes your microphone. */
    mute(on: boolean): void;
    /** Turns your camera off (false) or on. */
    camera(on: boolean): void;
    /** Front ↔ back camera on phones. */
    flipCamera(): Promise<void>;
    hangUp(): Promise<Result<CallInfo>>;
}
export interface IncomingCall {
    call: CallInfo;
    caller: Caller;
    /** Answers: asks for the microphone (and camera for a video call). */
    accept(opts: {
        video?: boolean;
    }): Promise<Result<Call>>;
    decline(): Promise<Result<CallInfo>>;
}
export type Calls = ReturnType<typeof createCalls> & {
    mountUI(opts: import("./call-ui.js").CallUIOptions): () => void;
};

const json = (v: unknown) => JSON.stringify(v);
const hasRtc = () => typeof RTCPeerConnection !== "undefined";
export function createCalls(ctx: Ctx) {
    const started = new Set<any>();
    const active = new Map<any, any>();
    const incoming = new Set<any>();
    const raw = new Set<any>();
    const ringing = new Map<any, any>();
    let live: any = null;
    /** Listens on the signed-in user's own channel while anyone needs call events. */
    async function follow() {
        const uid = await ctx.userId();
        if (live && live.uid === uid)
            return live.ch.subscribe();
        live?.ch.unsubscribe();
        live = null;
        if (!uid)
            return;
        const ch = ctx.channel(`user-${uid}`);
        ch.on("broadcast", "vybase:call", (e: any) => dispatch(e));
        live = { uid, ch };
        await ch.subscribe();
    }
    ctx.onAuthChange(() => {
        if (live || incoming.size || raw.size)
            void follow();
    });
    function dispatch(e: any) {
        for (const fn of raw)
            fn(e);
        if (e.type === "ring") {
            const inc = {
                call: e.call,
                caller: e.caller,
                accept: (opts: any) => answer(e.call, opts),
                decline: async () => {
                    ringing.delete(e.call.id);
                    return post(`/v1/calls/${e.call.id}/decline`);
                },
            };
            ringing.set(e.call.id, inc);
            for (const fn of incoming)
                fn(inc);
            return;
        }
        const id = e.type === "signal" ? e.call_id : e.call.id;
        const c = active.get(id);
        if (e.type !== "signal" && e.type !== "accepted") {
            ringing.delete(id);
            for (const fn of endedRing)
                fn(id, e.type);
        }
        if (c)
            void c.handle(e);
    }
    const endedRing = new Set<any>();
    async function post(path: any, body?: any) {
        const r = await ctx.raw<any>("POST", path, body === undefined ? undefined : json(body), "application/json");
        return r.error ? r : { data: r.data.call, error: null };
    }
    async function media(video: any) {
        if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia)
            return null;
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false });
    }
    class CallImpl {
        info: any;
        outgoing: any;
        state: any = "ringing";
        localStream: any = null;
        remoteStream: any = null;
        connectedAt: any = null;
        pc: any = null;
        ice: any[] = [];
        pending: any[] = [];
        fns = new Map<any, any>();
        facing = "user";
        constructor(info: any, outgoing: any) {
            this.info = info;
            this.outgoing = outgoing;
        }
        get id() {
            return this.info.id;
        }
        get video() {
            return this.info.video;
        }
        get peer() {
            return this.outgoing ? this.info.to : this.info.from;
        }
        on(event: any, fn: any) {
            if (!this.fns.has(event))
                this.fns.set(event, new Set());
            this.fns.get(event).add(fn);
            return () => void this.fns.get(event)?.delete(fn);
        }
        emit(event: any, v?: any) {
            for (const fn of this.fns.get(event) ?? [])
                fn(v);
        }
        setState(s: any) {
            if (this.state === s || this.state === "ended")
                return;
            this.state = s;
            this.emit("state", s);
        }
        async open(ice: any, stream: any) {
            this.ice = ice;
            this.localStream = stream;
            if (stream)
                this.emit("localStream", stream);
            if (!hasRtc())
                return;
            const pc = new RTCPeerConnection({ iceServers: ice });
            this.pc = pc;
            for (const t of stream?.getTracks() ?? [])
                pc.addTrack(t, stream);
            pc.onicecandidate = (ev: any) => {
                if (ev.candidate)
                    void ctx.raw("POST", `/v1/calls/${this.id}/signal`, json({ type: "candidate", payload: ev.candidate.toJSON() }), "application/json");
            };
            pc.ontrack = (ev: any) => {
                const s = ev.streams[0] ?? new MediaStream([ev.track]);
                if (this.remoteStream !== s) {
                    this.remoteStream = s;
                    this.emit("remoteStream", s);
                }
            };
            pc.onconnectionstatechange = () => {
                const st = pc.connectionState;
                if (st === "connected") {
                    if (!this.connectedAt)
                        this.connectedAt = Date.now();
                    this.setState("connected");
                    this.emit("connected");
                }
                else if (st === "disconnected") {
                    this.setState("reconnecting");
                    this.emit("reconnecting");
                }
                else if (st === "failed") {
                    // Try once more through the relay before giving up.
                    pc.restartIce?.();
                    if (this.outgoing)
                        void this.offer(true);
                }
            };
        }
        async offer(restart: any = false) {
            if (!this.pc)
                return;
            const o = await this.pc.createOffer({ iceRestart: restart });
            await this.pc.setLocalDescription(o);
            await ctx.raw("POST", `/v1/calls/${this.id}/signal`, json({ type: "offer", payload: { type: o.type, sdp: o.sdp } }), "application/json");
        }
        async handle(e: any) {
            if (e.type === "accepted") {
                this.info = e.call;
                this.setState("connecting");
                this.emit("accepted", e.call);
                if (!hasRtc())
                    this.connectedAt = Date.now();
                await this.offer();
                return;
            }
            if (e.type === "signal") {
                const pc = this.pc;
                if (!pc)
                    return;
                if (e.signal === "offer") {
                    await pc.setRemoteDescription(e.payload);
                    await this.flush();
                    const a = await pc.createAnswer();
                    await pc.setLocalDescription(a);
                    await ctx.raw("POST", `/v1/calls/${this.id}/signal`, json({ type: "answer", payload: { type: a.type, sdp: a.sdp } }), "application/json");
                }
                else if (e.signal === "answer") {
                    await pc.setRemoteDescription(e.payload);
                    await this.flush();
                }
                else if (e.signal === "candidate") {
                    if (pc.remoteDescription)
                        await pc.addIceCandidate(e.payload).catch(() => { });
                    else
                        this.pending.push(e.payload);
                }
                else if (e.signal === "renegotiate" && this.outgoing) {
                    await this.offer();
                }
                return;
            }
            this.info = e.call;
            this.close(("reason" in e && e.reason) || e.type);
        }
        async flush() {
            for (const c of this.pending.splice(0))
                await this.pc?.addIceCandidate(c).catch(() => { });
        }
        close(reason: any) {
            if (this.state === "ended")
                return;
            this.pc?.close();
            for (const t of this.localStream?.getTracks() ?? [])
                t.stop();
            active.delete(this.id);
            this.state = "ended";
            this.emit("state", "ended");
            this.emit("ended", { reason });
        }
        mute(on: any) {
            for (const t of this.localStream?.getAudioTracks() ?? [])
                t.enabled = !on;
        }
        camera(on: any) {
            for (const t of this.localStream?.getVideoTracks() ?? [])
                t.enabled = on;
        }
        async flipCamera() {
            if (!this.video || typeof navigator === "undefined")
                return;
            this.facing = this.facing === "user" ? "environment" : "user";
            const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing } });
            const track = s.getVideoTracks()[0];
            if (!track)
                return;
            const sender = this.pc?.getSenders().find((x: any) => x.track?.kind === "video");
            await sender?.replaceTrack(track);
            const old = this.localStream?.getVideoTracks()[0];
            if (old && this.localStream) {
                this.localStream.removeTrack(old);
                old.stop();
                this.localStream.addTrack(track);
                this.emit("localStream", this.localStream);
            }
        }
        async hangUp() {
            const r = await post(`/v1/calls/${this.id}/end`);
            this.close(this.state === "ringing" ? "cancelled" : "hung_up");
            return r;
        }
    }
    async function answer(info: any, opts: any = {}) {
        await follow();
        let stream = null;
        try {
            stream = await media(opts.video ?? info.video);
        }
        catch {
            return { data: null, error: { code: "call_media_denied", message: "Allow the microphone (and camera) to answer.", status: 0 } };
        }
        const r = await ctx.raw<any>("POST", `/v1/calls/${info.id}/accept`);
        if (r.error) {
            for (const t of stream?.getTracks() ?? [])
                t.stop();
            return r;
        }
        ringing.delete(info.id);
        const c = new CallImpl(r.data.call, false);
        active.set(c.id, c);
        await c.open(r.data.ice_servers, stream);
        c.setState("connecting");
        if (!hasRtc())
            c.connectedAt = Date.now();
        return { data: c, error: null };
    }
    return {
        /** Calls a user of your app. Opens the microphone (and camera for video) first. */
        async start(o: any) {
            await follow();
            let stream = null;
            try {
                stream = await media(!!o.video);
            }
            catch {
                return { data: null, error: { code: "call_media_denied", message: "Allow the microphone (and camera) to call.", status: 0 } };
            }
            const r = await ctx.raw<any>("POST", "/v1/calls", json({ to: o.to, video: !!o.video, data: o.data }), "application/json");
            if (r.error) {
                for (const t of stream?.getTracks() ?? [])
                    t.stop();
                return r;
            }
            const c = new CallImpl(r.data.call, true);
            active.set(c.id, c);
            await c.open(r.data.ice_servers, stream);
            for (const fn of started)
                fn(c);
            return { data: c, error: null };
        },
        /** Someone is calling (while your app is open). Returns a function to stop listening. */
        onIncoming(fn: any) {
            incoming.add(fn);
            void follow();
            return () => void incoming.delete(fn);
        },
        /** Calls still ringing for you. */
        ringing: () => [...ringing.values()],
        /** The calls in progress on this device. */
        active: () => [...active.values()],
        /** Your recent calls (both directions). */
        async history() {
            const r = await ctx.raw<any>("GET", "/v1/calls");
            return r.error ? r : { data: r.data.calls, error: null };
        },
        /** Low level: STUN and relay servers for your own WebRTC code (they last 6 hours). */
        async iceServers() {
            const r = await ctx.raw<any>("POST", "/v1/calls/ice");
            return r.error ? r : { data: { iceServers: r.data.ice_servers, ttl: r.data.ttl }, error: null };
        },
        /** Low level: sends an offer, answer or candidate to the other side of a call. */
        signal: (callId: any, type: any, payload: any) => ctx.raw<{ ok: true }>("POST", `/v1/calls/${encodeURIComponent(callId)}/signal`, json({ type, payload }), "application/json"),
        /** Low level: every call event for this user (ring, accepted, signal, ended …). */
        onEvent(fn: any) {
            raw.add(fn);
            void follow();
            return () => void raw.delete(fn);
        },
        /** For the call screen: a call you started from anywhere in the app. */
        onStarted(fn: any) {
            started.add(fn);
            return () => void started.delete(fn);
        },
        /** For the call screen: a ringing call stopped (cancelled, missed, answered elsewhere). */
        onRingEnded(fn: any) {
            endedRing.add(fn);
            return () => void endedRing.delete(fn);
        },
        /** Waits until this device is listening for calls (tests, or before showing "online"). */
        ready: () => follow(),
    };
}
