/* =====================================================================
   WargaHuma — ADAPTOR MODE DEMO (peramban & uji Node)
   Menjalankan logika murni (logika-*.js) tanpa server: database di memori
   (+ localStorage), kunci transaksi dengan rollback, HMAC SHA-256 sinkron,
   latensi buatan 84–140 ms, dan simulasi pengiriman WhatsApp.
   Dimuat HANYA bila mode demo aktif (config.js kosong atau ?demo=1).
   ===================================================================== */
(function (G) {
  'use strict';
  var CC = G.CC;
  var KUNCI_SIMPAN = 'wargahub_demo_v1';
  function LS() { try { return G.localStorage || null; } catch (e) { return null; } }   /* iframe ber-sandbox bisa melempar galat */

  /* ---------- SHA-256 & HMAC sinkron ---------- */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(m) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], p = m.slice(), bits = m.length * 8, W = new Array(64), i, j;
    p.push(0x80); while (p.length % 64 !== 56) p.push(0);
    p.push(0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
    for (i = 0; i < p.length; i += 64) {
      for (j = 0; j < 16; j++) W[j] = (p[i + j * 4] << 24) | (p[i + j * 4 + 1] << 16) | (p[i + j * 4 + 2] << 8) | p[i + j * 4 + 3];
      for (j = 16; j < 64; j++) {
        var s0 = ((W[j - 15] >>> 7) | (W[j - 15] << 25)) ^ ((W[j - 15] >>> 18) | (W[j - 15] << 14)) ^ (W[j - 15] >>> 3);
        var s1 = ((W[j - 2] >>> 17) | (W[j - 2] << 15)) ^ ((W[j - 2] >>> 19) | (W[j - 2] << 13)) ^ (W[j - 2] >>> 10);
        W[j] = (W[j - 16] + s0 + W[j - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7)), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[j] + W[j]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10)), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = []; H.forEach(function (x) { out.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); }); return out;
  }
  function hmacBytes(key, msg) {
    if (key.length > 64) key = sha256(key);
    var ip = [], op = []; for (var i = 0; i < 64; i++) { var k = key[i] || 0; ip.push(k ^ 0x36); op.push(k ^ 0x5c); }
    return sha256(op.concat(sha256(ip.concat(msg))));
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64url(b) { var o = ''; for (var i = 0; i < b.length; i += 3) { var n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); o += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '') + (i + 2 < b.length ? B64[n & 63] : ''); } return o; }
  function hexAcak(n) { var s = ''; for (var i = 0; i < n; i++) s += Math.floor(rand() * 16).toString(16); return s; }
  function rand() { if (G.crypto && G.crypto.getRandomValues) { var a = new Uint32Array(1); G.crypto.getRandomValues(a); return a[0] / 4294967296; } return Math.random(); }
  function uuid() { var h = hexAcak(32); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32); }
  var RAHASIA = { sesi: CC.utf8e('demo-session-secret-wargahub'), qr: CC.utf8e('demo-qr-secret-wargahub'), sandi: CC.utf8e('demo-pepper') };

  /* ---------- Penyimpanan memori ---------- */
  var mem = { tabel: {}, berkas: {}, folder: {}, cache: {}, props: { WA_PROVIDER: 'fonnte', APP_URL: '' }, seq: {} };
  function tabel(t) {
    var d = mem.tabel[t];
    if (!d) {
      if (!CC.TABEL[t]) throw new Error('Tab "' + t + '" tidak ada.');
      d = mem.tabel[t] = { rows: [], idx: {} };
    }
    return d;
  }
  var jurnal = null;
  var DB = {
    all: function (t) { return tabel(t).rows; },
    get: function (t, id) { var d = tabel(t), i = d.idx[id]; return i === undefined ? null : d.rows[i]; },
    insert: function (t, rows) {
      var d = tabel(t), pk = CC.TABEL[t][0];
      rows.forEach(function (r) { CC.TABEL[t].forEach(function (k) { if (r[k] === undefined) r[k] = ''; }); d.idx[r[pk]] = d.rows.length; d.rows.push(r); });
      if (jurnal) jurnal.push(function () { rows.forEach(function () { var r = d.rows.pop(); delete d.idx[r[pk]]; }); });
      tandaiUbah();
    },
    update: function (t, id, patch) {
      var r = DB.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.');
      var lama = {}; Object.keys(patch).forEach(function (k) { lama[k] = r[k]; r[k] = patch[k]; });
      if (jurnal) jurnal.push(function () { Object.keys(lama).forEach(function (k) { r[k] = lama[k]; }); });
      tandaiUbah();
    },
    hapus: function (t, id) {
      var d = tabel(t), i = d.idx[id]; if (i === undefined) return;
      var r = d.rows[i]; d.rows.splice(i, 1); reindeks(t);
      if (jurnal) jurnal.push(function () { d.rows.splice(i, 0, r); reindeks(t); });
      tandaiUbah();
    }
  };
  function reindeks(t) { var d = tabel(t), pk = CC.TABEL[t][0]; d.idx = {}; d.rows.forEach(function (r, i) { d.idx[r[pk]] = i; }); }

  var simpanTertunda = null;
  function tandaiUbah() {
    if (!LS() || simpanTertunda) return;
    simpanTertunda = setTimeout(function () { simpanTertunda = null; simpanLokal(); }, 400);
  }
  function simpanLokal() {
    try {
      var o = { v: CC.VERSI, t: {}, seq: mem.seq, props: mem.props, folder: mem.folder };
      Object.keys(mem.tabel).forEach(function (k) { o.t[k] = mem.tabel[k].rows; });
      LS().setItem(KUNCI_SIMPAN, JSON.stringify(o));
      try { LS().setItem(KUNCI_SIMPAN + '_berkas', JSON.stringify(mem.berkas)); } catch (e) { /* kuota penuh: berkas besar tidak disimpan */ }
    } catch (e) { }
  }
  function muatLokal() {
    try {
      var raw = LS() && LS().getItem(KUNCI_SIMPAN); if (!raw) return false;
      var o = JSON.parse(raw); if (o.v !== CC.VERSI) return false;
      Object.keys(o.t).forEach(function (k) { mem.tabel[k] = { rows: o.t[k], idx: {} }; reindeks(k); });
      mem.seq = o.seq || {}; mem.props = o.props || mem.props; mem.folder = o.folder || {};
      try { mem.berkas = JSON.parse(LS().getItem(KUNCI_SIMPAN + '_berkas') || '{}'); } catch (e) { mem.berkas = {}; }
      return true;
    } catch (e) { return false; }
  }

  /* ---------- Berkas (pengganti Google Drive) ---------- */
  function simpanBerkas(f, hid, jalur, o) {
    o = o || {};
    var id = 'F' + hexAcak(12), tipe = (String(f.dataUrl).match(/^data:([^;,]+)/) || [])[1] || 'application/octet-stream';
    mem.berkas[id] = { dataUrl: f.dataUrl, nama: o.nama || f.nama || id, tipe: tipe };
    if (o.folderId) (mem.folder[o.folderId] = mem.folder[o.folderId] || []).push(id);
    var gambar = /^image\//.test(tipe);
    return { ref: 'mem:' + id, url: f.dataUrl, thumb: gambar ? f.dataUrl : '', tipe: tipe, ukuran: Math.round((String(f.dataUrl).length - String(f.dataUrl).indexOf(',')) * 0.75), gambar: gambar };
  }

  CC.env = {
    demo: true,
    db: DB,
    now: function () { return new Date(); },
    uuid: uuid,
    hmac: function (s, kunci) { return b64url(hmacBytes(RAHASIA[kunci || 'sesi'], CC.utf8e(s))); },
    hashSandi: function (s, salt) { return b64url(hmacBytes(RAHASIA.sandi, CC.utf8e(salt + ':' + s))); },
    salt: function () { return hexAcak(16); },
    otp: function () { return String(100000 + Math.floor(rand() * 900000)); },
    sandiAcak: function (n) { var h = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = ''; while (s.length < (n || 10)) s += h[Math.floor(rand() * h.length)]; return /\d/.test(s) ? s : s.slice(1) + '7'; },
    cache: {
      get: function (k) { var c = mem.cache[k]; if (!c) return null; if (c.x < Date.now()) { delete mem.cache[k]; return null; } return c.v; },
      put: function (k, v, ttl) { mem.cache[k] = { v: String(v), x: Date.now() + (ttl || 600) * 1000 }; },
      remove: function (k) { delete mem.cache[k]; }
    },
    seq: function (k) { mem.seq[k] = (mem.seq[k] || 0) + 1; var n = mem.seq[k]; if (jurnal) jurnal.push(function () { mem.seq[k] = n - 1; }); return n; },
    simpanBerkas: simpanBerkas,
    ambilBerkas: function (ref) { var b = mem.berkas[String(ref).replace(/^mem:/, '')]; if (!b) throw CC.galat('NOT_FOUND', 'Berkas contoh tidak tersedia (mode demo).'); return { dataUrl: b.dataUrl, tipe: b.tipe, nama: b.nama }; },
    buatFolder: function (hid, jalur) { var id = 'D' + hexAcak(10); mem.folder[id] = []; return { id: id, url: '' }; },
    buatFolderTenant: function () { return ''; },
    daftarBerkas: function (fid) { return (mem.folder[fid] || []).map(function (id) { var b = mem.berkas[id]; return b ? { nama: b.nama, url: b.dataUrl, thumb: /^image\//.test(b.tipe) ? b.dataUrl : '', tipe: b.tipe, gambar: /^image\//.test(b.tipe) } : null; }).filter(Boolean); },
    prop: function (k) { return mem.props[k] || ''; },
    setProp: function (k, v) { mem.props[k] = v; tandaiUbah(); },
    samarkan: function (v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); },
    appUrl: function () { try { return G.location ? G.location.href.split('#')[0].split('?')[0] : ''; } catch (e) { return ''; } },
    nq: function (n) { antre += (n || 1); },
    /* v1.1: AI tiruan — membaca "bukti" sesuai tagihan (petunjuk) agar alur lunas otomatis bisa dicoba */
    ai: function (prompt, opsi) {
      var st = aiStatusDemo(); if (!st.siap) { var e = new Error('Belum ada penyedia AI aktif dengan kunci API.'); e.percobaan = []; throw e; }
      var pt = (opsi && opsi.petunjuk) || {}, d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var rek = String(pt.rekening || '').replace(/[^\d]/g, '');
      return { data: { bukti_transfer: true, berhasil: true, nominal: pt.total || (50 + Math.floor(rand() * 20)) * 5000, tanggal: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), jam: pad(d.getHours()) + ':' + pad(d.getMinutes()),
        bank_pengirim: 'BCA', nama_pengirim: pt.nama || 'Warga', bank_tujuan: 'BSI', rekening_tujuan: rek ? '****' + rek.slice(-4) : '', nama_penerima: pt.atas_nama || '', no_referensi: 'DEMO' + hexAcak(10).toUpperCase(), berita: 'Iuran', keyakinan: 0.94 },
        penyedia: st.penyedia[0] || 'Simulasi', model: 'simulasi-demo', ms: 900, percobaan: [] };
    },
    aiStatus: function () { return aiStatusDemo(); },
    lock: function (fn) {
      jurnal = [];
      try { var r = fn(); jurnal = null; return r; }
      catch (e) { var j = jurnal; jurnal = null; if (!e.tetapSimpan) for (var i = j.length - 1; i >= 0; i--) j[i](); throw e; }
    },
    log: function (s) { if (G.console) console.warn(s); }
  };
  var antre = 0;

  /* ---------- v1.1: tiruan modul Penyedia AI (skill setup-ai-api) untuk mode demo ---------- */
  var AI_KATALOG = { kebutuhan: 'gambar', urutan: ['gemini', 'groq', 'openrouter', 'mistral'], preset: {
    gemini: { penyedia: 'Google Gemini', jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', kunciUrl: 'https://aistudio.google.com/apikey', batas: 'Paket gratis AI Studio: cek kuota harian di aistudio.google.com', model: [{ id: 'gemini-flash-latest', ket: 'Flash terbaru (alias, ikut diperbarui Google)', gambar: true }, { id: 'gemini-flash-lite-latest', ket: 'Flash-Lite terbaru (alias) — paling hemat & cepat', gambar: true }, { id: 'gemini-3.5-flash', ket: 'Gemini 3.5 Flash (versi tetap)', gambar: true }] },
    groq: { penyedia: 'Groq', jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1', kunciUrl: 'https://console.groq.com/keys', batas: 'Cek batas per menit/hari di console.groq.com', model: [{ id: 'qwen/qwen3.8-27b', ket: 'Qwen 3.8 27B — teks + gambar (preview)', gambar: true }, { id: 'llama-3.3-70b-versatile', ket: 'Llama 3.3 70B — teks saja', gambar: false }] },
    openrouter: { penyedia: 'OpenRouter', jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1', kunciUrl: 'https://openrouter.ai/settings/keys', batas: 'Model gratis (:free) dibatasi per hari; cek openrouter.ai/models', model: [{ id: 'openrouter/free', ket: 'Router model gratis — teks + gambar', gambar: true, gratis: true }] },
    mistral: { penyedia: 'Mistral', jenis: 'openai', endpoint: 'https://api.mistral.ai/v1', kunciUrl: 'https://console.mistral.ai/api-keys', batas: 'Cek batas paket di console.mistral.ai', model: [{ id: 'mistral-small-latest', ket: 'Mistral Small terbaru — teks + gambar, hemat', gambar: true }, { id: 'open-mistral-nemo', ket: 'Mistral Nemo — teks saja', gambar: false }] } } };
  function presetDari(ep) { ep = String(ep || ''); return /generativelanguage/.test(ep) ? 'gemini' : /groq/.test(ep) ? 'groq' : /openrouter/.test(ep) ? 'openrouter' : /mistral/.test(ep) ? 'mistral' : 'lain'; }
  function aiSeedDemo() {
    if (DB.all('Pengaturan_AI').length) return;
    DB.insert('Pengaturan_AI', AI_KATALOG.urutan.map(function (k, i) { var p = AI_KATALOG.preset[k]; return { ID_AI: 'AI-00' + (i + 1), Penyedia: p.penyedia, Model: p.model[0].id, Urutan_Prioritas: i + 1, Status_Aktif: 'Aktif', Batas_Harian_Catatan: p.batas, Jenis_API: p.jenis, Endpoint: p.endpoint, Diperbarui: CC.u.waktu() }; }));
    mem.props['AI_KEY_AI-001'] = 'AIzaDEMO-kunci-simulasi-001';
  }
  function aiDaftarDemo() { return DB.all('Pengaturan_AI').map(function (r) { return { id: r.ID_AI, penyedia: r.Penyedia, model: r.Model, urutan: +r.Urutan_Prioritas || 99, aktif: r.Status_Aktif === 'Aktif', jenis: r.Jenis_API === 'gemini' ? 'gemini' : 'openai', endpoint: r.Endpoint, preset: presetDari(r.Endpoint), batas: r.Batas_Harian_Catatan || '', punyaKunci: !!mem.props['AI_KEY_' + r.ID_AI] }; }).sort(function (a, b) { return a.urutan - b.urutan; }); }
  function aiStatusDemo() { var s = aiDaftarDemo().filter(function (p) { return p.aktif && p.punyaKunci; }); return { siap: s.length > 0, penyedia: s.map(function (p) { return p.penyedia + ' · ' + p.model + ' (simulasi)'; }) }; }
  function okE(d, m) { return { success: true, data: d === undefined ? null : d, message: m || '' }; }
  function gagalE(m) { return { success: false, data: null, message: m }; }
  function pasangAiDemo() {
    var SA = ['superadmin'], samar = CC.env.samarkan;
    CC.aksi('ai.list', SA, function () { return okE(aiDaftarDemo().map(function (p) { return Object.assign({}, p, { kunci: samar(mem.props['AI_KEY_' + p.id]), hariIni: 0, berhasil: 0, gagal: 0, rataMs: 0, errTerakhir: '', dingin: false, kunciUrl: (AI_KATALOG.preset[p.preset] || {}).kunciUrl || '' }); })); });
    CC.aksi('ai.katalog', SA, function () { return okE(AI_KATALOG); });
    CC.aksi('ai.model', SA, function (ctx, d) { var p = aiDaftarDemo().filter(function (x) { return x.id === d.id; })[0]; if (!p) return gagalE('Penyedia tidak ditemukan.'); return okE({ id: p.id, penyedia: p.penyedia, model: p.model, kebutuhan: 'gambar', rekomendasi: (AI_KATALOG.preset[p.preset] || { model: [] }).model, langsung: null, diambil: '', galat: d.muat || d.segar ? 'Mode demo: daftar model langsung dari penyedia tidak dimuat' : '' }); });
    CC.aksi('ai.simpan', SA, function (ctx, d) {
      return CC.env.lock(function () {
        if (d.urutanIds) { d.urutanIds.forEach(function (id, i) { if (DB.get('Pengaturan_AI', id)) DB.update('Pengaturan_AI', id, { Urutan_Prioritas: i + 1 }); }); return okE(null, 'Urutan prioritas disimpan.'); }
        if (d.id && d.hanyaModel) { if (!/^[\w.:\/@+~-]{2,120}$/.test(String(d.model || ''))) return gagalE('ID model tidak valid.'); DB.update('Pengaturan_AI', d.id, { Model: d.model }); return okE({ id: d.id, model: d.model }, 'Model disimpan: ' + d.model + '.'); }
        var pre = AI_KATALOG.preset[d.preset] || null, rec = { Penyedia: d.penyedia || (pre && pre.penyedia), Model: d.model || (pre && pre.model[0].id), Status_Aktif: d.aktif === false ? 'Nonaktif' : 'Aktif', Jenis_API: d.jenis || (pre && pre.jenis) || 'openai', Endpoint: d.endpoint || (pre && pre.endpoint) || '', Batas_Harian_Catatan: d.batas || '' };
        if (!rec.Penyedia || !rec.Model) return gagalE('Nama penyedia dan model wajib diisi.');
        if (!/^https:\/\//.test(rec.Endpoint)) return gagalE('Endpoint harus diawali https://');
        if (d.id) { DB.update('Pengaturan_AI', d.id, rec); return okE({ id: d.id }, 'Penyedia AI diperbarui.'); }
        rec.ID_AI = 'AI-' + ('00' + (DB.all('Pengaturan_AI').length + 1)).slice(-3); rec.Urutan_Prioritas = DB.all('Pengaturan_AI').length + 1; DB.insert('Pengaturan_AI', [rec]);
        return okE({ id: rec.ID_AI }, 'Penyedia AI ditambahkan. Isi kunci API-nya.');
      });
    });
    CC.aksi('ai.kunci', SA, function (ctx, d) { var v = String(d.nilai || '').trim(); if (v === '__HAPUS__') { delete mem.props['AI_KEY_' + d.id]; tandaiUbah(); return okE({ id: d.id, ada: false, samar: '' }, 'Kunci API dihapus.'); } if (!v || /\s/.test(v)) return gagalE('Format kunci API tidak valid (tanpa spasi).'); mem.props['AI_KEY_' + d.id] = v; tandaiUbah(); return okE({ id: d.id, ada: true, samar: samar(v) }, 'Kunci API tersimpan (mode demo: hanya di peramban ini).'); });
    CC.aksi('ai.hapus', SA, function (ctx, d) { return CC.env.lock(function () { DB.hapus('Pengaturan_AI', d.id); delete mem.props['AI_KEY_' + d.id]; return okE(null, 'Penyedia dihapus beserta kunci API-nya.'); }); });
    CC.aksi('ai.uji', SA, function (ctx, d) { var p = aiDaftarDemo().filter(function (x) { return x.id === d.id; })[0]; if (!p) return gagalE('Penyedia tidak ditemukan.'); if (!p.punyaKunci) return gagalE('Kunci API belum diisi.'); return okE({ ms: 850, model: d.model || p.model }, p.penyedia + ' · ' + (d.model || p.model) + ' tersambung (simulasi demo, 850 ms).'); });
  }

  /* ---------- Simulasi pengiriman WA (pengganti pemicu 1 menit) ---------- */
  function kurasWA(maks) {
    var n = 0;
    DB.all('AntreanWA').filter(function (x) { return x.status === 'Antre'; }).sort(function (a, b) { return a.prioritas - b.prioritas; }).slice(0, maks || 8).forEach(function (x) {
      var gagal = String(x.no_tujuan).slice(-2) === '13';
      DB.update('AntreanWA', x.id, { status: gagal ? 'Gagal' : 'Terkirim', percobaan: 1, terkirim_pada: gagal ? '' : CC.u.waktu(), respons: gagal ? 'Simulasi: nomor tidak terdaftar WhatsApp' : 'Simulasi demo (tidak benar-benar dikirim)' });
      n++;
    });
    return n;
  }

  /* ---------- Server tiruan: kontrak sama dengan doPost GAS ---------- */
  function jalankan(req) {
    antre = 0;
    if (req.action === 'notif.kuras') return { ok: true, data: { terkirim: kurasWA(10) } };
    if (req.action === 'demo.reset') { if (LS()) { LS().removeItem(KUNCI_SIMPAN); LS().removeItem(KUNCI_SIMPAN + '_berkas'); } return { ok: true, data: { pesan: 'Data demo dikembalikan ke awal. Muat ulang halaman.' } }; }
    var a = CC.A[req.action];
    var res;
    if (req.action === 'batch') {
      res = { ok: true, data: ((req.payload && req.payload.calls) || []).slice(0, 10).map(function (c) { var x = CC.A[c.action]; if (!x || x.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return CC.handle({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah;
      if (sesudah) delete req.payload._sesudah;
      res = CC.handle(req);
      if (res.ok && sesudah) {
        var tok = res.tokenBaru || (res.data && res.data.token) || req.token;
        res.sesudah = sesudah.slice(0, 6).map(function (c) { var x = CC.A[c[0]]; if (!x || x.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } }; return CC.handle({ action: c[0], token: tok, payload: c[1] || {} }); });
      }
    }
    res.v = CC.VERSI; res.ms = 0;
    if (antre > 0) res.nq = antre;
    return JSON.parse(JSON.stringify(res));
  }

  var Demo = G.DemoServer = {
    siap: false,
    mulai: function () {
      if (Demo.siap) return;
      CC.muatModul(); pasangAiDemo();
      if (!muatLokal()) {
        Object.keys(CC.TABEL).forEach(tabel);
        CC.env.lock(function () { CC.seedContoh({ sandi: 'demo1234' }); aiSeedDemo(); });
        simpanLokal();
      }
      Demo.siap = true;
    },
    panggil: function (req, latensi) {
      Demo.mulai();
      var t0 = Date.now(), res = jalankan(JSON.parse(JSON.stringify(req)));
      res.ms = Date.now() - t0;
      var tunda = latensi != null ? latensi : 84 + Math.floor(rand() * 56);
      return new Promise(function (ok) { setTimeout(function () { ok(res); }, tunda); });
    },
    panggilSinkron: function (req) { Demo.mulai(); return jalankan(JSON.parse(JSON.stringify(req))); },
    reset: function () { if (LS()) { LS().removeItem(KUNCI_SIMPAN); LS().removeItem(KUNCI_SIMPAN + '_berkas'); } mem.tabel = {}; mem.berkas = {}; mem.folder = {}; mem.seq = {}; Demo.siap = false; },
    akun: [
      { peran: 'Admin (Ketua RT)', nama: 'Budi Santoso', login: '081234500001' },
      { peran: 'Bendahara', nama: 'Siti Wahyuni', login: '081234500002' },
      { peran: 'Sekretaris', nama: 'Andi Pratama', login: '081234500003' },
      { peran: 'Warga', nama: 'Sari Rahmawati', login: '081234500005' },
      { peran: 'Petugas', nama: 'Agus Salim', login: '081234500004' },
      { peran: 'Super Admin', nama: 'Pengelola platform', login: 'superadmin' }
    ],
    sandi: 'demo1234',
    _mem: mem
  };
})(typeof window !== 'undefined' ? window : globalThis);
