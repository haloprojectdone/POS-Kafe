const API = 'https://script.google.com/macros/s/AKfycbyE9FTHjrxQ_AyR7OL67yDvket3J_KFFYfMqw0a-jgpG1xw2RpHR9fEnpMu_LxlgeRXIA/exec';
const $ = s => document.querySelector(s), val = id => $('#' + id).value.trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const day = (d = new Date()) => d.toLocaleDateString('sv', {timeZone: 'Asia/Makassar'});
const ago = n => day(new Date(Date.now() - n * 864e5));
let token = sessionStorage.getItem('tk'), D, page = 'jual', cart = {}, kat = 'Semua', edit = null, pending = 0, antre = Promise.resolve(), tab = 'Menu',
  per = 'hari', from = day(), to = day(), trend = 'harian', cari = '', fkat = '', form = null, trx = null, disc = {}, add = null, rec = null;

function toast(t, ok = true) { const m = $('#msg'); m.textContent = t; m.style.background = ok ? '#12864a' : '#c62b3c'; m.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => m.hidden = true, 3000); }
function status() { const m = $('#msg'); clearTimeout(toast.t); m.textContent = 'Menyimpan…'; m.style.background = '#1456d9'; m.hidden = false; }
function keluarAkun() { token = D = null; sessionStorage.clear(); render(); }
async function send(body, okMsg, quiet) {
  try {
    const r = await (await fetch(API, {method: 'POST', body: JSON.stringify({token, ...body})})).json();
    if (r.error) throw Error(r.error);
    D = r; if (r.token) sessionStorage.setItem('tk', token = r.token);
    try { sessionStorage.setItem('d', JSON.stringify(D)); } catch (e) {}
    if (okMsg) toast(okMsg); else if (!quiet) $('#msg').hidden = true;
    return true;
  } catch (e) {
    if (e.message === 'SESI') { keluarAkun(); toast('Silakan masuk lagi', false); }
    else if (!['data', 'login'].includes(body.action) && confirm('Gagal menyimpan: ' + e.message + '\nKirim lagi?')) return send(body, okMsg);
    else if (!quiet) toast('Gagal: ' + e.message, false);
    return false;
  }
}
// Kirim di latar belakang, berurutan, tanpa mengunci tombol
function api(body, okMsg, quiet) {
  if (!API.startsWith('https://')) { toast('URL Apps Script di app.js belum diisi', false); return Promise.resolve(false); }
  if (body.action !== 'data') { body.req ||= crypto.randomUUID(); status(); }
  pending++;
  return antre = antre.then(() => send(body, okMsg, quiet)).finally(() => pending--);
}
const refresh = () => { if (D && !form && !rec && !/INPUT|SELECT/.test(document.activeElement?.tagName)) render(); };
const kirim = (body, msg) => api(body, msg).then(ok => { if (ok) refresh(); else if (D) api({action: 'data'}, '', true).then(refresh); return ok; });
const tgl = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
const table = (head, rows) => `<div class="tw"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">Belum ada data.</td></tr>`}</table></div>`;
document.head?.insertAdjacentHTML('beforeend', '<style>.tw{overflow-x:auto;margin:8px 0;border:1px solid #dbe4f5;border-radius:14px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:8px 10px;text-align:left;border-bottom:1px solid #edf1f9}th{background:#f4f8ff;white-space:nowrap}td button{min-height:36px;padding:4px 10px}button:active{transform:scale(.97)}button{touch-action:manipulation}</style>');
const btn = (label, act, cls = '') => `<button class="${cls}" onclick="${act}">${label}</button>`;
const chips = (arr, cur, v) => `<div class="chips">${arr.map(x => `<button class="${x === cur ? 'on' : ''}" data-v="${esc(x)}" onclick="${v}=this.dataset.v;render()">${esc(x)}</button>`).join('')}</div>`;
const inp = (id, label, type = 'text', v = '') => `<label><small>${label}</small><input id="${id}" type="${type}" value="${esc(v)}" ${type === 'number' ? 'inputmode="decimal"' : ''}></label>`;
const sel = (id, label, opts, v) => `<label><small>${label}</small><select id="${id}">${opts.map(o => { const [k, t] = [].concat(o); return `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t ?? k)}</option>`; }).join('')}</select></label>`;
const boss = () => D.user.peran === 'pengelola';
const menuName = m => m.Nama + (m.Varian ? ' (' + m.Varian + ')' : '');
function price(m, q, d) { const h = +m.Harga, n = +(d?.on ? d.nilai : m['Diskon Nilai']) || 0, t = d?.on && d.tipe ? d.tipe : m['Diskon Tipe']; return q * h - Math.round(t === 'persen' ? q * h * Math.min(n, 100) / 100 : t === 'potongan' ? q * Math.min(n, h) : t === 'b1g1' ? Math.floor(q / 2) * h : 0); }
const total = () => Object.entries(cart).reduce((s, [id, q]) => s + price(D.menu.find(m => m.ID === id), q, disc[id]), 0);
function qty(id, d) { cart[id] = (cart[id] || 0) + d; if (cart[id] <= 0) { delete cart[id]; delete disc[id]; } trx = null; render(); }
function setDisc(id, k, v) { (disc[id] ||= {on: false, tipe: 'persen', nilai: ''})[k] = v; trx = null; render(); }
function discBox(id) { const d = disc[id] || {}; return `<div style="padding:4px 0 8px"><label><input type="checkbox" style="width:auto;min-height:0" ${d.on ? 'checked' : ''} onchange="setDisc('${id}','on',this.checked)"> Diskon aktif</label>` +
  (d.on ? `<div class="grid"><select onchange="setDisc('${id}','tipe',this.value)">${[['persen', 'Persen'], ['potongan', 'Potongan Rp'], ['b1g1', 'Beli 1 gratis 1']].map(([k, t]) => `<option value="${k}" ${d.tipe === k ? 'selected' : ''}>${t}</option>`).join('')}</select><input type="number" inputmode="decimal" min="0" placeholder="Nilai diskon" value="${esc(d.nilai)}" onchange="setDisc('${id}','nilai',this.value)"></div>` : '') + '</div>'; }
const unit = id => D.bahan.find(b => b.ID === id);
const cost = r => (+r.t || 0) * (+unit(r.b)?.['Harga per Satuan'] || 0);
function atur(id) { rec = {id, rows: D.resep.filter(r => r['ID Menu'] === id && +r.Takaran > 0).map(r => ({b: r['ID Bahan'], t: r.Takaran}))}; if (!rec.rows.length) rec.rows = [{b: '', t: ''}]; render(); scrollTo(0, 0); }
function setRec(i, k, v) { rec.rows[i][k] = v; render(); }
function saveRec() { const rows = rec.rows.filter(r => r.b || r.t), menu = rec.id; if (rows.some(r => !r.b || !(+r.t > 0))) return toast('Lengkapi bahan dan gramasi', false); rec = null; render(); kirim({action: 'resep', menu, rows}, 'Resep tersimpan'); }
function stok() { if (!val('sb') || !+val('sn')) return toast('Isi item dan jumlah', false); const b = {action: 'stok', bahan: val('sb'), jenis: val('sj'), jumlah: val('sn')}; $('#sn').value = ''; kirim(b, 'Stok tersimpan'); }
function tambah(id) { cart = {}; disc = {}; edit = null; add = id; trx = null; go('jual'); }
function range() {
  if (per === 'hari') return [day(), day()];
  if (per === 'minggu') return [ago((new Date(day()).getDay() + 6) % 7), day()];
  if (per === 'bulan') return [day().slice(0, 8) + '01', day()];
  return [from, to];
}
const inRange = r => { const [a, b] = range(); return r.Tanggal >= a && r.Tanggal <= b; };
const period = () => chips(['hari', 'minggu', 'bulan', 'custom'], per, 'per') + `<small>${tgl(range()[0])} s.d. ${tgl(range()[1])} (WITA)</small>` + (per === 'custom' ? `<div class="grid"><input type="date" value="${from}" onchange="from=this.value;render()"><input type="date" value="${to}" onchange="to=this.value;render()"></div>` : '');
const sum = (a, k) => a.reduce((s, r) => s + Number(r[k] || 0), 0);
const group = (a, key, k) => a.reduce((o, r) => { const g = key(r); o[g] = (o[g] || 0) + Number(r[k]); return o; }, {});
const bars = (o, fmt, sort = true) => { let e = Object.entries(o); e = sort ? e.sort((a, b) => b[1] - a[1]) : e.sort(); const max = Math.max(1, ...e.map(x => x[1])); return e.map(([k, v]) => `<small>${esc(k)}: ${fmt(v)}</small><div class="bar" style="width:${v / max * 100}%"></div>`).join('') || '<small>Belum ada data pada periode ini.</small>'; };

const views = {
jual() {
  const act = D.menu.filter(m => m.Aktif !== 'Tidak');
  return `<h1>${add ? 'Tambah ke Open Bill' : edit ? 'Ubah transaksi' : 'Tambah transaksi'}</h1>` + (add ? btn('Batal tambah', "add=null;cart={};disc={};go('riwayat')", 'w') : '') + chips(['Semua', ...new Set(act.map(m => m.Kategori))], kat, 'kat') +
  `<div class="grid">${act.filter(m => kat === 'Semua' || m.Kategori === kat).map(m => `<button class="card" onclick="qty('${m.ID}',1)">${esc(menuName(m))}<small>${rp(m.Harga)}${m['Diskon Tipe'] ? ' • promo' : ''}</small></button>`).join('')}</div>` +
  (act.length ? '' : '<p>Belum ada menu. Pengelola bisa menambahkannya di tab Kelola.</p>') +
  (Object.keys(cart).length ? '<h2>Pesanan</h2>' + Object.entries(cart).map(([id, q]) => { const m = D.menu.find(x => x.ID === id); return `<div class="row"><span>${esc(menuName(m))}<small>${rp(price(m, q, disc[id]))}</small></span><span>${btn('−', `qty('${id}',-1)`)} ${q} ${btn('+', `qty('${id}',1)`)}</span></div>` + (boss() ? discBox(id) : ''); }).join('') + (add ? '' :
  sel('metode', 'Pembayaran', ['Cash', 'QRIS']) + sel('bayar', 'Waktu bayar', [['langsung', 'Bayar langsung'], ['open', 'Open Bill']], edit?.['Status Bayar'] === 'Open' ? 'open' : 'langsung') +
  (boss() ? inp('tgl', 'Tanggal', 'date', edit?.Tanggal || day()) : '') + inp('cat', 'Catatan / nama / meja (opsional)', 'text', edit?.Catatan || '')) : '');
},
riwayat() {
  const rows = D.omzet.filter(r => boss() ? r['Status Bayar'] === 'Open' || inRange(r) : lihat === 'Open Bill' ? r['Status Bayar'] === 'Open' : r['Status Bayar'] === 'Lunas' && r.Tanggal >= ago(6)).filter(r => (!fkat || fkat === 'Semua' || r.Kategori === fkat) && ([r.Produk, r.Catatan, r.Kasir].join(' ')).toLowerCase().includes(cari.toLowerCase()));
  const g = {}; rows.forEach(r => (g[r['ID Transaksi']] ||= []).push(r));
  return `<h1>Riwayat</h1>` + (boss() ? period() + chips(['Semua', ...new Set(D.omzet.map(r => r.Kategori))], fkat || 'Semua', 'fkat') : chips(['Open Bill', 'Riwayat'], lihat, 'lihat') + (lihat === 'Riwayat' ? '<small>Pesanan 7 hari terakhir, hanya untuk dilihat.</small>' : '')) +
  `<input placeholder="Cari produk, catatan, kasir" value="${esc(cari)}" onchange="cari=this.value;render()">` +
  (Object.entries(g).reverse().map(([id, a]) => { const f = a[0]; return `<div class="card" style="margin:8px 0"><b>${rp(sum(a, 'Total'))}</b> ${esc(f['Status Bayar'])}<small>${tgl(f.Tanggal)} ${f.Jam} • ${esc(f.Kasir)} ${esc(f.Catatan)}</small>${a.map(r => `<small>${r.Qty}× ${esc(r.Produk)}</small>`).join('')}
  ${f['Status Bayar'] === 'Open' ? btn('+ Tambah pesanan', `tambah('${id}')`, 'w') + btn('Finalisasi Cash', `lunas('${id}','Cash')`, 'p') + ' ' + btn('Finalisasi QRIS', `lunas('${id}','QRIS')`, 'p') : ''} ${boss() ? btn('Ubah', `ubah('${id}')`) + ' ' + btn('Hapus', `hapus('${id}')`) : ''}</div>`; }).join('') || '<p>Belum ada transaksi.</p>');
},
dashboard() {
  if (!boss()) {
    const mulai = kper === 'harian' ? day() : kper === 'mingguan' ? ago((new Date(day()).getDay() + 6) % 7) : day().slice(0, 8) + '01';
    const a = D.omzet.filter(r => r['Status Bayar'] === 'Lunas' && r.Tanggal >= mulai && r.Tanggal <= day());
    return '<h1>Produk terlaris</h1>' + chips(['harian', 'mingguan', 'bulanan'], kper, 'kper') + `<small>${tgl(mulai)} s.d. ${tgl(day())} (WITA)</small><h2>Item terjual: ${sum(a, 'Qty')}</h2>` + bars(group(a, r => r.Produk, 'Qty'), v => v);
  }
  const paid = D.omzet.filter(r => r['Status Bayar'] === 'Lunas'), a = paid.filter(inRange), ids = new Set(a.map(r => r['ID Transaksi']));
  const omzet = sum(a, 'Total'), hpp = sum(D.modal.filter(r => r['Status Data'] === 'Aktif' && ids.has(r['ID Transaksi'])), 'Nominal');
  const exp = sum(D.pengeluaran.filter(r => r['Status Data'] === 'Aktif' && inRange(r)), 'Nominal');
  const today = sum(paid.filter(r => r.Tanggal === day()), 'Total'), yest = sum(paid.filter(r => r.Tanggal === ago(1)), 'Total');
  const key = r => trend === 'bulanan' ? r.Tanggal.slice(0, 7) : trend === 'mingguan' ? 'Minggu ' + (d => { d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); })(new Date(r.Tanggal)) : r.Tanggal;
  return '<h1>Dashboard</h1>' + period() + `<div class="grid">${[['Omzet', omzet], ['Modal (HPP)', hpp], ['Profit kotor', omzet - hpp], ['Pengeluaran', exp], ['Profit bersih', omzet - hpp - exp]].map(([k, v]) => `<div class="card"><small>${k}</small><b class="n">${rp(v)}</b></div>`).join('')}</div>
  <h2>Item terjual: ${sum(a, 'Qty')}</h2>${bars(group(a, r => r.Kategori, 'Qty'), v => v)}<h2>Pemasukan per produk</h2>${bars(group(a, r => r.Produk, 'Total'), rp)}
  <h2>Hari ini vs kemarin</h2>${bars({'Hari ini': today, 'Kemarin': yest}, rp)}<h2>Tren</h2>${chips(['harian', 'mingguan', 'bulanan'], trend, 'trend')}${bars(Object.fromEntries(Object.entries(group(paid, key, 'Total')).sort().slice(-12).map(([k, v]) => [k.replace(/(\d{4})-(\d\d)(-(\d\d))?/, (m, y, mo, x, d) => (d ? d + '/' : '') + mo + '/' + y), v])), rp, false)}`;
},
absen() {
  return `<h1>Absen</h1><p>${esc(D.user.nama)}</p><div class="grid">${btn('Absen masuk', "kirim({action:'absen',jenis:'Masuk'},'Absen masuk tersimpan')", 'p')}${btn('Absen pulang', "kirim({action:'absen',jenis:'Pulang'},'Absen pulang tersimpan')")}</div>` +
  D.absensi.slice(-20).reverse().map(r => `<div class="row"><span>${esc(r.Nama)} (${r.Jenis})</span><small>${tgl(r.Tanggal)} ${r.Jam}</small></div>`).join('') + btn('Keluar akun', 'sessionStorage.clear();location.reload()', 'w');
},
kelola() {
  const opt = (a, f) => a.map(x => [x.ID, f(x)]);
  const spec = {
    Menu: [['Nama'], ['Kategori'], ['Varian', ['', 'Panas', 'Dingin']], ['Harga', 'number'], ['Diskon Tipe', [['', 'Tanpa diskon'], ['persen', 'Persen'], ['potongan', 'Potongan harga'], ['b1g1', 'Beli 1 gratis 1']]], ['Diskon Nilai', 'number'], ['Aktif', ['Ya', 'Tidak']]],
    Bahan: [['Nama'], ['Jenis', ['Bahan Baku', 'Produk Jadi']], ['Harga Beli', 'number'], ['Qty', 'number'], ['Satuan', ['gr', 'ml', 'pcs']], ['Aktif', ['Ya', 'Tidak']]],
    Pengguna: [['Nama'], ['Sandi', 'password'], ['Peran', ['kasir', 'pengelola']], ['Aktif', ['Ya', 'Tidak']]]};
  if (rec) { const tot = rec.rows.reduce((s, r) => s + cost(r), 0); return `<h1>Resep ${esc(menuName(D.menu.find(m => m.ID === rec.id)))}</h1>` + rec.rows.map((r, i) => `<div class="card" style="margin:8px 0"><select onchange="setRec(${i},'b',this.value)">${[['', 'Pilih bahan baku'], ...D.bahan.filter(b => b.Aktif !== 'Tidak').map(b => [b.ID, b.Nama])].map(([k, t]) => `<option value="${k}" ${r.b === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><input type="number" inputmode="decimal" min="0" placeholder="Gramasi (${esc(unit(r.b)?.Satuan || 'gr/ml')})" value="${esc(r.t)}" onchange="setRec(${i},'t',this.value)"><div class="row"><b>${rp(cost(r))}</b>${btn('Hapus', `rec.rows.splice(${i},1);render()`)}</div></div>`).join('') +
    (rec.rows.length < 20 ? btn(`+ Tambah bahan (${rec.rows.length}/20)`, "rec.rows.push({b:'',t:''});render()", 'w') : '') + `<h2>Total HPP: ${rp(tot)}</h2>` + btn('Simpan resep', 'saveRec()', 'p w') + btn('Batal', 'rec=null;render()', 'w'); }
  if (form) { const [t, o] = form; return `<h1>${t}</h1>` + spec[t].map(([k, x], i) => Array.isArray(x) ? sel('f' + i, k, x, o[k]) : inp('f' + i, k, x, o[k])).join('') + btn('Simpan', 'simpan()', 'p w') + btn('Batal', 'go(page)', 'w'); }
  const name = (a, id) => a.find(x => x.ID === id);
  const label = {Menu: m => menuName(m) + ' • ' + rp(m.Harga) + ' • HPP ' + rp(D.resep.filter(r => r['ID Menu'] === m.ID).reduce((s, r) => s + r.Takaran * (name(D.bahan, r['ID Bahan'])?.['Harga per Satuan'] || 0), 0)),
    Bahan: b => b.Nama + ' • ' + rp(b['Harga Beli']) + ' / ' + b.Qty + ' ' + b.Satuan + ' • sisa ' + (+(D.sisa[b.ID] || 0).toFixed(2)) + ' ' + b.Satuan, Pengguna: p => p.Nama + ' • ' + p.Peran};
  const hpp = m => D.resep.filter(r => r['ID Menu'] === m.ID).reduce((s, r) => s + cost({b: r['ID Bahan'], t: r.Takaran}), 0);
  const ubahBtn = (t, o) => btn('Ubah', `buka('${t}','${o.ID}')`);
  const sisa = b => +(D.sisa[b.ID] || 0).toFixed(2);
  const add1 = btn('+ Tambah ' + tab, `buka('${tab}')`, 'p w');
  const isi = {
    Menu: () => add1 + table(['Menu', 'Kategori', 'Harga', 'HPP', 'Aktif', ''], D.menu.map(m => [esc(menuName(m)), esc(m.Kategori), rp(m.Harga), rp(hpp(m)), esc(m.Aktif), ubahBtn('Menu', m)])),
    Bahan: () => add1 + table(['Bahan', 'Harga beli', 'Qty', 'Satuan', 'Sisa', ''], D.bahan.map(b => [esc(b.Nama), rp(b['Harga Beli']), esc(b.Qty), esc(b.Satuan), sisa(b), ubahBtn('Bahan', b)])),
    Resep: () => btn('+ Buat resep produk baru', 'resepBaru()', 'p w') + '<h2>Resep menu yang sudah ada</h2>' + sel('rm', 'Pilih menu', opt(D.menu.filter(m => m.Aktif !== 'Tidak'), menuName)) + btn('Atur resep menu ini', "val('rm') ? atur(val('rm')) : toast('Tambahkan menu dulu', false)", 'w') + table(['Menu', 'Jumlah bahan', 'HPP', ''], D.menu.filter(m => m.Aktif !== 'Tidak').map(m => [esc(menuName(m)), D.resep.filter(r => r['ID Menu'] === m.ID && +r.Takaran > 0).length, rp(hpp(m)), btn('Ubah', `atur('${m.ID}')`)])),
    Stok: () => sel('sb', 'Item', opt(D.bahan, b => b.Nama)) + sel('sj', 'Jenis', [['Masuk', 'Stok masuk'], ['Koreksi', 'Koreksi (boleh minus)']]) + inp('sn', 'Jumlah', 'number') + btn('Simpan stok', 'stok()', 'p w') + table(['Item', 'Sisa', 'Satuan'], D.bahan.map(b => [esc(b.Nama), sisa(b), esc(b.Satuan)])),
    Pengeluaran: () => inp('kt', 'Tanggal (DD/MM/YYYY)', 'date', day()) + inp('kk', 'Keterangan (mis. es batu)') + inp('kn', 'Nominal', 'number') + btn('Simpan pengeluaran', 'keluar()', 'p w') + table(['Tanggal', 'Keterangan', 'Nominal', ''], D.pengeluaran.filter(r => r['Status Data'] === 'Aktif').slice(-30).reverse().map(r => [tgl(r.Tanggal), esc(r.Keterangan), rp(r.Nominal), btn('Hapus', `hapus('${r.ID}')`)])),
    Pengguna: () => table(['Nama', 'Peran', 'Aktif', ''], D.pengguna.map(p => [esc(p.Nama), esc(p.Peran), esc(p.Aktif), ubahBtn('Pengguna', p)]))};
  return '<h1>Kelola</h1>' + chips(Object.keys(isi), tab, 'tab') + isi[tab]();
}};
let baru = false, kper = 'harian', lihat = 'Open Bill';
function resepBaru() { buka('Menu'); baru = true; }
function buka(t, id) { baru = false; form = [t, {...D[t.toLowerCase()].find(x => x.ID === id)}]; render(); scrollTo(0, 0); }
async function simpan() {
  const [t, o] = form, obj = {...o};
  document.querySelectorAll('#app label').forEach((l, i) => obj[l.querySelector('small').textContent] = val('f' + i));
  if (Object.entries(obj).some(([k, v]) => ['Nama', 'Kategori', 'Harga', 'Harga Beli', 'Qty'].includes(k) && v === '')) return toast('Lengkapi semua isian', false);
  const lanjut = baru; baru = false; form = null; render(); kirim({action: 'simpan', tab: t, obj}, 'Tersimpan').then(ok => { if (ok && lanjut && page === 'kelola' && tab === 'Resep' && !form && !rec) atur(D.menu[D.menu.length - 1].ID); });
}
function keluar() { if (!val('kk') || !(+val('kn') > 0)) return toast('Isi keterangan dan nominal yang benar', false); const b = {action: 'keluar', tanggal: val('kt'), ket: val('kk'), nominal: val('kn')}; $('#kk').value = $('#kn').value = ''; kirim(b, 'Pengeluaran tersimpan'); }
function jual() {
  trx ||= crypto.randomUUID();
  const body = {action: 'jual', trx: add || 'T' + trx, req: 'Q' + trx, tambah: !!add, ganti: edit?.['ID Transaksi'], metode: $('#metode')?.value, bayar: $('#bayar')?.value, tanggal: $('#tgl')?.value, catatan: $('#cat')?.value ?? '', items: Object.entries(cart).map(([id, qty]) => ({id, qty, disk: disc[id]?.on ? disc[id] : null}))};
  const lama = {cart, disc, edit, add, trx};
  cart = {}; disc = {}; edit = add = trx = null;
  if (lama.add) page = 'riwayat';
  render(); scrollTo(0, 0);
  kirim(body, 'Transaksi tersimpan').then(ok => { if (!ok && D && !Object.keys(cart).length) { ({cart, disc, edit, add, trx} = lama); page = 'jual'; render(); } });
}
function lunas(id, metode) { D.omzet.forEach(r => { if (r['ID Transaksi'] === id) r['Status Bayar'] = 'Lunas'; }); render(); kirim({action: 'lunas', trx: id, metode}, 'Lunas'); }
function ubah(id) { const a = D.omzet.filter(r => r['ID Transaksi'] === id); cart = {}; disc = {}; add = null; let skip = 0; a.forEach(r => { const id = r['ID Menu']; if (!D.menu.some(m => m.ID === id && m.Aktif !== 'Tidak')) return skip++; cart[id] = (cart[id] || 0) + +r.Qty; if (r['Diskon Tipe']) disc[id] = {on: true, tipe: r['Diskon Tipe'], nilai: r['Diskon Nilai']}; }); if (skip) return toast('Ada menu yang sudah nonaktif, aktifkan dulu', false); edit = a[0]; trx = null; go('jual'); }
function hapus(id) { if (!confirm('Yakin hapus data ini?')) return; D.omzet = D.omzet.filter(r => r['ID Transaksi'] !== id); if (D.pengeluaran) D.pengeluaran = D.pengeluaran.filter(r => r.ID !== id); render(); kirim({action: 'batal', trx: id}, 'Data dibatalkan'); }
function go(p) { if (page === 'jual' && p !== 'jual' && (edit || add)) { cart = {}; disc = {}; edit = add = null; } page = p; form = rec = null; render(); scrollTo(0, 0); }
async function masuk() { if (await api({action: 'login', nama: val('un'), sandi: val('pw')})) { page = boss() ? 'dashboard' : 'jual'; render(); } }
function render() {
  const nav = $('#nav'), bar = $('#cartbar'), keep = {};
  document.querySelectorAll('#metode,#bayar,#tgl,#cat').forEach(e => keep[e.id] = e.value);
  if (!D) { nav.hidden = bar.hidden = $('#fab').hidden = true; $('#app').innerHTML = '<h1>projectPOS</h1>' + inp('un', 'Nama') + inp('pw', 'Sandi', 'password') + btn('Masuk', 'masuk()', 'p w'); return; }
  $('#app').innerHTML = views[page]();
  for (const id in keep) if ($('#' + id)) $('#' + id).value = keep[id];
  const tabs = boss() ? [['dashboard', 'Dashboard'], ['riwayat', 'Riwayat'], ['kelola', 'Kelola'], ['absen', 'Absen']] : [['dashboard', 'Dashboard'], ['riwayat', 'Riwayat'], ['absen', 'Absen']];
  nav.hidden = false; nav.innerHTML = tabs.map(([k, t]) => btn(t, `go('${k}')`, page === k ? 'on' : '')).join('');
  $('#fab').hidden = page === 'jual';
  bar.hidden = !(page === 'jual' && Object.keys(cart).length);
  if (!bar.hidden) bar.innerHTML = btn('Simpan transaksi ' + rp(total()), 'jual()', 'p');
}
setInterval(() => { if (D && !pending && !document.hidden) api({action: 'data'}, '', true).then(ok => ok && ['dashboard', 'riwayat'].includes(page) && refresh()); }, 20000);
if (typeof onbeforeunload !== 'undefined') onbeforeunload = () => pending && D ? true : undefined;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (token) try { D = JSON.parse(sessionStorage.getItem('d')); if (D) page = boss() ? 'dashboard' : 'jual'; } catch (e) {}
render();
if (token) api({action: 'data'}, '', true).then(ok => ok && refresh());
