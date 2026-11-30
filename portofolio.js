// Portofolio anggota (versi pertama): daftar karya per anggota (judul, deskripsi singkat, tahun).
// Anggota melihat portofolionya sendiri; pengurus/sekretaris memilih anggota lalu menambah karya.
import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getDocs, getDoc, doc, addDoc, query, where, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
let me = null;
onAuthStateChanged(auth, async u => { if (!u) return; const s = await getDoc(doc(db, "users", u.uid)).catch(() => null); me = s && s.exists() ? { uid: u.uid, ...s.data() } : null; });
const admin = () => me && ["PENGURUS","SEKRETARIS"].includes(String(me.role||"").toUpperCase());
function el(t,c,x){const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n;}

async function tampilkan(isi, userId, nama) {
  isi.querySelectorAll(".pf-list").forEach(x => x.remove());
  const daftar = el("div","pf-list dtl-rows");
  isi.append(daftar);
  try {
    const s = await getDocs(query(collection(db,"portofolio"), where("user_id","==",userId), limit(50)));
    if (!s.size) daftar.append(el("div","dtl-row muted","Belum ada karya."));
    s.docs.sort((a,b)=>String(b.data().tahun||"").localeCompare(String(a.data().tahun||""))).forEach(d=>{
      const a=d.data(); const row=el("div","dtl-row tl-row");
      row.append(el("div","notif-t",a.judul||""), el("div","notif-m",`${a.tahun||""}${a.deskripsi ? " · " + a.deskripsi : ""}`));
      daftar.append(row);
    });
  } catch(e) { daftar.append(el("div","dtl-row muted","Data belum bisa dimuat.")); }
}

window.portofolio = async function () {
  const ov = el("div","pal on dtl"); const card = el("div","pal-card dtl-card");
  card.append(el("div","dtl-label","Portofolio"));
  const isi = el("div","dtl-rows"); card.append(isi);
  const tutup = el("button","btn ghost small dtl-close","Tutup"); tutup.type="button";
  card.append(tutup); ov.append(card); document.body.append(ov);
  tutup.addEventListener("click",()=>ov.remove()); ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});

  if (!me) { isi.append(el("div","dtl-row muted","Memuat…")); return; }
  if (!admin()) {
    await tampilkan(isi, me.user_id, me.nama);
    return;
  }
  // Pengurus/sekretaris: pilih anggota, lalu tambah karya
  const pilih = el("select","pal-in");
  try {
    const s = await getDocs(query(collection(db,"users"), limit(300)));
    s.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.user_id && ["SISWA","SEKRETARIS"].includes(String(u.role||"").toUpperCase()))
      .sort((a,b)=>String(a.nama||"").localeCompare(String(b.nama||""))).forEach(u=>{ const o=el("option","",u.nama||u.user_id); o.value=u.user_id; pilih.append(o); });
  } catch(e) {}
  const j=el("input","pal-in"); j.placeholder="Judul karya"; j.maxLength=80;
  const ds=el("input","pal-in"); ds.placeholder="Deskripsi singkat"; ds.maxLength=160;
  const th=el("input","pal-in"); th.placeholder="Tahun"; th.maxLength=4; th.inputMode="numeric";
  const k=el("button","btn small","Tambah karya"); k.type="button";
  const msg=el("div","muted",""); msg.style.fontSize="13px";
  isi.append(pilih,j,ds,th,k,msg);
  const muat=()=>tampilkan(isi, pilih.value, pilih.options[pilih.selectedIndex]?.text || "");
  pilih.addEventListener("change", muat);
  k.addEventListener("click", async()=>{
    if(!pilih.value||!j.value.trim()||!/^\d{4}$/.test(th.value)){msg.textContent="Pilih anggota, isi judul, dan tahun (4 angka).";return;}
    k.disabled=true;
    try{
      await addDoc(collection(db,"portofolio"),{user_id:pilih.value,nama:pilih.options[pilih.selectedIndex].text,judul:j.value.trim(),deskripsi:ds.value.trim(),tahun:th.value,by:me.nama||"",created_at:serverTimestamp()});
      j.value=""; ds.value=""; th.value=""; msg.textContent="Tersimpan."; await muat();
    }catch(e){ msg.textContent="Gagal menyimpan."; }
    k.disabled=false;
  });
  if (pilih.options.length) await muat();
};
