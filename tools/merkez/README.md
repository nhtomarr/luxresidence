# Mərkəz ekranı (ofis.pilothayat.az/merkez)

Televizor üçün canlı nəzarət ekranı: 8 pəncərə + Azərbaycan xəritəsi + canlı lent. Pul məbləği göstərilmir.

- `merkez.html` (repo kökü) — hazır səhifə. `merkez.tpl.html` şablonundan yığılır: `%%MAP%%` yerinə `mapfrag.html` qoyulur.
- `map.cjs` — xəritəni Natural Earth məlumatından (npm: world-atlas, topojson-client, d3-geo) çıxarır.
- Məlumat: Supabase `merkez_snapshot()` və `merkez_feed()` (hər 5 san). Saytların yoxlanması: `merkez_ping()` (pg_cron, dəqiqədə bir) → `merkez_ext` cədvəli, açar `sites`.
- İmişli məlumatı `merkez_ext` cədvəlində `imisli` açarındadır (hələ əl ilə yazılıb; canlı qoşulma üçün Cloudflare D1-dən oxuyan sinxron lazımdır).
- İcazə: `ofis_admin`, `ofis_owner`, `dev` və ya `merkez`.
