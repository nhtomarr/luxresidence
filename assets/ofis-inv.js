/* Baş Ofis — İNVENTARIM (23.12.2026)
   Hər işçinin adına yazılan əşyalar. İşçi siyahını təsdiqləyir və ya konkret əşyadan imtina edir («Məndə deyil»),
   əşya ilə bağlı sorğu göndərir (nasazdır, dəyişdirilsin, itib, təhvil vermək istəyirəm, yeni lazımdır).
   İdarə edənlər: idarəçilər (MGR) və «ofis_inventar» icazəsi olanlar (Ümumi şöbə) — əşya əlavə edir, siyahı yükləyir, sorğulara cavab verir.
   Cədvəllər: office_inventory, office_inv_requests, office_inv_log. Təsdiq/imtina yalnız office_inv_answer RPC ilə. */
(function(){
var INV=[],INVQ=[],LOADED=false,LOADING=null,TAB='mine',F={q:'',st:''},IMP=[];
var ST={pending:['təsdiq gözləyir','p-warn'],confirmed:['təsdiqlənib','p-ok'],rejected:['imtina edilib','p-bad'],returned:['geri alınıb','']};
var KIND={nasaz:'Nasazdır, təmir lazımdır',deyis:'Dəyişdirilsin',itki:'İtib',qaytar:'Təhvil vermək istəyirəm',yeni:'Yeni əşya lazımdır',diger:'Digər'};
var QST={open:['baxılır','p-warn'],done:['həll edildi','p-ok'],rejected:['rədd edildi','p-bad']};
var COND=['yeni','işlək','köhnəlmiş','nasaz'],CATS=['Kompüter','Monitor','Noutbuk','Printer','Telefon','Mebel','Açar','Dəftərxana','Digər'];
function isMgr(){return !!(MGR||((ME&&ME.perms)||[]).indexOf('ofis_inventar')>=0);}
function pill(m,s){var x=m[s]||[s,''];return '<span class="pill '+x[1]+'">'+x[0]+'</span>';}
function num(v){v=Number(v);return isFinite(v)?String(Math.round(v*100)/100).replace('.',','):'';}
function mine(){return EMP?INV.filter(function(i){return i.employee_id===EMP.id&&i.status!=='returned';}):[];}
function item(id){return INV.find(function(i){return i.id===id;});}
function meta(i){var a=[];if(i.inv_no)a.push('İnv. № '+esc(i.inv_no));a.push(num(i.qty)+' '+esc(i.unit||'ədəd'));if(i.condition)a.push(esc(i.condition));if(i.given_at)a.push(dmy(i.given_at)+' verilib');if(i.serial)a.push('S/N '+esc(i.serial));return a.join(' · ');}

function css(){if($('invCss'))return;var s=document.createElement('style');s.id='invCss';s.textContent=
 '.inv-r{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--line)}.inv-r:last-child{border-bottom:0}'+
 '.inv-m{min-width:0;flex:1}.inv-m b{display:block;font-weight:600}.inv-m span{display:block;font-size:13px;color:var(--mut)}.inv-m .why{color:var(--bad)}'+
 '.inv-a{display:flex;gap:6px;align-items:center;flex:none;flex-wrap:wrap;justify-content:flex-end}'+
 '.inv-g{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0 4px;font-weight:600;cursor:pointer}.inv-g small{font-weight:400;color:var(--mut)}'+
 '.inv-call{border:1px solid var(--warn);background:color-mix(in srgb,var(--warn) 9%,transparent)}.inv-call h3{margin:0 0 4px}.inv-call p{margin:0 0 12px;color:var(--mut)}'+
 '.inv-home{display:flex;justify-content:space-between;align-items:center;gap:12px}.inv-home b{display:block}.inv-home span{font-size:13px;color:var(--mut)}'+
 '.inv-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.inv-bar input,.inv-bar select{border:1px solid var(--line);border-radius:10px;padding:9px 12px;background:#fff;min-width:0}.inv-bar input{flex:1;min-width:160px}'+
 '.inv-imp{width:100%;border-collapse:collapse;font-size:13px}.inv-imp th,.inv-imp td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:middle}.inv-imp select{max-width:190px;border:1px solid var(--line);border-radius:8px;padding:5px}.inv-imp tr.no td{background:color-mix(in srgb,var(--bad) 8%,transparent)}'+
 '@media (max-width:640px){.inv-r{flex-direction:column;align-items:stretch}.inv-a{justify-content:flex-start}}';
 document.head.appendChild(s);}

function load(force){if(LOADING)return LOADING;if(LOADED&&!force)return Promise.resolve();
 LOADING=Promise.all([run(sb.from('office_inventory').select('*').is('deleted_at',null).order('name')),run(sb.from('office_inv_requests').select('*').order('created_at',{ascending:false}).limit(500))])
  .then(function(r){INV=r[0]||[];INVQ=r[1]||[];LOADED=true;LOADING=null;},function(e){LOADING=null;throw e;});return LOADING;}

/* ---- menyu və ana səhifə kartı ---- */
function tab(){var t=$('tabs');if(!t||OWNER||!(EMP||isMgr()))return;var b=t.querySelector('button[data-v="inv"]');
 if(!b){b=document.createElement('button');b.dataset.v='inv';var after=t.querySelector('button[data-v="today"]');if(after&&after.nextSibling)t.insertBefore(b,after.nextSibling);else t.appendChild(b);try{if(typeof dkBuild==='function')dkBuild();}catch(e){}}
 var n=LOADED?mine().filter(function(i){return i.status==='pending';}).length+(isMgr()?INVQ.filter(function(q){return q.status==='open';}).length+INV.filter(function(i){return i.status==='rejected';}).length:0):0;
 b.innerHTML=(isMgr()&&!EMP?'İnventar':'İnventarım')+(n?'<span class="tabbadge">'+n+'</span>':'');}
function home(){css();var pc=$('pushCard');if(!pc)return;var h=$('tInv');if(!h){h=document.createElement('div');h.id='tInv';pc.parentNode.insertBefore(h,pc);}
 if(!LOADED||OWNER){h.innerHTML='';return;}var my=mine(),p=my.filter(function(i){return i.status==='pending';}).length,out='';
 if(p)out='<div class="card inv-call"><h3>İnventarınızı təsdiqləyin</h3><p>Adınıza '+p+' əşya yazılıb. Siyahıya baxın: hamısı sizdədirsə təsdiqləyin, hansısa sizdə deyilsə onu qeyd edin.</p><button class="btn" onclick="show(\'inv\')">İnventarıma bax</button></div>';
 else if(my.length)out='<div class="card inv-home"><div><b>İnventarım</b><span>Adınıza '+my.length+' əşya yazılıb. Əşya ilə bağlı problem varsa, buradan sorğu göndərin.</span></div><button class="btn ghost sm" onclick="show(\'inv\')">Aç</button></div>';
 if(isMgr()){var q=INVQ.filter(function(x){return x.status==='open';}).length,rj=INV.filter(function(i){return i.status==='rejected';}).length;
  if(q||rj)out+='<div class="card inv-home"><div><b>İnventar: baxılmalı</b><span>'+[q?q+' açıq sorğu':'',rj?rj+' imtina':''].filter(Boolean).join(' · ')+'</span></div><button class="btn ghost sm" onclick="invGo(\''+(q?'req':'all')+'\')">Bax</button></div>';}
 h.innerHTML=out;}
window.invGo=function(t){TAB=t;show('inv');};

/* ---- əsas görünüş ---- */
function view(){var v=$('v-inv');if(!v){v=document.createElement('section');v.className='view';v.id='v-inv';var m=document.querySelector('main')||$('app');m.appendChild(v);}return v;}
function render(){css();var v=view();if(!LOADED){v.innerHTML='<div class="card"><div class="empty">Yüklənir…</div></div>';load().then(function(){render();tab();},err);return;}
 var mg=isMgr();if(!mg||(!EMP&&TAB==='mine'))TAB=mg?'all':'mine';if(!mg)TAB='mine';
 var openQ=INVQ.filter(function(q){return q.status==='open';}).length;
 var h='<div class="row" style="justify-content:space-between;margin-bottom:12px"><h2 style="margin:0">'+(TAB==='mine'?'İnventarım':'İnventar')+'</h2><div class="row">'+
  (TAB==='mine'&&EMP&&mine().length?'<button class="btn ghost" onclick="invAkt('+EMP.id+',this)">Akt PDF</button>':'')+(TAB==='mine'&&EMP?'<button class="btn" onclick="invAsk()">Sorğu göndər</button>':'')+
  (mg&&TAB==='all'?'<button class="btn ghost" onclick="invImport()">Siyahı yüklə</button><button class="btn" onclick="invEdit()">+ Əşya</button>':'')+'</div></div>';
 if(mg)h+='<div class="mtabs" style="display:flex">'+(EMP?'<button data-t="mine"'+(TAB==='mine'?' class="on"':'')+'>Mənim</button>':'')+'<button data-t="all"'+(TAB==='all'?' class="on"':'')+'>Bütün inventar</button><button data-t="req"'+(TAB==='req'?' class="on"':'')+'>Sorğular'+(openQ?' · '+openQ:'')+'</button></div>';
 h+=TAB==='mine'?vMine():TAB==='req'?vReq():vAll();v.innerHTML=h;
 [].forEach.call(v.querySelectorAll('.mtabs button'),function(b){b.onclick=function(){TAB=b.dataset.t;render();};});
 var q=$('invQ');if(q){q.oninput=function(){F.q=this.value;var p=this.selectionStart;render();var n=$('invQ');n.focus();n.setSelectionRange(p,p);};$('invS').onchange=function(){F.st=this.value;render();};}
 tab();}
function rowMine(i){var a='';
 if(i.status==='pending')a='<button class="btn sm" onclick="invOk(['+i.id+'])">Təsdiqlə</button><button class="btn red sm" onclick="invNo('+i.id+')">Məndə deyil</button>';
 else if(i.status==='confirmed')a='<button class="btn ghost sm" onclick="invAsk('+i.id+')">Sorğu</button>';
 return '<div class="inv-r"><div class="inv-m"><b>'+esc(i.name)+'</b><span>'+meta(i)+'</span>'+(i.note?'<span>'+esc(i.note)+'</span>':'')+(i.status==='rejected'?'<span class="why">İmtina səbəbi: '+esc(i.reject_reason||'')+'</span>':'')+'</div><div class="inv-a">'+pill(ST,i.status)+a+'</div></div>';}
function vMine(){var my=mine(),p=my.filter(function(i){return i.status==='pending';}),h='';
 if(p.length)h+='<div class="card inv-call"><h3>'+p.length+' əşya təsdiq gözləyir</h3><p>Hər əşyaya baxın. Sizdədirsə «Təsdiqlə», sizdə deyilsə və ya məlumat səhvdirsə «Məndə deyil» basıb səbəbini yazın.</p><button class="btn" onclick="invOk(['+p.map(function(i){return i.id;}).join(',')+'],true)">Hamısını təsdiqlə</button></div>';
 h+='<div class="card">'+(my.length?my.sort(function(a,b){return (a.status==='pending'?0:1)-(b.status==='pending'?0:1)||a.name.localeCompare(b.name,'az');}).map(rowMine).join(''):'<div class="empty">Adınıza yazılmış əşya yoxdur</div>')+'</div>';
 var qs=INVQ.filter(function(q){return EMP&&q.employee_id===EMP.id;});
 h+='<div class="card"><h3>Sorğularım</h3>'+(qs.length?qs.map(function(q){return rowReq(q,false);}).join(''):'<div class="empty">Sorğu göndərməmisiniz</div>')+'</div>';return h;}
function rowReq(q,mg){var i=item(q.item_id);
 return '<div class="inv-r"><div class="inv-m"><b>'+(mg?esc(empName(q.employee_id))+' · ':'')+esc(KIND[q.kind]||q.kind)+'</b><span>'+(i?esc(i.name)+(i.inv_no?' (İnv. № '+esc(i.inv_no)+')':'')+' · ':'')+dmy(String(q.created_at).slice(0,10))+'</span>'+(q.body?'<span>'+esc(q.body)+'</span>':'')+(q.reply?'<span>Cavab: '+esc(q.reply)+'</span>':'')+'</div><div class="inv-a">'+pill(QST,q.status)+(mg&&q.status==='open'?'<button class="btn sm" onclick="invReply('+q.id+')">Cavabla</button>':'')+'</div></div>';}
function vReq(){var o=INVQ.filter(function(q){return q.status==='open';}),d=INVQ.filter(function(q){return q.status!=='open';});
 return '<div class="card"><h3>Açıq sorğular</h3>'+(o.length?o.map(function(q){return rowReq(q,true);}).join(''):'<div class="empty">Açıq sorğu yoxdur</div>')+'</div>'+(d.length?'<div class="card"><h3>Bağlanmış</h3>'+d.slice(0,60).map(function(q){return rowReq(q,true);}).join('')+'</div>':'');}
function vAll(){var all=INV.filter(function(i){return i.status!=='returned';}),c=function(s){return all.filter(function(i){return i.status===s;}).length;};
 var q=F.q.toLowerCase(),list=all.filter(function(i){return (!F.st||i.status===F.st)&&(!q||(i.name+' '+(i.inv_no||'')+' '+(i.serial||'')+' '+empName(i.employee_id)).toLowerCase().indexOf(q)>=0);});
 var by={};list.forEach(function(i){var k=i.employee_id||0;(by[k]=by[k]||[]).push(i);});
 var keys=Object.keys(by).sort(function(a,b){return (+a?empName(+a):'яя').localeCompare(+b?empName(+b):'яя','az');});
 var h='<div class="grid g4" style="margin-bottom:14px">'+kpi(all.length,'əşya')+kpi(c('confirmed'),'təsdiqlənib','ok')+kpi(c('pending'),'təsdiq gözləyir','warn')+kpi(c('rejected'),'imtina')+'</div>'+
  '<div class="inv-bar"><input id="invQ" placeholder="Axtar: əşya, inventar №, işçi" value="'+esc(F.q)+'"><select id="invS"><option value="">Bütün statuslar</option>'+['pending','confirmed','rejected'].map(function(s){return '<option value="'+s+'"'+(F.st===s?' selected':'')+'>'+ST[s][0]+'</option>';}).join('')+'</select>'+(c('pending')?'<button class="btn ghost" onclick="invRemind()">Gözləyənlərə xatırlat</button>':'')+'</div>';
 h+='<div class="card">'+(keys.length?keys.map(function(k){var e=+k?EMPS.find(function(x){return x.id===+k;}):null,its=by[k],p=its.filter(function(i){return i.status==='pending';}).length,r=its.filter(function(i){return i.status==='rejected';}).length;
   return '<div class="inv-g"><span>'+(e?esc(e.full_name):'Anbarda (heç kimin adına deyil)')+'</span><small>'+its.length+' əşya'+(p?' · '+p+' gözləyir':'')+(r?' · '+r+' imtina':'')+'</small>'+(e?'<button class="btn ghost sm" style="margin-left:auto" onclick="invAkt('+e.id+',this)">Akt PDF</button>':'')+'</div>'+its.map(function(i){return '<div class="inv-r"><div class="inv-m"><b>'+esc(i.name)+'</b><span>'+meta(i)+'</span>'+(i.status==='rejected'?'<span class="why">İmtina: '+esc(i.reject_reason||'')+'</span>':'')+'</div><div class="inv-a">'+pill(ST,i.status)+'<button class="btn ghost sm" onclick="invEdit('+i.id+')">Düzəliş</button></div></div>';}).join('');}).join(''):'<div class="empty">'+(all.length?'Bu seçimdə əşya yoxdur':'Hələ inventar yüklənməyib. «Siyahı yüklə» ilə Ümumi şöbənin siyahısını əlavə edin.')+'</div>')+'</div>';return h;}

/* ---- işçi əməliyyatları ---- */
function refresh(){return load(true).then(function(){if($('v-inv')&&$('v-inv').classList.contains('on'))render();home();tab();});}
window.invOk=function(ids,all){if(all&&!confirm('Siyahıdakı '+ids.length+' əşyanın hamısı sizdədir?'))return;run(sb.rpc('office_inv_answer',{p_ids:ids,p_ok:true})).then(function(){toast(ids.length>1?'Təsdiqləndi':'Əşya təsdiqləndi');return refresh();}).catch(err);};
window.invNo=function(id){var i=item(id);if(!i)return;modal('<div class="mhead"><h3>Əşyadan imtina</h3><button class="x" onclick="closeModal()">×</button></div><p class="muted small">'+esc(i.name)+(i.inv_no?' · İnv. № '+esc(i.inv_no):'')+'</p><div class="field"><label>Səbəb</label><textarea id="invWhy" placeholder="Məsələn: bu əşya məndə deyil, başqa işçidədir"></textarea></div><div class="row"><button class="btn red" id="invNoB">İmtina et</button><button class="btn ghost" onclick="closeModal()">Bağla</button></div>');
 $('invNoB').onclick=function(){var w=$('invWhy').value.trim();if(!w)return toast('Səbəbi yazın');this.disabled=true;run(sb.rpc('office_inv_answer',{p_ids:[id],p_ok:false,p_reason:w})).then(function(){closeModal();toast('İmtina qeydə alındı');return refresh();}).catch(err);};};
window.invAsk=function(id){if(!EMP)return toast('Hesabınız işçi kartına bağlanmayıb');var my=mine().filter(function(i){return i.status==='confirmed'||i.status==='pending';});
 modal('<div class="mhead"><h3>İnventar sorğusu</h3><button class="x" onclick="closeModal()">×</button></div>'+
  '<div class="field"><label>Əşya</label><select id="iqI"><option value="">— siyahıda yoxdur / yeni əşya —</option>'+my.map(function(i){return '<option value="'+i.id+'"'+(i.id===id?' selected':'')+'>'+esc(i.name)+(i.inv_no?' · '+esc(i.inv_no):'')+'</option>';}).join('')+'</select></div>'+
  '<div class="field"><label>Nə lazımdır</label><select id="iqK">'+Object.keys(KIND).map(function(k){return '<option value="'+k+'">'+KIND[k]+'</option>';}).join('')+'</select></div>'+
  '<div class="field"><label>Ətraflı</label><textarea id="iqB" placeholder="Qısa izah yazın"></textarea></div><div class="row"><button class="btn" id="iqS">Göndər</button><button class="btn ghost" onclick="closeModal()">Bağla</button></div>');
 if(!id)$('iqK').value='yeni';$('iqI').onchange=function(){if(!this.value)$('iqK').value='yeni';else if($('iqK').value==='yeni')$('iqK').value='nasaz';};
 $('iqS').onclick=function(){var b=$('iqB').value.trim(),k=$('iqK').value,it=+$('iqI').value||null;if(!b)return toast('Qısa izah yazın');this.disabled=true;
  run(sb.from('office_inv_requests').insert({employee_id:EMP.id,item_id:it,kind:k,body:b})).then(function(){closeModal();toast('Sorğu göndərildi');return refresh();}).catch(err);};};

/* ---- idarəçi əməliyyatları ---- */
window.invReply=function(id){var q=INVQ.find(function(x){return x.id===id;});if(!q)return;var i=item(q.item_id);
 modal('<div class="mhead"><h3>Sorğuya cavab</h3><button class="x" onclick="closeModal()">×</button></div><p><b>'+esc(empName(q.employee_id))+'</b> · '+esc(KIND[q.kind]||'')+(i?' · '+esc(i.name):'')+'</p>'+(q.body?'<p class="muted">'+esc(q.body)+'</p>':'')+'<div class="field"><label>Cavab (işçi görəcək)</label><textarea id="irR"></textarea></div><div class="row"><button class="btn" data-s="done">Həll edildi</button><button class="btn red" data-s="rejected">Rədd et</button><button class="btn ghost" onclick="closeModal()">Bağla</button></div>');
 [].forEach.call($('mbox').querySelectorAll('[data-s]'),function(b){b.onclick=function(){var r=$('irR').value.trim();if(b.dataset.s==='rejected'&&!r)return toast('Rədd səbəbini yazın');b.disabled=true;run(sb.from('office_inv_requests').update({status:b.dataset.s,reply:r||null}).eq('id',id)).then(function(){closeModal();toast('Cavab göndərildi');return refresh();}).catch(err);};});};
window.invEdit=function(id){var i=id?item(id):null,x=i||{qty:1,unit:'ədəd',condition:'işlək',given_at:today()};
 modal('<div class="mhead"><h3>'+(i?'Əşyaya düzəliş':'Yeni əşya')+'</h3><button class="x" onclick="closeModal()">×</button></div>'+
  '<div class="field"><label>Kimin adına</label><select id="ieE"><option value="">— Anbarda (heç kimin adına deyil) —</option>'+EMPS.filter(function(e){return e.active||(i&&e.id===i.employee_id);}).map(function(e){return '<option value="'+e.id+'"'+(x.employee_id===e.id?' selected':'')+'>'+esc(e.full_name)+'</option>';}).join('')+'</select></div>'+
  '<div class="field"><label>Əşyanın adı</label><input id="ieN" value="'+esc(x.name||'')+'" placeholder="Məsələn: Noutbuk HP ProBook 450"></div>'+
  '<div class="grid g2"><div class="field"><label>Kateqoriya</label><input id="ieC" list="ieCl" value="'+esc(x.category||'')+'"><datalist id="ieCl">'+CATS.map(function(c){return '<option value="'+c+'">';}).join('')+'</datalist></div><div class="field"><label>İnventar №</label><input id="ieI" value="'+esc(x.inv_no||'')+'"></div></div>'+
  '<div class="grid g2"><div class="field"><label>Say</label><input id="ieQ" inputmode="decimal" value="'+num(x.qty)+'"></div><div class="field"><label>Vahid</label><input id="ieU" value="'+esc(x.unit||'ədəd')+'"></div></div>'+
  '<div class="grid g2"><div class="field"><label>Vəziyyəti</label><select id="ieK">'+COND.map(function(c){return '<option'+(x.condition===c?' selected':'')+'>'+c+'</option>';}).join('')+'</select></div><div class="field"><label>Verilmə tarixi</label><input id="ieD" type="date" value="'+esc(x.given_at||'')+'"></div></div>'+
  '<div class="field"><label>Seriya №</label><input id="ieS" value="'+esc(x.serial||'')+'"></div><div class="field"><label>Qeyd</label><input id="ieT" value="'+esc(x.note||'')+'"></div>'+
  (i&&i.status==='rejected'?'<p class="muted small">İşçi imtina edib: '+esc(i.reject_reason||'')+'. Başqa işçinin adına keçirsəniz və ya yadda saxlasanız, təsdiq yenidən istənəcək.</p>':'')+
  '<div class="row"><button class="btn" id="ieOk">Yadda saxla</button>'+(i?'<button class="btn ghost" id="ieRet">Geri alındı</button><button class="btn red" id="ieDel">Sil</button>':'')+'</div>');
 $('ieOk').onclick=function(){var b={employee_id:+$('ieE').value||null,name:$('ieN').value.trim(),category:$('ieC').value.trim()||null,inv_no:$('ieI').value.trim()||null,qty:parseFloat(String($('ieQ').value).replace(',','.'))||1,unit:$('ieU').value.trim()||'ədəd',condition:$('ieK').value,given_at:$('ieD').value||null,serial:$('ieS').value.trim()||null,note:$('ieT').value.trim()||null};
  if(!b.name)return toast('Əşyanın adını yazın');var ask=!i||i.employee_id!==b.employee_id||i.status==='rejected';if(ask){b.status='pending';b.answered_at=null;b.reject_reason=null;}this.disabled=true;
  run(i?sb.from('office_inventory').update(b).eq('id',i.id):sb.from('office_inventory').insert(b)).then(function(){if(ask&&b.employee_id)sb.rpc('office_inv_notify',{p_emps:[b.employee_id]});closeModal();toast('Yadda saxlanıldı');return refresh();}).catch(err);};
 if(i){$('ieRet').onclick=function(){if(!confirm('Əşya işçidən geri alınıb? Siyahıdan çıxacaq.'))return;run(sb.from('office_inventory').update({status:'returned'}).eq('id',i.id)).then(function(){closeModal();toast('Geri alındı kimi qeyd olundu');return refresh();}).catch(err);};
  $('ieDel').onclick=function(){if(!confirm('Əşya siyahıdan silinsin?'))return;run(sb.from('office_inventory').update({deleted_at:new Date().toISOString()}).eq('id',i.id)).then(function(){closeModal();toast('Silindi');return refresh();}).catch(err);};}};
window.invRemind=function(){if(!confirm('Təsdiq gözləyən əşyası olan bütün işçilərə bildiriş göndərilsin?'))return;run(sb.rpc('office_inv_notify',{p_emps:null})).then(function(n){toast(n+' işçiyə xatırlatma göndərildi');}).catch(err);};

/* ---- siyahı yükləmə: Excel-dən yapışdır və ya .xlsx fayl ---- */
function fold(s){return String(s||'').toLowerCase().replace(/ə/g,'e').replace(/ı/g,'i').replace(/i̇/g,'i').replace(/ö/g,'o').replace(/ü/g,'u').replace(/ş/g,'s').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
function findEmp(n){var t=fold(n).split(' ').filter(Boolean);if(!t.length)return null;var hit=EMPS.filter(function(e){if(!e.active)return false;var w=fold(e.full_name).split(' ');return t.every(function(x){return w.indexOf(x)>=0;});});return hit.length===1?hit[0].id:null;}
function parseRows(rows){var out=[],last='';rows.forEach(function(r){r=(r||[]).map(function(c){return String(c==null?'':c).trim();});if(!r.join(''))return;
  if(/^(işçi|isci|ad|əməkdaş|s\.?a\.?a|№|no)$/i.test(r[0])&&/(əşya|esya|ad|inventar|mal)/i.test(r[1]||''))return;
  var who=r[0]||last;last=who;if(!r[1])return;out.push({who:who,emp:findEmp(who),name:r[1],inv_no:r[2]||'',qty:parseFloat(String(r[3]||'1').replace(',','.'))||1,condition:COND.indexOf((r[4]||'').toLowerCase())>=0?r[4].toLowerCase():'işlək',note:r[5]||''});});return out;}
function impDraw(){var box=$('impPrev');if(!box)return;if(!IMP.length){box.innerHTML='';$('impGo').disabled=true;$('impGo').textContent='Yüklə';return;}var bad=IMP.filter(function(r){return !r.emp;}).length;
 box.innerHTML='<p class="muted small">'+IMP.length+' sətir oxundu'+(bad?' · <b style="color:var(--bad)">'+bad+' sətirdə işçi tapılmadı</b> — siyahıdan seçin, seçilməyənlər yüklənməyəcək':'')+'</p><div style="max-height:44vh;overflow:auto"><table class="inv-imp"><tr><th>İşçi (siyahıda)</th><th>Sistemdə</th><th>Əşya</th><th>İnv. №</th><th>Say</th></tr>'+IMP.map(function(r,k){return '<tr class="'+(r.emp?'':'no')+'"><td>'+esc(r.who)+'</td><td><select data-k="'+k+'"><option value="">— seçin —</option>'+EMPS.filter(function(e){return e.active;}).map(function(e){return '<option value="'+e.id+'"'+(r.emp===e.id?' selected':'')+'>'+esc(e.full_name)+'</option>';}).join('')+'</select></td><td>'+esc(r.name)+'</td><td>'+esc(r.inv_no)+'</td><td>'+num(r.qty)+'</td></tr>';}).join('')+'</table></div>';
 [].forEach.call(box.querySelectorAll('select'),function(s){s.onchange=function(){var k=+s.dataset.k,who=IMP[k].who,v=+s.value||null;IMP.forEach(function(r){if(r.who===who)r.emp=v;});impDraw();};});
 var ok=IMP.filter(function(r){return r.emp;}).length;$('impGo').disabled=!ok;$('impGo').textContent=ok+' əşyanı yüklə';}
window.invImport=function(){IMP=[];var mb=$('mbox');if(mb)mb.classList.add('wide');
 modal('<div class="mhead"><h3>İnventar siyahısını yüklə</h3><button class="x" onclick="closeModal()">×</button></div><p class="muted small">Sütunların sırası: <b>İşçi · Əşya · İnventar № · Say · Vəziyyət · Qeyd</b>. İlk iki sütun kifayətdir. Excel-dən sətirləri kopyalayıb aşağı yapışdırın və ya faylı seçin. İşçinin adı boşdursa, yuxarıdakı sətrin işçisi götürülür.</p>'+
  '<div class="field"><textarea id="impTx" style="min-height:110px;font-family:ui-monospace,monospace;font-size:13px" placeholder="Nəbi Ağayev&#9;Noutbuk HP ProBook&#9;INV-014&#9;1"></textarea></div><div class="row" style="margin-bottom:10px"><button class="btn ghost" id="impRead">Mətni oxu</button><label class="btn ghost" style="cursor:pointer">Excel faylı seç<input type="file" id="impF" accept=".xlsx,.xls,.csv" hidden></label></div><div id="impPrev"></div><div class="row" style="margin-top:12px"><button class="btn" id="impGo" disabled>Yüklə</button><button class="btn ghost" onclick="closeModal()">Bağla</button></div>');
 $('impRead').onclick=function(){IMP=parseRows($('impTx').value.split(/\r?\n/).map(function(l){return l.indexOf('\t')>=0?l.split('\t'):l.split(/\s*[;|]\s*/);}));if(!IMP.length)toast('Sətir tapılmadı');impDraw();};
 $('impF').onchange=function(){var f=this.files[0];if(!f)return;function go(){var rd=new FileReader();rd.onload=function(){try{var wb=XLSX.read(rd.result,{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]];IMP=parseRows(XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:''}));if(!IMP.length)toast('Faylda sətir tapılmadı');impDraw();}catch(e){toast('Fayl oxunmadı');}};rd.readAsArrayBuffer(f);}
  if(window.XLSX)go();else{var s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=go;s.onerror=function(){toast('Excel modulu yüklənmədi');};document.head.appendChild(s);}};
 $('impGo').onclick=function(){var rows=IMP.filter(function(r){return r.emp;}).map(function(r){return {employee_id:r.emp,name:r.name,inv_no:r.inv_no||null,qty:r.qty,condition:r.condition,note:r.note||null,given_at:null,status:'pending'};});if(!rows.length)return;
  if(!confirm(rows.length+' əşya işçilərin adına yazılsın və onlara təsdiq bildirişi getsin?'))return;this.disabled=true;var emps=rows.map(function(r){return r.employee_id;}).filter(function(v,k,a){return a.indexOf(v)===k;});
  run(sb.from('office_inventory').insert(rows)).then(function(){return run(sb.rpc('office_inv_notify',{p_emps:emps})).catch(function(){});}).then(function(){closeModal();toast(rows.length+' əşya yükləndi');return refresh();}).catch(function(e){$('impGo').disabled=false;err(e);});};};

/* ---- mövcud ekranlara qoşulma ---- */
var _show=show;show=function(v){if(v==='inv'){try{sessionStorage.setItem('ofis_tab','today');}catch(e){}document.querySelectorAll('.view').forEach(function(x){x.classList.toggle('on',x.id==='v-inv');});view().classList.add('on');document.querySelectorAll('#tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.v==='inv');});try{if(typeof dkBuild==='function')dkBuild();}catch(e){}render();window.scrollTo(0,0);return;}var x=$('v-inv');if(x)x.classList.remove('on');_show(v);};
var _rt=renderToday;renderToday=function(){_rt.apply(this,arguments);tab();if(!LOADED){if(!OWNER&&(EMP||isMgr()))load().then(function(){home();tab();if(new URLSearchParams(location.search).get('inv')==='1'&&!window._invOpened){window._invOpened=1;show('inv');}},function(){});}else home();};

/* ---- təhvil-təslim aktı (PDF) ---- */
function aktHtml(e,its){var pos=(typeof POS!=='undefined'&&e.position_id&&POS.find(function(x){return x.id===e.position_id;}))||null,dt=dmy(today()),td='border:1px solid #000;padding:4px 6px;vertical-align:top',th=td+';background:#eee;font-weight:600;text-align:left';
 var st=function(i){return i.status==='confirmed'?'təsdiqlənib'+(i.answered_at?' '+dmy(String(i.answered_at).slice(0,10)):''):i.status==='rejected'?'imtina edilib':'təsdiq gözləyir';};
 return '<div style="font:10.5pt/1.4 -apple-system,\'Segoe UI\',Arial,sans-serif;color:#000">'+
 '<div style="text-align:center;font-size:14pt;font-weight:700;margin-bottom:2px">İNVENTARIN TƏHVİL-TƏSLİM AKTI</div><div style="text-align:center;margin-bottom:14px">'+dt+'</div>'+
 '<table style="border-collapse:collapse;margin-bottom:12px"><tr><td style="padding:2px 14px 2px 0;color:#444">Təhvil alan</td><td style="padding:2px 0"><b>'+esc(e.full_name)+'</b></td></tr>'+
 (pos&&pos.title?'<tr><td style="padding:2px 14px 2px 0;color:#444">Vəzifə</td><td style="padding:2px 0">'+esc(pos.title)+'</td></tr>':'')+
 '<tr><td style="padding:2px 14px 2px 0;color:#444">İş yeri</td><td style="padding:2px 0">'+esc(locName(e.location_id))+'</td></tr></table>'+
 '<p style="margin:0 0 8px">Aşağıdakı əşyalar adı çəkilən işçinin istifadəsinə verilmişdir. İşçi əşyaların salamat saxlanmasına cavabdehdir və tələb olunduqda onları geri təhvil verir.</p>'+
 '<table style="border-collapse:collapse;width:100%;font-size:9.5pt"><thead><tr><th style="'+th+';width:22px">№</th><th style="'+th+'">Əşyanın adı</th><th style="'+th+'">İnventar №</th><th style="'+th+'">Seriya №</th><th style="'+th+';text-align:right">Say</th><th style="'+th+'">Vəziyyət</th><th style="'+th+'">Elektron təsdiq</th></tr></thead><tbody>'+
 its.map(function(i,n){return '<tr><td style="'+td+'">'+(n+1)+'</td><td style="'+td+'">'+esc(i.name)+(i.note?'<br><span style="color:#444">'+esc(i.note)+'</span>':'')+'</td><td style="'+td+'">'+esc(i.inv_no||'')+'</td><td style="'+td+'">'+esc(i.serial||'')+'</td><td style="'+td+';text-align:right;white-space:nowrap">'+num(i.qty)+' '+esc(i.unit||'ədəd')+'</td><td style="'+td+'">'+esc(i.condition||'')+'</td><td style="'+td+'">'+st(i)+'</td></tr>';}).join('')+
 '</tbody></table><p style="margin:8px 0 0">Cəmi: '+its.length+' adda əşya.</p>'+
 '<table class="akt-sg" style="width:100%;margin-top:34px;border-collapse:collapse"><tr><td style="width:50%;padding-right:20px">Təhvil verdi:<br><br>_______________________________<br><span style="font-size:8.5pt;color:#444">ad, soyad, imza</span></td><td style="width:50%">Təhvil aldı:<br><br>_______________________________<br><span style="font-size:8.5pt;color:#444">'+esc(e.full_name)+', imza</span></td></tr></table></div>';}
window.invAkt=function(eid,btn){var e=EMPS.find(function(x){return x.id===eid;});if(!e)return;var its=INV.filter(function(i){return i.employee_id===eid&&i.status!=='returned'&&i.status!=='rejected';}).sort(function(a,b){return a.name.localeCompare(b.name,'az');});
 if(!its.length)return toast('Akt üçün əşya yoxdur');var b0=btn?btn.textContent:'';if(btn){btn.disabled=true;btn.textContent='Hazırlanır…';}
 function fin(){if(btn){btn.disabled=false;btn.textContent=b0;}}
 function go(){try{var host=document.createElement('div');host.style.cssText='position:absolute;left:0;top:0;width:0;height:0;overflow:hidden';var wrap=document.createElement('div');wrap.style.cssText='width:686px;background:#fff;color:#000';wrap.innerHTML='<style>td,th{overflow-wrap:anywhere}</style>'+aktHtml(e,its);host.appendChild(wrap);document.body.appendChild(host);
  html2pdf().set({margin:[14,13,16,13],filename:'inventar-akti-'+fold(e.full_name).replace(/ /g,'-')+'-'+today()+'.pdf',image:{type:'jpeg',quality:.96},html2canvas:{scale:2,backgroundColor:'#ffffff',useCORS:true,windowWidth:760},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:['css','legacy'],avoid:['tr','.akt-sg']}}).from(wrap).save().then(function(){host.remove();fin();}).catch(function(){host.remove();fin();toast('PDF alınmadı');});}catch(x){fin();toast('PDF alınmadı');}}
 if(window.html2pdf)go();else{var sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.14.0/html2pdf.bundle.min.js';sc.onload=go;sc.onerror=function(){fin();toast('PDF modulu yüklənmədi');};document.head.appendChild(sc);}};
window.invAktHtml=aktHtml;
window.invRender=render;
/* səhifə «Bu gün»dən başqa tabda açılsa da menyu düyməsi və bildiriş linki (?inv=1) işləsin */
var tries=0,iv=setInterval(function(){tries++;if(tries>120)return clearInterval(iv);if(typeof ME==='undefined'||!ME||!$('tabs')||!$('tabs').children.length||!EMPS||!EMPS.length)return;clearInterval(iv);if(OWNER||!(EMP||isMgr()))return;tab();
 load().then(function(){home();tab();if(new URLSearchParams(location.search).get('inv')==='1'&&!window._invOpened){window._invOpened=1;show('inv');}},function(){});},500);
})();
