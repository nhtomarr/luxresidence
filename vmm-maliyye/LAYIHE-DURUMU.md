# VMM Maliyyə (maliyye.vmm.az)
Azad bəyin səsli tələbləri (24.12.2026): sadə maliyyə proqramı, anbarsız. Borc alan/borc verən, gələn pul, dövriyyə, nağd və köçürmə ayrı; hesab-faktura hazırlanması (rekvizit seçimi, 2-3 sənəd: faktura, razılaşdırma protokolu, akt; az/en/ru, avtomatik tərcümə); hər kontragentə müqavilə PDF-i.

- **Hosting:** Cloudflare Worker `vmm-maliyye`, D1 `vmm-maliyye` (4755b20c-4efb-4a59-8d2d-061954bd1bed), R2 `vmm-maliyye`, Workers AI (tərcümə). Yükləmə: `npx wrangler deploy`.
- **Giriş:** @vmm.az hesabı VMM Ofis şifrəsi ilə (Supabase Auth yalnız yoxlayır), başqaları dəvət linki ilə öz şifrəsini qoyur. İcazə yalnız `users` cədvəlində olanlara. Rollar: admin, menecer, isci (silə bilmir).
- **Fayllar:** src/worker.js (server), public/app.js (interfeys, hesabatlar brauzerdə hesablanır), public/docs.js (PDF, dillər, Excel-dən rekvizit), migrations/, tools/rekvizit-yukle.py.
- **Hesab qaydası:** məbləğ qəpiklə. Fakturaya bağlı ödəniş ona, bağlanmayan ödəniş ən köhnə borca gedir, artığı avansdır. «İlkin qalıq» dövriyyəyə düşmür. Ödəniş müddəti yazılmayıbsa 30 gündən sonra gecikmiş sayılır.
- **Nömrə:** hər şirkətin öz sırası və öz forması var (issuers.num_fmt), hər il 1-dən başlayır. Başlanğıc Ayarlar → Rekvizitlər → «Növbəti sıra nömrəsi» ilə qoyulur (issuers.last_no). Şirkət və ya il dəyişəndə nömrə həmin sıraya keçir, eyni nömrə tutulubsa növbətisi götürülür, əl ilə yazılan nömrədən sayma davam edir. Marox 026-26/A-dan, Maro 2025 üçün 066/25-dən davam edir. Əlavə nömrəsi contracts.annex_last (002/24/AZ → 29).
- **Nüsxə:** hər gecə R2 `nusxe/` (60 gün). Zibil 30 gün.
- **Gözləyir:** Viking bank rekviziti (Elmirdə), dördüncü rekvizit, Maro-nun 2026-dakı son faktura nömrəsi, istifadəçilərin siyahısı.
