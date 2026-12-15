// vmm-a.js sonuna əlavə olunub (canlı versiya 20261215a). build.py ilə yenidən yığanda bunu da əlavə edin.
/* ---------- 15.12.2026: «yalnız HR» / sahibkar hesabında «Profilim» bölməsi yoxdur — şifrə dəyişmə başlıqdan açılır ---------- */
(function(){
  function vmmPwSave(){var c=$('pwCur').value,n=$('pwNew').value,r=$('pwRep').value;
    if(!c)return toast('Cari şifrəni yazın');if(n.length<8)return toast('Yeni şifrə ən az 8 simvol olmalıdır');if(n!==r)return toast('Yeni şifrə təkrarı uyğun deyil');if(n===c)return toast('Yeni şifrə köhnə ilə eyni ola bilməz');
    if(/^(\d)\1+$/.test(n)||n==='12345678'||n==='123456789')return toast('Bu şifrə çox sadədir, başqasını seçin');
    toast('Yoxlanılır…');
    sb.auth.signInWithPassword({email:ME.email,password:c}).then(function(r1){if(r1.error)throw new Error('Cari şifrə səhvdir');return sb.auth.updateUser({password:n});})
    .then(function(r2){if(r2.error)throw r2.error;return sb.rpc('office_pw_changed').then(function(){},function(){});})
    .then(function(){if(typeof EMP!=='undefined'&&EMP)EMP.pw_changed=true;closeModal();toast('Şifrə dəyişdirildi ✅ Növbəti girişdə yeni şifrəni istifadə edin');})
    .catch(function(e){toast((e&&e.message)||'Şifrə dəyişdirilmədi');});}
  window.vmmPwSave=vmmPwSave;
  function add(){
    if(typeof sb==='undefined'||!sb||typeof ME==='undefined'||!ME)return setTimeout(add,600);
    var noProfile=window._HRONLY||(typeof OWNER!=='undefined'&&OWNER);
    if(!noProfile||document.getElementById('pwBtn'))return;
    var o=document.getElementById('outBtn');if(!o)return setTimeout(add,600);
    var b=document.createElement('button');b.className='out';b.id='pwBtn';b.type='button';b.textContent='Şifrə';b.title='Şifrəmi dəyiş';
    o.parentNode.insertBefore(b,o);
    b.onclick=function(){modal('<div class="mhead"><h3>Şifrəmi dəyiş</h3><button class="x" onclick="closeModal()">×</button></div>'+pwCard().replace('onclick="changePw()"','onclick="vmmPwSave()"'));};
  }
  add();
})();
