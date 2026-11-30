// Manajemen tugas (versi pertama): daftar tugas dengan penanggung jawab, tenggat, dan status.
// Semua akun masuk bisa melihat; pengurus/sekretaris menambah dan mengubah status.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, addDoc, updateDoc, query, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
let me = null;
onAuthStateChanged(auth, async u => { if (!u) return; const s = await getDoc(doc(db, "users", u.uid)).catch(() => null); me = s && s.exists() ? { uid: u.uid, ...s.data() } : null; });
const admin = () => me && ["PENGURUS","SEKRETARIS"].includes(String(me.role||"").toUpperCase());
function el(t,c,x){const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n;}
const STATUS=["Belum","Berjalan","Selesai"];
window.tugas = async function () {
  const ov = el("div","pal on dtl"); const card = el("div","pal-card dtl-card");
  card.append(el("div","dtl-label","Tugas"));
  const isi = el("div","dtl-rows"); card.append(isi);
  const tutup = el("button","btn ghost small dtl-close","Tutup"); tutup.type="button";
  card.append(tutup); ov.append(card); document.body.append(ov);
  tutup.addEventListener("click",()=>ov.remove()); ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
  if (admin()) {
    const j=el("input","pal-in"); j.placeholder="Judul tugas"; j.maxLength=80;
    const p=el("input","pal-in"); p.placeholder="Penanggung jawab"; p.maxLength=60;
    const t=el("input","pal-in"); t.type="date";
    const k=el("button","btn small","Tambah tugas"); k.type="button";
    const msg=el("div","muted",""); msg.style.fontSize="13px";
    k.addEventListener("click", async()=>{
      if(!j.value.trim()||!t.value){msg.textContent="Isi judul dan tenggat.";return;}
      k.disabled=true;
      try{ await addDoc(collection(db,"tugas"),{judul:j.value.trim(),penanggung:p.value.trim(),tenggat:t.value,status:"Belum",by:me.nama||"",created_at:serverTimestamp()}); ov.remove(); window.tugas(); }
      catch(e){ msg.textContent="Gagal menyimpan."; k.disabled=false; }
    });
    isi.append(j,p,t,k,msg);
  }
  try{
    const s=await getDocs(query(collection(db,"tugas"),orderBy("tenggat","asc"),limit(40)));
    if(!s.size) isi.append(el("div","dtl-row muted","Belum ada tugas."));
    s.docs.forEach(d=>{
      const a=d.data(); const row=el("div","dtl-row tl-row");
      row.append(el("div","notif-t",a.judul||""), el("div","notif-m",`${a.penanggung||"-"} · ${a.tenggat||""} · ${a.status||""}`));
      if(admin()){
        const b=el("button","btn ghost small",`Ubah ke ${STATUS[(STATUS.indexOf(a.status)+1)%3]}`); b.type="button";
        b.addEventListener("click", async()=>{ const nxt=STATUS[(STATUS.indexOf(a.status)+1)%3]; await updateDoc(doc(db,"tugas",d.id),{status:nxt}); ov.remove(); window.tugas(); });
        row.append(b);
      }
      isi.append(row);
    });
  }catch(e){ isi.append(el("div","dtl-row muted","Data belum bisa dimuat.")); }
};
