<p align="center">
  <a href="https://vybase.in/"><img src="https://raw.githubusercontent.com/vybase/.github/main/vybase-icon.png" width="80" height="80" alt="Vybase"></a>
</p>
<p align="center">
  <a href="https://vybase.in/">Website</a> · <a href="https://docs.vybase.in/">Documentation</a> · <a href="https://console.vybase.in/">Console</a> · <a href="https://status.vybase.in/">Status</a>
</p>

# Vybase for JavaScript and TypeScript

Sign users in, manage sessions and listen for authentication changes in your app.

```bash
npm install https://docs.vybase.in/downloads/vybase-js.tgz
```

```js
import { createClient } from "@vybase/js";
const zyv = createClient("https://api.vybase.in", "pk_…");

const { data, error } = await zyv.auth.signUp({ email, password });
await zyv.auth.signInWithOtp({ phone: "+923001234567", channel: "whatsapp" });
await zyv.auth.signInWithOAuth({ provider: "google", redirectTo: location.origin });
zyv.auth.onAuthStateChange((event, session) => {});
```

Every method returns `{ data, error }`; `error.code` is stable. Full reference: `https://api.vybase.in/llms.txt`.

[Download checksums](https://docs.vybase.in/downloads/SHA256SUMS) · [Documentation](https://docs.vybase.in/) · [AI reference](https://vybase.in/llms.txt) · [MIT license](LICENSE)
