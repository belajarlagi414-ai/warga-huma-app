/* =====================================================================
   WargaHuma — LOGIKA RUMAH & WARGA (murni)
   Sumber: frontend/js/logika-warga.js → backend/Logika_Warga.gs (tools/build.js)
   CRUD rumah, direktori warga, verifikasi akun, pindah/keluar penghuni,
   impor massal (idempoten + dry-run).
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
/* Modul didaftarkan malas: aman walau urutan berkas .gs di editor berbeda */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u, db = function () { return CC.env.db; };
  var LIHAT = ['superadmin', 'admin', 'bendahara', 'sekretaris'], KELOLA = ['superadmin', 'admin'];
  var STATUS_HUNI = ['Pemilik', 'Sewa', 'Kosong'];

  function statusLunasBulanIni(hid) {
    var per = U.periode(), m = {};
    CC.semua('Tagihan', hid).forEach(function (t) {
      if (t.periode !== per || t.status === 'Batal') return;
      var s = m[t.rumah_id] || (m[t.rumah_id] = { lunas: true, menunggu: false, ada: true });
      if (t.status !== 'Lunas') s.lunas = false;
      if (t.status === 'Menunggu') s.menunggu = true;
    });
    return m;
  }

  CC.aksi('rumah.list', LIHAT, function (ctx, p) {
    var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase();
    var wpr = CC.kelompok(CC.semua('Warga', hid).filter(function (w) { return U.ya(w.aktif) && w.status_verifikasi !== 'Ditolak'; }), 'rumah_id');
    var lunas = statusLunasBulanIni(hid), semua = CC.semua('Rumah', hid).sort(CC.urutRumah);
    var blok = []; semua.forEach(function (r) { if (blok.indexOf(r.blok) < 0) blok.push(r.blok); });
    var ringkas = { total: semua.length, pemilik: 0, sewa: 0, kosong: 0 };
    semua.forEach(function (r) { ringkas[r.status_huni === 'Sewa' ? 'sewa' : r.status_huni === 'Kosong' ? 'kosong' : 'pemilik']++; });
    var rows = semua.filter(function (r) {
      if (p.blok && r.blok !== p.blok) return false;
      if (p.status && r.status_huni !== p.status) return false;
      if (q) { var k = CC.namaKepala(r, wpr); if ((CC.labelRumah(r) + ' ' + (k ? k.nama : '')).toLowerCase().indexOf(q) < 0) return false; }
      return true;
    }).map(function (r) {
      var k = CC.namaKepala(r, wpr), l = lunas[r.rumah_id];
      return { rumah_id: r.rumah_id, blok: r.blok, nomor: r.nomor, label: CC.labelRumah(r), tipe: r.tipe, status_huni: r.status_huni, catatan: r.catatan,
        penghuni: k ? k.nama : '', jml_warga: (wpr[r.rumah_id] || []).length, iuran: !l ? 'tidak-ada' : l.lunas ? 'lunas' : l.menunggu ? 'menunggu' : 'belum' };
    });
    return { blok: blok, rumah: rows, ringkas: ringkas };
  });

  CC.aksi('rumah.detail', LIHAT.concat(['warga']), function (ctx, p) {
    var hid = CC.perluHid(ctx), r = CC.milik('Rumah', p.rumah_id, hid);
    if (ctx.u.peran === 'warga') { var ws = CC.wargaSaya(ctx, true); if (ws.r.rumah_id !== r.rumah_id) throw CC.galat('FORBIDDEN', 'Anda hanya dapat melihat data rumah sendiri.'); }
    var warga = CC.semua('Warga', hid).filter(function (w) { return w.rumah_id === r.rumah_id; });
    var wmap = CC.peta(warga, 'warga_id'), akun = CC.kelompok(CC.semua('Pengguna', hid).filter(function (u) { return u.warga_id; }), 'warga_id');
    var riwayat = CC.semua('RiwayatHuni', hid).filter(function (h) { return h.rumah_id === r.rumah_id; })
      .sort(function (a, b) { return String(b.tgl_masuk).localeCompare(String(a.tgl_masuk)); })
      .map(function (h) { var w = wmap[h.warga_id] || db().get('Warga', h.warga_id); return { nama: w ? w.nama : '-', peran_huni: h.peran_huni, tgl_masuk: h.tgl_masuk, tgl_keluar: h.tgl_keluar, catatan: h.catatan }; });
    var tg = CC.semua('Tagihan', hid).filter(function (t) { return t.rumah_id === r.rumah_id && t.status !== 'Batal'; });
    var belum = tg.filter(function (t) { return t.status === 'Belum'; });
    var lihatKontak = ctx.u.peran !== 'warga' || true;
    return {
      rumah: CC.salin(r), label: CC.labelRumah(r),
      warga: warga.filter(function (w) { return U.ya(w.aktif); }).map(function (w) {
        return { warga_id: w.warga_id, nama: w.nama, hubungan_keluarga: w.hubungan_keluarga, tipe: w.tipe, no_wa: lihatKontak ? w.no_wa : '', email: w.email, nik_kk: ctx.u.peran === 'admin' || ctx.u.peran === 'superadmin' || ctx.u.peran === 'warga' ? w.nik_kk : (w.nik_kk ? '••••' + String(w.nik_kk).slice(-4) : ''), kontak_darurat: w.kontak_darurat, status_verifikasi: w.status_verifikasi, opt_out_wa: U.ya(w.opt_out_wa), punya_akun: !!akun[w.warga_id] };
      }),
      riwayat: riwayat,
      tagihan: { belum: belum.length, total_belum: belum.reduce(function (s, t) { return s + U.num(t.nominal); }, 0), lunas: tg.filter(function (t) { return t.status === 'Lunas'; }).length }
    };
  });

  CC.aksi('rumah.simpan', KELOLA, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['blok', 'nomor']);
    var blok = U.str(p.blok).toUpperCase(), nomor = U.str(p.nomor);
    var dup = CC.semua('Rumah', hid).filter(function (r) { return r.blok.toUpperCase() === blok && String(r.nomor) === nomor && r.rumah_id !== p.rumah_id; })[0];
    if (dup) throw CC.galat('VALIDATION', 'Rumah ' + blok + '-' + nomor + ' sudah terdaftar.', { nomor: 'Nomor sudah dipakai di blok ini' });
    var status = STATUS_HUNI.indexOf(p.status_huni) >= 0 ? p.status_huni : 'Kosong';
    var data = { blok: blok, nomor: nomor, tipe: U.str(p.tipe), status_huni: status, catatan: U.str(p.catatan) };
    if (p.rumah_id) {
      var lama = CC.milik('Rumah', p.rumah_id, hid);
      db().update('Rumah', lama.rumah_id, data);
      CC.audit(ctx, 'UBAH_RUMAH', 'Rumah', lama.rumah_id, lama, data);
      return { rumah_id: lama.rumah_id };
    }
    var id = U.id('RMH');
    data.rumah_id = id; data.housing_id = hid; data.pemilik_warga_id = ''; data.dibuat_pada = U.waktu();
    db().insert('Rumah', [data]);
    CC.audit(ctx, 'TAMBAH_RUMAH', 'Rumah', id, null, data);
    return { rumah_id: id };
  }, { tulis: true });

  CC.aksi('rumah.hapus', KELOLA, function (ctx, p) {
    var hid = CC.perluHid(ctx), r = CC.milik('Rumah', p.rumah_id, hid);
    if (CC.semua('Warga', hid).some(function (w) { return w.rumah_id === r.rumah_id && U.ya(w.aktif); })) throw CC.galat('VALIDATION', 'Masih ada warga aktif di rumah ini. Catat keluar penghuni terlebih dahulu.');
    if (CC.semua('Tagihan', hid).some(function (t) { return t.rumah_id === r.rumah_id && t.status !== 'Batal'; })) throw CC.galat('VALIDATION', 'Rumah sudah memiliki riwayat tagihan; ubah status menjadi Kosong saja.');
    db().hapus('Rumah', r.rumah_id);
    CC.audit(ctx, 'HAPUS_RUMAH', 'Rumah', r.rumah_id, r, null);
    return { ok: true };
  }, { tulis: true });

  CC.aksi('warga.list', LIHAT, function (ctx, p) {
    var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase(), st = U.str(p.status) || 'Aktif';
    var rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), akun = CC.peta(CC.semua('Pengguna', hid).filter(function (u) { return u.warga_id; }), 'warga_id');
    var rows = CC.semua('Warga', hid).filter(function (w) {
      if (st === 'Aktif' && (!U.ya(w.aktif) || w.status_verifikasi !== 'Terverifikasi')) return false;
      if (st === 'Menunggu' && (w.status_verifikasi !== 'Menunggu' || !U.ya(w.aktif))) return false;
      if (st === 'Nonaktif' && U.ya(w.aktif) && w.status_verifikasi !== 'Ditolak') return false;
      var r = rm[w.rumah_id];
      if (p.blok && (!r || r.blok !== p.blok)) return false;
      if (p.tipe && w.tipe !== p.tipe) return false;
      if (q && (w.nama + ' ' + w.no_wa + ' ' + CC.labelRumah(r)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).map(function (w) {
      var r = rm[w.rumah_id], a = akun[w.warga_id];
      return { warga_id: w.warga_id, nama: w.nama, rumah_id: w.rumah_id, rumah: CC.labelRumah(r), blok: r ? r.blok : '', nomor: r ? r.nomor : '', hubungan_keluarga: w.hubungan_keluarga, tipe: w.tipe, no_wa: w.no_wa, email: w.email, status_verifikasi: w.status_verifikasi, aktif: U.ya(w.aktif), opt_out_wa: U.ya(w.opt_out_wa), punya_akun: !!a, dibuat_pada: w.dibuat_pada, nik_kk: ctx.u.peran === 'admin' || ctx.u.peran === 'superadmin' ? w.nik_kk : '' };
    }).sort(function (a, b) { return CC.urutRumah(a, b) || a.nama.localeCompare(b.nama); });
    var menunggu = CC.semua('Warga', hid).filter(function (w) { return w.status_verifikasi === 'Menunggu' && U.ya(w.aktif); }).length;
    return { warga: rows, menunggu: menunggu };
  });

  /* Tambah/ubah warga. Admin: semua rumah. Warga: hanya anggota rumahnya sendiri. */
  CC.aksi('warga.simpan', ['superadmin', 'admin', 'warga'], function (ctx, p) {
    var hid = CC.perluHid(ctx), isWarga = ctx.u.peran === 'warga';
    CC.wajib(p, ['nama', 'rumah_id']);
    if (isWarga) { var ws = CC.wargaSaya(ctx, true); if (p.rumah_id !== ws.r.rumah_id) throw CC.galat('FORBIDDEN', 'Anda hanya dapat mengubah anggota rumah sendiri.'); }
    var r = CC.milik('Rumah', p.rumah_id, hid), no = U.str(p.no_wa) ? U.hp62(p.no_wa) : '';
    var f = {};
    if (no && !U.hpValid(no)) f.no_wa = 'Format 08xx / 628xx';
    if (p.email && !U.emailValid(p.email)) f.email = 'Format email salah';
    if (p.nik_kk && !/^\d{16}$/.test(U.str(p.nik_kk))) f.nik_kk = 'Harus 16 digit angka';
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kembali isian yang ditandai.', f);
    var data = { rumah_id: r.rumah_id, nama: U.str(p.nama), nik_kk: U.str(p.nik_kk), hubungan_keluarga: U.str(p.hubungan_keluarga) || 'Anggota Keluarga', no_wa: no, email: U.str(p.email).toLowerCase(), tipe: p.tipe === 'Penyewa' ? 'Penyewa' : 'Pemilik', kontak_darurat: U.str(p.kontak_darurat), opt_out_wa: U.ya(p.opt_out_wa) ? 'Ya' : 'Tidak' };
    var t = U.waktu(), id;
    if (p.warga_id) {
      var lama = CC.milik('Warga', p.warga_id, hid);
      if (isWarga && lama.rumah_id !== CC.wargaSaya(ctx, true).r.rumah_id) throw CC.galat('FORBIDDEN', 'Bukan anggota rumah Anda.');
      id = lama.warga_id;
      db().update('Warga', id, data);
      var akun = CC.semua('Pengguna', hid).filter(function (u) { return u.warga_id === id; })[0];
      if (akun && akun.nama !== data.nama) db().update('Pengguna', akun.user_id, { nama: data.nama });
      CC.audit(ctx, 'UBAH_WARGA', 'Warga', id, { nama: lama.nama, rumah_id: lama.rumah_id, tipe: lama.tipe }, { nama: data.nama, rumah_id: data.rumah_id, tipe: data.tipe });
    } else {
      if (isWarga && CC.semua('Warga', hid).filter(function (x) { return x.rumah_id === r.rumah_id && U.ya(x.aktif); }).length >= 20) throw CC.galat('VALIDATION', 'Maksimal 20 anggota aktif per rumah. Hubungi pengurus.');
      id = U.id('WRG');
      data.warga_id = id; data.housing_id = hid; data.status_verifikasi = 'Terverifikasi'; data.aktif = 'Ya'; data.dibuat_pada = t;
      db().insert('Warga', [data]);
      db().insert('RiwayatHuni', [{ id: U.id('RWH'), housing_id: hid, rumah_id: r.rumah_id, warga_id: id, peran_huni: data.tipe, tgl_masuk: U.str(p.tgl_masuk) || U.tgl(), tgl_keluar: '', catatan: data.hubungan_keluarga }]);
      CC.audit(ctx, 'TAMBAH_WARGA', 'Warga', id, null, { nama: data.nama, rumah: CC.labelRumah(r) });
    }
    var patchRumah = {};
    if (data.tipe === 'Pemilik' && !r.pemilik_warga_id && data.hubungan_keluarga === 'Kepala Keluarga') patchRumah.pemilik_warga_id = id;
    if (r.status_huni === 'Kosong') patchRumah.status_huni = data.tipe === 'Penyewa' ? 'Sewa' : 'Pemilik';
    if (Object.keys(patchRumah).length) db().update('Rumah', r.rumah_id, patchRumah);
    if (!isWarga && U.ya(p.buat_akun)) {
      var login = no || data.email;
      if (!login) throw CC.galat('VALIDATION', 'Isi nomor WA atau email untuk membuat akun.', { no_wa: 'Wajib untuk akun' });
      if (CC.semua('Pengguna').some(function (u) { return u.login === U.normLogin(login); })) throw CC.galat('VALIDATION', 'Nomor/email ini sudah punya akun.', { no_wa: 'Sudah punya akun' });
      if (String(p.sandi || '').length < 8) throw CC.galat('VALIDATION', 'Sandi awal minimal 8 karakter.', { sandi: 'Minimal 8 karakter' });
      var salt = CC.env.salt();
      db().insert('Pengguna', [{ user_id: U.id('USR'), housing_id: hid, warga_id: id, nama: data.nama, login: U.normLogin(login), hash_sandi: CC.env.hashSandi(p.sandi, salt), salt: salt, peran: 'warga', aktif: 'Ya', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: t }]);
    }
    return { warga_id: id };
  }, { tulis: true });

  CC.aksi('warga.verifikasi', KELOLA, function (ctx, p) {
    var hid = CC.perluHid(ctx), w = CC.milik('Warga', p.warga_id, hid), setuju = U.ya(p.setuju);
    if (w.status_verifikasi !== 'Menunggu') throw CC.galat('VALIDATION', 'Akun ini sudah diproses sebelumnya.');
    if (!setuju && !U.str(p.alasan)) throw CC.galat('VALIDATION', 'Alasan penolakan wajib diisi.', { alasan: 'Wajib diisi' });
    var r = db().get('Rumah', w.rumah_id);
    db().update('Warga', w.warga_id, { status_verifikasi: setuju ? 'Terverifikasi' : 'Ditolak', aktif: setuju ? 'Ya' : 'Tidak' });
    var akun = CC.semua('Pengguna', hid).filter(function (u) { return u.warga_id === w.warga_id; })[0];
    if (akun) db().update('Pengguna', akun.user_id, { aktif: setuju ? 'Ya' : 'Tidak' });
    if (setuju) {
      if (!CC.semua('RiwayatHuni', hid).some(function (h) { return h.warga_id === w.warga_id; }))
        db().insert('RiwayatHuni', [{ id: U.id('RWH'), housing_id: hid, rumah_id: w.rumah_id, warga_id: w.warga_id, peran_huni: w.tipe, tgl_masuk: U.tgl(), tgl_keluar: '', catatan: 'Daftar mandiri' }]);
      var pr = {};
      if (r && r.status_huni === 'Kosong') pr.status_huni = w.tipe === 'Penyewa' ? 'Sewa' : 'Pemilik';
      if (r && w.tipe === 'Pemilik' && !r.pemilik_warga_id) pr.pemilik_warga_id = w.warga_id;
      if (r && Object.keys(pr).length) db().update('Rumah', r.rumah_id, pr);
    }
    CC.kirimKejadian(hid, 'Akun', CC.tujuanWarga(w), { nama: w.nama, blok: CC.labelRumah(r), status: setuju ? 'telah DISETUJUI' : 'DITOLAK', catatan: setuju ? 'Silakan masuk dengan nomor WA dan sandi Anda.' : 'Alasan: ' + U.str(p.alasan) });
    CC.audit(ctx, setuju ? 'SETUJUI_AKUN' : 'TOLAK_AKUN', 'Warga', w.warga_id, { status: 'Menunggu' }, { status: setuju ? 'Terverifikasi' : 'Ditolak', alasan: U.str(p.alasan) });
    return { pesan: setuju ? w.nama + ' disetujui.' : w.nama + ' ditolak.' };
  }, { tulis: true });

  /* v1.2: warga menghapus anggota keluarga di rumahnya sendiri (data & riwayat tetap tersimpan, akun anggota ikut nonaktif) */
  CC.aksi('keluarga.hapus', ['warga'], function (ctx, p) {
    var hid = CC.perluHid(ctx), ws = CC.wargaSaya(ctx, true), w = CC.milik('Warga', p.warga_id, hid);
    if (w.rumah_id !== ws.r.rumah_id) throw CC.galat('FORBIDDEN', 'Bukan anggota rumah Anda.');
    if (w.warga_id === ws.w.warga_id) throw CC.galat('VALIDATION', 'Anda tidak dapat menghapus data diri sendiri. Hubungi pengurus bila pindah rumah.');
    if (!U.ya(w.aktif)) throw CC.galat('CONFLICT', 'Anggota ini sudah tidak aktif.');
    var tgl = U.tgl(), now = U.now().getTime();
    db().update('Warga', w.warga_id, { aktif: 'Tidak' });
    CC.semua('RiwayatHuni', hid).filter(function (h) { return h.warga_id === w.warga_id && !h.tgl_keluar; }).forEach(function (h) { db().update('RiwayatHuni', h.id, { tgl_keluar: tgl, catatan: U.str(p.alasan) || 'Dihapus oleh anggota keluarga' }); });
    CC.semua('Pengguna', hid).filter(function (u) { return u.warga_id === w.warga_id; }).forEach(function (u) { db().update('Pengguna', u.user_id, { aktif: 'Tidak', sesi_min: now }); });
    var r = db().get('Rumah', w.rumah_id); if (r && r.pemilik_warga_id === w.warga_id) db().update('Rumah', r.rumah_id, { pemilik_warga_id: '' });
    CC.audit(ctx, 'HAPUS_ANGGOTA_KELUARGA', 'Warga', w.warga_id, { nama: w.nama, hubungan: w.hubungan_keluarga }, { aktif: 'Tidak', alasan: U.str(p.alasan) });
    return { pesan: w.nama + ' dihapus dari daftar anggota keluarga.' };
  }, { tulis: true });

  /* F-12: pindah/keluar penghuni → RiwayatHuni ditutup, akun dinonaktifkan otomatis */
  CC.aksi('warga.keluar', KELOLA, function (ctx, p) {
    var hid = CC.perluHid(ctx), w = CC.milik('Warga', p.warga_id, hid), tgl = U.str(p.tgl_keluar) || U.tgl();
    var ids = U.ya(p.sekeluarga) ? CC.semua('Warga', hid).filter(function (x) { return x.rumah_id === w.rumah_id && U.ya(x.aktif); }).map(function (x) { return x.warga_id; }) : [w.warga_id];
    var now = U.now().getTime();
    ids.forEach(function (id) {
      db().update('Warga', id, { aktif: 'Tidak' });
      CC.semua('RiwayatHuni', hid).filter(function (h) { return h.warga_id === id && !h.tgl_keluar; }).forEach(function (h) { db().update('RiwayatHuni', h.id, { tgl_keluar: tgl, catatan: U.str(p.catatan) || h.catatan }); });
      CC.semua('Pengguna', hid).filter(function (u) { return u.warga_id === id; }).forEach(function (u) { db().update('Pengguna', u.user_id, { aktif: 'Tidak', sesi_min: now }); });
    });
    var r = db().get('Rumah', w.rumah_id), sisa = CC.semua('Warga', hid).filter(function (x) { return x.rumah_id === w.rumah_id && U.ya(x.aktif); });
    var pr = {};
    if (r && ids.indexOf(r.pemilik_warga_id) >= 0) pr.pemilik_warga_id = '';
    if (r && !sisa.length) pr.status_huni = 'Kosong';
    if (r && Object.keys(pr).length) db().update('Rumah', r.rumah_id, pr);
    CC.audit(ctx, 'WARGA_KELUAR', 'Warga', w.warga_id, null, { warga: ids.length, tgl_keluar: tgl, rumah: CC.labelRumah(r) });
    return { pesan: ids.length + ' warga dicatat keluar dari ' + CC.labelRumah(r) + '. Akun terkait dinonaktifkan.' };
  }, { tulis: true });

  /* F-13: impor massal (berbasis nama kolom, idempoten, dry-run) */
  CC.aksi('warga.impor', KELOLA, function (ctx, p) {
    var hid = CC.perluHid(ctx), rows = Array.isArray(p.baris) ? p.baris.slice(0, 3000) : [], dry = U.ya(p.dry);
    var rumahKey = {}; CC.semua('Rumah', hid).forEach(function (r) { rumahKey[r.blok.toUpperCase() + '|' + r.nomor] = r; });
    var wargaKey = {}; CC.semua('Warga', hid).forEach(function (w) { if (w.no_wa) wargaKey['wa|' + w.no_wa] = w; wargaKey['nm|' + w.rumah_id + '|' + w.nama.toLowerCase()] = w; });
    var res = { rumah_baru: 0, warga_baru: 0, warga_ubah: 0, dilewati: 0, galat: [] }, t = U.waktu(), rBaru = [], wBaru = [], hBaru = [];
    rows.forEach(function (x, i) {
      var g = function (k) { return U.str(x[k] !== undefined ? x[k] : x[k.toUpperCase()]); };
      var blok = g('blok').toUpperCase(), nomor = g('nomor');
      if (!blok || !nomor) { res.dilewati++; res.galat.push('Baris ' + (i + 2) + ': blok/nomor kosong'); return; }
      var r = rumahKey[blok + '|' + nomor];
      if (!r) {
        var st = STATUS_HUNI.indexOf(g('status_huni')) >= 0 ? g('status_huni') : (g('nama') ? (g('tipe') === 'Penyewa' ? 'Sewa' : 'Pemilik') : 'Kosong');
        r = { rumah_id: U.id('RMH'), housing_id: hid, blok: blok, nomor: nomor, tipe: g('tipe_rumah'), status_huni: st, pemilik_warga_id: '', catatan: '', dibuat_pada: t };
        rumahKey[blok + '|' + nomor] = r; rBaru.push(r); res.rumah_baru++;
      }
      var nama = g('nama'); if (!nama) return;
      var no = g('no_wa') ? U.hp62(g('no_wa')) : '';
      if (no && !U.hpValid(no)) { res.galat.push('Baris ' + (i + 2) + ': no WA ' + g('no_wa') + ' tidak valid, dikosongkan'); no = ''; }
      var nik = g('nik_kk'); if (nik && !/^\d{16}$/.test(nik)) { res.galat.push('Baris ' + (i + 2) + ': NIK/KK bukan 16 digit, dikosongkan'); nik = ''; }
      var ada = (no && wargaKey['wa|' + no]) || wargaKey['nm|' + r.rumah_id + '|' + nama.toLowerCase()];
      var data = { nama: nama, no_wa: no, email: g('email').toLowerCase(), nik_kk: nik, hubungan_keluarga: g('hubungan_keluarga') || 'Kepala Keluarga', tipe: g('tipe') === 'Penyewa' ? 'Penyewa' : 'Pemilik', kontak_darurat: g('kontak_darurat') };
      if (ada) {
        var ubah = {}; Object.keys(data).forEach(function (k) { if (data[k] && String(ada[k]) !== String(data[k])) ubah[k] = data[k]; });
        if (Object.keys(ubah).length) { res.warga_ubah++; if (!dry && ada.warga_id && db().get('Warga', ada.warga_id)) db().update('Warga', ada.warga_id, ubah); } else res.dilewati++;
        return;
      }
      var w = Object.assign({ warga_id: U.id('WRG'), housing_id: hid, rumah_id: r.rumah_id, status_verifikasi: 'Terverifikasi', opt_out_wa: 'Tidak', aktif: 'Ya', dibuat_pada: t }, data);
      if (data.tipe === 'Pemilik' && data.hubungan_keluarga === 'Kepala Keluarga' && !r.pemilik_warga_id) { r.pemilik_warga_id = w.warga_id; if (!dry && rBaru.indexOf(r) < 0) db().update('Rumah', r.rumah_id, { pemilik_warga_id: w.warga_id }); }
      wBaru.push(w); hBaru.push({ id: U.id('RWH'), housing_id: hid, rumah_id: r.rumah_id, warga_id: w.warga_id, peran_huni: w.tipe, tgl_masuk: U.tgl(), tgl_keluar: '', catatan: 'Impor' });
      if (no) wargaKey['wa|' + no] = w; wargaKey['nm|' + r.rumah_id + '|' + nama.toLowerCase()] = w; res.warga_baru++;
    });
    if (!dry) {
      if (rBaru.length) db().insert('Rumah', rBaru);
      if (wBaru.length) { db().insert('Warga', wBaru); db().insert('RiwayatHuni', hBaru); }
      CC.audit(ctx, 'IMPOR_DATA', 'Warga', '', null, { rumah_baru: res.rumah_baru, warga_baru: res.warga_baru, warga_ubah: res.warga_ubah });
    }
    res.dry = dry; res.galat = res.galat.slice(0, 50);
    return res;
  }, { tulis: true });
});

