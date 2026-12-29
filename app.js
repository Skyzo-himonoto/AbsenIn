import { auth, db, createMemberAccount, resetMemberPassword, submitAttendance, restoreBackup, sendNotification, setAccountStatus, syncIzin, syncKas, syncKehadiran, unggahBuktiIzin } from "./firebase.js";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc, collection, getDocs, query, where, serverTimestamp, runTransaction, setDoc, updateDoc, onSnapshot, Timestamp, addDoc, deleteDoc, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
const DB={users:'ear_users',logs:'ear_logs',kas:'ear_kas',izin:'ear_izin',session:'ear_session',theme:'ear_theme',sessionData:'ear_qr_session'};
const get=(k,d=[])=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function seed(){if(!localStorage.getItem(DB.logs))put(DB.logs,[]);if(!localStorage.getItem(DB.kas))put(DB.kas,[]);if(!localStorage.getItem(DB.izin))put(DB.izin,[])}
function user(){return get(DB.session,null)}function toast(msg){let n=$('#toast');if(!n){n=document.createElement('div');n.id='toast';n.setAttribute('role','status');n.setAttribute('aria-live','polite');document.body.append(n)}const t=String(msg||'');n.dataset.tone=/gagal|salah|tidak|belum bisa|error/i.test(t)?'bad':(/berhasil|tersimpan|disetujui|tercatat|ditandai|dikembalikan|dibuat/i.test(t)?'ok':'info');n.textContent=t;n.classList.remove('hidden');clearTimeout(window.toastTimer);clearTimeout(window.toastHide);requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.add('show')));window.toastTimer=setTimeout(()=>{n.classList.remove('show');window.toastHide=setTimeout(()=>n.classList.add('hidden'),320)},2800)}
function initTheme(){const themeKey=`absenin_theme_${document.body.dataset.page||location.pathname.split('/').pop().replace(/\.html?$/i,'')||'default'}`;if(localStorage.getItem(themeKey)==='dark')document.body.classList.add('dark');$$('[data-theme]').forEach(b=>b.addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem(themeKey,document.body.classList.contains('dark')?'dark':'light')}))}
async function logout(){try{await signOut(auth)}catch(e){console.warn(e)}localStorage.removeItem(DB.session);location.href='index.html'}
function requireUser(role){let u=user();if(!u){location.href='index.html';return null}const ok=!role||role==='siswa'||u.role===role||(role==='sekretaris'&&u.role==='pengurus');if(!ok){location.href=homeFor(u.role);return null}return u}
function dateLabel(){return new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
function todayKey(){return new Date().toLocaleDateString('en-CA')}
function todayLogs(id){return get(DB.logs,[]).filter(x=>x.id===id&&x.date===todayKey())}
function statusKas(id){let r=get(DB.kas,[]).find(x=>x.id===id);return r?.status||'Belum bayar'}
function nav(active){return `<nav class="bottom-nav"><a class="nav-item ${active==='home'?'active':''}" href="dashboard-siswa.html"><span class="glyph">⌂</span>Beranda</a><a class="nav-item ${active==='riwayat'?'active':''}" href="dashboard-siswa.html#riwayat"><span class="glyph">▤</span>Riwayat</a><a class="nav-send" href="verifikasi.html" aria-label="QR">⌗</a><a class="nav-item" href="dashboard-siswa.html#izin"><span class="glyph"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>Izin</a><a class="nav-item" href="#" data-logout><span class="glyph"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></span>Profil</a></nav>`}
function bindCommon(){initTheme();$$('[data-logout]').forEach(x=>x.addEventListener('click',e=>{e.preventDefault();logout()}));$$('[data-logout-btn]').forEach(x=>x.addEventListener('click',logout))}
function idToEmail(id){return `${id.toLowerCase()}@absenin.local`}

// Firestore helpers: data for attendance is shared across signed-in devices.
async function fsList(name, constraints=[]) {
  const ref=collection(db,name);
  const q=constraints.length?query(ref,...constraints):query(ref);
  const snap=await getDocs(q);
  return snap.docs.map(d=>({docId:d.id,...d.data()}));
}
async function loadStudentAttendance(id) {
  return fsList('attendances',[where('user_id','==',id)]);
}
async function loadProfile(uid){const snap=await getDoc(doc(db,'users',uid));if(!snap.exists())throw new Error('Profil belum terdaftar di Firestore. Hubungi pengurus.');const d=snap.data();return {uid,id:d.user_id||d.userId||'',name:d.nama||d.nama_lengkap||d.name||'',role:(r=>r==='PENGURUS'?'pengurus':r==='SEKRETARIS'?'sekretaris':'siswa')(String(d.role||'SISWA').toUpperCase()),status:String(d.status||'AKTIF').toUpperCase(),kelas:d.kelas||'Anggota Robotik'};}
function homeFor(r){return r==='pengurus'?'dashboard-pengurus.html':r==='sekretaris'?'dashboard-sekretaris.html':'dashboard-siswa.html'}
function login(){seed();initTheme();$('#loginForm')?.addEventListener('submit',async e=>{e.preventDefault();const id=$('#idUnik').value.trim().toUpperCase();const password=$('#loginPassword').value;if(!/^[A-Z0-9_-]{2,50}$/.test(id)){toast('Format ID tidak valid.');return}const submit=$('#loginForm button[type=submit]');if(submit)submit.disabled=true;try{const cred=await signInWithEmailAndPassword(auth,idToEmail(id),password);const profile=await loadProfile(cred.user.uid);if(profile.id!==id)throw new Error('ID akun tidak cocok dengan profil.');if(profile.status==='NONAKTIF'){await signOut(auth);throw new Error('Akun ini dinonaktifkan. Hubungi pengurus.')}put(DB.session,{...profile,authUid:cred.user.uid});location.href=homeFor(profile.role);}catch(err){console.error(err);toast(err.code==='auth/invalid-credential'?'ID atau password salah.':err.message||'Login gagal.')}finally{if(submit)submit.disabled=false}});onAuthStateChanged(auth,async u=>{if(u&&document.body.dataset.page==='login'&&!location.hash.includes('unduh')){try{const profile=await loadProfile(u.uid);if(profile.status==='NONAKTIF'){await signOut(auth);return}put(DB.session,{...profile,authUid:u.uid});location.href=homeFor(profile.role)}catch(e){console.warn(e)}}});}
async function student(){seed();const u=requireUser('siswa');if(!u)return;bindCommon();try{await auth.authStateReady()}catch{}$('#userName').textContent=u.name.split(' ')[0]+'!';{const uf=$('#userFull');if(uf)uf.textContent=u.name}$('#dateToday').textContent=dateLabel();{const ms=prevMonths(6).reverse();const res=await Promise.all(ms.map(m=>getDoc(doc(db,'kas_payments',`${u.id}_${m}`)).then(s=>s.exists()?s.data():null).catch(()=>null)));const cur=res[0];$('#kasStatus').textContent=cur?(cur.status||'Belum bayar'):'Belum bayar';const kh=$('#kasHistoryRows');if(kh)kh.innerHTML=ms.map((m,i)=>{const k=res[i];return `<tr><td>${monthLabel(m)}</td><td><span class="pill ${k?.status==='Lunas'?'green':k?'red':''}">${escapeHtml(k?.status||'Belum bayar')}</span></td><td>${k?rupiah(k.amount):'—'}</td></tr>`}).join('')}
  try{renderAnnStudent(await fsList('announcements'))}catch(e){console.warn('pengumuman',e)}
  let logs=[];try{logs=(await loadStudentAttendance(u.id)).map(x=>({...x,id:x.user_id,timestamp:x.created_at?.toMillis?.()||0})).sort((a,b)=>b.timestamp-a.timestamp)}catch(e){console.error(e);toast('Gagal memuat absensi dari Firestore: '+(e.message||''))}$('#attendanceCount').textContent=logs.length;{const la=$('#lastAttendance');if(la)la.textContent=logs[0]?.time||'—'}let mine=[];try{mine=(await fsList('leave_requests',[where('user_id','==',u.id)])).sort((a,b)=>(b.created_at?.toMillis?.()||0)-(a.created_at?.toMillis?.()||0));}catch(e){console.error(e);toast('Gagal memuat pengajuan izin: '+(e.message||''))}$('#izinStatus').textContent=mine[0]?.status||'Belum ada';const history=$('#historyRows');history.innerHTML=logs.length?logs.slice(0,8).map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${escapeHtml(x.time)}</td><td><span class="pill ${x.status==='Telat'?'':'green'}">${escapeHtml(x.status||'Hadir')}</span></td><td>${escapeHtml(x.method||'QR')}</td></tr>`).join(''):'<tr><td colspan="4" class="muted">Belum ada riwayat absensi.</td></tr>';const izinRows=$('#izinRows');if(izinRows)izinRows.innerHTML=mine.length?mine.slice(0,5).map(x=>`<tr><td>${escapeHtml(x.date)}</td><td>${escapeHtml(x.reason)}</td><td><span class="pill ${x.status==='Disetujui'?'green':x.status==='Ditolak'?'red':''}">${escapeHtml(x.status)}</span></td></tr>`).join(''):'<tr><td colspan="3" class="muted">Belum ada pengajuan izin.</td></tr>';try{await renderStudentExtras(u,logs,mine)}catch(e){console.error(e)}$('#izinForm')?.addEventListener('submit',async e=>{e.preventDefault();const date=$('#izinDate').value,reason=$('#izinReason').value.trim(),detail=$('#izinDetail').value.trim();if(!date||!reason){toast('Tanggal dan alasan wajib diisi.');return}const btn=$('#izinForm button[type=submit]');if(btn)btn.disabled=true;try{const fileBukti=$('#izinBukti')?.files?.[0]||null;const bukti=fileBukti?await unggahBuktiIzin(fileBukti):null;const izinRef=await addDoc(collection(db,'leave_requests'),{user_id:u.id,nama:u.name,date,reason,detail,status:'Menunggu',created_at:serverTimestamp(),...(bukti?{bukti_url:bukti.url}:{})});syncIzin(izinRef.id);toast('Pengajuan izin berhasil dikirim ke Firestore.');setTimeout(()=>location.reload(),650)}catch(err){console.error(err);toast('Gagal mengirim izin: '+(err.message||'Periksa Firestore Rules.'))}finally{if(btn)btn.disabled=false}});$('#scanBtn')?.addEventListener('click',scanQR);$('#scannerClose')?.addEventListener('click',async()=>{try{await window.qrScanner?.stop()}catch{}$('#scannerBox').classList.add('hidden')});$('#manualAttendance')?.addEventListener('click',()=>toast('Absensi hanya dapat diproses melalui QR sesi aktif dan validasi lokasi.'));const notifyBtn=$('#enableNotifications'),notifyState=$('#notificationState');if(notifyBtn&&notifyState){notifyState.textContent=('Notification' in window)?(Notification.permission==='granted'?'Notifikasi diizinkan':Notification.permission==='denied'?'Izin diblokir':'Belum diaktifkan'):'Browser tidak mendukung';notifyBtn.addEventListener('click',async()=>{if(!('Notification' in window)){toast('Browser ini tidak mendukung notifikasi.');return}let permission=Notification.permission;if(permission==='default')permission=await Notification.requestPermission();notifyState.textContent=permission==='granted'?'Notifikasi diizinkan':permission==='denied'?'Izin diblokir':'Belum diizinkan';if(permission==='granted'){if(navigator.serviceWorker?.controller){navigator.serviceWorker.ready.then(reg=>reg.showNotification('AbsenIn',{body:'Notifikasi berhasil diaktifkan di perangkat ini.',tag:'absenin-test',icon:'./icon-192.png'}))}else new Notification('AbsenIn',{body:'Notifikasi berhasil diaktifkan di perangkat ini.'});toast('Notifikasi browser diaktifkan di perangkat ini.')}})}}
async function scanQR(){const box=$('#scannerBox');box.classList.remove('hidden');try{navigator.geolocation&&navigator.geolocation.getCurrentPosition(()=>{},()=>toast('Aktifkan izin lokasi agar absen bisa dicatat.'),{enableHighAccuracy:true,timeout:8000,maximumAge:60000})}catch{}if(!window.Html5Qrcode){toast('Modul pemindai belum termuat. Periksa koneksi internet.');return}if(window.qrScanner){try{await window.qrScanner.stop()}catch{}}window.qrScanner=new Html5Qrcode('qr-reader');try{await window.qrScanner.start({facingMode:'environment'},{fps:10,qrbox:{width:230,height:230}},async text=>{try{await window.qrScanner.stop()}catch{};processQR(text)})}catch(e){toast('Kamera tidak tersedia. Izinkan akses kamera dan gunakan HTTPS.')}}
// Tampilan anggota di pilihan: cukup nama. ID ditampilkan hanya jika ada anggota lain dengan nama yang sama.
function nameLabel(list,x){const dup=(list||[]).filter(y=>String(y.name||'').trim().toLowerCase()===String(x.name||'').trim().toLowerCase()).length>1;return dup?`${x.name} (${x.id})`:String(x.name||'')}
// Tanggal launch (YYYY-MM-DD). Hari sebelum tanggal ini tidak dihitung kegiatan/alpa. Ganti sesuai tanggal launch sebenarnya.
let LAUNCH_DATE='2026-11-19';
window.ABSENIN_MULAI=LAUNCH_DATE;
// Hanya hari Kamis (WIB) yang dihitung sebagai hari kegiatan/alpa.
const isKamis=d=>!!d&&new Date(String(d)+'T00:00:00+07:00').getDay()===4;

const cutoffDate=()=>new Date(Date.now()-200*864e5).toLocaleDateString('en-CA');
function monthLabel(ym){const [y,m]=String(ym).split('-');return ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][(+m||1)-1]+' '+y}
function prevMonths(n){const out=[],d=new Date();for(let i=n-1;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0'))}return out}
function rupiah(n){return 'Rp '+Number(n||0).toLocaleString('id-ID')}
function getDeviceId(){let id=localStorage.getItem('absenin_device');if(!id){id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():(String(Math.random()).slice(2)+Date.now());try{localStorage.setItem('absenin_device',id)}catch{}}return id}
function wibMin(){const d=new Date(Date.now()+7*3600000);return d.getUTCHours()*60+d.getUTCMinutes()}
function hm(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function toMin(v){if(!/^\d{2}:\d{2}$/.test(v||''))return null;const [h,m]=v.split(':').map(Number);return h*60+m}
function getFreshPosition(){
  return new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:15000,maximumAge:0}));
}
async function processQR(raw){
  let payload;try{payload=JSON.parse(raw)}catch{toast('QR tidak valid.');return}
  if(payload.sessionId!=='current'||typeof payload.token!=='string'||!payload.token){toast('QR tidak valid.');return}
  if(!user()){toast('Silakan login ulang.');return}
  if(!navigator.geolocation){toast('Absen wajib memakai lokasi, tetapi browser ini tidak mendukungnya.');return}
  let pos;
  try{pos=await getFreshPosition()}
  catch(err){toast(err.code===1?'Lokasi dimatikan atau ditolak. Aktifkan lokasi lalu pindai ulang. Tanpa lokasi, absen tidak tercatat hadir.':'Lokasi belum terbaca. Aktifkan GPS, pindah ke tempat terbuka, lalu pindai ulang.');return}
  if(pos.coords.accuracy>150){toast(`Sinyal GPS lemah (±${Math.round(pos.coords.accuracy)} m). Pindah ke tempat terbuka lalu pindai ulang.`);return}
  toast('Memeriksa absen…');
  try{
    // Validasi token, jam, dan radius dilakukan di server (api/attend), bukan di browser.
    const r=await submitAttendance({token:payload.token,lat:pos.coords.latitude,lng:pos.coords.longitude,accuracy:pos.coords.accuracy,deviceId:getDeviceId()});
    if(r.already){toast('Kamu sudah tercatat hadir hari ini.');return}
    toast(r.status==='Telat'?'Absen tercatat: TELAT.':'Absensi berhasil disimpan!');window.successBurst?.();setTimeout(()=>location.reload(),1500);
  }catch(e){console.error(e);toast(e.message||'Absen gagal diproses.')}
}
async function audit(action,target='',detail=''){
  try{
    const u=user();if(!u||!auth.currentUser)return;
    await addDoc(collection(db,'audit_logs'),{actor_uid:auth.currentUser.uid,actor_id:String(u.id||''),actor_role:String(u.role||'').toUpperCase(),action:String(action).slice(0,40),target:String(target).slice(0,60),detail:String(detail).slice(0,300),created_at:serverTimestamp()});
  }catch(e){console.warn('audit',e)}
}
function distance(a,b,c,d){const r=x=>x*Math.PI/180;let x=r(c-a),y=r(d-b),z=Math.sin(x/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(y/2)**2;return 6371000*2*Math.atan2(Math.sqrt(z),Math.sqrt(1-z))}
function makeTempPassword(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#';const bytes=new Uint8Array(14);crypto.getRandomValues(bytes);return Array.from(bytes,b=>chars[b%chars.length]).join('')}
async function admin(){
  seed();
  const u=requireUser('pengurus');

  if(!u){
    return;
  }
  initAudit();
  initRestore();
  initSignups();
  initPwForce();
  initStaff();

  bindCommon();
  try{const kc=await getDoc(doc(db,'kegiatan_config','main'));const m=kc.exists()&&kc.data().mulai;if(m&&/^\d{4}-\d{2}-\d{2}$/.test(String(m)))LAUNCH_DATE=m;window.ABSENIN_MULAI=LAUNCH_DATE;}catch(e){console.warn('kegiatan_config',e)}
  $('#dateToday').textContent=dateLabel();
  ['#memberCount','#presentCount','#pendingCount'].forEach(q=>{const e=$(q);if(e)e.textContent='…'});
  try{await auth.authStateReady()}catch{}
  
  let users=[],allSiswa=[],logs=[],izin=[],outs=[],sess=null,kasPays=[],kasFee=0,anns=[],actDays=[];
  try {
    const [us,at,iz,ou,ka,ss,cfg,an,ad]=await Promise.all([
      fsList('users'),
      fsList('attendances',[where('date','>=',cutoffDate())]),
      fsList('leave_requests'),
      fsList('system_logs').catch(e=>{console.warn(e);return[]}),
      fsList('kas_payments').catch(e=>{console.warn(e);toast('Gagal memuat data kas: '+(e.message||''));return[]}),
      getDoc(doc(db,'sessions','current')).catch(e=>{console.warn(e);return null}),
      getDoc(doc(db,'kas_config','main')).catch(e=>{console.warn(e);return null}),
      fsList('announcements').catch(e=>{console.warn(e);return[]}),
      fsList('activity_days').catch(e=>{console.warn(e);return[]})
    ]);
    allSiswa=us.filter(x=>['SISWA','SEKRETARIS'].includes(String(x.role).toUpperCase())).map(x=>({...x,id:x.user_id,name:x.nama||x.nama_lengkap||x.name||'',role:'siswa',active:String(x.status||'AKTIF').toUpperCase()!=='NONAKTIF'}));
    users=allSiswa.filter(x=>x.active);
    logs=at.map(x=>({...x,id:x.user_id,name:x.nama,date:x.date||'',time:x.time||'',timestamp:x.created_at?.toMillis?.()||0,method:x.method||'QR'}));
    izin=iz;outs=ou;kasPays=ka;
    kasFee=Number(cfg?.exists?.()?cfg.data().amount:0)||0;
    anns=an.sort((p,q)=>(q.created_at?.toMillis?.()||0)-(p.created_at?.toMillis?.()||0));
    actDays=ad.map(x=>x.date||x.docId);
    if(ss&&ss.exists())sess=ss.data();
  } catch(e) {
    console.error(e);
    toast('Gagal memuat data Firestore: '+(e.message||''));
  }

  // Pengaman anti-crash DOM (tidak akan error meskipun elemen HTML belum siap)
  const memberEl = $('#memberCount'); if (memberEl) memberEl.textContent = users.length;
  const presentEl = $('#presentCount'); if (presentEl) presentEl.textContent = logs.filter(x=>x.date===todayKey()).length;
  const pendingEl = $('#pendingCount'); if (pendingEl) pendingEl.textContent = izin.filter(x=>x.status==='Menunggu').length;
  const adminEl = $('#adminName'); if (adminEl) { adminEl.textContent = (u.name||'Pengurus').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase(); adminEl.title = u.name||'Pengurus'; }

  $('#logRows').innerHTML=logs.slice().sort((a,b)=>b.timestamp-a.timestamp).slice(0,12).map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${escapeHtml(x.date)}</td><td>${escapeHtml(x.time)}</td><td><span class="pill ${x.status==='Telat'?'':'green'}">${escapeHtml(x.status||'Hadir')}</span></td></tr>`).join('')||'<tr><td colspan="4" class="muted">Belum ada absensi tercatat.</td></tr>';
  
  renderIzin(izin);
  renderKas(users,kasPays,kasFee);
  renderRecap(users,logs,izin,outs,sess);
  try{const j=JSON.parse(localStorage.getItem('absenin_jam')||'null');if(j){['sessionOpen','sessionOnTime','sessionClose'].forEach((id,i)=>{const el=$('#'+id);if(el)el.value=j[i]||''})}}catch{}
  
  $('#openSession')?.addEventListener('click',openSession);
  
  const refreshKas=()=>renderKas(users,kasPays,kasFee);
  $('#kasMonth')?.addEventListener('change',refreshKas);
  $('#kasFeeSave')?.addEventListener('click',async()=>{
    const v=Math.round(Number($('#kasFee').value));
    if(!(v>=0)||v>10000000){toast('Nominal iuran tidak valid.');return}
    try{await setDoc(doc(db,'kas_config','main'),{amount:v,updated_at:serverTimestamp()});audit('KAS_IURAN','main','Rp '+v);kasFee=v;toast('Iuran bulanan disimpan.');refreshKas()}
    catch(err){console.error(err);toast('Gagal menyimpan iuran: '+(err.message||'Periksa Firestore Rules.'))}
  });
  $('#kasForm')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const id=$('#kasUser').value,st=$('#kasValue').value,ym=$('#kasMonth').value,amt=Math.round(Number($('#kasAmount').value||0));
    const m=users.find(x=>x.id===id);
    if(!id||!m){toast('Pilih anggota dulu.');return}
    if(!/^\d{4}-\d{2}$/.test(ym)){toast('Pilih bulan iuran.');return}
    if(!(amt>=0)||amt>10000000){toast('Nominal tidak valid.');return}
    const btn=$('#kasForm button[type=submit]');if(btn)btn.disabled=true;
    try{
      await setDoc(doc(db,'kas_payments',`${id}_${ym}`),{user_id:id,nama:m.name,month:ym,amount:amt,status:st,updated_label:dateLabel(),updated_at:serverTimestamp()});audit('KAS_BAYAR',`${id}_${ym}`,st+' · Rp '+amt);syncKas(`${id}_${ym}`);
      kasPays=kasPays.filter(x=>!(x.user_id===id&&x.month===ym));kasPays.push({user_id:id,nama:m.name,month:ym,amount:amt,status:st,updated_label:dateLabel()});
      toast('Kas disimpan.');refreshKas();
    }catch(err){console.error(err);toast('Gagal menyimpan kas: '+(err.message||'Periksa Firestore Rules.'))}
    finally{if(btn)btn.disabled=false}
  });
  publishRanks(users,logs,izin,actDays);
  initPeriodReport(()=>({users,logs,izin,actDays}));
  bindAnnouncements(anns);
  $('#backupBtn')?.addEventListener('click',backupAll);
  $('#mulaiBtn')?.addEventListener('click',mulaiKegiatanBaru);
  $('#monthPrint')?.addEventListener('click',()=>printMonth(users,logs,izin,actDays));

  bindManual(()=>users);

  const redoMonth=()=>renderMonthRecap(users,logs,izin,actDays);
  redoMonth();
  $('#monthPick')?.addEventListener('change',redoMonth);
  $('#monthCsv')?.addEventListener('click',()=>{
    const r=renderMonthRecap(users,logs,izin,actDays);if(!r)return;
    const q=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
    const ymKas=$('#monthPick').value;
    const kasDi=uid=>kasPays.find(x=>x.user_id===uid&&x.month===ymKas);
    const totalKas=kasPays.filter(x=>x.month===ymKas).reduce((s,x)=>s+(Number(x.amount)||0),0);
    const lunasKas=kasPays.filter(x=>x.month===ymKas&&x.status==='Lunas').length;
    const baris=r.rows.map(x=>{const k=kasDi(x.id);return [x.name,x.id,x.h,x.t,x.iz,x.alpa,x.pct,x.pts,k?k.status:'Belum dicatat',k?(Number(k.amount)||0):0].map(q).join(',')});
    const footer=['TOTAL','',
      '','','','','','',`Lunas ${lunasKas} anggota`,totalKas].map(q).join(',');
    const csv='\ufeff'+[['Nama','ID','Hadir','Telat','Izin','Alpa','Kehadiran (%)','Poin','Status Kas','Nominal Kas (Rp)'].map(q).join(','),...baris,footer].join('\n');
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.download='rekap-bulanan-'+$('#monthPick').value+'.csv';link.click();audit('EKSPOR_REKAP','bulanan',$('#monthPick').value);setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  });
  const fillMg=()=>{const sel=$('#mgUser');if(!sel)return;const k=sel.value;sel.innerHTML=allSiswa.map(x=>`<option value="${escapeHtml(x.docId)}">${escapeHtml(nameLabel(allSiswa,x))}${x.active?'':' — NONAKTIF'}</option>`).join('');if(k)sel.value=k;syncMg()};
  const syncMg=()=>{const m=allSiswa.find(x=>x.docId===$('#mgUser')?.value);const n=$('#mgName');if(n&&m)n.value=m.name;const b=$('#mgToggle');if(b&&m)b.textContent=m.active?'Nonaktifkan akun':'Aktifkan kembali'};
  fillMg();$('#mgUser')?.addEventListener('change',syncMg);
  $('#mgRename')?.addEventListener('click',async()=>{
    const m=allSiswa.find(x=>x.docId===$('#mgUser')?.value);const nm=($('#mgName')?.value||'').trim();
    if(!m){toast('Pilih anggota dulu.');return}
    if(nm.length<2||nm.length>60){toast('Nama 2 sampai 60 karakter.');return}
    try{await updateDoc(doc(db,'users',m.docId),{nama:nm});audit('UBAH_NAMA',m.id||m.docId,nm);toast('Nama diperbarui. Anggota sebaiknya login ulang.');setTimeout(()=>location.reload(),800)}catch(e){console.error(e);toast('Gagal mengubah nama: '+(e.message||''))}
  });
  $('#mgToggle')?.addEventListener('click',async()=>{
    const m=allSiswa.find(x=>x.docId===$('#mgUser')?.value);
    if(!m){toast('Pilih anggota dulu.');return}
    const to=m.active?'NONAKTIF':'AKTIF';
    if(m.active&&!confirm(`Nonaktifkan ${m.name}? Dia tidak bisa login atau absen, riwayatnya tetap tersimpan.`))return;
    try{await updateDoc(doc(db,'users',m.docId),{status:to});audit('STATUS_AKUN',m.id||m.docId,to);toast(to==='NONAKTIF'?'Akun dinonaktifkan.':'Akun diaktifkan kembali.');setTimeout(()=>location.reload(),800)}catch(e){console.error(e);toast('Gagal mengubah status: '+(e.message||''))}
  });
  $('#pwGen')?.addEventListener('click',()=>{const p=makeTempPassword();const el=$('#pwNew');if(el)el.value=p});
  $('#pwForm')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const id=$('#pwUser').value,pw=($('#pwNew').value||'');
    const out=$('#pwMsg');
    if(!id){toast('Pilih anggota dulu.');return}
    if(pw.length<8){toast('Password minimal 8 karakter.');return}
    const btn=$('#pwForm button[type=submit]');if(btn)btn.disabled=true;
    if(out)out.textContent='Mengganti password...';
    try{
      await resetMemberPassword({userId:id,password:pw});
      if(out)out.textContent=`Password ${id} sudah diganti menjadi: ${pw}  (catat dan berikan ke anggota; anggota sebaiknya login ulang).`;
      $('#pwNew').value='';toast('Password berhasil diganti.');
    }catch(err){console.error(err);if(out)out.textContent='Gagal: '+(err.message||'')+(err.code?` (${err.code})`:'')}
    finally{if(btn)btn.disabled=false}
  });

  $('#addUserForm')?.addEventListener('submit', async e => {
    e.preventDefault();

    console.log('[AbsenIn] Form tambah anggota terdeteksi.');

    const id = $('#newUserId').value.trim().toUpperCase();
    const name = $('#newUserName').value.trim();
    const kelas = $('#newUserClass').value.trim() || 'Anggota Robotik';
    const password = $('#newUserPassword')?.value || '';

    if (!/^[A-Z0-9_-]{2,50}$/.test(id) || !name || password.length < 6) {
      toast('Isi ID valid, nama, dan password minimal 6 karakter.');
      return;
    }

    const btn = $('#addUserForm button[type=submit]');
    if (btn) btn.disabled = true;

    try {
      console.log('[AbsenIn] Mengirim data anggota ke Vercel:', id);

      const created = await createMemberAccount({
        userId: id,
        name,
        kelas,
        password
      });

      console.log('[AbsenIn] Akun berhasil dibuat:', created);

      toast('Akun anggota berhasil dibuat di Authentication dan Firestore.');
      $('#addUserForm').reset();

      setTimeout(() => location.reload(), 700);
    } catch (err) {
      console.error('[AbsenIn] Gagal membuat akun:', err);
      toast('Gagal membuat akun: ' + (err.code || err.message || 'Periksa koneksi.'));
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  $('#bulkMemberImport')?.addEventListener('click',async()=>{
    const raw=$('#bulkMemberCsv')?.value.trim();
    if(!raw){toast('Tempel daftar anggota terlebih dahulu.');return}
    const rows=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const results=[];
    const button=$('#bulkMemberImport');
    button.disabled=true;
    for(let i=0;i<rows.length;i++){
      const parts=rows[i].split(',').map(x=>x.trim());
      if(i===0&&parts[0]?.toUpperCase()==='ID')continue;
      const [idRaw,name,kelas='Anggota Robotik']=parts;
      const id=(idRaw||'').toUpperCase();
      if(!/^[A-Z0-9_-]{2,50}$/.test(id)||!name){results.push({id:idRaw||'',status:'FORMAT SALAH'});continue}
      const password=makeTempPassword();
      let created=null;
      try{
        created=await createMemberAccount({userId:id,name,kelas,password});
        results.push({id,nama:name,email:created.email,password,status:'BERHASIL'})
      }catch(err){
        results.push({id,nama:name,status:err.code==='auth/email-already-in-use'?'EMAIL SUDAH ADA':err.message||'GAGAL'})
      }finally{}
    }
    const csv=['ID,NAMA,EMAIL,PASSWORD_AWAL,STATUS',...results.map(x=>[x.id,x.nama||'',x.email||'',x.password||'',x.status].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','))].join('\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='absenin-akun-anggota.csv';a.click();URL.revokeObjectURL(url);
    $('#bulkResult').textContent=`Selesai: ${results.filter(x=>x.status==='BERHASIL').length} berhasil dari ${results.length}. File CSV berisi password awal sudah diunduh; simpan dan bagikan secara pribadi.`;
    button.disabled=false;
  });

  $('#exportCsv')?.addEventListener('click',exportCSV);
}
function monthRecap(users,logs,izin,ym,actDays=[]){
  const daySet=new Set(logs.filter(x=>String(x.date||'').startsWith(ym)&&String(x.date)>=LAUNCH_DATE&&isKamis(x.date)).map(x=>x.date));
  actDays.forEach(d=>{if(String(d).startsWith(ym)&&String(d)>=LAUNCH_DATE&&isKamis(d))daySet.add(d)});
  const days=[...daySet].sort();
  const rows=users.map(u=>{
    let h=0,t=0,iz=0;const seen=new Set();
    logs.filter(x=>x.user_id===u.id&&daySet.has(x.date)).forEach(x=>{if(seen.has(x.date))return;seen.add(x.date);if(x.status==='Telat')t++;else h++});
    izin.filter(x=>x.user_id===u.id&&x.status==='Disetujui'&&daySet.has(x.date)).forEach(x=>{if(!seen.has(x.date)){seen.add(x.date);iz++}});
    const alpa=days.length-seen.size;
    const pct=days.length?Math.round((h+t)/days.length*100):0;
    const pts=h*10+t*5-alpa*5;
    return {id:u.id,name:u.name,h,t,iz,alpa,pct,pts};
  });
  return {days,rows};
}
function monthChartSvg(users,logs,izin,actDays){
  const ms=prevMonths(6),vals=ms.map(m=>{const r=monthRecap(users,logs,izin,m,actDays);return r.days.length&&r.rows.length?Math.round(r.rows.reduce((s,x)=>s+x.pct,0)/r.rows.length):0});
  const W=340,H=170,pad=26,bw=34,gap=(W-2*pad-6*bw)/5;
  const bars=vals.map((v,i)=>{const x=pad+i*(bw+gap),h=Math.round((H-60)*v/100),y=H-30-h;return `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="6" fill="#f59b22"/><text x="${x+bw/2}" y="${y-6}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${v}%</text><text x="${x+bw/2}" y="${H-12}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".65">${monthLabel(ms[i]).slice(0,3)}</text>`}).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Rata-rata kehadiran 6 bulan terakhir">${bars}</svg>`;
}
function renderMonthRecap(users,logs,izin,actDays=[]){
  const body=$('#monthRows'),inp=$('#monthPick');if(!body||!inp)return null;
  if(!inp.value)inp.value=todayKey().slice(0,7);
  const r=monthRecap(users,logs,izin,inp.value,actDays);
  const info=$('#monthInfo');if(info)info.textContent=r.days.length?`${r.days.length} hari kegiatan di bulan ini.`:'Belum ada hari kegiatan di bulan ini.';
  body.innerHTML=r.rows.map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${x.h}</td><td>${x.t}</td><td>${x.iz}</td><td>${x.alpa}</td><td><b>${x.pct}%</b></td><td>${x.pts}</td></tr>`).join('')||'<tr><td colspan="7" class="muted">Belum ada anggota.</td></tr>';
  const lb=$('#leaderRows');
  if(lb){const top=[...r.rows].sort((p,q)=>q.pts-p.pts||p.name.localeCompare(q.name)).slice(0,10);lb.innerHTML=top.length&&r.days.length?top.map((x,i)=>`<tr><td><b>${i+1}</b></td><td>${escapeHtml(x.name)}</td><td>${x.h+x.t} hadir · ${x.alpa} alpa</td><td><b>${x.pts}</b></td></tr>`).join(''):'<tr><td colspan="4" class="muted">Belum ada data bulan ini.</td></tr>'}
  const cb=$('#chartBox');if(cb)cb.innerHTML=monthChartSvg(users,logs,izin,actDays);
  return r;
}
function renderRecap(users,logs,izin,outs,sess){
  const body=$('#recapRows');if(!body)return;
  const today=todayKey();
  const sod=new Date();sod.setHours(0,0,0,0);
  const n=wibMin();
  const devGroups={};logs.filter(x=>x.date===today&&x.device_id).forEach(x=>{(devGroups[x.device_id]=devGroups[x.device_id]||new Set()).add(x.name||x.user_id)});
  const sessToday=sess&&sess.date===today;
  const closed=!!sessToday&&(sess.active===false||(Number.isFinite(sess.closeMin)&&n>sess.closeMin));
  body.innerHTML=users.map(u=>{
    const a=logs.find(x=>x.date===today&&x.user_id===u.id);
    const iz=izin.find(x=>x.date===today&&x.user_id===u.id);
    const out=outs.filter(x=>x.user_id===u.id&&x.action_type==='OUT_OF_RADIUS'&&(x.timestamp?.toMillis?.()||0)>=sod.getTime()).sort((p,q)=>(q.timestamp?.toMillis?.()||0)-(p.timestamp?.toMillis?.()||0))[0];
    let st='Belum absen',cls='',note='';
    if(a){st=a.status||'Hadir';cls=st==='Telat'?'':'green';note=`${a.time||''}${a.distance_m!=null?` · ${a.distance_m} m dari titik`:''}`}
    else if(iz&&iz.status==='Disetujui'){st='Izin';note=iz.reason||''}
    else if(iz&&iz.status==='Menunggu'){st='Izin (menunggu)';note=iz.reason||''}
    else if(closed){st='Alpa';cls='red'}
    if(a?.device_id&&devGroups[a.device_id]?.size>1){const others=[...devGroups[a.device_id]].filter(nm=>nm!==(a.name||u.name));note+=(note?' · ':'')+'<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg> Perangkat sama dengan '+others.join(', ')}
    if(out)note+=(note?' · ':'')+`Coba absen di luar area (${out.coords_data?.distance_m??'?'} m)`;
    return `<tr><td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.id)}</td><td><span class="pill ${cls}">${escapeHtml(st)}</span></td><td class="muted">${escapeHtml(note)}</td></tr>`;
  }).join('')||'<tr><td colspan="4" class="muted">Belum ada anggota.</td></tr>';
}
function renderIzin(izin=[]){
  const body=$('#izinAdminRows');if(!body)return;
  const sorted=izin.slice().sort((a,b)=>(b.created_at?.toMillis?.()||0)-(a.created_at?.toMillis?.()||0));
  body.innerHTML=sorted.map(x=>`<tr><td>${escapeHtml(x.nama||'')}</td><td>${escapeHtml(x.date||'')}</td><td>${escapeHtml(x.reason||'')}<div class="muted">${escapeHtml(x.detail||'')}</div></td><td><span class="pill ${x.status==='Disetujui'?'green':x.status==='Ditolak'?'red':''}">${escapeHtml(x.status||'Menunggu')}</span></td><td>${x.status==='Menunggu'?`<button class="btn small" data-izin-id="${x.docId}" data-izin-status="Disetujui">Setujui</button> <button class="btn small ghost" data-izin-id="${x.docId}" data-izin-status="Ditolak">Tolak</button>`:'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="muted">Belum ada pengajuan izin.</td></tr>';
  body.querySelectorAll('[data-izin-id]').forEach(btn=>btn.addEventListener('click',async()=>{btn.disabled=true;try{await updateDoc(doc(db,'leave_requests',btn.dataset.izinId),{status:btn.dataset.izinStatus,reviewed_at:serverTimestamp(),reviewed_by:user()?.id||''});syncIzin(btn.dataset.izinId);audit('IZIN_'+String(btn.dataset.izinStatus).toUpperCase(),btn.dataset.izinId,'');if(btn.dataset.izinStatus==='Disetujui')window.successBurst?.();{const it=sorted.find(i=>i.docId===btn.dataset.izinId);if(it&&it.user_id){const ok=btn.dataset.izinStatus==='Disetujui';sendNotification({audience:'user',userId:it.user_id,title:ok?'Izin disetujui':'Izin ditolak',body:`Pengajuan izinmu tanggal ${it.date||''} ${ok?'disetujui':'ditolak'} pengurus.`,url:'./dashboard-siswa.html#izin',kind:'izin'}).catch(e=>console.warn('notif izin',e))}}toast('Status izin diperbarui: '+btn.dataset.izinStatus);const fresh=await fsList('leave_requests');renderIzin(fresh);$('#pendingCount').textContent=fresh.filter(x=>x.status==='Menunggu').length}catch(e){console.error(e);toast('Gagal memperbarui izin: '+(e.message||''));btn.disabled=false}}));
}
/*SIGNUP-START*/
function signupHtml(rows){
  const pend=rows.filter(r=>r.status==='MENUNGGU');
  if(!pend.length)return{html:'<p class="muted" style="font-size:13px">Tidak ada permintaan yang menunggu.</p>',count:0};
  const html=pend.map(r=>{
    const t=r.created_at&&r.created_at.toDate?r.created_at.toDate().toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'-';
    const wa='https://wa.me/'+encodeURIComponent(String(r.whatsapp||'').replace(/\D/g,''))+'?text='+encodeURIComponent('Halo '+String(r.nama||'')+', permintaan akun AbsenIn kamu sudah kami terima.');
    const mk='tambah-anggota.html?nama='+encodeURIComponent(r.nama||'')+'&kelas='+encodeURIComponent(r.kelas||'');
    return `<div class="ann-item" style="margin-bottom:10px"><b>${escapeHtml(r.nama)}</b><div class="muted" style="font-size:13px">${escapeHtml(r.kelas)} · ${escapeHtml(r.whatsapp)} · ${escapeHtml(t)}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><a class="btn small" href="${mk}">Buat akun</a><a class="btn small ghost" href="${wa}" target="_blank" rel="noopener">Chat WA</a><button class="btn small ghost" type="button" data-sgn="DISETUJUI" data-id="${escapeHtml(r.docId)}" data-nm="${escapeHtml(r.nama)}">Tandai selesai</button><button class="btn small ghost" type="button" data-sgn="DITOLAK" data-id="${escapeHtml(r.docId)}" data-nm="${escapeHtml(r.nama)}">Tolak</button></div></div>`;
  }).join('');
  return{html,count:pend.length};
}
/*SIGNUP-END*/
async function initSignups(){
  const list=$('#signupList');if(!list)return;
  const note=$('#signupNote');
  const load=async()=>{
    list.innerHTML='<p class="muted" style="font-size:13px">Memuat…</p>';
    try{
      const snap=await getDocs(query(collection(db,'signup_requests'),orderBy('created_at','desc'),limit(50)));
      const r=signupHtml(snap.docs.map(d=>({docId:d.id,...d.data()})));
      list.innerHTML=r.html;if(note)note.textContent=r.count?`${r.count} permintaan menunggu.`:'';
      const bn=$('#akunBanner');if(bn){bn.hidden=!r.count;const bc=$('#akunCount');if(bc)bc.textContent=String(r.count);}
    }catch(e){console.warn('signup',e);list.innerHTML='<p class="muted" style="font-size:13px">Belum bisa membaca permintaan. Pastikan firestore.rules terbaru sudah di-publish.</p>'}
  };
  list.addEventListener('click',async ev=>{
    const b=ev.target.closest('button[data-sgn]');if(!b)return;
    b.disabled=true;
    try{
      await updateDoc(doc(db,'signup_requests',b.dataset.id),{status:b.dataset.sgn,reviewed_by:user()?.id||'',reviewed_at:serverTimestamp()});
      audit('PERMINTAAN_'+b.dataset.sgn,b.dataset.id,b.dataset.nm||'');
      toast(b.dataset.sgn==='DITOLAK'?'Permintaan ditolak.':'Ditandai selesai.');load();
    }catch(e){console.error(e);b.disabled=false;toast('Gagal memperbarui: '+(e.message||''))}
  });
  $('#signupReload')?.addEventListener('click',load);
  $('#akunOpen')?.addEventListener('click',()=>window.openSettings?.('akun'));
  load();
}
/*PERIOD-START*/
// Laporan periode bebas (dari tanggal sampai tanggal). Aturan hitung SAMA dengan monthRecap, supaya angkanya konsisten.
const sinceOf = u => { const c = u && u.created_at; const d = c && c.toDate ? c.toDate() : null; return d ? d.toLocaleDateString('en-CA') : ''; };
function periodRecap(users, logs, izin, from, to, actDays = []) {
  const inR = d => !!d && d >= from && d <= to && d >= LAUNCH_DATE && isKamis(d);
  const daySet = new Set(logs.filter(x => inR(x.date)).map(x => x.date));
  actDays.forEach(d => { if (inR(String(d))) daySet.add(String(d)); });
  const days = [...daySet].sort();
  const rows = users.map(u => {
    let h = 0, t = 0, iz = 0; const seen = new Set();
    logs.filter(x => x.user_id === u.id && daySet.has(x.date)).forEach(x => { if (seen.has(x.date)) return; seen.add(x.date); if (x.status === 'Telat') t++; else h++; });
    izin.filter(x => x.user_id === u.id && x.status === 'Disetujui' && daySet.has(x.date)).forEach(x => { if (!seen.has(x.date)) { seen.add(x.date); iz++; } });
    const alpa = days.length - seen.size, pct = days.length ? Math.round((h + t) / days.length * 100) : 0;
    return { id: u.id, name: u.name, h, t, iz, alpa, pct, since: sinceOf(u) };
  });
  const avg = rows.length && days.length ? Math.round(rows.reduce((s, r) => s + r.pct, 0) / rows.length) : 0;
  const low = days.length ? rows.filter(r => r.pct < 70).sort((a, b) => a.pct - b.pct || a.name.localeCompare(b.name)) : [];
  const tot = rows.reduce((o, r) => ({ h: o.h + r.h, t: o.t + r.t, iz: o.iz + r.iz, alpa: o.alpa + r.alpa }), { h: 0, t: 0, iz: 0, alpa: 0 });
  const joined = rows.filter(r => r.since && r.since > from && r.since <= to), notYet = rows.filter(r => r.since && r.since > to);
  return { days, rows, avg, low, tot, joined, notYet };
}
// Rincian satu anggota per hari kegiatan
function memberDays(id, days, logs, izin) {
  return days.map(d => {
    const a = logs.find(x => x.user_id === id && x.date === d);
    if (a) return { date: d, status: a.status === 'Telat' ? 'Telat' : 'Hadir', time: a.time || '' };
    const z = izin.find(x => x.user_id === id && x.date === d && x.status === 'Disetujui');
    return z ? { date: d, status: 'Izin', time: '' } : { date: d, status: 'Alpa', time: '' };
  });
}
// sep=',' untuk Google Sheets; sep=';' untuk Excel dengan pengaturan regional Indonesia
function periodCsv(r, sep = ',') {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
  return '\ufeff' + [['Nama', 'ID', 'Hadir', 'Telat', 'Izin', 'Alpa', 'Kehadiran (%)', 'Bergabung'].map(q).join(sep), ...r.rows.map(x => [x.name, x.id, x.h, x.t, x.iz, x.alpa, x.pct, x.since].map(q).join(sep))].join('\n');
}
function periodText(label, r) {
  const low = r.low.slice(0, 8).map(x => `${x.name} (${x.pct}%)`).join(', ');
  return `Rekap kehadiran Robotik\nPeriode: ${label}\nHari kegiatan: ${r.days.length}\nRata-rata kehadiran: ${r.avg}%\nTotal telat: ${r.tot.t} | izin: ${r.tot.iz} | alpa: ${r.tot.alpa}\n` + (r.low.length ? `Perlu perhatian (di bawah 70%): ${low}${r.low.length > 8 ? ` dan ${r.low.length - 8} lainnya` : ''}` : (r.days.length ? 'Semua anggota di atas 70%.' : 'Belum ada hari kegiatan pada periode ini.'));
}
// Catatan tentang kelengkapan data; hanya tampil kalau memang berlaku
function periodNotes(r, from, cutoff) {
  const n = [];
  if (!r.days.length) n.push('Belum ada hari kegiatan pada periode ini. Hari kegiatan dihitung dari tanggal yang punya catatan absensi atau sesi yang pernah dibuka.');
  if (from < cutoff) n.push(`Data absensi hanya dimuat sejak ${cutoff}. Bagian periode sebelum tanggal itu tidak lengkap.`);
  if (r.joined.length) n.push(`${r.joined.length} anggota bergabung di tengah periode. Hari sebelum bergabung tetap dihitung alpa, sama seperti rekap bulanan.`);
  if (r.notYet.length) n.push(`${r.notYet.length} anggota baru bergabung setelah periode ini berakhir dan tampil dengan alpa penuh, sama seperti rekap bulanan.`);
  return n;
}
/*PERIOD-END*/
/*PERIODUI-START*/
function initPeriodReport(get) {
  const rows = $('#rpRows'); if (!rows) return;
  const role = String(user()?.role || '').toLowerCase();
  if (role !== 'pengurus' && role !== 'sekretaris') { $('#rpCard')?.remove(); return; } // hanya pengurus dan sekretaris
  const from = $('#rpFrom'), to = $('#rpTo'), sort = $('#rpSort'), detail = $('#rpDetail');
  const iso = d => d.toLocaleDateString('en-CA'), today = todayKey(), cutoff = cutoffDate();
  const win = $('#rpWindow'); if (win) win.textContent = `Data absensi dimuat sejak ${cutoff}.`;
  const label = () => { const f = d => new Date(d + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); return `${f(from.value)} - ${f(to.value)}`; };
  const preset = p => {
    const n = new Date(); let a = new Date(n.getFullYear(), n.getMonth(), 1), b = n;
    if (p === 'prev') { a = new Date(n.getFullYear(), n.getMonth() - 1, 1); b = new Date(n.getFullYear(), n.getMonth(), 0); }
    else if (p === '3m') a = new Date(n.getFullYear(), n.getMonth() - 2, 1);
    else if (p === 'all') { from.value = cutoff; to.value = today; return; }
    from.value = iso(a); to.value = iso(b);
  };
  let cur = null, open = null;
  const draw = () => {
    detail.innerHTML = ''; open = null;
    if (!from.value || !to.value || from.value > to.value) {
      cur = null; rows.innerHTML = ''; $('#rpStats').innerHTML = '';
      $('#rpNote').textContent = !from.value || !to.value ? 'Isi tanggal awal dan tanggal akhir.' : 'Tanggal awal harus sebelum atau sama dengan tanggal akhir.'; return;
    }
    const { users, logs, izin, actDays } = get();
    cur = periodRecap(users, logs, izin, from.value, to.value, actDays);
    $('#rpStats').innerHTML = [['HARI KEGIATAN', cur.days.length], ['RATA-RATA HADIR', cur.avg + '%'], ['PERLU PERHATIAN', cur.low.length]].map(([l, v]) => `<div class="stat"><div class="label">${l}</div><div class="num">${v}</div></div>`).join('');
    const notes = periodNotes(cur, from.value, cutoff);
    $('#rpNote').innerHTML = (cur.days.length ? `<span>Total telat ${cur.tot.t}, izin ${cur.tot.iz}, alpa ${cur.tot.alpa}. Perlu perhatian = kehadiran di bawah 70%.</span>` : '') + notes.map(x => `<span style="display:block;margin-top:4px">${escapeHtml(x)}</span>`).join('');
    const m = sort.value, arr = [...cur.rows].sort((a, b) => m === 'name' ? a.name.localeCompare(b.name) : m === 'high' ? b.pct - a.pct || a.name.localeCompare(b.name) : a.pct - b.pct || a.name.localeCompare(b.name));
    const baru = x => x.since && x.since > from.value && x.since <= to.value ? ` <small class="muted">bergabung ${escapeHtml(new Date(x.since + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }))}</small>` : '';
    rows.innerHTML = arr.map(x => `<tr class="rp-row" data-uid="${escapeHtml(x.id)}" tabindex="0" role="button" aria-label="Rincian ${escapeHtml(x.name)}"><td>${escapeHtml(x.name)}${baru(x)}</td><td>${x.h}</td><td>${x.t}</td><td>${x.iz}</td><td>${x.alpa}</td><td><b class="${cur.days.length && x.pct < 70 ? 'rp-low' : ''}">${x.pct}%</b></td></tr>`).join('') || '<tr><td colspan="6" class="muted">Belum ada anggota aktif.</td></tr>';
  };
  const show = uid => {
    if (!cur) return;
    if (open === uid) { detail.innerHTML = ''; open = null; rows.querySelectorAll('.rp-row').forEach(r => r.classList.remove('on')); return; }
    open = uid; const { users, logs, izin } = get(), u = users.find(x => x.id === uid); if (!u) return;
    const list = memberDays(uid, cur.days, logs, izin), sum = cur.rows.find(x => x.id === uid);
    const fmt = d => new Date(d + 'T00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
    detail.innerHTML = `<div class="ann-item" style="margin-top:12px"><b>Rincian: ${escapeHtml(u.name)}</b>` + (sum ? `<div class="muted" style="font-size:13px;margin:2px 0 6px">Hadir ${sum.h}, telat ${sum.t}, izin ${sum.iz}, alpa ${sum.alpa} (${sum.pct}%)</div>` : '') + (list.length ? list.map(x => `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px dashed var(--line)"><span>${escapeHtml(fmt(x.date))}</span><span><span class="pill ${x.status === 'Hadir' ? 'green' : x.status === 'Alpa' ? 'red' : ''}">${x.status}</span> <span class="muted">${escapeHtml(x.time)}</span></span></div>`).join('') : '<p class="muted" style="font-size:13px">Belum ada hari kegiatan pada periode ini.</p>') + '</div>';
    rows.querySelectorAll('.rp-row').forEach(r => r.classList.toggle('on', r.dataset.uid === uid));
  };
  const download = sep => {
    if (!cur) return toast('Pilih periode yang valid dulu.');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([periodCsv(cur, sep)], { type: 'text/csv;charset=utf-8' }));
    link.download = `laporan-${from.value}_${to.value}${sep === ';' ? '-excel' : ''}.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    audit('EKSPOR_REKAP', 'periode', `${from.value} s/d ${to.value}`);
  };
  $('#rpPresets').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) { preset(b.dataset.p); draw(); } });
  from.addEventListener('change', draw); to.addEventListener('change', draw); sort.addEventListener('change', draw);
  rows.addEventListener('click', e => { const r = e.target.closest('.rp-row'); if (r) show(r.dataset.uid); });
  rows.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('rp-row')) { e.preventDefault(); show(e.target.dataset.uid); } });
  $('#rpCopy').addEventListener('click', async () => {
    if (!cur) return toast('Pilih periode yang valid dulu.');
    try { await navigator.clipboard.writeText(periodText(label(), cur)); toast('Ringkasan disalin. Tinggal tempel di WhatsApp.'); } catch { toast('Gagal menyalin.'); }
  });
  $('#rpCsv').addEventListener('click', () => download(','));
  $('#rpCsvX')?.addEventListener('click', () => download(';'));
  preset('month'); draw();
}
/*PERIODUI-END*/
/*STAFF-START*/
function staffHtml(rows, meId) {
  const staff = rows.filter(r => ['PENGURUS', 'SEKRETARIS'].includes(String(r.role || '').toUpperCase()))
    .sort((a, b) => (String(a.role).toUpperCase() === 'PENGURUS' ? 0 : 1) - (String(b.role).toUpperCase() === 'PENGURUS' ? 0 : 1) || String(a.nama || '').localeCompare(String(b.nama || '')));
  if (!staff.length) return '<p class="muted" style="font-size:13px">Belum ada data.</p>';
  return staff.map(r => {
    const off = String(r.status || 'AKTIF').toUpperCase() === 'NONAKTIF', me = r.user_id === meId;
    const role = String(r.role).toUpperCase() === 'PENGURUS' ? 'Pengurus' : 'Sekretaris';
    return `<div class="ann-item" style="margin-bottom:10px"><b>${escapeHtml(r.nama || r.user_id)}</b> <span class="pill ${off ? 'red' : 'green'}">${off ? 'Nonaktif' : 'Aktif'}</span>
      <div class="muted" style="font-size:13px">${escapeHtml(r.user_id)} · ${role}${me ? ' · akunmu' : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><input class="input" style="flex:1;min-width:150px" maxlength="40" placeholder="Jabatan" aria-label="Jabatan ${escapeHtml(r.nama || r.user_id)}" data-jab="${escapeHtml(r.docId)}" value="${escapeHtml(r.jabatan || '')}">
      <button type="button" class="btn small ghost" data-savejab="${escapeHtml(r.docId)}" data-uid="${escapeHtml(r.user_id)}">Simpan jabatan</button>
      <button type="button" class="btn small ghost" data-st="${off ? 'AKTIF' : 'NONAKTIF'}" data-uid="${escapeHtml(r.user_id)}" ${me && !off ? 'disabled' : ''}>${off ? 'Aktifkan' : 'Nonaktifkan'}</button></div></div>`;
  }).join('');
}
/*STAFF-END*/
function initStaff(){
  const list=$('#staffList');if(!list)return;
  const meId=user()?.id||'';
  const load=async()=>{
    list.innerHTML='<p class="muted" style="font-size:13px">Memuat…</p>';
    try{list.innerHTML=staffHtml(await fsList('users',[where('role','in',['PENGURUS','SEKRETARIS'])]),meId)}
    catch(e){console.warn('staff',e);list.innerHTML='<p class="muted" style="font-size:13px">Belum bisa memuat daftar. Pastikan firestore.rules terbaru sudah di-publish.</p>'}
  };
  let armed=null;
  list.addEventListener('click',async ev=>{
    const sj=ev.target.closest('button[data-savejab]');
    if(sj){
      const inp=list.querySelector(`input[data-jab="${CSS.escape(sj.dataset.savejab)}"]`),v=(inp?.value||'').trim().slice(0,40);
      sj.disabled=true;
      try{await updateDoc(doc(db,'users',sj.dataset.savejab),{jabatan:v});audit('UBAH_JABATAN',sj.dataset.uid,v);toast('Jabatan disimpan.')}
      catch(e){toast('Gagal menyimpan jabatan: '+(e.message||''))}
      sj.disabled=false;return;
    }
    const st=ev.target.closest('button[data-st]');if(!st)return;
    if(st.dataset.st==='NONAKTIF'&&armed!==st.dataset.uid){armed=st.dataset.uid;st.textContent='Tekan lagi untuk menonaktifkan';setTimeout(()=>{if(armed===st.dataset.uid){armed=null;st.textContent='Nonaktifkan'}},4000);return}
    armed=null;st.disabled=true;
    try{await setAccountStatus({userId:st.dataset.uid,status:st.dataset.st});toast(st.dataset.st==='NONAKTIF'?'Akun dinonaktifkan.':'Akun diaktifkan.');load()}
    catch(e){toast(e.message||'Gagal mengubah status.');st.disabled=false}
  });
  $('#staffReload')?.addEventListener('click',load);
  load();
}
function initPwForce(){
  const b=$('#pwForceBtn'),o=$('#pwForceOut');if(!b)return;
  const label='Wajibkan semua siswa ganti password';let armed=0;
  b.addEventListener('click',async()=>{
    if(!armed){armed=1;b.textContent='Tekan lagi untuk konfirmasi';setTimeout(()=>{armed=0;b.textContent=label},4000);return}
    armed=0;b.disabled=true;b.textContent=label;
    try{
      const snap=await getDocs(query(collection(db,'users'),where('role','==','SISWA')));
      let n=0;
      for(const d of snap.docs){if(d.data().must_change_password===true)continue;await updateDoc(d.ref,{must_change_password:true});n++;if(o)o.textContent='Memproses… '+n}
      audit('WAJIB_GANTI_PASSWORD','semua siswa',n+' akun');
      if(o)o.textContent=`Selesai: ${n} siswa wajib membuat password baru saat masuk berikutnya.`;toast('Selesai.');
    }catch(e){console.error(e);if(o)o.textContent='Gagal: '+(e.message||'')}
    b.disabled=false;
  });
}
function initRestore(){
  const file=$('#restoreFile'),check=$('#restoreCheck'),apply=$('#restoreApply'),out=$('#restoreOut');
  if(!file||!check||!apply||!out)return;
  let data=null,ready=0;
  const say=t=>{out.textContent=t};
  const total=d=>Object.values(d).reduce((a,x)=>a+(Array.isArray(x)?x.length:0),0);
  const parts=d=>{const list=[];for(const[n,arr]of Object.entries(d))if(Array.isArray(arr))for(const x of arr)list.push([n,x]);const res=[];for(let i=0;i<list.length;i+=250){const c={};for(const[n,x]of list.slice(i,i+250))(c[n]=c[n]||[]).push(x);res.push(c)}return res};
  const run=async dry=>{
    const sum={created:0,skipped:0,invalid:0,ignored:0};
    for(const c of parts(data)){const r=await restoreBackup({collections:c,dryRun:dry});for(const k of Object.keys(sum))sum[k]+=r.summary[k]||0}
    return sum;
  };
  file.addEventListener('change',async()=>{
    data=null;ready=0;check.disabled=true;apply.disabled=true;
    const f=file.files[0];if(!f)return;
    if(f.size>5*1024*1024){say('File terlalu besar (maks 5 MB).');return}
    try{
      const j=JSON.parse(await f.text());
      if(j.app!=='AbsenIn'||!j.data||typeof j.data!=='object')throw new Error('bukan cadangan AbsenIn');
      data=j.data;check.disabled=false;
      say(`File dibaca: ${total(data)} dokumen (dibuat ${j.dibuat?new Date(j.dibuat).toLocaleDateString('id-ID'):'-'}). Tekan "Periksa file" untuk melihat apa yang akan dipulihkan.`);
    }catch(e){say('File tidak valid: '+(e.message||'bukan JSON cadangan AbsenIn')+'.')}
  });
  check.addEventListener('click',async()=>{
    if(!data)return;check.disabled=true;apply.disabled=true;say('Memeriksa…');
    try{
      const s=await run(true);ready=s.created;
      say(`Akan dibuat: ${s.created} dokumen. Dilewati karena sudah ada: ${s.skipped}. Tidak valid: ${s.invalid}. Diabaikan (anggota dan data sistem): ${s.ignored}.`);
      apply.disabled=!s.created;
    }catch(e){say('Gagal memeriksa: '+(e.message||''))}
    check.disabled=false;
  });
  apply.addEventListener('click',async()=>{
    if(!data||!ready)return;
    if(!confirm(`Pulihkan ${ready} dokumen yang hilang? Data yang sudah ada tidak diubah.`))return;
    check.disabled=true;apply.disabled=true;say('Memulihkan…');
    try{
      const s=await run(false);ready=0;
      say(`Selesai. Dibuat: ${s.created}. Dilewati: ${s.skipped}. Tidak valid: ${s.invalid}.`);toast('Pemulihan selesai.');
    }catch(e){say('Gagal memulihkan: '+(e.message||'')+' Sebagian data mungkin sudah terpulihkan; periksa lagi file yang sama.')}
    check.disabled=false;
  });
}
/*AUDIT-START*/
const AUDIT_LABEL={SESI_BUKA:'Buka sesi',SESI_TUTUP:'Tutup sesi',ABSEN_MANUAL:'Absen manual',IZIN_DISETUJUI:'Izin disetujui',IZIN_DITOLAK:'Izin ditolak',KAS_IURAN:'Ubah iuran kas',KAS_BAYAR:'Catat kas',UBAH_NAMA:'Ubah nama',STATUS_AKUN:'Status akun',PENGUMUMAN_TERBIT:'Pengumuman terbit',PENGUMUMAN_HAPUS:'Pengumuman dihapus',BACKUP:'Backup data',RESTORE:'Pulihkan backup',NOTIF_KIRIM:'Kirim notifikasi',WAJIB_GANTI_PASSWORD:'Wajib ganti password',UBAH_JABATAN:'Ubah jabatan',EKSPOR_REKAP:'Ekspor rekap',PERMINTAAN_DISETUJUI:'Permintaan akun selesai',PERMINTAAN_DITOLAK:'Permintaan akun ditolak',BUAT_AKUN:'Buat akun',RESET_PASSWORD:'Reset password'};
const AUDIT_GROUP={sesi:['SESI_'],absen:['ABSEN_'],izin:['IZIN_'],kas:['KAS_'],akun:['UBAH_NAMA','STATUS_AKUN','BUAT_AKUN','RESET_PASSWORD','PERMINTAAN_','WAJIB_GANTI_','UBAH_JABATAN'],lain:['PENGUMUMAN_','BACKUP','RESTORE','NOTIF_','EKSPOR_']};
function auditHtml(rows,filter){
  const keep=filter&&AUDIT_GROUP[filter]?rows.filter(r=>AUDIT_GROUP[filter].some(p=>String(r.action||'').startsWith(p))):rows;
  if(!keep.length)return{html:'<tr><td colspan="4">Belum ada catatan.</td></tr>',count:0};
  const html=keep.map(r=>{
    const t=r.created_at&&r.created_at.toDate?r.created_at.toDate().toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'-';
    const role=r.actor_role==='SEKRETARIS'?'Sekretaris':r.actor_role==='PENGURUS'?'Pengurus':String(r.actor_role||'');
    const detail=[r.target,r.detail].filter(Boolean).join(' · ');
    return `<tr><td>${escapeHtml(t)}</td><td>${escapeHtml(r.actor_id||'-')}<br><small class="muted">${escapeHtml(role)}</small></td><td>${escapeHtml(AUDIT_LABEL[r.action]||r.action||'-')}</td><td>${escapeHtml(detail||'-')}</td></tr>`;
  }).join('');
  return{html,count:keep.length};
}
/*AUDIT-END*/
let auditRows=[];
async function initAudit(){
  const body=$('#auditBody');if(!body)return;
  const note=$('#auditNote'),sel=$('#auditFilter');
  const draw=()=>{const r=auditHtml(auditRows,sel?.value||'');body.innerHTML=r.html;if(note)note.textContent=auditRows.length?`Menampilkan ${r.count} dari ${auditRows.length} catatan terbaru.`:'';};
  const load=async()=>{
    body.innerHTML='<tr><td colspan="4">Memuat…</td></tr>';
    try{
      const snap=await getDocs(query(collection(db,'audit_logs'),orderBy('created_at','desc'),limit(100)));
      auditRows=snap.docs.map(d=>d.data());draw();
    }catch(e){
      console.warn('audit',e);
      body.innerHTML='<tr><td colspan="4">Belum bisa membaca riwayat. Pastikan firestore.rules terbaru sudah di-publish.</td></tr>';
    }
  };
  sel?.addEventListener('change',draw);
  $('#auditReload')?.addEventListener('click',load);
  load();
}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderKas(users=[],pays=[],fee=0){
  const sel=$('#kasUser'),rows=$('#kasRows'),mEl=$('#kasMonth');
  if(mEl&&!mEl.value)mEl.value=todayKey().slice(0,7);
  const ym=mEl?.value||todayKey().slice(0,7);
  const fi=$('#kasFee');if(fi&&document.activeElement!==fi)fi.value=fee||'';
  const am=$('#kasAmount');if(am&&!am.value&&fee)am.value=fee;
  const keep=sel?.value;
  const opts=users.map(x=>`<option value="${escapeHtml(x.id)}">${escapeHtml(nameLabel(users,x))}</option>`).join('');
  if(sel){sel.innerHTML=opts;if(keep)sel.value=keep}
  ['#manUser','#pwUser'].forEach(q=>{const el=$(q);if(el){const k=el.value;el.innerHTML=opts;if(k)el.value=k}});
  const md=$('#manDate');if(md&&!md.value)md.value=todayKey();
  const cur=pays.filter(x=>x.month===ym);let total=0,lunas=0;
  if(rows)rows.innerHTML=users.map(x=>{const k=cur.find(y=>y.user_id===x.id);const ok=k?.status==='Lunas';if(ok){total+=Number(k.amount||0);lunas++}return `<tr><td>${escapeHtml(x.name)}</td><td>${escapeHtml(x.id)}</td><td><span class="pill ${ok?'green':'red'}">${escapeHtml(k?.status||'Belum bayar')}</span></td><td>${k?rupiah(k.amount):'—'}</td></tr>`}).join('')||'<tr><td colspan="4" class="muted">Belum ada anggota.</td></tr>';
  const tt=$('#kasTotal');if(tt)tt.textContent=`${monthLabel(ym)}: ${lunas} dari ${users.length} anggota lunas · terkumpul ${rupiah(total)}`;
}
function annDaysTag(date){if(!date)return {n:9999,tag:''};const n=Math.round((new Date(date+'T00:00:00')-new Date(todayKey()+'T00:00:00'))/864e5);return {n,tag:n>0?`H-${n}`:n===0?'Hari ini':'Sudah lewat'}}
function annStatus(x){
  const today=todayKey();
  if(x.publish_on && x.publish_on>today) return `<span class="pill">Terjadwal · tayang ${escapeHtml(x.publish_on)}</span>`;
  if(x.publish_on && x.pushed===false) return `<span class="pill">Tayang · notif menunggu</span>`;
  return `<span class="pill green">Tayang</span>`;
}
function renderAnnAdmin(list){
  const el=$('#annRows');if(!el)return;
  el.innerHTML=list.length?list.map(x=>`<tr><td><span class="pill">${escapeHtml(x.type||'Pengumuman')}</span></td><td>${escapeHtml(x.title||'')}<div class="muted" style="font-size:12px">${escapeHtml(x.body||'')}</div></td><td>${escapeHtml(x.date||'—')}<div style="margin-top:4px">${annStatus(x)}</div></td><td><button class="btn ghost small" type="button" data-resend-ann="${escapeHtml(x.docId)}" style="margin-right:6px">Kirim ulang</button><button type="button" class="btn small ghost" data-del-ann="${escapeHtml(x.docId)}">Hapus</button></td></tr>`).join(''):'<tr><td colspan="4" class="muted">Belum ada pengumuman.</td></tr>';
}
function bindAnnouncements(anns){
  renderAnnAdmin(anns);
  $('#annForm')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const type=$('#annType').value,title=($('#annTitle').value||'').trim().slice(0,80),body=($('#annBody').value||'').trim().slice(0,400),date=$('#annDate').value||'';
    if(title.length<2){toast('Judul minimal 2 huruf.');return}
    const btn=$('#annForm button[type=submit]');if(btn)btn.disabled=true;
    try{const publish_on=$('#annPublish')?.value||'';const ref=await addDoc(collection(db,'announcements'),{type,title,body,date,...(publish_on?{publish_on,pushed:false}:{}),created_at:serverTimestamp(),by:user()?.name||''});audit('PENGUMUMAN_TERBIT',ref.id,title);if($('#annPush')?.checked){sendNotification({title:type+': '+title,body:body||'Buka AbsenIn untuk melihat detailnya.',url:'./dashboard-siswa.html',audience:'all',kind:'pengumuman'}).then(r=>toast(`Notifikasi terkirim ke ${r.sent} dari ${r.devices} perangkat.`)).catch(e=>toast('Pengumuman terbit, notifikasi gagal: '+(e.message||'')))};anns.unshift({docId:ref.id,type,title,body,date});renderAnnAdmin(anns);$('#annForm').reset();toast('Pengumuman diterbitkan.')}
    catch(err){console.error(err);toast('Gagal menerbitkan: '+(err.message||'Periksa Firestore Rules.'))}
    finally{if(btn)btn.disabled=false}
  });
  $('#annRows')?.addEventListener('click',async e=>{
    const r=e.target.closest('[data-resend-ann]');if(!r)return;
    const x=anns.find(y=>y.docId===r.dataset.resendAnn);if(!x){toast('Pengumuman tidak ditemukan.');return}
    if(!confirm('Kirim ulang notifikasi untuk pengumuman ini ke semua anggota?'))return;
    r.disabled=true;
    try{
      const res=await sendNotification({title:(x.type||'Pengumuman')+': '+(x.title||''),body:x.body||'Buka AbsenIn untuk melihat detailnya.',url:'./dashboard-siswa.html',audience:'all',kind:'pengumuman'});
      audit('PENGUMUMAN_KIRIM_ULANG',x.docId,x.title||'');
      toast(`Notifikasi terkirim ke ${res.sent} dari ${res.devices} perangkat.`);
    }catch(err){console.error(err);toast('Gagal kirim ulang: '+(err.message||''))}
    finally{r.disabled=false}
  });
  $('#annRows')?.addEventListener('click',async e=>{
    const b=e.target.closest('[data-del-ann]');if(!b)return;
    if(!confirm('Hapus pengumuman ini?'))return;
    try{await deleteDoc(doc(db,'announcements',b.dataset.delAnn));audit('PENGUMUMAN_HAPUS',b.dataset.delAnn,'');const i=anns.findIndex(x=>x.docId===b.dataset.delAnn);if(i>=0)anns.splice(i,1);renderAnnAdmin(anns);toast('Dihapus.')}
    catch(err){console.error(err);toast('Gagal menghapus: '+(err.message||''))}
  });
}
function renderAnnStudent(list){
  const el=$('#annList');if(!el)return;
  const items=list.map(x=>({...x,...annDaysTag(x.date)}));
  const up=items.filter(x=>x.date&&x.n>=0).sort((p,q)=>p.n-q.n);
  const rest=items.filter(x=>!(x.date&&x.n>=0)).sort((p,q)=>(q.created_at?.toMillis?.()||0)-(p.created_at?.toMillis?.()||0));
  const all=[...up,...rest].slice(0,8);
  el.innerHTML=all.length?all.map(x=>`<div class="ann-item"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="pill">${escapeHtml(x.type||'Pengumuman')}</span>${x.date&&x.n>=0?`<span class="pill green">${x.tag}</span>`:''}<b>${escapeHtml(x.title||'')}</b></div>${x.date?`<div class="muted" style="font-size:12px;margin-top:4px">${escapeHtml(x.date)}</div>`:''}${x.body?`<div class="muted" style="font-size:13px;margin-top:4px">${escapeHtml(x.body)}</div>`:''}</div>`).join(''):'<p class="muted" style="margin:0">Belum ada pengumuman.</p>';
}
async function mulaiKegiatanBaru(){
  const hari=todayKey();
  if(!confirm('Mulai kegiatan baru dari '+hari+'?\nData lama tidak dihapus, hanya tidak dihitung di beranda dan rekap sejak tanggal ini.'))return;
  try{
    await setDoc(doc(db,'kegiatan_config','main'),{mulai:hari,updated_at:serverTimestamp()});
    await audit('MULAI_KEGIATAN','',hari);
    toast('Kegiatan baru dimulai dari '+hari);
    setTimeout(()=>location.reload(),800);
  }catch(e){console.error(e);toast('Gagal memulai kegiatan baru: '+(e.message||''))}
}

async function backupAll(){
  try{
    toast('Menyiapkan cadangan...');
    const names=['users','attendances','leave_requests','kas_payments','kas_config','activity_days','announcements','projects','logbook','team_roster','inventory','loans'];
    const out={app:'AbsenIn',dibuat:new Date().toISOString(),data:{}};
    for(const n of names){out.data[n]=(await fsList(n).catch(()=>[])).map(x=>{const y={...x};if(n==='users')delete y.avatar_url;return y})}
    const json=JSON.stringify(out,(k,v)=>v&&typeof v.toMillis==='function'?new Date(v.toMillis()).toISOString():v,2);
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));link.download='absenin-cadangan-'+todayKey()+'.json';link.click();audit('BACKUP','','');setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    toast('Cadangan diunduh.');
  }catch(e){console.error(e);toast('Gagal membuat cadangan: '+(e.message||''))}
}
function printMonth(users,logs,izin,actDays){
  const ym=$('#monthPick')?.value||todayKey().slice(0,7);
  const r=monthRecap(users,logs,izin,ym,actDays);
  const w=window.open('','_blank');if(!w){toast('Pop-up diblokir. Izinkan pop-up lalu coba lagi.');return}
  const rows=r.rows.map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${escapeHtml(x.id)}</td><td>${x.h}</td><td>${x.t}</td><td>${x.iz}</td><td>${x.alpa}</td><td>${x.pct}%</td><td>${x.pts}</td></tr>`).join('');
  const detail=logs.filter(x=>String(x.date||'').startsWith(ym)).sort((a,b)=>(String(a.date)+String(a.time||'')).localeCompare(String(b.date)+String(b.time||'')));
  const dRows=detail.map(x=>`<tr><td>${escapeHtml(x.date||'')}</td><td>${escapeHtml(x.time||'')}</td><td>${escapeHtml(x.nama||'')}</td><td>${escapeHtml(x.user_id||'')}</td><td>${escapeHtml(x.status||'')}</td><td>${escapeHtml(x.method||'')}</td><td>${x.distance_m??''}</td><td>${escapeHtml(x.note||'')}</td></tr>`).join('');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Rekap ${ym}</title><style>body{font:14px system-ui,sans-serif;padding:24px;color:#111}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left}th{background:#f1f1f1}small{color:#666}</style><h2>Rekap kehadiran eskul Robotik — ${monthLabel(ym)}</h2><p>${r.days.length} hari kegiatan</p><table><thead><tr><th>Nama</th><th>ID</th><th>Hadir</th><th>Telat</th><th>Izin</th><th>Alpa</th><th>%</th><th>Poin</th></tr></thead><tbody>${rows}</tbody></table><h3>Detail absen</h3><table><thead><tr><th>Tanggal</th><th>Jam</th><th>Nama</th><th>ID</th><th>Status</th><th>Metode</th><th>Jarak (m)</th><th>Catatan</th></tr></thead><tbody>${dRows}</tbody></table><p><small>Dicetak ${new Date().toLocaleString('id-ID')} dari AbsenIn. Poin: Hadir +10, Telat +5, Alpa -5.</small></p><script>onload=function(){setTimeout(function(){print()},300)}<\/script>`);
  w.document.close();
}
function bindManual(getUsers){
  $('#manForm')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const id=$('#manUser').value,st=$('#manStatus').value,date=$('#manDate').value||todayKey();
    const m=getUsers().find(x=>x.id===id);
    if(!m){toast('Pilih anggota dulu.');return}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){toast('Tanggal tidak valid.');return}
    const btn=$('#manForm button[type=submit]');if(btn)btn.disabled=true;
    try{
      const docId=`${id}_${date}`.replace(/[^A-Za-z0-9_-]/g,'_');
      const w=new Date(Date.now()+7*3600000);
      const time=String(w.getUTCHours()).padStart(2,'0')+':'+String(w.getUTCMinutes()).padStart(2,'0');
      await setDoc(doc(db,'attendances',docId),{user_id:id,nama:m.name,session_id:'manual',date,time,method:'Manual',status:st,note:($('#manNote')?.value||'').trim().slice(0,120),created_at:serverTimestamp()});syncKehadiran(docId);audit('ABSEN_MANUAL',id,date+' · '+st);
      toast('Absen manual disimpan.');setTimeout(()=>location.reload(),700);
    }catch(err){console.error(err);toast('Gagal menyimpan absen manual: '+(err.message||'Periksa Firestore Rules.'))}
    finally{if(btn)btn.disabled=false}
  });

}
async function openSession(){
  const lat=Number($('#sessionLat').value),lng=Number($('#sessionLng').value),radius=Math.round(Number($('#sessionRadius')?.value||100));
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){toast('Pilih lokasi di peta atau tekan Pakai lokasi saya.');return}
  if(!Number.isFinite(radius)||radius<20||radius>500){toast('Radius harus 20 sampai 500 meter.');return}
  const oIn=$('#sessionOpen')?.value||'',tIn=$('#sessionOnTime')?.value||'',cIn=$('#sessionClose')?.value||'';
  const timeFields={};
  if(oIn||tIn||cIn){
    const o=toMin(oIn),t=toMin(tIn),c=toMin(cIn);
    if(o==null||t==null||c==null){toast('Isi ketiga jam (dibuka, batas tepat waktu, ditutup) atau kosongkan semuanya.');return}
    if(!(o<=t&&t<=c)){toast('Urutan jam harus: dibuka ≤ batas tepat waktu ≤ ditutup.');return}
    if(c<=wibMin()){toast('Jam ditutup sudah lewat hari ini. Atur jam yang masih ke depan.');return}
    Object.assign(timeFields,{openMin:o,onTimeMin:t,closeMin:c});
  }
  try{localStorage.setItem('absenin_jam',JSON.stringify([oIn,tIn,cIn]))}catch{}
  const win=window.open('verifikasi.html','_blank');
  try{
    const now=Date.now(),token=crypto.randomUUID();
    await setDoc(doc(db,'session_secrets','current'),{token,tokenExpiresAt:Timestamp.fromMillis(now+30000),updatedAt:serverTimestamp()});
    await setDoc(doc(db,'sessions','current'),{sessionId:'current',lat,lng,radius,...timeFields,date:todayKey(),active:true,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});sendNotification({title:'Sesi absen dibuka',body:'Buka AbsenIn dan lakukan absen sekarang.',url:'./dashboard-siswa.html',audience:'all',kind:'sesi'}).catch(()=>{});audit('SESI_BUKA','current','radius '+radius+' m');
  try{await setDoc(doc(db,'activity_days',todayKey()),{date:todayKey(),opened_at:serverTimestamp(),by:auth.currentUser?.uid||''},{merge:true})}catch(e){console.warn('hari kegiatan',e)}
    toast('Sesi QR online aktif.');
    if(!win) toast('Izinkan pop-up untuk membuka layar QR.');
  }catch(e){if(win)win.close();console.error(e);toast('Gagal membuka sesi: '+(e.message||'Periksa Firestore Rules.'))}
}
let stopSessionListener=null,qrRotateTimer=null,sessionRotationBusy=false;
function tv(){
  initTheme();$('#tvDate').textContent=dateLabel();
  $('#refreshSession')?.addEventListener('click',rotate);
  $('#closeSession')?.addEventListener('click',closeSession);
  let pub=null,sec=null;const paint=()=>{if(!pub){drawQR(null);return}drawQR({...pub,...(sec||{})})};
  stopSessionListener=onSnapshot(doc(db,'sessions','current'),snap=>{pub=snap.exists()?snap.data():null;paint()},err=>{console.error(err);toast('Tidak bisa membaca sesi Firestore: '+err.message)});
  onSnapshot(doc(db,'session_secrets','current'),snap=>{sec=snap.exists()?snap.data():null;paint()},err=>console.warn('token sesi',err));
  const qi=$('#qrImage');if(qi){qi.setAttribute('draggable','false');qi.addEventListener('contextmenu',e=>e.preventDefault())}
  qrRotateTimer=setInterval(()=>tickQr(window.currentQrSession),1000);
}
let autoClosing=false;
function tickQr(s){
  if(!s||!s.active)return;
  const cd=$('#countdown'),st=$('#qrStatus');
  const exp=s.tokenExpiresAt?.toMillis?.()||0;
  if(cd)cd.textContent=Math.max(0,Math.ceil((exp-Date.now())/1000))+' dtk';
  if(Number.isFinite(s.closeMin)){
    const n=wibMin();
    if(n>s.closeMin){
      if(!autoClosing){autoClosing=true;closeSession().finally(()=>{autoClosing=false})}
      return;
    }
    if(st)st.textContent=n<s.openMin?`Absen dibuka pukul ${hm(s.openMin)} WIB`:`Sesi online · ditutup otomatis ${hm(s.closeMin)} WIB`;
  }
  if(exp<=Date.now())rotate();
}
async function rotate(){
  if(sessionRotationBusy)return;sessionRotationBusy=true;
  try{
    const ref=doc(db,'sessions','current'),snap=await getDoc(ref);
    if(!snap.exists()||!snap.data().active){toast('Belum ada sesi aktif. Buka sesi dari dashboard pengurus.');return}
    const s=snap.data(),token=crypto.randomUUID();
    await setDoc(doc(db,'session_secrets','current'),{token,tokenExpiresAt:Timestamp.fromMillis(Date.now()+30000),updatedAt:serverTimestamp()});
  }catch(e){console.error(e);toast('Gagal memperbarui token: '+e.message)}finally{sessionRotationBusy=false}
}
async function closeSession(){
  try{await updateDoc(doc(db,'sessions','current'),{active:false,closedAt:serverTimestamp()});await setDoc(doc(db,'session_secrets','current'),{token:'',tokenExpiresAt:Timestamp.fromMillis(0),updatedAt:serverTimestamp()});audit('SESI_TUTUP','current','');toast('Sesi QR ditutup untuk semua perangkat.')}catch(e){console.error(e);toast('Gagal menutup sesi: '+e.message)}
}
function showSessionLoc(s){
  const la=$('#tvLat'),lo=$('#tvLng'),ra=$('#tvRad');
  if(!s||!Number.isFinite(s.lat)||!Number.isFinite(s.lng)){if(la)la.value='';if(lo)lo.value='';if(ra)ra.value='';return}
  if(la)la.value=s.lat.toFixed(6);if(lo)lo.value=s.lng.toFixed(6);if(ra)ra.value=(Number.isFinite(s.radius)?s.radius:50)+' meter';
}
function drawQR(s){
  window.currentQrSession=s;
  try{showSessionLoc(s)}catch(e){console.warn('lokasi',e)}
  const img=$('#qrImage'),status=$('#qrStatus');
  if(!s||!s.active||!s.token){img.removeAttribute('src');status.textContent='Sesi ditutup';$('#countdown').textContent='—';return}
  const expires=s.tokenExpiresAt?.toMillis?.()||0;
  const payload=encodeURIComponent(JSON.stringify({sessionId:'current',token:s.token}));
  try{img.src=window.AbsenQR.svgDataUrl(decodeURIComponent(payload))}
  catch(e){console.error('QR gagal dibuat',e);img.removeAttribute('src');status.textContent='QR gagal dibuat. Muat ulang halaman.';return}
  status.textContent=expires>Date.now()?'Sesi online · token berganti':'Memperbarui token…';
  $('#countdown').textContent=Math.max(0,Math.ceil((expires-Date.now())/1000))+' dtk';
}

