/* =====================================================================
   WargaHuma — LOGIKA INTI (murni, tanpa Google API)
   Dipakai bersama oleh server (Google Apps Script) dan mode demo (peramban).
   Sumber asli: frontend/js/logika-inti.js → disalin ke backend/Logika_Inti.gs
   oleh tools/build.js. Ubah di sini, lalu jalankan: node tools/build.js
   Isi: utilitas, skema tabel, RBAC, sesi HMAC, login/daftar/OTP, boot,
        notifikasi lonceng, pencarian, pengaturan, pengguna, tenant, audit.
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
CC.A = CC.A || {};
CC.VERSI = '1.3.0';
/* Muat semua modul (dipanggil adaptor server/demo sebelum aksi pertama) */
CC.muatModul = function () { if (CC._dimuat) return; CC._dimuat = true; (CC._modul || []).forEach(function (fn) { fn(); }); };
CC.APP = 'WargaHuma';

/* ---------------- Skema tabel (kolom pertama = kunci utama) ---------------- */
CC.TABEL = {
  Perumahan: ['housing_id', 'nama', 'alamat', 'kota', 'rt_rw', 'rekening_bank', 'no_rekening', 'atas_nama', 'logo_url', 'folder_drive_id', 'jatuh_tempo_hari', 'target_kepatuhan', 'status', 'dibuat_pada', 'ai_auto_lunas'],
  Rumah: ['rumah_id', 'housing_id', 'blok', 'nomor', 'tipe', 'status_huni', 'pemilik_warga_id', 'catatan', 'dibuat_pada'],
  RiwayatHuni: ['id', 'housing_id', 'rumah_id', 'warga_id', 'peran_huni', 'tgl_masuk', 'tgl_keluar', 'catatan'],
  Warga: ['warga_id', 'housing_id', 'rumah_id', 'nama', 'nik_kk', 'hubungan_keluarga', 'no_wa', 'email', 'tipe', 'kontak_darurat', 'status_verifikasi', 'opt_out_wa', 'aktif', 'dibuat_pada'],
  Pengguna: ['user_id', 'housing_id', 'warga_id', 'nama', 'login', 'hash_sandi', 'salt', 'peran', 'aktif', 'login_terakhir', 'sesi_min', 'gagal_login', 'kunci_sampai', 'dibuat_pada', 'wajib_ganti_sandi'],
  JenisIuran: ['iuran_id', 'housing_id', 'nama', 'nominal', 'periode', 'berlaku_untuk', 'target', 'aktif', 'dibuat_pada'],
  Potongan: ['potongan_id', 'housing_id', 'rumah_id', 'iuran_id', 'tipe', 'nilai', 'mulai', 'sampai', 'alasan', 'aktif', 'dibuat_oleh', 'dibuat_pada'],
  Tagihan: ['tagihan_id', 'housing_id', 'rumah_id', 'iuran_id', 'nama', 'periode', 'nominal_asal', 'potongan', 'nominal', 'status', 'jatuh_tempo', 'bayar_id', 'tgl_lunas', 'catatan', 'dibuat_pada'],
  Pembayaran: ['bayar_id', 'housing_id', 'rumah_id', 'warga_id', 'daftar_tagihan_id', 'total', 'metode', 'url_bukti', 'status', 'alasan_tolak', 'diverifikasi_oleh', 'tgl_bayar', 'tgl_verifikasi', 'no_kwitansi', 'catatan', 'ai_status', 'ai_hasil'],
  BukuKas: ['kas_id', 'housing_id', 'tanggal', 'jenis', 'kategori', 'nominal', 'keterangan', 'url_nota', 'ref_bayar_id', 'dicatat_oleh', 'dibuat_pada'],
  Kegiatan: ['kegiatan_id', 'housing_id', 'judul', 'jenis', 'tanggal', 'tahun', 'deskripsi', 'folder_drive_url', 'folder_id', 'sampul', 'jumlah_foto', 'jumlah_berkas', 'akses', 'dibuat_oleh', 'dibuat_pada'],
  Dokumen: ['dokumen_id', 'housing_id', 'judul', 'kategori', 'url_berkas', 'berkas_id', 'tipe', 'ukuran', 'akses', 'diunggah_oleh', 'tanggal'],
  Pengumuman: ['id', 'housing_id', 'judul', 'isi', 'kategori', 'mulai', 'berlaku_sampai', 'disematkan', 'target', 'target_blok', 'kirim_wa', 'jumlah_wa', 'dibuat_oleh', 'dibuat_pada'],
  Agenda: ['agenda_id', 'housing_id', 'judul', 'tanggal', 'jam_mulai', 'jam_selesai', 'lokasi', 'keterangan', 'label'],
  Laporan: ['tiket_id', 'housing_id', 'pelapor_warga_id', 'rumah_id', 'judul', 'kategori', 'deskripsi', 'url_foto', 'lokasi', 'status', 'ditangani_oleh', 'catatan', 'dibuat_pada', 'diperbarui_pada'],
  Polling: ['polling_id', 'housing_id', 'pertanyaan', 'opsi', 'mulai', 'selesai', 'satu_suara_per', 'dibuat_oleh', 'dibuat_pada'],
  SuaraPolling: ['id', 'housing_id', 'polling_id', 'rumah_id', 'warga_id', 'pilihan', 'waktu'],
  AntreanWA: ['id', 'housing_id', 'no_tujuan', 'nama', 'pesan', 'jenis', 'prioritas', 'status', 'percobaan', 'dijadwalkan', 'terkirim_pada', 'respons', 'ref_id', 'dibuat_pada'],
  TemplateWA: ['template_id', 'housing_id', 'kejadian', 'isi_template', 'aktif'],
  AuditLog: ['id', 'housing_id', 'user_id', 'nama_user', 'aksi', 'entitas', 'entitas_id', 'data_lama', 'data_baru', 'waktu'],
  Ringkasan: ['id', 'housing_id', 'kunci', 'nilai', 'diperbarui_pada'],
  /* v1.1: berita & dokumentasi kegiatan warga */
  Berita: ['berita_id', 'housing_id', 'judul', 'kategori', 'ringkasan', 'isi', 'sampul', 'foto', 'kegiatan_id', 'status', 'disematkan', 'penulis', 'dibuat_pada', 'diperbarui_pada'],
  /* v1.1: penyedia AI (skill setup-ai-api) — global untuk semua perumahan; kunci API TIDAK di sini (Script Properties) */
  Pengaturan_AI: ['ID_AI', 'Penyedia', 'Model', 'Urutan_Prioritas', 'Status_Aktif', 'Pemakaian_Hari_Ini', 'Batas_Harian_Catatan', 'Jenis_API', 'Endpoint', 'Tanggal_Pemakaian', 'Total_Berhasil', 'Total_Gagal', 'Rata_ms', 'Terakhir_Error', 'Diperbarui']
};
/* v1.1: sandi awal akun yang didaftarkan kolektif oleh pengurus — wajib diganti saat pertama masuk */
CC.SANDI_DEFAULT = '12345678';
/* Aksi yang tetap boleh dipanggil selama pengguna wajib mengganti sandi */
CC.AKSI_SAAT_WAJIB_GANTI = { 'auth.boot': 1, 'auth.gantiSandi': 1, 'auth.logoutSemua': 1 };
/* Kolom angka (selain ini disimpan sebagai teks '@' agar 08xx, periode, NIK tidak berubah) */
CC.KOLOM_ANGKA = { nominal: 1, nominal_asal: 1, potongan: 1, total: 1, nilai_angka: 1, percobaan: 1, gagal_login: 1, jatuh_tempo_hari: 1, target_kepatuhan: 1, jumlah_foto: 1, jumlah_berkas: 1, jumlah_wa: 1, ukuran: 1, prioritas: 1 };

CC.PERAN = { superadmin: 'Super Admin', admin: 'Admin Perumahan', bendahara: 'Bendahara', sekretaris: 'Sekretaris', warga: 'Warga', petugas: 'Petugas' };
var PENGURUS_ = ['superadmin', 'admin', 'bendahara', 'sekretaris'];
var SEMUA_ = PENGURUS_.concat(['warga', 'petugas']);
CC.R = { PENGURUS: PENGURUS_, SEMUA: SEMUA_, KELOLA: ['admin'], KEU: ['admin', 'bendahara'], INFO: ['admin', 'sekretaris'] };

