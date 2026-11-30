// ===== CHECKLIST BARANG YANG DIBAWA (siswa): dari pengumuman Latihan/Lomba terbaru =====
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { doc, getDoc, getDocs, setDoc, collection, query, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;" }[c]));

// Pecah isi pengumuman jadi daftar barang: "Bawa laptop, kabel USB dan baterai" -> [laptop, kabel USB, baterai]
function daftarBarang(body) {
  let t = String(body || "").replace(/^\s*bawa\s+/i, "");
  return t.split(/,|;|\n| dan /i).map(x => x.trim().replace(/^bawa\s+/i, "")).filter(x => x.length >= 2).slice(0, 20);
}

onAuthStateChanged(auth, async u => {
  if (!u) return;
  const role = (document.body.dataset.role || "").toUpperCase();
  if (role !== "SISWA") return;
  try {
    const me = await getDoc(doc(db, "users", u.uid));
    if (!me.exists()) return;
    const userId = me.data().user_id;
    // Ambil pengumuman terbaru bertipe Latihan atau Lomba yang punya isi
    const snap = await getDocs(query(collection(db, "announcements"), orderBy("created_at", "desc"), limit(8)));
    const ann = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .find(a => (a.type === "Latihan" || a.type === "Lomba") && String(a.body || "").trim().length > 0);
    if (!ann) return;
    const items = daftarBarang(ann.body);
    if (!items.length) return;
    const cid = `${ann.id}__${userId}`;
    const ref = doc(db, "checklist", cid);
    const cur = await getDoc(ref);
    let checked = cur.exists() ? (cur.data().checked || []) : [];

    const first = (document.querySelector("main") || document.body).querySelector("section");
    const card = document.createElement("section");
    card.className = "card"; card.id = "checklistCard"; card.style.marginBottom = "20px";
    card.innerHTML = `<div class="section-head"><div><div class="eyebrow">PERSIAPAN</div><h2>Barang yang dibawa</h2></div></div>
      <p class="muted" style="font-size:13px;margin:4px 0 10px">${esc(ann.type)}: ${esc(ann.title || "")}</p>
      <div class="check-list">${items.map((it, i) => `<label class="check-item"><input type="checkbox" data-i="${i}" ${checked.includes(it) ? "checked" : ""}><span>${esc(it)}</span></label>`).join("")}</div>
      <p class="muted" id="ckMsg" style="font-size:12px;margin:10px 0 0">${checked.length} dari ${items.length} sudah disiapkan</p>`;
    if (first) first.insertAdjacentElement("beforebegin", card); else (document.querySelector("main") || document.body).prepend(card);

    card.querySelectorAll("input[type=checkbox]").forEach(cb => cb.addEventListener("change", async () => {
      const sudah = [...card.querySelectorAll("input:checked")].map(x => items[+x.dataset.i]);
      card.querySelector("#ckMsg").textContent = `${sudah.length} dari ${items.length} sudah disiapkan · menyimpan…`;
      try {
        await setDoc(ref, { ann_id: ann.id, user_id: userId, nama: me.data().nama || "", checked: sudah, updated_at: serverTimestamp() });
        card.querySelector("#ckMsg").textContent = `${sudah.length} dari ${items.length} sudah disiapkan`;
      } catch (e) {
        card.querySelector("#ckMsg").textContent = "Gagal menyimpan. Coba lagi.";
      }
    }));
  } catch (e) { console.error("checklist:", e.message); }
});
