// Sənədlər: hesab-faktura, razılaşdırma protokolu, görülmüş işlərin aktı, üzləşmə aktı (pdfmake). Dillər: az, en, ru və ikidilli
(function () {
  var L = {
    az: { inv: 'HESAB-FAKTURA', date: 'Tarix', payer: 'Ödəyən', con: 'Müqavilə №', cond: 'Müqavilənin tarixi', n: '№', desc: 'Açıqlama', qty: 'Miqdar', unit: 'Ölçü vahidi', price: 'Qiyməti', tot: 'Yekun', vat: 'ƏDV', grand: 'Cəmi', acc: 'HESABI', due: 'Ödəniş tarixi', voen: 'VÖEN', per: 'Dövr', pg: 'Səhifə',
      holder: 'Alıcının adı', iban: 'Hesab nömrəsi', hv: 'Alıcının VÖEN-i', bank: 'Bank', swift: 'SWIFT kodu', bv: 'Bankın VÖEN-i', bc: 'Bank kodu', corr: 'Müxbir hesab', pay: 'Ödəniş üsulu', cash: 'Nağd', bankm: 'Köçürmə',
      prot: 'RAZILAŞDIRMA PROTOKOLU', annex: 'Əlavə №', act: 'GÖRÜLMÜŞ İŞLƏRİN BİTMƏSİNƏ DAİR AKT', exec: 'İcraçı', cust: 'Sifarişçi', sign: 'imza, möhür', ok: 'Siyahı üzrə olan işlərin/xidmətlərin tam şəkildə icra olunduğunu təsdiq edirik.',
      toCon: function (n, d) { return '№ ' + n + ' nömrəli' + (d ? ' ' + d + ' tarixli' : '') + ' müqaviləyə'; }, byAnx: function (n, d, a) { return '№ ' + n + ' nömrəli' + (d ? ' ' + d + ' tarixli' : '') + (a ? ' müqavilənin ' + a + ' saylı əlavəsinə əsasən' : ' müqaviləyə əsasən'); }, byInv: function (n, d) { return '№ ' + n + ' nömrəli ' + d + ' tarixli hesab-fakturaya əsasən'; },
      okPer: function (a, b) { return 'Biz aşağıda imzalayanlar təsdiq edirik ki, ' + a + ' – ' + b + ' tarixləri aralığında yuxarıda sadalanan işlər tam şəkildə yerinə yetirilmişdir.'; },
      rec: 'ÜZLƏŞMƏ AKTI', op: 'Əməliyyat', deb: 'Hesablanıb', cre: 'Ödənilib', open: 'Əvvələ qalıq', close: 'Sona qalıq', pmt: 'Ödəniş', bill: 'Hesab-faktura', gbill: 'Gələn faktura', favor: function (a, b, s) { return s === '0' ? 'Tərəflər arasında borc yoxdur.' : b + ' tərəfinin ' + a + ' tərəfinə borcu: ' + s; } },
    en: { inv: 'INVOICE', date: 'Date', payer: 'Payer', con: 'Agreement No.', cond: 'Date of Agreement', n: 'No.', desc: 'Description', qty: 'Qty', unit: 'Measure', price: 'Price', tot: 'Total', vat: 'VAT', grand: 'Grand Total', acc: 'ACCOUNT', due: 'Payment due', voen: 'TIN', per: 'Period', pg: 'Page',
      holder: 'Beneficiary', iban: 'Account No. (IBAN)', hv: 'Beneficiary TIN', bank: 'Bank', swift: 'SWIFT code', bv: 'Bank TIN', bc: 'Bank code', corr: 'Correspondent account', pay: 'Payment method', cash: 'Cash', bankm: 'Bank transfer',
      prot: 'PRICE AGREEMENT PROTOCOL', annex: 'Annex No.', act: 'CERTIFICATE OF COMPLETED WORKS', exec: 'Contractor', cust: 'Customer', sign: 'signature, stamp', ok: 'We hereby confirm that the works/services listed above have been completed in full.',
      toCon: function (n, d) { return 'to Agreement No. ' + n + (d ? ' dated ' + d : ''); }, byAnx: function (n, d, a) { return 'under ' + (a ? 'Annex No. ' + a + ' to ' : '') + 'Agreement No. ' + n + (d ? ' dated ' + d : ''); }, byInv: function (n, d) { return 'under Invoice No. ' + n + ' dated ' + d; },
      okPer: function (a, b) { return 'We, the undersigned, confirm that the works listed above were completed in full during the period ' + a + ' – ' + b + '.'; },
      rec: 'RECONCILIATION STATEMENT', op: 'Transaction', deb: 'Charged', cre: 'Paid', open: 'Opening balance', close: 'Closing balance', pmt: 'Payment', bill: 'Invoice', gbill: 'Incoming invoice', favor: function (a, b, s) { return s === '0' ? 'There is no outstanding debt between the parties.' : 'Debt of ' + b + ' to ' + a + ': ' + s; } },
    ru: { inv: 'СЧЁТ-ФАКТУРА', date: 'Дата', payer: 'Плательщик', con: 'Договор №', cond: 'Дата договора', n: '№', desc: 'Описание', qty: 'Кол-во', unit: 'Ед. изм.', price: 'Цена', tot: 'Сумма', vat: 'НДС', grand: 'Итого', acc: 'СЧЁТ', due: 'Срок оплаты', voen: 'ИНН', per: 'Период', pg: 'Страница',
      holder: 'Получатель', iban: 'Номер счёта', hv: 'ИНН получателя', bank: 'Банк', swift: 'SWIFT-код', bv: 'ИНН банка', bc: 'Код банка', corr: 'Корр. счёт', pay: 'Способ оплаты', cash: 'Наличные', bankm: 'Перевод',
      prot: 'ПРОТОКОЛ СОГЛАСОВАНИЯ ЦЕНЫ', annex: 'Приложение №', act: 'АКТ ВЫПОЛНЕННЫХ РАБОТ', exec: 'Исполнитель', cust: 'Заказчик', sign: 'подпись, печать', ok: 'Подтверждаем, что перечисленные работы/услуги выполнены в полном объёме.',
      toCon: function (n, d) { return 'к договору № ' + n + (d ? ' от ' + d : ''); }, byAnx: function (n, d, a) { return 'на основании ' + (a ? 'приложения № ' + a + ' к договору № ' : 'договора № ') + n + (d ? ' от ' + d : ''); }, byInv: function (n, d) { return 'на основании счёта-фактуры № ' + n + ' от ' + d; },
      okPer: function (a, b) { return 'Мы, нижеподписавшиеся, подтверждаем, что в период ' + a + ' – ' + b + ' перечисленные выше работы выполнены в полном объёме.'; },
      rec: 'АКТ СВЕРКИ', op: 'Операция', deb: 'Начислено', cre: 'Оплачено', open: 'Начальное сальдо', close: 'Конечное сальдо', pmt: 'Оплата', bill: 'Счёт-фактура', gbill: 'Входящий счёт', favor: function (a, b, s) { return s === '0' ? 'Задолженность между сторонами отсутствует.' : 'Задолженность ' + b + ' перед ' + a + ': ' + s; } }
  };
  var UNITS = [['xidmət', 'service', 'услуга'], ['ədəd', 'pcs', 'шт.'], ['sənəd', 'document', 'документ'], ['reys', 'trip', 'рейс'], ['konteyner', 'container', 'контейнер'], ['ton', 'ton', 'т'], ['kq', 'kg', 'кг'], ['m³', 'm³', 'м³'], ['saat', 'hour', 'час'], ['gün', 'day', 'день'], ['ay', 'month', 'месяц']];
  var IX = { az: 0, en: 1, ru: 2 };
  function unit(u, l) { var h = UNITS.filter(function (x) { return x[0] === u; })[0]; return h ? h[IX[l]] : u || ''; }
  function dt(d) { return d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : ''; }
  // az/ru: 8 900,00 · en: 8,900.00
  function num(v, l, dec) { var s = Math.abs(v).toFixed(dec == null ? 2 : dec).split('.'), t = s[0].replace(/\B(?=(\d{3})+$)/g, l === 'en' ? ',' : '\u00a0'); return (v < 0 ? '−' : '') + t + (s[1] ? (l === 'en' ? '.' : ',') + s[1] : ''); }
  function qty(v, l) { var s = String(+(+v || 0).toFixed(3)).split('.'); return num(+s[0], l, 0) + (s[1] ? (l === 'en' ? '.' : ',') + s[1] : ''); }
  // Hüquqi forma: MMC → LLC / ООО və s.
  function nm(o, l) {
    if (l === 'en' && o.name_en) return o.name_en; if (l === 'ru' && o.name_ru) return o.name_ru; if (l === 'az') return o.name;
    var F = { en: { MMC: 'LLC', ASC: 'OJSC', QSC: 'CJSC' }, ru: { MMC: 'ООО', ASC: 'ОАО', QSC: 'ЗАО' } }[l], m = /^(.*?)\s+(MMC|ASC|QSC)$/.exec(o.name); if (m) return l === 'ru' ? F[m[2]] + ' ' + m[1] : m[1] + ' ' + F[m[2]];
    return o.name.replace(/^F\/Ş:?\s*/, l === 'ru' ? 'ИП ' : 'Individual entrepreneur ');
  }
  var LINE = '#c9cfcd', INK = '#15191b', MUT = '#5d6669';
  function mix(h, a) { var n = parseInt(h.slice(1), 16), f = function (c) { return Math.round(c * a + 255 * (1 - a)); }; return '#' + [n >> 16, n >> 8 & 255, n & 255].map(function (c) { return f(c).toString(16).padStart(2, '0'); }).join(''); }
  var GRID = { hLineWidth: function () { return .7; }, vLineWidth: function () { return .7; }, hLineColor: function () { return LINE; }, vLineColor: function () { return LINE; }, paddingLeft: function () { return 7; }, paddingRight: function () { return 7; }, paddingTop: function () { return 6; }, paddingBottom: function () { return 6; } };

  function base(is, img, content, ls) {
    var dark = is.footer === 'dark', col = is.color || '#2e7d4f', web = [is.web, is.email].filter(Boolean).join('\n'), adr = [is.address, is.phone].filter(Boolean).join('\n');
    return { pageSize: 'A4', pageMargins: [44, 40, 44, 78], content: content, defaultStyle: { font: 'M', fontSize: 9, color: INK, lineHeight: 1.18 }, images: img ? { logo: img } : {}, info: { creator: 'VMM Maliyyə' },
      // Zolaq fonda çəkilir, yazı onun üstündə footer-dədir
      background: function (p, z) { var h = 54, y = z.height - h; return { canvas: [{ type: 'rect', x: 0, y: y, w: z.width, h: h, color: dark ? '#0b0d0c' : mix(col, .12) }, { type: 'rect', x: 0, y: y, w: z.width, h: dark ? 5 : 3, color: col }] }; },
      footer: function (p, n) { return { stack: [{ text: n > 1 ? L[ls[0]].pg + ' ' + p + ' / ' + n : ' ', fontSize: 7.5, color: MUT, alignment: 'right', margin: [44, 4, 44, 0] }, { columns: [{ text: web, fontSize: 8, color: dark ? '#ffffff' : INK }, { text: adr, fontSize: 8, alignment: 'right', color: dark ? '#ffffff' : INK }], margin: [44, 26, 44, 0] }] }; } };
  }
  function head(is, img, ls) {
    var l = ls[0];
    return { columns: [img ? { image: 'logo', fit: [170, 46] } : { text: is.short, bold: true, fontSize: 18, color: is.color }, { stack: [{ text: nm(is, l), bold: true, fontSize: 10 }, is.voen ? { text: L[l].voen + ': ' + is.voen, color: MUT, margin: [0, 2, 0, 0] } : ''], alignment: 'right' }], margin: [0, 0, 0, 26] };
  }
  function J(ls, k, sep) { var a = []; ls.forEach(function (l) { if (a.indexOf(L[l][k]) < 0) a.push(L[l][k]); }); return a.join(sep || ' / '); }
  function rows(inv, ls, price, fill) {
    var cur = inv.cur, l = ls[0], h = function (t, al) { return { text: t, bold: true, fontSize: 8, alignment: al || 'center', fillColor: fill }; };
    var b = [[h(J(ls, 'n')), h(J(ls, 'desc'), 'left'), h(J(ls, 'qty')), h(J(ls, 'unit'))].concat(price ? [h(J(ls, 'price') + ' (' + cur + ')', 'right'), h(J(ls, 'tot') + ' (' + cur + ')', 'right')] : [])];
    var sum = 0;
    inv.items.forEach(function (x, i) {
      var t = Math.round((+x.qty || 0) * (+x.price || 0) * 100 + 1e-6) / 100; sum += t;
      var d = ls.map(function (q, k) { var s = x[q] || (k ? '' : x.az) || ''; return s && !(k && s === (x[ls[0]] || x.az)) ? { text: s, color: k ? MUT : INK, fontSize: k ? 8 : 9 } : null; }).filter(Boolean);
      var u = []; ls.forEach(function (q) { var s = unit(x.unit, q); if (u.indexOf(s) < 0) u.push(s); });
      b.push([{ text: i + 1, alignment: 'center' }, { stack: d.length ? d : [' '] }, { text: qty(x.qty, l), alignment: 'center' }, { text: u.join(' / '), alignment: 'center' }].concat(price ? [{ text: num(+x.price || 0, l), alignment: 'right' }, { text: num(t, l), alignment: 'right' }] : []));
    });
    sum = Math.round(sum * 100) / 100;
    if (price) {
      var vat = Math.round(sum * (inv.vat || 0)) / 100, N = { text: '', border: [false, false, false, false] };
      var tr = function (k, v, bold) { b.push([N, N, N, { text: k, colSpan: 2, bold: bold, alignment: 'right', fillColor: bold ? fill : null }, {}, { text: num(v, l), bold: bold, alignment: 'right', fillColor: bold ? fill : null }]); };
      if (vat) { tr(J(ls, 'tot'), sum); tr(J(ls, 'vat') + ' ' + inv.vat + '%', vat); }
      tr(J(ls, 'grand') + ' (' + cur + ')', sum + vat, true);
    }
    return { table: { headerRows: 1, dontBreakRows: true, widths: price ? [22, '*', 44, 62, 66, 72] : [30, '*', 60, 90], body: b }, layout: GRID };
  }
  function signs(is, pt, ls, plain) {
    var c = function (k, o) { return { width: '*', stack: [{ text: plain ? ' ' : J(ls, k), color: MUT, fontSize: 8 }, { text: nm(o, ls[0]), bold: true, margin: [0, 3, 0, 40] }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: .7, lineColor: INK }] }, { text: J(ls, 'sign'), color: MUT, fontSize: 7.5, margin: [0, 4, 0, 0] }] }; };
    return { columns: [c('exec', is), c('cust', pt)], columnGap: 60, margin: [0, 46, 0, 0], unbreakable: true };
  }
  function per(ls, f) { return ls.map(function (l, i) { return { text: f(l), color: i ? MUT : INK, fontSize: i ? 8 : 9, margin: [0, i ? 2 : 0, 0, 0] }; }); }

  // d: {inv, is, pt, con, logo}; which: inv | prot | act
  function make(which, d) {
    var inv = d.inv, is = d.is, pt = d.pt || { name: ' ' }, con = d.con, ls = String(inv.lang || 'az').split('-'), l = ls[0], fill = mix(is.color || '#2e7d4f', .13), c = [head(is, d.logo, ls)];
    var lab = function (k) { return { text: J(ls, k), color: MUT, fontSize: 8, fillColor: fill }; }, cn = con ? con.no : '', cd = con ? dt(con.date) : '';
    if (which === 'inv') {
      c.push({ table: { widths: ['*', 180], body: [[{ text: [J(ls, 'inv') + ' ', { text: '№ ' + (inv.no || ''), bold: true }], fontSize: 12, fillColor: fill, margin: [0, 2, 0, 2] }, { text: [J(ls, 'date') + ': ', { text: dt(inv.date), bold: true }], fontSize: 10, alignment: 'right', fillColor: fill, margin: [0, 3, 0, 2] }]] }, layout: GRID });
      var b = [[lab('payer'), { colSpan: 3, stack: [{ text: nm(pt, l) + (pt.voen ? ' (' + L[l].voen + ' ' + pt.voen + ')' : ''), bold: true, fontSize: 10 }].concat(pt.address ? [{ text: pt.address, color: MUT, fontSize: 8, margin: [0, 2, 0, 0] }] : []) }, {}, {}]];
      if (con) b.push([lab('con'), { text: cn, bold: true }, lab('cond'), { text: cd, bold: true }]);
      if (inv.p_from && inv.p_to || inv.due) b.push(inv.p_from && inv.p_to ? [lab('per')].concat(inv.due ? [dt(inv.p_from) + ' – ' + dt(inv.p_to), lab('due'), dt(inv.due)] : [{ text: dt(inv.p_from) + ' – ' + dt(inv.p_to), colSpan: 3 }, {}, {}]) : [lab('due'), { text: dt(inv.due), colSpan: 3 }, {}, {}]);
      c.push({ table: { widths: [100, '*', 100, 90], body: b }, layout: Object.assign({}, GRID, { hLineWidth: function (i) { return i ? .7 : 0; } }), margin: [0, 0, 0, 20] });
      c.push(rows(inv, ls, true, fill));
      var ac = (is.accounts || []).filter(function (x) { return x.cur === inv.cur; })[0];
      if (inv.method === 'cash') c.push({ text: [J(ls, 'pay') + ': ', { text: J(ls, 'cash'), bold: true }], margin: [0, 26, 0, 0] });
      else if (ac) { var R = [['holder', ac.holder], ['iban', ac.iban], ['hv', ac.hv], ['bank', ac.bank], ['swift', ac.swift], ['bv', ac.bv], ['bc', ac.bc], ['corr', ac.corr]].filter(function (x) { return x[1]; });
        c.push({ unbreakable: true, margin: [0, 28, 0, 0], stack: [{ text: inv.cur + ' ' + J(ls, 'acc'), bold: true, fontSize: 9.5, margin: [0, 0, 0, 6] }, { table: { widths: [ls.length > 1 ? 190 : 130, '*'], body: R.map(function (x) { return [{ text: J(ls, x[0]), color: MUT }, { text: x[1], bold: x[0] === 'iban' || x[0] === 'holder' }]; }) }, layout: { defaultBorder: false, paddingLeft: function () { return 0; }, paddingTop: function () { return 1.6; }, paddingBottom: function () { return 1.6; } } }] }); }
    } else {
      var prot = which === 'prot';
      c.push({ stack: per(ls, function (q) { return cn ? (prot ? L[q].toCon(cn, cd) : L[q].byAnx(cn, cd, inv.annex)) : L[q].byInv(inv.no, dt(inv.date)); }), alignment: 'right', margin: [0, 0, 0, 22] });
      c.push({ stack: ls.map(function (q, i) { return { text: L[q][prot ? 'prot' : 'act'] + (!prot && inv.act_no && !i ? ' № ' + inv.act_no : ''), bold: !i, fontSize: i ? 10 : 13, color: i ? MUT : INK, margin: [0, i ? 3 : 0, 0, 0] }; }), alignment: 'center' });
      if (prot && inv.annex) c.push({ text: J(ls, 'annex') + ' ' + inv.annex, alignment: 'center', margin: [0, 5, 0, 0] });
      c.push({ text: J(ls, 'date') + ': ' + dt(inv.date), margin: [0, 18, 0, 10] }); c.push(rows(inv, ls, prot, fill));
      if (!prot) c.push({ stack: per(ls, function (q) { return inv.p_from && inv.p_to ? L[q].okPer(dt(inv.p_from), dt(inv.p_to)) : L[q].ok; }), margin: [0, 18, 0, 0] });
      c.push(signs(is, pt, ls));
    }
    return base(is, d.logo, c, ls);
  }
  // Üzləşmə aktı: d {is, pt, rows:[{date,text,deb,cre}], open, cur, from, to, lang, logo}. Müsbət qalıq = kontragent bizə borcludur
  function recon(d) {
    var ls = [d.lang || 'az'], l = ls[0], X = L[l], fill = mix(d.is.color || '#2e7d4f', .13), bal = d.open, sd = 0, sc = 0, r = function (t, b) { return { text: t, alignment: 'right', bold: b }; }, z = function (v) { return v ? num(v / 100, l) : ''; };
    var h = [X.date, X.op, X.deb, X.cre, X.tot].map(function (t, i) { return { text: t, bold: true, fontSize: 8, fillColor: fill, alignment: i > 1 ? 'right' : 'left' }; });
    var b = [h, [{ text: X.open, colSpan: 4, bold: true }, {}, {}, {}, r(num(bal / 100, l), true)]];
    d.rows.forEach(function (x) { bal += x.deb - x.cre; sd += x.deb; sc += x.cre; b.push([dt(x.date), x.text(X), r(z(x.deb)), r(z(x.cre)), r(num(bal / 100, l))]); });
    b.push([{ text: X.close, colSpan: 2, bold: true, fillColor: fill }, {}, Object.assign(r(num(sd / 100, l), true), { fillColor: fill }), Object.assign(r(num(sc / 100, l), true), { fillColor: fill }), Object.assign(r(num(bal / 100, l), true), { fillColor: fill })]);
    var A = nm(d.is, l), B = nm(d.pt, l), s = bal ? num(Math.abs(bal) / 100, l) + ' ' + d.cur : '0';
    return base(d.is, d.logo, [head(d.is, d.logo, ls), { text: X.rec, bold: true, fontSize: 13, alignment: 'center' }, { text: A + '  –  ' + B, alignment: 'center', margin: [0, 5, 0, 0] }, { text: dt(d.from) + ' – ' + dt(d.to) + ', ' + d.cur, alignment: 'center', color: MUT, margin: [0, 3, 0, 18] },
      { table: { headerRows: 1, dontBreakRows: true, widths: [58, '*', 74, 74, 78], body: b }, layout: GRID }, { text: bal >= 0 ? X.favor(A, B, s) : X.favor(B, A, s), bold: true, margin: [0, 16, 0, 0] }, signs(d.is, d.pt, ls, true)], ls);
  }
  var lib;
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Kitabxana yüklənmədi. İnterneti yoxlayın')); }; document.head.appendChild(s); }); }
  function pdfmake() {
    return lib || (lib = load('/vendor/pdfmake.min.js').then(function () { return Promise.all(['Regular', 'Bold', 'Italic'].map(function (w) { return fetch('/fonts/Montserrat-' + w + '.ttf').then(function (r) { if (!r.ok) throw new Error('Şrift yüklənmədi'); return r.arrayBuffer(); }).then(function (b) { var s = '', a = new Uint8Array(b); for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return [w + '.ttf', btoa(s)]; }); })); }).then(function (f) { window.pdfMake.vfs = Object.fromEntries(f); window.pdfMake.fonts = { M: { normal: 'Regular.ttf', bold: 'Bold.ttf', italics: 'Italic.ttf', bolditalics: 'Bold.ttf' } }; }).catch(function (e) { lib = null; throw e; }));
  }
  var logos = {};
  function logo(u) { if (!u) return Promise.resolve(null); if (logos[u]) return logos[u]; return logos[u] = fetch(u[0] === '/' ? u : '/api/' + u).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return createImageBitmap(b); }).then(function (i) { var k = Math.min(1, 700 / i.width), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }).catch(function () { delete logos[u]; return null; }); }
  // Bir neçə sənədi bir PDF-də birləşdirir (hər biri yeni səhifədən)
  function blob(defs) {
    return pdfmake().then(function () { var d = defs[0]; if (defs.length > 1) { d = Object.assign({}, d, { content: [] }); defs.forEach(function (x, i) { d.content.push({ stack: x.content, pageBreak: i ? 'before' : undefined }); }); }
      return new Promise(function (ok, no) { try { window.pdfMake.createPdf(d).getBlob(ok); } catch (e) { no(e); } }); });
  }
  // ---- Excel fakturadan rekvizit oxumaq (Elmirin göndərəcəyi Viking şablonu və s.)
  function parseReq(txt) {
    var o = {}, g = function (re) { var m = re.exec(txt); return m ? m[1].replace(/\s+/g, ' ').trim() : ''; }, ib = (txt.replace(/\u00a0/g, ' ').match(/\bAZ\d{2}[A-Z]{4}[A-Z0-9]{20}\b/g) || []);
    o.corr = ib.filter(function (x) { return x.slice(4, 8) === 'NABZ'; })[0] || ''; o.iban = ib.filter(function (x) { return x.slice(4, 8) !== 'NABZ'; })[0] || '';
    o.swift = g(/SWIFT[^:\n]*:\s*([A-Z0-9]{8,11})/i); o.holder = g(/(?:Alıcının|Benefisiarın) adı:\s*([^\n]+)/i); o.bank = g(/(?:Alıcının|Benefisiarın) Bankı:\s*([^\n]+)/i);
    o.hv = g(/(?:Alıcı(?:nın)?|Benefisiarın) VÖEN(?:-i)?:\s*(\d{10})/i); o.bv = g(/Bankın VÖEN(?:-i)?:\s*(\d{10})/i) || g(/(?:^|\n)\s*VÖEN:\s*(\d{10})/i); o.bc = g(/(?:Bank kodu|Filialın kodu):\s*(\d+)/i);
    o.cur = /(USD|EUR|RUB)\s*HESAB/i.test(txt) ? RegExp.$1.toUpperCase() : 'AZN'; return o;
  }
  function readXlsx(file) {
    return (window.XLSX ? Promise.resolve() : load('/vendor/xlsx.mini.min.js')).then(function () { return file.arrayBuffer(); }).then(function (b) {
      var w = XLSX.read(b, { bookFiles: true }), t = []; w.SheetNames.forEach(function (n) { var s = w.Sheets[n]; Object.keys(s).forEach(function (k) { if (k[0] !== '!' && typeof s[k].v === 'string') t.push(s[k].v.replace(/\r/g, '')); }); });
      var all = t.join('\n'), ac = parseReq(all), em = (all.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []).filter(function (x) { return !/bank/i.test(x); })[0] || '', web = (/\bwww\.[\w.-]+/.exec(all) || [''])[0];
      return { account: ac, name: ac.holder, voen: ac.hv, email: em, web: web };
    });
  }
  function xlsx() { return window.XLSX ? Promise.resolve(window.XLSX) : load('/vendor/xlsx.mini.min.js').then(function () { return window.XLSX; }); }
  window.Docs = { make: make, recon: recon, blob: blob, logo: logo, units: UNITS, readXlsx: readXlsx, xlsx: xlsx, dt: dt, num: num, parseReq: parseReq };
})();
