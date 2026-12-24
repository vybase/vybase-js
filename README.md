<p align="center">
  <a href="https://vybase.in/"><img src="https://raw.githubusercontent.com/vybase/.github/main/vybase-icon.png" width="80" height="80" alt="Vybase"></a>
</p>
<p align="center">
  <a href="https://vybase.in/">Website</a> · <a href="https://docs.vybase.in/">Documentation</a> · <a href="https://console.vybase.in/">Console</a> · <a href="https://status.vybase.in/">Status</a>
</p>

# Vybase for JavaScript and TypeScript

Vybase JavaScript SDK: sign-in (email, codes, Google, WhatsApp, 2FA), database (rules, live updates, batches, transactions), storage, functions and email. Works in browsers, React, Next.js and Node.

```bash
npm install https://docs.vybase.in/downloads/vybase-js.tgz
```

```js
import { createClient } from "@vybase/js";

const zyv = createClient("https://api.vybase.in", "pk_…");
```

Use the publishable key (`pk_…`) in browsers and apps. Keep the secret key (`sk_…`) on your server.

Every method returns `{ data, error }`. Branch on `error.code`, not on `message`.

## Auth

```js
const { data, error } = await zyv.auth.signUp({ email, password });
await zyv.auth.signInWithPassword({ email, password });

await zyv.auth.signInWithOtp({ phone: "+919876543210", channel: "whatsapp" });
await zyv.auth.verifyOtp({ phone: "+919876543210", code: "482910" });

await zyv.auth.signInWithOAuth({ provider: "google", redirectTo: location.origin });
await zyv.auth.signInWithHostedPage();

const signedIn = await zyv.auth.signInWithPassword({ email, password });
if (signedIn.data?.mfa?.required === "verify") {
  await zyv.auth.mfa.verify({ token: signedIn.data.mfa.token, code });
}

zyv.auth.onAuthStateChange((event, session) => {});
```

## Database

```js
import { increment } from "@vybase/js";

const { data: created } = await zyv.db.from("todos").insert({
  title: "Buy milk",
  done: false,
});

const { data: rows, nextCursor } = await zyv.db.from("todos").select({
  where: [["done", "eq", false]],
  order: ["created_at", "desc"],
  limit: 20,
});

await zyv.db.from("todos").update(created.id, { done: true });

const sub = zyv.db.from("todos").subscribe((change) => {
  console.log(change.type, change.doc);
});

await zyv.db.from("posts").update(postId, { likes: increment(1) });

await zyv.db.batch()
  .create("likes", { post: postId })
  .update("posts", postId, { likes: increment(1) })
  .commit();

await zyv.db.transaction(async (tx) => {
  const acc = await tx.get("accounts", accountId);
  tx.update("accounts", accountId, { balance: acc.balance - 100 });
});
```

## Storage

```js
await zyv.storage.from("avatars").upload(`${user.id}/me.png`, file, { upsert: true });

const thumb = zyv.storage.from("avatars").getPublicUrl(`${user.id}/me.png`, {
  width: 256,
  projectId: "prj_…",
});

const { data: signed } = await zyv.storage.from("docs").createSignedUrl(`${user.id}/invoice.pdf`, 3600);
```

## Functions

```js
const { data, error } = await zyv.functions.invoke("hello", { body: { name: "Asha" } });
await zyv.functions.invoke("monthly-report", { body: { month: "2026-11" }, background: true });
```

## Email

Email needs the secret key. Call it from your server or a Vybase Function.

```js
const server = createClient("https://api.vybase.in", process.env.VYBASE_SECRET_KEY);

await server.email.send({
  to: "asha@example.com",
  subject: "Welcome!",
  html: "<p>Hi Asha</p>",
  text: "Hi Asha",
});
```

## Also included

The same client covers SQL (`zyv.sql.from(...)`), realtime channels, GraphQL, queues, workflows, push, remote config, analytics, calls, and AI.

Full reference: [docs.vybase.in](https://docs.vybase.in/) · [vybase.in/llms.txt](https://vybase.in/llms.txt) · [api.vybase.in/llms.txt](https://api.vybase.in/llms.txt)

[Download checksums](https://docs.vybase.in/downloads/SHA256SUMS) · [Documentation](https://docs.vybase.in/) · [MIT license](LICENSE)
