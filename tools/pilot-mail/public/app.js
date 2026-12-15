// Odeo Mail — veb poçt proqramı (Odeo Agency tərəfindən)
// 2.0: görünüş ayarları, qovluq və etiketlər, ertələmə, planlı göndərmə, formatlı mətn, kontaktlar, qaydalar, 2FA
(function () {
  'use strict';
  var root = document.getElementById('root');
  var S = { me: null, domain: '', brand: '', folder: 'inbox', list: [], sel: null, q: '', off: 0, more: false, checked: {}, counts: {}, page: 'mail', img: {}, filt: '', adv: null, ufolders: [], labels: [], lastIn: 0, plain: {} };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MON = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
  var WD = ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'];
  function fmtT(ts) {
    var d = new Date(+ts), n = new Date();
    if (d.toDateString() === n.toDateString()) return pad(d.getHours()) + ':' + pad(d.getMinutes());
    var y = new Date(n); y.setDate(n.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Dünən';
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + (d.getFullYear() === n.getFullYear() ? '' : '.' + d.getFullYear());
  }
  function fmtFull(ts) { var d = new Date(+ts); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtWhen(ts) { var d = new Date(+ts), n = new Date(), t = new Date(n); t.setDate(n.getDate() + 1); var hm = pad(d.getHours()) + ':' + pad(d.getMinutes()); if (d.toDateString() === n.toDateString()) return 'bu gün ' + hm; if (d.toDateString() === t.toDateString()) return 'sabah ' + hm; return d.getDate() + ' ' + MON[d.getMonth()] + ', ' + WD[d.getDay()] + ' ' + hm; }
  function fsize(n) { n = +n || 0; return n >= 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function initials(s) { return String(s || '?').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?'; }
  function nameOf(a) { var m = String(a || '').match(/^\s*"?([^"<]+?)"?\s*<([^>]+)>/); return m ? m[1] : a; }
  function hue(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function dayGroup(ts) {
    var d = new Date(+ts), n = new Date(), s0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    if (+ts >= s0) return 'Bu gün'; if (+ts >= s0 - 864e5) return 'Dünən';
    if (+ts >= s0 - 6 * 864e5) return 'Bu həftə'; if (d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth()) return 'Bu ay';
    return MON[d.getMonth()].charAt(0).toUpperCase() + MON[d.getMonth()].slice(1) + ' ' + d.getFullYear();
  }

  var P = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    strike: '<path d="M4 12h16"/><path d="M16.5 7.5A4 3 0 0 0 12.5 5h-1A3.5 3 0 0 0 9 10.6"/><path d="M8 16.5A4 3 0 0 0 12 19h.5a3.5 3 0 0 0 3.4-3.8"/>',
    al: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', ac: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', ar: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>', aj: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    outd: '<path d="M4 6h16M11 10h9M11 14h9M4 18h16"/><path d="M7 9.5L4.5 12 7 14.5"/>', ind: '<path d="M4 6h16M11 10h9M11 14h9M4 18h16"/><path d="M4.5 9.5L7 12l-2.5 2.5"/>',
    smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4 4 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>',
    img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-9 8.5"/>',
    caret: '<path d="M8 10l4 4 4-4"/>', tsz: '<path d="M3 7V5h11v2M8.5 5v14M6.5 19h4"/><path d="M14 12v-1.5h7V12M17.5 10.5V19M16 19h3"/>', aa: '<path d="M3 18L8 6l5 12M4.8 14h6.4"/><path d="M15 12.5a3 3 0 1 1 0 4.8M18 11v7"/>',
    inbox: '<path d="M4 13l2.5-7h11L20 13"/><path d="M4 13v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5h-5l-1.5 2h-3L9 13z"/>',
    star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
    draft: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    spam: '<path d="M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M12 8v5M12 16v.5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>',
    reply: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 5 5v6"/>',
    all: '<path d="M7 14L2 9l5-5"/><path d="M12 14L7 9l5-5"/><path d="M7 9h9a5 5 0 0 1 5 5v6"/>',
    fwd: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0-5 5v6"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    next: '<path d="M9 18l6-6-6-6"/>',
    up: '<path d="M18 15l-6-6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    clip: '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>',
    sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    out: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    restore: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    min: '<path d="M6 12h12"/>',
    max: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    folder: '<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
    print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="1.5"/><path d="M7 14h10v6H7z"/>',
    filter: '<path d="M4 5h16l-6 8v5l-4 2v-7z"/>',
    sort: '<path d="M8 4v16M4 8l4-4 4 4"/><path d="M16 20V4M12 16l4 4 4-4"/>',
    book: '<path d="M5 4h12a1 1 0 0 1 1 1v15H6a1 1 0 0 1-1-1z"/><path d="M5 17h13"/><circle cx="11.5" cy="9.5" r="2"/><path d="M8.5 14a3 3 0 0 1 6 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    shield: '<path d="M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>',
    text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
    ital: '<path d="M10 5h8M6 19h8M14 5l-4 14"/>',
    under: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".8"/><circle cx="4.5" cy="12" r=".8"/><circle cx="4.5" cy="18" r=".8"/>',
    ol: '<path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 14.5c0-1 2.5-1 2.5.3 0 1-2.5 2-2.5 3.2h2.6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    quote: '<path d="M6 17c-1.7-1-2.5-2.7-2.5-5 0-3 2-5 4.5-6M14 17c-1.7-1-2.5-2.7-2.5-5 0-3 2-5 4.5-6"/>',
    clear: '<path d="M4 7V5h11v2M9.5 5l-3 14M15 13l5 5M20 13l-5 5"/>',
    tpl: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17v.5"/>',
    rule: '<path d="M4 6h10M4 12h7M4 18h10"/><path d="M17 9l3 3-3 3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>'
  };
  function ic(k) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (P[k] || '') + '</svg>'; }
  var SYSF = [['inbox', 'Gələnlər', 'inbox'], ['unread', 'Oxunmamış', 'mail'], ['starred', 'Ulduzlu', 'star'], ['snoozed', 'Ertələnmiş', 'clock'], ['sent', 'Göndərilənlər', 'send'], ['outbox', 'Planlaşdırılmış', 'clock'], ['drafts', 'Qaralamalar', 'draft'], ['archive', 'Arxiv', 'archive'], ['spam', 'Spam', 'spam'], ['trash', 'Zibil qutusu', 'trash']];
  function fname(f) {
    var x = SYSF.filter(function (r) { return r[0] === f; })[0]; if (x) return x[1];
    if (/^f\d+$/.test(f)) { var u = S.ufolders.filter(function (r) { return 'f' + r.id === f; })[0]; return u ? u.name : 'Qovluq'; }
    if (/^l\d+$/.test(f)) { var l = labelOf(f.slice(1)); return l ? l.name : 'Etiket'; }
    return f;
  }
  function labelOf(id) { return S.labels.filter(function (l) { return String(l.id) === String(id); })[0]; }

  // ---------------------------------------------------------------- fərdi ayarlar (görünüş)
  var DEF = { theme: 'auto', accent: 'odeo', fz: 1, density: 'normal', pane: 'right', preview: 1, avatars: 1, groupdates: 1, sort: 'new', notify: 0, sound: 0, conv: 1, extbanner: 1, sig_on: 1, undo: 5, contrast: 0, spell: 1 };
  var PR = Object.assign({}, DEF);
  try { Object.assign(PR, JSON.parse(localStorage.getItem('om_prefs') || '{}')); } catch (e) {}
  function applyPrefs() {
    var h = document.documentElement;
    h.dataset.theme = PR.theme; h.dataset.accent = PR.accent; h.dataset.density = PR.density;
    h.dataset.pane = PR.pane; h.dataset.contrast = PR.contrast ? '1' : '0'; h.dataset.preview = String(PR.preview);
    h.style.setProperty('--fz', PR.fz);
    var dark = PR.theme === 'dark' || (PR.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    $$('meta[name=theme-color]').forEach(function (m) { m.removeAttribute('media'); m.content = dark ? '#0E1814' : '#FBF8F2'; });
    h.style.backgroundColor = dark ? '#0E1814' : '#FBF8F2';
  }
  var prefT;
  function setPref(k, v) {
    PR[k] = v; applyPrefs();
    try { localStorage.setItem('om_prefs', JSON.stringify(PR)); } catch (e) {}
    clearTimeout(prefT); var o = {}; o[k] = v; var pend = setPref._p = Object.assign(setPref._p || {}, o);
    prefT = setTimeout(function () { setPref._p = {}; api('/prefs', { method: 'POST', body: pend }).catch(function () {}); }, 400);
  }
  applyPrefs();
  matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs);

  function api(path, opt) {
    opt = opt || {};
    var o = { method: opt.method || 'GET', credentials: 'same-origin', headers: {} };
    if (opt.body) { o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(opt.body); }
    return fetch('/api' + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && path !== '/login' && path !== '/password') { S.me = null; renderLogin(); throw new Error('auth'); }
        if (!r.ok) throw new Error(j.error || 'Xəta (' + r.status + ')');
        return j;
      });
    }, function () { throw new Error('İnternet bağlantısı yoxdur'); });
  }
  function toast(t, undo, label, ms) {
    var o = $('.toast'); if (o) o.remove();
    var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>' + esc(t) + '</span>' + (undo ? '<button type="button">' + esc(label || 'Geri al') + '</button>' : '');
    document.body.appendChild(d);
    if (undo) d.querySelector('button').onclick = function () { d.remove(); undo(); };
    var tm = setTimeout(function () { d.remove(); }, ms || (undo ? 6000 : 3200));
    d._kill = function () { clearTimeout(tm); d.remove(); };
    return d;
  }
  // Odeo nişanı və yazısı (odeo.az-dakı loqonun özü)
  var ODEO_ICON = '<svg class="oicon" viewBox="0 0 256 256" aria-hidden="true"><rect width="256" height="256" rx="58" fill="#2E4A41"/><path transform="translate(-249,-155)" fill="#EBD9B9" d="M435.00,311.50A57.5,57.5 0 1 1 403.60,260.27Q397.43,268.77 388.73,278.88A34.5,34.5 0 1 0 412.00,311.50ZM412.0,315.5L412.0,214Q412.0,199 421.0,197.5L435.0,193L435.0,315.5Z"/></svg>';
  var ODEO_WORD = '<svg class="oword" viewBox="180 188 530 186" role="img" aria-label="Odeo"><path fill="currentColor" d="M300.0,311.5A57.5,57.5 0 1 1 185.0,311.5A57.5,57.5 0 1 1 300.0,311.5ZM277.0,311.5A34.5,34.5 0 1 0 208.0,311.5A34.5,34.5 0 1 0 277.0,311.5ZM435.00,311.50A57.5,57.5 0 1 1 403.60,260.27Q397.43,268.77 388.73,278.88A34.5,34.5 0 1 0 412.00,311.50ZM412.0,315.5L412.0,214Q412.0,199 421.0,197.5L435.0,193L435.0,315.5ZM512.50,369.00A57.5,57.5 0 1 1 570.00,311.50L547.00,311.50A34.5,34.5 0 1 0 512.50,346.00ZM570.0,323.0L486.0,323.0C490.5,307.5 506.5,300.0 534.5,300.0L570.0,300.0ZM509.5,346.0L546.0,346.0A11.5,11.5 0 0 1 546.0,369.0L509.5,369.0ZM705.0,311.5A57.5,57.5 0 1 1 590.0,311.5A57.5,57.5 0 1 1 705.0,311.5ZM682.0,311.5A34.5,34.5 0 1 0 613.0,311.5A34.5,34.5 0 1 0 682.0,311.5Z"/></svg>';
  function seal(cls) { return '<span class="seal' + (cls ? ' ' + cls : '') + '">' + ODEO_ICON + '</span>'; }
  function lockup() { return '<span class="lockup">' + ODEO_WORD + '<span class="lmail">Mail</span></span>'; }
  function credit() { return '<a class="credit" href="https://odeo.az/?utm_source=odeo-mail&utm_medium=login&utm_campaign=' + encodeURIComponent(S.domain || '') + '" target="_blank" rel="noopener">' + ODEO_ICON + '<span>Odeo Agency tərəfindən hazırlanıb · odeo.az</span></a>'; }
  function dlg(html, cls) {
    var o = document.createElement('div'); o.className = 'ov';
    o.innerHTML = '<div class="dlg' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(o);
    var close = function () { o.remove(); document.removeEventListener('keydown', k); };
    function k(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', k);
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-x]')) close(); });
    o._close = close; return o;
  }
  function xbtn() { return '<button type="button" class="ib" data-x aria-label="Bağla">' + ic('x') + '</button>'; }

  // ---------------------------------------------------------------- giriş
  function renderLogin(msg) {
    document.title = 'Giriş · Odeo Mail';
    root.innerHTML = '<div class="login"><form class="lcard" id="lf"><div class="lhd">' + lockup() + '<span class="ldom">' + (S.logo ? '<img class="clogo" alt="" src="/api/brand/logo?v=' + S.logo + '">' : '') + '<span>' + esc(S.company || S.domain) + (S.company ? '' : ' korporativ poçtu') + '</span></span></div>' +
      '<label class="fld"><span>Poçt ünvanı</span><div class="dom"><input class="in" name="email" autocomplete="username" autocapitalize="off" spellcheck="false" required placeholder="ad"><em>@' + esc(S.domain) + '</em></div></label>' +
      '<label class="fld"><span>Şifrə</span><input class="in" name="pass" type="password" autocomplete="current-password" required></label>' +
      '<label class="fld hide" id="codef"><span>Təsdiq kodu (tətbiqdəki 6 rəqəm)</span><input class="in" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></label>' +
      '<div class="msg" id="lm" role="alert">' + esc(msg || (function () { try { var e = sessionStorage.getItem('om_sso_err'); sessionStorage.removeItem('om_sso_err'); return e || ''; } catch (x) { return ''; } })()) + '</div>' +
      '<a class="btn" style="display:block;text-align:center;text-decoration:none;margin-bottom:10px" href="https://ofis.pilothayat.az/?poct=1">Baş Ofis ilə daxil ol</a>' +
      '<button class="btn" style="background:transparent;color:inherit;border:1px solid currentColor;opacity:.75">Şifrə ilə daxil ol</button>' +
      '<p class="note" style="margin:0">İşçilər Baş Ofis hesabı ilə girir, ayrıca şifrə lazım deyil</p></form>' + credit() + '</div>';
    var f = $('#lf'); f.email.focus();
    f.onsubmit = function (e) {
      e.preventDefault(); var b = f.querySelector('.btn'); b.disabled = true; $('#lm').textContent = '';
      var em = f.email.value.trim(); if (em.indexOf('@') < 0) em += '@' + S.domain;
      S.lp = f.pass.value;
      api('/login', { method: 'POST', body: { email: em, pass: f.pass.value, code: f.code.value.trim() || undefined } }).then(function (j) {
        if (j.totp) { b.disabled = false; $('#codef').classList.remove('hide'); f.code.focus(); $('#lm').textContent = ''; return; }
        boot();
      }).catch(function (er) { b.disabled = false; $('#lm').textContent = er.message; });
    };
  }
  function renderReset(tok) {
    api('/reset?tok=' + encodeURIComponent(tok)).then(function (j) {
      root.innerHTML = '<div class="login"><form class="lcard" id="rf"><div class="lhd">' + lockup() + '<span class="ldom">Şifrənizi təyin edin · ' + esc(j.email) + '</span></div>' +
        (j.name ? '<p style="margin:0">Salam, ' + esc(j.name) + '. Poçt qutunuz hazırdır, giriş üçün şifrə qoyun.</p>' : '') +
        '<input type="email" name="u" value="' + esc(j.email) + '" autocomplete="username" hidden>' +
        '<label class="fld"><span>Yeni şifrə (ən azı 8 simvol)</span><input class="in" name="p1" type="password" autocomplete="new-password" minlength="8" required></label>' +
        '<label class="fld"><span>Şifrəni təkrarlayın</span><input class="in" name="p2" type="password" autocomplete="new-password" minlength="8" required></label>' +
        '<div class="msg" id="rm" role="alert"></div><button class="btn">Saxla və daxil ol</button></form>' + credit() + '</div>';
      var f = $('#rf'); f.p1.focus();
      f.onsubmit = function (e) {
        e.preventDefault();
        if (f.p1.value !== f.p2.value) { $('#rm').textContent = 'Şifrələr eyni deyil'; return; }
        api('/reset', { method: 'POST', body: { tok: tok, pass: f.p1.value } }).then(function () { history.replaceState(null, '', '/'); boot(); }).catch(function (er) { $('#rm').textContent = er.message; });
      };
    }).catch(function (e) { history.replaceState(null, '', '/'); renderLogin(e.message); });
  }
  // Müvəqqəti şifrə ilə ilk giriş: öz şifrəsini qoymadan içəri buraxılmır
  function renderForce() {
    document.title = 'Şifrənizi təyin edin · Odeo Mail';
    root.innerHTML = '<div class="login"><form class="lcard" id="ff"><div class="lhd">' + lockup() + '<span class="ldom">' + esc(S.me.email) + '</span></div>' +
      '<p style="margin:0">Müvəqqəti şifrə ilə daxil oldunuz. Davam etmək üçün yalnız sizin biləcəyiniz yeni şifrə qoyun.</p>' +
      '<input type="email" name="u" value="' + esc(S.me.email) + '" autocomplete="username" hidden>' +
      (S.lp ? '' : '<label class="fld"><span>Müvəqqəti şifrə</span><input class="in" name="po" type="password" autocomplete="current-password" required></label>') +
      '<label class="fld"><span>Yeni şifrə (ən azı 8 simvol)</span><input class="in" name="p1" type="password" autocomplete="new-password" minlength="8" required></label>' +
      '<label class="fld"><span>Şifrəni təkrarlayın</span><input class="in" name="p2" type="password" autocomplete="new-password" minlength="8" required></label>' +
      '<div class="msg" id="fm" role="alert"></div><button class="btn">Saxla və davam et</button>' +
      '<button type="button" class="btn sec" id="flo">Çıxış</button></form>' + credit() + '</div>';
    var f = $('#ff'); (f.po || f.p1).focus();
    $('#flo').onclick = function () { api('/logout', { method: 'POST' }).then(function () { S.me = null; S.lp = null; renderLogin(); }); };
    f.onsubmit = function (e) {
      e.preventDefault();
      if (f.p1.value !== f.p2.value) { $('#fm').textContent = 'Şifrələr eyni deyil'; return; }
      api('/password', { method: 'POST', body: { old: S.lp || f.po.value, pass: f.p1.value } }).then(function () { S.lp = null; toast('Şifrəniz saxlanıldı'); boot(); }).catch(function (er) { $('#fm').textContent = er.message; });
    };
  }

  // ---------------------------------------------------------------- əsas çərçivə
  function shell() {
    root.innerHTML = '<div class="app" id="app"><aside class="side" id="side" aria-label="Qovluqlar"></aside>' +
      '<section class="list" id="list" aria-label="Məktublar"></section><section class="read" id="read" aria-label="Məktub"></section>' +
      '<button class="btn fab" id="fab" aria-label="Yeni məktub">' + ic('pen') + '<span>Yaz</span></button><nav class="tabbar" id="tabbar" aria-label="Əsas menyu"></nav></div><div class="offline hide" id="offl">İnternet bağlantısı yoxdur. Bağlantı gələn kimi yenilənəcək</div>';
    $('#fab').onclick = function () { compose({ mode: 'new' }); };
    $('#app').addEventListener('click', function (e) { if (e.target.id === 'app') $('#app').classList.remove('drawer'); });
    $('#tabbar').onclick = tabClick;
    renderSide(); renderList(); renderRead(); instBanner();
    pushCheck().then(pushAsk);
  }
  // ---------------------------------------------------------------- telefona push bildiriş (app bağlı olsa da)
  var PUSH = { ok: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, on: false };
  function u8(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function pushCheck() {
    if (!PUSH.ok) return Promise.resolve(false);
    return navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); }).then(function (sb) {
      PUSH.on = !!sb && Notification.permission === 'granted';
      // Abunəni serverlə hər açılışda tutuşdururuq (cihazda başqa istifadəçi girmiş ola bilər)
      if (PUSH.on) api('/push/sub', { method: 'POST', body: { sub: sb.toJSON() } }).catch(function () {});
      return PUSH.on;
    }).catch(function () { return false; });
  }
  function pushOn() {
    if (!PUSH.ok) return Promise.reject(new Error(isIOS() && !isApp() ? 'iPhone-da bildiriş üçün əvvəl Odeo Mail-i ana ekrana əlavə edin və oradan açın' : 'Bu brauzer push bildirişi dəstəkləmir'));
    return Notification.requestPermission().then(function (pm) {
      if (pm !== 'granted') throw new Error(pm === 'denied' ? 'Bildirişlər telefonun ayarlarında bağlanıb. Ayarlar → Bildirişlər → Odeo Mail bölməsindən icazə verin' : 'İcazə verilmədi');
      return Promise.all([api('/push/key'), navigator.serviceWorker.ready]);
    }).then(function (a) {
      if (!a[0].key) throw new Error('Serverdə bildiriş açarı qurulmayıb');
      return a[1].pushManager.getSubscription().then(function (old) { return old || a[1].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(a[0].key) }); });
    }).then(function (sb) { return api('/push/sub', { method: 'POST', body: { sub: sb.toJSON() } }); })
      .then(function () { PUSH.on = true; });
  }
  function pushOff(quiet) {
    if (!PUSH.ok) return Promise.resolve();
    return navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); }).then(function (sb) {
      if (!sb) return; var ep = sb.endpoint;
      return sb.unsubscribe().then(function () { return api('/push/unsub', { method: 'POST', body: { endpoint: ep } }); });
    }).then(function () { PUSH.on = false; }).catch(function (e) { if (!quiet) toast(e.message); });
  }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
  function pushBlock() {
    var h = '<div class="pshb"><div><b>Telefona bildiriş</b><span>' + (PUSH.on ? 'Bu cihazda açıqdır. Poçt bağlı olsa da yeni məktub xəbəri gəlir' : 'Yeni məktub gələndə poçt bağlı olsa da xəbər verir') + '</span></div>';
    if (!PUSH.ok) return h + '</div><p class="note">' + (isIOS() && !isApp() ? 'iPhone-da əvvəl Odeo Mail-i ana ekrana əlavə edin: Safari-də Paylaş → «Ana ekrana əlavə et». Sonra ana ekrandan açıb burada bildirişi yandırın' : 'Bu brauzer push bildirişi dəstəkləmir') + '</p>';
    return h + (PUSH.on ? '<button class="btn sec" id="pshtest">Yoxla</button><button class="btn sec" id="pshoff">Söndür</button>' : '<button class="btn" id="pshon">Aç</button>') + '</div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#pshon,#pshoff,#pshtest,#pshask,#pshx'); if (!b) return;
    var redraw = function () { var c = $('.pshb'); if (c) { var w = document.createElement('div'); w.innerHTML = pushBlock(); c.replaceWith.apply(c, w.childNodes); } };
    if (b.id === 'pshx') { try { localStorage.setItem('om_pask', Date.now()); } catch (er) {} return $('#pshcard') && $('#pshcard').remove(); }
    b.disabled = true;
    if (b.id === 'pshon' || b.id === 'pshask') return pushOn().then(function () { toast('Bildirişlər açıldı'); var c = $('#pshcard'); if (c) c.remove(); redraw(); return api('/push/test', { method: 'POST' }); }).catch(function (er) { toast(er.message); b.disabled = false; });
    if (b.id === 'pshoff') return pushOff().then(function () { toast('Bu cihazda bildirişlər söndürüldü'); redraw(); });
    if (b.id === 'pshtest') return api('/push/test', { method: 'POST' }).then(function () { toast('Sınaq bildirişi göndərildi'); b.disabled = false; }).catch(function (er) { toast(er.message); b.disabled = false; });
  });
  // App kimi açılanda bir dəfə təklif (icazə yalnız toxunuşla istənə bilər)
  function pushAsk() {
    if (!PUSH.ok || PUSH.on || !isApp() || Notification.permission !== 'default' || $('#pshcard') || $('#instb')) return;
    try { if (Date.now() - (+localStorage.getItem('om_pask') || 0) < 7 * 864e5) return; } catch (e) {}
    var d = document.createElement('div'); d.className = 'instb'; d.id = 'pshcard';
    d.innerHTML = '<span class="pshi">' + ic('bell') + '</span><div><b>Yeni məktubdan xəbər tutun</b><span>Poçt bağlı olsa da telefona bildiriş gələcək</span></div><button class="btn" id="pshask">Aç</button><button class="ib sm" id="pshx" aria-label="Bağla">' + ic('x') + '</button>';
    document.body.appendChild(d);
  }
  // Bildirişə toxunanda: xidmət işçisi açıq pəncərəyə məktubu açmağı deyir
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { var d = e.data || {}; if (d.open && S.me) openFromPush(+d.open); });
  function openFromPush(id) {
    if (!id) return;
    if (S.page !== 'mail') { S.page = 'mail'; S.folder = 'inbox'; restoreMail(); loadList(); }
    openMsg(id).catch(function () {}); loadCounts();
  }
  // ---------------------------------------------------------------- telefonda alt menyu (app görünüşü)
  function renderTabs() {
    var t = $('#tabbar'); if (!t) return;
    var n = (S.counts && S.counts.inbox) || 0, pg = S.page;
    var it = [['mail', 'inbox', 'Poçt', pg === 'mail' && S.folder !== 'starred'], ['starred', 'star', 'Ulduzlu', pg === 'mail' && S.folder === 'starred'], ['contacts', 'users', 'Kontaktlar', pg === 'contacts'], ['settings', 'gear', 'Ayarlar', pg === 'settings' || pg === 'admin']];
    t.innerHTML = it.map(function (x) {
      return '<button class="tbi' + (x[0] === 'new' ? ' tnew' : '') + (x[3] ? ' on' : '') + '" data-t="' + x[0] + '"' + (x[3] ? ' aria-current="page"' : '') + '><span class="tab-ic">' + ic(x[1]) + (x[0] === 'mail' && n ? '<b>' + (n > 99 ? '99+' : n) + '</b>' : '') + '</span><span class="tab-lbl">' + x[2] + '</span></button>';
    }).join('');
  }
  function tabClick(e) {
    var b = e.target.closest('[data-t]'); if (!b) return;
    var t = b.dataset.t, app = $('#app');
    if (navigator.vibrate) try { navigator.vibrate(8); } catch (er) {}
    if (t === 'contacts') { S.srch = 0; return renderContacts(); }
    if (t === 'settings') { S.srch = 0; return renderSettings(); }
    var wasMail = S.page === 'mail', want = t === 'starred' ? 'starred' : 'inbox';
    S.srch = 0;
    if (!wasMail || (S.folder !== want && !S.q)) {
      S.page = 'mail'; S.folder = want; S.q = ''; S.adv = null; S.filt = ''; S.sel = null; S.checked = {}; app.classList.remove('reading'); restoreMail(); loadList();
      try { localStorage.setItem('om_folder', S.folder); } catch (er) {}
    } else {
      if (S.q || S.adv) { S.q = ''; S.adv = null; loadList(); }
      var r = $('.rows'); if (r) r.scrollTo({ top: 0, behavior: 'smooth' });
    }
    renderSide();
  }
  // Ana ekrana əlavə təklifi: yalnız telefonda, app kimi açılmayanda, 14 gündə bir
  var instEvt = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); instEvt = e; instBanner(); });
  addEventListener('appinstalled', function () { var b = $('#instb'); if (b) b.remove(); toast('Odeo Mail ana ekrana əlavə olundu'); });
  function isApp() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function instBanner() {
    if (isApp() || innerWidth > 860 || $('#instb') || !$('#app')) return;
    try { if (Date.now() - (+localStorage.getItem('om_inst') || 0) < 14 * 864e5) return; } catch (e) {}
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    if (!ios && !instEvt) return;
    var d = document.createElement('div'); d.className = 'instb'; d.id = 'instb';
    d.innerHTML = '<img src="/icon-180.png" alt=""><div><b>Odeo Mail-i telefona qurun</b><span>' + (ios ? 'Aşağıda ' + IOS_SHARE + ' düyməsinə, sonra «Ana ekrana əlavə et» seçiminə toxunun' : 'Ana ekrandan app kimi açılacaq, yeni məktublar bir toxunuşla') + '</span></div>' +
      (ios ? '' : '<button class="btn" id="instgo">Qur</button>') + '<button class="ib sm" id="instx" aria-label="Bağla">' + ic('x') + '</button>';
    document.body.appendChild(d);
    d.onclick = function (e) {
      if (e.target.closest('#instgo') && instEvt) { instEvt.prompt(); instEvt.userChoice.then(function () { instEvt = null; d.remove(); }); return; }
      if (e.target.closest('#instx')) { try { localStorage.setItem('om_inst', Date.now()); } catch (er) {} d.remove(); }
    };
  }
  var IOS_SHARE = '<svg class="i" viewBox="0 0 24 24" aria-label="Paylaş" style="vertical-align:-3px;width:16px;height:16px"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function sideBtn(f, label, icon, n, extra) {
    return '<button class="fl' + (S.page === 'mail' && S.folder === f ? ' on' : '') + '" data-f="' + f + '"' + (extra || '') + '>' + icon + '<span>' + esc(label) + '</span>' + (n ? '<b>' + n + '</b>' : '') + '</button>';
  }
  function renderSide() {
    var s = $('#side'); if (!s) return;
    var c = S.counts, q = c.quota_mb ? Math.min(100, Math.round((c.used_bytes || 0) / (c.quota_mb * 1048576) * 100)) : 0;
    var show = { snoozed: c.snoozed, outbox: c.outbox_n };
    s.innerHTML = '<div class="brand">' + lockup() + '<span class="mlock">' + ODEO_ICON + '<b>Mail</b></span>' + '<span class="bdom">' + (S.logo ? '<img class="clogo sm" alt="" src="/api/brand/logo?v=' + S.logo + '">' : '') + '<span>' + esc(S.company || S.domain) + '</span></span></div>' +
      '<button class="btn" id="newb">' + ic('pen') + 'Yeni məktub</button><nav class="snav">' +
      SYSF.map(function (f) {
        if ((f[0] === 'snoozed' || f[0] === 'outbox') && !show[f[0]]) return '';
        var n = f[0] === 'drafts' ? (c.drafts_n || 0) : f[0] === 'unread' ? (c.inbox || 0) : f[0] === 'snoozed' ? c.snoozed : f[0] === 'outbox' ? c.outbox_n : (f[0] === 'inbox' || f[0] === 'spam') ? (c[f[0]] || 0) : 0;
        return sideBtn(f[0], f[1], ic(f[2]), n, ' data-drop="' + f[0] + '"');
      }).join('') +
      '<div class="sh"><span>Qovluqlarım</span><button class="ib sm" id="nfb" aria-label="Yeni qovluq" title="Yeni qovluq">' + ic('plus') + '</button></div>' +
      (S.ufolders.length ? S.ufolders.map(function (u) { return sideBtn('f' + u.id, u.name, ic('folder'), c['f' + u.id] || 0, ' data-drop="f' + u.id + '"'); }).join('') : '<p class="sempty">Məktubları qruplaşdırmaq üçün qovluq yaradın</p>') +
      (S.labels.length ? '<div class="sh"><span>Etiketlər</span><button class="ib sm" id="nlb" aria-label="Yeni etiket" title="Yeni etiket">' + ic('plus') + '</button></div>' + S.labels.map(function (l) { return sideBtn('l' + l.id, l.name, '<i class="dot" style="background:' + esc(l.color) + '"></i>', 0); }).join('') : '<div class="sh"><span>Etiketlər</span><button class="ib sm" id="nlb" aria-label="Yeni etiket" title="Yeni etiket">' + ic('plus') + '</button></div>') +
      '<div class="sh"></div>' +
      '<button class="fl' + (S.page === 'contacts' ? ' on' : '') + '" data-p="contacts">' + ic('book') + '<span>Kontaktlar</span></button>' +
      (S.me.role === 'admin' ? '<button class="fl' + (S.page === 'admin' ? ' on' : '') + '" data-p="admin">' + ic('users') + '<span>İdarəetmə</span></button>' : '') +
      '<button class="fl' + (S.page === 'settings' ? ' on' : '') + '" data-p="settings">' + ic('gear') + '<span>Ayarlar</span></button></nav>' +
      '<div class="quota"><span>' + fsize(c.used_bytes) + ' / ' + fsize((c.quota_mb || 0) * 1048576) + ' istifadə olunub</span><div class="qbar' + (q > 90 ? ' full' : '') + '"><i style="width:' + q + '%"></i></div></div>' +
      '<div class="fzc" role="group" aria-label="Şrift ölçüsü"><button class="ib sm" id="fzm" aria-label="Şrifti kiçilt" title="Şrifti kiçilt">A−</button><span>' + Math.round(PR.fz * 100) + '%</span><button class="ib sm" id="fzp" aria-label="Şrifti böyüt" title="Şrifti böyüt">A+</button><button class="ib sm" id="thb" aria-label="Tema dəyiş" title="Tema: ' + ({ auto: 'sistemə uyğun', light: 'açıq', dark: 'qaranlıq' }[PR.theme]) + '">' + ic(PR.theme === 'dark' ? 'moon' : PR.theme === 'light' ? 'sun' : 'auto') + '</button></div>' +
      '<button class="who" id="whob">' + avHtml(S.me.email, S.me.name) + '<span style="min-width:0;flex:1"><b>' + esc(S.me.name || S.me.email) + '</b><span>' + esc(S.me.email) + '</span></span>' + ic('out') + '</button>' +
      '<a class="sodeo" href="https://odeo.az/?utm_source=odeo-mail&utm_medium=app&utm_campaign=' + encodeURIComponent(S.domain) + '" target="_blank" rel="noopener">' + ODEO_ICON + '<span>Odeo Mail · odeo.az</span></a>';
    renderTabs();
    s.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'fzm' || b.id === 'fzp') { setPref('fz', Math.round(Math.min(1.4, Math.max(0.85, PR.fz + (b.id === 'fzp' ? 0.05 : -0.05))) * 100) / 100); return renderSide(); }
      if (b.id === 'thb') { setPref('theme', { auto: 'light', light: 'dark', dark: 'auto' }[PR.theme] || 'auto'); toast({ auto: 'Tema: sistemə uyğun', light: 'Tema: açıq', dark: 'Tema: qaranlıq' }[PR.theme]); return renderSide(); }
      if (b.id === 'nfb') return folderDlg();
      if (b.id === 'nlb') return labelDlg();
      $('#app').classList.remove('drawer');
      if (b.id === 'newb') return compose({ mode: 'new' });
      if (b.id === 'whob') return confirmDlg('Çıxış edilsin?', 'Bu cihazda poçtdan çıxacaqsınız.', 'Çıxış', function () { pushOff(true).then(function () { return api('/logout', { method: 'POST' }); }).then(function () { location.reload(); }); }, true);
      if (b.dataset.p === 'admin') return renderAdmin();
      if (b.dataset.p === 'settings') return renderSettings();
      if (b.dataset.p === 'contacts') return renderContacts();
      if (b.dataset.f) { S.srch = 0; S.page = 'mail'; S.folder = b.dataset.f; S.q = ''; S.adv = null; S.filt = ''; S.sel = null; S.checked = {}; $('#app').classList.remove('reading'); restoreMail(); loadList(); try { localStorage.setItem('om_folder', S.folder); } catch (er) {} }
    };
    // Məktubu qovluğa sürüşdürüb atmaq
    s.ondragover = function (e) { var t = e.target.closest('[data-drop]'); if (t) { e.preventDefault(); t.classList.add('dropon'); } };
    s.ondragleave = function (e) { var t = e.target.closest('[data-drop]'); if (t) t.classList.remove('dropon'); };
    s.ondrop = function (e) {
      var t = e.target.closest('[data-drop]'); if (!t) return; e.preventDefault(); t.classList.remove('dropon');
      var ids = String(e.dataTransfer.getData('text/x-om') || '').split(',').filter(Boolean).map(Number); if (!ids.length) return;
      var to = t.dataset.drop, mv = to === 'starred' ? null : to === 'unread' ? null : to;
      if (to === 'starred') return doBulk(ids, { starred: 1 }, 'Ulduzlandı');
      if (to === 'unread') return doBulk(ids, { seen: 0 }, 'Oxunmamış edildi');
      if (to === 'sent' || to === 'drafts' || to === 'snoozed' || to === 'outbox') return toast('Bu qovluğa köçürmək olmaz');
      doBulk(ids, { move: mv === 'trash' ? 'trash' : mv }, fname(to) + ' qovluğuna köçürüldü');
    };
  }
  // Profil şəkli varsa şəkil, yoxdursa baş hərflər
  S.av = {};
  function avHtml(email, name, cls) {
    email = String(email || '').toLowerCase(); var v = S.av[email];
    if (v) return '<span class="av ph' + (cls ? ' ' + cls : '') + '"><img alt="" loading="lazy" src="/api/avatar/' + encodeURIComponent(email) + '?v=' + v + '"></span>';
    return '<span class="av' + (cls ? ' ' + cls : '') + '"' + avStyle(email) + '>' + esc(initials(name || email)) + '</span>';
  }
  function loadAvatars() { return api('/avatars').then(function (j) { S.av = j.list || {}; }).catch(function () {}); }
  // Rəngli ad nişanı: rəng göndərənin ünvanından alınır, tema üçün CSS-də uyğunlaşdırılır
  function avStyle(seed) { return PR.avatars ? ' data-h style="--h:' + hue(seed) + '"' : ''; }
  function restoreMail() {
    $('#app').classList.remove('adm');
    if ($('#list')) { renderSide(); return; }
    var pg = $('.page'); if (pg) pg.remove();
    var app = $('#app'); app.insertAdjacentHTML('beforeend', '<section class="list" id="list" aria-label="Məktublar"></section><section class="read" id="read" aria-label="Məktub"></section>');
    renderSide(); renderList(); renderRead();
  }
  function loadCounts() {
    return api('/folders').then(function (j) {
      var c = { quota_mb: j.quota_mb, used_bytes: j.used_bytes, snoozed: j.snoozed };
      j.folders.forEach(function (f) {
        c[f.folder] = f.folder === 'inbox' || f.folder === 'spam' || /^f\d+$/.test(f.folder) ? f.unread : 0;
        if (f.folder === 'drafts') c.drafts_n = f.n; if (f.folder === 'outbox') c.outbox_n = f.n;
      });
      S.ufolders = j.ufolders || []; S.labels = j.labels || [];
      if (S.lastIn && j.last_in > S.lastIn) newMailAlert(c.inbox);
      S.lastIn = j.last_in; S.counts = c; renderSide();
      document.title = (c.inbox ? '(' + c.inbox + ') ' : '') + fname(S.folder) + ' · Odeo Mail';
      if (navigator.setAppBadge) { if (c.inbox) navigator.setAppBadge(c.inbox).catch(function () {}); else navigator.clearAppBadge && navigator.clearAppBadge().catch(function () {}); }
    }).catch(function () {});
  }
  function newMailAlert(n) {
    if (PR.sound) beep();
    if (PUSH.on) return;
    if (PR.notify && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
      try { var no = new Notification('Odeo Mail · yeni məktub', { body: n ? n + ' oxunmamış məktub' : 'Yeni məktub var', icon: '/icon-192.png', tag: 'om-new' }); no.onclick = function () { focus(); no.close(); }; } catch (e) {}
    }
  }
  function beep() {
    try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.12, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.35); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.4); } catch (e) {}
  }
  function listQuery() {
    var qs = 'folder=' + encodeURIComponent(S.folder) + '&offset=' + S.off + '&sort=' + PR.sort;
    if (S.q) qs += '&q=' + encodeURIComponent(S.q);
    if (S.filt) qs += '&' + S.filt + '=1';
    if (S.adv) for (var k in S.adv) if (S.adv[k]) qs += '&' + k + '=' + encodeURIComponent(S.adv[k]);
    return qs;
  }
  function loadList(append, quiet) {
    if (!append) S.off = 0;
    return api('/messages?' + listQuery()).then(function (j) {
      S.list = append ? S.list.concat(j.messages) : j.messages; S.more = j.messages.length === 60;
      renderList(!!quiet || !!append);
    }).catch(function (e) { if (e.message !== 'auth') toast(e.message); });
  }

  // ---------------------------------------------------------------- siyahı
  function renderList(keepScroll) {
    var L = $('#list'); if (!L) return;
    var sc = keepScroll && $('.rows') ? $('.rows').scrollTop : 0;
    var nCk = Object.keys(S.checked).length, F = S.folder, title = S.q || S.adv ? 'Axtarış nəticəsi' : fname(F);
    var chips = [['', 'Hamısı'], ['unread', 'Oxunmamış'], ['starred', 'Ulduzlu'], ['att', 'Qoşmalı']];
    var allCk = S.list.length && S.list.every(function (m) { return S.checked[m.id]; });
    L.innerHTML = '<div class="lhead"><button class="ib mb-menu" id="mnu" aria-label="Qovluqlar">' + ic('menu') + '</button><label class="srch">' + ic('search') + '<input id="q" type="search" placeholder="Məktublarda axtar" aria-label="Axtar" value="' + esc(S.q) + '"></label><button class="ib' + (S.adv ? ' on2' : '') + '" id="advb" aria-label="Ətraflı axtarış" title="Ətraflı axtarış">' + ic('filter') + '</button><button class="mb-me" id="meb" aria-label="Ayarlar">' + avHtml(S.me.email, S.me.name) + '</button></div>' +
      (nCk ? bulkBar(nCk, F) : '') +
      '<div class="ltitle"><label class="chk ca" aria-label="Hamısını seç" title="Hamısını seç"><input type="checkbox" id="cka"' + (allCk ? ' checked' : '') + '></label><b>' + esc(title) + '</b><span>' + S.list.length + (S.more ? '+' : '') + '</span>' +
      (S.adv ? '<button class="lk" id="advx">Axtarışı təmizlə</button>' : '') +
      '<button class="ib sm" id="srtb" aria-label="Sıralama" title="' + (PR.sort === 'old' ? 'Əvvəl köhnələr' : 'Əvvəl yenilər') + '">' + ic('sort') + '</button>' +
      '<button class="ib sm" id="lmb" aria-label="Qovluq əməliyyatları" title="Qovluq əməliyyatları">' + ic('more') + '</button><button class="ib sm" id="refb" aria-label="Yenilə" title="Yenilə">' + ic('sync') + '</button></div>' +
      (F === 'outbox' || F === 'drafts' || F === 'snoozed' ? '' : '<div class="chips" role="tablist">' + chips.map(function (c) { return '<button role="tab" class="cp' + (S.filt === c[0] ? ' on' : '') + '" data-cp="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>') +
      '<div class="ptr" id="ptr">' + ic('sync') + '</div>' +
      '<div class="rows" id="rows">' + (S.list.length ? rowsHtml() + (S.more ? '<button class="more" id="moreb">Daha köhnələri göstər</button>' : '') :
        '<div class="empty">' + emptyText(F) + '</div>') + '</div>';
    if (sc) $('.rows').scrollTop = sc;
    (function () { var rw = $('.rows'), fb = $('#fab'), last = 0; if (!rw || !fb) return; rw.addEventListener('scroll', function () { var y = rw.scrollTop; if (Math.abs(y - last) > 6) { fb.classList.toggle('mini', y > last && y > 40); last = y; } }, { passive: true }); })();
    var qt; $('#q').oninput = function () { clearTimeout(qt); var v = this.value; qt = setTimeout(function () { S.q = v.trim(); S.checked = {}; loadList(); }, 350); };
    L.onclick = function (e) {
      if (e.target.closest('#mnu')) return $('#app').classList.add('drawer');
      if (e.target.closest('#meb')) { S.srch = 0; return renderSettings(); }
      if (e.target.closest('#refb')) { var ic2 = $('#refb svg'); ic2.style.transition = 'transform .6s'; ic2.style.transform = 'rotate(360deg)'; loadCounts(); return loadList(); }
      if (e.target.closest('#moreb')) { S.off += 60; return loadList(true); }
      if (e.target.closest('#advb')) return advSearch();
      if (e.target.closest('#advx')) { S.adv = null; S.q = ''; return loadList(); }
      if (e.target.closest('#srtb')) { setPref('sort', PR.sort === 'old' ? 'new' : 'old'); toast(PR.sort === 'old' ? 'Əvvəl köhnə məktublar' : 'Əvvəl yeni məktublar'); return loadList(); }
      if (e.target.closest('#lmb')) return listMenu(e.target.closest('#lmb'));
      var cp = e.target.closest('[data-cp]'); if (cp) { S.filt = cp.dataset.cp; S.checked = {}; return loadList(); }
      var bb = e.target.closest('[data-b]'); if (bb) return bulk(bb.dataset.b, bb);
      if (e.target.closest('.chk')) return;
      var r = e.target.closest('.row'); if (!r) return;
      var id = +r.dataset.id;
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (S.checked[id]) delete S.checked[id]; else S.checked[id] = 1; return renderList(true); }
      if (S.folder === 'drafts') return openDraft(id);
      openMsg(id);
    };
    L.onkeydown = function (e) { var r = e.target.closest('.row'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } };
    L.onchange = function (e) {
      if (e.target.id === 'cka') { if (e.target.checked) S.list.forEach(function (m) { S.checked[m.id] = 1; }); else S.checked = {}; return renderList(true); }
      var c = e.target.closest('.chk input'); if (!c) return; var id = c.value; if (c.checked) S.checked[id] = 1; else delete S.checked[id]; renderList(true);
    };
    // Sürüşdürüb qovluğa atmaq (kompüter)
    L.ondragstart = function (e) {
      var r = e.target.closest('.row'); if (!r) return;
      var ids = S.checked[r.dataset.id] ? Object.keys(S.checked) : [r.dataset.id];
      e.dataTransfer.setData('text/x-om', ids.join(',')); e.dataTransfer.effectAllowed = 'move';
      var g = document.createElement('div'); g.className = 'dragg'; g.textContent = ids.length + ' məktub'; document.body.appendChild(g); e.dataTransfer.setDragImage(g, 10, 10); setTimeout(function () { g.remove(); }, 0);
    };
    var rows = $('#rows');
    rows.onscroll = function () { if (S.more && !S.loadingMore && rows.scrollTop + rows.clientHeight > rows.scrollHeight - 300) { S.loadingMore = true; S.off += 60; loadList(true).then(function () { S.loadingMore = false; }); } };
    touchList(rows);
  }
  function emptyText(F) {
    if (S.q || S.adv) return 'Heç nə tapılmadı';
    return { inbox: 'Gələnlər qovluğu boşdur', unread: 'Oxunmamış məktub yoxdur', starred: 'Ulduzlu məktub yoxdur. Vacib məktubu ulduzlayın, burada toplanacaq', snoozed: 'Ertələnmiş məktub yoxdur', outbox: 'Planlaşdırılmış məktub yoxdur', archive: 'Arxiv boşdur. Gələnlərdən götürmək istədiyiniz, amma silmək istəmədiyiniz məktubları arxivləyin', spam: 'Spam boşdur', trash: 'Zibil qutusu boşdur' }[F] || 'Bu qovluq boşdur';
  }
  function rowsHtml() {
    var out = '', last = '';
    S.list.forEach(function (m) {
      if (PR.groupdates && S.folder !== 'outbox') { var g = dayGroup(m.date); if (g !== last) { out += '<div class="dg">' + g + '</div>'; last = g; } }
      out += row(m);
    });
    return out;
  }
  function row(m) {
    var un = !m.seen && S.folder !== 'sent' && S.folder !== 'drafts' && S.folder !== 'outbox';
    var mine = S.folder === 'sent' || S.folder === 'drafts' || S.folder === 'outbox' || m.folder === 'sent';
    var who = mine ? 'Kimə: ' + (m.to_addr ? nameOf(String(m.to_addr).split(',')[0]) : '—') : (m.from_name || m.from_addr);
    var lbs = String(m.labels || '').split(',').filter(Boolean).map(labelOf).filter(Boolean);
    var tm = S.folder === 'outbox' && m.send_at ? '<time class="plan">' + ic('clock') + fmtWhen(m.send_at) + '</time>' : S.folder === 'snoozed' && m.snooze_until ? '<time class="plan">' + ic('clock') + fmtWhen(m.snooze_until) + '</time>' : '<time>' + fmtT(m.date) + '</time>';
    var seed = mine ? String(m.to_addr || '').split(',')[0] : m.from_addr;
    return '<div class="row' + (un ? ' un' : '') + (S.sel && S.sel.id === m.id ? ' on' : '') + (S.checked[m.id] ? ' ck' : '') + '" data-id="' + m.id + '" role="button" tabindex="0" draggable="true">' +
      '<label class="chk" aria-label="Seç"><input type="checkbox" value="' + m.id + '"' + (S.checked[m.id] ? ' checked' : '') + '></label>' +
      (PR.avatars ? avHtml(String(seed).replace(/.*</, '').replace(/>.*/, '').trim(), mine ? nameOf(seed) : (m.from_name || m.from_addr), 'ra') : '') +
      '<div class="rc"><div class="r1"><span class="fr">' + esc(who) + '</span>' + (m.has_att ? ic('clip') : '') + (m.starred ? '<span class="st">' + ic('star') + '</span>' : '') + tm + '</div>' +
      '<div class="r2">' + lbs.map(function (l) { return '<i class="lb" style="--c:' + esc(l.color) + '">' + esc(l.name) + '</i>'; }).join('') + '<span>' + esc(m.subject || '(mövzusuz)') + '</span>' + (S.q && m.folder && m.folder !== S.folder ? '<em class="fo">' + esc(fname(m.folder)) + '</em>' : '') + '</div>' +
      (PR.preview ? '<div class="r3">' + esc(m.snippet || '') + '</div>' : '') + '</div></div>';
  }
  function bulkBar(n, F) {
    var b = function (k, t, icn) { return '<button class="btn sec sm" data-b="' + k + '" title="' + t + '">' + (icn ? ic(icn) : '') + '<span>' + t + '</span></button>'; };
    // Siyahı sütunu dardır (telefonda da, kompüterdə də): əsas əməliyyatlar yazı ilə, qalanları «⋯» menyusunda
    {
      var main = F === 'trash' ? b('restore', 'Bərpa et', 'restore') + '<button class="btn dang sm" data-b="purge">' + ic('trash') + '<span>Həmişəlik sil</span></button>' :
        F === 'outbox' ? b('cancelplan', 'Planı ləğv et', 'x') :
        '<button class="btn dang sm" data-b="trash">' + ic('trash') + '<span>Sil</span></button>' + (F !== 'archive' ? b('archive', 'Arxivlə', 'archive') : b('inbox', 'Gələnlərə', 'inbox'));
      return '<div class="bulk mob"><button class="ib" data-b="none" aria-label="Seçimi ləğv et">' + ic('x') + '</button><b>' + n + '</b>' + main +
        (F === 'trash' || F === 'outbox' ? '' : '<button class="ib" data-b="mmore" aria-label="Daha çox əməliyyat">' + ic('more') + '</button>') + '</div>';
    }
  }
  function bulk(a, el) {
    var ids = Object.keys(S.checked).map(Number);
    if (a === 'none') { S.checked = {}; return renderList(true); }
    if (a === 'mmore') {
      var F2 = S.folder, o = [['seen', 'check', 'Oxundu et'], ['unseen', 'mail', 'Oxunmamış et'], ['move', 'folder', 'Qovluğa köçür'], ['label', 'tag', 'Etiket qoy'], ['snooze', 'clock', 'Ertələ'], ['star', 'star', 'Ulduzla'], F2 === 'spam' ? ['inbox', 'inbox', 'Spam deyil'] : ['spam', 'spam', 'Spam kimi işarələ']];
      return pop(el, '<div class="ph">' + ids.length + ' məktub</div>' + o.map(function (x) { return '<button data-v="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span></button>'; }).join(''), function (v) { setTimeout(function () { bulk(v, $('[data-b=mmore]') || el); }, 0); });
    }
    if (!ids.length) return;
    if (a === 'purge') return confirmDlg('Həmişəlik silinsin?', ids.length + ' məktub birdəfəlik silinəcək. Bunu geri qaytarmaq olmayacaq.', 'Həmişəlik sil', function () { doBulk(ids, { move: 'purge' }, 'Silindi'); });
    if (a === 'move') return pickFolder(el, function (f) { doBulk(ids, { move: f }, fname(f) + ' qovluğuna köçürüldü'); });
    if (a === 'label') return pickLabel(el, null, function (lid, on) { doBulk(ids, on ? { label_add: lid } : { label_del: lid }, on ? 'Etiket qoyuldu' : 'Etiket götürüldü', null, true); });
    if (a === 'snooze') return pickSnooze(el, function (t) { doBulk(ids, { snooze: t }, 'Ertələndi: ' + fmtWhen(t)); });
    if (a === 'cancelplan') return Promise.all(ids.map(function (id) { return api('/outbox/' + id + '/cancel', { method: 'POST' }); })).then(function () { toast('Plan ləğv edildi, məktublar qaralamaya qaytarıldı'); S.checked = {}; loadCounts(); loadList(); }).catch(function (e) { toast(e.message); });
    var body = a === 'seen' ? { seen: 1 } : a === 'unseen' ? { seen: 0 } : a === 'star' ? { starred: 1 } : { move: a };
    var msg = { seen: 'Oxundu edildi', unseen: 'Oxunmadı edildi', star: 'Ulduzlandı', trash: 'Zibil qutusuna atıldı', spam: 'Spama göndərildi', inbox: 'Gələnlərə qaytarıldı', restore: 'Bərpa olundu', archive: 'Arxivləndi' }[a];
    var undo = a === 'trash' || a === 'archive' ? function () { doBulk(ids, a === 'trash' ? { move: 'restore' } : { move: 'inbox' }, 'Geri qaytarıldı'); } : null;
    doBulk(ids, body, msg, undo);
  }
  function doBulk(ids, body, msg, undo, keepSel) {
    body.ids = ids;
    return api('/messages/bulk', { method: 'POST', body: body }).then(function () {
      toast(msg, undo); if (!keepSel) S.checked = {};
      if (S.sel && ids.indexOf(S.sel.id) >= 0 && (body.move || body.snooze)) { S.sel = null; $('#app').classList.remove('reading'); renderRead(); }
      loadCounts(); loadList(false, true);
    }).catch(function (e) { toast(e.message); });
  }
  // Açılan menyu (popover)
  function pop(anchor, html, onClick) {
    var old = $('.pop'); if (old) old.remove();
    var p = document.createElement('div'); p.className = 'pop'; p.setAttribute('role', 'menu'); p.innerHTML = html;
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    var left = Math.min(innerWidth - w - 8, Math.max(8, r.right - w)), top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    if (innerWidth <= 560) { p.classList.add('sheet'); } else { p.style.left = left + 'px'; p.style.top = top + 'px'; }
    function close() { p.remove(); document.removeEventListener('mousedown', out, true); document.removeEventListener('keydown', kk); }
    function out(e) { if (!p.contains(e.target) && !anchor.contains(e.target)) close(); }
    function kk(e) { if (e.key === 'Escape') close(); }
    setTimeout(function () { document.addEventListener('mousedown', out, true); document.addEventListener('keydown', kk); }, 0);
    p.onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; var keep = onClick(b.dataset.v, b, e); if (keep !== true) close(); };
    var first = p.querySelector('button'); if (first) first.focus();
    return p;
  }
  function pickFolder(anchor, fn, exclude) {
    var opts = [['inbox', 'Gələnlər', 'inbox'], ['archive', 'Arxiv', 'archive']].concat(S.ufolders.map(function (u) { return ['f' + u.id, u.name, 'folder']; })).filter(function (o) { return o[0] !== exclude; });
    pop(anchor, '<div class="ph">Qovluğa köçür</div>' + opts.map(function (o) { return '<button data-v="' + o[0] + '">' + ic(o[2]) + esc(o[1]) + '</button>'; }).join('') + '<hr><button data-v="+">' + ic('plus') + 'Yeni qovluq…</button>', function (v) {
      if (v === '+') return folderDlg(null, function (id) { fn('f' + id); });
      fn(v);
    });
  }
  function pickLabel(anchor, m, fn) {
    var has = m ? String(m.labels || '') : '';
    pop(anchor, '<div class="ph">Etiket</div>' + (S.labels.length ? S.labels.map(function (l) { var on = has.indexOf(',' + l.id + ',') >= 0; return '<button data-v="' + l.id + '" class="' + (on ? 'on' : '') + '"><i class="dot" style="background:' + esc(l.color) + '"></i>' + esc(l.name) + (on ? ic('check') : '') + '</button>'; }).join('') : '<p class="note" style="padding:6px 10px;margin:0">Hələ etiket yoxdur</p>') + '<hr><button data-v="+">' + ic('plus') + 'Yeni etiket…</button>', function (v, b) {
      if (v === '+') return labelDlg(null, function (id) { fn(id, true); });
      fn(+v, m ? !b.classList.contains('on') : true);
    });
  }
  function snoozeTimes() {
    var n = new Date(), t = function (d, h) { var x = new Date(n); x.setDate(n.getDate() + d); x.setHours(h, 0, 0, 0); return x.getTime(); };
    var later = new Date(n.getTime() + 3 * 36e5); later.setMinutes(0, 0, 0);
    var mon = new Date(n); mon.setDate(n.getDate() + ((8 - n.getDay()) % 7 || 7)); mon.setHours(9, 0, 0, 0);
    var r = [];
    if (n.getHours() < 17) r.push(['Bu axşam', t(0, 18)]);
    r.push(['3 saat sonra', later.getTime()], ['Sabah səhər', t(1, 9)], ['Sabah günorta', t(1, 14)], ['Bazar ertəsi', mon.getTime()], ['1 həftə sonra', t(7, 9)]);
    return r;
  }
  function pickSnooze(anchor, fn, title) {
    var ts = snoozeTimes();
    pop(anchor, '<div class="ph">' + (title || 'Ertələ — məktub o vaxta qədər gizlənəcək') + '</div>' + ts.map(function (x) { return '<button data-v="' + x[1] + '">' + ic('clock') + '<span>' + x[0] + '</span><em>' + fmtWhen(x[1]) + '</em></button>'; }).join('') +
      '<hr><div class="pcustom"><input type="datetime-local" class="in" id="pdt" aria-label="Tarix və saat"><button class="btn sm" data-v="custom">Seç</button></div>', function (v, b, e) {
        if (v === 'custom') { var d = $('#pdt').value; if (!d) { $('#pdt').focus(); return true; } var t = new Date(d).getTime(); if (!(t > Date.now() + 60000)) { toast('Gələcək bir vaxt seçin'); return true; } return fn(t); }
        fn(+v);
      });
    var dt = $('#pdt'); if (dt) { var x = new Date(Date.now() + 864e5); x.setHours(9, 0, 0, 0); dt.value = new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); }
  }
  function listMenu(anchor) {
    var F = S.folder, o = [];
    o.push(['markall', 'check', 'Hamısını oxundu et']);
    if (F === 'trash') o.push(['empty', 'trash', 'Zibil qutusunu boşalt']);
    if (F === 'spam') o.push(['empty', 'trash', 'Spamı boşalt']);
    o.push(['dates', 'clock', (PR.groupdates ? 'Tarix başlıqlarını gizlət' : 'Tarixlərə görə qruplaşdır')]);
    o.push(['prev', 'text', (PR.preview ? 'Önizləmə mətnini gizlət' : 'Önizləmə mətnini göstər')]);
    if (/^f\d+$/.test(F)) { o.push(['rename', 'pen', 'Qovluğun adını dəyiş']); o.push(['delf', 'trash', 'Qovluğu sil']); }
    if (/^l\d+$/.test(F)) { o.push(['ledit', 'pen', 'Etiketi dəyiş']); o.push(['ldel', 'trash', 'Etiketi sil']); }
    pop(anchor, o.map(function (x) { return '<button data-v="' + x[0] + '">' + ic(x[1]) + esc(x[2]) + '</button>'; }).join(''), function (v) {
      var f = F === 'unread' || F === 'starred' || /^l/.test(F) ? 'inbox' : F;
      if (v === 'markall') return api('/messages/markall', { method: 'POST', body: { folder: f } }).then(function (j) { toast(j.n ? j.n + ' məktub oxundu edildi' : 'Oxunmamış məktub yox idi'); loadCounts(); loadList(false, true); });
      if (v === 'empty') return confirmDlg(fname(F) + ' boşaldılsın?', 'Bu qovluqdakı bütün məktublar birdəfəlik silinəcək. Bunu geri qaytarmaq olmayacaq.', 'Boşalt', function () { api('/messages/empty', { method: 'POST', body: { folder: F } }).then(function (j) { toast(j.n + ' məktub silindi'); loadCounts(); loadList(); }); });
      if (v === 'dates') { setPref('groupdates', PR.groupdates ? 0 : 1); return renderList(true); }
      if (v === 'prev') { setPref('preview', PR.preview ? 0 : 1); return renderList(true); }
      var uf = S.ufolders.filter(function (u) { return 'f' + u.id === F; })[0], lb = labelOf(F.slice(1));
      if (v === 'rename') return folderDlg(uf);
      if (v === 'delf') return confirmDlg('«' + uf.name + '» qovluğu silinsin?', 'İçindəki məktublar silinmir, Gələnlər qovluğuna qaytarılır.', 'Sil', function () { api('/ufolders', { method: 'POST', body: { remove: uf.id } }).then(function () { S.folder = 'inbox'; toast('Qovluq silindi'); loadCounts().then(function () { loadList(); }); }); });
      if (v === 'ledit') return labelDlg(lb);
      if (v === 'ldel') return confirmDlg('«' + lb.name + '» etiketi silinsin?', 'Məktublar silinmir, sadəcə etiket götürülür.', 'Sil', function () { api('/labels', { method: 'POST', body: { remove: lb.id } }).then(function () { S.folder = 'inbox'; toast('Etiket silindi'); loadCounts().then(function () { loadList(); }); }); });
    });
  }
  function folderDlg(uf, after) {
    var o = dlg('<h3>' + (uf ? 'Qovluğun adı' : 'Yeni qovluq') + xbtn() + '</h3><form id="fdf" style="display:flex;flex-direction:column;gap:12px"><label class="fld"><span>Ad</span><input class="in" name="n" maxlength="60" required value="' + esc(uf ? uf.name : '') + '" placeholder="Məsələn: Müqavilələr"></label><div class="acts"><button type="button" class="btn sec" data-x>Ləğv et</button><button class="btn">' + (uf ? 'Saxla' : 'Yarat') + '</button></div></form>');
    var f = $('#fdf', o); f.n.focus(); f.n.select();
    f.onsubmit = function (e) { e.preventDefault(); api('/ufolders', { method: 'POST', body: { id: uf && uf.id, name: f.n.value } }).then(function (j) { o._close(); toast(uf ? 'Saxlanıldı' : 'Qovluq yaradıldı'); loadCounts(); if (after) after(j.id); }).catch(function (er) { toast(er.message); }); };
  }
  var LCOL = ['#557A6C', '#2457A6', '#A4492B', '#6B3F8C', '#8A5A12', '#116B6B', '#8A2638', '#3A4150'];
  function labelDlg(lb, after) {
    var o = dlg('<h3>' + (lb ? 'Etiketi dəyiş' : 'Yeni etiket') + xbtn() + '</h3><form id="ldf" style="display:flex;flex-direction:column;gap:12px"><label class="fld"><span>Ad</span><input class="in" name="n" maxlength="40" required value="' + esc(lb ? lb.name : '') + '" placeholder="Məsələn: Təcili"></label>' +
      '<div class="fld"><span>Rəng</span><div class="sw">' + LCOL.map(function (c, i) { return '<label><input type="radio" name="c" value="' + c + '"' + ((lb ? lb.color === c : i === 0) ? ' checked' : '') + '><i style="background:' + c + '"></i></label>'; }).join('') + '</div></div>' +
      '<div class="acts"><button type="button" class="btn sec" data-x>Ləğv et</button><button class="btn">' + (lb ? 'Saxla' : 'Yarat') + '</button></div></form>');
    var f = $('#ldf', o); f.n.focus();
    f.onsubmit = function (e) { e.preventDefault(); api('/labels', { method: 'POST', body: { id: lb && lb.id, name: f.n.value, color: (f.querySelector('[name=c]:checked') || {}).value } }).then(function (j) { o._close(); toast(lb ? 'Saxlanıldı' : 'Etiket yaradıldı'); loadCounts(); if (after) after(j.id); }).catch(function (er) { toast(er.message); }); };
  }
  function advSearch() {
    var a = S.adv || {}, d = function (t) { if (!t) return ''; var x = new Date(+t); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
    var o = dlg('<h3>Ətraflı axtarış' + xbtn() + '</h3><form id="asf" style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="g2"><label class="fld"><span>Kimdən</span><input class="in" name="from" value="' + esc(a.from || '') + '" placeholder="ad və ya ünvan"></label><label class="fld"><span>Kimə</span><input class="in" name="to" value="' + esc(a.to || '') + '"></label></div>' +
      '<label class="fld"><span>Mövzuda</span><input class="in" name="subj" value="' + esc(a.subj || '') + '"></label>' +
      '<label class="fld"><span>Mətndə istənilən söz</span><input class="in" name="q" value="' + esc(S.q || '') + '"></label>' +
      '<div class="g2"><label class="fld"><span>Bu tarixdən</span><input class="in" type="date" name="after" value="' + d(a.after) + '"></label><label class="fld"><span>Bu tarixə qədər</span><input class="in" type="date" name="before" value="' + d(a.before ? a.before - 864e5 : 0) + '"></label></div>' +
      '<div class="g2"><label class="fld"><span>Harada</span><select class="in" name="scope"><option value="">Yalnız «' + esc(fname(S.folder)) + '»</option><option value="all"' + (a.scope === 'all' ? ' selected' : '') + '>Bütün qovluqlar</option></select></label>' +
      '<label class="fld"><span>Etiket</span><select class="in" name="label"><option value="">İstənilən</option>' + S.labels.map(function (l) { return '<option value="' + l.id + '"' + (String(a.label) === String(l.id) ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="tg"><input type="checkbox" name="att"' + (a.att ? ' checked' : '') + '><span>Yalnız qoşması olanlar</span></label>' +
      '<div class="acts"><button type="button" class="btn sec" id="asr">Təmizlə</button><button class="btn">' + ic('search') + 'Axtar</button></div></form>');
    var f = $('#asf', o); f.from.focus();
    $('#asr', o).onclick = function () { S.adv = null; S.q = ''; o._close(); loadList(); };
    f.onsubmit = function (e) {
      e.preventDefault();
      var x = { from: f.from.value.trim(), to: f.to.value.trim(), subj: f.subj.value.trim(), scope: f.scope.value, label: f.label.value, att: f.att.checked ? 1 : '', after: f.after.value ? new Date(f.after.value + 'T00:00').getTime() : '', before: f.before.value ? new Date(f.before.value + 'T00:00').getTime() + 864e5 : '' };
      var any = Object.keys(x).some(function (k) { return x[k]; });
      S.adv = any ? x : null; S.q = f.q.value.trim(); S.checked = {}; o._close(); loadList();
    };
  }
  // Telefonda: sürüşdürmə (sola — sil, sağa — arxiv) və aşağı çəkib yeniləmə
  function touchList(rows) {
    var sx = 0, sy = 0, el = null, dx = 0, mode = '', pull = 0, ptr = $('#ptr');
    rows.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; sx = t.clientX; sy = t.clientY; dx = 0; mode = ''; el = e.target.closest('.row'); pull = 0;
    }, { passive: true });
    rows.addEventListener('touchmove', function (e) {
      var t = e.touches[0], mx = t.clientX - sx, my = t.clientY - sy;
      if (!mode) mode = Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) ? 'x' : Math.abs(my) > 8 ? 'y' : '';
      if (mode === 'x' && el && S.folder !== 'outbox' && S.folder !== 'drafts') {
        dx = Math.max(-140, Math.min(140, mx)); el.style.transform = 'translateX(' + dx + 'px)'; el.classList.add('swiping');
        el.dataset.sw = dx < -70 ? 'del' : dx > 70 ? 'arc' : ''; el.dataset.dir = dx < 0 ? 'l' : 'r';
      } else if (mode === 'y' && rows.scrollTop <= 0 && my > 0) {
        pull = Math.min(90, my * 0.5); ptr.style.height = pull + 'px'; ptr.classList.toggle('go', pull > 60);
      }
    }, { passive: true });
    // iOS jesti kəsəndə (touchcancel) çəkmə zonası açıq qalmasın
    rows.addEventListener('touchcancel', function () {
      if (el) { el.style.transform = ''; el.classList.remove('swiping'); el.dataset.sw = ''; el.dataset.dir = ''; }
      var pt = $('#ptr'); if (pt && !pt.classList.contains('spin')) { pt.style.height = '0'; pt.classList.remove('go'); }
      el = null; mode = ''; pull = 0;
    });
    rows.addEventListener('touchend', function () {
      ptr = $('#ptr') || ptr;
      if (mode === 'x' && el) {
        var act = el.dataset.sw, id = +el.dataset.id; el.style.transform = ''; el.classList.remove('swiping'); el.dataset.sw = ''; el.dataset.dir = '';
        if (act === 'del' && S.folder !== 'trash') doBulk([id], { move: 'trash' }, 'Zibil qutusuna atıldı', function () { doBulk([id], { move: 'restore' }, 'Geri qaytarıldı'); });
        if (act === 'arc' && S.folder !== 'archive') doBulk([id], { move: 'archive' }, 'Arxivləndi', function () { doBulk([id], { move: 'inbox' }, 'Geri qaytarıldı'); });
      }
      if (pull > 60) { ptr.classList.add('spin'); loadCounts(); var done = function () { var pt = $('#ptr'); [ptr, pt].forEach(function (x) { if (x) { x.classList.remove('spin', 'go'); x.style.height = '0'; } }); }; loadList().then(done, done); }
      else if (ptr) { ptr.style.height = '0'; ptr.classList.remove('go'); }
      el = null; mode = ''; pull = 0;
    });
  }

  // ---------------------------------------------------------------- oxuma
  function openMsg(id) {
    return api('/messages/' + id).then(function (j) {
      S.sel = j.message; S.thread = null;
      var x = S.list.filter(function (m) { return m.id === id; })[0]; if (x && !x.seen) { x.seen = 1; loadCounts(); }
      renderList(true); renderRead(); $('#app').classList.add('reading');
      if (PR.conv && S.sel.folder !== 'outbox') api('/messages/' + id + '/thread').then(function (t) { if (S.sel && S.sel.id === id && t.list.length > 1) { S.thread = t.list; renderThread(); } }).catch(function () {});
      var rb = $('.rbody'); if (rb) rb.scrollTop = 0;
    }).catch(function (e) { toast(e.message); });
  }
  function others(m) {
    var me = S.me.email.toLowerCase(), seen = {}, out = [];
    (String(m.to_addr || '') + ',' + String(m.cc_addr || '')).split(',').forEach(function (a) {
      var mm = a.match(/<([^>]+)>/), e = (mm ? mm[1] : a).trim().toLowerCase();
      if (!e || e.indexOf('@') < 0 || e === me || e === String(m.from_addr).toLowerCase() || seen[e]) return; seen[e] = 1; out.push(e);
    });
    return out;
  }
  function neighbour(d) {
    if (!S.sel) return null; var i = -1; S.list.forEach(function (x, k) { if (x.id === S.sel.id) i = k; });
    return i < 0 ? null : S.list[i + d] || null;
  }
  function warnings(m) {
    var w = [], dom = S.domain.toLowerCase(), fd = String(m.from_addr || '').split('@')[1] || '';
    if (m.folder === 'sent' || m.folder === 'drafts' || m.folder === 'outbox') return '';
    if (PR.extbanner && fd && fd !== dom) w.push('<div class="ban ext">' + ic('mail') + '<span>Bu məktub şirkətdən kənar ünvandan gəlib. Linklərə və fayllara diqqət edin</span></div>');
    var rt = String(m.reply_to || '').match(/[^\s<>,]+@([^\s<>,]+)/), dn = String(m.from_name || '').match(/[\w.-]+@([\w.-]+\.\w+)/);
    if ((rt && rt[1].toLowerCase() !== fd) || (dn && dn[1].toLowerCase() !== fd)) w.push('<div class="ban warn">' + ic('spam') + '<span>Ehtiyatlı olun: göndərənin adı və ya cavab ünvanı əsl ünvandan fərqlidir (' + esc(fd) + '). Bu, saxta məktub əlaməti ola bilər</span></div>');
    return w.join('');
  }
  function renderRead() {
    var R = $('#read'); if (!R) return;
    var m = S.sel;
    if (!m) { R.innerHTML = '<div class="blank"><div>' + seal('big') + '<div>Oxumaq üçün məktub seçin</div><div class="bsub">Odeo Mail · ' + esc(S.domain) + '</div><div class="kh">Klaviatura: <kbd>J</kbd> <kbd>K</kbd> keçid, <kbd>C</kbd> yeni məktub, <kbd>?</kbd> bütün qısayollar</div></div></div>'; return; }
    var F = m.folder, tb = function (id, k, t) { return '<button class="tb" id="' + id + '" title="' + t + '">' + ic(k) + '<span>' + t + '</span></button>'; };
    var pv = neighbour(-1), nx = neighbour(1);
    var h = '<div class="rtool"><button class="ib back" id="backb" aria-label="Geri">' + ic('back') + '</button>';
    if (F === 'outbox') h += tb('cpl', 'x', 'Planı ləğv et') + '<span class="sp"></span>';
    else {
      h += (F !== 'sent' ? tb('rep', 'reply', 'Cavab') : '') + (others(m).length && F !== 'sent' ? tb('rall', 'all', 'Hamıya') : '') + tb('fwb', 'fwd', 'Yönləndir') + '<span class="sp"></span>';
      h += (F === 'trash' ? tb('rst', 'restore', 'Bərpa et') + tb('prg', 'trash', 'Həmişəlik sil') :
        (F !== 'archive' ? '<button class="ib" id="arcb" title="Arxivlə (E)" aria-label="Arxivlə">' + ic('archive') + '</button>' : '<button class="ib" id="nsp" title="Gələnlərə qaytar" aria-label="Gələnlərə qaytar">' + ic('inbox') + '</button>') +
        '<button class="ib" id="mvb" title="Qovluğa köçür (V)" aria-label="Qovluğa köçür">' + ic('folder') + '</button><button class="ib" id="lbb" title="Etiket (L)" aria-label="Etiket">' + ic('tag') + '</button><button class="ib" id="snb" title="Ertələ (B)" aria-label="Ertələ">' + ic('clock') + '</button>' +
        '<button class="ib" id="del" title="Sil (#)" aria-label="Sil">' + ic('trash') + '</button>');
    }
    h += '<button class="ib' + (m.starred ? ' on' : '') + '" id="stb" aria-label="Ulduz" title="Ulduzla (S)">' + ic('star') + '</button><button class="ib" id="mrb" aria-label="Daha çox" title="Daha çox">' + ic('more') + '</button>' +
      '<span class="nav2"><button class="ib" id="pvb" aria-label="Əvvəlki" title="Əvvəlki (K)"' + (pv ? '' : ' disabled') + '>' + ic('up') + '</button><button class="ib" id="nxb" aria-label="Növbəti" title="Növbəti (J)"' + (nx ? '' : ' disabled') + '>' + ic('down') + '</button></span></div>';
    var lbs = String(m.labels || '').split(',').filter(Boolean).map(labelOf).filter(Boolean);
    h += '<div class="rbody"><h1>' + esc(m.subject || '(mövzusuz)') + '</h1>' +
      (lbs.length ? '<div class="lbs">' + lbs.map(function (l) { return '<span class="lb" style="--c:' + esc(l.color) + '">' + esc(l.name) + '<button data-lx="' + l.id + '" aria-label="Etiketi götür">' + ic('x') + '</button></span>'; }).join('') + '</div>' : '') +
      (F === 'outbox' && m.send_at ? '<div class="ban plan">' + ic('clock') + '<span>Bu məktub <b>' + esc(fmtWhen(m.send_at)) + '</b> avtomatik göndəriləcək</span></div>' : '') +
      (m.snooze_until && m.snooze_until > Date.now() ? '<div class="ban plan">' + ic('clock') + '<span>Ertələnib: ' + esc(fmtWhen(m.snooze_until)) + ' Gələnlərdə yenidən görünəcək</span><button id="unsn">Ertələməni ləğv et</button></div>' : '') +
      warnings(m) +
      '<div class="hdr">' + avHtml(m.from_addr, m.from_name) + '<div class="hmeta">' +
      '<div class="from"><button class="who2" id="snd" title="Göndərən haqqında"><b>' + esc(m.from_name || m.from_addr) + '</b>' + (m.from_name ? ' <span>&lt;' + esc(m.from_addr) + '&gt;</span>' : '') + '</button></div>' +
      '<div>Kimə: ' + esc(m.to_addr || '') + '</div>' + (m.cc_addr ? '<div>Surət: ' + esc(m.cc_addr) + '</div>' : '') + (m.bcc_addr ? '<div>Gizli surət: ' + esc(m.bcc_addr) + '</div>' : '') +
      '</div><time>' + fmtFull(m.date) + '</time></div><div id="thr"></div>';
    var files = (m.atts || []).filter(function (a) { return !(a.inline && a.cid && m.html && m.html.indexOf('cid:' + a.cid) >= 0); });
    if (files.length) h += '<div class="atts">' + files.map(function (a) {
      var ext = (a.name.split('.').pop() || '').slice(0, 4).toUpperCase(), img = /^image\//.test(a.type);
      return '<button class="att" data-a="' + a.i + '"><span class="ft">' + (img ? '<img alt="" loading="lazy" src="/api/messages/' + m.id + '/att/' + a.i + '">' : esc(ext)) + '</span><span style="min-width:0"><b>' + esc(a.name) + '</b><span>' + fsize(a.size) + '</span></span></button>';
    }).join('') + (files.length > 1 ? '<button class="att all" id="dla">' + ic('dl') + '<span><b>Hamısını yüklə</b><span>' + files.length + ' fayl</span></span></button>' : '') + '</div>';
    // Öz domenimizin şəkilləri (imza kartındakı loqo) xarici sayılmır
    var own = 'https://mail.' + S.domain + '/', remote = m.html && /<img[^>]+src=["']?https?:/i.test(m.html.split(own).join('')), plain = S.plain[m.id] || !m.html;
    if (!plain) {
      if (remote && !S.img[m.id]) h += '<div class="imgbar">' + ic('eye') + '<span>Təhlükəsizlik üçün xarici şəkillər göstərilmir</span><button id="imgb">Göstər</button></div>';
      h += '<iframe class="frame" id="frm" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Məktubun mətni"></iframe>';
    } else h += '<pre class="txt">' + linkify(esc(m.body_text || '')) + '</pre>';
    if (F !== 'outbox' && F !== 'drafts' && F !== 'sent') h += '<form class="qr" id="qrf"><textarea class="in" name="t" rows="2" placeholder="Tez cavab yazın…" aria-label="Tez cavab"' + (PR.spell ? '' : ' spellcheck="false"') + '></textarea><div class="qra"><button type="button" class="lk" id="qrfull">Tam pəncərədə yaz</button><button class="btn sm">' + ic('send') + 'Göndər</button></div></form>';
    h += '</div>';
    R.innerHTML = h;
    if (!plain) fillFrame(m);
    if (S.thread) renderThread();
    R.onclick = function (e) {
      var lx = e.target.closest('[data-lx]'); if (lx) return labelMsg(m, +lx.dataset.lx, false);
      var b = e.target.closest('button'); if (!b) return;
      var id = b.id;
      if (id === 'backb') { $('#app').classList.remove('reading'); S.sel = null; renderList(true); return; }
      if (id === 'rep') return compose({ mode: 'reply', m: m });
      if (id === 'rall') return compose({ mode: 'all', m: m });
      if (id === 'fwb') return compose({ mode: 'fwd', m: m });
      if (id === 'del') return moveOne(m, 'trash', 'Zibil qutusuna atıldı', function () { moveOne(m, 'restore', 'Geri qaytarıldı'); });
      if (id === 'arcb') return moveOne(m, 'archive', 'Arxivləndi', function () { moveOne(m, 'inbox', 'Geri qaytarıldı'); });
      if (id === 'nsp') return moveOne(m, 'inbox', 'Gələnlərə qaytarıldı');
      if (id === 'rst') return moveOne(m, 'restore', 'Bərpa olundu');
      if (id === 'mvb') return pickFolder(b, function (f) { moveOne(m, f, fname(f) + ' qovluğuna köçürüldü'); }, F);
      if (id === 'lbb') return pickLabel(b, m, function (lid, on) { labelMsg(m, lid, on); });
      if (id === 'snb') return pickSnooze(b, function (t) { snoozeOne(m, t); });
      if (id === 'unsn') return api('/messages/' + m.id, { method: 'POST', body: { snooze: 0 } }).then(function () { m.snooze_until = null; toast('Ertələmə ləğv edildi'); renderRead(); loadCounts(); loadList(false, true); });
      if (id === 'cpl') return api('/outbox/' + m.id + '/cancel', { method: 'POST' }).then(function () { toast('Plan ləğv edildi, məktub Qaralamalara qaytarıldı'); S.sel = null; renderRead(); loadCounts(); loadList(); }).catch(function (er) { toast(er.message); });
      if (id === 'prg') return confirmDlg('Həmişəlik silinsin?', '«' + (m.subject || '(mövzusuz)') + '» birdəfəlik silinəcək. Bunu geri qaytarmaq olmayacaq.', 'Həmişəlik sil', function () { moveOne(m, 'purge', 'Silindi'); });
      if (id === 'stb') return star(m);
      if (id === 'mrb') return moreMenu(m, b);
      if (id === 'snd') return senderMenu(m, b);
      if (id === 'pvb' && pv) return openMsg(pv.id);
      if (id === 'nxb' && nx) return openMsg(nx.id);
      if (id === 'imgb') { S.img[m.id] = 1; return renderRead(); }
      if (id === 'dla') return files.forEach(function (a, i) { setTimeout(function () { var l = document.createElement('a'); l.href = '/api/messages/' + m.id + '/att/' + a.i + '?dl=1'; l.download = a.name; document.body.appendChild(l); l.click(); l.remove(); }, i * 400); });
      if (id === 'qrfull') { var t0 = $('#qrf').t.value; return compose({ mode: 'reply', m: m, pre: t0 }); }
      var tl = b.closest('[data-th]'); if (tl) return openMsg(+tl.dataset.th);
      if (b.dataset.a != null) return viewAtt(m, m.atts[+b.dataset.a]);
    };
    var qf = $('#qrf');
    if (qf) {
      qf.t.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); qf.requestSubmit ? qf.requestSubmit() : qf.querySelector('.btn').click(); } });
      qf.onsubmit = function (e) {
        e.preventDefault(); var t = qf.t.value.trim(); if (!t) return qf.t.focus();
        var fromLine = m.from_name ? m.from_name + ' <' + m.from_addr + '>' : m.from_addr;
        var text = t + (PR.sig_on && S.me.signature ? '\n\n' + S.me.signature : '') + '\n\n' + fmtFull(m.date) + ', ' + fromLine + ' yazıb:\n' + String(m.body_text || '').slice(0, 20000).split('\n').map(function (l) { return '> ' + l; }).join('\n');
        var subj = /^re:/i.test(m.subject || '') ? m.subject : 'Re: ' + (m.subject || '');
        qf.querySelector('.btn').disabled = true;
        sendWithUndo({ to: m.reply_to || m.from_addr, subject: subj, text: text, reply_id: m.id }, function () { qf.t.value = ''; qf.querySelector('.btn').disabled = false; }, function () { qf.querySelector('.btn').disabled = false; });
      };
    }
  }
  function renderThread() {
    var box = $('#thr'), m = S.sel; if (!box || !S.thread || !m) return;
    var others2 = S.thread.filter(function (x) { return x.id !== m.id; });
    box.innerHTML = '<details class="thr"><summary>' + ic('all') + 'Bu söhbətdə daha ' + others2.length + ' məktub var</summary><div>' + S.thread.map(function (x) {
      return '<button class="tl' + (x.id === m.id ? ' on' : '') + '" data-th="' + x.id + '"><b>' + esc(x.folder === 'sent' ? 'Siz' : (x.from_name || x.from_addr)) + '</b><span>' + esc(x.snippet || '') + '</span><time>' + fmtT(x.date) + '</time></button>';
    }).join('') + '</div></details>';
  }
  function star(m) {
    return api('/messages/' + m.id, { method: 'POST', body: { starred: m.starred ? 0 : 1 } }).then(function () { m.starred = m.starred ? 0 : 1; var x = S.list.filter(function (r) { return r.id === m.id; })[0]; if (x) x.starred = m.starred; renderRead(); renderList(true); loadCounts(); });
  }
  function labelMsg(m, lid, on) {
    return api('/messages/' + m.id, { method: 'POST', body: on ? { label_add: lid } : { label_del: lid } }).then(function () {
      var cur = String(m.labels || ',').replace(',' + lid + ',', ','); if (on) cur = (cur || ',') + lid + ','; m.labels = cur;
      var x = S.list.filter(function (r) { return r.id === m.id; })[0]; if (x) x.labels = cur;
      renderRead(); renderList(true); if (/^l/.test(S.folder)) loadList(false, true);
    });
  }
  function snoozeOne(m, t) {
    return api('/messages/' + m.id, { method: 'POST', body: { snooze: t } }).then(function () {
      toast('Ertələndi: ' + fmtWhen(t), function () { api('/messages/' + m.id, { method: 'POST', body: { snooze: 0 } }).then(function () { loadCounts(); loadList(false, true); }); });
      var i = -1; S.list.forEach(function (x, k) { if (x.id === m.id) i = k; }); if (i >= 0) S.list.splice(i, 1);
      S.sel = null; $('#app').classList.remove('reading'); renderRead(); renderList(true); loadCounts();
    }).catch(function (e) { toast(e.message); });
  }
  // Kənar HTML-i səhifəyə qoymazdan əvvəl təmizləyir (skript, hadisə atributları, iframe, forma, javascript: linklər, uzaq şəkillər)
  function cleanHtml(h, keepRemote) {
    var d = new DOMParser().parseFromString('<div>' + String(h || '') + '</div>', 'text/html'), w = d.body.firstChild;
    $$('script,style,iframe,frame,object,embed,form,input,button,textarea,select,link,meta,base,svg,math,template,noscript', w).forEach(function (n) { n.remove(); });
    $$('*', w).forEach(function (n) {
      [].slice.call(n.attributes).forEach(function (a) {
        var nm = a.name.toLowerCase(), v = String(a.value || '').trim().toLowerCase();
        if (/^on/.test(nm) || nm === 'srcset' || nm === 'formaction' || ((nm === 'href' || nm === 'src' || nm === 'action' || nm === 'background') && /^(javascript|vbscript|data:text)/.test(v.replace(/\s+/g, '')))) n.removeAttribute(a.name);
      });
      if (n.tagName === 'IMG' && !keepRemote && /^https?:/i.test(n.getAttribute('src') || '')) n.remove();
      if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
    });
    return w.innerHTML;
  }
  function linkify(s) { return s.replace(/\bhttps?:\/\/[^\s<>"']+/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'; }); }
  function fillFrame(m) {
    var html = m.html, jobs = [];
    (m.atts || []).forEach(function (a) {
      if (!a.cid || html.indexOf('cid:' + a.cid) < 0 || a.size > 4 * 1048576) return;
      jobs.push(fetch('/api/messages/' + m.id + '/att/' + a.i, { credentials: 'same-origin' }).then(function (r) { return r.blob(); }).then(function (b) {
        return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { html = html.split('cid:' + a.cid).join(fr.result); ok(); }; fr.onerror = function () { ok(); }; fr.readAsDataURL(b); });
      }).catch(function () {}));
    });
    Promise.all(jobs).then(function () {
      var f = $('#frm'); if (!f || !S.sel || S.sel.id !== m.id) return;
      f.srcdoc = '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: https://mail.' + S.domain + ' ' + (S.img[m.id] ? 'https: http:' : '') + '; style-src \'unsafe-inline\'; font-src data:"><base target="_blank">' +
        '<style>html,body{margin:0;padding:12px;touch-action:manipulation;font:' + Math.round(15 * PR.fz) + 'px/1.55 "Segoe UI",Arial,sans-serif;color:#1c1e1b;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%!important}pre{white-space:pre-wrap}</style>' + html;
      f.onload = function () { try { var d = f.contentDocument; f.style.height = Math.max(200, d.documentElement.scrollHeight + 8) + 'px'; } catch (e) { f.style.height = '70vh'; } };
    });
  }
  function moveOne(m, to, msg, undo) {
    return api('/messages/' + m.id, { method: 'POST', body: { move: to } }).then(function () {
      toast(msg, undo);
      var i = -1; S.list.forEach(function (x, k) { if (x.id === m.id) i = k; });
      if (to !== 'restore' || S.folder === 'trash') { if (i >= 0 && (S.folder !== 'starred' || to === 'trash')) S.list.splice(i, 1); }
      var nx = innerWidth > 860 && PR.pane === 'right' && i >= 0 ? S.list[Math.min(i, S.list.length - 1)] : null;
      S.sel = null; $('#app').classList.remove('reading'); renderRead(); renderList(true); loadCounts();
      if (to === 'restore' || to === 'inbox') loadList(false, true);
      if (nx && to !== 'restore') openMsg(nx.id);
    }).catch(function (e) { toast(e.message); });
  }
  function moreMenu(m, b) {
    var o = [['unread', 'mail', 'Oxunmamış et']];
    if (m.html) o.push(['plain', 'text', S.plain[m.id] ? 'Formatlı göstər' : 'Sadə mətn kimi göstər']);
    o.push(['print', 'print', 'Çap et']);
    if (m.folder !== 'sent' && m.folder !== 'outbox') { o.push(['block', 'spam', esc(m.from_addr) + ' ünvanını blokla']); o.push(['safe', 'shield', 'Etibarlı göndərən et']); }
    if (m.folder === 'inbox') o.push(['spam', 'spam', 'Spam kimi işarələ']);
    o.push(['rule', 'rule', 'Bu göndərən üçün qayda yarat']);
    o.push(['eml', 'dl', 'Orijinal məktubu yüklə (.eml)']);
    pop(b, o.map(function (x) { return '<button data-v="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span></button>'; }).join(''), function (v) {
      if (v === 'unread') return api('/messages/' + m.id, { method: 'POST', body: { seen: 0 } }).then(function () { var x = S.list.filter(function (r) { return r.id === m.id; })[0]; if (x) x.seen = 0; S.sel = null; $('#app').classList.remove('reading'); renderRead(); renderList(true); loadCounts(); toast('Oxunmamış edildi'); });
      if (v === 'plain') { S.plain[m.id] = !S.plain[m.id]; return renderRead(); }
      if (v === 'print') return printMsg(m);
      if (v === 'block') return api('/block', { method: 'POST', body: { addr: m.from_addr } }).then(function () { moveOne(m, 'spam', m.from_addr + ' bloklandı, gələcək məktubları spama düşəcək'); });
      if (v === 'safe') return api('/safe', { method: 'POST', body: { addr: m.from_addr } }).then(function () { toast(m.from_addr + ' etibarlı siyahıya əlavə olundu, heç vaxt spama düşməyəcək'); if (m.folder === 'spam') moveOne(m, 'inbox', 'Gələnlərə qaytarıldı'); });
      if (v === 'spam') return moveOne(m, 'spam', 'Spama göndərildi', function () { moveOne(m, 'inbox', 'Geri qaytarıldı'); });
      if (v === 'rule') return ruleDlg({ field: 'from', value: m.from_addr });
      if (v === 'eml') { location.href = '/api/messages/' + m.id + '/raw'; }
    });
  }
  function senderMenu(m, b) {
    var a = m.from_addr;
    pop(b, '<div class="ph">' + esc(m.from_name || a) + '<br><span class="note">' + esc(a) + '</span></div>' +
      '<button data-v="write">' + ic('pen') + 'Məktub yaz</button><button data-v="all">' + ic('search') + 'Bu göndərənin bütün məktubları</button>' +
      '<button data-v="copy">' + ic('copy') + 'Ünvanı kopyala</button><button data-v="add">' + ic('book') + 'Kontaktlara əlavə et</button>', function (v) {
        if (v === 'write') return compose({ mode: 'new', to: a });
        if (v === 'all') { S.page = 'mail'; S.adv = { from: a, scope: 'all' }; S.q = ''; S.sel = null; $('#app').classList.remove('reading'); renderRead(); return loadList(); }
        if (v === 'copy') return copyText(a).then(function () { toast('Ünvan kopyalandı'); });
        if (v === 'add') return contactDlg({ email: a, name: m.from_name || '' });
      });
  }
  function copyText(t) { return navigator.clipboard ? navigator.clipboard.writeText(t) : new Promise(function (ok) { var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); } catch (e) {} x.remove(); ok(); }); }
  function printMsg(m) {
    var w = window.open('', '_blank'); if (!w) return toast('Brauzer yeni pəncərəni bloklayıb');
    var body = m.html && !S.plain[m.id] ? cleanHtml(m.html, !!S.img[m.id]) : '<pre style="white-space:pre-wrap;font:14px/1.5 Segoe UI,Arial">' + esc(m.body_text || '') + '</pre>';
    w.document.write('<!doctype html><meta charset="utf-8"><title>' + esc(m.subject || 'Məktub') + '</title><style>body{font:14px/1.5 "Segoe UI",Arial,sans-serif;color:#111;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:20px;margin:0 0 12px}.h{border-bottom:1px solid #ccc;padding-bottom:10px;margin-bottom:16px;color:#333}.h div{margin:2px 0}img{max-width:100%}</style>' +
      '<h1>' + esc(m.subject || '(mövzusuz)') + '</h1><div class="h"><div><b>Kimdən:</b> ' + esc((m.from_name ? m.from_name + ' ' : '') + '<' + m.from_addr + '>') + '</div><div><b>Kimə:</b> ' + esc(m.to_addr || '') + '</div>' + (m.cc_addr ? '<div><b>Surət:</b> ' + esc(m.cc_addr) + '</div>' : '') + '<div><b>Tarix:</b> ' + fmtFull(m.date) + '</div>' + ((m.atts || []).length ? '<div><b>Qoşmalar:</b> ' + esc(m.atts.map(function (a) { return a.name; }).join(', ')) + '</div>' : '') + '</div>' + body);
    w.document.close(); setTimeout(function () { w.focus(); w.print(); }, 400);
  }
  function confirmDlg(title, text, yes, fn, soft) {
    var o = dlg('<h3>' + esc(title) + '</h3><p style="margin:0">' + esc(text) + '</p><div class="acts"><button class="btn sec" data-x>Ləğv et</button><button class="btn' + (soft ? '' : ' dang') + '" id="cy">' + esc(yes) + '</button></div>', 'sm');
    o.setAttribute('role', 'alertdialog'); $('#cy', o).focus();
    $('#cy', o).onclick = function () { o._close(); fn(); };
  }
  function viewAtt(m, a) {
    var u = '/api/messages/' + m.id + '/att/' + a.i, img = /^image\//.test(a.type), pdf = /pdf/.test(a.type), touch = matchMedia('(hover:none)').matches;
    var v = document.createElement('div'); v.className = 'fv'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
    v.innerHTML = '<div class="fvh"><button class="ib" id="fx" aria-label="Bağla">' + ic('x') + '</button><b>' + esc(a.name) + '</b><span style="font-size:13px;opacity:.7">' + fsize(a.size) + '</span><a class="ib" href="' + u + '?dl=1" aria-label="Yüklə" title="Yüklə">' + ic('dl') + '</a></div>' +
      '<div class="fvb">' + (img ? '<img alt="' + esc(a.name) + '" src="' + u + '">' : pdf && !touch ? '<iframe title="' + esc(a.name) + '" src="' + u + '"></iframe>' :
        '<div class="c"><b>' + esc(a.name) + '</b><span style="opacity:.7">' + (pdf ? 'PDF sənədi' : esc((a.name.split('.').pop() || '').toUpperCase()) + ' faylı') + '</span><a class="btn" href="' + u + (pdf ? '' : '?dl=1') + '"' + (pdf ? ' target="_blank" rel="noopener"' : '') + '>' + (pdf ? 'Aç' : 'Yüklə') + '</a></div>') + '</div>';
    document.body.appendChild(v);
    var key = function (e) { if (e.key === 'Escape') close(); };
    function close() { v.remove(); document.removeEventListener('keydown', key); }
    document.addEventListener('keydown', key);
    $('#fx').onclick = close; v.querySelector('.fvb').onclick = function (e) { if (e.target.classList.contains('fvb')) close(); };
  }

  // ---------------------------------------------------------------- yazı pəncərəsi (formatlı mətn)
  var CONTACTS = null, GROUPS = {}, TEMPLATES = null;
  function textToHtml(t) { return esc(t).replace(/\n/g, '<br>'); }
  function sigHtml() { return PR.sig_on && S.me.signature ? '<div class="sig"><br>' + textToHtml(S.me.signature) + '</div>' : ''; }
  // Redaktor üçün: şriftlər, rəng palitrası, emoji, şəkil kiçiltmə
  var FONTS = [['Sans Serif', 'Arial, Helvetica, sans-serif'], ['Serif', "'Times New Roman', Times, serif"], ['Sabit en', "'Courier New', Courier, monospace"], ['Geniş', "'Arial Black', Arial, sans-serif"], ['Dar', "'Arial Narrow', Arial, sans-serif"], ['Comic Sans MS', "'Comic Sans MS', cursive"], ['Garamond', 'Garamond, serif'], ['Georgia', 'Georgia, serif'], ['Tahoma', 'Tahoma, sans-serif'], ['Trebuchet MS', "'Trebuchet MS', sans-serif"], ['Verdana', 'Verdana, sans-serif']];
  var PALETTE = ['#000000', '#444444', '#666666', '#999999', '#cccccc', '#eeeeee', '#f3f3f3', '#ffffff', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3d85c6', '#674ea7', '#a64d79', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#cfe2f3', '#d9d2e9', '#ead1dc', '#990000', '#b45f06', '#bf9000', '#38761d', '#134f5c', '#0b5394', '#351c75', '#741b47'];
  var EMOJI = '😀 😁 😂 🙂 😊 😉 😍 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 🤔 😅 😎 😢 😮 🎉 🎁 ❤️ 🔥 ⭐ ✅ ❌ ⚠️ 📌 📎 📅 ⏰ 📞 📧 📄 📊 💰 🏗️ 🏠 🚚 🔑 💡 🚀 ✍️ 👋 🌹 ☕ 🇦🇿'.split(' ');
  function fmtOn() { try { var v = localStorage.getItem('om_fmt'); if (v !== null) return v === '1'; } catch (e) {} return innerWidth > 860; }
  function shrinkImg(file, max) {
    return new Promise(function (ok, no) {
      if (file.type === 'image/gif' || (file.size < 400000 && /png|webp/.test(file.type))) { var r0 = new FileReader(); r0.onload = function () { ok(r0.result); }; r0.onerror = no; return r0.readAsDataURL(file); }
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.86)); };
      im.onerror = function () { no(new Error('Şəkil oxunmadı')); }; im.src = u;
    });
  }
  function compose(o) {
    if ($('.cmp')) { var ex = $('.cmp'); ex.classList.remove('min'); if (!confirm('Açıq məktub var. Onu bağlayıb yenisini açaq? (qaralama saxlanılıb)')) return; ex._close(); }
    var m = o.m, mode = o.mode, to = o.to || '', cc = '', subj = '', html = '', fwdAtts = [];
    var fromLine = m ? (m.from_name ? m.from_name + ' <' + m.from_addr + '>' : m.from_addr) : '';
    var quoteHtml = m ? (m.html && !S.plain[m.id] ? cleanHtml(m.html) : textToHtml(String(m.body_text || '').slice(0, 30000))) : '';
    if (mode === 'reply' || mode === 'all') {
      to = m.reply_to ? m.reply_to : m.from_addr; if (mode === 'all') cc = others(m).join(', ');
      subj = /^re:/i.test(m.subject || '') ? m.subject : 'Re: ' + (m.subject || '');
      html = (o.pre ? '<div class="cst">' + textToHtml(o.pre) + '</div>' : '<div class="cst"><br></div>') + sigHtml() + '<br><div class="qh">' + esc(fmtFull(m.date) + ', ' + fromLine) + ' yazıb:</div><blockquote style="margin:0 0 0 .8ex;border-left:2px solid #ccc;padding-left:1ex">' + quoteHtml + '</blockquote>';
    } else if (mode === 'fwd') {
      subj = /^fwd?:/i.test(m.subject || '') ? m.subject : 'Fwd: ' + (m.subject || '');
      html = '<div class="cst"><br></div>' + sigHtml() + '<br><div class="qh">---------- Yönləndirilən məktub ----------<br>Kimdən: ' + esc(fromLine) + '<br>Tarix: ' + fmtFull(m.date) + '<br>Mövzu: ' + esc(m.subject || '') + '<br>Kimə: ' + esc(m.to_addr || '') + (m.cc_addr ? '<br>Surət: ' + esc(m.cc_addr) : '') + '</div><br>' + quoteHtml;
      fwdAtts = (m.atts || []).map(function (a) { return a.name; });
    } else if (mode === 'draft') { to = o.d.to_addr || ''; cc = o.d.cc_addr || ''; subj = o.d.subject || ''; html = o.d.draft_html ? cleanHtml(o.d.draft_html, true) : textToHtml(o.d.body_text || ''); }
    else html = '<div class="cst"><br></div>' + sigHtml();
    var draftId = mode === 'draft' ? o.d.id : null, files = [], dirty = false, saving = false;
    var title = { reply: 'Cavab', all: 'Hamıya cavab', fwd: 'Yönləndir', draft: 'Qaralama', 'new': 'Yeni məktub' }[mode];
    var w = document.createElement('div'); w.className = 'cmp'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', title);
    var fb = function (cmd, k, t) { return '<button type="button" class="ib sm" data-cmd="' + cmd + '" title="' + t + '" aria-label="' + t + '">' + ic(k) + '</button>'; };
    w.innerHTML = '<div class="ch" id="chd"><b>' + esc(title) + '</b><button class="ib" id="cmax" aria-label="Böyüt" title="Tam ekran">' + ic('max') + '</button><button class="ib" id="cmin" aria-label="Kiçilt" title="Kiçilt">' + ic('min') + '</button><button class="ib" id="cx" aria-label="Bağla" title="Bağla (qaralama saxlanılır)">' + ic('x') + '</button>' +
      '<span class="chm"><button type="button" class="ib" id="cmatt" aria-label="Fayl əlavə et">' + ic('clip') + '</button><button type="button" class="ib snd" id="cmsend" aria-label="Göndər">' + ic('send') + '</button><button type="button" class="ib" id="cmmore" aria-label="Digər seçimlər">' + ic('more') + '</button></span></div>' +
      '<form id="cf" style="display:flex;flex-direction:column;flex:1;min-height:0">' +
      '<div class="cf"><label for="c_to">Kimə</label><input id="c_to" name="to" autocomplete="off" value="' + esc(to) + '"><button type="button" class="lk" id="ccl"' + (cc ? ' hidden' : '') + '>Surət, gizli</button></div>' +
      '<div class="cf' + (cc ? '' : ' hide') + '" id="ccrow"><label for="c_cc">Surət</label><input id="c_cc" name="cc" autocomplete="off" value="' + esc(cc) + '"></div>' +
      '<div class="cf hide" id="bccrow"><label for="c_bcc">Gizli</label><input id="c_bcc" name="bcc" autocomplete="off"></div>' +
      '<div class="cf"><label for="c_s">Mövzu</label><input id="c_s" name="subject" value="' + esc(subj) + '"></div>' +
      '<div class="cbody ed" id="ced" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Məktubun mətni"' + (PR.spell ? ' spellcheck="true"' : ' spellcheck="false"') + '>' + html + '</div>' +
      '<div class="cfiles" id="cfl"></div>' +
      '<div class="fmt' + (fmtOn() ? '' : ' hide') + '" role="toolbar" aria-label="Format">' + fb('undo', 'undo', 'Geri al (Ctrl+Z)') + fb('redo', 'redo', 'Təkrarla (Ctrl+Y)') + '<i class="sep"></i>' +
        '<button type="button" class="fdd" id="ffont" title="Şrift"><span>Sans Serif</span>' + ic('caret') + '</button><i class="sep"></i>' +
        '<button type="button" class="ib sm fdd2" id="fsize" title="Ölçü" aria-label="Ölçü">' + ic('tsz') + ic('caret') + '</button><i class="sep"></i>' +
        fb('bold', 'bold', 'Qalın (Ctrl+B)') + fb('italic', 'ital', 'Maili (Ctrl+I)') + fb('underline', 'under', 'Altdan xətt (Ctrl+U)') +
        '<button type="button" class="ib sm fdd2" id="fcolor" title="Rəng" aria-label="Mətnin rəngi"><span class="fca">A<i id="fcbar"></i></span>' + ic('caret') + '</button><i class="sep"></i>' +
        '<button type="button" class="ib sm fdd2" id="falign" title="Düzləndirmə" aria-label="Düzləndirmə">' + ic('al') + ic('caret') + '</button>' +
        fb('insertOrderedList', 'ol', 'Nömrəli siyahı') + fb('insertUnorderedList', 'ul', 'Siyahı') + fb('outdent', 'outd', 'Abzası azalt') + fb('indent', 'ind', 'Abzası artır') + fb('formatBlock', 'quote', 'Sitat') + '<i class="sep"></i>' +
        fb('strikeThrough', 'strike', 'Üstündən xətt') + fb('removeFormat', 'clear', 'Formatı təmizlə') + '</div>' +
      '<div class="cfoot"><span class="sendg"><button class="btn" id="csend">' + ic('send') + '<span>Göndər</span></button><button type="button" class="btn sq" id="cplan" aria-label="Planlı göndər" title="Sonra göndər">' + ic('clock') + '</button></span>' +
      '<button type="button" class="ib' + (fmtOn() ? ' on2' : '') + '" id="caa" aria-label="Format paneli" title="Format paneli">' + ic('aa') + '</button>' +
      '<button type="button" class="ib" id="catt" aria-label="Fayl əlavə et" title="Fayl əlavə et">' + ic('clip') + '</button><input type="file" id="cfi" multiple hidden>' +
      '<button type="button" class="ib" id="clnk" aria-label="Link" title="Link əlavə et">' + ic('link') + '</button>' +
      '<button type="button" class="ib" id="cemo" aria-label="Emoji" title="Emoji">' + ic('smile') + '</button>' +
      '<button type="button" class="ib" id="cimg" aria-label="Şəkil yerləşdir" title="Mətnin içinə şəkil">' + ic('img') + '</button><input type="file" id="cimf" accept="image/png,image/jpeg,image/webp,image/gif" hidden>' +
      '<button type="button" class="ib" id="ctpl" aria-label="Şablon" title="Hazır cavab (şablon)">' + ic('tpl') + '</button>' +
      '<button type="button" class="ib' + (PR.sig_on ? ' on2' : '') + '" id="csig" aria-label="İmza" title="İmza ' + (PR.sig_on ? 'açıqdır' : 'bağlıdır') + '">' + ic('pen') + '</button>' +
      '<span class="sp"></span><span class="saved" id="csv"></span><button type="button" class="ib" id="cdel" aria-label="Qaralamanı sil" title="Qaralamanı sil">' + ic('trash') + '</button></div></form>';
    document.body.appendChild(w);
    var f = $('#cf', w), ed = $('#ced', w);
    try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch (e) {}
    function drawFiles() {
      $('#cfl', w).innerHTML = fwdAtts.map(function (n, i) { return '<span class="chip">' + ic('clip') + '<span>' + esc(n) + '</span><button type="button" data-rf="' + i + '" aria-label="Çıxar">' + ic('x') + '</button></span>'; }).join('') +
        files.map(function (x, i) { return '<span class="chip">' + ic('clip') + '<span>' + esc(x.name) + '</span><em>' + fsize(x.size) + '</em><button type="button" data-rm="' + i + '" aria-label="Çıxar">' + ic('x') + '</button></span>'; }).join('');
    }
    function addFiles(list) {
      [].forEach.call(list || [], function (x) {
        if (files.length >= 20) return;
        // 14.12: fayl əlavə olunan kimi oxunur — sonradan «oxunmadı» xətası olmasın (bulud/şəbəkə qovluğundakı fayllar)
        // 15.12: fayl dərhal serverə (R2) yüklənir; göndərmədə yalnız açarı gedir
        if (x.size <= 18 * 1048576) x._key = new Promise(function (ok, no) { var q = new XMLHttpRequest(); q.open('PUT', '/api/att'); q.withCredentials = true; q.onload = function () { var j = {}; try { j = JSON.parse(q.responseText); } catch (e) {} if (q.status < 300 && j.key) ok(j.key); else no(new Error(j.error || 'yüklənmədi')); }; q.onerror = function () { no(new Error('bağlantı')); }; q.send(x); });
        if (x._key) x._key.catch(function (e) { clog('att-upload: ' + x.name + ' ' + e.message); });
        x._b64 = new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = function () { no(new Error(x.name + ' faylı oxunmadı. Faylı əvvəlcə kompüterə (məs. Masaüstü) köçürüb yenidən əlavə edin')); }; r.readAsDataURL(x); });
        x._b64.catch(function (e) { var i = files.indexOf(x); if (i >= 0) { files.splice(i, 1); drawFiles(); } toast(e.message); clog('attach: ' + e.message); });
        files.push(x);
      });
      var tot = files.reduce(function (n, x) { return n + x.size; }, 0);
      if (tot > 18 * 1048576) toast('Fayllar 18 MB-dan böyükdür — ən böyükləri yükləmə linki kimi göndəriləcək');
      drawFiles(); dirty = true;
    }
    drawFiles();
    // Kursor: yeni məktubda/yönləndirmədə «Kimə», cavabda mətnin ilk sətri (klaviatura dərhal açılır — toxunuşun içində çağırılır)
    var cst = $('.cst', ed);
    if (cst && !o.pre) ed.classList.add('emp');
    ed.addEventListener('input', function () { ed.classList.remove('emp'); });
    if (mode === 'new' && !to || mode === 'fwd') f.to.focus();
    else {
      ed.focus({ preventScroll: true });
      var rg = document.createRange(); if (cst) { rg.selectNodeContents(cst); rg.collapse(!o.pre ? true : false); } else { rg.setStart(ed, 0); rg.collapse(true); }
      var sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg); ed.scrollTop = 0;
    }
    suggest(f.to, w); suggest(f.cc, w); suggest(f.bcc, w);
    w.addEventListener('input', function () { dirty = true; $('#csv', w).textContent = ''; });
    $('#ccl', w).onclick = function () { this.hidden = true; $('#ccrow', w).classList.remove('hide'); $('#bccrow', w).classList.remove('hide'); f.cc.focus(); };
    $('#catt', w).onclick = function () { $('#cfi', w).click(); };
    $('#cfi', w).onchange = function () { addFiles(this.files); this.value = ''; };
    $('#cfl', w).onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b) { files.splice(+b.dataset.rm, 1); drawFiles(); } var r = e.target.closest('[data-rf]'); if (r) { fwdAtts.splice(+r.dataset.rf, 1); drawFiles(); } };
    w.addEventListener('dragover', function (e) { e.preventDefault(); });
    w.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } });
    ed.addEventListener('paste', function (e) {
      var cd = e.clipboardData; if (!cd) return;
      if (cd.files && cd.files.length) { e.preventDefault(); return addFiles(cd.files); }
      // Başqa yerdən yapışdırılan mətnin çirkli formatı təmizlənir
      var h = cd.getData('text/html');
      if (h) { e.preventDefault(); var t = document.createElement('div'); t.innerHTML = h.replace(/<(script|style|meta|link|head)[\s\S]*?(<\/\1>|>)/gi, ''); $$('*', t).forEach(function (n) { n.removeAttribute('style'); n.removeAttribute('class'); n.removeAttribute('id'); [].slice.call(n.attributes).forEach(function (at) { if (/^on/i.test(at.name)) n.removeAttribute(at.name); }); }); document.execCommand('insertHTML', false, t.innerHTML); }
    });
    // Format alətləri
    // ---- Format paneli (Gmail tərzi). Seçim popover açılanda itməsin deyə saxlanılır
    var rng = null;
    function saveSel() { var sl = getSelection(); if (sl.rangeCount && ed.contains(sl.anchorNode)) rng = sl.getRangeAt(0).cloneRange(); }
    function restSel() { ed.focus(); if (rng) { var sl = getSelection(); sl.removeAllRanges(); sl.addRange(rng); } }
    ['keyup', 'mouseup', 'input', 'focus'].forEach(function (ev) { ed.addEventListener(ev, function () { saveSel(); syncFmt(); }); });
    function run(c, v) { restSel(); document.execCommand(c, false, v == null ? null : v); dirty = true; saveSel(); syncFmt(); }
    function syncFmt() {
      ['bold', 'italic', 'underline', 'strikeThrough', 'insertOrderedList', 'insertUnorderedList'].forEach(function (c) { var bt = $('[data-cmd="' + c + '"]', w); if (bt) { var on = false; try { on = document.queryCommandState(c); } catch (e) {} bt.classList.toggle('on2', on); } });
      var fn = ''; try { fn = String(document.queryCommandValue('fontName') || '').replace(/["']/g, '').toLowerCase(); } catch (e) {}
      var hit = FONTS.filter(function (x) { return x[1].toLowerCase().replace(/["']/g, '').indexOf(fn.split(',')[0].trim()) === 0 && fn; })[0];
      var lb = $('#ffont span', w); if (lb) lb.textContent = hit ? hit[0] : 'Sans Serif';
    }
    $('.fmt', w).onmousedown = function (e) { if (e.target.closest('button')) e.preventDefault(); };
    $('.fmt', w).onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cmd) { var c = b.dataset.cmd; if (c === 'formatBlock') return run('formatBlock', 'blockquote'); return run(c); }
      if (b.id === 'ffont') return pop(b, FONTS.map(function (x) { return '<button data-v="' + esc(x[1]) + '" style="font-family:' + esc(x[1]) + '"><span>' + x[0] + '</span></button>'; }).join(''), function (v) { run('fontName', v); });
      if (b.id === 'fsize') return pop(b, [['2', 'Kiçik', 13], ['3', 'Normal', 16], ['5', 'Böyük', 22], ['6', 'Çox böyük', 30]].map(function (x) { return '<button data-v="' + x[0] + '" style="font-size:' + x[2] + 'px"><span>' + x[1] + '</span></button>'; }).join(''), function (v) { run('fontSize', v); });
      if (b.id === 'falign') return pop(b, [['justifyLeft', 'al', 'Sola'], ['justifyCenter', 'ac', 'Mərkəzə'], ['justifyRight', 'ar', 'Sağa'], ['justifyFull', 'aj', 'Hər iki tərəfə']].map(function (x) { return '<button data-v="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span></button>'; }).join(''), function (v) { run(v); });
      if (b.id === 'fcolor') {
        var grid = function (k) { return '<div class="cgrid">' + PALETTE.map(function (c) { return '<button data-v="' + k + c + '" style="background:' + c + '" title="' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div>'; };
        var pp = pop(b, '<div class="cpop"><div><div class="ph">Fon rəngi</div>' + grid('b') + '</div><div><div class="ph">Mətnin rəngi</div>' + grid('f') + '</div></div><hr><button data-v="reset">' + ic('clear') + '<span>Rəngi sıfırla</span></button>', function (v) {
          if (v === 'reset') { restSel(); try { document.execCommand('styleWithCSS', false, true); document.execCommand('hiliteColor', false, 'transparent'); document.execCommand('styleWithCSS', false, false); } catch (e) {} return run('foreColor', '#1b1f24'); }
          if (v[0] === 'f') { $('#fcbar', w).style.background = v.slice(1); return run('foreColor', v.slice(1)); }
          restSel(); try { document.execCommand('styleWithCSS', false, true); document.execCommand('hiliteColor', false, v.slice(1)); } finally { document.execCommand('styleWithCSS', false, false); } dirty = true;
        });
        pp.classList.add('wide');
      }
    };
    $('#caa', w).onclick = function () { var on = !fmtOn(); try { localStorage.setItem('om_fmt', on ? '1' : '0'); } catch (e) {} $('.fmt', w).classList.toggle('hide', !on); this.classList.toggle('on2', on); };
    $('#clnk', w).onmousedown = function (e) { e.preventDefault(); };
    $('#clnk', w).onclick = function () {
      saveSel(); var sel = rng ? rng.toString() : '';
      dlg('<h3>Link əlavə et</h3><form id="lkf" style="display:flex;flex-direction:column;gap:12px"><label class="fld"><span>Göstəriləcək mətn</span><input class="in" name="t" value="' + esc(sel) + '"></label><label class="fld"><span>Ünvan</span><input class="in" name="u" placeholder="https://… və ya e-poçt" required></label><div class="acts"><button type="button" class="btn sec" data-close>Ləğv et</button><button class="btn">Əlavə et</button></div></form>', 'sm');
      var lf = $('#lkf'); setTimeout(function () { lf.u.focus(); }, 30);
      lf.onsubmit = function (e) {
        e.preventDefault(); var u = lf.u.value.trim(), t = lf.t.value.trim();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u)) u = 'mailto:' + u; else if (!/^(https?:|mailto:)/i.test(u)) u = 'https://' + u;
        $('.ov').remove(); restSel();
        if (sel && t === sel) document.execCommand('createLink', false, u);
        else document.execCommand('insertHTML', false, '<a href="' + esc(u) + '">' + esc(t || u.replace(/^mailto:/, '')) + '</a>&nbsp;');
        dirty = true;
      };
    };
    $('#cemo', w).onmousedown = function (e) { e.preventDefault(); saveSel(); };
    $('#cemo', w).onclick = function () { var pp = pop(this, '<div class="egrid">' + EMOJI.map(function (x) { return '<button data-v="' + x + '">' + x + '</button>'; }).join('') + '</div>', function (v) { restSel(); document.execCommand('insertText', false, v); dirty = true; saveSel(); return true; }); pp.classList.add('wide'); };
    $('#cimg', w).onmousedown = function (e) { e.preventDefault(); saveSel(); };
    $('#cimg', w).onclick = function () { $('#cimf', w).click(); };
    $('#cimf', w).onchange = function () {
      var fl = this.files[0]; this.value = ''; if (!fl) return;
      if (fl.size > 15 * 1048576) return toast('Şəkil çox böyükdür');
      toast('Şəkil yüklənir…');
      shrinkImg(fl, 1200).then(function (data) { return api('/pub', { method: 'POST', body: { data: data } }); }).then(function (j) {
        restSel(); document.execCommand('insertHTML', false, '<img src="' + esc(j.url) + '" alt="" style="max-width:100%;height:auto"><br>'); dirty = true; toast('Şəkil əlavə olundu');
      }).catch(function (er) { toast(er.message || 'Şəkil yüklənmədi'); });
    };
    $('#csig', w).onclick = function () {
      setPref('sig_on', PR.sig_on ? 0 : 1); this.classList.toggle('on2', !!PR.sig_on); this.title = 'İmza ' + (PR.sig_on ? 'açıqdır' : 'bağlıdır');
      var sg = $('.sig', ed); if (!PR.sig_on && sg) sg.remove(); else if (PR.sig_on && !sg && S.me.signature) { var q = $('.qh', ed); var d = document.createElement('div'); d.className = 'sig'; d.innerHTML = '<br>' + textToHtml(S.me.signature); if (q) ed.insertBefore(d, q); else ed.appendChild(d); }
      if (!S.me.signature && PR.sig_on) toast('İmza hələ yazılmayıb. Ayarlar → Hesab bölməsində əlavə edin');
    };
    $('#ctpl', w).onclick = function () { var b = this; loadTemplates().then(function () { pop(b, '<div class="ph">Hazır cavablar</div>' + (TEMPLATES.length ? TEMPLATES.map(function (t) { return '<button data-v="' + t.id + '">' + ic('tpl') + '<span>' + esc(t.name) + '</span></button>'; }).join('') : '<p class="note" style="padding:6px 10px;margin:0">Hələ şablon yoxdur</p>') + '<hr><button data-v="save">' + ic('plus') + 'Bu mətni şablon kimi saxla</button><button data-v="manage">' + ic('gear') + 'Şablonları idarə et</button>', function (v) {
      if (v === 'save') { var txt = edText(); if (!txt.trim()) return toast('Mətn boşdur'); var n = prompt('Şablonun adı', f.subject.value || 'Şablon'); if (n) api('/templates', { method: 'POST', body: { name: n, body: txt } }).then(function () { TEMPLATES = null; toast('Şablon saxlanıldı'); }); return; }
      if (v === 'manage') { close(); return renderSettings('tpl'); }
      var t = TEMPLATES.filter(function (x) { return String(x.id) === v; })[0]; if (!t) return;
      ed.focus(); document.execCommand('insertHTML', false, textToHtml(t.body)); dirty = true;
    }); }); };
    function edText() { var c = ed.cloneNode(true); $$('blockquote,.qh', c).forEach(function (n) { n.remove(); }); return c.innerText || ''; }
    function payload() {
      var h = ed.innerHTML.replace(/<div class="(sig|cst)">/g, '<div>');
      return { to: f.to.value, cc: f.cc.value, bcc: f.bcc.value, subject: f.subject.value, html: h, text: ed.innerText };
    }
    function save() {
      if (!dirty || saving) return Promise.resolve();
      var pl = payload();
      if (!pl.to.trim() && !pl.subject.trim() && !edText().replace(S.me.signature || '', '').trim()) return Promise.resolve();
      saving = true; pl.id = draftId; delete pl.text;
      return api('/drafts', { method: 'POST', body: pl }).then(function (j) {
        draftId = j.id; dirty = false; saving = false; $('#csv', w).textContent = 'Qaralama saxlanıldı';
        if (S.folder === 'drafts') loadList(false, true); loadCounts();
      }).catch(function () { saving = false; });
    }
    var auto = setInterval(save, 12000);
    function close() { clearInterval(auto); w.remove(); document.removeEventListener('keydown', keys, true); }
    w._close = function () { save(); close(); };
    function keys(e) {
      if (!w.contains(document.activeElement)) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : $('#csend', w).click(); }
      if (e.key === 'Escape' && !$('.pop') && !$('.sug:not(.hide)', w)) { e.preventDefault(); $('#cx', w).click(); }
    }
    document.addEventListener('keydown', keys, true);
    $('#cx', w).onclick = function () { save().then(function () { if (draftId) toast('Qaralama saxlanıldı'); }); close(); };
    $('#cmin', w).onclick = function (e) { e.stopPropagation(); w.classList.remove('full'); w.classList.toggle('min'); };
    $('#cmax', w).onclick = function (e) { e.stopPropagation(); w.classList.remove('min'); w.classList.toggle('full'); };
    $('#chd', w).onclick = function (e) { if (w.classList.contains('min') && !e.target.closest('#cx')) w.classList.remove('min'); };
    // Telefon: Gmail iOS tərzi yuxarı zolaq (fayl, göndər, ⋯)
    $('#cmatt', w).onclick = function () { $('#cfi', w).click(); };
    $('#cmsend', w).onclick = function () { $('#csend', w).click(); };
    $('#cmmore', w).onmousedown = function (e) { e.preventDefault(); saveSel(); };
    $('#cmmore', w).onclick = function () {
      var it = [['cplan', 'clock', 'Planlı göndər'], ['caa', 'aa', fmtOn() ? 'Format panelini gizlət' : 'Format paneli'], ['clnk', 'link', 'Link əlavə et'], ['cemo', 'smile', 'Emoji'], ['cimg', 'img', 'Mətnin içinə şəkil'], ['ctpl', 'tpl', 'Hazır cavab (şablon)'], ['csig', 'pen', PR.sig_on ? 'İmzanı söndür' : 'İmzanı yandır'], ['cdel', 'trash', 'Qaralamanı sil']];
      pop(this, it.map(function (x) { return '<button data-v="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span></button>'; }).join(''), function (v) { setTimeout(function () { var b = $('#' + v, w); if (b) b.click(); }, 0); });
    };
    $('#cdel', w).onclick = function () {
      close();
      if (draftId) api('/messages/' + draftId, { method: 'POST', body: { move: 'purge' } }).then(function () { toast('Qaralama silindi'); loadCounts(); if (S.folder === 'drafts') loadList(); });
    };
    function check() {
      var pl = payload();
      if (!pl.to.trim() && !pl.cc.trim() && !pl.bcc.trim()) { toast('Alıcının ünvanını yazın'); f.to.focus(); return null; }
      if (!pl.subject.trim() && !confirm('Mövzu boşdur. Yenə də göndərilsin?')) return null;
      // Unudulmuş qoşma xəbərdarlığı
      if (!files.length && !fwdAtts.length && /(əlavə ed|əlavədə|qoşma|faylı göndər|fayl əlavə|attach|приклад|во вложении|см\. файл)/i.test(edText()) && !confirm('Mətndə fayla istinad var, amma fayl əlavə olunmayıb. Yenə də göndərilsin?')) return null;
      var tot = files.reduce(function (n, x) { return n + x.size; }, 0);
      var huge = files.filter(function (x) { return x.size > 95 * 1048576; })[0];
      if (huge) { toast(huge.name + ': bir fayl 95 MB-dan böyük ola bilməz'); return null; }
      return pl;
    }
    function go(sendAt) {
      clog('click: ' + files.length + ' fayl, ' + Math.round(files.reduce(function (n, x) { return n + x.size; }, 0) / 1024) + ' KB, kimə=' + String(f.to.value || '').slice(0, 60));
      var pl = check(); if (!pl) { clog('check: dayandı'); return; }
      var btn = $('#csend', w); btn.disabled = true; $('span', btn).textContent = 'Hazırlanır…';
      // 14.12: 18 MB-dan böyük olanda ən böyük fayllar R2-yə yüklənir, məktuba link kimi əlavə olunur
      var att = files.slice(), big = [], tot = att.reduce(function (n, x) { return n + x.size; }, 0);
      att.sort(function (a, b) { return b.size - a.size; });
      while (tot > 18 * 1048576 && att.length) { var bx = att.shift(); big.push(bx); tot -= bx.size; }
      var keep = files.filter(function (x) { return big.indexOf(x) < 0; });
      bigUp(big, function (pc) { $('span', btn).textContent = 'Yüklənir… ' + pc + '%'; }).then(function (links) {
        if (links.length) pl.html = (pl.html || '') + bigBlock(links);
        $('span', btn).textContent = 'Hazırlanır…';
        return Promise.all(keep.map(function (x) { var viaB64 = function () { return (x._b64 || Promise.reject(new Error(x.name + ' oxunmadı'))).then(function (b) { return { name: x.name, type: x.type, b64: b }; }); }; return x._key ? x._key.then(function (k) { return { name: x.name, type: x.type, key: k }; }, viaB64) : viaB64(); }))
        .then(function (fl) {
          var body = { to: pl.to, cc: pl.cc, bcc: pl.bcc, subject: pl.subject, html: pl.html, text: '', files: fl, reply_id: m && (mode === 'reply' || mode === 'all') ? m.id : null, fwd_id: m && mode === 'fwd' ? m.id : null, fwd_atts: fwdAtts, draft_id: draftId, send_at: sendAt || undefined };
          clearInterval(auto); w.classList.add('hide');
          sendWithUndo(body, function () { close(); }, function () { w.classList.remove('hide'); btn.disabled = false; $('span', btn).textContent = 'Göndər'; auto = setInterval(save, 12000); });
        });
      }).catch(function (er) { btn.disabled = false; $('span', btn).textContent = 'Göndər'; toast(er.message); clog('prepare: ' + er.message); });
    }
    f.onsubmit = function (e) { e.preventDefault(); go(); };
    $('#cplan', w).onclick = function () { pickSnooze(this, function (t) { go(t); }, 'Nə vaxt göndərilsin?'); };
  }
  // 14.12: böyük faylları ardıcıl yükləyir (irəliləyiş faizi ilə), linklərin siyahısını qaytarır
  function clog(msg) { try { api('/clientlog', { method: 'POST', body: { msg: String(msg).slice(0, 400) } }).catch(function () {}); } catch (e) {} }
  function bigUp(list, prog) {
    var all = list.reduce(function (n, x) { return n + x.size; }, 0), done = 0, out = [];
    return list.reduce(function (pr, x) {
      return pr.then(function () {
        return new Promise(function (ok, no) {
          var q = new XMLHttpRequest();
          q.open('PUT', '/api/big?name=' + encodeURIComponent(x.name) + '&type=' + encodeURIComponent(x.type || ''));
          q.withCredentials = true;
          q.upload.onprogress = function (e) { if (e.lengthComputable && all) prog(Math.min(99, Math.round((done + e.loaded) * 100 / all))); };
          q.onload = function () { var j = {}; try { j = JSON.parse(q.responseText); } catch (e) {} if (q.status >= 200 && q.status < 300 && j.url) { done += x.size; out.push({ name: x.name, size: x.size, url: j.url }); ok(); } else no(new Error(j.error || (x.name + ' yüklənmədi (' + q.status + ')'))); };
          q.onerror = function () { no(new Error('İnternet bağlantısı kəsildi, ' + x.name + ' yüklənmədi')); };
          q.send(x);
        });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  function bigBlock(links) {
    var ex = new Date(Date.now() + 30 * 864e5), d = ('0' + ex.getDate()).slice(-2) + '.' + ('0' + (ex.getMonth() + 1)).slice(-2) + '.' + ex.getFullYear();
    return '<div style="margin-top:18px;padding:12px 14px;border:1px solid #e3e6ea;border-radius:10px;font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.6">' +
      '<div style="color:#6b7280;font-size:12px;margin-bottom:4px">Böyük ' + (links.length > 1 ? 'fayllar' : 'fayl') + ' link kimi əlavə olunub · ' + d + ' tarixinədək yüklənə bilər</div>' +
      links.map(function (l) { return '<div>📎 <a href="' + esc(l.url) + '" style="color:#1a56db;text-decoration:none;font-weight:600">' + esc(l.name) + '</a> <span style="color:#6b7280">· ' + fsize(l.size) + '</span></div>'; }).join('') + '</div>';
  }
  // Göndərməni bir neçə saniyə gecikdirib «Geri al» imkanı verir
  // 15.12: göndərmə gözləyəndə səhifə bağlanıb/yenilənməsin — yoxsa məktub itir, qaralamada qalır
  var PENDING = 0;
  window.addEventListener('beforeunload', function (e) { if (PENDING > 0) { e.preventDefault(); e.returnValue = 'Məktub hələ göndərilir'; return 'Məktub hələ göndərilir'; } });
  function sendWithUndo(body, done, cancelled) {
    var planned = body.send_at && body.send_at > Date.now() + 60000, delay = planned ? 0 : (PR.undo || 0) * 1000, cancelledF = false, t;
    PENDING++; var _left = false; function left() { if (!_left) { _left = true; PENDING--; } }
    function fire() {
      api('/send', { method: 'POST', body: body }).then(function (j) {
        left(); done && done(); toast(j.planned ? 'Planlaşdırıldı: ' + fmtWhen(body.send_at) : 'Göndərildi'); loadCounts();
        if (['sent', 'drafts', 'outbox'].indexOf(S.folder) >= 0) loadList(false, true);
      }).catch(function (er) { left(); toast('Göndərilmədi: ' + er.message); clog('send: ' + er.message); cancelled && cancelled(); });
    }
    if (!delay) return fire();
    var tt = toast('Göndərilir… səhifəni bağlamayın', function () { cancelledF = true; clearTimeout(t); left(); clog('undo: ləğv edildi'); toast('Göndərmə ləğv edildi'); cancelled && cancelled(); }, 'Geri al', delay + 500);
    t = setTimeout(function () { if (cancelledF) return; tt._kill && tt._kill(); fire(); }, delay);
  }
  function loadTemplates() { return TEMPLATES ? Promise.resolve(TEMPLATES) : api('/templates').then(function (j) { TEMPLATES = j.list; return TEMPLATES; }); }
  function openDraft(id) { api('/messages/' + id).then(function (j) { compose({ mode: 'draft', d: j.message }); }).catch(function (e) { toast(e.message); }); }
  function suggest(inp, scope) {
    if (!inp) return;
    if (!CONTACTS) { CONTACTS = []; api('/contacts').then(function (j) { CONTACTS = j.contacts || []; GROUPS = j.groups || {}; }).catch(function () {}); }
    var box = document.createElement('div'); box.className = 'sug hide'; inp.parentNode.appendChild(box);
    var cur = -1, items = [];
    function tok() { var v = inp.value, i = Math.max(v.lastIndexOf(','), v.lastIndexOf(';')); return { pre: v.slice(0, i + 1), q: v.slice(i + 1).trim().toLowerCase() }; }
    function pick(e) { var t = tok(); inp.value = (t.pre ? t.pre.replace(/\s*$/, ' ') : '') + e + ', '; box.classList.add('hide'); inp.focus(); inp.dispatchEvent(new Event('input', { bubbles: true })); }
    inp.addEventListener('input', function () {
      var t = tok(); cur = -1;
      if (t.q.length < 1) { box.classList.add('hide'); return; }
      var gs = Object.keys(GROUPS).filter(function (g) { return g.toLowerCase().indexOf(t.q) >= 0 && GROUPS[g].length; }).map(function (g) { return { g: g, e: GROUPS[g].join(', '), n: g + ' · ' + GROUPS[g].length + ' nəfər' }; });
      items = gs.concat(CONTACTS.filter(function (c) { return (c.e.indexOf(t.q) >= 0 || String(c.n).toLowerCase().indexOf(t.q) >= 0) && inp.value.toLowerCase().indexOf(c.e + ',') < 0; })).slice(0, 7);
      if (!items.length) { box.classList.add('hide'); return; }
      box.innerHTML = items.map(function (c, i) { return '<button type="button" data-i="' + i + '">' + (c.g ? ic('users') + '<b>' + esc(c.n) + '</b>' : (c.n ? '<b>' + esc(c.n) + '</b>' : '') + '<span>' + esc(c.e) + '</span>') + '</button>'; }).join('');
      box.classList.remove('hide');
    });
    inp.addEventListener('keydown', function (e) {
      if (box.classList.contains('hide')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; $$('button', box).forEach(function (b, i) { b.classList.toggle('on', i === cur); }); }
      else if ((e.key === 'Enter' || e.key === 'Tab') && cur >= 0) { e.preventDefault(); pick(items[cur].e); }
      else if (e.key === 'Escape') { e.stopPropagation(); box.classList.add('hide'); }
    });
    box.addEventListener('mousedown', function (e) { var b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); pick(items[+b.dataset.i].e); } });
    inp.addEventListener('blur', function () { setTimeout(function () { box.classList.add('hide'); }, 150); });
  }

  // ---------------------------------------------------------------- səhifə çərçivəsi (kontaktlar, ayarlar, idarəetmə)
  function skel(t) {
    var r = ''; for (var i = 0; i < 6; i++) r += '<div class="skr"><i class="sk av"></i><div><i class="sk" style="width:' + (38 + (i * 17) % 30) + '%"></i><i class="sk" style="width:' + (22 + (i * 11) % 25) + '%"></i></div></div>';
    return pgHead(t) + '<div class="skw" aria-busy="true" aria-label="Yüklənir">' + r + '</div>';
  }
  function openPage(name) {
    S.page = name; S.sel = null; $('#app').classList.remove('reading'); $('#app').classList.add('adm');
    var L = $('#list'), R = $('#read'); if (L) L.remove(); if (R) R.remove();
    var pg = $('.page'); if (!pg) { pg = document.createElement('section'); pg.className = 'page'; $('#app').appendChild(pg); }
    renderSide(); pg.onclick = null; pg.onchange = null; pg.oninput = null;
    return pg;
  }
  function pgHead(t, sub, right) { return '<div class="pgh"><button class="ib mb-menu" data-mnu aria-label="Menyu">' + ic('menu') + '</button><div><h2>' + esc(t) + '</h2>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>' + (right || '') + '</div>'; }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-mnu]')) $('#app').classList.add('drawer'); });

  // ---------------------------------------------------------------- kontaktlar
  function renderContacts(q) {
    var pg = openPage('contacts'), sig0 = S.abookC ? JSON.stringify(S.abookC) : '';
    // Əvvəlki nüsxə varsa dərhal göstərilir, arxada yenilənir; yoxdursa səliqəli skelet
    if (S.abookC) showAbook(S.abookC); else pg.innerHTML = skel('Kontaktlar');
    api('/abook').then(function (j) { S.abookC = j; if (S.page === 'contacts' && JSON.stringify(j) !== sig0) { var qv = $('#cq') ? $('#cq').value : q; q = qv; showAbook(j); } }).catch(function (e) { if (!S.abookC && S.page === 'contacts') pg.innerHTML = pgHead('Kontaktlar') + '<div class="empty">' + esc(e.message) + '</div>'; });
    function showAbook(j) {
      var tab = S.ctab || 'mine', list = j.list, groups = {};
      list.forEach(function (c) { String(c.grp || '').split(',').map(function (g) { return g.trim(); }).filter(Boolean).forEach(function (g) { groups[g] = (groups[g] || 0) + 1; }); });
      function draw() {
        var qq = ($('#cq') ? $('#cq').value : q || '').toLowerCase(), g = S.cgrp || '';
        var src = tab === 'staff' ? j.staff.map(function (s) { return { email: s.email, name: s.name, company: s.title, staff: 1 }; }) : list;
        var rows = src.filter(function (c) { return (!qq || (c.email + ' ' + (c.name || '') + ' ' + (c.company || '') + ' ' + (c.phone || '')).toLowerCase().indexOf(qq) >= 0) && (!g || tab === 'staff' || ('' + c.grp).split(',').map(function (x) { return x.trim(); }).indexOf(g) >= 0); });
        $('#ctb').innerHTML = rows.length ? rows.map(function (c) {
          return '<tr><td><div class="cn">' + avHtml(c.email, c.name) + '<div><b>' + esc(c.name || c.email) + '</b><div class="note">' + esc(c.email) + '</div></div></div></td><td>' + esc(c.company || '') + (c.phone ? '<div class="note">' + esc(c.phone) + '</div>' : '') + '</td><td>' + (c.grp ? String(c.grp).split(',').map(function (x) { return x.trim() ? '<span class="pill">' + esc(x.trim()) + '</span>' : ''; }).join(' ') : '') + '</td>' +
            '<td><div class="acts"><button class="btn sec sm" data-w="' + esc(c.email) + '">' + ic('pen') + 'Yaz</button>' + (c.staff ? '' : '<button class="btn sec sm" data-ce="' + c.id + '">Düzəlt</button><button class="ib sm" data-cd="' + c.id + '" aria-label="Sil" title="Sil">' + ic('trash') + '</button>') + '</div></td></tr>';
        }).join('') : '<tr><td colspan="4"><div class="empty">' + (tab === 'mine' && !list.length ? 'Hələ kontakt yoxdur. «Yeni kontakt» düyməsi ilə əlavə edin və ya CSV faylından idxal edin' : 'Heç nə tapılmadı') + '</div></td></tr>';
      }
      pg.innerHTML = pgHead('Kontaktlar', 'Ünvan kitabı və şirkət əməkdaşları', '<div class="pgr"><button class="btn sec sm" id="cimp">İdxal (CSV)</button><button class="btn sec sm" id="cexp">İxrac (CSV)</button><button class="btn sm" id="cnew">' + ic('plus') + 'Yeni kontakt</button></div>') +
        '<div class="tabs"><button class="tab' + (tab === 'mine' ? ' on' : '') + '" data-tab="mine">Mənim kontaktlarım <em>' + list.length + '</em></button><button class="tab' + (tab === 'staff' ? ' on' : '') + '" data-tab="staff">Əməkdaşlar <em>' + j.staff.length + '</em></button></div>' +
        '<div class="card"><div class="ctools"><label class="srch">' + ic('search') + '<input id="cq" type="search" placeholder="Ad, ünvan, şirkət və ya telefon" value="' + esc(q || '') + '"></label>' +
        (tab === 'mine' && Object.keys(groups).length ? '<select class="in" id="cgf" style="width:auto"><option value="">Bütün qruplar</option>' + Object.keys(groups).sort().map(function (g) { return '<option' + (S.cgrp === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select>' + (S.cgrp ? '<button class="btn sec sm" id="cgw">' + ic('users') + 'Qrupa yaz</button>' : '') : '') + '</div>' +
        '<table class="tbl stack"><thead><tr><th>Ad</th><th>Şirkət, telefon</th><th>Qrup</th><th></th></tr></thead><tbody id="ctb"></tbody></table></div><input type="file" id="cfile" accept=".csv,text/csv" hidden>';
      draw();
      $('#cq').oninput = draw;
      if ($('#cgf')) $('#cgf').onchange = function () { S.cgrp = this.value; renderContacts($('#cq').value); };
      pg.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.tab) { S.ctab = b.dataset.tab; S.cgrp = ''; return renderContacts(); }
        if (b.id === 'cnew') return contactDlg(null, function () { renderContacts(); });
        if (b.id === 'cimp') return $('#cfile').click();
        if (b.id === 'cexp') return csvDownload('kontaktlar.csv', [['E-poçt', 'Ad', 'Telefon', 'Şirkət', 'Qrup', 'Qeyd']].concat(list.map(function (c) { return [c.email, c.name, c.phone, c.company, c.grp, c.note]; })));
        if (b.id === 'cgw') { var em = list.filter(function (c) { return ('' + c.grp).split(',').map(function (x) { return x.trim(); }).indexOf(S.cgrp) >= 0; }).map(function (c) { return c.email; }); return compose({ mode: 'new', to: em.join(', ') }); }
        if (b.dataset.w) return compose({ mode: 'new', to: b.dataset.w });
        if (b.dataset.ce) return contactDlg(list.filter(function (c) { return c.id === +b.dataset.ce; })[0], function () { renderContacts($('#cq').value); });
        if (b.dataset.cd) { var c = list.filter(function (x) { return x.id === +b.dataset.cd; })[0]; return confirmDlg((c.name || c.email) + ' silinsin?', 'Kontakt ünvan kitabından silinəcək. Məktublarınıza toxunulmur.', 'Sil', function () { api('/abook', { method: 'POST', body: { remove: c.id } }).then(function () { CONTACTS = null; toast('Silindi'); renderContacts($('#cq').value); }); }); }
      };
      $('#cfile').onchange = function () {
        var file = this.files[0]; if (!file) return;
        file.text().then(function (t) {
          var rows = parseCsv(t); if (!rows.length) return toast('Fayl boşdur');
          var hd = rows[0].map(function (x) { return x.toLowerCase(); }), col = function (re) { for (var i = 0; i < hd.length; i++) if (re.test(hd[i])) return i; return -1; };
          var ie = col(/mail|poçt|почт/), inn = col(/^ad$|name|ad soyad|имя/), ip = col(/tel|phone|mob/), ic2 = col(/şirkət|company|org|компан/), ig = col(/qrup|group|груп/);
          var start = ie >= 0 ? 1 : 0; if (ie < 0) ie = rows[0].findIndex(function (x) { return /@/.test(x); });
          if (ie < 0) return toast('Faylda e-poçt sütunu tapılmadı');
          var items = rows.slice(start).map(function (r) { return { email: r[ie], name: inn >= 0 ? r[inn] : '', phone: ip >= 0 ? r[ip] : '', company: ic2 >= 0 ? r[ic2] : '', grp: ig >= 0 ? r[ig] : '' }; }).filter(function (x) { return /@/.test(x.email || ''); });
          api('/abook', { method: 'POST', body: { items: items } }).then(function (j2) { CONTACTS = null; toast(j2.n + ' kontakt idxal olundu'); renderContacts(); }).catch(function (er) { toast(er.message); });
        });
      };
    }
  }
  function contactDlg(c, after) {
    c = c || {};
    var o = dlg('<h3>' + (c.id ? 'Kontaktı düzəlt' : 'Yeni kontakt') + xbtn() + '</h3><form id="ctf" style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="g2"><label class="fld"><span>Ad Soyad</span><input class="in" name="name" value="' + esc(c.name || '') + '"></label><label class="fld"><span>E-poçt</span><input class="in" name="email" type="email" required value="' + esc(c.email || '') + '"></label></div>' +
      '<div class="g2"><label class="fld"><span>Telefon</span><input class="in" name="phone" type="tel" value="' + esc(c.phone || '') + '" placeholder="+994 …"></label><label class="fld"><span>Şirkət, vəzifə</span><input class="in" name="company" value="' + esc(c.company || '') + '"></label></div>' +
      '<label class="fld"><span>Qrup (vergüllə bir neçə: Müştərilər, Təchizatçılar)</span><input class="in" name="grp" value="' + esc(c.grp || '') + '"></label>' +
      '<label class="fld"><span>Qeyd</span><textarea class="in" name="note" rows="2">' + esc(c.note || '') + '</textarea></label>' +
      '<div class="acts"><button type="button" class="btn sec" data-x>Ləğv et</button><button class="btn">Saxla</button></div></form>');
    var f = $('#ctf', o); (c.email ? f.name : f.email).focus();
    f.onsubmit = function (e) { e.preventDefault(); api('/abook', { method: 'POST', body: { id: c.id, email: f.email.value, name: f.name.value, phone: f.phone.value, company: f.company.value, grp: f.grp.value, note: f.note.value } }).then(function () { o._close(); CONTACTS = null; toast('Saxlanıldı'); after && after(); }).catch(function (er) { toast(er.message); }); };
  }
  function parseCsv(t) {
    t = t.replace(/^\uFEFF/, ''); var sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { row.push(cur.trim()); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cur.trim()); cur = ''; if (row.some(Boolean)) rows.push(row); row = []; } else cur += ch;
    }
    row.push(cur.trim()); if (row.some(Boolean)) rows.push(row);
    return rows;
  }
  function csvDownload(name, rows) {
    var csv = '\uFEFF' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------------------------------------------------------------- ayarlar
  var ACC = [['odeo', 'Odeo yaşılı', '#2E4A41'], ['blue', 'Dəniz', '#2457A6'], ['teal', 'Firuzə', '#116B6B'], ['clay', 'Gil', '#A4492B'], ['wine', 'Bordo', '#8A2638'], ['plum', 'Bənövşəyi', '#6B3F8C'], ['gold', 'Kəhrəba', '#8A5A12'], ['graphite', 'Qrafit', '#3A4150']];
  var STABS = [['look', 'Görünüş', 'eye'], ['gen', 'Ümumi', 'gear'], ['acc', 'Hesab və təhlükəsizlik', 'shield'], ['ar', 'Avtocavab', 'reply'], ['rules', 'Qaydalar', 'rule'], ['tpl', 'Şablonlar', 'tpl'], ['fl', 'Qovluq və etiketlər', 'folder'], ['snd', 'Göndərənlər', 'spam'], ['keys', 'Qısayollar', 'help']];
  function renderSettings(tab) {
    tab = tab || S.stab || 'look'; S.stab = tab;
    var pg = openPage('settings');
    pg.innerHTML = pgHead('Ayarlar', esc(S.me.email)) + '<div class="sset"><nav class="stabs" role="tablist">' + STABS.map(function (t) { return '<button role="tab" class="stab' + (t[0] === tab ? ' on' : '') + '" data-st="' + t[0] + '">' + ic(t[2]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</nav><div class="spane" id="spane"></div></div>';
    pg.onclick = function (e) { var b = e.target.closest('[data-st]'); if (b) renderSettings(b.dataset.st); };
    var P2 = $('#spane');
    ({ look: setLook, gen: setGen, acc: setAcc, ar: setAr, rules: setRules, tpl: setTpl, fl: setFl, snd: setSnd, keys: setKeys })[tab](P2);
  }
  function seg(name, opts, cur) { return '<div class="seg" role="radiogroup">' + opts.map(function (o) { return '<button type="button" role="radio" aria-checked="' + (String(cur) === String(o[0])) + '" class="' + (String(cur) === String(o[0]) ? 'on' : '') + '" data-pk="' + name + '" data-pv="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function tog(name, label, sub) { return '<label class="tg row2"><span><b>' + label + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</span><input type="checkbox" data-pt="' + name + '"' + (PR[name] ? ' checked' : '') + '><i></i></label>'; }
  function bindPrefs(P2, after) {
    P2.onclick = function (e) { var b = e.target.closest('[data-pk]'); if (!b) return; var v = b.dataset.pv; setPref(b.dataset.pk, isNaN(+v) || v === '' ? v : +v); after ? after() : null; };
    P2.onchange = function (e) { var t = e.target.closest('[data-pt]'); if (!t) return; setPref(t.dataset.pt, t.checked ? 1 : 0); if (t.dataset.pt === 'notify' && t.checked) askNotify(); after ? after() : null; };
  }
  function setLook(P2) {
    function draw() {
      P2.innerHTML = '<div class="card"><h3>Şriftin ölçüsü</h3><p class="note" style="margin:-6px 0 12px">Bütün poçtdakı yazılar böyüyür və ya kiçilir. Yan paneldəki A− / A+ düymələri də eyni işi görür</p>' +
        '<div class="fzrow"><button class="btn sec sm" data-fz="-">A−</button><input type="range" min="85" max="140" step="5" id="fzr" value="' + Math.round(PR.fz * 100) + '" aria-label="Şriftin ölçüsü"><button class="btn sec sm" data-fz="+">A+</button><b id="fzv">' + Math.round(PR.fz * 100) + '%</b><button class="lk" data-fz="0">Standart</button></div>' +
        '<div class="preview"><div class="row un"><div class="rc"><div class="r1"><span class="fr">Leyla Məmmədova</span><time>09:41</time></div><div class="r2"><span>Müqavilənin son variantı</span></div><div class="r3">Salam, əlavədə düzəlişlərlə son variantı göndərirəm…</div></div></div></div></div>' +
        '<div class="card"><h3>Tema</h3>' + seg('theme', [['auto', 'Sistemə uyğun'], ['light', 'Açıq'], ['dark', 'Qaranlıq']], PR.theme) + '</div>' +
        '<div class="card"><h3>Rəng</h3><p class="note" style="margin:-6px 0 12px">Düymələrin, seçilmiş qovluğun və işarələrin rəngi</p><div class="accs">' + ACC.map(function (a) { return '<button type="button" class="acc' + (PR.accent === a[0] ? ' on' : '') + '" data-pk="accent" data-pv="' + a[0] + '" aria-pressed="' + (PR.accent === a[0]) + '"><i style="background:' + a[2] + '"></i><span>' + a[1] + '</span></button>'; }).join('') + '</div></div>' +
        '<div class="card"><h3>Sıxlıq</h3><p class="note" style="margin:-6px 0 12px">Siyahıda bir ekrana neçə məktub sığsın</p>' + seg('density', [['compact', 'Sıx'], ['normal', 'Normal'], ['cozy', 'Geniş']], PR.density) + '</div>' +
        '<div class="card"><h3>Siyahı</h3>' + tog('avatars', 'Rəngli ad nişanları', 'Hər göndərənin öz rəngi olur, siyahıda tez tanınır') + tog('preview', 'Önizləmə mətni', 'Mövzunun altında məktubun ilk sətri') + tog('groupdates', 'Tarixlərə görə başlıqlar', 'Bu gün, Dünən, Bu həftə…') + tog('contrast', 'Yüksək kontrast', 'Solğun yazılar tündləşir, oxumaq asanlaşır') + '</div>' +
        '<div class="card"><h3>Oxuma paneli</h3>' + seg('pane', [['right', 'Sağda (siyahı + məktub)'], ['off', 'Ayrıca (tam ekran)']], PR.pane) + '</div>';
      var r = $('#fzr', P2); r.oninput = function () { setPref('fz', this.value / 100); $('#fzv', P2).textContent = this.value + '%'; renderSide(); };
    }
    draw();
    bindPrefs(P2, function () { draw(); renderSide(); });
    P2.addEventListener('click', function (e) { var b = e.target.closest('[data-fz]'); if (!b) return; var v = b.dataset.fz === '0' ? 1 : Math.min(1.4, Math.max(0.85, PR.fz + (b.dataset.fz === '+' ? 0.05 : -0.05))); setPref('fz', Math.round(v * 100) / 100); draw(); renderSide(); });
  }
  function setGen(P2) {
    function draw() {
      P2.innerHTML = '<div class="card"><h3>Göndərmə</h3><div class="fld"><span>Göndərdikdən sonra «Geri al» müddəti</span>' + seg('undo', [[0, 'Yox'], [5, '5 san'], [10, '10 san'], [20, '20 san'], [30, '30 san']], PR.undo) + '</div>' +
        tog('sig_on', 'İmzanı avtomatik əlavə et', 'Yeni məktuba və cavablara') + tog('spell', 'Orfoqrafiya yoxlaması', 'Yazarkən səhv sözlərin altı xətlə göstərilir') + '</div>' +
        '<div class="card"><h3>Oxuma</h3>' + tog('conv', 'Söhbət görünüşü', 'Eyni mövzulu məktublar bir yerdə göstərilir') + tog('extbanner', 'Kənar göndərən xəbərdarlığı', 'Şirkətdən kənardan gələn məktubun üstündə qeyd') + '</div>' +
        '<div class="card"><h3>Bildirişlər</h3>' + pushBlock() + tog('notify', 'Yeni məktub bildirişi', 'Poçt açıq olanda, başqa pəncərədə olsanız da xəbər verir') + tog('sound', 'Səs siqnalı', 'Yeni məktub gələndə qısa səs') +
        ('Notification' in window && Notification.permission === 'denied' ? '<p class="msg">Brauzer bildirişləri bloklayıb. Ünvan sətrindəki kilid işarəsindən icazə verin</p>' : '') + '</div>';
    }
    draw(); bindPrefs(P2, draw);
  }
  function askNotify() { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().then(function (p) { if (p !== 'granted') { setPref('notify', 0); toast('Bildirişə icazə verilmədi'); } else toast('Bildirişlər açıldı'); }); }
  function setAcc(P2) {
    P2.innerHTML = '<div class="card"><h3>Profil</h3><div class="avup"><span id="avp">' + avHtml(S.me.email, S.me.name, 'big') + '</span><div><b>Profil şəkli</b><p class="note" style="margin:2px 0 10px">Şirkətdaxili məktublarda, siyahıda və kontaktlarda adınızın yanında görünür. JPG və ya PNG, kvadrat kəsilir</p><div class="acts" style="justify-content:flex-start"><button type="button" class="btn sec sm" id="avb">' + ic('plus') + (S.av[S.me.email.toLowerCase()] ? 'Dəyiş' : 'Şəkil yüklə') + '</button>' + (S.av[S.me.email.toLowerCase()] ? '<button type="button" class="btn sec sm" id="avx">Sil</button>' : '') + '</div><input type="file" id="avf" accept="image/*" hidden></div></div>' +
      '<form id="pf" style="display:flex;flex-direction:column;gap:12px"><div class="g2"><label class="fld"><span>Adınız (alıcılar görür)</span><input class="in" name="name" value="' + esc(S.me.name || '') + '"></label><label class="fld"><span>Telefonunuz (imzada görünür)</span><input class="in" name="phone" type="tel" placeholder="+994 50 000 00 00" value="' + esc(S.me.phone || '') + '"></label></div>' +
      '<label class="fld"><span>Əlavə imza mətni (istəyə görə, məs. «Hörmətlə,»)</span><textarea class="in" name="sig" rows="3" placeholder="Hörmətlə,">' + esc(S.me.signature || '') + '</textarea></label><div><button class="btn">Saxla</button></div></form>' +
      '<div class="sigp" id="sigp"></div></div>' +
      '<div class="card"><h3>Şifrəni dəyiş</h3><form id="pw" style="display:flex;flex-direction:column;gap:12px"><input type="email" value="' + esc(S.me.email) + '" autocomplete="username" hidden>' +
      '<div class="g2"><input class="in" name="old" type="password" placeholder="Hazırkı şifrə" autocomplete="current-password" required><input class="in" name="p" type="password" placeholder="Yeni şifrə (8+ simvol)" minlength="8" autocomplete="new-password" required></div>' +
      '<div class="msg" id="pwm"></div><div><button class="btn sec">Şifrəni dəyiş</button></div></form></div>' +
      '<div class="card"><h3>İki mərhələli giriş ' + (S.me.totp_on ? '<span class="pill ok">Açıqdır</span>' : '<span class="pill">Bağlıdır</span>') + '</h3><p class="note" style="margin:-6px 0 12px">Şifrədən əlavə telefondakı tətbiqin (Google Authenticator, Microsoft Authenticator) 6 rəqəmli kodu soruşulur. Şifrə oğurlansa belə, hesaba girmək olmur</p><div id="tfa">' +
      (S.me.totp_on ? '<form id="tof" class="g2" style="align-items:end"><label class="fld"><span>Söndürmək üçün şifrəniz</span><input class="in" name="p" type="password" autocomplete="current-password" required></label><div><button class="btn sec">Söndür</button></div></form>' : '<button class="btn" id="ton">' + ic('shield') + 'Qoş</button>') + '</div></div>' +
      '<div class="card"><h3>Açıq girişlər<button class="btn sec sm" id="sall">Digər cihazlardan çıx</button></h3><div id="sess" class="note">yüklənir…</div></div>' +
      '<div class="card"><h3>Giriş tarixçəsi</h3><div id="hist" class="note">yüklənir…</div></div>';
    function sigPrev() { api('/signature-preview').then(function (j) { var b = $('#sigp'); if (!b) return; b.innerHTML = j.on ? '<div class="note" style="margin-bottom:6px">Məktublarınızın altına avtomatik əlavə olunan imza kartı:</div><div class="sigbox">' + j.html + '</div>' : (S.me.role === 'admin' ? '<p class="note">Avtomatik imza kartı söndürülüb. İdarəetmə → Şirkət imzası bölməsində açın</p>' : ''); }); }
    sigPrev();
    $('#pf').onsubmit = function (e) { e.preventDefault(); var f = e.target; api('/me', { method: 'POST', body: { name: f.name.value.trim(), phone: f.phone.value.trim(), signature: f.sig.value } }).then(function () { S.me.name = f.name.value.trim(); S.me.phone = f.phone.value.trim(); S.me.signature = f.sig.value; renderSide(); toast('Saxlanıldı'); sigPrev(); }).catch(function (er) { toast(er.message); }); };
    $('#avb').onclick = function () { $('#avf').click(); };
    $('#avf').onchange = function () { var file = this.files[0]; this.value = ''; if (file) avatarCrop(file, function () { setAcc(P2); }); };
    if ($('#avx')) $('#avx').onclick = function () { api('/avatar', { method: 'POST', body: { remove: 1 } }).then(function () { delete S.av[S.me.email.toLowerCase()]; toast('Şəkil silindi'); renderSide(); setAcc(P2); }); };
    $('#pw').onsubmit = function (e) { e.preventDefault(); var f = e.target; $('#pwm').textContent = ''; api('/password', { method: 'POST', body: { old: f.old.value, pass: f.p.value } }).then(function () { f.reset(); toast('Şifrə dəyişdi, digər cihazlardakı girişlər bağlandı'); setAcc(P2); }).catch(function (er) { $('#pwm').textContent = er.message; }); };
    if ($('#ton')) $('#ton').onclick = function () {
      api('/totp', { method: 'POST', body: { step: 'start' } }).then(function (j) {
        $('#tfa').innerHTML = '<div class="tfa"><div class="qr2">' + j.svg + '</div><div style="display:flex;flex-direction:column;gap:10px;min-width:0"><p style="margin:0">1. Telefonda Google Authenticator və ya Microsoft Authenticator tətbiqini açın.<br>2. QR kodu skan edin və ya bu açarı əl ilə yazın:</p><code class="key">' + esc(j.secret.replace(/(.{4})/g, '$1 ').trim()) + '</code><a class="lk" href="' + esc(j.uri) + '">Telefondasınızsa, tətbiqdə açın</a>' +
          '<form id="tvf" class="g2" style="align-items:end"><label class="fld"><span>3. Tətbiqdəki 6 rəqəmli kod</span><input class="in" name="c" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required></label><div><button class="btn">Təsdiqlə və qoş</button></div></form><div class="msg" id="tvm"></div></div></div>';
        $('#tvf').c.focus();
        $('#tvf').onsubmit = function (e) { e.preventDefault(); api('/totp', { method: 'POST', body: { step: 'verify', code: this.c.value } }).then(function () { S.me.totp_on = 1; toast('İki mərhələli giriş açıldı'); setAcc(P2); }).catch(function (er) { $('#tvm').textContent = er.message; }); };
      }).catch(function (er) { toast(er.message); });
    };
    if ($('#tof')) $('#tof').onsubmit = function (e) { e.preventDefault(); api('/totp', { method: 'POST', body: { step: 'off', pass: this.p.value } }).then(function () { S.me.totp_on = 0; toast('İki mərhələli giriş söndürüldü'); setAcc(P2); }).catch(function (er) { toast(er.message); }); };
    function loadS() {
      api('/sessions').then(function (j) {
        var dev = function (ua) { ua = ua || ''; var os = /iPhone|iPad/.test(ua) ? 'iPhone / iPad' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Cihaz'; var br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : ''; return os + (br ? ' · ' + br : ''); };
        $('#sess').innerHTML = '<table class="tbl"><tbody>' + j.list.map(function (s) { return '<tr><td><b>' + esc(dev(s.ua)) + '</b>' + (s.cur ? ' <span class="pill ok">bu cihaz</span>' : '') + '</td><td class="num">' + fmtFull(s.created) + '</td><td><div class="acts">' + (s.cur ? '' : '<button class="btn sec sm" data-sr="' + esc(s.id) + '">Çıxar</button>') + '</div></td></tr>'; }).join('') + '</tbody></table>';
        var NM = { login: 'Daxil olub', login_fail: 'Səhv cəhd', password_change: 'Şifrə dəyişib', password_set: 'Şifrə təyin edib', totp_on: '2FA açılıb', totp_off: '2FA söndürülüb' };
        $('#hist').innerHTML = j.history.length ? '<table class="tbl log"><tbody>' + j.history.map(function (h) { return '<tr><td>' + fmtFull(h.at) + '</td><td>' + (h.action === 'login_fail' ? '<span class="pill off">' + NM[h.action] + '</span>' : esc(NM[h.action] || h.action)) + '</td><td class="num">' + esc(h.ip || '') + '</td></tr>'; }).join('') + '</tbody></table>' : 'Qeyd yoxdur';
      });
    }
    loadS();
    P2.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'sall') return api('/sessions', { method: 'POST', body: { all: 1 } }).then(function () { toast('Digər bütün cihazlardan çıxış edildi'); loadS(); });
      if (b.dataset.sr) return api('/sessions', { method: 'POST', body: { id: b.dataset.sr } }).then(function () { toast('Cihaz çıxarıldı'); loadS(); });
    };
  }
  function avatarCrop(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); toast('Bu şəkli açmaq olmadı. JPG və ya PNG seçin'); };
    img.onload = function () {
      var S0 = 280, base = Math.max(S0 / img.width, S0 / img.height), z = 1, ox = 0, oy = 0;
      var o = dlg('<h3>Şəkli yerləşdirin' + xbtn() + '</h3><p class="note" style="margin:0">Şəkli sürüşdürüb üzü dairənin ortasına gətirin, sürüşdürücü ilə böyüdün</p>' +
        '<div class="crop" id="crp"><canvas id="cv" width="' + S0 + '" height="' + S0 + '"></canvas><i class="ring"></i></div>' +
        '<input type="range" id="cz" min="100" max="300" value="100" aria-label="Böyüt" style="accent-color:var(--acc)">' +
        '<div class="acts"><button class="btn sec" data-x>Ləğv et</button><button class="btn" id="csv2">Saxla</button></div>', 'sm');
      var cv = $('#cv', o), cx = cv.getContext('2d');
      function clamp() { var w = img.width * base * z, h = img.height * base * z; ox = Math.min(0, Math.max(S0 - w, ox)); oy = Math.min(0, Math.max(S0 - h, oy)); }
      function draw() { clamp(); cx.fillStyle = '#fff'; cx.fillRect(0, 0, S0, S0); cx.drawImage(img, ox, oy, img.width * base * z, img.height * base * z); }
      ox = (S0 - img.width * base) / 2; oy = (S0 - img.height * base) / 2; draw();
      var drag = null;
      cv.onpointerdown = function (e) { drag = { x: e.clientX, y: e.clientY, ox: ox, oy: oy }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = function (e) { if (!drag) return; ox = drag.ox + e.clientX - drag.x; oy = drag.oy + e.clientY - drag.y; draw(); };
      cv.onpointerup = cv.onpointercancel = function () { drag = null; };
      $('#cz', o).oninput = function () { var nz = this.value / 100, c = S0 / 2; ox = c - (c - ox) * nz / z; oy = c - (c - oy) * nz / z; z = nz; draw(); };
      $('#csv2', o).onclick = function () {
        var out = document.createElement('canvas'); out.width = out.height = 256;
        out.getContext('2d').drawImage(cv, 0, 0, S0, S0, 0, 0, 256, 256);
        var data = out.toDataURL('image/webp', 0.86); if (data.indexOf('image/webp') < 0) data = out.toDataURL('image/jpeg', 0.88);
        this.disabled = true;
        api('/avatar', { method: 'POST', body: { data: data } }).then(function (j) { S.av[S.me.email.toLowerCase()] = j.avatar; URL.revokeObjectURL(url); o._close(); toast('Profil şəkli saxlanıldı'); renderSide(); done && done(); }).catch(function (er) { toast(er.message); });
      };
    };
    img.src = url;
  }
  function setAr(P2) {
    api('/autoreply').then(function (j) {
      var a = j.ar || {}, d = function (t) { if (!t) return ''; var x = new Date(+t); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
      P2.innerHTML = '<div class="card"><h3>Avtomatik cavab (məzuniyyət)</h3><p class="note" style="margin:-6px 0 12px">Siz yoxkən sizə yazan hər kəs avtomatik cavab alır. Eyni adama 4 gündə bir dəfə göndərilir, poçt siyahılarına və «no-reply» ünvanlarına cavab getmir</p>' +
        '<form id="arf" style="display:flex;flex-direction:column;gap:12px"><label class="tg row2"><span><b>Avtocavab açıqdır</b></span><input type="checkbox" name="on"' + (a.on ? ' checked' : '') + '><i></i></label>' +
        '<div class="g2"><label class="fld"><span>Başlanğıc (boş = dərhal)</span><input class="in" type="date" name="from" value="' + d(a.from) + '"></label><label class="fld"><span>Son gün (boş = söndürənə qədər)</span><input class="in" type="date" name="to" value="' + d(a.to) + '"></label></div>' +
        '<label class="fld"><span>Mövzu</span><input class="in" name="subject" value="' + esc(a.subject || 'Məzuniyyətdəyəm') + '"></label>' +
        '<label class="fld"><span>Mətn</span><textarea class="in" name="text" rows="6">' + esc(a.text || 'Salam,\n\nHazırda məzuniyyətdəyəm və məktublara cavab verə bilmirəm. Qayıdan kimi sizə yazacağam.\n\nHörmətlə,\n' + (S.me.name || '')) + '</textarea></label>' +
        '<label class="tg"><input type="checkbox" name="internal"' + (a.internal ? ' checked' : '') + '><span>Yalnız şirkət daxilindən yazanlara cavab ver</span></label>' +
        '<div><button class="btn">Saxla</button></div></form></div>';
      $('#arf').onsubmit = function (e) {
        e.preventDefault(); var f = e.target;
        api('/autoreply', { method: 'POST', body: { on: f.on.checked, from: f.from.value ? new Date(f.from.value + 'T00:00').getTime() : null, to: f.to.value ? new Date(f.to.value + 'T00:00').getTime() : null, subject: f.subject.value, text: f.text.value, internal: f.internal.checked } })
          .then(function () { toast(f.on.checked ? 'Avtocavab açıldı' : 'Avtocavab söndürüldü'); }).catch(function (er) { toast(er.message); });
      };
    });
  }
  var RF = { from: 'Göndərən', to: 'Alıcı', subject: 'Mövzu', body: 'Mətn' }, RO = { contains: 'ehtiva edir', equals: 'tam bərabərdir', starts: 'ilə başlayır', not: 'ehtiva etmir' }, RA = { move: 'Qovluğa köçür', archive: 'Arxivlə', label: 'Etiket qoy', read: 'Oxundu et', star: 'Ulduzla', trash: 'Sil' };
  function setRules(P2) {
    api('/rules').then(function (j) {
      P2.innerHTML = '<div class="card"><h3>Qaydalar<button class="btn sm" id="rnew">' + ic('plus') + 'Yeni qayda</button></h3><p class="note" style="margin:-6px 0 12px">Gələn məktublar avtomatik çeşidlənir. Məsələn: «bank» sözü olan məktublar Maliyyə qovluğuna düşsün</p>' +
        (j.list.length ? '<table class="tbl stack"><tbody>' + j.list.map(function (r) {
          var arg = r.action === 'move' ? fname(r.arg) : r.action === 'label' ? ((labelOf(r.arg) || {}).name || '') : '';
          return '<tr><td>Əgər <b>' + RF[r.field] + '</b> ' + RO[r.op] + ' «' + esc(r.value) + '» → <b>' + RA[r.action] + '</b>' + (arg ? ': ' + esc(arg) : '') + '</td><td><label class="tg"><input type="checkbox" data-rt="' + r.id + '"' + (r.on_ ? ' checked' : '') + '><span>' + (r.on_ ? 'Açıq' : 'Bağlı') + '</span></label></td><td><div class="acts"><button class="ib sm" data-rd="' + r.id + '" aria-label="Sil" title="Sil">' + ic('trash') + '</button></div></td></tr>';
        }).join('') + '</tbody></table><div style="margin-top:12px"><button class="btn sec sm" id="rrun">Gələnlər qovluğundakı köhnə məktublara da tətbiq et</button></div>' : '<p class="note">Hələ qayda yoxdur</p>') + '</div>';
      P2.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.id === 'rnew') return ruleDlg({}, function () { setRules(P2); });
        if (b.id === 'rrun') return api('/rules', { method: 'POST', body: { run: 1 } }).then(function (x) { toast(x.n + ' məktub yoxlanıldı'); loadCounts(); });
        if (b.dataset.rd) return api('/rules', { method: 'POST', body: { remove: +b.dataset.rd } }).then(function () { toast('Qayda silindi'); setRules(P2); });
      };
      P2.onchange = function (e) { var t = e.target.closest('[data-rt]'); if (t) api('/rules', { method: 'POST', body: { toggle: +t.dataset.rt } }).then(function () { setRules(P2); }); };
    });
  }
  function ruleDlg(r, after) {
    r = r || {};
    var fo = [['archive', 'Arxiv']].concat(S.ufolders.map(function (u) { return ['f' + u.id, u.name]; }));
    var o = dlg('<h3>Yeni qayda' + xbtn() + '</h3><form id="rlf" style="display:flex;flex-direction:column;gap:12px"><p class="note" style="margin:0">Gələn məktub şərtə uyğun gələndə seçdiyiniz əməliyyat avtomatik edilir</p>' +
      '<div class="g3"><label class="fld"><span>Əgər</span><select class="in" name="field">' + Object.keys(RF).map(function (k) { return '<option value="' + k + '"' + (r.field === k ? ' selected' : '') + '>' + RF[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>&nbsp;</span><select class="in" name="op">' + Object.keys(RO).map(function (k) { return '<option value="' + k + '">' + RO[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>Dəyər</span><input class="in" name="value" required value="' + esc(r.value || '') + '" placeholder="məs. bank"></label></div>' +
      '<div class="g2"><label class="fld"><span>Onda</span><select class="in" name="action">' + Object.keys(RA).map(function (k) { return '<option value="' + k + '">' + RA[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld" id="rargw"><span>Hansı</span><select class="in" name="arg"></select></label></div>' +
      '<div class="acts"><button type="button" class="btn sec" data-x>Ləğv et</button><button class="btn">Yarat</button></div></form>');
    var f = $('#rlf', o);
    function args() {
      var a = f.action.value, w = $('#rargw', o);
      if (a === 'move') { f.arg.innerHTML = fo.map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + '</option>'; }).join('') + '<option value="+">+ Yeni qovluq…</option>'; w.classList.remove('hide'); }
      else if (a === 'label') { f.arg.innerHTML = S.labels.map(function (l) { return '<option value="' + l.id + '">' + esc(l.name) + '</option>'; }).join('') + '<option value="+">+ Yeni etiket…</option>'; w.classList.remove('hide'); }
      else w.classList.add('hide');
    }
    args(); f.action.onchange = args;
    f.arg.onchange = function () { if (this.value !== '+') return; var isF = f.action.value === 'move'; (isF ? folderDlg : labelDlg)(null, function (id) { loadCounts().then(function () { fo = [['archive', 'Arxiv']].concat(S.ufolders.map(function (u) { return ['f' + u.id, u.name]; })); args(); f.arg.value = isF ? 'f' + id : String(id); }); }); };
    f.value.focus();
    f.onsubmit = function (e) { e.preventDefault(); api('/rules', { method: 'POST', body: { field: f.field.value, op: f.op.value, value: f.value.value, action: f.action.value === 'move' && f.arg.value === 'archive' ? 'archive' : f.action.value, arg: f.arg.value } }).then(function () { o._close(); toast('Qayda yaradıldı'); after && after(); }).catch(function (er) { toast(er.message); }); };
  }
  function setTpl(P2) {
    TEMPLATES = null;
    loadTemplates().then(function (list) {
      P2.innerHTML = '<div class="card"><h3>Hazır cavablar (şablonlar)<button class="btn sm" id="tnew">' + ic('plus') + 'Yeni şablon</button></h3><p class="note" style="margin:-6px 0 12px">Tez-tez yazdığınız mətnləri saxlayın, yazı pəncərəsindəki ' + ic('tpl') + ' düyməsi ilə bir kliklə əlavə edin</p>' +
        (list.length ? '<table class="tbl stack"><tbody>' + list.map(function (t) { return '<tr><td><b>' + esc(t.name) + '</b><div class="note">' + esc(t.body.slice(0, 120)) + '</div></td><td><div class="acts"><button class="btn sec sm" data-te="' + t.id + '">Düzəlt</button><button class="ib sm" data-td="' + t.id + '" aria-label="Sil" title="Sil">' + ic('trash') + '</button></div></td></tr>'; }).join('') + '</tbody></table>' : '<p class="note">Hələ şablon yoxdur</p>') + '</div>';
      P2.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.id === 'tnew' || b.dataset.te) { var t = list.filter(function (x) { return x.id === +b.dataset.te; })[0] || {}; return tplDlg(t, function () { setTpl(P2); }); }
        if (b.dataset.td) return api('/templates', { method: 'POST', body: { remove: +b.dataset.td } }).then(function () { toast('Silindi'); setTpl(P2); });
      };
    });
  }
  function tplDlg(t, after) {
    var o = dlg('<h3>' + (t.id ? 'Şablonu düzəlt' : 'Yeni şablon') + xbtn() + '</h3><form id="tpf" style="display:flex;flex-direction:column;gap:12px"><label class="fld"><span>Ad</span><input class="in" name="n" required value="' + esc(t.name || '') + '" placeholder="Məsələn: Qiymət sorğusuna cavab"></label><label class="fld"><span>Mətn</span><textarea class="in" name="b" rows="8" required>' + esc(t.body || '') + '</textarea></label><div class="acts"><button type="button" class="btn sec" data-x>Ləğv et</button><button class="btn">Saxla</button></div></form>');
    var f = $('#tpf', o); f.n.focus();
    f.onsubmit = function (e) { e.preventDefault(); api('/templates', { method: 'POST', body: { id: t.id, name: f.n.value, body: f.b.value } }).then(function () { o._close(); TEMPLATES = null; toast('Saxlanıldı'); after && after(); }).catch(function (er) { toast(er.message); }); };
  }
  function setFl(P2) {
    function draw() {
      P2.innerHTML = '<div class="card"><h3>Qovluqlarım<button class="btn sm" id="fnew">' + ic('plus') + 'Yeni qovluq</button></h3>' + (S.ufolders.length ? '<table class="tbl"><tbody>' + S.ufolders.map(function (u) { return '<tr><td>' + ic('folder') + ' <b>' + esc(u.name) + '</b></td><td><div class="acts"><button class="btn sec sm" data-fe="' + u.id + '">Adını dəyiş</button><button class="ib sm" data-fd="' + u.id + '" aria-label="Sil" title="Sil">' + ic('trash') + '</button></div></td></tr>'; }).join('') + '</tbody></table>' : '<p class="note">Hələ qovluq yoxdur</p>') + '</div>' +
        '<div class="card"><h3>Etiketlər<button class="btn sm" id="lnew">' + ic('plus') + 'Yeni etiket</button></h3><p class="note" style="margin:-6px 0 12px">Bir məktuba bir neçə etiket qoymaq olar, qovluqdan fərqi budur</p>' + (S.labels.length ? '<table class="tbl"><tbody>' + S.labels.map(function (l) { return '<tr><td><span class="lb" style="--c:' + esc(l.color) + '">' + esc(l.name) + '</span></td><td><div class="acts"><button class="btn sec sm" data-le="' + l.id + '">Dəyiş</button><button class="ib sm" data-ld="' + l.id + '" aria-label="Sil" title="Sil">' + ic('trash') + '</button></div></td></tr>'; }).join('') + '</tbody></table>' : '<p class="note">Hələ etiket yoxdur</p>') + '</div>';
    }
    draw();
    P2.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var re = function () { loadCounts().then(draw); };
      if (b.id === 'fnew') return folderDlg(null, re);
      if (b.id === 'lnew') return labelDlg(null, re);
      if (b.dataset.fe) return folderDlg(S.ufolders.filter(function (u) { return u.id === +b.dataset.fe; })[0], re);
      if (b.dataset.le) return labelDlg(labelOf(b.dataset.le), re);
      if (b.dataset.fd) return confirmDlg('Qovluq silinsin?', 'İçindəki məktublar silinmir, Gələnlərə qaytarılır.', 'Sil', function () { api('/ufolders', { method: 'POST', body: { remove: +b.dataset.fd } }).then(function () { toast('Silindi'); setTimeout(re, 300); }); });
      if (b.dataset.ld) return confirmDlg('Etiket silinsin?', 'Məktublar silinmir, sadəcə etiket götürülür.', 'Sil', function () { api('/labels', { method: 'POST', body: { remove: +b.dataset.ld } }).then(function () { toast('Silindi'); setTimeout(re, 300); }); });
    };
  }
  function setSnd(P2) {
    Promise.all([api('/block'), api('/safe')]).then(function (r) {
      var chips = function (l, k) { return l.length ? l.map(function (a) { return '<span class="chip"><span>' + esc(a) + '</span><button type="button" data-' + k + '="' + esc(a) + '" aria-label="Siyahıdan çıxar">' + ic('x') + '</button></span>'; }).join(' ') : '<span class="note">Yoxdur</span>'; };
      P2.innerHTML = '<div class="card"><h3>Etibarlı göndərənlər</h3><p class="note" style="margin:-6px 0 12px">Bu ünvanlardan gələn məktublar heç vaxt spama düşmür. Bütün domen üçün @şirkət.az yazın</p><form class="addr" id="saf"><input class="in" name="a" placeholder="ad@şirkət.az və ya @şirkət.az"><button class="btn sec">Əlavə et</button></form><div class="chipl">' + chips(r[1].list, 'us') + '</div></div>' +
        '<div class="card"><h3>Bloklanmış göndərənlər</h3><p class="note" style="margin:-6px 0 12px">Bu ünvanlardan gələn məktublar birbaşa Spam qovluğuna düşür</p><form class="addr" id="blf"><input class="in" name="a" placeholder="ad@şirkət.az və ya @şirkət.az"><button class="btn sec">Blokla</button></form><div class="chipl">' + chips(r[0].list, 'ub') + '</div></div>';
      $('#saf').onsubmit = function (e) { e.preventDefault(); api('/safe', { method: 'POST', body: { addr: this.a.value } }).then(function () { setSnd(P2); }).catch(function (er) { toast(er.message); }); };
      $('#blf').onsubmit = function (e) { e.preventDefault(); api('/block', { method: 'POST', body: { addr: this.a.value } }).then(function () { setSnd(P2); }).catch(function (er) { toast(er.message); }); };
      P2.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.us) api('/safe', { method: 'POST', body: { addr: b.dataset.us, off: 1 } }).then(function () { setSnd(P2); }); if (b.dataset.ub) api('/block', { method: 'POST', body: { addr: b.dataset.ub, off: 1 } }).then(function () { setSnd(P2); }); };
    });
  }
  var KEYS = [['C', 'Yeni məktub'], ['/', 'Axtarış'], ['J / K', 'Növbəti / əvvəlki məktub'], ['Enter', 'Seçilmiş məktubu aç'], ['R', 'Cavab'], ['A', 'Hamıya cavab'], ['F', 'Yönləndir'], ['E', 'Arxivlə'], ['#', 'Sil'], ['S', 'Ulduzla'], ['U', 'Oxunmamış et'], ['V', 'Qovluğa köçür'], ['L', 'Etiket'], ['B', 'Ertələ'], ['X', 'Seç / seçimi götür'], ['P', 'Çap et'], ['G sonra I', 'Gələnlərə keç'], ['Esc', 'Məktubu bağla'], ['Ctrl + Enter', 'Göndər (yazı pəncərəsində)'], ['?', 'Bu siyahı']];
  function setKeys(P2) { P2.innerHTML = '<div class="card"><h3>Klaviatura qısayolları</h3><table class="tbl keys"><tbody>' + KEYS.map(function (k) { return '<tr><td><kbd>' + esc(k[0]) + '</kbd></td><td>' + k[1] + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
  function keysDlg() { dlg('<h3>Klaviatura qısayolları' + xbtn() + '</h3><table class="tbl keys"><tbody>' + KEYS.map(function (k) { return '<tr><td><kbd>' + esc(k[0]) + '</kbd></td><td>' + k[1] + '</td></tr>'; }).join('') + '</tbody></table>'); }

  // ---------------------------------------------------------------- idarəetmə (admin)
  function renderAdmin() {
    var pg = openPage('admin');
    pg.innerHTML = skel('İdarəetmə');
    Promise.all([api('/admin/users'), api('/admin/settings').catch(function () { return {}; }), api('/admin/stats').catch(function () { return { days: [] }; })]).then(function (res) {
      var j = res[0], st = res[1], days = res[2].days;
      var live = j.users.filter(function (u) { return !u.deleted_at; }), gone = j.users.filter(function (u) { return u.deleted_at; });
      var used = live.reduce(function (n, u) { return n + (u.used_bytes || 0); }, 0);
      var mx = Math.max(1, Math.max.apply(null, days.map(function (d) { return Math.max(d.s || 0, d.r || 0); }).concat([1])));
      pg.innerHTML = pgHead('İdarəetmə', 'Odeo Mail · ' + esc(j.domain) + ' poçt qutuları', '<div class="pgr"><button class="btn sec sm" id="uexp">İxrac (CSV)</button><button class="btn sm" id="nub">' + ic('plus') + 'Yeni qutu</button></div>') +
        '<div class="stats"><div class="stat"><span>Poçt qutuları</span><b>' + live.length + '</b></div><div class="stat"><span>İstifadə olunan yaddaş</span><b>' + fsize(used) + '</b></div>' +
        '<div class="stat"><span>Son 24 saatda göndərilən</span><b>' + j.sent24 + '</b></div><div class="stat"><span>Son ehtiyat nüsxə</span><b style="font-size:calc(18px*var(--fz));padding-top:6px">' + (j.backups[0] ? fmtFull(j.backups[0].at) : 'hələ yoxdur') + '</b></div></div>' +
        (days.length ? '<div class="card"><h3>Son 14 günün poçt axını</h3><div class="bars">' + days.map(function (d) { return '<div class="bd" title="' + esc(d.d.split('-').reverse().join('.')) + ': ' + (d.r || 0) + ' gələn, ' + (d.s || 0) + ' göndərilən"><div class="bp"><i class="r" style="height:' + Math.round((d.r || 0) / mx * 100) + '%"></i><i class="s" style="height:' + Math.round((d.s || 0) / mx * 100) + '%"></i></div><span>' + d.d.slice(8) + '</span></div>'; }).join('') + '</div><div class="lg"><span><i class="r"></i>Gələn</span><span><i class="s"></i>Göndərilən</span></div></div>' : '') +
        '<div class="card"><h3>Poçt qutuları</h3><table class="tbl stack"><thead><tr><th>Ünvan</th><th>Ad və vəzifə</th><th>Yaddaş</th><th>Son giriş</th><th>Vəziyyət</th><th></th></tr></thead><tbody>' +
        live.map(function (u) {
          var q = Math.min(100, Math.round((u.used_bytes || 0) / (u.quota_mb * 1048576) * 100));
          var stt = !u.active ? '<span class="pill off">Söndürülüb</span>' : u.pending && !u.last_login ? '<span class="pill">Şifrə gözlənilir</span>' : '<span class="pill ok">Aktiv</span>';
          return '<tr><td><div class="cn">' + avHtml(u.email, u.name) + '<div><b>' + esc(u.email) + '</b>' + (u.role === 'admin' ? ' <span class="pill">admin</span>' : '') + (u.aliases ? '<div class="note">həm də: ' + esc(u.aliases) + '</div>' : '') + '</div></div></td><td>' + esc(u.name || '—') + (u.title ? '<div class="note">' + esc(u.title) + '</div>' : '') + (u.phone ? '<div class="note">' + esc(u.phone) + '</div>' : '') + '</td>' +
            '<td class="num">' + fsize(u.used_bytes) + ' / ' + fsize(u.quota_mb * 1048576) + '<div class="ubar"><i style="width:' + q + '%"></i></div></td><td class="num">' + (u.last_login ? fmtFull(u.last_login) : '—') + '</td><td>' + stt + '</td>' +
            '<td><div class="acts"><button class="btn sec sm" data-e="' + u.id + '">Düzəlt</button><button class="btn sec sm" data-r="' + u.id + '">Şifrə linki</button><button class="ib sm" data-um="' + u.id + '" aria-label="Daha çox" title="Daha çox">' + ic('more') + '</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' +
        (gone.length ? '<div class="card"><h3>Silinmiş qutular</h3><p class="note" style="margin:-6px 0 10px">Silinən qutu 30 gün saxlanılır, sonra məktubları ilə birlikdə birdəfəlik silinir</p><table class="tbl stack"><tbody>' + gone.map(function (u) {
          var left = Math.max(0, 30 - Math.floor((Date.now() - u.deleted_at) / 864e5));
          return '<tr><td><b>' + esc(u.email) + '</b></td><td>' + left + ' gün qalıb</td><td><div class="acts"><button class="btn sec sm" data-u="' + u.id + '">Bərpa et</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : '') +
        '<div class="card"><h3>Şirkət imzası</h3><p class="note" style="margin:-6px 0 14px">Hər əməkdaşın göndərdiyi məktubun altına avtomatik imza kartı düşür: loqo, adı, vəzifəsi, telefonu və şirkət məlumatı. Əməkdaşın adı, vəzifəsi və telefonu yuxarıdakı cədvəldə «Düzəlt» ilə yazılır</p>' +
        '<div class="sigadm"><form id="dsf" style="display:flex;flex-direction:column;gap:12px">' +
        '<label class="tg row2" style="border:0;padding-top:0"><span><b>Avtomatik imza kartı</b><em>Bütün əməkdaşların məktublarına əlavə olunsun</em></span><input type="checkbox" name="on"' + (st.sig_on === '1' ? ' checked' : '') + '><i></i></label>' +
        '<div class="lgup">' + (+st.logo ? '<img alt="" src="/api/brand/logo?v=' + st.logo + '">' : '<span class="note">Loqo yoxdur</span>') + '<div class="acts" style="justify-content:flex-start"><button type="button" class="btn sec sm" id="lgb">' + (+st.logo ? 'Loqonu dəyiş' : 'Loqo yüklə') + '</button>' + (+st.logo ? '<button type="button" class="btn sec sm" id="lgx">Sil</button>' : '') + '</div><input type="file" id="lgf" accept="image/*" hidden></div>' +
        '<div class="g2"><label class="fld"><span>Şirkətin adı</span><input class="in" name="company" value="' + esc(st.company || '') + '" placeholder="Pilot Həyat"></label><label class="fld"><span>Ofis telefonu</span><input class="in" name="phone_main" type="tel" value="' + esc(st.phone_main || '') + '" placeholder="+994 12 000 00 00"></label></div>' +
        '<div class="g2"><label class="fld"><span>Ünvan</span><input class="in" name="address" value="' + esc(st.address || '') + '" placeholder="Bakı şəh., …"></label><label class="fld"><span>Sayt</span><input class="in" name="site" value="' + esc(st.site || '') + '" placeholder="hafizoglu.az"></label></div>' +
        '<label class="fld"><span>Məxfilik qeydi (ən altda kiçik şriftlə, istəyə görə)</span><textarea class="in" name="d" rows="2">' + esc(st.disclaimer || '') + '</textarea></label>' +
        '<div><button class="btn">Saxla</button></div></form><div><div class="note" style="margin-bottom:6px">Önizləmə (sizin adınızla)</div><div class="sigbox" id="sgpv"></div></div></div></div>' +
        '<div class="card"><h3>Əlavə ünvanlar (ləqəb)</h3><p class="note" style="margin:-6px 0 12px">Məsələn info@ və ya satis@ ünvanına gələn məktublar seçdiyiniz qutuya düşür</p>' +
        '<form id="alf" class="g2" style="align-items:end"><label class="fld"><span>Ünvan</span><div class="dom"><input class="in" name="local" placeholder="info" required autocapitalize="off"><em>@' + esc(j.domain) + '</em></div></label>' +
        '<label class="fld"><span>Hansı qutuya düşsün</span><select class="in" name="uid">' + live.map(function (u) { return '<option value="' + u.id + '">' + esc(u.email) + '</option>'; }).join('') + '</select></label><div><button class="btn sec">Əlavə et</button></div></form>' +
        '<div id="alist" style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px">' + live.filter(function (u) { return u.aliases; }).map(function (u) { return u.aliases.split(', ').map(function (a) { return '<span class="chip"><span>' + esc(a) + ' → ' + esc(u.email) + '</span><button type="button" data-al="' + esc(a) + '" aria-label="Sil">' + ic('x') + '</button></span>'; }).join(''); }).join('') + '</div></div>' +
        '<div class="card"><h3>Ehtiyat nüsxələr<button class="btn sec sm" id="bkn">İndi nüsxə çıxar</button></h3><p class="note" style="margin:-6px 0 10px">Hər gecə 03:00-da bütün qutuların tam nüsxəsi avtomatik saxlanılır, 90 gün qalır. Məktubların orijinalları ayrıca saxlanılır</p>' +
        (j.backups.length ? '<table class="tbl"><tbody>' + j.backups.map(function (b) { return '<tr><td>' + esc(b.day.split('-').reverse().join('.')) + '</td><td class="num">' + fsize(b.bytes) + '</td><td><div class="acts"><a class="btn sec sm" href="/api/admin/backups/' + esc(b.day) + '">' + ic('dl') + 'Yüklə</a></div></td></tr>'; }).join('') + '</tbody></table>' : '<p class="note">Hələ nüsxə yoxdur. İlki bu gecə çıxacaq və ya «İndi nüsxə çıxar» basın</p>') + '</div>' +
        '<div class="card"><h3>Əməliyyat jurnalı</h3><label class="srch" style="margin-bottom:10px">' + ic('search') + '<input id="aq" type="search" placeholder="Jurnalda axtar"></label><div id="aud" class="note">yüklənir…</div></div>';
      loadAudit('');
      var at; $('#aq').oninput = function () { clearTimeout(at); var v = this.value; at = setTimeout(function () { loadAudit(v); }, 350); };
      $('#alf').onsubmit = function (e) { e.preventDefault(); var f = e.target; api('/admin/aliases', { method: 'POST', body: { local: f.local.value, user_id: +f.uid.value } }).then(function () { toast('Əlavə olundu'); renderAdmin(); }).catch(function (er) { toast(er.message); }); };
      function sgPrev() { api('/signature-preview').then(function (x) { var b = $('#sgpv'); if (b) b.innerHTML = x.on ? x.html + (x.disclaimer ? '<div style="margin-top:12px;font:12px/1.5 Segoe UI,Arial;color:#6b7280">' + esc(x.disclaimer) + '</div>' : '') : '<p class="note">Kart söndürülüb</p>'; }); }
      sgPrev();
      $('#dsf').onsubmit = function (e) { e.preventDefault(); var f = this; api('/admin/settings', { method: 'POST', body: { sig_on: f.on.checked ? '1' : '0', company: f.company.value.trim(), phone_main: f.phone_main.value.trim(), address: f.address.value.trim(), site: f.site.value.trim(), disclaimer: f.d.value } }).then(function () { toast('Şirkət imzası saxlanıldı'); S.company = f.company.value.trim(); renderSide(); sgPrev(); }).catch(function (er) { toast(er.message); }); };
      $('#lgb').onclick = function () { $('#lgf').click(); };
      $('#lgf').onchange = function () {
        var file = this.files[0]; this.value = ''; if (!file) return;
        var url = URL.createObjectURL(file), im = new Image();
        im.onload = function () {
          // Kvadrat ağ fon üzərində ortalanır (imzada 96×96 göstərilir, iki qat keyfiyyətlə saxlanılır)
          var S0 = 192, cv = document.createElement('canvas'); cv.width = cv.height = S0; var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, S0, S0);
          var k = Math.min(S0 / im.width, S0 / im.height), w = im.width * k, h = im.height * k; cx.imageSmoothingQuality = 'high'; cx.drawImage(im, (S0 - w) / 2, (S0 - h) / 2, w, h);
          URL.revokeObjectURL(url);
          api('/admin/logo', { method: 'POST', body: { data: cv.toDataURL('image/jpeg', 0.9) } }).then(function (x) { S.logo = x.logo; toast('Loqo saxlanıldı'); renderAdmin(); }).catch(function (er) { toast(er.message); });
        };
        im.onerror = function () { toast('Şəkli açmaq olmadı'); }; im.src = url;
      };
      if ($('#lgx')) $('#lgx').onclick = function () { api('/admin/logo', { method: 'POST', body: { remove: 1 } }).then(function () { S.logo = 0; toast('Loqo silindi'); renderAdmin(); }); };
      pg.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var U = function (id) { return j.users.filter(function (u) { return u.id === +id; })[0]; };
        if (b.id === 'nub') return userDlg();
        if (b.id === 'uexp') return csvDownload('poct-qutulari.csv', [['Ünvan', 'Ad', 'Vəzifə', 'Rol', 'Yaddaş (MB)', 'Limit (MB)', 'Son giriş', 'Vəziyyət']].concat(live.map(function (u) { return [u.email, u.name, u.title, u.role, Math.round((u.used_bytes || 0) / 1048576), u.quota_mb, u.last_login ? fmtFull(u.last_login) : '', u.active ? 'Aktiv' : 'Söndürülüb']; })));
        if (b.id === 'bkn') return api('/admin/backup-now', { method: 'POST' }).then(function () { toast('Nüsxə hazırlanır, bir dəqiqəyə siyahıda görünəcək'); setTimeout(renderAdmin, 8000); });
        if (b.dataset.e) return userDlg(U(b.dataset.e));
        if (b.dataset.r) return api('/admin/users/' + b.dataset.r, { method: 'POST', body: { reset: 1 } }).then(function (r) { linkDlg('Şifrə linki hazırdır', r.link, U(b.dataset.r).email); });
        if (b.dataset.um) return userMenu(U(b.dataset.um), b);
        if (b.dataset.u) return api('/admin/users/' + b.dataset.u, { method: 'POST', body: { restore: 1 } }).then(function () { toast('Bərpa olundu'); renderAdmin(); });
        if (b.dataset.al) return api('/admin/aliases', { method: 'POST', body: { local: b.dataset.al, remove: 1 } }).then(function () { toast('Silindi'); renderAdmin(); });
      };
    }).catch(function (e) { pg.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function userMenu(u, b) {
    var self = u.id === S.me.id, o = [['temp', 'key', 'Müvəqqəti şifrə ver'], ['logout', 'out', 'Bütün cihazlardan çıxart']];
    o.push(['totp', 'shield', 'İki mərhələli girişi söndür']);
    if (!self) { o.push([u.active ? 'off' : 'on', u.active ? 'x' : 'check', u.active ? 'Söndür (giriş bağlanır)' : 'Aç']); o.push(['del', 'trash', 'Sil']); }
    pop(b, '<div class="ph">' + esc(u.email) + '</div>' + o.map(function (x) { return '<button data-v="' + x[0] + '">' + ic(x[1]) + '<span>' + x[2] + '</span></button>'; }).join(''), function (v) {
      if (v === 'temp') { var p = prompt('Müvəqqəti şifrə (ən azı 6 simvol). İşçi ilk girişdə öz şifrəsini qoyacaq', ''); if (p) api('/admin/users/' + u.id + '/temp', { method: 'POST', body: { pass: p } }).then(function () { toast('Müvəqqəti şifrə verildi, ' + u.email + ' bütün cihazlardan çıxarıldı'); }).catch(function (er) { toast(er.message); }); return; }
      if (v === 'logout') return api('/admin/users/' + u.id + '/logout', { method: 'POST' }).then(function () { toast(u.email + ' bütün cihazlardan çıxarıldı'); });
      if (v === 'totp') return api('/admin/users/' + u.id + '/totp_off', { method: 'POST' }).then(function () { toast('İki mərhələli giriş söndürüldü'); });
      if (v === 'off' || v === 'on') return api('/admin/users/' + u.id, { method: 'POST', body: { active: v === 'on' ? 1 : 0 } }).then(function () { toast(v === 'off' ? 'Söndürüldü, giriş bağlandı. Gələn məktublar qəbul olunmayacaq' : 'Açıldı'); renderAdmin(); }).catch(function (er) { toast(er.message); });
      if (v === 'del') return confirmDlg(u.email + ' silinsin?', 'Qutu bağlanacaq və 30 gün ərzində bərpa etmək mümkün olacaq. 30 gündən sonra bütün məktubları ilə birlikdə birdəfəlik silinəcək.', 'Sil', function () { api('/admin/users/' + u.id, { method: 'DELETE' }).then(function () { toast('Silindi, 30 gün ərzində bərpa oluna bilər'); renderAdmin(); }).catch(function (er) { toast(er.message); }); });
    });
  }
  function loadAudit(q) {
    var NAMES = { login: 'Daxil oldu', login_fail: 'Səhv şifrə', send: 'Göndərdi', send_planned: 'Planlı göndərmə qurdu', send_fail: 'Göndərmə alınmadı', password_change: 'Şifrəni dəyişdi', password_set: 'Şifrə təyin etdi', mailbox_create: 'Qutu yaratdı', mailbox_edit: 'Qutunu dəyişdi', mailbox_delete: 'Qutunu sildi', mailbox_restore: 'Qutunu bərpa etdi', mailbox_purged: 'Qutu birdəfəlik silindi', reset_link: 'Şifrə linki yaratdı', temp_password: 'Müvəqqəti şifrə verdi', force_logout: 'Cihazlardan çıxartdı', admin_totp_off: '2FA söndürdü', totp_on: '2FA açdı', totp_off: '2FA söndürdü', alias_add: 'Ləqəb əlavə etdi', alias_remove: 'Ləqəb sildi', move_trash: 'Zibilə atdı', move_purge: 'Həmişəlik sildi', move_spam: 'Spama göndərdi', move_inbox: 'Gələnlərə qaytardı', move_restore: 'Bərpa etdi', move_archive: 'Arxivlədi', empty_trash: 'Zibili boşaltdı', empty_spam: 'Spamı boşaltdı', profile: 'Profili dəyişdi', backup_now: 'Nüsxə çıxardı', backup_download: 'Nüsxəni yüklədi', rule_add: 'Qayda yaratdı', autoreply_on: 'Avtocavabı açdı', autoreply_off: 'Avtocavabı söndürdü', sessions_revoke: 'Cihazları çıxartdı', settings: 'Ayarları dəyişdi' };
    api('/admin/audit?q=' + encodeURIComponent(q || '')).then(function (j) {
      var e = $('#aud'); if (!e) return;
      e.innerHTML = j.list.length ? '<table class="tbl log stack"><tbody>' + j.list.map(function (r) { return '<tr><td>' + fmtFull(r.at) + '</td><td>' + esc(r.email || '—') + '</td><td>' + esc(NAMES[r.action] || r.action) + '</td><td>' + esc(r.detail || '') + '</td></tr>'; }).join('') + '</tbody></table>' : 'Qeyd yoxdur';
    });
  }
  function userDlg(u) {
    var edit = !!u;
    var o = dlg('<form id="uf" style="display:flex;flex-direction:column;gap:14px"><h3>' + (edit ? esc(u.email) : 'Yeni poçt qutusu') + xbtn() + '</h3>' +
      (edit ? '' : '<label class="fld"><span>Ünvan</span><div class="dom"><input class="in" name="local" required placeholder="ad.soyad" autocapitalize="off" spellcheck="false"><em>@' + esc(S.domain) + '</em></div></label>') +
      '<div class="g2"><label class="fld"><span>Ad Soyad</span><input class="in" name="name" value="' + esc(edit ? u.name || '' : '') + '"></label><label class="fld"><span>Vəzifə</span><input class="in" name="title" value="' + esc(edit ? u.title || '' : '') + '"></label></div>' +
      '<label class="fld"><span>Telefon (imzada görünür)</span><input class="in" name="phone" type="tel" placeholder="+994 50 000 00 00" value="' + esc(edit ? u.phone || '' : '') + '"></label>' +
      '<div class="g2"><label class="fld"><span>Yaddaş limiti</span><select class="in" name="quota">' + [1024, 2048, 5120, 10240, 20480].map(function (q) { return '<option value="' + q + '"' + ((edit ? u.quota_mb : 5120) === q ? ' selected' : '') + '>' + (q / 1024) + ' GB</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>Rol</span><select class="in" name="role"><option value="user">İşçi</option><option value="admin"' + (edit && u.role === 'admin' ? ' selected' : '') + '>Admin (qutuları idarə edir)</option></select></label></div>' +
      (edit ? '' : '<label class="fld"><span>Şifrə</span><select class="in" name="pm"><option value="link">İşçi özü qoysun (link verilir)</option><option value="now">Müvəqqəti şifrə verirəm (ilk girişdə dəyişəcək)</option></select></label><input class="in hide" name="pass" type="text" placeholder="Müvəqqəti şifrə (ən azı 6 simvol)" autocomplete="off">') +
      '<div class="msg" id="um"></div><div class="acts"><button type="button" class="btn sec" data-x>Ləğv et</button><button class="btn">' + (edit ? 'Saxla' : 'Yarat') + '</button></div></form>');
    var f = $('#uf', o);
    if (!edit) { f.local.focus(); f.pm.onchange = function () { f.pass.classList.toggle('hide', this.value !== 'now'); if (this.value === 'now') f.pass.focus(); }; }
    f.onsubmit = function (e) {
      e.preventDefault(); $('#um').textContent = '';
      var body = { name: f.name.value.trim(), title: f.title.value.trim(), phone: f.phone.value.trim(), quota_mb: +f.quota.value, role: f.role.value };
      if (!edit) { body.local = f.local.value.trim(); if (f.pm.value === 'now') { if (f.pass.value.length < 6) { $('#um').textContent = 'Müvəqqəti şifrə ən azı 6 simvol olmalıdır'; return; } body.pass = f.pass.value; } }
      api(edit ? '/admin/users/' + u.id : '/admin/users', { method: 'POST', body: body }).then(function (r) {
        o._close(); renderAdmin();
        if (!edit) welcomeDlg(r.email, r.link, body.pass); else toast('Saxlanıldı');
      }).catch(function (er) { $('#um').textContent = er.message; });
    };
  }
  // Yeni işçiyə göndəriləcək hazır mətn (WhatsApp və ya kopyala)
  function welcomeDlg(email, link, pass) {
    var base = /workers\.dev|localhost/.test(location.host) ? 'https://mail.' + S.domain : location.origin;
    var txt = 'Salam! Sizin üçün korporativ poçt yaradıldı.\n\nPoçt: ' + email + '\nGiriş: ' + base + '\n' + (link ? 'Şifrənizi bu linkdən özünüz qoyun (7 gün etibarlıdır): ' + link : 'Müvəqqəti şifrə: ' + pass + '\nİlk girişdə öz şifrənizi qoyacaqsınız.') + '\n\nİstifadə qaydası: ' + base + '/telimat';
    var o = dlg('<h3>Qutu yaradıldı' + xbtn() + '</h3><p style="margin:0"><b>' + esc(email) + '</b> hazırdır. Bu mətni işçiyə göndərin:</p><textarea class="in" rows="8" id="wtx">' + esc(txt) + '</textarea>' +
      '<div class="acts"><button class="btn sec" id="wcp">' + ic('copy') + 'Kopyala</button><a class="btn" id="wwa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '">WhatsApp ilə göndər</a></div>');
    $('#wcp', o).onclick = function () { var b = this; copyText($('#wtx', o).value).then(function () { b.lastChild.textContent = 'Kopyalandı'; }); };
    $('#wtx', o).oninput = function () { $('#wwa', o).href = 'https://wa.me/?text=' + encodeURIComponent(this.value); };
  }
  function linkDlg(title, link, email) {
    var o = dlg('<h3>' + esc(title) + xbtn() + '</h3><p style="margin:0"><b>' + esc(email) + '</b> üçün şifrə təyini linki. Linki işçiyə WhatsApp və ya şəxsən göndərin: o, linki açıb öz şifrəsini qoyacaq. Link 7 gün etibarlıdır və bir dəfə işləyir.</p>' +
      '<div class="linkbox"><code id="lk">' + esc(link) + '</code><button class="btn sm" id="lcp">Kopyala</button></div><div class="acts"><a class="btn sec" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Odeo Mail şifrə linkiniz (7 gün etibarlıdır): ' + link) + '">WhatsApp ilə göndər</a><button class="btn sec" data-x>Bağla</button></div>');
    $('#lcp', o).onclick = function () { var b = this; copyText(link).then(function () { b.textContent = 'Kopyalandı'; }); };
  }

  // ---------------------------------------------------------------- başlanğıc
  function boot() {
    var tok = new URLSearchParams(location.search).get('sifre');
    if (tok) return api('/config').then(function (c) { S.domain = c.domain; S.brand = c.brand; S.company = c.company; S.logo = c.logo; renderReset(tok); });
    var cfg = S.cfgDone ? Promise.resolve() : api('/config').then(function (c) { S.domain = c.domain; S.brand = c.brand; S.company = c.company; S.logo = c.logo; S.cfgDone = 1; }).catch(function () {});
    cfg.then(function () { return api('/me'); }).then(function (j) {
      S.me = j.me; S.domain = j.domain; S.brand = j.brand;
      if (j.me.prefs) { Object.assign(PR, DEF, j.me.prefs); applyPrefs(); try { localStorage.setItem('om_prefs', JSON.stringify(PR)); } catch (e) {} }
      if (j.me.must_change) return renderForce();
      S.lp = null;
      try { var lf = localStorage.getItem('om_folder'); if (lf && (SYSF.some(function (x) { return x[0] === lf; }) || /^[fl]\d+$/.test(lf))) S.folder = lf; } catch (e) {}
      loadAvatars().then(function () { if ($('#side')) { renderSide(); if (S.page === 'mail') renderList(true); } });
      shell();
      loadCounts().then(function () { if (/^[fl]\d+$/.test(S.folder) && fname(S.folder) === S.folder) S.folder = 'inbox'; loadList(); });
      setTimeout(function () { if (!S.abookC) api('/abook').then(function (j) { S.abookC = j; }).catch(function () {}); }, 2500);
      var hp = new URLSearchParams(location.search).get('to'); if (hp) { history.replaceState(null, '', '/'); compose({ mode: 'new', to: hp.replace(/^mailto:/i, '') }); }
    }).catch(function (e) { if (e.message !== 'auth') renderLogin(e.message); });
  }
  // Arxa planda yenilənmə: hər 40 saniyədə
  setInterval(function () {
    if (!S.me || S.me.must_change || document.visibilityState === 'hidden' && !PR.notify) return;
    loadCounts();
    if (S.page !== 'mail' || document.visibilityState !== 'visible') return;
    var top = !$('.rows') || $('.rows').scrollTop < 40;
    if (top && !Object.keys(S.checked).length && !S.q && !S.adv && !S.off) loadList(false, true);
  }, 40000);
  addEventListener('online', function () { var o = $('#offl'); if (o) o.classList.add('hide'); if (S.me) { loadCounts(); if (S.page === 'mail') loadList(false, true); } });
  addEventListener('offline', function () { var o = $('#offl'); if (o) o.classList.remove('hide'); });
  var gPending = 0;
  document.addEventListener('keydown', function (e) {
    if (!S.me || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable || $('.ov') || $('.fv') || $('.pop')) return;
    var k = e.key, m = S.sel;
    if (gPending && Date.now() - gPending < 1200) { gPending = 0; var map = { i: 'inbox', s: 'starred', t: 'sent', d: 'drafts', a: 'archive' }; if (map[k]) { var b = $('[data-f="' + map[k] + '"]'); if (b) b.click(); } return; }
    if (k === 'g') { gPending = Date.now(); return; }
    if (k === '?') { e.preventDefault(); return keysDlg(); }
    if (k === 'c') { e.preventDefault(); return compose({ mode: 'new' }); }
    if (k === '/') { var q = $('#q'); if (q) { e.preventDefault(); q.focus(); } return; }
    if (S.page !== 'mail') return;
    if (k === 'j' || k === 'k') {
      e.preventDefault();
      var n = m ? neighbour(k === 'j' ? 1 : -1) : S.list[0];
      if (n) { if (innerWidth > 860 && PR.pane === 'right') openMsg(n.id); else { S.cur = n.id; var r = $('.row[data-id="' + n.id + '"]'); if (r) { r.focus(); r.scrollIntoView({ block: 'nearest' }); } S.sel = null; } }
      return;
    }
    if (k === 'x') { var fr = document.activeElement.closest && document.activeElement.closest('.row'); var id = fr ? fr.dataset.id : m && m.id; if (id) { if (S.checked[id]) delete S.checked[id]; else S.checked[id] = 1; renderList(true); } return; }
    if (k === 'Escape' && m) { S.sel = null; $('#app').classList.remove('reading'); renderRead(); renderList(true); return; }
    if (!m) return;
    var click = function (id) { var b = $('#' + id); if (b && !b.disabled) { e.preventDefault(); b.click(); } };
    if (k === 'r') click('rep'); else if (k === 'a') click('rall'); else if (k === 'f') click('fwb'); else if (k === 'e') click('arcb'); else if (k === '#' || k === 'Delete') click('del');
    else if (k === 's') click('stb'); else if (k === 'v') click('mvb'); else if (k === 'l') click('lbb'); else if (k === 'b') click('snb'); else if (k === 'p') { e.preventDefault(); printMsg(m); }
    else if (k === 'u') { e.preventDefault(); api('/messages/' + m.id, { method: 'POST', body: { seen: 0 } }).then(function () { var x = S.list.filter(function (r) { return r.id === m.id; })[0]; if (x) x.seen = 0; S.sel = null; renderRead(); renderList(true); loadCounts(); toast('Oxunmamış edildi'); }); }
  });
  (function () {
    var mo = new MutationObserver(function () {
      var app = $('#app'); if (!app) return;
      var on = app.classList.contains('reading') || app.classList.contains('drawer') || !!$('.cmp');
      if (on && !(history.state && history.state.om)) history.pushState({ om: 1 }, '');
      else if (!on && history.state && history.state.om) { mo.skip = 1; history.back(); }
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('popstate', function () {
      if (mo.skip) { mo.skip = 0; return; }
      var app = $('#app'); if (!app) return;
      if ($('.ov')) { var x = $('.ov'); x.remove(); return; }
      if (app.classList.contains('drawer')) return app.classList.remove('drawer');
      if ($('.cmp')) { var c = $('.cmp [data-close], .cmp #cx, .cmp .cx'); if (c) return c.click(); }
      if (app.classList.contains('reading')) { var b = $('#backb'); if (b) b.click(); }
    });
  })();
  document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.isContentEditable) { if (scrollY || document.documentElement.scrollTop) scrollTo(0, 0); } }, 120); });
  // Telefonda ekranın böyüdülməsi bağlıdır (app kimi sabit qalsın): iOS viewport qadağasına məhəl qoymur, ona görə jestlər burada tutulur
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false }); });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  if (/[?&]a=new/.test(location.search)) { history.replaceState(null, '', '/'); var wn = setInterval(function () { if ($('#app')) { clearInterval(wn); compose({ mode: 'new' }); } }, 200); setTimeout(function () { clearInterval(wn); }, 10000); }
  if (/[?&]f=inbox/.test(location.search)) history.replaceState(null, '', '/');
  var mq = /[?&]m=(\d+)/.exec(location.search);
  if (mq) { history.replaceState(null, '', '/'); var wm = setInterval(function () { if ($('#list') && S.counts) { clearInterval(wm); openFromPush(+mq[1]); } }, 200); setTimeout(function () { clearInterval(wm); }, 10000); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
  boot();
})();
