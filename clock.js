// Jam WIB berjalan + hitung mundur sesi eskul. Tidak menyentuh data.
const SESI_HARI = 4;   // 0=Min ... 4=Kamis
const SESI_JAM = 15;   // jam mulai sesi (WIB)
const SESI_MENIT = 0;

function wibParts(ms){
  const d = new Date(ms + 7*3600*1000);
  return {y:d.getUTCFullYear(), m:d.getUTCMonth(), d:d.getUTCDate(), dow:d.getUTCDay(), h:d.getUTCHours(), mi:d.getUTCMinutes()};
}
function nextSesiMs(now){
  const p = wibParts(now);
  let add = (SESI_HARI - p.dow + 7) % 7;
  const sudahLewat = p.h > SESI_JAM || (p.h === SESI_JAM && p.mi >= SESI_MENIT);
  if (add === 0 && sudahLewat) add = 7;
  return Date.UTC(p.y, p.m, p.d + add, SESI_JAM - 7, SESI_MENIT, 0);
}
function pad(n){ return String(n).padStart(2,'0'); }

function ensure(id, after, cls){
  let el = document.getElementById(id);
  if (!el){
    el = document.createElement('div');
    el.id = id; el.className = cls;
    after.insertAdjacentElement('afterend', el);
  }
  return el;
}

function tick(){
  const tanggal = document.getElementById('dateToday');
  if (!tanggal) return;
  const jam = ensure('jamWib', tanggal, 'jam-wib');
  const hitung = ensure('hitungMundur', jam, 'hitung-mundur');

  const now = Date.now();
  jam.textContent = new Date(now).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit'}) + ' WIB';

  const target = nextSesiMs(now);
  let sisa = Math.max(0, target - now);
  const hari = Math.floor(sisa / 86400000); sisa %= 86400000;
  const jm = Math.floor(sisa / 3600000); sisa %= 3600000;
  const mn = Math.floor(sisa / 60000); sisa %= 60000;
  const dt = Math.floor(sisa / 1000);
  hitung.textContent = 'Sesi berikutnya Kamis ' + pad(SESI_JAM) + '.' + pad(SESI_MENIT) + ' WIB · ' +
    hari + ' hari ' + pad(jm) + ':' + pad(mn) + ':' + pad(dt);
}
tick();
setInterval(tick, 1000);