/* =====================================================================
   v1.1 — PENDAFTARAN WARGA KOLEKTIF
   Pengurus mendaftarkan banyak warga sekaligus (tempel dari Excel / unggah .xlsx/.csv).
   Tiap warga mendapat akun aktif: login = no. WA (atau email), sandi awal 12345678,
   dan WAJIB mengganti sandi saat pertama masuk (CC.handle menolak aksi lain).
   Idempoten: warga/akun yang sudah ada tidak digandakan. Mendukung pratinjau (dry).
   ===================================================================== */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u, db = function () { return CC.env.db; };
  var KELOLA = ['superadmin', 'admin'], MAKS = 500;

  function cariLogin(login) { var l = String(login || '').toLowerCase(); return l ? CC.semua('Pengguna').filter(function (u) { return String(u.login).toLowerCase() === l; })[0] || null : null; }

  CC.aksi('kolektif.daftar', KELOLA, function (ctx, p) {
    var hid = CC.perluHid(ctx), dry = U.ya(p.dry), kirimWa = U.ya(p.kirim_wa), rows = Array.isArray(p.baris) ? p.baris : [];
    if (!rows.length) throw CC.galat('VALIDATION', 'Belum ada baris data warga.');
    if (rows.length > MAKS) throw CC.galat('VALIDATION', 'Maksimal ' + MAKS + ' warga per sekali daftar. Bagi data menjadi beberapa bagian.');
    var rumahKey = {}; CC.semua('Rumah', hid).forEach(function (r) { rumahKey[String(r.blok).toUpperCase() + '|' + String(r.nomor).toUpperCase()] = r; });
    var wargaWa = {}, wargaNama = {}; CC.semua('Warga', hid).forEach(function (w) { if (w.no_wa) wargaWa[w.no_wa] = w; wargaNama[w.rumah_id + '|' + String(w.nama).toLowerCase()] = w; });
    var akunWarga = {}; CC.semua('Pengguna', hid).forEach(function (u) { if (u.warga_id) akunWarga[u.warga_id] = u; });
    var t = U.waktu(), salt = CC.env.salt(), hash = dry ? '' : CC.env.hashSandi(CC.SANDI_DEFAULT, salt);   /* sandi awal sama & diketahui → 1 hash per batch; diganti salt baru saat pengguna mengganti sandi */
    var hasil = [], rBaru = [], wBaru = [], hBaru = [], uBaru = [], wa = 0, loginDipakai = {};
    rows.forEach(function (x, i) {
      var g = function (k) { return U.str(x[k] !== undefined ? x[k] : x[k.toUpperCase()]); };
      var baris = { no: i + 1, nama: g('nama'), rumah: '', login: '', status: '', catatan: '' };
      var blok = g('blok').toUpperCase(), nomor = g('nomor');
      if (!baris.nama || !blok || !nomor) { baris.status = 'Dilewati'; baris.catatan = 'Nama, blok, dan nomor rumah wajib diisi'; hasil.push(baris); return; }
      baris.rumah = blok + '-' + nomor;
      var no = g('no_wa') ? U.hp62(g('no_wa')) : '', email = g('email').toLowerCase();
      if (no && !U.hpValid(no)) { baris.status = 'Dilewati'; baris.catatan = 'Nomor WA "' + g('no_wa') + '" tidak valid'; hasil.push(baris); return; }
      if (email && !U.emailValid(email)) { baris.status = 'Dilewati'; baris.catatan = 'Email tidak valid'; hasil.push(baris); return; }
      var login = no || email;
      if (!login) { baris.status = 'Dilewati'; baris.catatan = 'Isi nomor WA atau email untuk login'; hasil.push(baris); return; }
      baris.login = login;
      if (loginDipakai[login]) { baris.status = 'Dilewati'; baris.catatan = 'Login ganda di berkas (baris ' + loginDipakai[login] + ')'; hasil.push(baris); return; }
      loginDipakai[login] = i + 1;
      var nik = g('nik_kk'); if (nik && !/^\d{16}$/.test(nik)) nik = '';
      var r = rumahKey[blok + '|' + nomor.toUpperCase()], rumahBaru = false;
      if (!r) { r = { rumah_id: U.id('RMH'), housing_id: hid, blok: blok, nomor: nomor, tipe: '', status_huni: g('tipe') === 'Penyewa' ? 'Sewa' : 'Pemilik', pemilik_warga_id: '', catatan: 'Pendaftaran kolektif', dibuat_pada: t }; rumahKey[blok + '|' + nomor.toUpperCase()] = r; rBaru.push(r); rumahBaru = true; }
      var w = (no && wargaWa[no]) || wargaNama[r.rumah_id + '|' + baris.nama.toLowerCase()];
      var akun = cariLogin(login);
      if (akun && (!w || akun.warga_id !== w.warga_id)) { baris.status = 'Dilewati'; baris.catatan = 'Login ' + login + ' sudah dipakai akun lain'; hasil.push(baris); return; }
      if (w && akunWarga[w.warga_id]) { baris.status = 'Sudah ada'; baris.catatan = 'Warga sudah punya akun (' + akunWarga[w.warga_id].login + ')'; hasil.push(baris); return; }
      if (!w) {
        var tipe = g('tipe') === 'Penyewa' ? 'Penyewa' : 'Pemilik', hub = g('hubungan_keluarga') || 'Kepala Keluarga';
        w = { warga_id: U.id('WRG'), housing_id: hid, rumah_id: r.rumah_id, nama: baris.nama, nik_kk: nik, hubungan_keluarga: hub, no_wa: no, email: email, tipe: tipe, kontak_darurat: g('kontak_darurat'), status_verifikasi: 'Terverifikasi', opt_out_wa: 'Tidak', aktif: 'Ya', dibuat_pada: t };
        wBaru.push(w); hBaru.push({ id: U.id('RWH'), housing_id: hid, rumah_id: r.rumah_id, warga_id: w.warga_id, peran_huni: tipe, tgl_masuk: U.tgl(), tgl_keluar: '', catatan: 'Pendaftaran kolektif' });
        if (tipe === 'Pemilik' && hub === 'Kepala Keluarga' && !r.pemilik_warga_id) { r.pemilik_warga_id = w.warga_id; if (!dry && !rumahBaru) db().update('Rumah', r.rumah_id, { pemilik_warga_id: w.warga_id }); }
        if (no) wargaWa[no] = w; wargaNama[r.rumah_id + '|' + baris.nama.toLowerCase()] = w;
        baris.catatan = (rumahBaru ? 'Rumah ' + baris.rumah + ' dibuat · ' : '') + 'warga baru';
      } else {
        baris.catatan = 'Warga sudah terdata, akun dibuat';
        if (!dry && (w.status_verifikasi !== 'Terverifikasi' || !U.ya(w.aktif))) db().update('Warga', w.warga_id, { status_verifikasi: 'Terverifikasi', aktif: 'Ya' });
      }
      var u = { user_id: U.id('USR'), housing_id: hid, warga_id: w.warga_id, nama: w.nama, login: login, hash_sandi: hash, salt: salt, peran: 'warga', aktif: 'Ya', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: t, wajib_ganti_sandi: 'Ya' };
      uBaru.push(u); akunWarga[w.warga_id] = u;
      baris.status = 'Akun dibuat';
      if (!dry && kirimWa) wa += CC.kirimKejadian(hid, 'Akun', CC.tujuanWarga(w), { nama: w.nama, blok: baris.rumah, status: 'telah dibuat oleh pengurus', catatan: 'Masuk dengan login ' + login + ' dan sandi awal ' + CC.SANDI_DEFAULT + '. Anda akan diminta membuat sandi baru saat pertama masuk.', link: CC.tautan('') });
      hasil.push(baris);
    });
    var ring = { dibuat: uBaru.length, rumah_baru: rBaru.length, warga_baru: wBaru.length, sudah_ada: hasil.filter(function (b) { return b.status === 'Sudah ada'; }).length, dilewati: hasil.filter(function (b) { return b.status === 'Dilewati'; }).length };
    if (!dry) {
      if (rBaru.length) db().insert('Rumah', rBaru);
      if (wBaru.length) { db().insert('Warga', wBaru); db().insert('RiwayatHuni', hBaru); }
      if (uBaru.length) db().insert('Pengguna', uBaru);
      CC.audit(ctx, 'DAFTAR_KOLEKTIF', 'Pengguna', '', null, ring);
    }
    return { dry: dry, ringkas: ring, sandi: CC.SANDI_DEFAULT, wa: wa, baris: hasil };
  }, { tulis: true });

  /* Akun warga yang belum mengganti sandi awal (untuk ditindaklanjuti pengurus) */
  CC.aksi('kolektif.status', KELOLA, function (ctx) {
    var hid = CC.perluHid(ctx), wg = CC.peta(CC.semua('Warga', hid), 'warga_id'), rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id');
    var semua = CC.semua('Pengguna', hid).filter(function (u) { return u.peran === 'warga' && U.ya(u.aktif); });
    var belum = semua.filter(function (u) { return U.ya(u.wajib_ganti_sandi); });
    return { total: semua.length, belum: belum.length, rows: belum.map(function (u) { var w = wg[u.warga_id]; return { user_id: u.user_id, nama: u.nama, login: u.login, rumah: w ? CC.labelRumah(rm[w.rumah_id]) : '-', dibuat_pada: u.dibuat_pada, login_terakhir: u.login_terakhir }; })
      .sort(function (a, b) { return a.rumah.localeCompare(b.rumah); }) };
  });
});