CC.KATEGORI_KAS = {
  Masuk: ['Iuran', 'Donasi', 'Sewa Fasilitas', 'Lainnya'],
  Keluar: ['Keamanan', 'Kebersihan', 'Pemeliharaan', 'Listrik & Air', 'Sosial', 'Kegiatan', 'Operasional', 'Lainnya']
};

CC.TEMPLATE_DEFAULT = {
  TagihanTerbit: 'Yth. {nama} ({blok}),\nTagihan iuran *{periode}* sebesar *{nominal}* telah terbit. Jatuh tempo: {jatuh_tempo}.\nBayar & unggah bukti transfer di: {link}\n— Pengurus {perumahan}',
  Lunas: 'Terima kasih {nama} ({blok}). Pembayaran *{nominal}* untuk {periode} telah *DISETUJUI*.\nNo. kwitansi: {kwitansi}\nUnduh kwitansi: {link}\n— Bendahara {perumahan}',
  Ditolak: 'Mohon maaf {nama} ({blok}), bukti pembayaran {nominal} untuk {periode} *DITOLAK*.\nAlasan: {alasan}\nSilakan unggah ulang di: {link}\n— Bendahara {perumahan}',
  Pengumuman: '*[{kategori}] {judul}*\n\n{isi}\n\nBerlaku s.d. {berlaku}\n— Pengurus {perumahan}',
  Pengingat: 'Yth. {nama} ({blok}), pengingat iuran *{periode}* sebesar *{nominal}* jatuh tempo *{jatuh_tempo}*. Abaikan pesan ini bila sudah membayar.\n{link}\n— {perumahan}',
  Akun: 'Halo {nama}, akun WargaHuma Anda untuk rumah {blok} *{status}*. {catatan}\n{link}',
  StatusLaporan: 'Halo {nama}, laporan Anda "{judul}" ({kode}) kini berstatus *{status}*. {catatan}\n— Pengurus {perumahan}',
  OTP: 'Kode reset sandi WargaHuma Anda: *{kode}*. Berlaku 10 menit. Jangan bagikan kode ini kepada siapa pun.'
};
CC.KEJADIAN_WA = { TagihanTerbit: 'Tagihan terbit', Lunas: 'Pembayaran disetujui', Ditolak: 'Pembayaran ditolak', Pengumuman: 'Pengumuman', Pengingat: 'Pengingat jatuh tempo', Akun: 'Verifikasi akun', StatusLaporan: 'Status laporan lingkungan', OTP: 'Kode OTP reset sandi' };

/* ---------------- Utilitas ---------------- */
var U = CC.u = {
  BULAN: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  BLN: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  pad: function (n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; },
  now: function () { return CC.env.now(); },
  tgl: function (d) { d = d || U.now(); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); },
  waktu: function (d) { d = d || U.now(); return U.tgl(d) + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()) + ':' + U.pad(d.getSeconds()); },
  periode: function (d) { d = d || U.now(); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1); },
  geserPeriode: function (p, n) { var y = +String(p).slice(0, 4), m = +String(p).slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + U.pad(m + 1); },
  keDate: function (s) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
  },
  tambahHari: function (tgl, n) { var d = U.keDate(tgl) || U.now(); d.setDate(d.getDate() + n); return U.tgl(d); },
  labelPeriode: function (p) { p = String(p || ''); var m = +p.slice(5, 7); return m ? U.BULAN[m - 1] + ' ' + p.slice(0, 4) : p; },
  labelPeriodePendek: function (p) { p = String(p || ''); var m = +p.slice(5, 7); return m ? U.BLN[m - 1] + ' ' + p.slice(0, 4) : p; },
  labelTgl: function (s) { var d = U.keDate(s); return d ? d.getDate() + ' ' + U.BLN[d.getMonth()] + ' ' + d.getFullYear() : ''; },
  num: function (v) { if (typeof v === 'number') return isFinite(v) ? v : 0; var n = Number(String(v == null ? '' : v).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; },
  str: function (v) { return v == null ? '' : String(v).trim(); },
  rp: function (n) { n = Math.round(U.num(n)); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '-Rp ' : 'Rp ') + s; },
  hp62: function (v) {
    var s = String(v == null ? '' : v).replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (/^0/.test(s)) s = '62' + s.slice(1); else if (/^8/.test(s)) s = '62' + s;
    return s;
  },
  hpValid: function (v) { return /^628\d{7,12}$/.test(U.hp62(v)); },
  emailValid: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); },
  normLogin: function (v) { v = U.str(v).toLowerCase(); if (!v) return ''; if (v.indexOf('@') > 0) return v; if (/^[+\d\s-]{8,}$/.test(v)) return U.hp62(v); return v; },
  id: function (pfx) { return pfx + '-' + String(CC.env.uuid()).replace(/-/g, '').slice(0, 10).toUpperCase(); },
  ya: function (v) { return v === true || /^(ya|yes|true|1|y)$/i.test(String(v == null ? '' : v).trim()); },
  samarNama: function (n) { return String(n || '').split(/\s+/).filter(Boolean).map(function (w) { return w.charAt(0) + '***'; }).join(' '); },
  samarHp: function (n) { n = String(n || ''); return n.length > 7 ? n.slice(0, 5) + '****' + n.slice(-3) : n; },
  potong: function (s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; },
  inisial: function (n) { var p = String(n || '?').replace(/^(bpk|bapak|ibu|bu|pak|sdr|sdri)\.?\s+/i, '').split(/\s+/).filter(Boolean); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
};

/* UTF-8 + base64url murni (tanpa btoa / Utilities) */
CC.utf8e = function (s) { var o = []; s = String(s); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); } if (c < 128) o.push(c); else if (c < 2048) o.push(192 | (c >> 6), 128 | (c & 63)); else if (c < 65536) o.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63)); else o.push(240 | (c >> 18), 128 | ((c >> 12) & 63), 128 | ((c >> 6) & 63), 128 | (c & 63)); } return o; };
CC.utf8d = function (b) { var s = '', i = 0; while (i < b.length) { var c = b[i++]; if (c >= 240) { c = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63); c -= 0x10000; s += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 1023)); continue; } if (c >= 224) c = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63); else if (c >= 192) c = ((c & 31) << 6) | (b[i++] & 63); s += String.fromCharCode(c); } return s; };
var B64_ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
CC.b64e = function (s) { var b = CC.utf8e(s), o = ''; for (var i = 0; i < b.length; i += 3) { var n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); o += B64_[(n >> 18) & 63] + B64_[(n >> 12) & 63] + (i + 1 < b.length ? B64_[(n >> 6) & 63] : '') + (i + 2 < b.length ? B64_[n & 63] : ''); } return o; };
CC.b64d = function (s) { var b = [], v = 0, bits = 0; s = String(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); for (var i = 0; i < s.length; i++) { var k = B64_.indexOf(s[i]); if (k < 0) throw new Error('base64'); v = (v << 6) | k; bits += 6; if (bits >= 8) { bits -= 8; b.push((v >> bits) & 255); } } return CC.utf8d(b); };
CC.samaAman = function (a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; };
/* galat yang tetap menyimpan perubahan sebelumnya (mis. hitungan gagal login) — tidak di-rollback */
CC.galatSimpan = function (code, message) { var e = CC.galat(code, message); e.tetapSimpan = true; return e; };
CC.wajib = function (p, daftar) {
  var f = {};
  daftar.forEach(function (k) { if (U.str(p[k]) === '') f[k] = 'Wajib diisi'; });
  if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Lengkapi isian yang wajib.', f);
};
var POLA_RAHASIA_ = /(token|password|sandi|secret|rahasia|api[_-]?key|hash|salt|otp|pin)/i;
CC.redaksi = function (o, d) {
  d = d || 0; if (o === null || typeof o !== 'object' || d > 3) return o;
  if (Array.isArray(o)) return o.map(function (x) { return CC.redaksi(x, d + 1); });
  var out = {}; Object.keys(o).forEach(function (k) { if (k.charAt(0) === '_') return; out[k] = POLA_RAHASIA_.test(k) ? '[DISAMARKAN]' : CC.redaksi(o[k], d + 1); });
  return out;
};

