/* =====================================================================
   WargaHuma — LOGIKA KOMUNITAS (murni)
   Sumber: frontend/js/logika-komunitas.js → backend/Logika_Komunitas.gs
   Pengumuman, agenda, blast & antrean WhatsApp, template WA, kegiatan,
   pusat dokumen, polling, laporan lingkungan (tiket).
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
/* Modul didaftarkan malas: aman walau urutan berkas .gs di editor berbeda */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u, db = function () { return CC.env.db; };
  var INFO = ['admin', 'sekretaris'], PENGURUS = CC.R.PENGURUS, SEMUA = CC.R.SEMUA;
  var LIHAT_KEG = ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'];

  function bolehLihatTarget(x, blokSaya) {
    if (x.target !== 'Blok' || !blokSaya) return true;
    return String(x.target_blok || '').split(',').map(function (s) { return s.trim(); }).indexOf(blokSaya) >= 0;
  }
  function aktifPada(x, hariIni) { return (!x.mulai || x.mulai <= hariIni) && (!x.berlaku_sampai || x.berlaku_sampai >= hariIni); }
  function wargaWA(hid, filter) {
    var seen = {}, rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id');
    return CC.semua('Warga', hid).filter(function (w) {
      if (!U.ya(w.aktif) || w.status_verifikasi !== 'Terverifikasi') return false;
      var r = rm[w.rumah_id]; if (filter && !filter(w, r)) return false;
      var k = w.no_wa || w.email; if (!k || seen[k]) return false; seen[k] = 1; return true;
    }).map(function (w) { return { w: w, r: rm[w.rumah_id] }; });
  }

  /* ---------------- Pengumuman (F-40, F-41) ---------------- */
  CC.aksi('info.list', SEMUA, function (ctx, p) {
    var hid = CC.perluHid(ctx), hariIni = U.tgl(), pengurus = PENGURUS.indexOf(ctx.u.peran) >= 0, blok = '';
    if (ctx.u.peran === 'warga') { var ws = CC.wargaSaya(ctx); blok = ws.r ? ws.r.blok : ''; }
    var wa = CC.kelompok(CC.semua('AntreanWA', hid).filter(function (x) { return x.ref_id && x.ref_id.indexOf('info:') === 0; }), 'ref_id');
    var q = U.str(p.q).toLowerCase();
    return CC.semua('Pengumuman', hid).filter(function (x) {
      var aktif = aktifPada(x, hariIni);
      if (!pengurus && (!aktif || !bolehLihatTarget(x, blok))) return false;
      if (p.kategori && x.kategori !== p.kategori) return false;
      if (p.hanyaAktif && !aktif) return false;
      if (q && (x.judul + ' ' + x.isi).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).map(function (x) {
      var w = wa['info:' + x.id] || [];
      return { id: x.id, judul: x.judul, isi: x.isi, kategori: x.kategori, mulai: x.mulai, berlaku_sampai: x.berlaku_sampai, disematkan: U.ya(x.disematkan), target: x.target || 'Semua', target_blok: x.target_blok, kirim_wa: U.ya(x.kirim_wa), wa_total: w.length, wa_terkirim: w.filter(function (y) { return y.status === 'Terkirim'; }).length, aktif: aktifPada(x, hariIni), dibuat_oleh: x.dibuat_oleh, dibuat_pada: x.dibuat_pada };
    }).sort(function (a, b) { return (b.disematkan - a.disematkan) || (b.aktif - a.aktif) || String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); });
  });

  function kirimPengumuman(ctx, x) {
    var hid = ctx.hid, tpl = CC.template(hid, 'Pengumuman'); if (!tpl) return 0;
    var ph = CC.perumahan(hid), blokT = String(x.target_blok || '').split(',').map(function (s) { return s.trim(); });
    var daftar = wargaWA(hid, function (w, r) { return x.target !== 'Blok' || (r && blokT.indexOf(r.blok) >= 0); });
    var v = { judul: x.judul, isi: x.isi, kategori: x.kategori, berlaku: x.berlaku_sampai ? U.labelTgl(x.berlaku_sampai) : '-', perumahan: ph.nama, link: CC.tautan('pengumuman') };
    var darurat = x.kategori === 'Darurat';
    return CC.antreWA(daftar.map(function (d) { return CC.barisWA(hid, CC.tujuanWarga(d.w), CC.isiTemplate(tpl, Object.assign({ nama: d.w.nama, blok: CC.labelRumah(d.r) }, v)), { jenis: darurat ? 'Notif' : 'Blast', prioritas: darurat ? 2 : 6, hormatiOptOut: !darurat, ref: 'info:' + x.id }); }));
  }
  CC.aksi('info.simpan', INFO, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['judul', 'isi', 'kategori']);
    if (['Darurat', 'Rutin', 'Undangan'].indexOf(p.kategori) < 0) throw CC.galat('VALIDATION', 'Kategori tidak valid.', { kategori: 'Pilih kategori' });
    if (p.target === 'Blok' && !U.str(p.target_blok)) throw CC.galat('VALIDATION', 'Pilih blok tujuan.', { target_blok: 'Wajib' });
    var data = { judul: U.str(p.judul), isi: U.str(p.isi), kategori: p.kategori, mulai: U.str(p.mulai) || U.tgl(), berlaku_sampai: U.str(p.berlaku_sampai), disematkan: U.ya(p.disematkan) ? 'Ya' : 'Tidak', target: p.target === 'Blok' ? 'Blok' : 'Semua', target_blok: p.target === 'Blok' ? U.str(p.target_blok) : '', kirim_wa: U.ya(p.kirim_wa) ? 'Ya' : 'Tidak' };
    if (data.berlaku_sampai && data.berlaku_sampai < data.mulai) throw CC.galat('VALIDATION', 'Tanggal berlaku harus setelah tanggal mulai.', { berlaku_sampai: 'Setelah tanggal mulai' });
    var x, baru = !p.id;
    if (p.id) { x = CC.milik('Pengumuman', p.id, hid); db().update('Pengumuman', x.id, data); x = db().get('Pengumuman', x.id); }
    else { x = Object.assign({ id: U.id('INF'), housing_id: hid, jumlah_wa: 0, dibuat_oleh: ctx.u.nama, dibuat_pada: U.waktu() }, data); db().insert('Pengumuman', [x]); }
    var n = 0;
    if (data.kirim_wa === 'Ya' && (baru || U.ya(p.kirim_ulang))) { n = kirimPengumuman(ctx, x); db().update('Pengumuman', x.id, { jumlah_wa: U.num(x.jumlah_wa) + n }); }
    return { id: x.id, wa: n, pesan: 'Pengumuman disimpan' + (n ? ' dan ' + n + ' pesan WA masuk antrean.' : '.') };
  }, { tulis: true });
  CC.aksi('info.hapus', INFO, function (ctx, p) { var x = CC.milik('Pengumuman', p.id, CC.perluHid(ctx)); db().hapus('Pengumuman', x.id); return { ok: true }; }, { tulis: true });
  CC.aksi('info.sematkan', INFO, function (ctx, p) { var x = CC.milik('Pengumuman', p.id, CC.perluHid(ctx)); db().update('Pengumuman', x.id, { disematkan: U.ya(x.disematkan) ? 'Tidak' : 'Ya' }); return { ok: true }; }, { tulis: true });

  /* ---------------- Agenda ---------------- */
  CC.aksi('agenda.list', SEMUA, function (ctx) {
    var hid = CC.perluHid(ctx), hariIni = U.tgl(), rows = CC.semua('Agenda', hid).map(CC.salin);
    var depan = rows.filter(function (a) { return a.tanggal >= hariIni; }).sort(function (a, b) { return (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai); });
    var lalu = rows.filter(function (a) { return a.tanggal < hariIni; }).sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal); }).slice(0, 12);
    return { mendatang: depan, lalu: lalu };
  });
  CC.aksi('agenda.simpan', INFO, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['judul', 'tanggal']);
    var data = { judul: U.str(p.judul), tanggal: U.str(p.tanggal), jam_mulai: U.str(p.jam_mulai), jam_selesai: U.str(p.jam_selesai), lokasi: U.str(p.lokasi), keterangan: U.str(p.keterangan), label: U.str(p.label) };
    if (p.agenda_id) { var a = CC.milik('Agenda', p.agenda_id, hid); db().update('Agenda', a.agenda_id, data); return { agenda_id: a.agenda_id }; }
    data.agenda_id = U.id('AGD'); data.housing_id = hid; db().insert('Agenda', [data]); return { agenda_id: data.agenda_id };
  }, { tulis: true });
  CC.aksi('agenda.hapus', INFO, function (ctx, p) { var a = CC.milik('Agenda', p.agenda_id, CC.perluHid(ctx)); db().hapus('Agenda', a.agenda_id); return { ok: true }; }, { tulis: true });

  /* ---------------- WhatsApp: blast, status, template (F-42..F-44) ---------------- */
  function penerimaBlast(hid, p) {
    var s = p.sasaran || 'semua', blok = [].concat(p.blok || []), hariIni = U.tgl();
    if (s === 'penunggak') {
      var rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), wpr = CC.kelompok(CC.semua('Warga', hid).filter(function (w) { return U.ya(w.aktif) && w.status_verifikasi === 'Terverifikasi'; }), 'rumah_id');
      var per = CC.kelompok(CC.semua('Tagihan', hid).filter(function (t) { return t.status === 'Belum' && t.jatuh_tempo < hariIni; }), 'rumah_id');
      return Object.keys(per).map(function (rid) {
        var r = rm[rid], k = r ? CC.namaKepala(r, wpr) : null; if (!k || (blok.length && blok.indexOf(r.blok) < 0)) return null;
        var tg = per[rid], ps = []; tg.forEach(function (t) { if (ps.indexOf(t.periode) < 0) ps.push(t.periode); }); ps.sort();
        return { w: k, r: r, vars: { nama: k.nama, blok: CC.labelRumah(r), nominal: U.rp(tg.reduce(function (a, t) { return a + U.num(t.nominal); }, 0)), periode: ps.map(U.labelPeriodePendek).join(', ') } };
      }).filter(Boolean);
    }
    return wargaWA(hid, function (w, r) { return s !== 'blok' || (r && blok.indexOf(r.blok) >= 0); }).map(function (d) { return { w: d.w, r: d.r, vars: { nama: d.w.nama, blok: CC.labelRumah(d.r), nominal: '', periode: U.labelPeriode(U.periode()) } }; });
  }
  function cekPeranBlast(ctx, p) { if (ctx.u.peran === 'bendahara' && p.sasaran !== 'penunggak') throw CC.galat('FORBIDDEN', 'Bendahara hanya dapat mengirim blast penagihan (penunggak).'); }
  CC.aksi('wa.pratinjau', ['admin', 'sekretaris', 'bendahara'], function (ctx, p) {
    var hid = CC.perluHid(ctx); cekPeranBlast(ctx, p);
    var d = penerimaBlast(hid, p), optout = d.filter(function (x) { return U.ya(x.w.opt_out_wa); }).length, ph = CC.perumahan(hid);
    var contoh = d[0] ? CC.isiTemplate(U.str(p.pesan), Object.assign({ perumahan: ph.nama, link: CC.tautan('') }, d[0].vars)) : '';
    return { jumlah: d.length - optout, optout: optout, contoh: contoh };
  });
  CC.aksi('wa.blast', ['admin', 'sekretaris', 'bendahara'], function (ctx, p) {
    var hid = CC.perluHid(ctx); cekPeranBlast(ctx, p);
    CC.wajib(p, ['pesan']);
    if (U.str(p.pesan).length > 3000) throw CC.galat('VALIDATION', 'Pesan terlalu panjang (maks 3000 karakter).');
    var d = penerimaBlast(hid, p), ph = CC.perumahan(hid), ref = 'blast:' + U.id('BLS');
    var n = CC.antreWA(d.map(function (x) { return CC.barisWA(hid, CC.tujuanWarga(x.w), CC.isiTemplate(U.str(p.pesan), Object.assign({ perumahan: ph.nama, link: CC.tautan(p.sasaran === 'penunggak' ? 'tagihan' : '') }, x.vars)), { jenis: 'Blast', prioritas: p.sasaran === 'penunggak' ? 4 : 6, hormatiOptOut: true, ref: ref }); }));
    CC.audit(ctx, 'BLAST_WA', 'AntreanWA', ref, null, { sasaran: p.sasaran, blok: p.blok, jumlah: n });
    return { antre: n, pesan: n + ' pesan masuk antrean. Dikirim bertahap ±20 pesan/menit agar nomor aman.' };
  }, { tulis: true });
  CC.aksi('wa.status', ['superadmin', 'admin', 'sekretaris', 'bendahara'], function (ctx, p) {
    var hid = CC.perluHid(ctx), semua = CC.semua('AntreanWA', hid), hariIni = U.tgl(), st = U.str(p.status), q = U.str(p.q).toLowerCase();
    var ringkas = { Antre: 0, Proses: 0, Terkirim: 0, Gagal: 0, Batal: 0, hari_ini: 0 };
    semua.forEach(function (x) { ringkas[x.status] = (ringkas[x.status] || 0) + 1; if (String(x.terkirim_pada).indexOf(hariIni) === 0) ringkas.hari_ini++; });
    var rows = semua.filter(function (x) { return (!st || x.status === st) && (!q || (x.nama + ' ' + x.pesan + ' ' + x.no_tujuan).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); }).slice(0, 200)
      .map(function (x) { return { id: x.id, nama: x.nama, tujuan: x.no_tujuan.indexOf('email:') === 0 ? x.no_tujuan : U.samarHp(x.no_tujuan), pesan: U.potong(x.pesan, 160), jenis: x.jenis, status: x.status, percobaan: U.num(x.percobaan), dijadwalkan: x.dijadwalkan, terkirim_pada: x.terkirim_pada, respons: U.potong(x.respons, 120), ref: x.ref_id }; });
    var provider = CC.env.prop('WA_PROVIDER') || 'fonnte', token = !!CC.env.prop('WA_TOKEN');
    return { ringkas: ringkas, rows: rows, provider: provider, siap: provider !== 'mati' && token, demo: !!CC.env.demo };
  });
  CC.aksi('wa.ulang', ['admin', 'sekretaris'], function (ctx, p) {
    var hid = CC.perluHid(ctx), n = 0;
    CC.semua('AntreanWA', hid).filter(function (x) { return x.status === 'Gagal' && (!p.id || x.id === p.id); }).forEach(function (x) { db().update('AntreanWA', x.id, { status: 'Antre', percobaan: 0, dijadwalkan: U.waktu(), respons: '' }); n++; });
    CC.env.nq(n);
    return { pesan: n + ' pesan dijadwalkan ulang.' };
  }, { tulis: true });
  CC.aksi('wa.hentikan', ['admin', 'sekretaris'], function (ctx) {
    var hid = CC.perluHid(ctx), n = 0;
    CC.semua('AntreanWA', hid).filter(function (x) { return x.status === 'Antre' && x.jenis === 'Blast'; }).forEach(function (x) { db().update('AntreanWA', x.id, { status: 'Batal', respons: 'Dihentikan oleh ' + ctx.u.nama }); n++; });
    CC.audit(ctx, 'HENTIKAN_BLAST', 'AntreanWA', '', null, { jumlah: n });
    return { pesan: n + ' pesan blast dihentikan.' };
  }, { tulis: true });
  CC.aksi('wa.tes', ['superadmin', 'admin'], function (ctx, p) {
    var hid = CC.perluHid(ctx);
    if (!U.hpValid(p.no)) throw CC.galat('VALIDATION', 'Nomor WA tidak valid.', { no: '08xx / 628xx' });
    CC.antreWA([CC.barisWA(hid, { no: p.no, nama: 'Tes' }, 'Tes pesan WargaHuma dari ' + CC.perumahan(hid).nama + ' (' + U.waktu() + '). Bila pesan ini sampai, integrasi WhatsApp berjalan.', { jenis: 'Notif', prioritas: 0, ref: 'tes' })]);
    return { pesan: 'Pesan tes masuk antrean dan dikirim dalam ±1 menit.' };
  }, { tulis: true });
  CC.aksi('wa.template.list', ['superadmin', 'admin'], function (ctx) {
    var hid = CC.perluHid(ctx), ada = CC.peta(CC.semua('TemplateWA', hid), 'kejadian');
    return Object.keys(CC.KEJADIAN_WA).filter(function (k) { return k !== 'OTP'; }).map(function (k) {
      var t = ada[k]; return { kejadian: k, label: CC.KEJADIAN_WA[k], isi_template: t ? t.isi_template : CC.TEMPLATE_DEFAULT[k], aktif: t ? U.ya(t.aktif) : true, bawaan: CC.TEMPLATE_DEFAULT[k] };
    });
  });
  CC.aksi('wa.template.simpan', ['superadmin', 'admin'], function (ctx, p) {
    var hid = CC.perluHid(ctx);
    if (!CC.KEJADIAN_WA[p.kejadian] || p.kejadian === 'OTP') throw CC.galat('VALIDATION', 'Kejadian tidak dikenal.');
    CC.wajib(p, ['isi_template']);
    var t = CC.semua('TemplateWA', hid).filter(function (x) { return x.kejadian === p.kejadian; })[0], data = { isi_template: U.str(p.isi_template), aktif: p.aktif === false ? 'Tidak' : 'Ya' };
    if (t) db().update('TemplateWA', t.template_id, data); else db().insert('TemplateWA', [Object.assign({ template_id: U.id('TPL'), housing_id: hid, kejadian: p.kejadian }, data)]);
    CC.audit(ctx, 'UBAH_TEMPLATE_WA', 'TemplateWA', p.kejadian, null, data);
    return { pesan: 'Template disimpan.' };
  }, { tulis: true });

  /* ---------------- Kegiatan (F-30) ---------------- */
  function boleh(ctx, akses) { return akses === 'Publik' || PENGURUS.indexOf(ctx.u.peran) >= 0; }
  function unggahKe(hid, folderId, berkas) {
    var hasil = [];
    (berkas || []).slice(0, 8).forEach(function (f) { if (f && f.dataUrl) hasil.push(CC.env.simpanBerkas(f, hid, null, { folderId: folderId, publik: true, nama: f.nama })); });
    return hasil;
  }
  CC.aksi('kegiatan.list', LIHAT_KEG, function (ctx, p) {
    var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase(), semua = CC.semua('Kegiatan', hid).filter(function (x) { return boleh(ctx, x.akses); });
    var tahun = []; semua.forEach(function (x) { if (tahun.indexOf(String(x.tahun)) < 0) tahun.push(String(x.tahun)); }); tahun.sort().reverse();
    var rows = semua.filter(function (x) { return (!p.tahun || String(x.tahun) === String(p.tahun)) && (!p.jenis || x.jenis === p.jenis) && (!q || (x.judul + ' ' + x.deskripsi).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); })
      .map(function (x) { return { kegiatan_id: x.kegiatan_id, judul: x.judul, jenis: x.jenis, tanggal: x.tanggal, tahun: String(x.tahun), deskripsi: x.deskripsi, akses: x.akses, sampul: x.sampul, jumlah_foto: U.num(x.jumlah_foto), jumlah_berkas: U.num(x.jumlah_berkas), folder: x.folder_drive_url }; });
    return { rows: rows, tahun: tahun };
  });
  CC.aksi('kegiatan.detail', LIHAT_KEG, function (ctx, p) {
    var hid = CC.perluHid(ctx), x = CC.milik('Kegiatan', p.kegiatan_id, hid);
    if (!boleh(ctx, x.akses)) throw CC.galat('FORBIDDEN', 'Kegiatan ini khusus pengurus.');
    var o = CC.salin(x); o.berkas = x.folder_id ? CC.env.daftarBerkas(x.folder_id) : []; return o;
  });
  CC.aksi('kegiatan.simpan', INFO, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['judul', 'jenis', 'tanggal']);
    var data = { judul: U.str(p.judul), jenis: U.str(p.jenis), tanggal: U.str(p.tanggal), tahun: U.str(p.tanggal).slice(0, 4), deskripsi: U.str(p.deskripsi), akses: p.akses === 'Pengurus' ? 'Pengurus' : 'Publik' };
    var x;
    if (p.kegiatan_id) { x = CC.milik('Kegiatan', p.kegiatan_id, hid); db().update('Kegiatan', x.kegiatan_id, data); x = db().get('Kegiatan', x.kegiatan_id); }
    else {
      var f = CC.env.buatFolder(hid, ['Kegiatan', data.tahun, data.tanggal + ' ' + data.judul], data.akses === 'Publik');
      x = Object.assign({ kegiatan_id: U.id('KGT'), housing_id: hid, folder_drive_url: f.url, folder_id: f.id, sampul: '', jumlah_foto: 0, jumlah_berkas: 0, dibuat_oleh: ctx.u.nama, dibuat_pada: U.waktu() }, data);
      db().insert('Kegiatan', [x]);
    }
    var up = unggahKe(hid, x.folder_id, p.berkas), foto = up.filter(function (b) { return b.gambar; });
    if (up.length) db().update('Kegiatan', x.kegiatan_id, { jumlah_foto: U.num(x.jumlah_foto) + foto.length, jumlah_berkas: U.num(x.jumlah_berkas) + up.length - foto.length, sampul: x.sampul || (foto[0] ? foto[0].thumb : '') });
    return { kegiatan_id: x.kegiatan_id, diunggah: up.length };
  }, { tulis: true });
  CC.aksi('kegiatan.hapus', INFO, function (ctx, p) { var x = CC.milik('Kegiatan', p.kegiatan_id, CC.perluHid(ctx)); db().hapus('Kegiatan', x.kegiatan_id); return { pesan: 'Kegiatan dihapus dari daftar. Folder Drive tetap disimpan.' }; }, { tulis: true });

  /* ---------------- Pusat dokumen (F-31, F-32) ---------------- */
  CC.KATEGORI_DOK = ['AD/ART', 'Surat Edaran', 'Formulir', 'Notulen', 'LPJ', 'Lainnya'];
  CC.aksi('dokumen.list', LIHAT_KEG, function (ctx, p) {
    var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase();
    return CC.semua('Dokumen', hid).filter(function (x) { return boleh(ctx, x.akses) && (!p.kategori || x.kategori === p.kategori) && (!p.tahun || String(x.tanggal).indexOf(p.tahun) === 0) && (!q || x.judul.toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); })
      .map(function (x) { return { dokumen_id: x.dokumen_id, judul: x.judul, kategori: x.kategori, url: x.url_berkas, tipe: x.tipe, ukuran: U.num(x.ukuran), akses: x.akses, diunggah_oleh: x.diunggah_oleh, tanggal: x.tanggal }; });
  });
  CC.aksi('dokumen.simpan', INFO, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['judul', 'kategori']);
    var data = { judul: U.str(p.judul), kategori: CC.KATEGORI_DOK.indexOf(p.kategori) >= 0 ? p.kategori : 'Lainnya', akses: p.akses === 'Pengurus' ? 'Pengurus' : 'Publik' };
    if (p.berkas && p.berkas.dataUrl) {
      if ((p.berkas.dataUrl.length * 0.75) > 10 * 1024 * 1024) throw CC.galat('VALIDATION', 'Ukuran dokumen maksimal 10 MB.');
      var b = CC.env.simpanBerkas(p.berkas, hid, ['Dokumen Resmi'], { publik: true, nama: p.berkas.nama });
      data.url_berkas = b.url; data.berkas_id = b.ref; data.tipe = b.tipe; data.ukuran = b.ukuran;
    }
    if (p.dokumen_id) { var x = CC.milik('Dokumen', p.dokumen_id, hid); db().update('Dokumen', x.dokumen_id, data); return { dokumen_id: x.dokumen_id }; }
    if (!data.url_berkas) throw CC.galat('VALIDATION', 'Pilih berkas dokumen.', { berkas: 'Wajib' });
    data.dokumen_id = U.id('DOK'); data.housing_id = hid; data.diunggah_oleh = ctx.u.nama; data.tanggal = U.tgl();
    db().insert('Dokumen', [data]);
    return { dokumen_id: data.dokumen_id };
  }, { tulis: true });
  CC.aksi('dokumen.hapus', INFO, function (ctx, p) { var x = CC.milik('Dokumen', p.dokumen_id, CC.perluHid(ctx)); db().hapus('Dokumen', x.dokumen_id); CC.audit(ctx, 'HAPUS_DOKUMEN', 'Dokumen', x.dokumen_id, { judul: x.judul }, null); return { ok: true }; }, { tulis: true });

  /* ---------------- Polling (F-50) ---------------- */
  function pollAktif(x) { var w = U.waktu(), s = String(x.selesai || ''); if (s.length === 10) s += ' 23:59:59'; return (!x.mulai || x.mulai <= w.slice(0, 10)) && (!s || w <= s); }
  CC.aksi('polling.list', LIHAT_KEG, function (ctx) {
    var hid = CC.perluHid(ctx), ws = CC.wargaSaya(ctx), suara = CC.kelompok(CC.semua('SuaraPolling', hid), 'polling_id');
    return CC.semua('Polling', hid).map(function (x) {
      var opsi = []; try { opsi = JSON.parse(x.opsi || '[]'); } catch (e) { opsi = []; }
      var s = suara[x.polling_id] || [], total = s.length;
      var saya = s.filter(function (v) { return x.satu_suara_per === 'Rumah' ? (ws.r && v.rumah_id === ws.r.rumah_id) : (ws.w && v.warga_id === ws.w.warga_id); })[0];
      var sisa = x.selesai ? Math.ceil(((U.keDate(String(x.selesai).slice(0, 10)) || U.now()) - U.keDate(U.tgl())) / 864e5) : null;
      return { polling_id: x.polling_id, pertanyaan: x.pertanyaan, opsi: opsi, mulai: x.mulai, selesai: x.selesai, satu_suara_per: x.satu_suara_per, aktif: pollAktif(x), sisa_hari: sisa, total: total,
        hasil: opsi.map(function (o, i) { var n = s.filter(function (v) { return String(v.pilihan) === String(i); }).length; return { opsi: o, suara: n, persen: total ? Math.round(n / total * 100) : 0 }; }),
        pilihan_saya: saya ? Number(saya.pilihan) : null, boleh_pilih: !!(ws.w && ws.r) };
    }).sort(function (a, b) { return (b.aktif - a.aktif) || String(b.mulai).localeCompare(String(a.mulai)); });
  });
  CC.aksi('polling.simpan', INFO, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['pertanyaan', 'selesai']);
    var opsi = [].concat(p.opsi || []).map(U.str).filter(Boolean);
    if (opsi.length < 2) throw CC.galat('VALIDATION', 'Isi minimal 2 pilihan jawaban.', { opsi: 'Minimal 2' });
    var data = { pertanyaan: U.str(p.pertanyaan), opsi: JSON.stringify(opsi.slice(0, 10)), mulai: U.str(p.mulai) || U.tgl(), selesai: U.str(p.selesai), satu_suara_per: p.satu_suara_per === 'Warga' ? 'Warga' : 'Rumah' };
    if (p.polling_id) {
      var x = CC.milik('Polling', p.polling_id, hid);
      if (CC.semua('SuaraPolling', hid).some(function (v) { return v.polling_id === x.polling_id; }) && x.opsi !== data.opsi) throw CC.galat('VALIDATION', 'Pilihan tidak dapat diubah karena sudah ada suara masuk.');
      db().update('Polling', x.polling_id, data); return { polling_id: x.polling_id };
    }
    data.polling_id = U.id('POL'); data.housing_id = hid; data.dibuat_oleh = ctx.u.nama; data.dibuat_pada = U.waktu();
    db().insert('Polling', [data]); return { polling_id: data.polling_id };
  }, { tulis: true });
  CC.aksi('polling.vote', SEMUA, function (ctx, p) {
    var hid = CC.perluHid(ctx), x = CC.milik('Polling', p.polling_id, hid), ws = CC.wargaSaya(ctx, true);
    if (!pollAktif(x)) throw CC.galat('VALIDATION', 'Polling sudah ditutup.');
    var opsi = JSON.parse(x.opsi || '[]'), i = U.num(p.pilihan);
    if (i < 0 || i >= opsi.length) throw CC.galat('VALIDATION', 'Pilihan tidak valid.');
    var sudah = CC.semua('SuaraPolling', hid).some(function (v) { return v.polling_id === x.polling_id && (x.satu_suara_per === 'Rumah' ? v.rumah_id === ws.r.rumah_id : v.warga_id === ws.w.warga_id); });
    if (sudah) throw CC.galat('CONFLICT', x.satu_suara_per === 'Rumah' ? 'Rumah Anda sudah memberikan suara.' : 'Anda sudah memberikan suara.');
    db().insert('SuaraPolling', [{ id: U.id('SRA'), housing_id: hid, polling_id: x.polling_id, rumah_id: ws.r.rumah_id, warga_id: ws.w.warga_id, pilihan: String(i), waktu: U.waktu() }]);
    return { pesan: 'Terima kasih, suara Anda tercatat.' };
  }, { tulis: true });
  CC.aksi('polling.tutup', INFO, function (ctx, p) { var x = CC.milik('Polling', p.polling_id, CC.perluHid(ctx)); db().update('Polling', x.polling_id, { selesai: U.waktu() }); return { pesan: 'Polling ditutup.' }; }, { tulis: true });
  CC.aksi('polling.hapus', INFO, function (ctx, p) {
    var hid = CC.perluHid(ctx), x = CC.milik('Polling', p.polling_id, hid);
    CC.semua('SuaraPolling', hid).filter(function (v) { return v.polling_id === x.polling_id; }).forEach(function (v) { db().hapus('SuaraPolling', v.id); });
    db().hapus('Polling', x.polling_id); return { ok: true };
  }, { tulis: true });

  /* ---------------- Laporan lingkungan (F-51) ---------------- */
  CC.KATEGORI_TIKET = ['Lampu', 'Sampah', 'Keamanan', 'Saluran Air', 'Jalan', 'Lainnya'];
  CC.aksi('tiket.list', SEMUA, function (ctx, p) {
    var hid = CC.perluHid(ctx), warga = ctx.u.peran === 'warga', ws = warga ? CC.wargaSaya(ctx, true) : null;
    var wg = CC.peta(CC.semua('Warga', hid), 'warga_id'), rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id');
    var semua = CC.semua('Laporan', hid).filter(function (x) { return !warga || x.pelapor_warga_id === ws.w.warga_id; });
    var ringkas = { Open: 0, Proses: 0, Selesai: 0 }; semua.forEach(function (x) { ringkas[x.status] = (ringkas[x.status] || 0) + 1; });
    var rows = semua.filter(function (x) { return (!p.status || x.status === p.status) && (!p.kategori || x.kategori === p.kategori); })
      .sort(function (a, b) { return String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); })
      .map(function (x) { var w = wg[x.pelapor_warga_id]; return { tiket_id: x.tiket_id, kode: '#' + x.tiket_id.slice(-6), judul: x.judul, kategori: x.kategori, deskripsi: x.deskripsi, lokasi: x.lokasi, status: x.status, pelapor: w ? w.nama : x.pelapor_warga_id ? '-' : 'Pengurus', rumah: CC.labelRumah(rm[x.rumah_id]), ada_foto: !!x.url_foto, ditangani_oleh: x.ditangani_oleh, catatan: x.catatan, dibuat_pada: x.dibuat_pada, diperbarui_pada: x.diperbarui_pada }; });
    return { rows: rows, ringkas: ringkas };
  });
  CC.aksi('tiket.simpan', ['warga', 'admin', 'sekretaris', 'petugas'], function (ctx, p) {
    var hid = CC.perluHid(ctx), ws = CC.wargaSaya(ctx, ctx.u.peran === 'warga');
    CC.wajib(p, ['judul', 'kategori', 'deskripsi']);
    var id = U.id('LP'), foto = '';
    if (p.foto && p.foto.dataUrl) {
      if (!/^data:image\//.test(p.foto.dataUrl)) throw CC.galat('VALIDATION', 'Foto harus berupa gambar.', { foto: 'Gambar' });
      foto = CC.env.simpanBerkas(p.foto, hid, ['Foto Laporan'], { nama: id }).ref;
    }
    db().insert('Laporan', [{ tiket_id: id, housing_id: hid, pelapor_warga_id: ws.w ? ws.w.warga_id : '', rumah_id: ws.r ? ws.r.rumah_id : '', judul: U.str(p.judul), kategori: CC.KATEGORI_TIKET.indexOf(p.kategori) >= 0 ? p.kategori : 'Lainnya', deskripsi: U.str(p.deskripsi), url_foto: foto, lokasi: U.str(p.lokasi), status: 'Open', ditangani_oleh: '', catatan: '', dibuat_pada: U.waktu(), diperbarui_pada: U.waktu() }]);
    return { tiket_id: id, pesan: 'Laporan terkirim dengan nomor #' + id.slice(-6) + '. Pengurus akan menindaklanjuti.' };
  }, { tulis: true });
  CC.aksi('tiket.status', ['superadmin', 'admin', 'petugas'], function (ctx, p) {
    var hid = CC.perluHid(ctx), x = CC.milik('Laporan', p.tiket_id, hid), st = U.str(p.status);
    if (['Open', 'Proses', 'Selesai'].indexOf(st) < 0) throw CC.galat('VALIDATION', 'Status tidak valid.');
    if (st === x.status && !U.str(p.catatan)) return { pesan: 'Tidak ada perubahan.' };
    db().update('Laporan', x.tiket_id, { status: st, ditangani_oleh: ctx.u.nama, catatan: U.str(p.catatan) || x.catatan, diperbarui_pada: U.waktu() });
    var w = x.pelapor_warga_id ? db().get('Warga', x.pelapor_warga_id) : null;
    if (w && st !== x.status) CC.kirimKejadian(hid, 'StatusLaporan', CC.tujuanWarga(w), { nama: w.nama, judul: x.judul, kode: '#' + x.tiket_id.slice(-6), status: st, catatan: U.str(p.catatan) ? 'Catatan: ' + U.str(p.catatan) : '' });
    return { pesan: 'Status laporan menjadi ' + st + (w ? '. Pelapor diberi tahu lewat WhatsApp.' : '.') };
  }, { tulis: true });
  CC.aksi('tiket.hapus', ['admin'], function (ctx, p) { var x = CC.milik('Laporan', p.tiket_id, CC.perluHid(ctx)); db().hapus('Laporan', x.tiket_id); return { ok: true }; }, { tulis: true });
});