async function exportCSV(){
  try{
    toast('Menyiapkan CSV...');
    const att=await fsList('attendances'),izin=await fsList('leave_requests');
    const rows=[];
    att.forEach(x=>rows.push({date:x.date||'',id:x.user_id||'',name:x.nama||'',time:x.time||'',status:x.status||'Hadir',method:x.method||'QR',dist:x.distance_m??'',acc:x.gps_accuracy??'',note:x.note||'',dev:(x.device_id||'').slice(0,8)}));
    izin.filter(x=>x.status==='Disetujui').forEach(x=>rows.push({date:x.date||'',id:x.user_id||'',name:x.nama||'',time:'',status:'Izin',method:'Izin',dist:'',acc:'',note:x.reason||''}));
    rows.sort((p,q)=>String(q.date).localeCompare(String(p.date))||String(p.name).localeCompare(String(q.name)));
    const q=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
    const head=['Tanggal','ID','Nama','Waktu','Status','Metode','Jarak (m)','Akurasi GPS (m)','Keterangan','Perangkat'];
    const csv='\ufeff'+[head.map(q).join(','),...rows.map(r=>[r.date,r.id,r.name,r.time,r.status,r.method,r.dist,r.acc,r.note,r.dev||''].map(q).join(','))].join('\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    link.download='rekap-absensi-'+todayKey()+'.csv';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    toast(rows.length?`CSV siap: ${rows.length} baris.`:'CSV diunduh, tapi belum ada data absensi.');
  }catch(e){console.error(e);toast('Gagal membuat CSV: '+(e.message||''))}
}
function publishRanks(users,logs,izin,actDays){
  try{
    const ym=todayKey().slice(0,7);
    const r=monthRecap(users,logs,izin,ym,actDays);
    if(!r.days.length||!r.rows.length)return;
    const rows=r.rows.map(x=>({id:x.id,pts:x.pts}));
    const ranked=rows.map(x=>({...x,rank:1+rows.filter(y=>y.pts>x.pts).length}));
    const sig=ym+JSON.stringify(ranked.map(x=>[x.id,x.rank,x.pts]));
    if(localStorage.getItem('absenin_rank_sig')===sig)return;
    Promise.all(ranked.map(x=>setDoc(doc(db,'rank_snapshot',`${x.id}_${ym}`),{user_id:x.id,month:ym,rank:x.rank,total:ranked.length,pts:x.pts,updated_at:serverTimestamp()})))
      .then(()=>{try{localStorage.setItem('absenin_rank_sig',sig)}catch{}}).catch(e=>console.warn('peringkat',e));
  }catch(e){console.warn(e)}
}
/*BADGE-START*/
// Lencana: yang didapat (aturan sama dengan sebelumnya) dan yang belum, lengkap dengan syarat dan kemajuan
function badgeList({ days, rec, streak, logbook }) {
  const earned = [], locked = [], att = rec.h + rec.t;
  if (days >= 2 && rec.pct === 100) earned.push(['<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg> Rajin 100%', 'green']);
  else locked.push({ title: 'Rajin 100%', need: 'Hadir di semua hari kegiatan bulan ini (minimal 2 hari kegiatan).', progress: days < 2 ? `${days} dari 2 hari kegiatan` : `${att} dari ${days} hari` });
  if (att >= 3 && rec.t === 0) earned.push(['<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg> Tanpa telat', 'green']);
  else locked.push({ title: 'Tanpa telat', need: 'Hadir minimal 3 kali bulan ini tanpa pernah telat.', progress: rec.t > 0 ? `${rec.t} kali telat bulan ini` : `${att} dari 3 kehadiran` });
  if (streak >= 10) earned.push(['<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg> Streak 10', 'green']);
  else {
    if (streak >= 5) earned.push(['<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg> Streak 5', 'green']);
    else locked.push({ title: 'Streak 5', need: 'Hadir 5 hari kegiatan berturut-turut. Izin yang disetujui tidak memutus.', progress: `${streak} dari 5` });
    locked.push({ title: 'Streak 10', need: 'Hadir 10 hari kegiatan berturut-turut.', progress: `${streak} dari 10` });
  }
  if (logbook >= 3) earned.push(['<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg> Rajin logbook', 'green']);
  else locked.push({ title: 'Rajin logbook', need: 'Tulis logbook proyek minimal 3 kali.', progress: `${logbook} dari 3` });
  if (rec.pts >= 50) earned.push(['<svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg> 50+ poin', 'green']);
  else locked.push({ title: '50+ poin', need: 'Kumpulkan 50 poin bulan ini (hadir +10, telat +5, alpa -5).', progress: `${rec.pts} dari 50` });
  return { earned, locked };
}
/*BADGE-END*/
/*MYCSV-START*/
// Riwayat absensi sendiri untuk diunduh (BOM UTF-8; sel berawalan = + - @ dinetralkan)
function myHistoryCsv(logs) {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
  const rows = [...logs].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.time || '').localeCompare(String(a.time || '')));
  return '\ufeff' + [['Tanggal', 'Waktu', 'Status', 'Metode'].map(q).join(','), ...rows.map(x => [x.date, x.time, x.status || 'Hadir', x.method || 'QR'].map(q).join(','))].join('\n');
}
function bindHistoryCsv(mc, u, logs) {
  if (!mc) return;
  mc._logs = logs; mc._uid = String(u.id || 'saya').replace(/[^A-Za-z0-9_-]/g, '');
  if (mc.dataset.bound) return;
  mc.dataset.bound = '1';
  mc.addEventListener('click', () => {
    if (!mc._logs.length) { toast('Belum ada riwayat untuk diunduh.'); return; }
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([myHistoryCsv(mc._logs)], { type: 'text/csv;charset=utf-8' }));
    link.download = 'riwayat-absen-' + mc._uid + '-' + todayKey() + '.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  });
}
/*MYCSV-END*/
async function renderStudentExtras(u,logs,mine){
  const today=todayKey(),ym=today.slice(0,7);
  const [sessSnap,ad,rankSnap,rosterSnap,projs,loansMine,logbookMine]=await Promise.all([
    getDoc(doc(db,'sessions','current')).catch(()=>null),
    fsList('activity_days').catch(()=>[]),
    getDoc(doc(db,'rank_snapshot',`${u.id}_${ym}`)).catch(()=>null),
    getDoc(doc(db,'team_roster',u.id)).catch(()=>null),
    fsList('projects').catch(()=>[]),
    fsList('loans',[where('user_id','==',u.id)]).catch(()=>[]),
    fsList('logbook',[where('user_id','==',u.id)]).catch(()=>[])
  ]);
  const sess=sessSnap?.exists?.()?sessSnap.data():null;
  const actDays=ad.map(x=>x.date||x.docId);
  const me=[{id:u.id,name:u.name}];
  const openNow=()=>!!sess&&sess.date===today&&sess.active!==false&&(!Number.isFinite(sess.closeMin)||wibMin()<=sess.closeMin);
  const days4=actDays.filter(d=>!(d===today&&openNow()));
  const rec=monthRecap(me,logs,mine,ym,days4).rows[0]||{h:0,t:0,iz:0,alpa:0,pct:0,pts:0};
  const days=monthRecap(me,logs,mine,ym,days4).days;

  // 1 & 8: ringkasan bulan ini + peringkat
  const sg=$('#sumGrid');
  if(sg){
    const tile=(n,l,c='')=>`<div class="sum-tile ${c}"><b>${n}</b><span>${l}</span></div>`;
    sg.innerHTML=tile(rec.h,'Hadir','c-hadir')+tile(rec.t,'Telat','c-telat')+tile(rec.iz,'Izin','c-izin')+tile(rec.alpa,'Alpa','c-alpa')+tile(rec.pct+'%','Kehadiran')+tile(rec.pts,'Poin');
    const rk=$('#rankText');
    if(rk){const d=rankSnap?.exists?.()?rankSnap.data():null;rk.textContent=d?`Peringkat ${d.rank} dari ${d.total} anggota bulan ini`:'Peringkat belum tersedia (diperbarui saat pengurus membuka dashboard).'}
    const mt=$('#sumMonth');if(mt)mt.textContent=`${monthLabel(ym)} · ${days.length} hari kegiatan`;
  }

  // target kehadiran 80% (di bawah kalender bawaan "Kehadiranku bulan ini")
  {
    const tg=$('#calTarget');
    if(tg){const att=rec.h+rec.t,tot=days.length,need=Math.ceil(tot*0.8)-att;tg.textContent=!tot?'Belum ada hari kegiatan bulan ini.':need>0?`Target 80%: hadir ${need} kali lagi dari kegiatan yang sudah berjalan.`:'Target kehadiran 80% bulan ini sudah tercapai.'}
  }

  // 2: status sesi hari ini
  const todayLog=logs.find(x=>x.date===today);
  const renderSess=()=>{
    const el=$('#sessInfo');if(!el)return;
    let t,cls='';
    if(!sess||sess.date!==today){t='Belum ada sesi absen hari ini.'}
    else if(sess.active===false){t='Sesi hari ini sudah ditutup.'}
    else if(Number.isFinite(sess.closeMin)){
      const n=wibMin();
      if(n<sess.openMin)t=`Absen dibuka pukul ${hm(sess.openMin)} WIB.`;
      else if(n>sess.closeMin)t=`Absen ditutup pukul ${hm(sess.closeMin)} WIB.`;
      else{t=`Sedang berlangsung · tepat waktu sampai ${hm(sess.onTimeMin)}, ditutup ${hm(sess.closeMin)} WIB.`;cls='green'}
    }else{t='Sesi absen sedang berlangsung.';cls='green'}
    el.innerHTML=`<span class="pill ${cls}">${escapeHtml(t)}</span>`;
    const me2=$('#sessMine');if(me2)me2.textContent=todayLog?`Kamu sudah tercatat ${todayLog.status||'Hadir'} pukul ${todayLog.time||'-'}.`:(sess&&sess.date===today&&sess.active!==false?'Kamu belum absen hari ini.':'');
  };
  renderSess();setInterval(renderSess,30000);
  $('#sessDist')?.addEventListener('click',async()=>{
    const out=$('#sessDistOut');if(!out)return;
    if(!sess||!Number.isFinite(sess.lat)){out.textContent='Belum ada titik lokasi sesi.';return}
    out.textContent='Membaca lokasi...';
    try{const p=await getFreshPosition();const d=distance(p.coords.latitude,p.coords.longitude,sess.lat,sess.lng);const r=Number.isFinite(sess.radius)?sess.radius:50;out.textContent=`Kamu ±${Math.round(d)} m dari titik absen (batas ${r} m) · ${d<=r?'di dalam area':'di luar area'}. Akurasi GPS ±${Math.round(p.coords.accuracy)} m.`}
    catch{out.textContent='Lokasi tidak bisa dibaca. Aktifkan GPS dan izinkan lokasi.'}
  });

  // 3: grafik
  const cm=$('#chartMe');if(cm)cm.innerHTML=monthChartSvg(me,logs,mine,days4);

  // 4: streak
  const attended=new Set(logs.map(x=>x.date)),izinOk=new Set(mine.filter(x=>x.status==='Disetujui').map(x=>x.date));
  const desc=[...new Set([...days4,...attended])].filter(d=>d<=today).sort().reverse();
  let streak=0;for(const d of desc){if(attended.has(d))streak++;else if(izinOk.has(d))continue;else break}
  const st=$('#streakNum');if(st)st.textContent=streak;

  // 5: kalender
  const cb=$('#calBox');
  if(cb){
    const [Y,M]=ym.split('-').map(Number),first=new Date(Y,M-1,1),dim=new Date(Y,M,0).getDate(),off=(first.getDay()+6)%7;
    const byDate={};logs.forEach(x=>{byDate[x.date]=x.status==='Telat'?'telat':'hadir'});
    const actSet=new Set(days4);
    let h=['Sn','Sl','Rb','Km','Jm','Sb','Mg'].map(x=>`<b>${x}</b>`).join('')+'<i></i>'.repeat(off);
    for(let d=1;d<=dim;d++){
      const key=`${ym}-${String(d).padStart(2,'0')}`;let c='';
      if(byDate[key])c='c-'+byDate[key];else if(izinOk.has(key))c='c-izin';else if(actSet.has(key)&&key<today&&key>=LAUNCH_DATE)c='c-alpa';
      if(key===today)c+=' c-today';
      h+=`<span class="cal-day ${c}">${d}</span>`;
    }
    cb.innerHTML=h;
  }

  // 6: lencana (didapat dan belum didapat)
  const bd=$('#badges');
  if(bd){
    const bl=badgeList({days:days.length,rec,streak,logbook:logbookMine.length});
    bd.innerHTML=bl.earned.length?bl.earned.map(([t,c])=>`<span class="pill ${c}">${t}</span>`).join(' '):'<span class="muted" style="font-size:13px">Belum ada lencana. Hadir tepat waktu dan catat logbook untuk mendapatkannya.</span>';
    const bk=$('#badgesLocked');
    if(bk)bk.innerHTML=bl.locked.length?'<div class="eyebrow" style="margin:0 0 6px">BELUM DIDAPAT</div>'+bl.locked.map(x=>`<div class="ann-item" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${escapeHtml(x.title)}</b><span class="pill">${escapeHtml(x.progress)}</span></div><div class="muted" style="font-size:13px">${escapeHtml(x.need)}</div></div>`).join(''):'<p class="muted" style="font-size:13px;margin:0">Semua lencana sudah kamu dapatkan.</p>';
  }
  // unduh riwayat absensi sendiri
  bindHistoryCsv($('#myCsv'),u,logs);

  // 7: tim, proyek, pinjaman
  const tc=$('#teamCard');
  if(tc){
    const tim=rosterSnap?.exists?.()?rosterSnap.data().tim:null;
    const pr=[...projs].sort((p,q)=>String(p.name).localeCompare(String(q.name))).slice(0,3).map(p=>{const pg=Math.max(0,Math.min(100,Number(p.progress)||0));return `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${escapeHtml(p.name)}</b><span class="pill ${pg>=100?'green':''}">${pg}%</span></div><div class="bar"><i style="width:${pg}%"></i></div></div>`}).join('');
    const act=loansMine.filter(x=>['Diajukan','Dipinjam'].includes(x.status)).map(x=>{const late=x.status==='Dipinjam'&&x.due&&x.due<today;return `<div class="log">${escapeHtml(x.item_name)} × ${Number(x.qty)||1} · kembali ${escapeHtml(x.due||'-')} <span class="pill ${late?'red':''}">${late?'Terlambat':escapeHtml(x.status)}</span></div>`}).join('');
    tc.innerHTML=`<p style="margin:0 0 4px"><span class="muted">Timku:</span> <b>${tim?escapeHtml(tim):'belum ditentukan'}</b></p>${pr||'<p class="muted" style="font-size:13px;margin:8px 0 0">Belum ada proyek.</p>'}${act?`<div style="margin-top:12px"><span class="muted" style="font-size:12px">PINJAMAN BERJALAN</span>${act}</div>`:''}<a class="btn small" style="margin-top:12px;display:inline-block" href="robotik.html">Buka Robotik →</a>`;
  }
}
async function robotik(){
  seed();
  const u=requireUser('siswa');if(!u)return;
  bindCommon();
  try{await auth.authStateReady()}catch{}
  let me=null;try{me=await loadProfile(auth.currentUser.uid)}catch(e){console.error(e)}
  if(!me){toast('Gagal memuat profil. Login ulang.');return}
  const staff=me.role==='pengurus'||me.role==='sekretaris';
  document.body.classList.toggle('is-staff',staff);
  const back=$('#backLink');if(back)back.href=homeFor(me.role);
  const esc=escapeHtml,today=todayKey();
  const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||('item-'+Date.now());
  const tsOf=x=>x.created_at?.toMillis?.()||0;
  let projects=[],logs=[],roster=[],inv=[],loans=[],members=[];
  async function load(){
    const cut=new Date(Date.now()-120*864e5).toLocaleDateString('en-CA');
    const [p,l,r,i,ln,us]=await Promise.all([
      fsList('projects'),
      fsList('logbook',[where('date','>=',cut)]),
      fsList('team_roster'),
      fsList('inventory'),
      staff?fsList('loans'):fsList('loans',[where('user_id','==',me.id)]),
      staff?fsList('users'):Promise.resolve([])
    ]);
    projects=p.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    logs=l.sort((a,b)=>tsOf(b)-tsOf(a));roster=r;
    inv=i.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    loans=ln.sort((a,b)=>tsOf(b)-tsOf(a));
    members=us.filter(x=>['SISWA','SEKRETARIS'].includes(String(x.role).toUpperCase())&&String(x.status||'AKTIF').toUpperCase()!=='NONAKTIF').map(x=>({id:x.user_id,name:x.nama||x.name||''}));
  }
  const fail=(e,msg)=>{console.error(e);toast(msg+': '+(e.message||'Periksa Firestore Rules.'))};
  const refresh=async()=>{await load();renderAll()};

  function renderProjects(){
    const el=$('#projList');if(!el)return;
    el.innerHTML=projects.length?projects.map(p=>{
      const pl=logs.filter(x=>x.project_id===p.docId).slice(0,3),pg=Math.max(0,Math.min(100,Number(p.progress)||0));
      return `<div class="card proj"><div class="proj-head"><b>${esc(p.name)}</b><span class="pill ${pg>=100?'green':''}">${pg}%</span></div>${p.desc?`<p class="muted" style="font-size:13px;margin:4px 0 8px">${esc(p.desc)}</p>`:''}<div class="bar"><i style="width:${pg}%"></i></div>${pl.length?pl.map(x=>`<div class="log"><b>${esc(x.nama)}</b> · ${esc(x.date)}<br>${esc(x.text)}</div>`).join(''):'<p class="muted" style="font-size:12px;margin:10px 0 0">Belum ada logbook.</p>'}${staff?`<div style="display:flex;gap:8px;margin-top:12px;align-items:center"><input class="input" type="number" min="0" max="100" value="${pg}" data-prog="${esc(p.docId)}" style="max-width:84px"><button type="button" class="btn small" data-prog-save="${esc(p.docId)}">Simpan %</button><button type="button" class="btn small ghost" data-proj-del="${esc(p.docId)}">Hapus</button></div>`:''}</div>`}).join(''):'<div class="card"><p class="muted" style="margin:0">Belum ada proyek.</p></div>';
    const sel=$('#logProject');if(sel){const k=sel.value;sel.innerHTML=projects.map(p=>`<option value="${esc(p.docId)}">${esc(p.name)}</option>`).join('');if(k)sel.value=k}
  }
  function renderTeam(){
    const el=$('#teamList');if(!el)return;
    const groups={Mekanik:[],Coding:[],Desain:[],'Belum ditentukan':[]};
    roster.forEach(r=>{(groups[r.tim]||groups['Belum ditentukan']).push(r.nama||r.user_id)});
    if(staff)members.filter(m=>!roster.some(r=>r.user_id===m.id)).forEach(m=>groups['Belum ditentukan'].push(m.name));
    el.innerHTML=Object.entries(groups).map(([g,list])=>`<div class="card" style="margin-bottom:12px"><div class="proj-head"><b>${g}</b><span class="pill">${list.length}</span></div>${list.length?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${list.map(n=>`<span class="pill ${n===me.name?'green':''}">${esc(n)}</span>`).join('')}</div>`:'<p class="muted" style="margin:8px 0 0;font-size:13px">Belum ada anggota.</p>'}</div>`).join('');
    const mine=roster.find(r=>r.user_id===me.id);const mt=$('#myTeam');if(mt)mt.textContent=mine?`Timmu: ${mine.tim}`:'Kamu belum masuk tim. Pengurus akan menentukan.';
    const sel=$('#teamUser');if(sel){const k=sel.value;sel.innerHTML=members.map(m=>`<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.id)})</option>`).join('');if(k)sel.value=k}
  }
  const invStatus=x=>{const s=Number(x.stock)||0,m=Number(x.min_stock)||0;return s<=0?['Stok habis','red']:s<=m?['Menipis','']:['Aman','green']};
  function renderInv(){
    const el=$('#invRows');if(!el)return;
    el.innerHTML=inv.length?inv.map(x=>{const [t,c]=invStatus(x);return `<tr><td><b>${esc(x.name)}</b><div class="muted" style="font-size:11px">${esc(x.category||'')}</div></td><td>${Number(x.stock)||0}</td><td><span class="pill ${c}">${t}</span></td>${staff?`<td style="white-space:nowrap"><button type="button" class="btn small ghost" data-inv-edit="${esc(x.docId)}">Ubah</button> <button type="button" class="btn small ghost" data-inv-del="${esc(x.docId)}">×</button></td>`:''}</tr>`}).join(''):'<tr><td colspan="4" class="muted">Belum ada komponen.</td></tr>';
    const sel=$('#loanItem');if(sel){const k=sel.value;const ok=inv.filter(x=>(Number(x.stock)||0)>0);sel.innerHTML=ok.length?ok.map(x=>`<option value="${esc(x.docId)}">${esc(x.name)} (sisa ${Number(x.stock)||0})</option>`).join(''):'<option value="">Tidak ada stok tersedia</option>';if(k)sel.value=k}
  }
  function renderLoans(){
    const el=$('#loanRows');if(!el)return;
    const t=$('#loanTitle');if(t)t.textContent=staff?'Semua peminjaman':'Pinjaman saya';
    const order={Diajukan:0,Dipinjam:1,Dikembalikan:2,Ditolak:3};
    const list=[...loans].sort((a,b)=>(order[a.status]??9)-(order[b.status]??9)||tsOf(b)-tsOf(a));
    el.innerHTML=list.length?list.map(x=>{
      const late=x.status==='Dipinjam'&&x.due&&x.due<today;
      const cls=late||x.status==='Ditolak'?'red':x.status==='Dikembalikan'?'green':'';
      const acts=!staff?'':x.status==='Diajukan'?`<div style="margin-top:6px;display:flex;gap:6px"><button type="button" class="btn small" data-loan-ok="${esc(x.docId)}">Setujui</button><button type="button" class="btn small ghost" data-loan-no="${esc(x.docId)}">Tolak</button></div>`:x.status==='Dipinjam'?`<div style="margin-top:6px"><button type="button" class="btn small" data-loan-back="${esc(x.docId)}">Dikembalikan</button></div>`:'';
      return `<tr><td><b>${esc(x.item_name)}</b> × ${Number(x.qty)||1}<div class="muted" style="font-size:11px">Kembali ${esc(x.due||'—')}${x.note?' · '+esc(x.note):''}</div>${acts}</td><td>${esc(x.nama||x.user_id)}</td><td><span class="pill ${cls}">${late?'Terlambat':esc(x.status)}</span></td></tr>`}).join(''):'<tr><td colspan="3" class="muted">Belum ada peminjaman.</td></tr>';
  }
  function renderAll(){renderProjects();renderTeam();renderInv();renderLoans()}

  // tab
  const showTab=t=>{document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==t);document.querySelectorAll('.rtab').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));try{sessionStorage.setItem('absenin_rtab',t)}catch{}};
  document.querySelectorAll('.rtab').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
  try{showTab(sessionStorage.getItem('absenin_rtab')||'proyek')}catch{showTab('proyek')}

  // form: proyek (pengurus)
  $('#projProg')?.addEventListener('input',e=>{$('#projProgOut').textContent=e.target.value});
  $('#projForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const name=$('#projName').value.trim().slice(0,60);if(name.length<2){toast('Nama proyek minimal 2 huruf.');return}
    try{await addDoc(collection(db,'projects'),{name,desc:($('#projDesc').value||'').trim().slice(0,200),progress:Number($('#projProg').value)||0,created_at:serverTimestamp()});$('#projForm').reset();$('#projProgOut').textContent='0';toast('Proyek ditambahkan.');await refresh()}catch(err){fail(err,'Gagal menambah proyek')}
  });
  $('#projList')?.addEventListener('click',async e=>{
    const sv=e.target.closest('[data-prog-save]'),dl=e.target.closest('[data-proj-del]');
    try{
      if(sv){const id=sv.dataset.progSave,v=Math.max(0,Math.min(100,Math.round(Number(document.querySelector(`[data-prog="${id}"]`).value)||0)));await updateDoc(doc(db,'projects',id),{progress:v});toast('Progres disimpan.');await refresh()}
      if(dl){if(!confirm('Hapus proyek ini? Logbook-nya tetap tersimpan.'))return;await deleteDoc(doc(db,'projects',dl.dataset.projDel));toast('Proyek dihapus.');await refresh()}
    }catch(err){fail(err,'Gagal')}
  });
  // form: logbook (semua)
  $('#logForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const pid=$('#logProject').value,pr=projects.find(p=>p.docId===pid),text=$('#logText').value.trim().slice(0,400);
    if(!pr){toast('Pilih proyek dulu.');return}if(text.length<3){toast('Tulis kegiatan minimal 3 huruf.');return}
    try{await addDoc(collection(db,'logbook'),{project_id:pid,project_name:pr.name,user_id:me.id,nama:me.name,text,date:today,created_at:serverTimestamp()});$('#logText').value='';toast('Logbook tersimpan.');await refresh()}catch(err){fail(err,'Gagal menyimpan logbook')}
  });
  // tim
  $('#teamForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const id=$('#teamUser').value,m=members.find(x=>x.id===id);if(!m){toast('Pilih anggota dulu.');return}
    try{await setDoc(doc(db,'team_roster',id),{user_id:id,nama:m.name,tim:$('#teamRole').value,updated_at:serverTimestamp()});toast('Tim disimpan.');await refresh()}catch(err){fail(err,'Gagal menyimpan tim')}
  });
  // inventaris
  $('#invForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const name=$('#invName').value.trim().slice(0,50);if(name.length<2){toast('Nama komponen minimal 2 huruf.');return}
    const stock=Math.max(0,Math.round(Number($('#invStock').value)||0)),min=Math.max(0,Math.round(Number($('#invMin').value)||0));
    try{await setDoc(doc(db,'inventory',slug(name)),{name,category:$('#invCat').value,stock,min_stock:min,updated_at:serverTimestamp()});$('#invForm').reset();toast('Komponen disimpan.');await refresh()}catch(err){fail(err,'Gagal menyimpan komponen')}
  });
  $('#invRows')?.addEventListener('click',async e=>{
    const ed=e.target.closest('[data-inv-edit]'),dl=e.target.closest('[data-inv-del]');
    try{
      if(ed){const x=inv.find(i=>i.docId===ed.dataset.invEdit);if(x){$('#invName').value=x.name;$('#invCat').value=x.category||'Lainnya';$('#invStock').value=x.stock;$('#invMin').value=x.min_stock;$('#invName').scrollIntoView({block:'center'})}}
      if(dl){if(!confirm('Hapus komponen ini dari inventaris?'))return;await deleteDoc(doc(db,'inventory',dl.dataset.invDel));toast('Komponen dihapus.');await refresh()}
    }catch(err){fail(err,'Gagal')}
  });
  // peminjaman
  const due=$('#loanDue');if(due){due.min=today}
  $('#loanForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const id=$('#loanItem').value,item=inv.find(x=>x.docId===id),qty=Math.round(Number($('#loanQty').value)||0),dd=$('#loanDue').value;
    if(!item){toast('Pilih komponen yang tersedia.');return}
    if(qty<1||qty>(Number(item.stock)||0)){toast(`Jumlah harus 1 sampai ${Number(item.stock)||0}.`);return}
    if(!dd||dd<today){toast('Tanggal kembali tidak valid.');return}
    try{await addDoc(collection(db,'loans'),{item_id:id,item_name:item.name,qty,user_id:me.id,nama:me.name,due:dd,note:($('#loanNote').value||'').trim().slice(0,120),status:'Diajukan',created_at:serverTimestamp()});$('#loanForm').reset();toast('Pengajuan terkirim. Tunggu persetujuan pengurus.');await refresh()}catch(err){fail(err,'Gagal mengajukan')}
  });
  $('#loanRows')?.addEventListener('click',async e=>{
    const ok=e.target.closest('[data-loan-ok]'),no=e.target.closest('[data-loan-no]'),bk=e.target.closest('[data-loan-back]');
    const id=(ok||no||bk)?.dataset?.loanOk||(no||bk)?.dataset?.loanNo||bk?.dataset?.loanBack;if(!id)return;
    const loan=loans.find(x=>x.docId===id);if(!loan)return;
    try{
      if(no){await updateDoc(doc(db,'loans',id),{status:'Ditolak',decided_by:me.name});toast('Pengajuan ditolak.')}
      if(ok||bk){
        await runTransaction(db,async tx=>{
          const ir=doc(db,'inventory',loan.item_id),is=await tx.get(ir);
          if(!is.exists())throw new Error('Komponen sudah dihapus dari inventaris.');
          const stock=Number(is.data().stock)||0,qty=Number(loan.qty)||1;
          if(ok){if(stock<qty)throw new Error(`Stok tidak cukup (sisa ${stock}).`);tx.update(ir,{stock:stock-qty});tx.update(doc(db,'loans',id),{status:'Dipinjam',decided_by:me.name,approved_at:serverTimestamp()})}
          else{tx.update(ir,{stock:stock+qty});tx.update(doc(db,'loans',id),{status:'Dikembalikan',returned_at:serverTimestamp()})}
        });
        toast(ok?'Disetujui, stok dikurangi.':'Dikembalikan, stok ditambah.');
      }
      await refresh();
    }catch(err){fail(err,'Gagal memproses')}
  });

  try{await refresh()}catch(err){fail(err,'Gagal memuat data robotik')}
}
async function secretary(){
  seed();
  const u=requireUser('sekretaris');if(!u)return;
  initSignups();
  bindCommon();
  $('#dateToday').textContent=dateLabel();
  ['#memberCount','#presentCount'].forEach(q=>{const e=$(q);if(e)e.textContent='…'});
  try{await auth.authStateReady()}catch{}
  let users=[],logs=[],izin=[],outs=[],sess=null;
  try{
    users=(await fsList('users')).filter(x=>['SISWA','SEKRETARIS'].includes(String(x.role).toUpperCase())&&String(x.status||'AKTIF').toUpperCase()!=='NONAKTIF').map(x=>({...x,id:x.user_id,name:x.nama||x.name||''}));
    logs=(await fsList('attendances',[where('date','>=',cutoffDate())])).map(x=>({...x,id:x.user_id,name:x.nama,date:x.date||'',time:x.time||'',status:x.status||'Hadir'}));
    izin=await fsList('leave_requests');
    try{outs=await fsList('system_logs')}catch(e){console.warn(e)}
    try{const ss=await getDoc(doc(db,'sessions','current'));if(ss.exists())sess=ss.data()}catch(e){console.warn(e)}
    try{const lk=await getDoc(doc(db,'sessions','lokasi'));if(lk.exists()){const d=lk.data();$('#sessionLat').value=d.lat;$('#sessionLng').value=d.lng;$('#sessionRadius').value=d.radius||100;const t=$('#lokasiInfo');if(t)t.textContent=`Lokasi tetap: ${Number(d.lat).toFixed(5)}, ${Number(d.lng).toFixed(5)} · radius ${d.radius||100} m`}else{const t=$('#lokasiInfo');if(t)t.textContent='Lokasi tetap belum disimpan. Minta pengurus menyimpannya di dashboard pengurus.'}}catch(e){console.warn(e)}
  }catch(e){console.error(e);toast('Gagal memuat data: '+(e.message||''))}
  const annsS=(await fsList('announcements').catch(()=>[])).sort((p,q)=>(q.created_at?.toMillis?.()||0)-(p.created_at?.toMillis?.()||0));
  bindAnnouncements(annsS);
  let actDaysS=[];try{actDaysS=(await fsList('activity_days')).map(x=>x.date||x.docId)}catch(e){console.warn(e)}
  const pc=$('#presentCount');if(pc)pc.textContent=logs.filter(x=>x.date===todayKey()).length;
  const mc=$('#memberCount');if(mc)mc.textContent=users.length;
  try{const j=JSON.parse(localStorage.getItem('absenin_jam')||'null');if(j){['sessionOpen','sessionOnTime','sessionClose'].forEach((id,i)=>{const el=$('#'+id);if(el)el.value=j[i]||''})}}catch{}
  const opts=users.map(x=>`<option value="${escapeHtml(x.id)}">${escapeHtml(nameLabel(users,x))}</option>`).join('');
  const mu=$('#manUser');if(mu)mu.innerHTML=opts;const md=$('#manDate');if(md&&!md.value)md.value=todayKey();
  renderRecap(users,logs,izin,outs,sess);
  initPeriodReport(()=>({users,logs,izin,actDays:actDaysS}));
  $('#openSession')?.addEventListener('click',openSession);
  bindManual(()=>users);
}
function warnDesktopMode(){
  try{
    const small=Math.min(screen.width,screen.height)<=700;
    if(!(small&&navigator.maxTouchPoints>0&&window.innerWidth>=900))return;
    if(sessionStorage.getItem('absenin_desk_ok'))return;
    const b=document.createElement('div');
    b.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:9999;background:#fff4dc;color:#6b4300;border:1px solid #f0c987;border-radius:14px;padding:12px 14px;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px #0003';
    b.innerHTML='Tampilan terlihat kecil karena browser memakai <b>Situs desktop</b>. Buka menu ⋮ Chrome lalu matikan <b>Situs desktop</b>, kemudian muat ulang. <button style="margin-left:8px;border:0;background:#f59b22;color:#fff;border-radius:10px;padding:6px 10px;font-weight:700">Tutup</button>';
    b.querySelector('button').onclick=()=>{sessionStorage.setItem('absenin_desk_ok','1');b.remove()};
    document.body.appendChild(b);
  }catch(e){console.warn(e)}
}
document.addEventListener('DOMContentLoaded',()=>{try{if((navigator.deviceMemory&&navigator.deviceMemory<=3)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))document.documentElement.classList.add('lite')}catch{}seed();warnDesktopMode();const page=document.body.dataset.page;if(page==='secretary')secretary();if(page==='robotik')robotik();if(page==='login')login();if(page==='student')student();if(page==='admin')admin();if(page==='tv')tv()});

window.$=$;