/* ---------------- Akses data ---------------- */
function db_() { return CC.env.db; }
CC.semua = function (t, hid) { var r = db_().all(t); return hid === undefined ? r : r.filter(function (x) { return x.housing_id === hid; }); };
CC.peta = function (rows, k) { var m = {}; rows.forEach(function (r) { m[r[k]] = r; }); return m; };
CC.kelompok = function (rows, k) { var m = {}; rows.forEach(function (r) { (m[r[k]] = m[r[k]] || []).push(r); }); return m; };
/* milik(): salinan baris (bukan referensi) agar nilai lama tetap utuh setelah db.update — penting untuk audit & notifikasi */
CC.milik = function (t, id, hid) { var r = id ? db_().get(t, id) : null; if (!r || (hid !== undefined && r.housing_id !== hid)) throw CC.galat('NOT_FOUND', 'Data tidak ditemukan atau bukan milik perumahan ini.'); return Object.assign({}, r); };
CC.salin = function (o) { return JSON.parse(JSON.stringify(o)); };
CC.labelRumah = function (r) { return r ? (r.blok + '-' + r.nomor) : '-'; };
CC.urutRumah = function (a, b) { return String(a.blok).localeCompare(String(b.blok)) || (U.num(a.nomor) - U.num(b.nomor)) || String(a.nomor).localeCompare(String(b.nomor)); };

CC.audit = function (ctx, aksi, entitas, id, lama, baru) {
  db_().insert('AuditLog', [{
    id: U.id('AUD'), housing_id: ctx.hid || '', user_id: ctx.u ? ctx.u.id : '', nama_user: ctx.u ? ctx.u.nama : 'sistem',
    aksi: aksi, entitas: entitas, entitas_id: id || '',
    data_lama: lama ? JSON.stringify(CC.redaksi(lama)).slice(0, 3000) : '',
    data_baru: baru ? JSON.stringify(CC.redaksi(baru)).slice(0, 3000) : '', waktu: U.waktu()
  }]);
};

/* ---------------- Registrasi aksi + RBAC ---------------- */
CC.aksi = function (nama, roles, fn, o) { o = o || {}; CC.A[nama] = { roles: roles, fn: fn, tulis: !!o.tulis, publik: !!o.publik }; };

CC.terbitkanToken = function (row) {
  var t = U.now().getTime();
  var body = CC.b64e(JSON.stringify({ u: row.user_id, h: row.housing_id, r: row.peran, i: t, x: t + 7 * 864e5 }));
  return body + '.' + CC.env.hmac(body, 'sesi');
};
CC.verifikasiToken = function (token, sesi) {
  try {
    var parts = String(token || '').split('.');
    if (parts.length !== 2 || !CC.samaAman(CC.env.hmac(parts[0], 'sesi'), parts[1])) return null;
    var p = JSON.parse(CC.b64d(parts[0])), t = U.now().getTime();
    if (!p.x || p.x < t) return null;
    var row = db_().get('Pengguna', p.u);
    if (!row || !U.ya(row.aktif)) return null;
    if (row.sesi_min && p.i < U.num(row.sesi_min)) return null;          // logout dari semua perangkat
    if (sesi && t - p.i > 3.5 * 864e5) sesi.tokenBaru = CC.terbitkanToken(row); // sesi bergeser (sliding)
    return { id: row.user_id, peran: row.peran, housing_id: row.housing_id, warga_id: row.warga_id, nama: row.nama, login: row.login, wajibGanti: U.ya(row.wajib_ganti_sandi) };
  } catch (e) { return null; }
};
CC.hidAktif = function (u, p) {
  if (!u) return U.str(p && p.housing_id);
  if (u.peran !== 'superadmin') return u.housing_id;
  var h = U.str(p && p._hid);
  if (h) return h;
  var t = CC.semua('Perumahan').filter(function (x) { return x.status !== 'Nonaktif'; })[0];
  return t ? t.housing_id : '';
};
CC.handle = function (req) {
  var env = CC.env, a = CC.A[req.action], sesi = {};
  try {
    if (!a) throw CC.galat('VALIDATION', 'Aksi tidak dikenal: ' + req.action);
    var p = req.payload || {}, u = null;
    if (!a.publik) {
      u = CC.verifikasiToken(req.token, sesi);
      if (!u) throw CC.galat('AUTH_REQUIRED', 'Sesi Anda berakhir. Silakan masuk kembali.');
      if (a.roles && a.roles.indexOf(u.peran) < 0) throw CC.galat('FORBIDDEN', 'Peran Anda tidak memiliki akses untuk tindakan ini.');
      if (u.wajibGanti && !CC.AKSI_SAAT_WAJIB_GANTI[req.action]) throw CC.galat('GANTI_SANDI', 'Ganti kata sandi awal Anda terlebih dahulu.');
    }
    var ctx = { u: u, hid: CC.hidAktif(u, p), p: p };
    if (u && u.peran === 'superadmin' && ctx.hid && !db_().get('Perumahan', ctx.hid)) throw CC.galat('NOT_FOUND', 'Perumahan tidak ditemukan.');
    var data = a.tulis ? env.lock(function () { return a.fn(ctx, p); }) : a.fn(ctx, p);
    var res = { ok: true, data: data === undefined ? null : data };
    if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
    return res;
  } catch (e) {
    if (!e.code && env.log) env.log('ERROR ' + req.action + ': ' + (e.stack || e.message));
    return { ok: false, error: { code: e.code || 'SERVER', message: e.code ? e.message : 'Terjadi kesalahan di server: ' + e.message, fields: e.fields || null } };
  }
};
CC.perluHid = function (ctx) { if (!ctx.hid) throw CC.galat('VALIDATION', 'Pilih perumahan terlebih dahulu.'); return ctx.hid; };
CC.perumahan = function (hid) { return db_().get('Perumahan', hid) || { nama: CC.APP, housing_id: hid }; };

/* Konteks warga yang sedang masuk: baris Warga + Rumah miliknya */
CC.wargaSaya = function (ctx, wajib) {
  var w = ctx.u && ctx.u.warga_id ? db_().get('Warga', ctx.u.warga_id) : null;
  var r = w && w.rumah_id ? db_().get('Rumah', w.rumah_id) : null;
  if (wajib && (!w || !r)) throw CC.galat('FORBIDDEN', 'Akun Anda belum terhubung ke data rumah. Hubungi pengurus.');
  return { w: w, r: r };
};
CC.namaKepala = function (rumah, wargaPerRumah) {
  var ws = (wargaPerRumah[rumah.rumah_id] || []).filter(function (w) { return U.ya(w.aktif) && w.status_verifikasi !== 'Ditolak'; });
  var k = ws.filter(function (w) { return w.warga_id === rumah.pemilik_warga_id && w.tipe === 'Pemilik'; })[0] ||
    ws.filter(function (w) { return w.hubungan_keluarga === 'Kepala Keluarga'; })[0] || ws[0];
  return k || null;
};