/* =====================================================================
   v1.1 — BERITA & DOKUMENTASI KEGIATAN WARGA
   Pengurus (admin/sekretaris) menulis berita seputar kegiatan warga lengkap
   dengan foto (galeri), boleh ditautkan ke kegiatan. Semua peran bisa membaca;
   draf hanya terlihat pengurus. Foto disimpan di Drive (tautan baca-saja).
   ===================================================================== */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u, db = function () { return CC.env.db; };
  var TULIS = ['superadmin', 'admin', 'sekretaris'], PENGURUS = CC.R.PENGURUS, SEMUA = CC.R.SEMUA;
  CC.KATEGORI_BERITA = ['Berita Warga', 'Dokumentasi Kegiatan', 'Prestasi', 'Info Lingkungan', 'Sosial & Duka'];
  var MAKS_FOTO = 12;

  function fotoDari(x) { try { var a = JSON.parse(x.foto || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function bolehLihat(ctx, x) { return x.status !== 'Draf' || PENGURUS.indexOf(ctx.u.peran) >= 0; }
  function ringkas(x, kg) {
    var f = fotoDari(x), k = x.kegiatan_id ? kg[x.kegiatan_id] : null;
    return { berita_id: x.berita_id, judul: x.judul, kategori: x.kategori, ringkasan: x.ringkasan || U.potong(String(x.isi || '').replace(/\s+/g, ' '), 160), sampul: x.sampul || (f[0] ? f[0].thumb || f[0].url : ''),
      jumlah_foto: f.length, status: x.status || 'Terbit', disematkan: U.ya(x.disematkan), penulis: x.penulis, tanggal: x.dibuat_pada, kegiatan: k ? { kegiatan_id: k.kegiatan_id, judul: k.judul } : null };
  }

  CC.aksi('berita.list', SEMUA, function (ctx, p) {
    var hid = CC.perluHid(ctx), q = U.str(p.q).toLowerCase(), kg = CC.peta(CC.semua('Kegiatan', hid), 'kegiatan_id');
    var semua = CC.semua('Berita', hid).filter(function (x) { return bolehLihat(ctx, x); });
    var rows = semua.filter(function (x) { return (!p.kategori || x.kategori === p.kategori) && (!q || (x.judul + ' ' + x.isi).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return (U.ya(b.disematkan) - U.ya(a.disematkan)) || String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); })
      .map(function (x) { return ringkas(x, kg); });
    var hitung = {}; semua.forEach(function (x) { hitung[x.kategori] = (hitung[x.kategori] || 0) + 1; });
    return { rows: rows, kategori: CC.KATEGORI_BERITA, hitung: hitung, kegiatan: PENGURUS.indexOf(ctx.u.peran) >= 0 ? CC.semua('Kegiatan', hid).sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); }).slice(0, 40).map(function (k) { return { kegiatan_id: k.kegiatan_id, judul: k.judul, tanggal: k.tanggal }; }) : [] };
  });

  CC.aksi('berita.detail', SEMUA, function (ctx, p) {
    var hid = CC.perluHid(ctx), x = CC.milik('Berita', p.berita_id, hid);
    if (!bolehLihat(ctx, x)) throw CC.galat('NOT_FOUND', 'Berita tidak ditemukan.');
    var kg = CC.peta(CC.semua('Kegiatan', hid), 'kegiatan_id'), o = ringkas(x, kg);
    o.isi = x.isi; o.foto = fotoDari(x); o.diperbarui_pada = x.diperbarui_pada;
    return o;
  });

  CC.aksi('berita.simpan', TULIS, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['judul', 'isi']);
    var data = { judul: U.potong(U.str(p.judul), 150), kategori: CC.KATEGORI_BERITA.indexOf(p.kategori) >= 0 ? p.kategori : CC.KATEGORI_BERITA[0], ringkasan: U.potong(U.str(p.ringkasan), 300), isi: U.str(p.isi).slice(0, 20000),
      kegiatan_id: U.str(p.kegiatan_id), status: p.status === 'Draf' ? 'Draf' : 'Terbit', disematkan: U.ya(p.disematkan) ? 'Ya' : 'Tidak', diperbarui_pada: U.waktu() };
    if (data.kegiatan_id) CC.milik('Kegiatan', data.kegiatan_id, hid);
    var lama = p.berita_id ? CC.milik('Berita', p.berita_id, hid) : null, foto = lama ? fotoDari(lama) : [];
    var hapus = [].concat(p.hapus_foto || []); if (hapus.length) foto = foto.filter(function (f) { return hapus.indexOf(f.url) < 0; });
    var baru = (p.foto_baru || []).filter(function (f) { return f && f.dataUrl; });
    if (foto.length + baru.length > MAKS_FOTO) throw CC.galat('VALIDATION', 'Maksimal ' + MAKS_FOTO + ' foto per berita.');
    baru.forEach(function (f) {
      if (!/^data:image\/(png|jpe?g|webp);base64,/.test(f.dataUrl)) throw CC.galat('VALIDATION', 'Foto harus JPG, PNG, atau WEBP.');
      var b = CC.env.simpanBerkas(f, hid, ['Berita', String(U.now().getFullYear())], { publik: true, nama: f.nama });
      foto.push({ url: b.url, thumb: b.thumb || b.url, nama: U.potong(f.nama || 'foto', 80) });
    });
    data.foto = JSON.stringify(foto);
    var sampulIdx = Math.max(0, Math.min(foto.length - 1, U.num(p.sampul_idx)));
    data.sampul = foto.length ? (foto[sampulIdx].thumb || foto[sampulIdx].url) : '';
    if (lama) { db().update('Berita', lama.berita_id, data); CC.audit(ctx, 'UBAH_BERITA', 'Berita', lama.berita_id, { judul: lama.judul, status: lama.status }, { judul: data.judul, status: data.status }); return { berita_id: lama.berita_id, pesan: 'Berita diperbarui.' }; }
    data.berita_id = U.id('BRT'); data.housing_id = hid; data.penulis = ctx.u.nama; data.dibuat_pada = U.waktu();
    db().insert('Berita', [data]);
    CC.audit(ctx, 'TAMBAH_BERITA', 'Berita', data.berita_id, null, { judul: data.judul, kategori: data.kategori, foto: foto.length });
    return { berita_id: data.berita_id, pesan: data.status === 'Draf' ? 'Draf berita disimpan.' : 'Berita diterbitkan.' };
  }, { tulis: true });

  CC.aksi('berita.sematkan', TULIS, function (ctx, p) { var x = CC.milik('Berita', p.berita_id, CC.perluHid(ctx)); db().update('Berita', x.berita_id, { disematkan: U.ya(x.disematkan) ? 'Tidak' : 'Ya' }); return { disematkan: !U.ya(x.disematkan) }; }, { tulis: true });
  CC.aksi('berita.hapus', TULIS, function (ctx, p) { var x = CC.milik('Berita', p.berita_id, CC.perluHid(ctx)); db().hapus('Berita', x.berita_id); CC.audit(ctx, 'HAPUS_BERITA', 'Berita', x.berita_id, { judul: x.judul }, null); return { pesan: 'Berita dihapus. Foto tetap tersimpan di Google Drive.' }; }, { tulis: true });
});
