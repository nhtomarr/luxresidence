# Baş Ofis — təlimat üçün ekran şəkilləri

Canlı ofis.pilothayat.az səhifəsini açır, Supabase sorğularını uydurma «Nümunə İşçi» məlumatı ilə cavablandırır (bazaya heç nə yazılmır), ekran şəkillərini çəkib nömrəli işarələr qoyur.

- `python3 shots.py` — bütün ekranlar (raw-*.png), `python3 make_ann.py` — işarələnmiş out/*.png
- Məlumat: `data.py` (variantlar shots.py-dakı SHOTS-da)
- Service worker bloklanır (yoxsa səhifə özünü yeniləyir); bg.js luxresidence.az-dakı fayldan verilir, çünki ofis.pilothayat.az/bg.js 302 qaytarır.
- İşarə koordinatları make_ann.py-dadır (CSS px, 390×844).