/* ---------------- Template & antrean WA ---------------- */
CC.isiTemplate = function (tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined && v[k] !== null ? String(v[k]) : ''; }); };
CC.template = function (hid, kejadian) {
  var t = CC.semua('TemplateWA', hid).filter(function (x) { return x.kejadian === kejadian; })[0];
  if (t && !U.ya(t.aktif)) return null;
  return (t && t.isi_template) || CC.TEMPLATE_DEFAULT[kejadian] || '';
};
CC.tautan = function (jalur) { var b = String(CC.env.appUrl ? CC.env.appUrl() : '').replace(/\/+$/, ''); return b ? b + '/#/' + (jalur || '') : ''; };
/* tujuan: {no, email, nama, opt_out}; o: {jenis:'Notif'|'Blast', prioritas, ref, hormatiOptOut} */
CC.barisWA = function (hid, tujuan, pesan, o) {
  o = o || {};
  if (o.hormatiOptOut && U.ya(tujuan.opt_out)) return null;
  var no = U.hp62(tujuan.no), ke = U.hpValid(no) ? no : (U.emailValid(tujuan.email) ? 'email:' + String(tujuan.email).trim().toLowerCase() : '');
  if (!ke || !pesan) return null;
  var jenis = o.jenis || 'Notif';
  return {
    id: U.id('WA'), housing_id: hid, no_tujuan: ke, nama: tujuan.nama || '', pesan: pesan, jenis: jenis,
    prioritas: o.prioritas || (jenis === 'Notif' ? 1 : 5), status: 'Antre', percobaan: 0,
    dijadwalkan: o.jadwal || U.waktu(), terkirim_pada: '', respons: '', ref_id: o.ref || '', dibuat_pada: U.waktu()
  };
};
CC.antreWA = function (rows) { rows = rows.filter(Boolean); if (rows.length) { db_().insert('AntreanWA', rows); CC.env.nq(rows.length); } return rows.length; };
CC.kirimKejadian = function (hid, kejadian, tujuan, vars, o) {
  var tpl = CC.template(hid, kejadian); if (!tpl) return 0;
  var ph = CC.perumahan(hid);
  var v = Object.assign({ perumahan: ph.nama, link: CC.tautan('') }, vars || {});
  return CC.antreWA([CC.barisWA(hid, tujuan, CC.isiTemplate(tpl, v), o)]);
};
CC.tujuanWarga = function (w) { return w ? { no: w.no_wa, email: w.email, nama: w.nama, opt_out: w.opt_out_wa } : {}; };

/* ======================================================================
   AUTENTIKASI (publik)
   ====================================================================== */
function cariPengguna_(login) {
  var l = U.normLogin(login); if (!l) return null;
  return CC.semua('Pengguna').filter(function (u) { return String(u.login).toLowerCase() === l; })[0] || null;
}

CC.aksi('auth.login', null, function (ctx, p) {
  CC.wajib(p, ['login', 'sandi']);
  var row = cariPengguna_(p.login), now = U.now().getTime(), gagal = CC.galat('VALIDATION', 'Nomor WA/email atau kata sandi salah.');
  if (!row) throw gagal;
  if (U.num(row.kunci_sampai) > now) throw CC.galat('LOCKED', 'Terlalu banyak percobaan gagal. Coba lagi dalam ' + Math.ceil((U.num(row.kunci_sampai) - now) / 60000) + ' menit.');
  if (!CC.samaAman(CC.env.hashSandi(p.sandi, row.salt), row.hash_sandi)) {
    var g = U.num(row.gagal_login) + 1;
    db_().update('Pengguna', row.user_id, g >= 5 ? { gagal_login: 0, kunci_sampai: now + 15 * 60000 } : { gagal_login: g });
    if (g >= 5) throw CC.galatSimpan('LOCKED', 'Terlalu banyak percobaan gagal. Akun dikunci 15 menit.');
    throw CC.galatSimpan('VALIDATION', gagal.message);
  }
  if (row.warga_id) {
    var w = db_().get('Warga', row.warga_id);
    if (w && w.status_verifikasi === 'Menunggu') throw CC.galat('PENDING', 'Akun Anda masih menunggu verifikasi pengurus.');
    if (w && w.status_verifikasi === 'Ditolak') throw CC.galat('FORBIDDEN', 'Pendaftaran akun Anda ditolak pengurus. Hubungi pengurus perumahan.');
  }
  if (!U.ya(row.aktif)) throw CC.galat('FORBIDDEN', 'Akun Anda nonaktif. Hubungi pengurus perumahan.');
  db_().update('Pengguna', row.user_id, { gagal_login: 0, kunci_sampai: '', login_terakhir: U.waktu() });
  return { token: CC.terbitkanToken(row), me: { id: row.user_id, nama: row.nama, peran: row.peran, wajibGanti: U.ya(row.wajib_ganti_sandi) } };
}, { tulis: true, publik: true });

CC.aksi('auth.perumahan', null, function () {
  return CC.semua('Perumahan').filter(function (x) { return x.status !== 'Nonaktif'; })
    .map(function (x) { return { housing_id: x.housing_id, nama: x.nama, kota: x.kota, rt_rw: x.rt_rw }; });
}, { publik: true });

CC.aksi('auth.rumahPublik', null, function (ctx, p) {
  var hid = U.str(p.housing_id); if (!hid) return [];
  return CC.semua('Rumah', hid).sort(CC.urutRumah).map(function (r) { return { rumah_id: r.rumah_id, blok: r.blok, nomor: r.nomor }; });
}, { publik: true });

CC.aksi('auth.daftar', null, function (ctx, p) {
  var manual = p.rumah_id === '__manual__';   // v1.3: rumah tidak ada di daftar -> warga mengetik blok & nomor
  CC.wajib(p, ['housing_id', 'rumah_id', 'nama', 'no_wa', 'sandi', 'tipe'].concat(manual ? ['blok_manual', 'nomor_manual'] : []));
  var hid = U.str(p.housing_id), ph = db_().get('Perumahan', hid);
  if (!ph || ph.status === 'Nonaktif') throw CC.galat('VALIDATION', 'Perumahan tidak ditemukan.');
  var rumah, blokM, nomorM;
  if (manual) {
    blokM = U.str(p.blok_manual).replace(/^blok\s*/i, '').toUpperCase(); nomorM = U.str(p.nomor_manual).replace(/^no\.?\s*/i, '');
    if (!/^[A-Z0-9][A-Z0-9 .\/-]{0,9}$/.test(blokM)) throw CC.galat('VALIDATION', 'Blok tidak valid.', { blok_manual: 'Contoh: A, B2, C-1 (maks. 10 karakter)' });
    if (!/^[A-Za-z0-9][A-Za-z0-9 .\/-]{0,9}$/.test(nomorM)) throw CC.galat('VALIDATION', 'Nomor rumah tidak valid.', { nomor_manual: 'Contoh: 12, 7A (maks. 10 karakter)' });
  } else rumah = CC.milik('Rumah', p.rumah_id, hid);
  var no = U.hp62(p.no_wa);
  if (!U.hpValid(no)) throw CC.galat('VALIDATION', 'Nomor WhatsApp tidak valid.', { no_wa: 'Gunakan format 08xx atau 628xx' });
  if (p.email && !U.emailValid(p.email)) throw CC.galat('VALIDATION', 'Email tidak valid.', { email: 'Format email salah' });
  if (String(p.sandi).length < 8) throw CC.galat('VALIDATION', 'Kata sandi minimal 8 karakter.', { sandi: 'Minimal 8 karakter' });
  if (p.nik_kk && !/^\d{16}$/.test(String(p.nik_kk))) throw CC.galat('VALIDATION', 'NIK/KK harus 16 digit angka.', { nik_kk: '16 digit' });
  if (cariPengguna_(no)) throw CC.galat('VALIDATION', 'Nomor WhatsApp ini sudah terdaftar. Silakan masuk atau gunakan Lupa sandi.', { no_wa: 'Sudah terdaftar' });
  var t = U.waktu(), wid = U.id('WRG'), salt = CC.env.salt();
  if (manual) {   // pakai rumah yang sudah ada bila blok & nomor sama; bila belum ada, buat baru dan tandai untuk dicek pengurus
    rumah = CC.semua('Rumah', hid).filter(function (r) { return String(r.blok).toUpperCase() === blokM && String(r.nomor).toUpperCase() === nomorM.toUpperCase(); })[0];
    if (!rumah) {
      rumah = { rumah_id: U.id('RMH'), housing_id: hid, blok: blokM, nomor: nomorM, tipe: '', status_huni: 'Kosong', pemilik_warga_id: '', catatan: 'Diketik warga saat daftar mandiri (' + U.str(p.nama) + ') - mohon dicek pengurus', dibuat_pada: t };
      db_().insert('Rumah', [rumah]);
    }
  }
  db_().insert('Warga', [{ warga_id: wid, housing_id: hid, rumah_id: rumah.rumah_id, nama: U.str(p.nama), nik_kk: U.str(p.nik_kk), hubungan_keluarga: U.str(p.hubungan_keluarga) || 'Kepala Keluarga', no_wa: no, email: U.str(p.email).toLowerCase(), tipe: p.tipe === 'Penyewa' ? 'Penyewa' : 'Pemilik', kontak_darurat: U.str(p.kontak_darurat), status_verifikasi: 'Menunggu', opt_out_wa: 'Tidak', aktif: 'Ya', dibuat_pada: t }]);
  db_().insert('Pengguna', [{ user_id: U.id('USR'), housing_id: hid, warga_id: wid, nama: U.str(p.nama), login: no, hash_sandi: CC.env.hashSandi(p.sandi, salt), salt: salt, peran: 'warga', aktif: 'Tidak', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: t }]);
  return { pesan: 'Pendaftaran terkirim. Akun aktif setelah diverifikasi pengurus ' + ph.nama + '.' };
}, { tulis: true, publik: true });

