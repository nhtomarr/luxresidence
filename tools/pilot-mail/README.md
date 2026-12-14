# Pilot Həyat Poçt (mail.pilothayat.az) — mənbə ehtiyatı

Worker `pilot-mail` (Cloudflare). Orijinal iş qovluğu (/home/claude/pmail/app) müvəqqəti mühitdə itdi; 14.12.2026-da bərpa olundu:
- `index.js`, `push.js` — canlı Worker-in sourcemap-indən (sourcesContent).
- `public/` — canlı saytdan (app.js?v=44, app.css?v=44, index.html).
wrangler.toml burada yoxdur: D1 `pilot-mail` (7f94c95a-aceb-4f83-a680-9b1030ff094c), R2 `pilot-mail`, send_email binding EMAIL, vars DOMAIN, SSO_URL. Açarlar Supabase office_secrets-də.

## Yerləşdirmə
`cp wrangler.example.toml wrangler.toml` (SSO_KEY-i doldur), `npm i`, `CLOUDFLARE_API_TOKEN=<office_secrets.cf_workers_token> CLOUDFLARE_ACCOUNT_ID=546570d9a2e838852ba831bd3eb2ddc5 npx wrangler@4 deploy`. Secret VAPID_JWK Cloudflare-də qalır (deploy ona toxunmur). `public/` qovluğundakı bütün 9 fayl mütləq olmalıdır — çatmayan fayl saytdan silinir.
