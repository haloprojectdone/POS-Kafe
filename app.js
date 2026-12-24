const API = 'https://script.google.com/macros/s/AKfycbyE9FTHjrxQ_AyR7OL67yDvket3J_KFFYfMqw0a-jgpG1xw2RpHR9fEnpMu_LxlgeRXIA/exec';
const $ = s => document.querySelector(s), val = id => $('#' + id).value.trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const day = (d = new Date()) => d.toLocaleDateString('sv', {timeZone: 'Asia/Makassar'});
const ago = n => day(new Date(Date.now() - n * 864e5));
let token = sessionStorage.getItem('tk'), D, page = 'jual', cart = {}, kat = 'Semua', edit = null, busy = false,
  per = 'hari', from = day(), to = day(), trend = 'harian', cari = '', fkat = '', form = null, trx = null;

function toast(t, ok = true) { const m = $('#msg'); m.textContent = t; m.style.background = ok ? '#12864a' : '#c62b3c'; m.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => m.hidden = true, 3000); }
async function api(body, okMsg, quiet) {
  if (!API.startsWith('https://')) return toast('URL Apps Script di app.js belum diisi', false);
  if (busy) return; busy = true; if (!quiet) toast('Memproses…');
  try {
    const r = await (await fetch(API, {method: 'POST', body: JSON.stringify({token, ...body})})).json();
    if (r.error) throw Error(r.error);
    D = r; if (r.token) sessionStorage.setItem('tk', token = r.token);
    if (okMsg) toast(okMsg); else $('#msg').hidden = true;
    return true;
  } catch (e) {
    if (e.message === 'SESI') { token = D = null; sessionStorage.clear(); render(); }
    toast(e.message === 'SESI' ? 'Silakan masuk lagi' : 'Gagal: ' + e.message, false);
  } finally { busy = false; }
}
const btn = (label, act, cls = '') => `<button class="${cls}" onclick="${act}">${label}</button>`;
const chips = (arr, cur, v) => `<div class="chips">${arr.map(x => `<button class="${x === cur ? 'on' : ''}" data-v="${esc(x)}" onclick="${v}=this.dataset.v;render()">${esc(x)}</button>`).join('')}</div>`;
const inp = (id, label, type = 'text', v = '') => `<label><small>${label}</small><input id="${id}" type="${type}" value="${esc(v)}" ${type === 'number' ? 'inputmode="decimal"' : ''}></label>`;
const sel = (id, label, opts, v) => `<label><small>${label}</small><select id="${id}">${opts.map(o => { const [k, t] = [].concat(o); return `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t ?? k)}</option>`; }).join('')}</select></label>`;
const boss = () => D.user.peran === 'pengelola';
const menuName = m => m.Nama + (m.Varian ? ' (' + m.Varian + ')' : '');
function price(m, q) { const h = +m.Harga, n = +m['Diskon Nilai'] || 0, t = m['Diskon Tipe']; return q * h - Math.round(t === 'persen' ? q * h * Math.min(n, 100) / 100 : t === 'potongan' ? q * Math.min(n, h) : t === 'b1g1' ? Math.floor(q / 2) * h : 0); }
const total = () => Object.entries(cart).reduce((s, [id, q]) => s + price(D.menu.find(m => m.ID === id), q), 0);
function qty(id, d) { cart[id] = (cart[id] || 0) + d; if (cart[id] <= 0) delete cart[id]; trx = null; render(); }
function range() {
  if (per === 'hari') return [day(), day()];
  if (per === 'minggu') return [ago((new Date(day()).getDay() + 6) % 7), day()];
  if (per === 'bulan') return [day().slice(0, 8) + '01', day()];
  return [from, to];
}
const inRange = r => { const [a, b] = range(); return r.Tanggal >= a && r.Tanggal <= b; };
const period = () => chips(['hari', 'minggu', 'bulan', 'custom'], per, 'per') + (per === 'custom' ? `<div class="grid"><input type="date" value="${from}" onchange="from=this.value;render()"><input type="date" value="${to}" onchange="to=this.value;render()"></div>` : '');
const sum = (a, k) => a.reduce((s, r) => s + Number(r[k] || 0), 0);
const group = (a, key, k) => a.reduce((o, r) => { const g = key(r); o[g] = (o[g] || 0) + Number(r[k]); return o; }, {});
const bars = (o, fmt, sort = true) => { let e = Object.entries(o); e = sort ? e.sort((a, b) => b[1] - a[1]) : e.sort(); const max = Math.max(1, ...e.map(x => x[1])); return e.map(([k, v]) => `<small>${esc(k)}: ${fmt(v)}</small><div class="bar" style="width:${v / max * 100}%"></div>`).join('') || '<small>Belum ada data pada periode ini.</small>'; };