CC.aksi('auth.lupa', null, function (ctx, p) {
  CC.wajib(p, ['login']);
  var row = cariPengguna_(p.login), c = CC.env.cache;
  var kRate = 'otpr_' + U.normLogin(p.login);
  if (c.get(kRate)) throw CC.galat('VALIDATION', 'Kode baru saja dikirim. Tunggu 1 menit sebelum meminta lagi.');
  c.put(kRate, '1', 60);
  if (row && U.ya(row.aktif)) {
    var kode = CC.env.otp();
    c.put('otp_' + row.user_id, JSON.stringify({ k: kode, g: 0 }), 600);
    var w = row.warga_id ? db_().get('Warga', row.warga_id) : null;
    var tujuan = w ? CC.tujuanWarga(w) : (row.login.indexOf('@') > 0 ? { email: row.login, nama: row.nama } : { no: row.login, nama: row.nama });
    CC.antreWA([CC.barisWA(row.housing_id === '*' ? '' : row.housing_id, tujuan, CC.isiTemplate(CC.TEMPLATE_DEFAULT.OTP, { kode: kode }), { jenis: 'Notif', prioritas: 0 })]);
    if (CC.env.demo) return { pesan: 'Mode demo: kode OTP Anda ' + kode, demoKode: kode };
  }
  return { pesan: 'Bila nomor/email terdaftar, kode OTP telah dikirim via WhatsApp atau email.' };
}, { tulis: true, publik: true });

CC.aksi('auth.reset', null, function (ctx, p) {
  CC.wajib(p, ['login', 'kode', 'sandi']);
  if (String(p.sandi).length < 8) throw CC.galat('VALIDATION', 'Kata sandi minimal 8 karakter.', { sandi: 'Minimal 8 karakter' });
  var row = cariPengguna_(p.login), c = CC.env.cache, err = CC.galat('VALIDATION', 'Kode OTP salah atau kedaluwarsa.');
  if (!row) throw err;
  var raw = c.get('otp_' + row.user_id); if (!raw) throw err;
  var o = JSON.parse(raw);
  if (!CC.samaAman(o.k, U.str(p.kode))) { o.g++; if (o.g >= 5) c.remove('otp_' + row.user_id); else c.put('otp_' + row.user_id, JSON.stringify(o), 600); throw err; }
  c.remove('otp_' + row.user_id);
  var salt = CC.env.salt();
  db_().update('Pengguna', row.user_id, { salt: salt, hash_sandi: CC.env.hashSandi(p.sandi, salt), sesi_min: U.now().getTime(), gagal_login: 0, kunci_sampai: '' });
  return { pesan: 'Kata sandi berhasil diganti. Silakan masuk.' };
}, { tulis: true, publik: true });

CC.aksi('auth.gantiSandi', SEMUA_, function (ctx, p) {
  var row = db_().get('Pengguna', ctx.u.id), wajib = U.ya(row.wajib_ganti_sandi);
  /* Wajib ganti (sandi awal dari pengurus): pengguna baru saja masuk dengan sandi itu, jadi sandi lama tidak ditanya lagi */
  CC.wajib(p, wajib ? ['baru'] : ['lama', 'baru']);
  if (!wajib && !CC.samaAman(CC.env.hashSandi(p.lama, row.salt), row.hash_sandi)) throw CC.galat('VALIDATION', 'Kata sandi lama salah.', { lama: 'Salah' });
  if (String(p.baru).length < 8) throw CC.galat('VALIDATION', 'Kata sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter' });
  if (p.ulang !== undefined && String(p.ulang) !== String(p.baru)) throw CC.galat('VALIDATION', 'Ulangi kata sandi baru dengan sama persis.', { ulang: 'Tidak sama' });
  if (String(p.baru) === CC.SANDI_DEFAULT || CC.samaAman(CC.env.hashSandi(p.baru, row.salt), row.hash_sandi)) throw CC.galat('VALIDATION', 'Gunakan kata sandi baru yang berbeda dari sandi awal.', { baru: 'Harus berbeda dari sandi lama' });
  var salt = CC.env.salt();
  db_().update('Pengguna', row.user_id, { salt: salt, hash_sandi: CC.env.hashSandi(p.baru, salt), wajib_ganti_sandi: '' });
  CC.audit(ctx, wajib ? 'GANTI_SANDI_AWAL' : 'GANTI_SANDI', 'Pengguna', row.user_id);
  return { pesan: 'Kata sandi diganti.' + (wajib ? ' Selamat datang di ' + CC.APP + '!' : '') };
}, { tulis: true });

CC.aksi('auth.logoutSemua', SEMUA_, function (ctx) {
  db_().update('Pengguna', ctx.u.id, { sesi_min: U.now().getTime() + 1 });
  return { pesan: 'Semua sesi di perangkat lain telah diakhiri.' };
}, { tulis: true });

/* ======================================================================
   BOOT: satu panggilan untuk seluruh kerangka aplikasi
   ====================================================================== */
