<p align="center"><img src="https://raw.githubusercontent.com/vybase/vybase-js/main/.github/banner.png" alt="Vybase" width="100%"></p>

# @vybase/js

```bash
npm install @vybase/js
```

```js
import { createClient } from "@vybase/js";
const zyv = createClient("https://auth.zyvraone.site", "pk_…");

const { data, error } = await zyv.auth.signUp({ email, password });
await zyv.auth.signInWithOtp({ phone: "+923001234567", channel: "whatsapp" });
await zyv.auth.signInWithOAuth({ provider: "google", redirectTo: location.origin });
zyv.auth.onAuthStateChange((event, session) => {});
```

Every method returns `{ data, error }`; `error.code` is stable. Full reference: `https://auth.zyvraone.site/llms.txt`.

---

**Vybase** is the backend for apps built with AI: auth, hosting, database and email in one platform.
Console: https://console.zyvraone.site · Docs for AI tools: https://auth.zyvraone.site/llms.txt · Built in India by [Zyvraon](https://api.zyvraone.site).

License: MIT