const views = {
jual() {
  const act = D.menu.filter(m => m.Aktif !== 'Tidak');
  return `<h1>${edit ? 'Ubah transaksi' : 'Tambah transaksi'}</h1>` + chips(['Semua', ...new Set(act.map(m => m.Kategori))], kat, 'kat') +
  `<div class="grid">${act.filter(m => kat === 'Semua' || m.Kategori === kat).map(m => `<button class="card" onclick="qty('${m.ID}',1)">${esc(menuName(m))}<small>${rp(m.Harga)}${m['Diskon Tipe'] ? ' • promo' : ''}</small></button>`).join('')}</div>` +
  (act.length ? '' : '<p>Belum ada menu. Pengelola bisa menambahkannya di tab Kelola.</p>') +
  (Object.keys(cart).length ? '<h2>Pesanan</h2>' + Object.entries(cart).map(([id, q]) => { const m = D.menu.find(x => x.ID === id); return `<div class="row"><span>${esc(menuName(m))}<small>${rp(price(m, q))}</small></span><span>${btn('−', `qty('${id}',-1)`)} ${q} ${btn('+', `qty('${id}',1)`)}</span></div>`; }).join('') +
  sel('metode', 'Pembayaran', ['Cash', 'QRIS']) + sel('bayar', 'Waktu bayar', [['langsung', 'Bayar langsung'], ['open', 'Open Bill']]) +
  (boss() ? inp('tgl', 'Tanggal', 'date', edit?.Tanggal || day()) : '') + inp('cat', 'Catatan (opsional)', 'text', edit?.Catatan || '') : '');
},
riwayat() {
  const rows = D.omzet.filter(r => !boss() || r['Status Bayar'] === 'Open' || inRange(r)).filter(r => (!fkat || fkat === 'Semua' || r.Kategori === fkat) && (r.Produk + r.Catatan + r.Kasir).toLowerCase().includes(cari.toLowerCase()));
  const g = {}; rows.forEach(r => (g[r['ID Transaksi']] ||= []).push(r));
  return `<h1>${boss() ? 'Riwayat' : 'Open Bill'}</h1>` + (boss() ? period() + chips(['Semua', ...new Set(D.omzet.map(r => r.Kategori))], fkat || 'Semua', 'fkat') : '') +
  `<input placeholder="Cari produk, catatan, kasir" value="${esc(cari)}" onchange="cari=this.value;render()">` +
  (Object.entries(g).reverse().map(([id, a]) => { const f = a[0]; return `<div class="card" style="margin:8px 0"><b>${rp(sum(a, 'Total'))}</b> ${esc(f['Status Bayar'])}<small>${f.Tanggal} ${f.Jam} • ${esc(f.Kasir)} ${esc(f.Catatan)}</small>${a.map(r => `<small>${r.Qty}× ${esc(r.Produk)}</small>`).join('')}
  ${f['Status Bayar'] === 'Open' ? btn('Lunas Cash', `lunas('${id}','Cash')`, 'p') + ' ' + btn('Lunas QRIS', `lunas('${id}','QRIS')`, 'p') : ''} ${boss() ? btn('Ubah', `ubah('${id}')`) + ' ' + btn('Hapus', `hapus('${id}')`) : ''}</div>`; }).join('') || '<p>Belum ada transaksi.</p>');
},
dashboard() {
  const paid = D.omzet.filter(r => r['Status Bayar'] === 'Lunas'), a = paid.filter(inRange), ids = new Set(a.map(r => r['ID Transaksi']));
  const omzet = sum(a, 'Total'), hpp = sum(D.modal.filter(r => r['Status Data'] === 'Aktif' && ids.has(r['ID Transaksi'])), 'Nominal');
  const exp = sum(D.pengeluaran.filter(r => r['Status Data'] === 'Aktif' && inRange(r)), 'Nominal');
  const today = sum(paid.filter(r => r.Tanggal === day()), 'Total'), yest = sum(paid.filter(r => r.Tanggal === ago(1)), 'Total');
  const key = r => trend === 'bulanan' ? r.Tanggal.slice(0, 7) : trend === 'mingguan' ? 'Minggu ' + (d => { d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); })(new Date(r.Tanggal)) : r.Tanggal;
  return '<h1>Dashboard</h1>' + period() + `<div class="grid">${[['Omzet', omzet], ['Modal (HPP)', hpp], ['Profit kotor', omzet - hpp], ['Pengeluaran', exp], ['Profit bersih', omzet - hpp - exp]].map(([k, v]) => `<div class="card"><small>${k}</small><b class="n">${rp(v)}</b></div>`).join('')}</div>
  <h2>Item terjual: ${sum(a, 'Qty')}</h2>${bars(group(a, r => r.Kategori, 'Qty'), v => v)}<h2>Pemasukan per produk</h2>${bars(group(a, r => r.Produk, 'Total'), rp)}
  <h2>Hari ini vs kemarin</h2>${bars({'Hari ini': today, 'Kemarin': yest}, rp)}<h2>Tren</h2>${chips(['harian', 'mingguan', 'bulanan'], trend, 'trend')}${bars(Object.fromEntries(Object.entries(group(paid, key, 'Total')).sort().slice(-12)), rp, false)}`;
},
absen() {
  return `<h1>Absen</h1><p>${esc(D.user.nama)}</p><div class="grid">${btn('Absen masuk', "api({action:'absen',jenis:'Masuk'},'Absen masuk tersimpan').then(render)", 'p')}${btn('Absen pulang', "api({action:'absen',jenis:'Pulang'},'Absen pulang tersimpan').then(render)")}</div>` +
  D.absensi.slice(-20).reverse().map(r => `<div class="row"><span>${esc(r.Nama)} (${r.Jenis})</span><small>${r.Tanggal} ${r.Jam}</small></div>`).join('') + btn('Keluar akun', 'sessionStorage.clear();location.reload()', 'w');
},
kelola() {
  const opt = (a, f) => a.map(x => [x.ID, f(x)]);
  const spec = {
    Menu: [['Nama'], ['Kategori'], ['Varian', ['', 'Panas', 'Dingin']], ['Harga', 'number'], ['Diskon Tipe', [['', 'Tanpa diskon'], ['persen', 'Persen'], ['potongan', 'Potongan harga'], ['b1g1', 'Beli 1 gratis 1']]], ['Diskon Nilai', 'number'], ['Aktif', ['Ya', 'Tidak']]],
    Bahan: [['Nama'], ['Jenis', ['Bahan Baku', 'Produk Jadi']], ['Satuan'], ['Harga per Satuan', 'number'], ['Aktif', ['Ya', 'Tidak']]],
    Resep: [['ID Menu', opt(D.menu, menuName)], ['ID Bahan', opt(D.bahan, b => b.Nama + ' (' + b.Satuan + ')')], ['Takaran', 'number']],
    Pengguna: [['Nama'], ['Sandi', 'password'], ['Peran', ['kasir', 'pengelola']], ['Aktif', ['Ya', 'Tidak']]]};
  if (form) { const [t, o] = form; return `<h1>${t}</h1>` + spec[t].map(([k, x], i) => Array.isArray(x) ? sel('f' + i, k, x, o[k]) : inp('f' + i, k, x, o[k])).join('') + btn('Simpan', 'simpan()', 'p w') + btn('Batal', 'go(page)', 'w'); }
  const name = (a, id) => a.find(x => x.ID === id);
  const label = {Menu: m => menuName(m) + ' • ' + rp(m.Harga) + ' • HPP ' + rp(D.resep.filter(r => r['ID Menu'] === m.ID).reduce((s, r) => s + r.Takaran * (name(D.bahan, r['ID Bahan'])?.['Harga per Satuan'] || 0), 0)),
    Bahan: b => b.Nama + ' • sisa ' + (+(D.sisa[b.ID] || 0).toFixed(2)) + ' ' + b.Satuan,
    Resep: r => (name(D.menu, r['ID Menu']) ? menuName(name(D.menu, r['ID Menu'])) : '?') + ': ' + r.Takaran + ' ' + (name(D.bahan, r['ID Bahan'])?.Nama || '?'), Pengguna: p => p.Nama + ' • ' + p.Peran};
  return '<h1>Kelola</h1><h2>Pengeluaran</h2>' + inp('kt', 'Tanggal', 'date', day()) + inp('kk', 'Keterangan (mis. es batu)') + inp('kn', 'Nominal', 'number') + btn('Simpan pengeluaran', 'keluar()', 'p w') +
  D.pengeluaran.filter(r => r['Status Data'] === 'Aktif').slice(-8).reverse().map(r => `<div class="row"><span>${esc(r.Keterangan)}<small>${r.Tanggal} • ${rp(r.Nominal)}</small></span>${btn('Hapus', `hapus('${r.ID}')`)}</div>`).join('') +
  '<h2>Stok</h2>' + sel('sb', 'Item', opt(D.bahan, b => b.Nama)) + sel('sj', 'Jenis', [['Masuk', 'Stok masuk'], ['Koreksi', 'Koreksi (boleh minus)']]) + inp('sn', 'Jumlah', 'number') + btn('Simpan stok', "api({action:'stok',bahan:val('sb'),jenis:val('sj'),jumlah:val('sn')},'Stok tersimpan').then(render)", 'p w') +
  Object.keys(spec).map(t => { const list = D[t.toLowerCase()]; return `<h2>${t}</h2>${t === 'Pengguna' ? '' : btn('+ Tambah ' + t, `buka('${t}')`, 'w')}${list.map(o => `<div class="row"><span>${esc(label[t](o))}${o.Aktif === 'Tidak' ? '<small>nonaktif</small>' : ''}</span>${btn('Ubah', `buka('${t}','${o.ID}')`)}</div>`).join('')}`; }).join('');
}};
function buka(t, id) { form = [t, {...D[t.toLowerCase()].find(x => x.ID === id)}]; render(); scrollTo(0, 0); }
async function simpan() {
  const [t, o] = form, obj = {...o};
  document.querySelectorAll('#app label').forEach((l, i) => obj[l.querySelector('small').textContent] = val('f' + i));
  if (Object.entries(obj).some(([k, v]) => ['Nama', 'Kategori', 'Satuan', 'Harga', 'Harga per Satuan', 'Takaran'].includes(k) && v === '')) return toast('Lengkapi semua isian', false);
  if (await api({action: 'simpan', tab: t, obj}, 'Tersimpan')) { form = null; render(); }
}
async function keluar() { if (!val('kk') || !(+val('kn') > 0)) return toast('Isi keterangan dan nominal yang benar', false); if (await api({action: 'keluar', tanggal: val('kt'), ket: val('kk'), nominal: val('kn')}, 'Pengeluaran tersimpan')) render(); }
async function jual() {
  trx ||= 'T' + crypto.randomUUID();
  const ok = await api({action: 'jual', trx, ganti: edit?.['ID Transaksi'], metode: val('metode'), bayar: val('bayar'), tanggal: $('#tgl')?.value, catatan: val('cat'), items: Object.entries(cart).map(([id, qty]) => ({id, qty}))}, 'Transaksi tersimpan');
  if (ok) { cart = {}; edit = trx = null; render(); scrollTo(0, 0); }
}
async function lunas(id, metode) { if (await api({action: 'lunas', trx: id, metode}, 'Lunas')) render(); }
function ubah(id) { const a = D.omzet.filter(r => r['ID Transaksi'] === id); cart = {}; a.forEach(r => { if (D.menu.some(m => m.ID === r['ID Menu'] && m.Aktif !== 'Tidak')) cart[r['ID Menu']] = +r.Qty; }); if (Object.keys(cart).length < a.length) return toast('Ada menu yang sudah nonaktif, aktifkan dulu', false); edit = a[0]; trx = null; go('jual'); }
async function hapus(id) { if (confirm('Yakin hapus data ini?') && await api({action: 'batal', trx: id}, 'Data dibatalkan')) render(); }
function go(p) { if (page === 'jual' && p !== 'jual' && edit) { cart = {}; edit = null; } page = p; form = null; render(); scrollTo(0, 0); }
async function masuk() { if (await api({action: 'login', nama: val('un'), sandi: val('pw')})) { page = boss() ? 'dashboard' : 'jual'; render(); } }
function render() {
  const nav = $('#nav'), bar = $('#cartbar'), keep = {};
  document.querySelectorAll('#metode,#bayar,#tgl,#cat').forEach(e => keep[e.id] = e.value);
  if (!D) { nav.hidden = bar.hidden = $('#fab').hidden = true; $('#app').innerHTML = '<h1>projectPOS</h1>' + inp('un', 'Nama') + inp('pw', 'Sandi', 'password') + btn('Masuk', 'masuk()', 'p w'); return; }
  $('#app').innerHTML = views[page]();
  for (const id in keep) if ($('#' + id)) $('#' + id).value = keep[id];
  const tabs = boss() ? [['dashboard', 'Dashboard'], ['riwayat', 'Riwayat'], ['kelola', 'Kelola'], ['absen', 'Absen']] : [['riwayat', 'Open Bill'], ['absen', 'Absen']];
  nav.hidden = false; nav.innerHTML = tabs.map(([k, t]) => btn(t, `go('${k}')`, page === k ? 'on' : '')).join('');
  $('#fab').hidden = page === 'jual';
  bar.hidden = !(page === 'jual' && Object.keys(cart).length);
  if (!bar.hidden) bar.innerHTML = btn('Simpan transaksi ' + rp(total()), 'jual()', 'p');
}
setInterval(async () => { if (D && page === 'dashboard' && !document.hidden && per !== 'custom' && await api({action: 'data'}, '', true)) render(); }, 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
if (token) api({action: 'data'}).then(ok => ok && render());
