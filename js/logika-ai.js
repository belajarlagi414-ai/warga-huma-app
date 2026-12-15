/* =====================================================================
   WargaHuma — LOGIKA AI: BACA BUKTI TRANSFER (murni, v1.1)
   Sumber: frontend/js/logika-ai.js → backend/Logika_AI.gs (tools/build.js)
   - Warga mengunggah bukti → AI membaca nominal, tanggal, rekening tujuan,
     no. referensi → dicocokkan dengan tagihan. Semua cocok + "Lunas otomatis"
     aktif → tagihan LUNAS, kas tercatat, kwitansi ber-QR terbit, WA terkirim.
     Ada yang tidak cocok → tetap di antrean verifikasi dengan catatan AI.
   - Bendahara bisa mengunggah bukti (mis. kiriman WA warga): AI membaca dan
     menyarankan rumah + tagihan yang cocok, bendahara cukup 1 klik.
   - Pemanggilan AI lewat CC.env.ai(prompt, {gambar, mime, json}) — di server
     AI.gs (failover antarpenyedia), di mode demo berupa simulasi.
   Hasil AI = saran: aturan pencocokan di bawah yang memutuskan, dan setiap
   pelunasan otomatis bisa dibatalkan bendahara (bayar.batalAI).
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u, db = function () { return CC.env.db; };
  var KEU = ['admin', 'bendahara'], LIHAT_KEU = ['superadmin', 'admin', 'bendahara'];
  var BATAS_YAKIN = 0.75, HARI_MUNDUR = 60;

  CC.AI_PROMPT_BUKTI = 'Anda pemeriksa bukti transfer bank / e-wallet / QRIS di Indonesia. Baca gambar/dokumen ini dengan teliti.\n' +
    'Balas HANYA JSON tanpa teks lain dengan kunci berikut:\n' +
    '{"bukti_transfer":true/false (apakah ini bukti transfer/pembayaran),"berhasil":true/false (status transaksi sukses/berhasil),' +
    '"nominal":angka rupiah tanpa titik/koma (jumlah yang dikirim, TANPA biaya admin),"tanggal":"YYYY-MM-DD","jam":"HH:mm",' +
    '"bank_pengirim":"","nama_pengirim":"","bank_tujuan":"","rekening_tujuan":"digit saja, boleh tersamar mis. ****1234","nama_penerima":"",' +
    '"no_referensi":"nomor referensi/transaksi","berita":"keterangan/berita transfer","keyakinan":0.0-1.0}\n' +
    'Bila suatu isian tidak terlihat jelas, isi "" atau 0 — jangan menebak. Bulan dalam bahasa Indonesia/Inggris ubah ke angka.';

  /* ---------------- Utilitas hasil AI ---------------- */
  function digit(s) { return String(s == null ? '' : s).replace(/[^\d]/g, ''); }
  function kata(s) { return String(s || '').toLowerCase().replace(/^(bpk|bapak|ibu|bu|pak|sdr|sdri|tn|ny)\.?\s+/, '').split(/[^a-z0-9]+/).filter(function (w) { return w.length > 2; }); }
  function miripNama(a, b) { var x = kata(a), y = kata(b); if (!x.length || !y.length) return 0; var n = x.filter(function (w) { return y.some(function (v) { return v === w || (w.length > 3 && v.indexOf(w) === 0) || (v.length > 3 && w.indexOf(v) === 0); }); }).length; return n / Math.min(x.length, y.length); }
  function angka(v) { if (typeof v === 'number') return isFinite(v) ? Math.round(v) : 0; var s = String(v == null ? '' : v).replace(/[^\d.,]/g, ''); if (/[.,]\d{2}$/.test(s)) s = s.slice(0, -3); return Number(s.replace(/[.,]/g, '')) || 0; }
  function tglValid(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : ''; }

  /** Bentuk standar hasil baca (dipakai juga untuk menyimpan saran yang dikonfirmasi bendahara). */
  CC.aiRapikanHasil = function (d) {
    d = d || {};
    return {
      bukti_transfer: d.bukti_transfer !== false && d.bukti_transfer !== 'false', berhasil: d.berhasil !== false && d.berhasil !== 'false',
      nominal: angka(d.nominal), tanggal: tglValid(d.tanggal), jam: U.str(d.jam).slice(0, 5),
      bank_pengirim: U.potong(U.str(d.bank_pengirim), 40), nama_pengirim: U.potong(U.str(d.nama_pengirim), 60),
      bank_tujuan: U.potong(U.str(d.bank_tujuan), 40), rekening_tujuan: U.potong(U.str(d.rekening_tujuan).replace(/[^\d*xX•]/g, ''), 30),
      nama_penerima: U.potong(U.str(d.nama_penerima), 60), no_referensi: U.potong(U.str(d.no_referensi).replace(/\s+/g, ''), 60),
      berita: U.potong(U.str(d.berita), 80), keyakinan: Math.max(0, Math.min(1, Number(d.keyakinan) || 0)),
      penyedia: U.potong(U.str(d.penyedia), 40), model: U.potong(U.str(d.model), 80), cek: Array.isArray(d.cek) ? d.cek.slice(0, 8) : [], waktu: U.str(d.waktu) || U.waktu()
    };
  };
  CC.aiBacaHasil = function (s) { if (!s) return null; try { return typeof s === 'string' ? JSON.parse(s) : s; } catch (e) { return null; } };

  /** Jalankan AI pada satu berkas (dataUrl). petunjuk hanya dipakai simulasi mode demo. */
  function bacaAI(berkas, petunjuk) {
    var m = String(berkas.dataUrl || '').match(/^data:([^;,]+);base64,(.+)$/);
    if (!m && !CC.env.demo) throw CC.galat('VALIDATION', 'Berkas bukti tidak dapat dibaca.');
    if (!m) m = ['', 'image/svg+xml', ''];   /* demo: bukti contoh berupa SVG teks — AI tiruan tetap membaca lewat petunjuk */
    var h = CC.env.ai(CC.AI_PROMPT_BUKTI, { gambar: m[2], mime: m[1], json: true, maxToken: 800, petunjuk: petunjuk || null });
    var o = CC.aiRapikanHasil(h.data || {}); o.penyedia = h.penyedia || ''; o.model = h.model || '';
    return o;
  }

  /** Aturan pencocokan. Semua harus lolos agar boleh dilunaskan otomatis. */
  CC.aiNilai = function (o, b, ph, hid) {
    var cek = [], tambah = function (ok, teks) { cek.push({ ok: !!ok, teks: teks }); };
    tambah(o.bukti_transfer, o.bukti_transfer ? 'Terdeteksi sebagai bukti transfer' : 'Bukan bukti transfer');
    tambah(o.berhasil, o.berhasil ? 'Status transaksi berhasil' : 'Status transaksi tidak berhasil/tertunda');
    var total = U.num(b.total);
    tambah(o.nominal === total, o.nominal ? 'Nominal terbaca ' + U.rp(o.nominal) + (o.nominal === total ? ' = tagihan' : ' ≠ tagihan ' + U.rp(total)) : 'Nominal tidak terbaca');
    var hariIni = U.tgl(), batas = U.tambahHari(hariIni, -HARI_MUNDUR);
    tambah(o.tanggal && o.tanggal <= hariIni && o.tanggal >= batas, o.tanggal ? 'Tanggal transfer ' + U.labelTgl(o.tanggal) + (o.tanggal > hariIni ? ' (di masa depan)' : o.tanggal < batas ? ' (lebih dari ' + HARI_MUNDUR + ' hari lalu)' : '') : 'Tanggal transfer tidak terbaca');
    var rekPh = digit(ph.no_rekening), rekAI = digit(o.rekening_tujuan);
    if (rekPh) {
      if (rekAI.length >= 4) tambah(rekPh.slice(-4) === rekAI.slice(-4), 'Rekening tujuan …' + rekAI.slice(-4) + (rekPh.slice(-4) === rekAI.slice(-4) ? ' = rekening kas' : ' ≠ rekening kas …' + rekPh.slice(-4)));
      else if (o.nama_penerima && ph.atas_nama) tambah(miripNama(o.nama_penerima, ph.atas_nama) >= 0.5, 'Penerima "' + o.nama_penerima + '"' + (miripNama(o.nama_penerima, ph.atas_nama) >= 0.5 ? ' = a.n. rekening kas' : ' ≠ a.n. ' + ph.atas_nama));
      else tambah(false, 'Rekening/penerima tujuan tidak terbaca');
    }
    var dup = o.no_referensi && o.no_referensi.length >= 6 && CC.semua('Pembayaran', hid).some(function (x) {
      if (x.bayar_id === b.bayar_id || x.status === 'Ditolak') return false; var a = CC.aiBacaHasil(x.ai_hasil); return a && a.no_referensi === o.no_referensi;
    });
    tambah(!dup, dup ? 'No. referensi ' + o.no_referensi + ' sudah dipakai pembayaran lain' : o.no_referensi ? 'No. referensi ' + o.no_referensi + ' belum pernah dipakai' : 'No. referensi tidak terbaca (dilewati)');
    tambah(o.keyakinan >= BATAS_YAKIN, 'Keyakinan AI ' + Math.round(o.keyakinan * 100) + '%' + (o.keyakinan >= BATAS_YAKIN ? '' : ' (< ' + Math.round(BATAS_YAKIN * 100) + '%)'));
    return { cocok: cek.every(function (c) { return c.ok; }), cek: cek };
  };
  CC.aiAutoLunas = function (hid) { var ph = db().get('Perumahan', hid); return !ph || ph.ai_auto_lunas !== 'Tidak'; };

  /** Periksa satu pembayaran berstatus Menunggu. AI dipanggil DI LUAR kunci; hasil diterapkan DI DALAM kunci
      setelah status dicek ulang (aman dari verifikasi ganda oleh bendahara / pemicu). */
  CC.aiPeriksaBayar = function (ctx, bayarId) {
    var hid = ctx.hid, b = CC.milik('Pembayaran', bayarId, hid);
    if (b.status !== 'Menunggu') return { status: b.status, ai_status: b.ai_status || '', pesan: 'Pembayaran ini sudah ' + b.status.toLowerCase() + '.' };
    if (!b.url_bukti) throw CC.galat('VALIDATION', 'Pembayaran ini tidak memiliki berkas bukti.');
    var st = CC.env.aiStatus ? CC.env.aiStatus() : { siap: false };
    if (!st.siap) return { status: 'Menunggu', ai_status: '', pesan: 'AI belum aktif. Bukti diverifikasi manual oleh bendahara.', ai_mati: true };
    var ph = CC.perumahan(hid), o, galat = '';
    try {
      var berkas = CC.env.ambilBerkas(b.url_bukti);
      o = bacaAI(berkas, { total: U.num(b.total), rekening: ph.no_rekening, atas_nama: ph.atas_nama, nama: (db().get('Warga', b.warga_id) || {}).nama });
    } catch (e) { galat = (e && e.message) || String(e); }
    return CC.env.lock(function () {
      var bb = db().get('Pembayaran', bayarId);
      if (!bb || bb.status !== 'Menunggu') return { status: bb ? bb.status : '-', ai_status: bb ? bb.ai_status : '', pesan: 'Pembayaran sudah diproses pengurus.' };
      if (galat) {
        db().update('Pembayaran', bayarId, { ai_status: 'Gagal Baca', ai_hasil: JSON.stringify({ galat: U.potong(galat, 200), waktu: U.waktu() }) });
        return { status: 'Menunggu', ai_status: 'Gagal Baca', pesan: 'AI belum bisa membaca bukti. Bendahara akan memverifikasi manual.' };
      }
      var n = CC.aiNilai(o, bb, ph, hid); o.cek = n.cek;
      var auto = n.cocok && CC.aiAutoLunas(hid);
      if (auto) {
        var rows = String(bb.daftar_tagihan_id).split(',').filter(Boolean).map(function (id) { return db().get('Tagihan', id); }).filter(function (t) { return t && t.bayar_id === bb.bayar_id && t.status === 'Menunggu'; });
        db().update('Pembayaran', bayarId, { ai_status: 'Lunas Otomatis', ai_hasil: JSON.stringify(o) });
        var no = CC.setujuiBayar({ u: { id: 'AI', nama: 'Asisten AI' }, hid: hid }, bb, rows, 'Asisten AI (' + (o.model || o.penyedia || 'AI') + ')');
        CC.audit({ u: ctx.u && ctx.u.id !== 'SISTEM' ? ctx.u : { id: 'AI', nama: 'Asisten AI' }, hid: hid }, 'SETUJUI_BAYAR_AI', 'Pembayaran', bayarId, { status: 'Menunggu' }, { status: 'Disetujui', total: bb.total, no_kwitansi: no, nominal_ai: o.nominal, no_ref: o.no_referensi, model: o.model });
        return { status: 'Disetujui', ai_status: 'Lunas Otomatis', no_kwitansi: no, bayar_id: bayarId, cek: n.cek, pesan: 'Bukti transfer cocok. Tagihan LUNAS otomatis — kwitansi ' + no + ' terbit.' };
      }
      db().update('Pembayaran', bayarId, { ai_status: n.cocok ? 'Cocok' : 'Perlu Cek', ai_hasil: JSON.stringify(o) });
      return { status: 'Menunggu', ai_status: n.cocok ? 'Cocok' : 'Perlu Cek', cek: n.cek,
        pesan: n.cocok ? 'AI: bukti cocok. Menunggu persetujuan bendahara (lunas otomatis sedang dimatikan).' : 'AI menemukan yang perlu dicek: ' + n.cek.filter(function (c) { return !c.ok; }).map(function (c) { return c.teks; }).join('; ') + '. Bendahara akan memverifikasi.' };
    });
  };

  /* Warga (pemilik pembayaran) atau bendahara memicu pembacaan AI. Bukan aksi "tulis": kunci diambil sendiri setelah AI selesai. */
  CC.aksi('bayar.aiPeriksa', LIHAT_KEU.concat(['warga']), function (ctx, p) {
    var hid = CC.perluHid(ctx), b = CC.milik('Pembayaran', p.bayar_id, hid);
    if (ctx.u.peran === 'warga' && CC.wargaSaya(ctx, true).r.rumah_id !== b.rumah_id) throw CC.galat('FORBIDDEN', 'Bukan pembayaran rumah Anda.');
    if (ctx.u.peran === 'warga' && b.ai_status) return { status: b.status, ai_status: b.ai_status, pesan: 'Bukti sudah diperiksa.' };
    return CC.aiPeriksaBayar(ctx, b.bayar_id);
  });

  /** Jaring pengaman (pemicu tiap menit): bukti yang belum sempat dibaca AI (mis. warga menutup aplikasi). */
  CC.aiProsesTertunda = function (hid, maks) {
    var st = CC.env.aiStatus ? CC.env.aiStatus() : { siap: false }; if (!st.siap) return 0;
    var batas = U.waktu(new Date(U.now().getTime() - 2 * 60000)), n = 0;
    CC.semua('Pembayaran', hid).filter(function (b) { return b.status === 'Menunggu' && b.url_bukti && !b.ai_status && String(b.tgl_bayar) <= batas; })
      .slice(0, maks || 3).forEach(function (b) { try { CC.aiPeriksaBayar({ u: { id: 'SISTEM', nama: 'Sistem (otomatis)', peran: 'admin' }, hid: hid, p: {} }, b.bayar_id); n++; } catch (e) { if (CC.env.log) CC.env.log('AI ' + b.bayar_id + ': ' + e.message); } });
    return n;
  };

  /* Bendahara mengunggah bukti (mis. kiriman WA): AI membaca, sistem menyarankan rumah + tagihan yang cocok. */
  CC.aksi('ai.bacaBukti', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx); CC.cekBerkasBukti(p.bukti, true);
    var st = CC.env.aiStatus ? CC.env.aiStatus() : { siap: false };
    if (!st.siap) throw CC.galat('VALIDATION', 'AI belum aktif. Minta Super Admin mengisi kunci API di Keuangan → Asisten AI.');
    var rumah = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), wargaR = CC.kelompok(CC.semua('Warga', hid).filter(function (w) { return U.ya(w.aktif); }), 'rumah_id');
    var belum = CC.kelompok(CC.semua('Tagihan', hid).filter(function (t) { return t.status === 'Belum'; }), 'rumah_id');
    var petunjuk = null;
    if (CC.env.demo) { var ks = Object.keys(belum).sort(); var k0 = ks[Math.floor(Math.random() * ks.length)]; if (k0) { var t0 = belum[k0].slice().sort(function (a, b) { return String(a.periode).localeCompare(String(b.periode)); })[0], kp = CC.namaKepala(rumah[k0], wargaR); petunjuk = { total: U.num(t0.nominal), nama: kp ? kp.nama : '' }; } }
    var ph = CC.perumahan(hid), o;
    try { o = bacaAI(p.bukti, Object.assign({ rekening: ph.no_rekening, atas_nama: ph.atas_nama }, petunjuk || {})); }
    catch (e) { throw CC.galat('AI_GAGAL', 'AI belum bisa membaca bukti: ' + e.message + ' Silakan catat manual.'); }
    var n = CC.aiNilai(o, { bayar_id: '', total: o.nominal }, ph, hid); o.cek = n.cek.filter(function (c) { return !/^Nominal/.test(c.teks); });
    /* kandidat: rumah yang jumlah tagihan tertua-berurutan = nominal; diberi skor kemiripan nama pengirim */
    var kandidat = [];
    Object.keys(belum).forEach(function (rid) {
      var ts = belum[rid].slice().sort(function (a, b) { return String(a.periode).localeCompare(String(b.periode)) || String(a.nama).localeCompare(String(b.nama)); }), s = 0, pilih = [];
      for (var i = 0; i < ts.length; i++) { s += U.num(ts[i].nominal); pilih.push(ts[i]); if (s >= o.nominal) break; }
      var ws = wargaR[rid] || [], skorNama = ws.reduce(function (m, w) { return Math.max(m, miripNama(o.nama_pengirim, w.nama)); }, 0);
      var pas = s === o.nominal && o.nominal > 0;
      if (pas || skorNama >= 0.5) kandidat.push({ rumah_id: rid, rumah: CC.labelRumah(rumah[rid]), nama: (CC.namaKepala(rumah[rid], wargaR) || {}).nama || '-', pas: pas, skor: (pas ? 1 : 0) + skorNama, tagihan_ids: pas ? pilih.map(function (t) { return t.tagihan_id; }) : [],
        tagihan: ts.map(function (t) { return { tagihan_id: t.tagihan_id, nama: t.nama, periode: t.periode, nominal: U.num(t.nominal) }; }) });
    });
    kandidat.sort(function (a, b) { return b.skor - a.skor || a.rumah.localeCompare(b.rumah); });
    var aman = n.cek.filter(function (c) { return !/^Nominal/.test(c.teks); }).every(function (c) { return c.ok; });
    return { hasil: o, kandidat: kandidat.slice(0, 6), aman: aman && kandidat.length > 0 && kandidat[0].pas && (kandidat.length === 1 || kandidat[1].skor < kandidat[0].skor) };
  });

  /* Koreksi: batalkan pelunasan otomatis AI yang ternyata keliru (tagihan kembali Belum, kas dihapus, kwitansi tidak valid lagi). */
  CC.aksi('bayar.batalAI', KEU, function (ctx, p) {
    var hid = CC.perluHid(ctx), b = CC.milik('Pembayaran', p.bayar_id, hid), alasan = U.str(p.alasan);
    if (b.status !== 'Disetujui' || b.ai_status !== 'Lunas Otomatis') throw CC.galat('CONFLICT', 'Hanya pelunasan otomatis oleh AI yang bisa dibatalkan di sini.');
    if (!alasan) throw CC.galat('VALIDATION', 'Alasan pembatalan wajib diisi.', { alasan: 'Wajib' });
    var rows = String(b.daftar_tagihan_id).split(',').filter(Boolean).map(function (id) { return db().get('Tagihan', id); }).filter(function (t) { return t && t.bayar_id === b.bayar_id && t.status === 'Lunas'; });
    rows.forEach(function (t) { db().update('Tagihan', t.tagihan_id, { status: 'Belum', bayar_id: '', tgl_lunas: '' }); });
    CC.semua('BukuKas', hid).filter(function (k) { return k.ref_bayar_id === b.bayar_id; }).forEach(function (k) { db().hapus('BukuKas', k.kas_id); });
    db().update('Pembayaran', b.bayar_id, { status: 'Ditolak', alasan_tolak: alasan, diverifikasi_oleh: ctx.u.nama, tgl_verifikasi: U.waktu(), ai_status: 'Dibatalkan' });
    var w = b.warga_id ? db().get('Warga', b.warga_id) : null, r = db().get('Rumah', b.rumah_id);
    if (w) CC.kirimKejadian(hid, 'Ditolak', CC.tujuanWarga(w), { nama: w.nama, blok: CC.labelRumah(r), nominal: U.rp(b.total), periode: CC.periodeLabel(rows.map(function (t) { return t.periode; })), alasan: alasan, link: CC.tautan('tagihan') });
    CC.audit(ctx, 'BATAL_LUNAS_AI', 'Pembayaran', b.bayar_id, { status: 'Disetujui', no_kwitansi: b.no_kwitansi }, { status: 'Ditolak', alasan: alasan });
    return { pesan: 'Pelunasan dibatalkan. ' + rows.length + ' tagihan kembali Belum Bayar dan kas dikoreksi.' };
  }, { tulis: true });

  /* Status AI untuk halaman Keuangan → Asisten AI (tanpa rahasia) + riwayat pembacaan */
  CC.aksi('ai.status', LIHAT_KEU, function (ctx) {
    var hid = CC.perluHid(ctx), st = CC.env.aiStatus ? CC.env.aiStatus() : { siap: false, penyedia: [] };
    return { siap: !!st.siap, penyedia: st.penyedia || [], autoLunas: CC.aiAutoLunas(hid), bolehSetup: ctx.u.peran === 'superadmin', demo: !!CC.env.demo };
  });
  CC.aksi('ai.riwayat', LIHAT_KEU, function (ctx) {
    var hid = CC.perluHid(ctx), rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), wg = CC.peta(CC.semua('Warga', hid), 'warga_id');
    var rows = CC.semua('Pembayaran', hid).filter(function (b) { return b.ai_status; }).sort(function (a, b) { return String(b.tgl_bayar).localeCompare(String(a.tgl_bayar)); });
    var hit = { 'Lunas Otomatis': 0, Cocok: 0, 'Perlu Cek': 0, 'Gagal Baca': 0, 'Dibaca AI': 0, Dibatalkan: 0 };
    rows.forEach(function (b) { hit[b.ai_status] = (hit[b.ai_status] || 0) + 1; });
    return { ringkas: hit, rows: rows.slice(0, 100).map(function (b) { var w = wg[b.warga_id]; return { bayar_id: b.bayar_id, rumah: CC.labelRumah(rm[b.rumah_id]), nama: w ? w.nama : '-', total: U.num(b.total), status: b.status, ai_status: b.ai_status, tgl_bayar: b.tgl_bayar, no_kwitansi: b.no_kwitansi, ai: CC.aiBacaHasil(b.ai_hasil) }; }) };
  });
  CC.aksi('ai.atur', ['superadmin', 'admin', 'bendahara'], function (ctx, p) {
    var hid = CC.perluHid(ctx), nilai = U.ya(p.autoLunas) ? 'Ya' : 'Tidak';
    db().update('Perumahan', hid, { ai_auto_lunas: nilai });
    CC.audit(ctx, 'ATUR_AI_LUNAS_OTOMATIS', 'Perumahan', hid, null, { ai_auto_lunas: nilai });
    return { autoLunas: nilai === 'Ya', pesan: nilai === 'Ya' ? 'Lunas otomatis AKTIF: bukti yang cocok langsung melunasi tagihan.' : 'Lunas otomatis dimatikan: AI hanya memberi catatan, bendahara yang menyetujui.' };
  }, { tulis: true });
});
