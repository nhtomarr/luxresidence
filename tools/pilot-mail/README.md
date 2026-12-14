# Pilot Həyat Poçt (mail.pilothayat.az) — mənbə ehtiyatı

Worker `pilot-mail` (Cloudflare). Orijinal iş qovluğu (/home/claude/pmail/app) müvəqqəti mühitdə itdi; 14.12.2026-da bərpa olundu:
- `index.js`, `push.js` — canlı Worker-in sourcemap-indən (sourcesContent).
- `public/` — canlı saytdan (app.js?v=44, app.css?v=44, index.html).
wrangler.toml burada yoxdur: D1 `pilot-mail` (7f94c95a-aceb-4f83-a680-9b1030ff094c), R2 `pilot-mail`, send_email binding EMAIL, vars DOMAIN, SSO_URL. Açarlar Supabase office_secrets-də.
