/**
 * The ready-made call screen for Vybase Calls: incoming ring, outgoing "Calling…", the call itself (video full screen
 * with your own picture in a corner, or a voice screen), and the controls. Plain DOM, so it works with React, Vue,
 * Svelte or no framework: zyv.calls.mountUI() once; it returns a function that removes it.
 */
import type { Call, CallInfo, IncomingCall } from "./calls.js";
export interface CallUIOptions {
    /** Name and photo of a user of your app (for the person you call; incoming calls bring the caller's own). */
    nameOf?: (userId: string) => Promise<{
        name: string;
        avatar?: string | null;
    } | null> | {
        name: string;
        avatar?: string | null;
    } | null;
    /** Play a ringtone and a ringback tone (default true). */
    sounds?: boolean;
    /** Accent colour of the screen (default Vybase blue). */
    accent?: string;
}
interface CallsApi {
    onIncoming(fn: (c: IncomingCall) => void): () => void;
    onStarted(fn: (c: Call) => void): () => void;
    onRingEnded(fn: (id: string, why: string) => void): () => void;
}
export type { CallInfo };

const I = {
    phone: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/>',
    end: '<path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85a1 1 0 0 1-1.4-.02L.29 13.08a1 1 0 0 1 0-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67a1 1 0 0 1 0 1.41l-2.48 2.48a1 1 0 0 1-1.4.02 11.3 11.3 0 0 0-2.67-1.85 1 1 0 0 1-.56-.9v-3.1A15 15 0 0 0 12 9z" fill="currentColor"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    micOff: '<rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    cam: '<rect x="2" y="6" width="14" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 10.5 22 7v10l-6-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    camOff: '<rect x="2" y="6" width="14" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 10.5 22 7v10l-6-3.5M2 3l19 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    flip: '<path d="M4 8V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2M16 8l4 0 0-4M8 16l-4 0 0 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="3" fill="currentColor"/><path d="M16 10.5 22 7v10l-6-3.5z" fill="currentColor"/>',
};
const icon = (p: string, s: any = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const CSS = (accent: string) => `
.vbc{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:space-between;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif;color:#fff;overflow:hidden;
  background:radial-gradient(120% 80% at 50% 0%,#1d3a8a 0%,#0d1633 45%,#05070f 100%);animation:vbc-in .28s ease-out}
@keyframes vbc-in{from{opacity:0;transform:scale(1.02)}to{opacity:1;transform:none}}
.vbc *{box-sizing:border-box}
.vbc-bgvid,.vbc-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000}
.vbc-bgvid{filter:blur(18px) brightness(.45);transform:scale(1.1) scaleX(-1)}
.vbc-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.45) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,0) 62%,rgba(0,0,0,.6) 100%);pointer-events:none}
.vbc-top{position:relative;width:100%;padding:max(28px,env(safe-area-inset-top)) 24px 0;text-align:center}
.vbc-badge{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.12);
  backdrop-filter:blur(10px);font-size:13px;letter-spacing:.02em;color:rgba(255,255,255,.88)}
.vbc-dot{width:8px;height:8px;border-radius:50%;background:#34d399;box-shadow:0 0 0 0 rgba(52,211,153,.6);animation:vbc-blink 1.6s infinite}
@keyframes vbc-blink{0%{box-shadow:0 0 0 0 rgba(52,211,153,.6)}70%{box-shadow:0 0 0 8px rgba(52,211,153,0)}100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}}
.vbc-mid{position:relative;display:flex;flex-direction:column;align-items:center;gap:18px;padding:0 24px;text-align:center}
.vbc-avwrap{position:relative;width:148px;height:148px;display:grid;place-items:center}
.vbc-ring{position:absolute;inset:0;border-radius:50%;border:2px solid ${accent};opacity:0;animation:vbc-pulse 2.4s cubic-bezier(.2,.6,.3,1) infinite}
.vbc-ring:nth-child(2){animation-delay:.8s}.vbc-ring:nth-child(3){animation-delay:1.6s}
@keyframes vbc-pulse{0%{transform:scale(.85);opacity:.75}100%{transform:scale(1.9);opacity:0}}
.vbc-av{position:relative;width:132px;height:132px;border-radius:50%;display:grid;place-items:center;font-size:52px;font-weight:600;
  background:linear-gradient(135deg,${accent},#7c3aed);box-shadow:0 20px 60px rgba(10,92,255,.45),inset 0 0 0 4px rgba(255,255,255,.14);
  background-size:cover;background-position:center;overflow:hidden}
.vbc-name{font-size:30px;font-weight:650;letter-spacing:-.01em;margin:4px 0 0;text-shadow:0 2px 12px rgba(0,0,0,.35)}
.vbc-sub{font-size:16px;color:rgba(255,255,255,.72);display:flex;align-items:center;gap:8px}
.vbc-sub svg{opacity:.85}
.vbc-wave{display:flex;gap:4px;height:22px;align-items:center}
.vbc-wave i{display:block;width:4px;border-radius:2px;background:rgba(255,255,255,.85);animation:vbc-w 1s ease-in-out infinite}
.vbc-wave i:nth-child(2){animation-delay:.15s}.vbc-wave i:nth-child(3){animation-delay:.3s}.vbc-wave i:nth-child(4){animation-delay:.45s}.vbc-wave i:nth-child(5){animation-delay:.6s}
@keyframes vbc-w{0%,100%{height:6px}50%{height:22px}}
.vbc-bottom{position:relative;width:100%;padding:0 24px max(36px,env(safe-area-inset-bottom));display:flex;justify-content:center}
.vbc-pair{display:flex;gap:min(28vw,120px)}
.vbc-act{display:flex;flex-direction:column;align-items:center;gap:10px;font-size:13px;color:rgba(255,255,255,.85)}
.vbc-btn{width:68px;height:68px;border-radius:50%;border:0;display:grid;place-items:center;color:#fff;cursor:pointer;
  transition:transform .15s,background .15s,box-shadow .15s;-webkit-tap-highlight-color:transparent}
.vbc-btn:hover{transform:translateY(-2px)}.vbc-btn:active{transform:scale(.94)}
.vbc-btn:focus-visible{outline:3px solid rgba(255,255,255,.8);outline-offset:3px}
.vbc-red{background:#ef4444;box-shadow:0 10px 30px rgba(239,68,68,.45)}.vbc-red:hover{background:#f05252}
.vbc-green{background:#22c55e;box-shadow:0 10px 30px rgba(34,197,94,.45);animation:vbc-bounce 1.4s ease-in-out infinite}
.vbc-green:hover{background:#2bd168}
.vbc-red svg{transform:rotate(0)}
@keyframes vbc-bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.vbc-bar{display:flex;align-items:center;gap:14px;padding:12px;border-radius:999px;background:rgba(20,24,38,.55);
  backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);box-shadow:0 12px 40px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.08)}
.vbc-glass{width:56px;height:56px;background:rgba(255,255,255,.14)}.vbc-glass:hover{background:rgba(255,255,255,.22)}
.vbc-glass.off{background:#fff;color:#0b0b0f}
.vbc-bar .vbc-red{width:64px;height:56px;border-radius:28px}
.vbc-local{position:absolute;top:max(84px,calc(env(safe-area-inset-top) + 64px));right:16px;width:min(28vw,180px);aspect-ratio:3/4;object-fit:cover;
  border-radius:18px;background:#111;box-shadow:0 14px 40px rgba(0,0,0,.45),0 0 0 2px rgba(255,255,255,.18);transform:scaleX(-1);cursor:grab;touch-action:none;z-index:2}
.vbc-local.back{transform:none}
.vbc-hide{display:none!important}
.vbc-toast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:14px 22px;border-radius:14px;background:rgba(0,0,0,.55);
  backdrop-filter:blur(12px);font-size:17px;font-weight:600}
@media (prefers-reduced-motion:reduce){.vbc,.vbc-ring,.vbc-green,.vbc-wave i,.vbc-dot{animation:none!important}}
`;
const initials = (n: string) => n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w: any) => w[0].toUpperCase())
    .join("") || "?";