CC.MENU = [
  { id: 'dashboard', label: 'Dashboard', labelWarga: 'Beranda', ikon: 'grid', grup: 'MENU', roles: ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'] },
  { id: 'warga', label: 'Warga & Rumah', ikon: 'home', grup: 'MENU', roles: ['superadmin', 'admin', 'bendahara', 'sekretaris'] },
  { id: 'kolektif', label: 'Daftar Warga Kolektif', ikon: 'user-plus', grup: 'MENU', roles: ['superadmin', 'admin'] },
  { id: 'keuangan', label: 'Keuangan', ikon: 'wallet', grup: 'MENU', roles: ['superadmin', 'admin', 'bendahara', 'sekretaris'] },
  { id: 'tagihan', label: 'Tagihan & Bayar', ikon: 'receipt', grup: 'MENU', roles: ['warga'] },
  { id: 'keluarga', label: 'Keluarga Saya', ikon: 'users', grup: 'MENU', roles: ['warga'] },
  { id: 'kegiatan', label: 'Kegiatan & Dokumen', ikon: 'calendar', grup: 'MENU', roles: ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'] },
  { id: 'berita', label: 'Berita & Dokumentasi', ikon: 'news', grup: 'MENU', roles: SEMUA_ },
  { id: 'pengumuman', label: 'Pengumuman', ikon: 'megaphone', grup: 'MENU', roles: SEMUA_ },
  { id: 'aspirasi', label: 'Aspirasi', ikon: 'message', grup: 'MENU', roles: SEMUA_ },
  { id: 'laporan', label: 'Laporan', labelWarga: 'Laporan Kas', ikon: 'chart', grup: 'MENU', roles: ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'] },
  { id: 'pengaturan', label: 'Pengaturan', ikon: 'settings', grup: 'UMUM', roles: ['superadmin', 'admin'] },
  { id: 'akun', label: 'Akun Saya', ikon: 'user', grup: 'UMUM', roles: SEMUA_ },
  { id: 'bantuan', label: 'Bantuan', ikon: 'help', grup: 'UMUM', roles: SEMUA_ }
];

CC.hitungBadge = function (ctx) {
  var hid = ctx.hid, per = ctx.u.peran, b = {};
  if (!hid) return b;
  if (['superadmin', 'admin', 'bendahara'].indexOf(per) >= 0) b.keuangan = CC.semua('Pembayaran', hid).filter(function (x) { return x.status === 'Menunggu'; }).length;
  if (['superadmin', 'admin'].indexOf(per) >= 0) b.warga = CC.semua('Warga', hid).filter(function (x) { return x.status_verifikasi === 'Menunggu' && U.ya(x.aktif); }).length;
  if (['superadmin', 'admin', 'petugas', 'sekretaris'].indexOf(per) >= 0) b.aspirasi = CC.semua('Laporan', hid).filter(function (x) { return x.status === 'Open'; }).length;
  if (per === 'warga') {
    var ws = CC.wargaSaya(ctx);
    if (ws.r) b.tagihan = CC.semua('Tagihan', hid).filter(function (t) { return t.rumah_id === ws.r.rumah_id && t.status === 'Belum'; }).length;
  }
  Object.keys(b).forEach(function (k) { if (!b[k]) delete b[k]; });
  return b;
};

CC.notifLonceng = function (ctx, badge) {
  var hid = ctx.hid, per = ctx.u.peran, n = [], hariIni = U.tgl(), seminggu = U.tambahHari(hariIni, -7);
  if (!hid) return n;
  if (badge.keuangan) n.push({ ikon: 'wallet', judul: badge.keuangan + ' bukti bayar menunggu verifikasi', ke: 'keuangan?tab=verifikasi', nada: 'warn' });
  if (badge.warga) n.push({ ikon: 'user-plus', judul: badge.warga + ' akun warga menunggu verifikasi', ke: 'warga?tab=verifikasi', nada: 'warn' });
  if (badge.aspirasi) n.push({ ikon: 'alert', judul: badge.aspirasi + ' laporan lingkungan belum ditangani', ke: 'aspirasi', nada: 'danger' });
  if (['superadmin', 'admin', 'sekretaris'].indexOf(per) >= 0) {
    var gagalWA = CC.semua('AntreanWA', hid).filter(function (x) { return x.status === 'Gagal'; }).length;
    if (gagalWA) n.push({ ikon: 'send', judul: gagalWA + ' pesan WhatsApp gagal terkirim', ke: 'pengumuman?tab=status', nada: 'danger' });
  }
  if (per === 'warga') {
    var ws = CC.wargaSaya(ctx);
    if (ws.r) {
      var belum = CC.semua('Tagihan', hid).filter(function (t) { return t.rumah_id === ws.r.rumah_id && t.status === 'Belum'; });
      if (belum.length) n.push({ ikon: 'receipt', judul: belum.length + ' tagihan belum dibayar · ' + U.rp(belum.reduce(function (s, t) { return s + U.num(t.nominal); }, 0)), ke: 'tagihan', nada: 'danger' });
      CC.semua('Pembayaran', hid).filter(function (b) { return b.rumah_id === ws.r.rumah_id && b.tgl_verifikasi >= seminggu && b.status !== 'Menunggu'; })
        .forEach(function (b) { n.push({ ikon: b.status === 'Disetujui' ? 'check' : 'x', judul: 'Pembayaran ' + U.rp(b.total) + (b.status === 'Disetujui' ? ' disetujui' : ' ditolak: ' + b.alasan_tolak), ke: 'tagihan?tab=riwayat', nada: b.status === 'Disetujui' ? 'ok' : 'danger', waktu: b.tgl_verifikasi }); });
      CC.semua('Laporan', hid).filter(function (l) { return ws.w && l.pelapor_warga_id === ws.w.warga_id && l.diperbarui_pada >= seminggu && l.status !== 'Open'; })
        .forEach(function (l) { n.push({ ikon: 'message', judul: 'Laporan "' + U.potong(l.judul, 40) + '" kini ' + l.status, ke: 'aspirasi', nada: l.status === 'Selesai' ? 'ok' : 'warn', waktu: l.diperbarui_pada }); });
    }
  }
  CC.semua('Pengumuman', hid).filter(function (x) { return x.kategori === 'Darurat' && x.mulai <= hariIni && (!x.berlaku_sampai || x.berlaku_sampai >= hariIni); })
    .forEach(function (x) { n.push({ ikon: 'megaphone', judul: 'Darurat: ' + U.potong(x.judul, 50), ke: 'pengumuman', nada: 'danger', waktu: x.dibuat_pada }); });
  return n.slice(0, 12);
};

CC.aksi('auth.boot', SEMUA_, function (ctx) {
  var u = ctx.u, row = db_().get('Pengguna', u.id), ph = ctx.hid ? CC.perumahan(ctx.hid) : null;
  var ws = CC.wargaSaya(ctx), menu = CC.MENU.filter(function (m) { return m.roles.indexOf(u.peran) >= 0; }).map(function (m) {
    return { id: m.id, label: (u.peran === 'warga' && m.labelWarga) || m.label, ikon: m.ikon, grup: m.grup };
  });
  if (u.peran === 'petugas') menu = menu.filter(function (m) { return m.id !== 'dashboard'; });
  var badge = CC.hitungBadge(ctx);
  return {
    me: { id: u.id, nama: u.nama, peran: u.peran, peranLabel: CC.PERAN[u.peran], login: row.login, wajibGanti: U.ya(row.wajib_ganti_sandi), warga_id: u.warga_id, rumah: ws.r ? CC.labelRumah(ws.r) : '', rumah_id: ws.r ? ws.r.rumah_id : '' },
    perumahan: ph ? { housing_id: ph.housing_id, nama: ph.nama, kota: ph.kota, rt_rw: ph.rt_rw, logo_url: ph.logo_url, rekening_bank: ph.rekening_bank, no_rekening: ph.no_rekening, atas_nama: ph.atas_nama } : null,
    tenants: u.peran === 'superadmin' ? CC.semua('Perumahan').map(function (x) { return { housing_id: x.housing_id, nama: x.nama, status: x.status }; }) : null,
    hid: ctx.hid, menu: menu, badge: badge, notif: CC.notifLonceng(ctx, badge),
    beranda: u.peran === 'petugas' ? 'aspirasi' : 'dashboard', versi: CC.VERSI, app: CC.APP
  };
});

/* ======================================================================
   PENCARIAN GLOBAL (Ctrl K)
   ====================================================================== */
CC.aksi('cari.global', PENGURUS_, function (ctx, p) {
  var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase(); if (q.length < 2) return { warga: [], rumah: [], tagihan: [] };
  var rumah = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), hasil = { warga: [], rumah: [], tagihan: [] };
  CC.semua('Warga', hid).forEach(function (w) {
    if (hasil.warga.length < 8 && (String(w.nama).toLowerCase().indexOf(q) >= 0 || String(w.no_wa).indexOf(q.replace(/^0/, '62')) >= 0))
      hasil.warga.push({ warga_id: w.warga_id, nama: w.nama, rumah: CC.labelRumah(rumah[w.rumah_id]), rumah_id: w.rumah_id, status: w.status_verifikasi });
  });
  Object.keys(rumah).forEach(function (k) {
    var r = rumah[k], lbl = CC.labelRumah(r).toLowerCase();
    if (hasil.rumah.length < 8 && (lbl.indexOf(q) >= 0 || ('blok ' + lbl).indexOf(q) >= 0)) hasil.rumah.push({ rumah_id: r.rumah_id, label: CC.labelRumah(r), status: r.status_huni });
  });
  var cocokRumah = {}; hasil.warga.forEach(function (w) { cocokRumah[w.rumah_id] = 1; }); hasil.rumah.forEach(function (r) { cocokRumah[r.rumah_id] = 1; });
  CC.semua('Tagihan', hid).filter(function (t) { return t.status !== 'Batal' && (cocokRumah[t.rumah_id] || String(t.nama).toLowerCase().indexOf(q) >= 0 || t.tagihan_id.toLowerCase() === q); })
    .sort(function (a, b) { return b.periode.localeCompare(a.periode); }).slice(0, 8)
    .forEach(function (t) { hasil.tagihan.push({ tagihan_id: t.tagihan_id, nama: t.nama, rumah: CC.labelRumah(rumah[t.rumah_id]), nominal: U.num(t.nominal), status: t.status }); });
  return hasil;
});

/* ======================================================================
   PENGATURAN: profil perumahan, pengguna & peran, audit, rahasia
   ====================================================================== */
CC.aksi('set.perumahan', ['superadmin', 'admin'], function (ctx) {
  var ph = CC.milik('Perumahan', CC.perluHid(ctx));
  var o = CC.salin(ph); delete o.folder_drive_id; return o;
});

CC.aksi('set.perumahanSimpan', ['superadmin', 'admin'], function (ctx, p) {
  var hid = CC.perluHid(ctx), lama = CC.milik('Perumahan', hid);
  CC.wajib(p, ['nama']);
  var patch = {};
  ['nama', 'alamat', 'kota', 'rt_rw', 'rekening_bank', 'no_rekening', 'atas_nama'].forEach(function (k) { if (p[k] !== undefined) patch[k] = U.str(p[k]); });
  if (p.jatuh_tempo_hari !== undefined) patch.jatuh_tempo_hari = Math.min(28, Math.max(1, U.num(p.jatuh_tempo_hari) || 10));
  if (p.target_kepatuhan !== undefined) patch.target_kepatuhan = Math.min(100, Math.max(1, U.num(p.target_kepatuhan) || 90));
  if (p.logo && p.logo.dataUrl) patch.logo_url = CC.env.simpanBerkas(p.logo, hid, ['Dokumen Resmi'], { publik: true }).url;
  if (p.hapusLogo) patch.logo_url = '';
  db_().update('Perumahan', hid, patch);
  CC.audit(ctx, 'UBAH_PROFIL', 'Perumahan', hid, lama, patch);
  return CC.salin(db_().get('Perumahan', hid));
}, { tulis: true });

CC.aksi('pengguna.list', ['superadmin', 'admin'], function (ctx, p) {
  var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase(), wg = CC.peta(CC.semua('Warga', hid), 'warga_id'), rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id');
  return CC.semua('Pengguna', hid).filter(function (x) { return !q || (x.nama + ' ' + x.login).toLowerCase().indexOf(q) >= 0; })
    .map(function (x) {
      var w = wg[x.warga_id];
      return { user_id: x.user_id, nama: x.nama, login: x.login, peran: x.peran, peranLabel: CC.PERAN[x.peran], aktif: U.ya(x.aktif), warga_id: x.warga_id, rumah: w ? CC.labelRumah(rm[w.rumah_id]) : '', login_terakhir: x.login_terakhir, menunggu: w ? w.status_verifikasi === 'Menunggu' : false };
    }).sort(function (a, b) { var o = ['admin', 'bendahara', 'sekretaris', 'petugas', 'warga']; return o.indexOf(a.peran) - o.indexOf(b.peran) || a.nama.localeCompare(b.nama); });
});

CC.aksi('pengguna.simpan', ['superadmin', 'admin'], function (ctx, p) {
  var hid = CC.perluHid(ctx), peranBoleh = ['admin', 'bendahara', 'sekretaris', 'petugas', 'warga'];
  CC.wajib(p, ['nama', 'login', 'peran']);
  if (peranBoleh.indexOf(p.peran) < 0) throw CC.galat('VALIDATION', 'Peran tidak valid.', { peran: 'Pilih peran' });
  var login = U.normLogin(p.login);
  if (!U.hpValid(login) && !U.emailValid(login)) throw CC.galat('VALIDATION', 'Login harus nomor WA (08xx) atau email.', { login: 'Nomor WA atau email' });
  var dup = cariPengguna_(login);
  if (dup && dup.user_id !== p.user_id) throw CC.galat('VALIDATION', 'Login ini sudah dipakai pengguna lain.', { login: 'Sudah dipakai' });
  if (p.warga_id) CC.milik('Warga', p.warga_id, hid);
  var t = U.waktu();
  if (!p.user_id) {
    if (String(p.sandi || '').length < 8) throw CC.galat('VALIDATION', 'Kata sandi awal minimal 8 karakter.', { sandi: 'Minimal 8 karakter' });
    var salt = CC.env.salt(), id = U.id('USR');
    var baru = { user_id: id, housing_id: hid, warga_id: U.str(p.warga_id), nama: U.str(p.nama), login: login, hash_sandi: CC.env.hashSandi(p.sandi, salt), salt: salt, peran: p.peran, aktif: p.aktif === false ? 'Tidak' : 'Ya', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: t, wajib_ganti_sandi: 'Ya' };
    db_().insert('Pengguna', [baru]);
    CC.audit(ctx, 'TAMBAH_PENGGUNA', 'Pengguna', id, null, { nama: baru.nama, login: login, peran: baru.peran });
    return { user_id: id };
  }
  var lama = CC.milik('Pengguna', p.user_id, hid);
  if (lama.user_id === ctx.u.id && p.peran !== lama.peran) throw CC.galat('VALIDATION', 'Anda tidak dapat mengubah peran akun sendiri.');
  if (lama.peran === 'admin' && (p.peran !== 'admin' || p.aktif === false)) {
    var adminLain = CC.semua('Pengguna', hid).filter(function (x) { return x.peran === 'admin' && U.ya(x.aktif) && x.user_id !== lama.user_id; });
    if (!adminLain.length) throw CC.galat('VALIDATION', 'Perumahan harus memiliki minimal satu Admin aktif.');
  }
  var patch = { nama: U.str(p.nama), login: login, peran: p.peran, aktif: p.aktif === false ? 'Tidak' : 'Ya', warga_id: U.str(p.warga_id) || lama.warga_id };
  if (patch.peran !== lama.peran || patch.aktif !== lama.aktif) patch.sesi_min = U.now().getTime();
  if (p.sandi) { if (String(p.sandi).length < 8) throw CC.galat('VALIDATION', 'Kata sandi minimal 8 karakter.', { sandi: 'Minimal 8 karakter' }); patch.salt = CC.env.salt(); patch.hash_sandi = CC.env.hashSandi(p.sandi, patch.salt); patch.wajib_ganti_sandi = 'Ya'; }
  db_().update('Pengguna', lama.user_id, patch);
  CC.audit(ctx, 'UBAH_PENGGUNA', 'Pengguna', lama.user_id, { nama: lama.nama, login: lama.login, peran: lama.peran, aktif: lama.aktif }, { nama: patch.nama, login: patch.login, peran: patch.peran, aktif: patch.aktif });
  return { user_id: lama.user_id };
}, { tulis: true });

CC.aksi('pengguna.resetSandi', ['superadmin', 'admin'], function (ctx, p) {
  var hid = CC.perluHid(ctx), row = CC.milik('Pengguna', p.user_id, hid);
  var sandi = CC.env.sandiAcak(10), salt = CC.env.salt();
  db_().update('Pengguna', row.user_id, { salt: salt, hash_sandi: CC.env.hashSandi(sandi, salt), sesi_min: U.now().getTime(), gagal_login: 0, kunci_sampai: '', wajib_ganti_sandi: 'Ya' });
  CC.audit(ctx, 'RESET_SANDI', 'Pengguna', row.user_id);
  return { sandi: sandi, pesan: 'Sandi sementara hanya tampil sekali. Berikan kepada ' + row.nama + '. Sistem akan meminta sandi baru saat ia masuk.' };
}, { tulis: true });

CC.aksi('audit.list', ['superadmin', 'admin'], function (ctx, p) {
  var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase(), ent = U.str(p.entitas);
  return CC.semua('AuditLog', hid).filter(function (x) { return (!ent || x.entitas === ent) && (!q || (x.aksi + ' ' + x.nama_user + ' ' + x.entitas_id + ' ' + x.data_baru).toLowerCase().indexOf(q) >= 0); })
    .sort(function (a, b) { return String(b.waktu).localeCompare(String(a.waktu)); }).slice(0, 300);
});

/* Rahasia & integrasi (Script Properties) — hanya Super Admin; nilai Kelas A selalu tersamar */
CC.RAHASIA_BOLEH = { WA_PROVIDER: 'Penyedia WhatsApp (fonnte / cloud / mati)', WA_TOKEN: 'Token Fonnte atau Access Token WhatsApp Cloud', WA_PHONE_ID: 'Phone Number ID (khusus WhatsApp Cloud)', APP_URL: 'Alamat frontend (GitHub Pages)', WA_KUOTA_HARIAN: 'Batas pesan WA per perumahan per hari' };
CC.RAHASIA_KELAS_A = { WA_TOKEN: 1 };
CC.aksi('rahasia.status', ['superadmin'], function () {
  return Object.keys(CC.RAHASIA_BOLEH).map(function (k) {
    var v = CC.env.prop(k);
    return { kunci: k, label: CC.RAHASIA_BOLEH[k], ada: !!v, nilai: CC.RAHASIA_KELAS_A[k] ? CC.env.samarkan(v) : v };
  });
});
CC.aksi('rahasia.simpan', ['superadmin'], function (ctx, p) {
  var k = U.str(p.kunci);
  if (!CC.RAHASIA_BOLEH[k]) throw CC.galat('VALIDATION', 'Kunci tidak diizinkan.');
  var v = U.str(p.nilai);
  if (v === '') return { pesan: 'Tidak ada perubahan.' };
  if (k === 'WA_PROVIDER' && ['fonnte', 'cloud', 'mati'].indexOf(v) < 0) throw CC.galat('VALIDATION', 'Pilih fonnte, cloud, atau mati.');
  CC.env.setProp(k, v === '__HAPUS__' ? '' : v);
  CC.audit(ctx, 'UBAH_RAHASIA', 'ScriptProperties', k);
  return { pesan: k + (v === '__HAPUS__' ? ' dihapus.' : ' disimpan.') };
}, { tulis: true });

/* ======================================================================
   SUPER ADMIN: daftar perumahan (tenant)
   ====================================================================== */
CC.aksi('tenant.list', ['superadmin'], function () {
  var rumah = CC.kelompok(CC.semua('Rumah'), 'housing_id'), warga = CC.kelompok(CC.semua('Warga'), 'housing_id'), kas = CC.kelompok(CC.semua('BukuKas'), 'housing_id');
  return CC.semua('Perumahan').map(function (x) {
    var k = kas[x.housing_id] || [];
    return { housing_id: x.housing_id, nama: x.nama, kota: x.kota, rt_rw: x.rt_rw, status: x.status || 'Aktif', dibuat_pada: x.dibuat_pada,
      rumah: (rumah[x.housing_id] || []).length, warga: (warga[x.housing_id] || []).filter(function (w) { return U.ya(w.aktif); }).length,
      saldo: k.reduce(function (s, r) { return s + (r.jenis === 'Masuk' ? 1 : -1) * U.num(r.nominal); }, 0) };
  });
});

CC.buatTenant = function (ctx, p) {
  var hid = U.id('PRM'), t = U.waktu();
  var folder = CC.env.buatFolderTenant ? CC.env.buatFolderTenant(hid, U.str(p.nama)) : '';
  db_().insert('Perumahan', [{ housing_id: hid, nama: U.str(p.nama), alamat: U.str(p.alamat), kota: U.str(p.kota), rt_rw: U.str(p.rt_rw), rekening_bank: U.str(p.rekening_bank), no_rekening: U.str(p.no_rekening), atas_nama: U.str(p.atas_nama), logo_url: '', folder_drive_id: folder, jatuh_tempo_hari: 10, target_kepatuhan: 90, status: 'Aktif', dibuat_pada: t }]);
  db_().insert('TemplateWA', Object.keys(CC.TEMPLATE_DEFAULT).filter(function (k) { return k !== 'OTP'; }).map(function (k) { return { template_id: U.id('TPL'), housing_id: hid, kejadian: k, isi_template: CC.TEMPLATE_DEFAULT[k], aktif: 'Ya' }; }));
  return hid;
};
CC.aksi('tenant.simpan', ['superadmin'], function (ctx, p) {
  CC.wajib(p, ['nama']);
  if (p.housing_id) {
    var lama = CC.milik('Perumahan', p.housing_id);
    var patch = { nama: U.str(p.nama), alamat: U.str(p.alamat), kota: U.str(p.kota), rt_rw: U.str(p.rt_rw), status: p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif' };
    db_().update('Perumahan', lama.housing_id, patch);
    CC.audit({ u: ctx.u, hid: lama.housing_id }, 'UBAH_TENANT', 'Perumahan', lama.housing_id, { nama: lama.nama, status: lama.status }, patch);
    return { housing_id: lama.housing_id };
  }
  CC.wajib(p, ['admin_nama', 'admin_login', 'admin_sandi']);
  var login = U.normLogin(p.admin_login);
  if (!U.hpValid(login) && !U.emailValid(login)) throw CC.galat('VALIDATION', 'Login admin harus nomor WA atau email.', { admin_login: 'Nomor WA atau email' });
  if (cariPengguna_(login)) throw CC.galat('VALIDATION', 'Login admin sudah dipakai.', { admin_login: 'Sudah dipakai' });
  if (String(p.admin_sandi).length < 8) throw CC.galat('VALIDATION', 'Sandi admin minimal 8 karakter.', { admin_sandi: 'Minimal 8 karakter' });
  var hid = CC.buatTenant(ctx, p), salt = CC.env.salt();
  db_().insert('Pengguna', [{ user_id: U.id('USR'), housing_id: hid, warga_id: '', nama: U.str(p.admin_nama), login: login, hash_sandi: CC.env.hashSandi(p.admin_sandi, salt), salt: salt, peran: 'admin', aktif: 'Ya', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: U.waktu() }]);
  CC.audit({ u: ctx.u, hid: hid }, 'TAMBAH_TENANT', 'Perumahan', hid, null, { nama: p.nama, admin: login });
  return { housing_id: hid };
}, { tulis: true });

/* ======================================================================
   BERKAS PRIVAT (bukti bayar, nota, foto laporan) — dilayani lewat API + RBAC
   ====================================================================== */
CC.aksi('berkas.ambil', SEMUA_, function (ctx, p) {
  var hid = ctx.hid, per = ctx.u.peran, ref = U.str(p.ref), row, url;
  if (ref === 'bayar') {
    row = CC.milik('Pembayaran', p.id, hid); url = row.url_bukti;
    if (['superadmin', 'admin', 'bendahara'].indexOf(per) < 0) { var ws = CC.wargaSaya(ctx, true); if (ws.r.rumah_id !== row.rumah_id) throw CC.galat('FORBIDDEN', 'Bukan berkas milik Anda.'); }
  } else if (ref === 'kas') {
    if (PENGURUS_.indexOf(per) < 0) throw CC.galat('FORBIDDEN', 'Nota hanya untuk pengurus.');
    row = CC.milik('BukuKas', p.id, hid); url = row.url_nota;
  } else if (ref === 'tiket') {
    row = CC.milik('Laporan', p.id, hid); url = row.url_foto;
    if (per === 'warga') { var w2 = CC.wargaSaya(ctx, true); if (row.pelapor_warga_id !== w2.w.warga_id) throw CC.galat('FORBIDDEN', 'Bukan laporan Anda.'); }
  } else throw CC.galat('VALIDATION', 'Jenis berkas tidak dikenal.');
  if (!url) throw CC.galat('NOT_FOUND', 'Berkas tidak tersedia.');
  return CC.env.ambilBerkas(url);
});

/* ======================================================================
   RINGKASAN (cuplikan bulanan untuk perbandingan "dibanding bulan lalu")
   ====================================================================== */
CC.rumahAktif = function (hid) { return CC.semua('Rumah', hid).filter(function (r) { return r.status_huni !== 'Kosong'; }).length; };
CC.simpanRingkasan = function (hid) {
  var per = U.periode(), id = hid + '|rumah_aktif|' + per, nilai = String(CC.rumahAktif(hid));
  if (db_().get('Ringkasan', id)) db_().update('Ringkasan', id, { nilai: nilai, diperbarui_pada: U.waktu() });
  else db_().insert('Ringkasan', [{ id: id, housing_id: hid, kunci: 'rumah_aktif|' + per, nilai: nilai, diperbarui_pada: U.waktu() }]);
};
CC.bacaRingkasan = function (hid, kunci) { var r = db_().get('Ringkasan', hid + '|' + kunci); return r ? r.nilai : null; };
