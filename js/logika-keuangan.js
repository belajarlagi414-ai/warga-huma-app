/* =====================================================================
   WargaHuma — LOGIKA KEUANGAN (murni)
   Sumber: frontend/js/logika-keuangan.js → backend/Logika_Keuangan.gs
   Jenis iuran, terbit tagihan (anti-ganda), potongan, 1 bukti untuk banyak
   tagihan, verifikasi semua-atau-tidak, kwitansi ber-QR HMAC, buku kas,
   laporan keuangan, pengingat H-3/H-0.
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
/* Modul didaftarkan malas: aman walau urutan berkas .gs di editor berbeda */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u, db = function () { return CC.env.db; };
  var KEU = ['admin', 'bendahara'], LIHAT_KEU = ['superadmin', 'admin', 'bendahara'], KAS_LIHAT = ['superadmin', 'admin', 'bendahara', 'sekretaris'];
  var MAKS_BUKTI = 5 * 1024 * 1024;

  function jumlah(rows, k) { return rows.reduce(function (s, r) { return s + U.num(r[k || 'nominal']); }, 0); }
  function terlambat(t, hariIni) { return t.status === 'Belum' && t.jatuh_tempo && t.jatuh_tempo < hariIni; }
  function statusTampil(t, hariIni) { return terlambat(t, hariIni) ? 'Terlambat' : t.status; }
  function wargaPerRumah(hid) { return CC.kelompok(CC.semua('Warga', hid).filter(function (w) { return U.ya(w.aktif) && w.status_verifikasi === 'Terverifikasi'; }), 'rumah_id'); }
  function periodeLabel(list) {
    var u = []; list.forEach(function (p) { if (u.indexOf(p) < 0) u.push(p); }); u.sort();
    return u.map(U.labelPeriodePendek).join(', ');
  }
  function cekBerkas(f, wajib) {
    if (!f || !f.dataUrl) { if (wajib) throw CC.galat('VALIDATION', 'Unggah foto/berkas bukti terlebih dahulu.', { bukti: 'Wajib' }); return false; }
    if (!/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,/.test(f.dataUrl)) throw CC.galat('VALIDATION', 'Format berkas harus JPG, PNG, WEBP, atau PDF.', { bukti: 'Format salah' });
    if ((f.dataUrl.length - f.dataUrl.indexOf(',')) * 0.75 > MAKS_BUKTI) throw CC.galat('VALIDATION', 'Ukuran berkas maksimal 5 MB.', { bukti: 'Maks 5 MB' });
    return true;
  }

  /* ---------------- Jenis iuran ---------------- */
  CC.aksi('iuran.list', LIHAT_KEU, function (ctx) {
    var hid = CC.perluHid(ctx);
    return CC.semua('JenisIuran', hid).map(function (x) { var o = CC.salin(x); o.nominal = U.num(o.nominal); o.aktif = U.ya(o.aktif); return o; })
      .sort(function (a, b) { return (b.aktif - a.aktif) || a.nama.localeCompare(b.nama); });
  });
  CC.aksi('iuran.simpan', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['nama', 'nominal']);
    if (U.num(p.nominal) <= 0) throw CC.galat('VALIDATION', 'Nominal harus lebih dari 0.', { nominal: 'Lebih dari 0' });
    var bu = ['Semua', 'Blok', 'Rumah'].indexOf(p.berlaku_untuk) >= 0 ? p.berlaku_untuk : 'Semua';
    if (bu !== 'Semua' && !U.str(p.target)) throw CC.galat('VALIDATION', 'Pilih blok/rumah tujuan.', { target: 'Wajib' });
    var data = { nama: U.str(p.nama), nominal: U.num(p.nominal), periode: p.periode === 'Sekali' ? 'Sekali' : 'Bulanan', berlaku_untuk: bu, target: bu === 'Semua' ? '' : U.str(p.target), aktif: p.aktif === false ? 'Tidak' : 'Ya' };
    if (p.iuran_id) { var lama = CC.milik('JenisIuran', p.iuran_id, hid); db().update('JenisIuran', lama.iuran_id, data); CC.audit(ctx, 'UBAH_IURAN', 'JenisIuran', lama.iuran_id, lama, data); return { iuran_id: lama.iuran_id }; }
    data.iuran_id = U.id('IUR'); data.housing_id = hid; data.dibuat_pada = U.waktu();
    db().insert('JenisIuran', [data]); CC.audit(ctx, 'TAMBAH_IURAN', 'JenisIuran', data.iuran_id, null, data);
    return { iuran_id: data.iuran_id };
  }, { tulis: true });

  /* ---------------- Potongan / pembebasan (F-25) ---------------- */
  function potonganCocok(pots, rumah_id, iuran_id, per) {
    return pots.filter(function (x) { return U.ya(x.aktif) && x.rumah_id === rumah_id && (x.iuran_id === 'Semua' || x.iuran_id === iuran_id) && (!x.mulai || x.mulai <= per) && (!x.sampai || x.sampai >= per); })[0] || null;
  }
  function nilaiPotongan(pot, asal) { if (!pot) return 0; if (pot.tipe === 'Gratis') return asal; if (pot.tipe === 'Persen') return Math.round(asal * Math.min(100, U.num(pot.nilai)) / 100); return Math.min(asal, U.num(pot.nilai)); }
  CC.aksi('potongan.list', LIHAT_KEU, function (ctx) {
    var hid = CC.perluHid(ctx), rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), iu = CC.peta(CC.semua('JenisIuran', hid), 'iuran_id');
    return CC.semua('Potongan', hid).map(function (x) { var o = CC.salin(x); o.rumah = CC.labelRumah(rm[x.rumah_id]); o.iuran = x.iuran_id === 'Semua' ? 'Semua iuran' : (iu[x.iuran_id] ? iu[x.iuran_id].nama : '-'); o.aktif = U.ya(x.aktif); o.nilai = U.num(x.nilai); return o; })
      .sort(function (a, b) { return (b.aktif - a.aktif) || a.rumah.localeCompare(b.rumah); });
  });
  CC.aksi('potongan.simpan', ['admin'], function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['rumah_id', 'tipe', 'alasan']);
    CC.milik('Rumah', p.rumah_id, hid);
    if (p.iuran_id && p.iuran_id !== 'Semua') CC.milik('JenisIuran', p.iuran_id, hid);
    var tipe = ['Persen', 'Nominal', 'Gratis'].indexOf(p.tipe) >= 0 ? p.tipe : 'Gratis';
    if (tipe !== 'Gratis' && U.num(p.nilai) <= 0) throw CC.galat('VALIDATION', 'Isi nilai potongan.', { nilai: 'Wajib' });
    var data = { rumah_id: p.rumah_id, iuran_id: U.str(p.iuran_id) || 'Semua', tipe: tipe, nilai: tipe === 'Gratis' ? 100 : U.num(p.nilai), mulai: U.str(p.mulai), sampai: U.str(p.sampai), alasan: U.str(p.alasan), aktif: p.aktif === false ? 'Tidak' : 'Ya' };
    if (p.potongan_id) { var lama = CC.milik('Potongan', p.potongan_id, hid); db().update('Potongan', lama.potongan_id, data); CC.audit(ctx, 'UBAH_POTONGAN', 'Potongan', lama.potongan_id, lama, data); return { potongan_id: lama.potongan_id }; }
    data.potongan_id = U.id('POT'); data.housing_id = hid; data.dibuat_oleh = ctx.u.nama; data.dibuat_pada = U.waktu();
    db().insert('Potongan', [data]); CC.audit(ctx, 'TAMBAH_POTONGAN', 'Potongan', data.potongan_id, null, data);
    return { potongan_id: data.potongan_id };
  }, { tulis: true });
  CC.aksi('potongan.hapus', ['admin'], function (ctx, p) {
    var hid = CC.perluHid(ctx), x = CC.milik('Potongan', p.potongan_id, hid);
    db().hapus('Potongan', x.potongan_id); CC.audit(ctx, 'HAPUS_POTONGAN', 'Potongan', x.potongan_id, x, null);
    return { ok: true };
  }, { tulis: true });

  /* ---------------- Terbit tagihan (F-21, anti-ganda) ---------------- */
  CC.terbitTagihan = function (ctx, o) {
    var hid = ctx.hid, ph = CC.perumahan(hid), jt = U.pad(Math.min(28, U.num(ph.jatuh_tempo_hari) || 10)), hariIni = U.tgl(), t = U.waktu();
    var daftarPer = (o.periode || []).filter(function (x) { return /^\d{4}-\d{2}$/.test(x); });
    if (!daftarPer.length) throw CC.galat('VALIDATION', 'Pilih minimal satu periode (bulan).', { periode: 'Wajib' });
    if (daftarPer.length > 24) throw CC.galat('VALIDATION', 'Maksimal 24 bulan sekali terbit.');
    var iurs = CC.semua('JenisIuran', hid).filter(function (x) { return U.ya(x.aktif) && (!o.iuran_ids || !o.iuran_ids.length || o.iuran_ids.indexOf(x.iuran_id) >= 0) && (!o.hanyaBulanan || x.periode === 'Bulanan'); });
    if (!iurs.length) throw CC.galat('VALIDATION', 'Belum ada jenis iuran aktif yang dipilih.');
    var rumah = CC.semua('Rumah', hid).filter(function (r) { return (r.status_huni !== 'Kosong' || r.pemilik_warga_id) && (!o.rumah_ids || !o.rumah_ids.length || o.rumah_ids.indexOf(r.rumah_id) >= 0); });
    var ada = {}, adaSekali = {};
    CC.semua('Tagihan', hid).forEach(function (x) { if (x.status === 'Batal') return; ada[x.rumah_id + '|' + x.iuran_id + '|' + x.periode] = 1; adaSekali[x.rumah_id + '|' + x.iuran_id] = 1; });
    var pots = CC.semua('Potongan', hid), rows = [], lewat = 0;
    daftarPer.forEach(function (per) {
      iurs.forEach(function (iu) {
        var tg = String(iu.target || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        rumah.forEach(function (r) {
          if (iu.berlaku_untuk === 'Blok' && tg.indexOf(r.blok) < 0) return;
          if (iu.berlaku_untuk === 'Rumah' && tg.indexOf(r.rumah_id) < 0 && tg.indexOf(CC.labelRumah(r)) < 0) return;
          var kunci = r.rumah_id + '|' + iu.iuran_id;
          if (iu.periode === 'Sekali' ? adaSekali[kunci] : ada[kunci + '|' + per]) { lewat++; return; }
          var asal = U.num(iu.nominal), pot = potonganCocok(pots, r.rumah_id, iu.iuran_id, per), potong = nilaiPotongan(pot, asal), nom = Math.max(0, asal - potong);
          rows.push({ tagihan_id: U.id('TGH'), housing_id: hid, rumah_id: r.rumah_id, iuran_id: iu.iuran_id, nama: iu.nama + (iu.periode === 'Sekali' ? '' : ' ' + U.labelPeriodePendek(per)), periode: per, nominal_asal: asal, potongan: potong, nominal: nom, status: nom > 0 ? 'Belum' : 'Lunas', jatuh_tempo: per + '-' + jt, bayar_id: '', tgl_lunas: nom > 0 ? '' : hariIni, catatan: pot ? (pot.tipe === 'Gratis' ? 'Dibebaskan: ' : 'Potongan: ') + pot.alasan : '', dibuat_pada: t });
          ada[kunci + '|' + per] = 1; adaSekali[kunci] = 1;
        });
      });
    });
    var perRumah = CC.kelompok(rows, 'rumah_id');
    var hasil = { dibuat: rows.length, dilewati: lewat, rumah: Object.keys(perRumah).length, total: jumlah(rows), wa: 0 };
    if (o.dry || !rows.length) return hasil;
    db().insert('Tagihan', rows);
    if (o.kirimWa !== false) {
      var wpr = wargaPerRumah(hid), rmap = CC.peta(rumah, 'rumah_id'), tpl = CC.template(hid, 'TagihanTerbit');
      if (tpl) {
        var wa = [];
        Object.keys(perRumah).forEach(function (rid) {
          var item = perRumah[rid].filter(function (x) { return x.status === 'Belum'; }); if (!item.length) return;
          var k = CC.namaKepala(rmap[rid], wpr); if (!k) return;
          wa.push(CC.barisWA(hid, CC.tujuanWarga(k), CC.isiTemplate(tpl, { nama: k.nama, blok: CC.labelRumah(rmap[rid]), periode: periodeLabel(item.map(function (x) { return x.periode; })), nominal: U.rp(jumlah(item)), jatuh_tempo: U.labelTgl(item[0].jatuh_tempo), perumahan: ph.nama, link: CC.tautan('tagihan') }), { jenis: 'Blast', prioritas: 4, hormatiOptOut: true, ref: 'tagihan' }));
        });
        hasil.wa = CC.antreWA(wa);
      }
    }
    CC.audit(ctx, 'TERBIT_TAGIHAN', 'Tagihan', '', null, { periode: daftarPer, dibuat: rows.length, total: hasil.total });
    return hasil;
  };
  CC.aksi('tagihan.terbit', KEU, function (ctx, p) {
    CC.perluHid(ctx);
    return CC.terbitTagihan(ctx, { periode: p.periode, iuran_ids: p.iuran_ids, rumah_ids: p.rumah_ids, dry: U.ya(p.dry), kirimWa: p.kirim_wa !== false });
  }, { tulis: true });

  /* ---------------- Daftar tagihan ---------------- */
  CC.aksi('tagihan.list', LIHAT_KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), hariIni = U.tgl(), per = U.str(p.periode), q = U.str(p.q).toLowerCase(), st = U.str(p.status);
    var rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), wpr = wargaPerRumah(hid), semua = CC.semua('Tagihan', hid);
    var perIni = U.periode(), bulanIni = semua.filter(function (t) { return t.periode === perIni && t.status !== 'Batal'; });
    var ringkas = { total_bulan: jumlah(bulanIni), terbayar_bulan: jumlah(bulanIni.filter(function (t) { return t.status === 'Lunas'; })), sisa_tunggakan: jumlah(semua.filter(function (t) { return t.status === 'Belum' || t.status === 'Menunggu'; })) };
    var periodeAda = []; semua.forEach(function (t) { if (periodeAda.indexOf(t.periode) < 0) periodeAda.push(t.periode); }); periodeAda.sort().reverse();
    var rows = semua.filter(function (t) {
      if (per && t.periode !== per) return false;
      if (p.rumah_id && t.rumah_id !== p.rumah_id) return false;
      var r = rm[t.rumah_id]; if (p.blok && (!r || r.blok !== p.blok)) return false;
      if (st) { if (st === 'Terlambat' ? !terlambat(t, hariIni) : t.status !== st) return false; } else if (t.status === 'Batal') return false;
      if (q) { var k = r ? CC.namaKepala(r, wpr) : null; if ((t.nama + ' ' + CC.labelRumah(r) + ' ' + (k ? k.nama : '')).toLowerCase().indexOf(q) < 0) return false; }
      return true;
    }).map(function (t) {
      var r = rm[t.rumah_id], k = r ? CC.namaKepala(r, wpr) : null;
      return { tagihan_id: t.tagihan_id, rumah_id: t.rumah_id, rumah: CC.labelRumah(r), blok: r ? r.blok : '', nama_warga: k ? k.nama : '-', nama: t.nama, periode: t.periode, nominal_asal: U.num(t.nominal_asal), potongan: U.num(t.potongan), nominal: U.num(t.nominal), status: t.status, tampil: statusTampil(t, hariIni), jatuh_tempo: t.jatuh_tempo, tgl_lunas: t.tgl_lunas, bayar_id: t.bayar_id, catatan: t.catatan };
    }).sort(function (a, b) { return b.periode.localeCompare(a.periode) || CC.urutRumah({ blok: a.blok, nomor: a.rumah.split('-')[1] }, { blok: b.blok, nomor: b.rumah.split('-')[1] }) || a.nama.localeCompare(b.nama); });
    return { rows: rows, ringkas: ringkas, periode: periodeAda, menunggu: CC.semua('Pembayaran', hid).filter(function (b) { return b.status === 'Menunggu'; }).length };
  });

  CC.aksi('tagihan.mine', ['warga'], function (ctx) {
    var hid = CC.perluHid(ctx), ws = CC.wargaSaya(ctx, true), hariIni = U.tgl(), ph = CC.perumahan(hid);
    var tg = CC.semua('Tagihan', hid).filter(function (t) { return t.rumah_id === ws.r.rumah_id && t.status !== 'Batal'; })
      .map(function (t) { return { tagihan_id: t.tagihan_id, nama: t.nama, periode: t.periode, nominal: U.num(t.nominal), potongan: U.num(t.potongan), status: t.status, tampil: statusTampil(t, hariIni), jatuh_tempo: t.jatuh_tempo, tgl_lunas: t.tgl_lunas, catatan: t.catatan }; })
      .sort(function (a, b) { return a.periode.localeCompare(b.periode) || a.nama.localeCompare(b.nama); });
    var bayar = CC.semua('Pembayaran', hid).filter(function (b) { return b.rumah_id === ws.r.rumah_id; })
      .map(function (b) { return { bayar_id: b.bayar_id, total: U.num(b.total), status: b.status, tgl_bayar: b.tgl_bayar, tgl_verifikasi: b.tgl_verifikasi, no_kwitansi: b.no_kwitansi, alasan_tolak: b.alasan_tolak, metode: b.metode, jumlah: String(b.daftar_tagihan_id).split(',').filter(Boolean).length }; })
      .sort(function (a, b) { return String(b.tgl_bayar).localeCompare(String(a.tgl_bayar)); });
    var belum = tg.filter(function (t) { return t.status === 'Belum'; });
    return { rumah: CC.labelRumah(ws.r), nama: ws.w.nama, belum: belum, menunggu: tg.filter(function (t) { return t.status === 'Menunggu'; }), lunas: tg.filter(function (t) { return t.status === 'Lunas'; }).reverse().slice(0, 36), total_belum: jumlah(belum), pembayaran: bayar.slice(0, 30), rekening: { bank: ph.rekening_bank, nomor: ph.no_rekening, atas_nama: ph.atas_nama } };
  });

  CC.aksi('tagihan.batal', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), ids = [].concat(p.tagihan_ids || p.tagihan_id || []), alasan = U.str(p.alasan);
    if (!alasan) throw CC.galat('VALIDATION', 'Alasan pembatalan wajib diisi.', { alasan: 'Wajib' });
    var n = 0;
    ids.forEach(function (id) {
      var t = CC.milik('Tagihan', id, hid);
      if (t.status !== 'Belum') throw CC.galat('VALIDATION', 'Tagihan ' + t.nama + ' tidak dapat dibatalkan (status ' + t.status + ').');
      db().update('Tagihan', id, { status: 'Batal', catatan: 'Dibatalkan: ' + alasan });
      CC.audit(ctx, 'BATAL_TAGIHAN', 'Tagihan', id, { status: t.status, nominal: t.nominal, nama: t.nama }, { status: 'Batal', alasan: alasan }); n++;
    });
    return { pesan: n + ' tagihan dibatalkan.' };
  }, { tulis: true });

  CC.aksi('tagihan.ubah', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), t = CC.milik('Tagihan', p.tagihan_id, hid), nom = U.num(p.nominal), alasan = U.str(p.alasan);
    if (t.status !== 'Belum') throw CC.galat('VALIDATION', 'Hanya tagihan yang belum dibayar yang dapat diubah.');
    if (!alasan) throw CC.galat('VALIDATION', 'Alasan perubahan wajib diisi.', { alasan: 'Wajib' });
    if (nom < 0) throw CC.galat('VALIDATION', 'Nominal tidak valid.', { nominal: 'Tidak valid' });
    var patch = { nominal: nom, potongan: Math.max(0, U.num(t.nominal_asal) - nom), catatan: 'Koreksi: ' + alasan };
    if (nom === 0) { patch.status = 'Lunas'; patch.tgl_lunas = U.tgl(); }
    db().update('Tagihan', t.tagihan_id, patch);
    CC.audit(ctx, 'UBAH_TAGIHAN', 'Tagihan', t.tagihan_id, { nominal: t.nominal }, patch);
    return { pesan: 'Tagihan diperbarui.' };
  }, { tulis: true });

  /* ---------------- Pembayaran: 1 bukti untuk banyak tagihan (F-22) ---------------- */
  CC.aksi('bayar.kirim', ['warga'], function (ctx, p) {
    var hid = CC.perluHid(ctx), ws = CC.wargaSaya(ctx, true), ids = [];
    [].concat(p.tagihan_ids || []).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    if (!ids.length) throw CC.galat('VALIDATION', 'Pilih minimal satu tagihan.');
    cekBerkas(p.bukti, true);
    var rows = ids.map(function (id) {
      var t = CC.milik('Tagihan', id, hid);
      if (t.rumah_id !== ws.r.rumah_id) throw CC.galat('FORBIDDEN', 'Tagihan bukan milik rumah Anda.');
      if (t.status !== 'Belum') throw CC.galat('CONFLICT', 'Tagihan ' + t.nama + ' sudah ' + (t.status === 'Menunggu' ? 'menunggu verifikasi' : t.status.toLowerCase()) + '. Muat ulang halaman.');
      return t;
    });
    var now = U.now(), bid = U.id('BYR'), total = jumlah(rows);
    var simpan = CC.env.simpanBerkas(p.bukti, hid, ['Bukti Bayar', String(now.getFullYear()), U.pad(now.getMonth() + 1)], { nama: bid + '_' + CC.labelRumah(ws.r) });
    db().insert('Pembayaran', [{ bayar_id: bid, housing_id: hid, rumah_id: ws.r.rumah_id, warga_id: ws.w.warga_id, daftar_tagihan_id: ids.join(','), total: total, metode: U.str(p.metode) || 'Transfer', url_bukti: simpan.ref, status: 'Menunggu', alasan_tolak: '', diverifikasi_oleh: '', tgl_bayar: U.waktu(), tgl_verifikasi: '', no_kwitansi: '', catatan: U.str(p.catatan) }]);
    rows.forEach(function (t) { db().update('Tagihan', t.tagihan_id, { status: 'Menunggu', bayar_id: bid }); });
    return { bayar_id: bid, total: total, pesan: 'Bukti terkirim. Bendahara akan memverifikasi dalam 1×24 jam.' };
  }, { tulis: true });

  function ringkasBayar(b, rm, wg, tg) {
    var ids = String(b.daftar_tagihan_id).split(',').filter(Boolean), items = ids.map(function (id) { var t = tg[id] || db().get('Tagihan', id); return t ? { tagihan_id: id, nama: t.nama, periode: t.periode, nominal: U.num(t.nominal) } : null; }).filter(Boolean);
    var w = wg[b.warga_id], r = rm[b.rumah_id];
    return { bayar_id: b.bayar_id, rumah_id: b.rumah_id, rumah: CC.labelRumah(r), nama: w ? w.nama : '-', total: U.num(b.total), metode: b.metode, status: b.status, tgl_bayar: b.tgl_bayar, tgl_verifikasi: b.tgl_verifikasi, diverifikasi_oleh: b.diverifikasi_oleh, alasan_tolak: b.alasan_tolak, no_kwitansi: b.no_kwitansi, catatan: b.catatan, items: items, periode: periodeLabel(items.map(function (i) { return i.periode; })), ada_bukti: !!b.url_bukti, ai_status: b.ai_status || '', ai: CC.aiBacaHasil ? CC.aiBacaHasil(b.ai_hasil) : null };
  }
  function petaBayar(hid) { return { rm: CC.peta(CC.semua('Rumah', hid), 'rumah_id'), wg: CC.peta(CC.semua('Warga', hid), 'warga_id'), tg: CC.peta(CC.semua('Tagihan', hid), 'tagihan_id') }; }

  CC.aksi('bayar.antrean', LIHAT_KEU, function (ctx) {
    var hid = CC.perluHid(ctx), m = petaBayar(hid);
    return CC.semua('Pembayaran', hid).filter(function (b) { return b.status === 'Menunggu'; })
      .sort(function (a, b) { return String(b.tgl_bayar).localeCompare(String(a.tgl_bayar)); })
      .map(function (b) { return ringkasBayar(b, m.rm, m.wg, m.tg); });
  });

  CC.aksi('bayar.riwayat', LIHAT_KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), m = petaBayar(hid), st = U.str(p.status), bln = U.str(p.bulan);
    return CC.semua('Pembayaran', hid).filter(function (b) { return (!st || b.status === st) && (!bln || String(b.tgl_bayar).indexOf(bln) === 0) && (!p.rumah_id || b.rumah_id === p.rumah_id); })
      .sort(function (a, b) { return String(b.tgl_bayar).localeCompare(String(a.tgl_bayar)); }).slice(0, 300)
      .map(function (b) { return ringkasBayar(b, m.rm, m.wg, m.tg); });
  });

  CC.aksi('bayar.detail', LIHAT_KEU.concat(['warga']), function (ctx, p) {
    var hid = CC.perluHid(ctx), b = CC.milik('Pembayaran', p.bayar_id, hid);
    if (ctx.u.peran === 'warga' && CC.wargaSaya(ctx, true).r.rumah_id !== b.rumah_id) throw CC.galat('FORBIDDEN', 'Bukan pembayaran rumah Anda.');
    var m = petaBayar(hid), o = ringkasBayar(b, m.rm, m.wg, m.tg);
    if (b.url_bukti && p.denganBukti !== false) { try { o.bukti = CC.env.ambilBerkas(b.url_bukti); } catch (e) { o.bukti = null; o.bukti_galat = e.message; } }
    return o;
  });

  function kodeKwitansi(b) { return b.no_kwitansi + '.' + CC.env.hmac(b.no_kwitansi + '|' + b.bayar_id + '|' + U.num(b.total), 'qr').slice(0, 10); }
  CC.nomorKwitansi = function (hid) {
    var th = String(U.now().getFullYear()), n = CC.env.seq('KW_' + hid + '_' + th);
    return 'KW-' + th + '-' + String(hid).replace(/^PRM-/, '').slice(0, 4) + '-' + U.pad(n, 6);
  };
  function setujui(ctx, b, rows, oleh) {
    var hid = ctx.hid, now = U.waktu(), no = CC.nomorKwitansi(hid), r = db().get('Rumah', b.rumah_id), w = b.warga_id ? db().get('Warga', b.warga_id) : null;
    rows.forEach(function (t) { db().update('Tagihan', t.tagihan_id, { status: 'Lunas', tgl_lunas: U.tgl(), bayar_id: b.bayar_id }); });
    db().update('Pembayaran', b.bayar_id, { status: 'Disetujui', diverifikasi_oleh: oleh, tgl_verifikasi: now, no_kwitansi: no });
    var per = periodeLabel(rows.map(function (t) { return t.periode; }));
    db().insert('BukuKas', [{ kas_id: U.id('KAS'), housing_id: hid, tanggal: U.tgl(), jenis: 'Masuk', kategori: 'Iuran', nominal: U.num(b.total), keterangan: 'Iuran ' + per + ' — ' + CC.labelRumah(r) + (w ? ' (' + w.nama + ')' : ''), url_nota: '', ref_bayar_id: b.bayar_id, dicatat_oleh: oleh, dibuat_pada: now }]);
    var bb = db().get('Pembayaran', b.bayar_id);
    if (!w && r) w = CC.namaKepala(r, wargaPerRumah(hid));
    if (w) CC.kirimKejadian(hid, 'Lunas', CC.tujuanWarga(w), { nama: w.nama, blok: CC.labelRumah(r), nominal: U.rp(b.total), periode: per, kwitansi: no, link: CC.tautan('cek?k=' + encodeURIComponent(kodeKwitansi(bb))) });
    return no;
  }
  CC.setujuiBayar = setujui;                     /* dipakai modul AI (Logika_AI) */
  CC.jumlahNominal = jumlah;
  CC.periodeLabel = periodeLabel;
  CC.cekBerkasBukti = cekBerkas;

  /* F-23: verifikasi 1 klik — semua-atau-tidak, aman dari klik ganda (dijalankan di dalam kunci) */
  CC.aksi('bayar.verifikasi', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), b = CC.milik('Pembayaran', p.bayar_id, hid), setuju = U.ya(p.setuju), alasan = U.str(p.alasan);
    if (b.status !== 'Menunggu') throw CC.galat('CONFLICT', 'Pembayaran ini sudah ' + b.status.toLowerCase() + ' oleh ' + (b.diverifikasi_oleh || 'pengurus lain') + '.');
    if (!setuju && !alasan) throw CC.galat('VALIDATION', 'Alasan penolakan wajib diisi.', { alasan: 'Wajib' });
    var rows = String(b.daftar_tagihan_id).split(',').filter(Boolean).map(function (id) { return db().get('Tagihan', id); }).filter(function (t) { return t && t.bayar_id === b.bayar_id && t.status === 'Menunggu'; });
    if (setuju) {
      var no = setujui(ctx, b, rows, ctx.u.nama);
      CC.audit(ctx, 'SETUJUI_BAYAR', 'Pembayaran', b.bayar_id, { status: 'Menunggu' }, { status: 'Disetujui', total: b.total, no_kwitansi: no });
      return { pesan: 'Pembayaran disetujui. Kwitansi ' + no + ' terbit.', no_kwitansi: no };
    }
    rows.forEach(function (t) { db().update('Tagihan', t.tagihan_id, { status: 'Belum', bayar_id: '' }); });
    db().update('Pembayaran', b.bayar_id, { status: 'Ditolak', alasan_tolak: alasan, diverifikasi_oleh: ctx.u.nama, tgl_verifikasi: U.waktu() });
    var w = b.warga_id ? db().get('Warga', b.warga_id) : null, r = db().get('Rumah', b.rumah_id);
    if (w) CC.kirimKejadian(hid, 'Ditolak', CC.tujuanWarga(w), { nama: w.nama, blok: CC.labelRumah(r), nominal: U.rp(b.total), periode: periodeLabel(rows.map(function (t) { return t.periode; })), alasan: alasan, link: CC.tautan('tagihan') });
    CC.audit(ctx, 'TOLAK_BAYAR', 'Pembayaran', b.bayar_id, { status: 'Menunggu' }, { status: 'Ditolak', alasan: alasan });
    return { pesan: 'Pembayaran ditolak. Warga diberi tahu lewat WhatsApp.' };
  }, { tulis: true });

  /* Pembayaran tunai dicatat bendahara: langsung Disetujui + kas + kwitansi */
  CC.aksi('bayar.manual', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), r = CC.milik('Rumah', p.rumah_id, hid), ids = [].concat(p.tagihan_ids || []);
    if (!ids.length) throw CC.galat('VALIDATION', 'Pilih tagihan yang dibayar.');
    var rows = ids.map(function (id) { var t = CC.milik('Tagihan', id, hid); if (t.rumah_id !== r.rumah_id || t.status !== 'Belum') throw CC.galat('CONFLICT', 'Tagihan ' + t.nama + ' tidak berstatus Belum Bayar.'); return t; });
    var k = CC.namaKepala(r, wargaPerRumah(hid)), bid = U.id('BYR'), urlBukti = '';
    /* v1.1: bukti transfer yang dibaca AI oleh bendahara ikut disimpan (privat) */
    if (cekBerkas(p.bukti, false)) { var now = U.now(); urlBukti = CC.env.simpanBerkas(p.bukti, hid, ['Bukti Bayar', String(now.getFullYear()), U.pad(now.getMonth() + 1)], { nama: bid + '_' + CC.labelRumah(r) }).ref; }
    var b = { bayar_id: bid, housing_id: hid, rumah_id: r.rumah_id, warga_id: k ? k.warga_id : '', daftar_tagihan_id: ids.join(','), total: jumlah(rows), metode: U.str(p.metode) || 'Tunai', url_bukti: urlBukti, status: 'Menunggu', alasan_tolak: '', diverifikasi_oleh: '', tgl_bayar: U.waktu(), tgl_verifikasi: '', no_kwitansi: '', catatan: U.str(p.catatan) || 'Dicatat oleh ' + ctx.u.nama, ai_status: p.ai_hasil ? 'Dibaca AI' : '', ai_hasil: p.ai_hasil ? JSON.stringify(CC.aiRapikanHasil ? CC.aiRapikanHasil(p.ai_hasil) : {}).slice(0, 3000) : '' };
    db().insert('Pembayaran', [b]);
    var no = setujui(ctx, b, rows, ctx.u.nama);
    CC.audit(ctx, 'BAYAR_MANUAL', 'Pembayaran', bid, null, { rumah: CC.labelRumah(r), total: b.total, no_kwitansi: no });
    return { pesan: 'Pembayaran tunai dicatat. Kwitansi ' + no + '.', bayar_id: bid, no_kwitansi: no };
  }, { tulis: true });

  CC.aksi('bayar.kwitansi', LIHAT_KEU.concat(['warga']), function (ctx, p) {
    var hid = CC.perluHid(ctx), b = CC.milik('Pembayaran', p.bayar_id, hid);
    if (ctx.u.peran === 'warga' && CC.wargaSaya(ctx, true).r.rumah_id !== b.rumah_id) throw CC.galat('FORBIDDEN', 'Bukan pembayaran rumah Anda.');
    if (b.status !== 'Disetujui') throw CC.galat('VALIDATION', 'Kwitansi hanya untuk pembayaran yang sudah disetujui.');
    var m = petaBayar(hid), o = ringkasBayar(b, m.rm, m.wg, m.tg), ph = CC.perumahan(hid), kode = kodeKwitansi(b);
    o.kode = kode; o.url_cek = CC.tautan('cek?k=' + encodeURIComponent(kode));
    o.perumahan = { nama: ph.nama, alamat: ph.alamat, kota: ph.kota, rt_rw: ph.rt_rw, logo_url: ph.logo_url, rekening_bank: ph.rekening_bank };
    return o;
  });

  CC.aksi('kwitansi.cek', null, function (ctx, p) {
    var kode = U.str(p.kode), i = kode.lastIndexOf('.'), no = i > 0 ? kode.slice(0, i) : kode;
    var b = no ? CC.semua('Pembayaran').filter(function (x) { return x.no_kwitansi === no; })[0] : null;
    if (!b || b.status !== 'Disetujui' || !CC.samaAman(kodeKwitansi(b), kode)) return { valid: false, no: no };
    var r = db().get('Rumah', b.rumah_id), w = b.warga_id ? db().get('Warga', b.warga_id) : null, ph = CC.perumahan(b.housing_id);
    var items = String(b.daftar_tagihan_id).split(',').map(function (id) { var t = db().get('Tagihan', id); return t ? { nama: t.nama, nominal: U.num(t.nominal) } : null; }).filter(Boolean);
    return { valid: true, no: no, tanggal: b.tgl_verifikasi, total: U.num(b.total), perumahan: ph.nama, rumah: CC.labelRumah(r), nama: U.samarNama(w ? w.nama : ''), items: items, verifikator: b.diverifikasi_oleh };
  }, { publik: true });

  CC.aksi('wa.ingatkan', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), ids = [].concat(p.rumah_ids || p.rumah_id || []), hariIni = U.tgl(), wpr = wargaPerRumah(hid), n = 0, tpl = CC.template(hid, 'Pengingat') || CC.TEMPLATE_DEFAULT.Pengingat, ph = CC.perumahan(hid);
    var rows = [];
    ids.forEach(function (rid) {
      var r = CC.milik('Rumah', rid, hid), tg = CC.semua('Tagihan', hid).filter(function (t) { return t.rumah_id === rid && t.status === 'Belum'; });
      var k = CC.namaKepala(r, wpr); if (!tg.length || !k) return;
      rows.push(CC.barisWA(hid, CC.tujuanWarga(k), CC.isiTemplate(tpl, { nama: k.nama, blok: CC.labelRumah(r), periode: periodeLabel(tg.map(function (t) { return t.periode; })), nominal: U.rp(jumlah(tg)), jatuh_tempo: U.labelTgl(tg.map(function (t) { return t.jatuh_tempo; }).sort()[0]), perumahan: ph.nama, link: CC.tautan('tagihan') }), { jenis: 'Notif', prioritas: 3, ref: 'pengingat' }));
    });
    n = CC.antreWA(rows);
    return { pesan: n ? n + ' pengingat masuk antrean WhatsApp.' : 'Tidak ada pengingat yang dapat dikirim (nomor WA kosong atau tagihan lunas).' };
  }, { tulis: true });

  /* F-26: pengingat otomatis H-3 & H-0 (dipanggil pemicu harian server) */
  CC.pengingatOtomatis = function (hid) {
    var hariIni = U.tgl(), h3 = U.tambahHari(hariIni, 3), wpr = wargaPerRumah(hid), rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), ph = CC.perumahan(hid);
    var tpl = CC.template(hid, 'Pengingat'); if (!tpl) return 0;
    var per = CC.kelompok(CC.semua('Tagihan', hid).filter(function (t) { return t.status === 'Belum' && (t.jatuh_tempo === hariIni || t.jatuh_tempo === h3); }), 'rumah_id'), rows = [];
    Object.keys(per).forEach(function (rid) {
      var r = rm[rid], k = r ? CC.namaKepala(r, wpr) : null; if (!k) return;
      var tg = per[rid];
      rows.push(CC.barisWA(hid, CC.tujuanWarga(k), CC.isiTemplate(tpl, { nama: k.nama, blok: CC.labelRumah(r), periode: periodeLabel(tg.map(function (t) { return t.periode; })), nominal: U.rp(jumlah(tg)), jatuh_tempo: (tg[0].jatuh_tempo === hariIni ? 'HARI INI, ' : '') + U.labelTgl(tg[0].jatuh_tempo), perumahan: ph.nama, link: CC.tautan('tagihan') }), { jenis: 'Notif', prioritas: 3, hormatiOptOut: true, ref: 'pengingat' }));
    });
    return CC.antreWA(rows);
  };

  /* ---------------- Buku kas (F-24) ---------------- */
  function saldo(rows) { return rows.reduce(function (s, r) { return s + (r.jenis === 'Masuk' ? 1 : -1) * U.num(r.nominal); }, 0); }
  CC.saldoKas = function (hid) { return saldo(CC.semua('BukuKas', hid)); };
  CC.aksi('kas.list', KAS_LIHAT, function (ctx, p) {
    var hid = CC.perluHid(ctx), semua = CC.semua('BukuKas', hid), bln = U.str(p.bulan), q = U.str(p.q).toLowerCase();
    var acuan = bln || U.periode(), lalu = U.geserPeriode(acuan, -1);
    var diBulan = function (per) { return semua.filter(function (r) { return String(r.tanggal).indexOf(per) === 0; }); };
    var ini = diBulan(acuan), sebelum = diBulan(lalu);
    var mIni = jumlah(ini.filter(function (r) { return r.jenis === 'Masuk'; })), mLalu = jumlah(sebelum.filter(function (r) { return r.jenis === 'Masuk'; }));
    var kIni = jumlah(ini.filter(function (r) { return r.jenis === 'Keluar'; }));
    var rows = semua.filter(function (r) {
      if (bln && String(r.tanggal).indexOf(bln) !== 0) return false;
      if (p.jenis && r.jenis !== p.jenis) return false;
      if (p.kategori && r.kategori !== p.kategori) return false;
      if (q && (r.keterangan + ' ' + r.kategori + ' ' + r.dicatat_oleh).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); })
      .map(function (r) { return { kas_id: r.kas_id, tanggal: r.tanggal, jenis: r.jenis, kategori: r.kategori, nominal: U.num(r.nominal), keterangan: r.keterangan, ada_nota: !!r.url_nota, otomatis: !!r.ref_bayar_id, dicatat_oleh: r.dicatat_oleh }; });
    return { rows: rows, kategori: CC.KATEGORI_KAS, ringkas: { saldo: saldo(semua), masuk: mIni, keluar: kIni, n_masuk: ini.filter(function (r) { return r.jenis === 'Masuk'; }).length, n_keluar: ini.filter(function (r) { return r.jenis === 'Keluar'; }).length, perubahan_masuk: mLalu ? Math.round((mIni - mLalu) / mLalu * 1000) / 10 : null, bulan: acuan } };
  });
  CC.aksi('kas.simpan', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx);
    CC.wajib(p, ['tanggal', 'jenis', 'kategori', 'nominal', 'keterangan']);
    if (['Masuk', 'Keluar'].indexOf(p.jenis) < 0) throw CC.galat('VALIDATION', 'Jenis harus Masuk atau Keluar.');
    if (U.num(p.nominal) <= 0) throw CC.galat('VALIDATION', 'Nominal harus lebih dari 0.', { nominal: 'Lebih dari 0' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(U.str(p.tanggal))) throw CC.galat('VALIDATION', 'Tanggal tidak valid.', { tanggal: 'Tidak valid' });
    var data = { tanggal: U.str(p.tanggal), jenis: p.jenis, kategori: U.str(p.kategori), nominal: U.num(p.nominal), keterangan: U.str(p.keterangan) };
    if (cekBerkas(p.nota, false)) data.url_nota = CC.env.simpanBerkas(p.nota, hid, ['Nota Pengeluaran', data.tanggal.slice(0, 4)], { nama: 'NOTA_' + data.tanggal }).ref;
    if (p.kas_id) {
      var lama = CC.milik('BukuKas', p.kas_id, hid);
      if (lama.ref_bayar_id) throw CC.galat('VALIDATION', 'Catatan otomatis dari pembayaran iuran tidak dapat diubah.');
      db().update('BukuKas', lama.kas_id, data); CC.audit(ctx, 'UBAH_KAS', 'BukuKas', lama.kas_id, lama, data); return { kas_id: lama.kas_id };
    }
    data.kas_id = U.id('KAS'); data.housing_id = hid; data.ref_bayar_id = ''; data.dicatat_oleh = ctx.u.nama; data.dibuat_pada = U.waktu(); data.url_nota = data.url_nota || '';
    db().insert('BukuKas', [data]); CC.audit(ctx, 'CATAT_KAS', 'BukuKas', data.kas_id, null, data);
    return { kas_id: data.kas_id };
  }, { tulis: true });
  CC.aksi('kas.hapus', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), r = CC.milik('BukuKas', p.kas_id, hid);
    if (r.ref_bayar_id) throw CC.galat('VALIDATION', 'Catatan otomatis dari pembayaran iuran tidak dapat dihapus.');
    db().hapus('BukuKas', r.kas_id); CC.audit(ctx, 'HAPUS_KAS', 'BukuKas', r.kas_id, r, null);
    return { ok: true };
  }, { tulis: true });

  CC.ringkasKas = function (hid, bulan) {
    var semua = CC.semua('BukuKas', hid), per = U.periode(), tren = [];
    for (var i = (bulan || 6) - 1; i >= 0; i--) {
      var pp = U.geserPeriode(per, -i), rows = semua.filter(function (r) { return String(r.tanggal).indexOf(pp) === 0; });
      tren.push({ periode: pp, label: U.BLN[+pp.slice(5) - 1], masuk: jumlah(rows.filter(function (r) { return r.jenis === 'Masuk'; })), keluar: jumlah(rows.filter(function (r) { return r.jenis === 'Keluar'; })) });
    }
    var ini = tren[tren.length - 1], lalu = tren[tren.length - 2] || { masuk: 0 };
    return { saldo: saldo(semua), masuk_bulan: ini.masuk, keluar_bulan: ini.keluar, tren: tren, perubahan: lalu.masuk ? Math.round((ini.masuk - lalu.masuk) / lalu.masuk * 1000) / 10 : null };
  };
  CC.aksi('kas.ringkasan', ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'], function (ctx) { return CC.ringkasKas(CC.perluHid(ctx), 6); });

  /* ---------------- Laporan keuangan (F-70..F-73) ---------------- */
  CC.aksi('lapkeu.data', ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'], function (ctx, p) {
    var hid = CC.perluHid(ctx), th = String(U.num(p.tahun) || U.now().getFullYear()), hariIni = U.tgl(), warga = ctx.u.peran === 'warga';
    var kas = CC.semua('BukuKas', hid).filter(function (r) { return String(r.tanggal).indexOf(th) === 0; });
    var bulanan = U.BLN.map(function (b, i) {
      var pp = th + '-' + U.pad(i + 1), rows = kas.filter(function (r) { return String(r.tanggal).indexOf(pp) === 0; });
      return { periode: pp, label: b, masuk: jumlah(rows.filter(function (r) { return r.jenis === 'Masuk'; })), keluar: jumlah(rows.filter(function (r) { return r.jenis === 'Keluar'; })) };
    });
    var keluar = kas.filter(function (r) { return r.jenis === 'Keluar'; }), totK = jumlah(keluar), komp = {};
    keluar.forEach(function (r) { komp[r.kategori] = (komp[r.kategori] || 0) + U.num(r.nominal); });
    var komposisi = Object.keys(komp).map(function (k) { return { kategori: k, nominal: komp[k], persen: totK ? Math.round(komp[k] / totK * 100) : 0 }; }).sort(function (a, b) { return b.nominal - a.nominal; });
    var totM = jumlah(kas.filter(function (r) { return r.jenis === 'Masuk'; }));
    var out = { tahun: th, bulanan: bulanan, komposisi: komposisi, ringkas: { masuk: totM, keluar: totK, selisih: totM - totK, saldo: CC.saldoKas(hid) } };
    /* kepatuhan per blok untuk periode acuan */
    var rm = CC.semua('Rumah', hid), rmap = CC.peta(rm, 'rumah_id'), tg = CC.semua('Tagihan', hid).filter(function (t) { return t.status !== 'Batal'; });
    var acuan = U.str(p.periode) || (th === String(U.now().getFullYear()) ? U.periode() : th + '-12');
    var stat = {};
    tg.filter(function (t) { return t.periode === acuan; }).forEach(function (t) { var s = stat[t.rumah_id] || (stat[t.rumah_id] = { lunas: true }); if (t.status !== 'Lunas') s.lunas = false; });
    var blok = {};
    Object.keys(stat).forEach(function (rid) { var r = rmap[rid]; if (!r || (p.blok && r.blok !== p.blok)) return; var b = blok[r.blok] || (blok[r.blok] = { blok: r.blok, total: 0, lunas: 0 }); b.total++; if (stat[rid].lunas) b.lunas++; });
    out.periodeKepatuhan = acuan;
    out.kepatuhanBlok = Object.keys(blok).sort().map(function (k) { var b = blok[k]; b.persen = b.total ? Math.round(b.lunas / b.total * 100) : 0; return b; });
    var tt = out.kepatuhanBlok.reduce(function (s, b) { return s + b.total; }, 0), tl = out.kepatuhanBlok.reduce(function (s, b) { return s + b.lunas; }, 0);
    out.ringkas.kepatuhan = tt ? Math.round(tl / tt * 100) : 0;
    if (warga) return out;
    var wpr = wargaPerRumah(hid), tung = {};
    tg.filter(function (t) { return t.status === 'Belum' && t.jatuh_tempo < hariIni; }).forEach(function (t) {
      var r = rmap[t.rumah_id]; if (!r || (p.blok && r.blok !== p.blok)) return;
      var x = tung[t.rumah_id] || (tung[t.rumah_id] = { rumah_id: t.rumah_id, rumah: CC.labelRumah(r), blok: r.blok, nama: (CC.namaKepala(r, wpr) || {}).nama || '-', periode: [], total: 0 });
      if (x.periode.indexOf(t.periode) < 0) x.periode.push(t.periode); x.total += U.num(t.nominal);
    });
    out.tunggakan = Object.keys(tung).map(function (k) { var x = tung[k]; x.periode.sort(); x.label = x.periode.map(U.labelPeriodePendek); return x; }).sort(function (a, b) { return b.total - a.total; });
    out.tren = bulanan.map(function (b) {
      var set = {}; tg.forEach(function (t) { if (t.periode === b.periode && t.status !== 'Lunas') set[t.rumah_id] = 1; });
      return { label: b.label, rumah: b.periode > U.periode() ? null : Object.keys(set).length };
    });
    out.ringkas.tunggakan = out.tunggakan.reduce(function (s, x) { return s + x.total; }, 0);
    return out;
  });
});