const esc = (s: string) => s.replace(/[&<>"']/g, (c: any) => `&#${c.charCodeAt(0)};`);
const clock = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h ? `${h}:` : ""}${h ? String(m).padStart(2, "0") : m}:${String(s % 60).padStart(2, "0")}`;
};
/** Tones made in the browser: a soft two-note ringtone, and the ringback you hear while it rings for them. */
function tone(kind: "ring" | "back") {
    const AC = globalThis.AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!AC)
        return () => { };
    const ac = new AC();
    let stop = false;
    const beep = (f: any, at: any, len: any, vol: any) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(vol, at + 0.03);
        g.gain.setValueAtTime(vol, at + len - 0.05);
        g.gain.linearRampToValueAtTime(0, at + len);
        o.connect(g).connect(ac.destination);
        o.start(at);
        o.stop(at + len);
    };
    const loop = () => {
        if (stop)
            return;
        const t = ac.currentTime + 0.05;
        if (kind === "ring") {
            [0, 0.22, 0.44].forEach((d: any, i: any) => beep(i % 2 ? 784 : 988, t + d, 0.2, 0.12));
            [1.1, 1.32, 1.54].forEach((d: any, i: any) => beep(i % 2 ? 784 : 988, t + d, 0.2, 0.12));
        }
        else {
            beep(440, t, 1.2, 0.05);
            beep(480, t, 1.2, 0.05);
        }
        setTimeout(loop, kind === "ring" ? 3000 : 4000);
    };
    void ac.resume().catch(() => { });
    loop();
    return () => {
        stop = true;
        void ac.close().catch(() => { });
    };
}
export function mountCallUI(calls: CallsApi, opts: CallUIOptions = {}) {
    if (typeof document === "undefined")
        return () => { };
    const accent = opts.accent ?? "#0a5cff";
    const style = document.createElement("style");
    style.textContent = CSS(accent);
    document.head.appendChild(style);
    let root: any = null;
    let stopSound: any = null;
    let timer: any = null;
    let showing: any = null;
    const sound = (k: any) => {
        stopSound?.();
        stopSound = k && opts.sounds !== false ? tone(k) : null;
    };
    const close = () => {
        sound(null);
        if (timer)
            clearInterval(timer);
        timer = null;
        root?.remove();
        root = null;
        showing = null;
    };
    const shell = () => {
        close();
        root = document.createElement("div");
        root.className = "vbc";
        root.setAttribute("role", "dialog");
        root.setAttribute("aria-modal", "true");
        document.body.appendChild(root);
        return root;
    };
    const avatar = (who: any) => who.avatar ? `<div class="vbc-av" style="background-image:url('${esc(who.avatar)}')"></div>` : `<div class="vbc-av">${esc(initials(who.name))}</div>`;
    const whoIs = async (id: any, fallback: any) => {
        const given = typeof fallback === "string" && fallback ? { name: fallback } : null;
        return given ?? (await Promise.resolve(opts.nameOf?.(id)).catch(() => null)) ?? { name: "Vybase user", avatar: null };
    };
    /** Incoming: pulsing rings, the caller, accept and decline. */
    const offIncoming = calls.onIncoming((inc: any) => {
        if (root) {
            void inc.decline();
            return;
        }
        const el = shell();
        showing = inc.call.id;
        const c = inc.caller;
        el.innerHTML = `
      <div class="vbc-top"><span class="vbc-badge">${inc.call.video ? icon(I.video, 14) : icon(I.phone, 14)} ${inc.call.video ? "Video call" : "Voice call"}</span></div>
      <div class="vbc-mid">
        <div class="vbc-avwrap"><span class="vbc-ring"></span><span class="vbc-ring"></span><span class="vbc-ring"></span>${avatar(c)}</div>
        <h2 class="vbc-name">${esc(c.name)}</h2>
        <div class="vbc-sub">is calling you…</div>
      </div>
      <div class="vbc-bottom"><div class="vbc-pair">
        <div class="vbc-act"><button class="vbc-btn vbc-red" data-a="no" aria-label="Decline">${icon(I.end)}</button>Decline</div>
        <div class="vbc-act"><button class="vbc-btn vbc-green" data-a="yes" aria-label="Accept">${inc.call.video ? icon(I.video) : icon(I.phone)}</button>Accept</div>
      </div></div>`;
        sound("ring");
        (el.querySelector('[data-a="no"]') as any).onclick = () => {
            void inc.decline();
            close();
        };
        (el.querySelector('[data-a="yes"]') as any).onclick = async () => {
            sound(null);
            const r = await inc.accept();
            if (r.error || !r.data)
                return flash(r.error?.message ?? "Couldn't answer.");
            inCall(r.data, c);
        };
    });
    const offRingEnded = calls.onRingEnded((id: any, why: any) => {
        if (showing === id && root && !root.dataset.call)
            flash(why === "missed" ? "Missed call" : "Call ended");
    });
    /** Outgoing: your own camera blurred behind, "Calling…", hang up. */
    const offStarted = calls.onStarted(async (call: any) => {
        const who = await whoIs(call.peer, call.info.data?.callee_name);
        const el = shell();
        showing = call.id;
        el.dataset.call = call.id;
        el.innerHTML = `
      ${call.video ? '<video class="vbc-bgvid" autoplay playsinline muted></video><div class="vbc-shade"></div>' : ""}
      <div class="vbc-top"><span class="vbc-badge">${call.video ? icon(I.video, 14) : icon(I.phone, 14)} ${call.video ? "Video call" : "Voice call"}</span></div>
      <div class="vbc-mid">
        <div class="vbc-avwrap"><span class="vbc-ring"></span><span class="vbc-ring"></span>${avatar(who)}</div>
        <h2 class="vbc-name">${esc(who.name)}</h2>
        <div class="vbc-sub" data-s>Calling…</div>
      </div>
      <div class="vbc-bottom"><div class="vbc-act"><button class="vbc-btn vbc-red" data-a="end" aria-label="Cancel call">${icon(I.end)}</button>Cancel</div></div>`;
        const bg = (el.querySelector(".vbc-bgvid") as any);
        if (bg && call.localStream)
            bg.srcObject = call.localStream;
        sound("back");
        (el.querySelector('[data-a="end"]') as any).onclick = () => void call.hangUp();
        call.on("accepted", () => inCall(call, who));
        call.on("ended", ({ reason }: any) => {
            if (showing === call.id && !root?.dataset.live)
                flash(reason === "declined" ? `${who.name} is busy` : reason === "missed" ? "No answer" : "Call ended");
        });
    });
    /** The call: remote video full screen (or a voice screen), your picture in a corner, a timer and controls. */
    function inCall(call: any, who: any) {
        sound(null);
        const el = shell();
        showing = call.id;
        el.dataset.call = call.id;
        el.dataset.live = "1";
        el.innerHTML = `
      ${call.video ? '<video class="vbc-remote" autoplay playsinline></video><div class="vbc-shade"></div><video class="vbc-local" autoplay playsinline muted></video>' : '<audio class="vbc-hide" autoplay></audio>'}
      <div class="vbc-top"><span class="vbc-badge"><span class="vbc-dot"></span><span data-t>Connecting…</span></span>
        ${call.video ? `<div style="margin-top:10px;font-weight:600;font-size:17px;text-shadow:0 1px 8px rgba(0,0,0,.5)">${esc(who.name)}</div>` : ""}</div>
      ${call.video
            ? '<div class="vbc-mid"></div>'
            : `<div class="vbc-mid">${avatar(who)}<h2 class="vbc-name">${esc(who.name)}</h2><div class="vbc-wave"><i></i><i></i><i></i><i></i><i></i></div></div>`}
      <div class="vbc-bottom"><div class="vbc-bar">
        <button class="vbc-btn vbc-glass" data-a="mic" aria-label="Mute" aria-pressed="false">${icon(I.mic, 24)}</button>
        ${call.video ? `<button class="vbc-btn vbc-glass" data-a="cam" aria-label="Camera off" aria-pressed="false">${icon(I.cam, 24)}</button><button class="vbc-btn vbc-glass" data-a="flip" aria-label="Switch camera">${icon(I.flip, 24)}</button>` : ""}
        <button class="vbc-btn vbc-red" data-a="end" aria-label="End call">${icon(I.end, 26)}</button>
      </div></div>`;
        const remote = (el.querySelector(".vbc-remote, audio") as any);
        const local = (el.querySelector(".vbc-local") as any);
        const t = (el.querySelector("[data-t]") as any);
        if (remote && call.remoteStream)
            remote.srcObject = call.remoteStream;
        if (local && call.localStream)
            local.srcObject = call.localStream;
        call.on("remoteStream", (s: any) => remote && (remote.srcObject = s));
        call.on("localStream", (s: any) => local && (local.srcObject = s));
        const tick = () => {
            t!.textContent = call.state === "reconnecting" ? "Reconnecting…" : call.connectedAt ? clock(Date.now() - call.connectedAt) : "Connecting…";
        };
        tick();
        timer = setInterval(tick, 500);
        let muted = false;
        let camOff = false;
        const btn = (a: any) => (el.querySelector(`[data-a="${a}"]`) as any);
        btn("mic").onclick = () => {
            muted = !muted;
            call.mute(muted);
            btn("mic").classList.toggle("off", muted);
            btn("mic").setAttribute("aria-pressed", String(muted));
            btn("mic").innerHTML = icon(muted ? I.micOff : I.mic, 24);
        };
        if (btn("cam"))
            btn("cam").onclick = () => {
                camOff = !camOff;
                call.camera(!camOff);
                btn("cam").classList.toggle("off", camOff);
                btn("cam").setAttribute("aria-pressed", String(camOff));
                btn("cam").innerHTML = icon(camOff ? I.camOff : I.cam, 24);
                local?.classList.toggle("vbc-hide", camOff);
            };
        if (btn("flip"))
            btn("flip").onclick = () => {
                void call.flipCamera();
                local?.classList.toggle("back");
            };
        btn("end").onclick = () => void call.hangUp();
        call.on("ended", () => {
            const took = call.connectedAt ? ` · ${clock(Date.now() - call.connectedAt)}` : "";
            flash(`Call ended${took}`);
        });
        // Drag your own picture to any corner.
        if (local) {
            let start: any = null;
            local.onpointerdown = (e: any) => {
                const r = local.getBoundingClientRect();
                start = { x: e.clientX, y: e.clientY, l: r.left, t: r.top };
                local.setPointerCapture(e.pointerId);
            };
            local.onpointermove = (e: any) => {
                if (!start)
                    return;
                local.style.left = `${start.l + e.clientX - start.x}px`;
                local.style.top = `${start.t + e.clientY - start.y}px`;
                local.style.right = "auto";
            };
            local.onpointerup = () => {
                if (!start)
                    return;
                start = null;
                const r = local.getBoundingClientRect();
                const left = r.left + r.width / 2 < innerWidth / 2;
                local.style.left = left ? "16px" : "auto";
                local.style.right = left ? "auto" : "16px";
            };
        }
    }
    function flash(text: any) {
        sound(null);
        if (!root)
            return;
        if (timer)
            clearInterval(timer);
        const box = document.createElement("div");
        box.className = "vbc-toast";
        box.textContent = text;
        root.querySelectorAll(".vbc-bottom, .vbc-local").forEach((n: any) => n.remove());
        root.appendChild(box);
        const mine = root;
        setTimeout(() => mine === root && close(), 1600);
    }
    return () => {
        offIncoming();
        offStarted();
        offRingEnded();
        close();
        style.remove();
    };
}
