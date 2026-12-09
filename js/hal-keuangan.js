/* WargaHub — Halaman Keuangan (pengurus), Tagihan & Bayar (warga), Laporan Keuangan.
   Verifikasi 1 klik, terbit tagihan multi-bulan, buku kas, jenis iuran & potongan,
   kwitansi PDF ber-QR, ekspor Excel/PDF. */
(function (G) {
  'use strict';
  var WH = G.WH = G.WH || {};
  var keu = function () { return Sesi.boleh(['admin', 'bendahara']); };

  /* ====================================================================
     KEUANGAN (pengurus)
     ==================================================================== */
  function tabKeu() {
    var p = Sesi.peran(), b = (Sesi.boot && Sesi.boot.badge) || {};
    if (p === 'sekretaris') return [{ id: 'kas', label: 'Buku Kas', ikon: 'wallet' }];
    return [{ id: 'verifikasi', label: 'Antrean Verifikasi', ikon: 'hourglass', n: b.keuangan }, { id: 'tagihan', label: 'Semua Tagihan', ikon: 'receipt' }, { id: 'riwayat', label: 'Riwayat Bayar', ikon: 'history' }, { id: 'kas', label: 'Buku Kas', ikon: 'wallet' }, { id: 'iuran', label: 'Jenis Iuran & Potongan', ikon: 'settings' }];
  }
  function muatKeu(tab, st) {
    var per = fmt.periodeIni();
    if (tab === 'verifikasi') return [['bayar.antrean', {}], ['tagihan.list', { periode: per }]];
    if (tab === 'tagihan') return [['tagihan.list', { periode: st.periode == null ? per : st.periode }]];
    if (tab === 'riwayat') return [['bayar.riwayat', { status: st.status || '' }]];
    if (tab === 'kas') return [['kas.list', { bulan: st.bulan || '' }]];
    if (tab === 'iuran') return [['iuran.list', {}], ['potongan.list', {}]];
    return [];
  }
  Router.daftar('keuangan', {
    judul: 'Keuangan', kerangka: 'tabel',
    izin: function () { return Sesi.boleh(['superadmin', 'admin', 'bendahara', 'sekretaris']); },
    muat: function (q, st) { st = st || {}; var tabs = tabKeu(); return muatKeu(q.tab || st.tab || tabs[0].id, st); },
    fab: function () { return keu() ? { ikon: 'plus', label: 'Catat kas', aksi: function () { WH.catatKas('Keluar'); } } : null; },
    render: function (ctx) {
      var st = ctx.st, tabs = tabKeu(), tab = ctx.q.tab || st.tab || tabs[0].id;
      if (!tabs.some(function (t) { return t.id === tab; })) tab = tabs[0].id;
      if (st.tab !== tab) { st.tab = tab; st.hal = 1; }
      if (ctx.q.status !== undefined && tab === 'tagihan') st.f_status = ctx.q.status;
      if (ctx.q.q !== undefined) st.q = ctx.q.q;
      return Promise.all(muatKeu(tab, st).map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
        if (ctx.basi()) return;
        var judul = Sesi.peran() === 'sekretaris' ? 'Keuangan · Buku Kas' : 'Keuangan · ' + ({ verifikasi: 'Verifikasi', tagihan: 'Tagihan', riwayat: 'Riwayat', kas: 'Buku Kas', iuran: 'Iuran' })[tab];
        var aksi = keu() ? (tab === 'kas' ? '<button class="btn utama" data-aksi="kas-masuk">' + ikon('plus') + ' Pemasukan</button><button class="btn bahaya" data-aksi="kas-keluar">' + ikon('minus') + ' Pengeluaran</button>' : '<button class="btn" data-aksi="ke-iuran">Jenis Iuran</button><button class="btn utama" data-aksi="terbit">' + ikon('plus') + ' Terbitkan Tagihan</button>') : '';
        var html = K.kepala(judul, tab === 'kas' ? 'Catat dan pantau seluruh pemasukan serta pengeluaran kas perumahan.' : 'Verifikasi bukti transfer dan kelola tagihan iuran warga.', aksi) + K.tab(tabs, tab);
        var isi = { verifikasi: tampilVerifikasi, tagihan: tampilTagihan, riwayat: tampilRiwayat, kas: tampilKas, iuran: tampilIuran }[tab];
        ctx.el.innerHTML = html + '<div id="isi-tab"></div>';
        isi(ctx, st, h);
        ctx.aksi('tab', function (t) { st.tab = t.getAttribute('data-id'); st.hal = 1; st.q = ''; Router.ganti({ tab: st.tab }); Router.tampilkan({ tetapGulir: true }); });
        ctx.aksi('terbit', function () { WH.formTerbit(); });
        ctx.aksi('ke-iuran', function () { Router.ke('keuangan?tab=iuran'); });
        ctx.aksi('kas-masuk', function () { WH.catatKas('Masuk'); });
        ctx.aksi('kas-keluar', function () { WH.catatKas('Keluar'); });
        pasangFilter(ctx, st);
      });
    }
  });

  function kpi3(ring) {
    return '<div class="grid-3s">' + [['Total Tagihan Bulan Ini', ring.total_bulan, ''], ['Terbayar', ring.terbayar_bulan, 'hijau'], ['Sisa Tunggakan', ring.sisa_tunggakan, 'merah']].map(function (x) { return '<div class="kartu kpi-mini"><span class="redup kecil">' + x[0] + '</span><span class="nilai angka ' + x[2] + '">' + fmt.rp(x[1]) + '</span></div>'; }).join('') + '</div>';
  }

  /* ---------------- Antrean verifikasi (tata letak referensi: daftar kiri + bukti kanan) ---------------- */
  function tampilVerifikasi(ctx, st, h) {
    var antre = h[0], tg = h[1], w = $('#isi-tab', ctx.el);
    if (!antre.length) { w.innerHTML = kpi3(tg.ringkas) + '<div class="kartu">' + K.kosong('check-circle', 'Antrean kosong', 'Semua bukti transfer sudah diverifikasi.') + '</div>'; return; }
    var pilih = (ctx.q.id && antre.some(function (b) { return b.bayar_id === ctx.q.id; })) ? ctx.q.id : (st.pilih && antre.some(function (b) { return b.bayar_id === st.pilih; }) ? st.pilih : antre[0].bayar_id);
    st.pilih = pilih;
    var lebar = G.innerWidth >= 1024;
    w.innerHTML = kpi3(tg.ringkas) + '<div style="display:grid;grid-template-columns:' + (lebar ? 'minmax(0,1fr) minmax(0,1.15fr)' : '1fr') + ';gap:16px;align-items:start"><div class="tumpuk">' +
      antre.map(function (b) { return '<button class="kartu rapat baris" data-aksi="pilih-bayar" data-id="' + esc(b.bayar_id) + '" style="text-align:left;' + (b.bayar_id === pilih && lebar ? 'border:2px solid var(--primary-700)' : '') + '">' + K.avatar(b.nama) + '<span class="teks potong" style="flex:1"><b style="font-size:15px">' + esc(b.nama) + '</b><br><small class="redup">Blok ' + esc(b.rumah) + ' · ' + fmt.relatif(b.tgl_bayar) + ' · ' + b.items.length + ' tagihan</small></span><span style="text-align:right"><b class="angka">' + fmt.rp(b.total) + '</b><br>' + K.chip('Menunggu') + '</span></button>'; }).join('') +
      '</div>' + (lebar ? '<div class="kartu" id="panel-bukti" style="position:sticky;top:100px"><div class="skel" style="height:420px"></div></div>' : '') + '</div>';
    if (lebar) panelBukti($('#panel-bukti', ctx.el), antre.filter(function (b) { return b.bayar_id === pilih; })[0], ctx);
    Data.prefetch(antre.slice(0, 3).map(function (b) { return ['bayar.detail', { bayar_id: b.bayar_id }]; }), true);
    ctx.aksi('pilih-bayar', function (t) {
      var id = t.getAttribute('data-id'), b = antre.filter(function (x) { return x.bayar_id === id; })[0];
      if (!lebar) { WH.dialogBukti(b); return; }
      st.pilih = id; $$('[data-aksi=pilih-bayar]', ctx.el).forEach(function (x) { x.style.border = x === t ? '2px solid var(--primary-700)' : ''; });
      panelBukti($('#panel-bukti', ctx.el), b, ctx);
    });
  }
  function isiBukti(b, el, aksiSelesai) {
    el.innerHTML = '<div class="baris antara" style="align-items:flex-start"><div><h3 style="font-size:19px">Bukti Transfer · ' + esc(b.nama) + '</h3><p class="redup kecil">Blok ' + esc(b.rumah) + ' · Dikirim ' + fmt.relatif(b.tgl_bayar) + ' · ' + esc(b.metode) + '</p></div>' + K.chip('Menunggu') + '</div>' +
      '<div style="position:relative;margin:16px 0;border-radius:16px;background:linear-gradient(135deg,#F5F6F5,#E9EDE9);min-height:280px;display:grid;place-items:center;overflow:hidden" id="wadah-bukti"><div class="skel" style="width:100%;height:320px"></div></div>' +
      '<h4 style="font-size:15px;margin-bottom:10px">Tagihan yang dibayarkan</h4><div class="tumpuk" style="gap:8px">' + b.items.map(function (i) { return '<label class="pilihan-tagihan" style="padding:12px 14px;cursor:default"><input type="checkbox" checked disabled><span class="teks" style="flex:1">' + esc(i.nama) + '</span><b class="angka">' + fmt.rp(i.nominal) + '</b></label>'; }).join('') + '</div>' +
      (b.catatan ? '<p class="redup kecil" style="margin-top:8px">Catatan warga: ' + esc(b.catatan) + '</p>' : '') +
      '<div class="baris antara" style="border-top:1px solid var(--border);margin-top:16px;padding-top:14px"><span class="redup">Total Pembayaran</span><b class="angka" style="font-size:24px">' + fmt.rp(b.total) + '</b></div>' +
      (keu() ? '<div class="baris" style="justify-content:flex-end;margin-top:16px;gap:10px"><button class="btn bahaya" data-v="tolak">Tolak</button><button class="btn utama" data-v="setuju" style="min-height:48px">' + ikon('check') + ' Setujui Pembayaran</button></div><p class="redup kecil" style="text-align:right;margin-top:8px">Setujui = semua tagihan di atas lunas, kas tercatat, kwitansi ber-QR terbit, WA terkirim.</p>' : '');
    Q('bayar.detail', { bayar_id: b.bayar_id }).then(function (d) {
      var wd = $('#wadah-bukti', el); if (!wd) return;
      if (!d.bukti) { wd.innerHTML = K.kosong('image', 'Bukti tidak tersedia', d.bukti_galat || 'Pembayaran dicatat tanpa berkas.'); return; }
      wd.innerHTML = (/pdf/.test(d.bukti.tipe) ? '<div class="kosong">' + ikon('file', 'b') + '<b>Bukti PDF</b></div>' : '<img alt="Bukti transfer" src="' + d.bukti.dataUrl + '" style="max-height:420px;object-fit:contain">') + '<button class="btn-ikon" data-v="zoom" aria-label="Perbesar" style="position:absolute;right:14px;bottom:14px;background:#fff">' + ikon('zoom') + '</button>';
      $('[data-v=zoom]', wd).onclick = function () { UI.lihatBerkas(d.bukti); };
    }, function (er) { var wd = $('#wadah-bukti', el); if (wd) wd.innerHTML = K.kosong('alert', 'Gagal memuat bukti', er.message); });
    var verif = function (setuju, btn) {
      (setuju ? Promise.resolve(true) : UI.konfirmasi('Tolak bukti pembayaran?', 'Semua tagihan dalam bukti ini kembali menjadi Belum Bayar dan warga diberi tahu lewat WhatsApp.', { alasan: 'Alasan penolakan (dikirim ke warga)', placeholder: 'Mis. nominal transfer tidak sesuai', ya: 'Tolak', bahaya: true }))
        .then(function (alasan) {
          if (!alasan) return;
          setSibuk(btn, true);
          return T('bayar.verifikasi', { bayar_id: b.bayar_id, setuju: setuju, alasan: setuju ? '' : alasan }, { sesudah: [['bayar.antrean', {}], ['tagihan.list', { periode: fmt.periodeIni() }], ['auth.boot', {}]] }).then(function (r) {
            UI.toast(r.pesan);
            var bt = Data.c[Data.kunci('auth.boot', {})]; if (bt) { Sesi.terapkanBoot(bt.d); App.perbaruiShell(); }
            if (aksiSelesai) aksiSelesai(); Router.muatUlang();
          }, function (er) { setSibuk(btn, false); UI.galat(er); if (er.code === 'CONFLICT') Router.muatUlang(true); });
        });
    };
    $$('[data-v=setuju],[data-v=tolak]', el).forEach(function (btn) { btn.onclick = function () { verif(btn.getAttribute('data-v') === 'setuju', btn); }; });
  }
  function panelBukti(el, b, ctx) { if (!b || !el) return; isiBukti(b, el); }
  WH.dialogBukti = function (b) { var d = UI.dialog({ judul: 'Verifikasi pembayaran', isi: '<div id="dlg-bukti"></div>' }); isiBukti(b, $('#dlg-bukti', d.el), function () { d.tutup(); }); };

  /* ---------------- Semua tagihan ---------------- */
  function tampilTagihan(ctx, st, h) {
    var d = h[0], w = $('#isi-tab', ctx.el), per = st.periode == null ? fmt.periodeIni() : st.periode, hariIni = fmt.hariIni();
    var bloks = []; d.rows.forEach(function (r) { if (bloks.indexOf(r.blok) < 0) bloks.push(r.blok); }); bloks.sort();
    var q = String(st.q || '').toLowerCase(), fs = st.f_status || '';
    var rows = d.rows.filter(function (r) { return (!st.blok || r.blok === st.blok) && (!fs || (fs === 'Terlambat' ? r.tampil === 'Terlambat' : r.status === fs)) && (!q || (r.rumah + ' ' + r.nama_warga + ' ' + r.nama).toLowerCase().indexOf(q) >= 0); });
    var kol = [
      { label: 'Rumah', nilai: function (r) { return '<b>' + esc(r.rumah) + '</b>'; }, ekspor: function (r) { return r.rumah; } },
      { label: 'Warga', nilai: function (r) { return '<span class="baris">' + K.avatar(r.nama_warga) + '<span class="potong">' + esc(r.nama_warga) + '</span></span>'; }, ekspor: function (r) { return r.nama_warga; }, bobot: 1.6, hp: 'sembunyi' },
      { label: 'Tagihan', nilai: function (r) { return esc(r.nama) + (r.potongan ? '<br><small class="hijau">' + esc(r.catatan || 'Potongan') + '</small>' : ''); }, ekspor: function (r) { return r.nama; }, bobot: 1.6 },
      { label: 'Nominal', kanan: true, angka: true, nilai: function (r) { return '<b class="angka">' + fmt.rp(r.nominal) + '</b>' + (r.potongan ? '<br><small class="redup" style="text-decoration:line-through">' + fmt.rp(r.nominal_asal) + '</small>' : ''); }, ekspor: function (r) { return r.nominal; } },
      { label: 'Jatuh tempo', nilai: function (r) { return '<span class="' + (r.tampil === 'Terlambat' ? 'merah' : 'redup') + '">' + fmt.tgl(r.jatuh_tempo) + '</span>'; }, ekspor: function (r) { return r.jatuh_tempo; }, hp: 'sembunyi' },
      { label: 'Status', nilai: function (r) { return K.chip(r.tampil); }, ekspor: function (r) { return r.tampil === 'Belum' ? 'Belum Bayar' : r.tampil; } },
      { label: '', kanan: true, nilai: function (r) { return r.status === 'Belum' && keu() ? '<span class="baris" style="justify-content:flex-end;gap:4px"><button class="btn kecil hantu" title="Catat bayar tunai" data-aksi="tunai" data-id="' + esc(r.tagihan_id) + '">' + ikon('banknote', 'k') + '</button><button class="btn kecil hantu" title="Kirim pengingat WA" data-aksi="ingatkan" data-id="' + esc(r.rumah_id) + '">' + ikon('send', 'k') + '</button><button class="btn kecil hantu" title="Ubah nominal" data-aksi="ubah-tg" data-id="' + esc(r.tagihan_id) + '">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu merah" title="Batalkan" data-aksi="batal-tg" data-id="' + esc(r.tagihan_id) + '">' + ikon('x', 'k') + '</button></span>' : r.bayar_id && r.status === 'Lunas' ? '<button class="btn kecil hantu" title="Kwitansi" data-aksi="kwitansi" data-id="' + esc(r.bayar_id) + '">' + ikon('receipt', 'k') + '</button>' : ''; } }
    ];
    var tot = rows.reduce(function (s, r) { return s + r.nominal; }, 0);
    w.innerHTML = kpi3(d.ringkas) + '<div class="kartu tanpa-pad"><div class="alat-tabel">' +
      K.pilih('periode', [{ v: '', l: 'Semua periode' }].concat(d.periode.map(function (p) { return { v: p, l: fmt.periode(p) }; })), per, { attr: 'data-filter-server', label: 'Periode' }) +
      K.pilih('f_status', [{ v: '', l: 'Semua status' }, { v: 'Belum', l: 'Belum Bayar' }, { v: 'Terlambat', l: 'Terlambat' }, { v: 'Menunggu', l: 'Menunggu' }, { v: 'Lunas', l: 'Lunas' }, { v: 'Batal', l: 'Batal' }], fs, { attr: 'data-filter' }) +
      K.pilih('blok', [{ v: '', l: 'Semua blok' }].concat(bloks.map(function (b) { return { v: b, l: 'Blok ' + b }; })), st.blok || '', { attr: 'data-filter' }) +
      '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari rumah atau nama" value="' + esc(st.q || '') + '"></div><span class="dorong baris"><span class="redup kecil">' + rows.length + ' tagihan · ' + fmt.rp(tot) + '</span>' + K.tombolUnduh() + '</span></div>' +
      K.tabel({ kolom: kol, rows: rows, st: st, per: 20, kartuHp: true, kosong: 'Tidak ada tagihan', kosongSub: 'Ubah filter atau terbitkan tagihan baru.', ikonKosong: 'receipt' }) + '</div>';
    $('[data-filter-server]', w).onchange = function () { st.periode = this.value; st.hal = 1; Router.tampilkan({ diam: true }); };
    var cari = function (id) { return d.rows.filter(function (x) { return x.tagihan_id === id; })[0]; };
    ctx.aksi('tunai', function (t) { var r = cari(t.getAttribute('data-id')); WH.bayarTunai(r, d.rows.filter(function (x) { return x.rumah_id === r.rumah_id && x.status === 'Belum'; })); });
    ctx.aksi('ingatkan', function (t) { T('wa.ingatkan', { rumah_id: t.getAttribute('data-id') }).then(function (x) { UI.toast(x.pesan); }, UI.galat); });
    ctx.aksi('kwitansi', function (t) { WH.kwitansi(t.getAttribute('data-id')); });
    ctx.aksi('batal-tg', function (t) { var r = cari(t.getAttribute('data-id')); UI.konfirmasi('Batalkan tagihan?', esc(r.nama) + ' · Blok ' + esc(r.rumah) + ' · ' + fmt.rp(r.nominal) + '. Pembatalan tercatat di audit log.', { alasan: 'Alasan pembatalan', ya: 'Batalkan tagihan', bahaya: true }).then(function (a) { if (a) T('tagihan.batal', { tagihan_id: r.tagihan_id, alasan: a }).then(function (x) { UI.toast(x.pesan); Router.muatUlang(); }, UI.galat); }); });
    ctx.aksi('ubah-tg', function (t) { var r = cari(t.getAttribute('data-id')); UI.dialog({ judul: 'Ubah nominal tagihan', sub: r.nama + ' · Blok ' + r.rumah, ukuran: 'sempit', isi: '<form class="tumpuk lega">' + K.isian({ nama: 'nominal', label: 'Nominal baru (Rp)', jenis: 'number', nilai: r.nominal, wajib: true, attr: 'min="0" step="1000"' }) + K.isian({ nama: 'alasan', label: 'Alasan', wajib: true, placeholder: 'Mis. koreksi tarif blok' }) + '<div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>', kirim: function (v) { v.tagihan_id = r.tagihan_id; return T('tagihan.ubah', v).then(function (x) { UI.toast(x.pesan); Router.muatUlang(); }); } }); });
    ctx.aksi('unduh-xlsx', function () { eksporTabel('xlsx', { nama: 'tagihan-' + (per || 'semua'), judul: 'Daftar Tagihan Iuran', sub: (per ? fmt.periode(per) : 'Semua periode') + (fs ? ' · ' + fs : '') + (st.blok ? ' · Blok ' + st.blok : ''), kolom: kol, rows: rows }); });
    ctx.aksi('unduh-pdf', function () { eksporTabel('pdf', { nama: 'tagihan-' + (per || 'semua'), judul: 'Daftar Tagihan Iuran', sub: (per ? fmt.periode(per) : 'Semua periode') + (fs ? ' · ' + fs : '') + (st.blok ? ' · Blok ' + st.blok : ''), kolom: kol, rows: rows, ringkasan: [['Jumlah tagihan', String(rows.length)], ['Total nominal', fmt.rp(tot)], ['Lunas', fmt.rp(rows.filter(function (r) { return r.status === 'Lunas'; }).reduce(function (s, r) { return s + r.nominal; }, 0)), '#1B6B3F'], ['Belum dibayar', fmt.rp(rows.filter(function (r) { return r.status === 'Belum'; }).reduce(function (s, r) { return s + r.nominal; }, 0)), '#E5484D']] }); });
  }
  WH.bayarTunai = function (r, semua) {
    UI.dialog({ judul: 'Catat pembayaran tunai', sub: 'Blok ' + r.rumah + ' · ' + r.nama_warga, ukuran: 'sempit',
      isi: '<form class="tumpuk">' + semua.map(function (x) { return '<label class="pilihan-tagihan"><input type="checkbox" name="tagihan_ids" value="' + esc(x.tagihan_id) + '" data-banyak' + (x.tagihan_id === r.tagihan_id ? ' checked' : '') + '><span class="teks" style="flex:1">' + esc(x.nama) + '</span><b class="angka">' + fmt.rp(x.nominal) + '</b></label>'; }).join('') +
        K.isian({ nama: 'metode', label: 'Metode', jenis: 'select', opsi: ['Tunai', 'Transfer (dicatat manual)', 'QRIS'] }) + K.isian({ nama: 'catatan', label: 'Catatan', placeholder: 'Opsional' }) +
        '<div class="catatan">' + ikon('info') + '<span>Tagihan langsung lunas, kas bertambah, dan kwitansi ber-QR terbit.</span></div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan pembayaran</button></div></form>',
      kirim: function (v) { if (!v.tagihan_ids.length) throw new ApiError('VALIDATION', 'Pilih minimal satu tagihan.'); v.rumah_id = r.rumah_id; return T('bayar.manual', v).then(function (x) { UI.toast(x.pesan); Router.muatUlang(); WH.kwitansi(x.bayar_id); }); } });
  };

  /* ---------------- Terbit tagihan multi-bulan (F-21) ---------------- */
  WH.formTerbit = function () {
    Q('iuran.list', {}).then(function (iur) {
      var aktif = iur.filter(function (x) { return x.aktif; }), kini = fmt.periodeIni(), bulan = [];
      for (var i = -2; i <= 9; i++) bulan.push(fmt.geserPeriode(kini, i));
      var d = UI.dialog({ judul: 'Terbitkan tagihan', sub: 'Centang beberapa bulan sekaligus — tiap bulan tetap menjadi tagihan terpisah.', ukuran: 'lebar',
        isi: '<form class="tumpuk lega"><div><div class="lbl tebal" style="margin-bottom:8px">Periode</div><div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">' + bulan.map(function (p) { return '<label class="pilihan-tagihan" style="padding:10px 12px"><input type="checkbox" name="periode" data-banyak value="' + p + '"' + (p === kini ? ' checked' : '') + '><span>' + fmt.periode(p) + '</span></label>'; }).join('') + '</div></div>' +
          '<div><div class="lbl tebal" style="margin-bottom:8px">Jenis iuran</div><div class="grid-2" style="gap:8px">' + (aktif.length ? aktif.map(function (x) { return '<label class="pilihan-tagihan" style="padding:12px 14px"><input type="checkbox" name="iuran_ids" data-banyak value="' + esc(x.iuran_id) + '"' + (x.periode === 'Bulanan' ? ' checked' : '') + '><span class="teks" style="flex:1">' + esc(x.nama) + '<br><small class="redup">' + esc(x.periode + ' · ' + (x.berlaku_untuk === 'Semua' ? 'semua rumah' : x.berlaku_untuk + ' ' + x.target)) + '</small></span><b class="angka">' + fmt.rp(x.nominal) + '</b></label>'; }).join('') : '<p class="redup">Belum ada jenis iuran aktif. Tambahkan di tab Jenis Iuran.</p>') + '</div></div>' +
          K.cek('kirim_wa', 'Kirim notifikasi WhatsApp ke kepala keluarga (1 pesan per rumah)', true) + '<div id="pratinjau-terbit"></div>' +
          '<div class="dialog-kaki"><button class="btn" type="button" data-aksi="pratinjau">' + ikon('eye') + ' Pratinjau</button><button class="btn utama" type="submit">' + ikon('receipt') + ' Terbitkan</button></div></form>',
        aksi: { pratinjau: function (t, dd) { var v = ambilForm($('form', dd.el)); setSibuk(t, true); API.panggil('tagihan.terbit', { periode: v.periode, iuran_ids: v.iuran_ids, dry: true }).then(function (r) { setSibuk(t, false); $('#pratinjau-terbit', dd.el).innerHTML = '<div class="catatan ' + (r.dibuat ? '' : 'warn') + '">' + ikon(r.dibuat ? 'info' : 'alert') + '<span>Akan dibuat <b>' + r.dibuat + ' tagihan</b> untuk ' + r.rumah + ' rumah, total <b>' + fmt.rp(r.total) + '</b>. ' + (r.dilewati ? r.dilewati + ' sudah ada dan dilewati (anti-ganda).' : '') + '</span></div>'; }, function (er) { setSibuk(t, false); UI.galat(er); }); } },
        kirim: function (v) { return T('tagihan.terbit', { periode: v.periode, iuran_ids: v.iuran_ids, kirim_wa: v.kirim_wa }).then(function (r) { UI.toast(r.dibuat ? r.dibuat + ' tagihan terbit (' + fmt.rp(r.total) + ')' + (r.wa ? ', ' + r.wa + ' WA masuk antrean.' : '.') : 'Tidak ada tagihan baru — semua sudah pernah diterbitkan.', r.dibuat ? 'ok' : 'info'); Router.muatUlang(); }); } });
    }, UI.galat);
  };

  /* ---------------- Riwayat pembayaran ---------------- */
  function tampilRiwayat(ctx, st, h) {
    var rows = h[0], w = $('#isi-tab', ctx.el), q = String(st.q || '').toLowerCase();
    rows = rows.filter(function (b) { return !q || (b.nama + ' ' + b.rumah + ' ' + b.no_kwitansi).toLowerCase().indexOf(q) >= 0; });
    var kol = [
      { label: 'Tanggal', nilai: function (b) { return fmt.tglJam(b.tgl_bayar); }, ekspor: function (b) { return b.tgl_bayar; } },
      { label: 'Warga', nilai: function (b) { return '<span class="baris">' + K.avatar(b.nama) + '<span><b>' + esc(b.nama) + '</b><br><small class="redup">Blok ' + esc(b.rumah) + '</small></span></span>'; }, ekspor: function (b) { return b.nama + ' (' + b.rumah + ')'; }, bobot: 1.8 },
      { label: 'Periode', nilai: function (b) { return esc(b.periode) + '<br><small class="redup">' + b.items.length + ' tagihan · ' + esc(b.metode) + '</small>'; }, ekspor: function (b) { return b.periode; }, hp: 'sembunyi', bobot: 1.4 },
      { label: 'Total', kanan: true, angka: true, nilai: function (b) { return '<b class="angka">' + fmt.rp(b.total) + '</b>'; }, ekspor: function (b) { return b.total; } },
      { label: 'Status', nilai: function (b) { return K.chip(b.status === 'Disetujui' ? 'Lunas' : b.status) + (b.alasan_tolak ? '<br><small class="merah">' + esc(b.alasan_tolak) + '</small>' : ''); }, ekspor: function (b) { return b.status; } },
      { label: 'Kwitansi', nilai: function (b) { return b.no_kwitansi ? '<button class="btn kecil" data-aksi="kwitansi" data-id="' + esc(b.bayar_id) + '">' + ikon('receipt', 'k') + ' ' + esc(b.no_kwitansi.split('-').slice(-1)[0]) + '</button>' : b.status === 'Menunggu' ? '<a class="btn kecil" href="#/keuangan?tab=verifikasi&id=' + esc(b.bayar_id) + '">Periksa</a>' : ''; }, ekspor: function (b) { return b.no_kwitansi; } },
      { label: 'Verifikator', ekspor: function (b) { return b.diverifikasi_oleh; } }
    ];
    w.innerHTML = '<div class="kartu tanpa-pad"><div class="alat-tabel">' + K.pilih('status', [{ v: '', l: 'Semua status' }, 'Menunggu', 'Disetujui', 'Ditolak'], st.status || '', { attr: 'data-filter-server' }) + '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari nama, rumah, no. kwitansi" value="' + esc(st.q || '') + '"></div><span class="dorong baris">' + K.tombolUnduh() + '</span></div>' +
      K.tabel({ kolom: kol.filter(function (k) { return k.nilai; }), rows: rows, st: st, per: 20, kartuHp: true, kosong: 'Belum ada pembayaran', ikonKosong: 'wallet' }) + '</div>';
    $('[data-filter-server]', w).onchange = function () { st.status = this.value; st.hal = 1; Router.tampilkan({ diam: true }); };
    ctx.aksi('kwitansi', function (t) { WH.kwitansi(t.getAttribute('data-id')); });
    ctx.aksi('unduh-xlsx', function () { eksporTabel('xlsx', { nama: 'riwayat-pembayaran', judul: 'Riwayat Pembayaran Iuran', sub: st.status || 'Semua status', kolom: kol, rows: rows }); });
    ctx.aksi('unduh-pdf', function () { eksporTabel('pdf', { nama: 'riwayat-pembayaran', judul: 'Riwayat Pembayaran Iuran', sub: st.status || 'Semua status', kolom: kol, rows: rows, ringkasan: [['Transaksi', String(rows.length)], ['Total disetujui', fmt.rp(rows.filter(function (b) { return b.status === 'Disetujui'; }).reduce(function (s, b) { return s + b.total; }, 0)), '#1B6B3F']] }); });
  }

  /* ---------------- Buku kas (F-24) ---------------- */
  function kolomKas() {
    return [
      { label: 'Tanggal', nilai: function (r) { return '<span class="redup">' + fmt.tgl(r.tanggal) + '</span>'; }, ekspor: function (r) { return r.tanggal; } },
      { label: 'Keterangan', nilai: function (r) { return '<b style="font-weight:500">' + esc(r.keterangan) + '</b>' + (r.otomatis ? ' <span class="chip garis" title="Tercatat otomatis dari verifikasi iuran">otomatis</span>' : ''); }, ekspor: function (r) { return r.keterangan; }, bobot: 2.6 },
      { label: 'Kategori', nilai: function (r) { return '<span class="chip ' + (r.jenis === 'Masuk' ? 'lunas' : r.kategori === 'Pemeliharaan' ? 'menunggu' : 'tolak') + '">' + esc(r.kategori) + '</span>'; }, ekspor: function (r) { return r.kategori; }, hp: 'sembunyi' },
      { label: 'Masuk', kanan: true, angka: true, nilai: function (r) { return r.jenis === 'Masuk' ? '<b class="angka hijau">+' + fmt.rp(r.nominal) + '</b>' : '<span class="redup">-</span>'; }, ekspor: function (r) { return r.jenis === 'Masuk' ? r.nominal : 0; } },
      { label: 'Keluar', kanan: true, angka: true, nilai: function (r) { return r.jenis === 'Keluar' ? '<b class="angka merah">-' + fmt.rp(r.nominal) + '</b>' : '<span class="redup">-</span>'; }, ekspor: function (r) { return r.jenis === 'Keluar' ? r.nominal : 0; } },
      { label: 'Nota', nilai: function (r) { return r.ada_nota ? '<button class="btn-ikon" style="width:36px;height:36px" data-aksi="nota" data-id="' + esc(r.kas_id) + '" aria-label="Lihat nota">' + ikon('receipt', 'k') + '</button>' : ''; }, hp: 'sembunyi' },
      { label: 'Dicatat oleh', nilai: function (r) { return '<span class="baris">' + K.avatar(r.dicatat_oleh) + '<span class="kecil">' + esc(r.dicatat_oleh) + '</span></span>'; }, ekspor: function (r) { return r.dicatat_oleh; }, hp: 'sembunyi', bobot: 1.3 },
      { label: '', kanan: true, nilai: function (r) { return keu() && !r.otomatis ? '<span class="baris" style="gap:2px;justify-content:flex-end"><button class="btn kecil hantu" data-aksi="ubah-kas" data-id="' + esc(r.kas_id) + '" aria-label="Ubah">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu merah" data-aksi="hapus-kas" data-id="' + esc(r.kas_id) + '" aria-label="Hapus">' + ikon('trash', 'k') + '</button></span>' : ''; } }
    ];
  }
  function tampilKas(ctx, st, h) {
    var d = h[0], w = $('#isi-tab', ctx.el), q = String(st.q || '').toLowerCase(), r0 = d.ringkas;
    var rows = d.rows.filter(function (r) { return (!st.jenis || r.jenis === st.jenis) && (!st.kategori || r.kategori === st.kategori) && (!q || (r.keterangan + ' ' + r.kategori + ' ' + r.dicatat_oleh).toLowerCase().indexOf(q) >= 0); });
    var bulan = []; for (var i = 0; i < 12; i++) bulan.push(fmt.geserPeriode(fmt.periodeIni(), -i));
    var kat = (st.jenis ? d.kategori[st.jenis] : d.kategori.Masuk.concat(d.kategori.Keluar)).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var tm = rows.filter(function (r) { return r.jenis === 'Masuk'; }).reduce(function (s, r) { return s + r.nominal; }, 0), tk = rows.filter(function (r) { return r.jenis === 'Keluar'; }).reduce(function (s, r) { return s + r.nominal; }, 0);
    w.innerHTML = '<div class="grid-3s">' +
      '<div class="kartu kpi utama" style="min-height:170px"><span class="judul">Saldo Kas Saat Ini</span><span class="panah" style="background:rgba(255,255,255,.14);color:#fff">' + ikon('wallet') + '</span><span class="nilai angka" style="font-size:34px">' + fmt.rp(r0.saldo) + '</span><span class="ket">Per ' + fmt.tgl(fmt.hariIni()) + '</span></div>' +
      '<div class="kartu kpi" style="min-height:170px"><span class="judul">Pemasukan ' + fmt.periodePendek(r0.bulan) + '</span><span class="panah hijau">' + ikon('arrow-down-left') + '</span><span class="nilai angka hijau" style="font-size:34px">' + fmt.rp(r0.masuk) + '</span><span class="ket redup">' + (r0.perubahan_masuk != null ? '<span class="chip ' + (r0.perubahan_masuk >= 0 ? 'ok' : 'tolak') + '">' + (r0.perubahan_masuk >= 0 ? '+' : '') + r0.perubahan_masuk + '%</span> dari bulan lalu · ' : '') + r0.n_masuk + ' transaksi</span></div>' +
      '<div class="kartu kpi" style="min-height:170px"><span class="judul">Pengeluaran ' + fmt.periodePendek(r0.bulan) + '</span><span class="panah merah">' + ikon('arrow-up-right') + '</span><span class="nilai angka merah" style="font-size:34px">' + fmt.rp(r0.keluar) + '</span><span class="ket redup">' + r0.n_keluar + ' transaksi</span></div></div>' +
      '<div class="kartu tanpa-pad"><div class="alat-tabel">' + K.pilih('bulan', [{ v: '', l: 'Semua periode' }].concat(bulan.map(function (p) { return { v: p, l: fmt.periode(p) }; })), st.bulan || '', { attr: 'data-filter-server' }) + K.pilih('jenis', [{ v: '', l: 'Semua jenis' }, { v: 'Masuk', l: 'Pemasukan' }, { v: 'Keluar', l: 'Pengeluaran' }], st.jenis || '', { attr: 'data-filter' }) + K.pilih('kategori', [{ v: '', l: 'Semua kategori' }].concat(kat), st.kategori || '', { attr: 'data-filter' }) +
      '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari keterangan transaksi" value="' + esc(st.q || '') + '"></div><span class="dorong baris">' + K.tombolUnduh() + '</span></div>' +
      '<div class="baris antara" style="padding:14px 18px 4px"><b>Riwayat Transaksi Kas</b><span class="redup kecil">Masuk ' + fmt.rp(tm) + ' · Keluar ' + fmt.rp(tk) + ' · ' + rows.length + ' transaksi</span></div>' +
      K.tabel({ kolom: kolomKas(), rows: rows, st: st, per: 20, kartuHp: true, kosong: 'Belum ada transaksi', ikonKosong: 'wallet' }) + '</div>';
    $('[data-filter-server]', w).onchange = function () { st.bulan = this.value; st.hal = 1; Router.tampilkan({ diam: true }); };
    var cari = function (id) { return d.rows.filter(function (x) { return x.kas_id === id; })[0]; };
    ctx.aksi('nota', function (t) { T('berkas.ambil', { ref: 'kas', id: t.getAttribute('data-id') }).then(UI.lihatBerkas, UI.galat); });
    ctx.aksi('ubah-kas', function (t) { WH.catatKas(null, cari(t.getAttribute('data-id'))); });
    ctx.aksi('hapus-kas', function (t) { var r = cari(t.getAttribute('data-id')); UI.konfirmasi('Hapus transaksi kas?', esc(r.keterangan) + ' · ' + fmt.rp(r.nominal) + '. Penghapusan tercatat di audit log.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('kas.hapus', { kas_id: r.kas_id }).then(function () { UI.toast('Transaksi dihapus.'); Router.muatUlang(); }, UI.galat); }); });
    var opsiEkspor = function () { return { nama: 'buku-kas-' + (st.bulan || 'semua'), judul: 'Laporan Kas ' + (st.bulan ? fmt.periode(st.bulan) : 'Semua Periode'), sub: rows.length + ' transaksi', kolom: kolomKas(), rows: rows, ringkasan: [['Saldo kas saat ini', fmt.rp(r0.saldo)], ['Total pemasukan', fmt.rp(tm), '#1B6B3F'], ['Total pengeluaran', fmt.rp(tk), '#E5484D'], ['Selisih', fmt.rp(tm - tk)]], total: ['', 'TOTAL', '', tm, tk, ''] }; };
    ctx.aksi('unduh-xlsx', function () { eksporTabel('xlsx', opsiEkspor()); });
    ctx.aksi('unduh-pdf', function () { eksporTabel('pdf', opsiEkspor()); });
  }
  WH.catatKas = function (jenis, r) {
    r = r || {}; jenis = r.jenis || jenis || 'Keluar';
    var kat = { Masuk: ['Iuran', 'Donasi', 'Sewa Fasilitas', 'Lainnya'], Keluar: ['Keamanan', 'Kebersihan', 'Pemeliharaan', 'Listrik & Air', 'Sosial', 'Kegiatan', 'Operasional', 'Lainnya'] };
    var d = UI.dialog({ judul: r.kas_id ? 'Ubah transaksi kas' : 'Catat ' + (jenis === 'Masuk' ? 'pemasukan' : 'pengeluaran'),
      isi: '<form><div class="form-grid"><div class="isian penuh"><span class="lbl">Jenis</span><div class="segmen" style="display:grid;grid-template-columns:1fr 1fr"><button type="button" data-j="Masuk" class="' + (jenis === 'Masuk' ? 'aktif' : '') + '">Pemasukan</button><button type="button" data-j="Keluar" class="' + (jenis === 'Keluar' ? 'aktif' : '') + '">Pengeluaran</button></div><input type="hidden" name="jenis" value="' + jenis + '"></div>' +
        K.isian({ nama: 'tanggal', label: 'Tanggal', jenis: 'date', nilai: r.tanggal || fmt.hariIni(), wajib: true }) +
        K.isian({ nama: 'nominal', label: 'Nominal (Rp)', jenis: 'number', nilai: r.nominal || '', wajib: true, attr: 'min="1" step="500" inputmode="numeric"' }) +
        '<div class="isian penuh"><label for="kat-kas">Kategori <span class="merah">*</span></label><select id="kat-kas" name="kategori"></select><span class="galat"></span></div>' +
        K.isian({ nama: 'keterangan', label: 'Keterangan', nilai: r.keterangan, wajib: true, penuh: true, placeholder: 'Mis. Perbaikan lampu jalan gang Mawar' }) +
        '<div class="penuh">' + zonaUnggah('nota', r.ada_nota ? 'Ganti foto nota (opsional)' : 'Foto nota / kuitansi (opsional)', 'JPG/PNG/PDF maks 5 MB, dikompres otomatis') + '</div></div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
      kirim: function (v) { v.kas_id = r.kas_id || ''; return T('kas.simpan', v).then(function () { UI.toast('Transaksi kas disimpan.'); Router.muatUlang(); }); } });
    var isiKat = function (j) { $('#kat-kas', d.el).innerHTML = kat[j].map(function (k) { return '<option' + (k === r.kategori ? ' selected' : '') + '>' + k + '</option>'; }).join(''); };
    isiKat(jenis);
    $$('[data-j]', d.el).forEach(function (b) { b.onclick = function () { $$('[data-j]', d.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('[name=jenis]', d.el).value = b.getAttribute('data-j'); isiKat(b.getAttribute('data-j')); }; });
    pasangUnggah(d.el);
  };

  /* ---------------- Jenis iuran & potongan ---------------- */
  function tampilIuran(ctx, st, h) {
    var iur = h[0], pot = h[1], w = $('#isi-tab', ctx.el), admin = Sesi.boleh(['admin']);
    w.innerHTML = '<div class="kartu-judul"><h3>Jenis Iuran</h3>' + (keu() ? '<button class="btn kecil utama" data-aksi="iuran-baru">' + ikon('plus', 'k') + ' Jenis iuran</button>' : '') + '</div>' +
      '<div class="grid-auto" style="margin-bottom:28px">' + (iur.length ? iur.map(function (x) { return '<button class="kartu tumpuk" style="text-align:left;' + (x.aktif ? '' : 'opacity:.6') + '" data-aksi="iuran" data-id="' + esc(x.iuran_id) + '"><span class="baris antara"><span class="ikon-kotak">' + ikon('receipt') + '</span>' + K.chip(x.aktif ? 'Aktif' : 'Nonaktif') + '</span><b style="font-size:17px">' + esc(x.nama) + '</b><span class="angka" style="font-size:24px;font-weight:600">' + fmt.rp(x.nominal) + '<small class="redup" style="font-size:13px;font-weight:400"> / ' + (x.periode === 'Bulanan' ? 'bulan' : 'sekali') + '</small></span><span class="redup kecil">Berlaku: ' + esc(x.berlaku_untuk === 'Semua' ? 'semua rumah' : x.berlaku_untuk + ' ' + x.target) + '</span></button>'; }).join('') : K.kosong('receipt', 'Belum ada jenis iuran', 'Contoh: IPL, Keamanan, Sampah, Kas Sosial.')) + '</div>' +
      '<div class="kartu tanpa-pad"><div class="alat-tabel"><div><b>Potongan & pembebasan iuran</b><div class="redup kecil">Diterapkan otomatis saat tagihan terbit (mis. rumah kosong, lansia).</div></div>' + (admin ? '<button class="btn kecil dorong" data-aksi="pot-baru">' + ikon('plus', 'k') + ' Potongan</button>' : '') + '</div>' +
      K.tabel({ kolom: [
        { label: 'Rumah', nilai: function (x) { return '<b>' + esc(x.rumah) + '</b>'; } },
        { label: 'Iuran', nilai: function (x) { return esc(x.iuran); } },
        { label: 'Potongan', nilai: function (x) { return x.tipe === 'Gratis' ? '<span class="chip ok">Gratis 100%</span>' : x.tipe === 'Persen' ? x.nilai + '%' : fmt.rp(x.nilai); } },
        { label: 'Periode', nilai: function (x) { return esc((x.mulai ? fmt.periodePendek(x.mulai) : 'awal') + ' – ' + (x.sampai ? fmt.periodePendek(x.sampai) : 'seterusnya')); }, hp: 'sembunyi' },
        { label: 'Alasan', nilai: function (x) { return '<span class="redup">' + esc(x.alasan) + '</span>'; }, hp: 'sembunyi' },
        { label: 'Status', nilai: function (x) { return K.chip(x.aktif ? 'Aktif' : 'Nonaktif'); } },
        { label: '', kanan: true, nilai: function (x) { return admin ? '<button class="btn kecil hantu" data-aksi="pot" data-id="' + esc(x.potongan_id) + '">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu merah" data-aksi="pot-hapus" data-id="' + esc(x.potongan_id) + '">' + ikon('trash', 'k') + '</button>' : ''; } }
      ], rows: pot, st: st, per: 20, kartuHp: true, kosong: 'Belum ada potongan', ikonKosong: 'banknote' }) + '</div>';
    var formIuran = function (x) {
      x = x || { aktif: true, periode: 'Bulanan', berlaku_untuk: 'Semua' };
      UI.dialog({ judul: x.iuran_id ? 'Ubah jenis iuran' : 'Jenis iuran baru', ukuran: 'sempit', isi: '<form><div class="form-grid">' + K.isian({ nama: 'nama', label: 'Nama iuran', nilai: x.nama, wajib: true, penuh: true, placeholder: 'IPL / Keamanan / Sampah' }) + K.isian({ nama: 'nominal', label: 'Nominal (Rp)', jenis: 'number', nilai: x.nominal, wajib: true, attr: 'min="1000" step="500"' }) + K.isian({ nama: 'periode', label: 'Periode', jenis: 'select', opsi: ['Bulanan', 'Sekali'], nilai: x.periode }) + K.isian({ nama: 'berlaku_untuk', label: 'Berlaku untuk', jenis: 'select', opsi: [{ v: 'Semua', l: 'Semua rumah' }, { v: 'Blok', l: 'Blok tertentu' }, { v: 'Rumah', l: 'Rumah tertentu' }], nilai: x.berlaku_untuk }) + K.isian({ nama: 'target', label: 'Daftar blok/rumah', nilai: x.target, placeholder: 'A,B atau A-01,B-07', bantu: 'Pisahkan dengan koma. Kosongkan bila semua rumah.' }) + '<div class="penuh">' + K.cek('aktif', 'Aktif (ikut terbit otomatis tiap tanggal 1)', x.aktif) + '</div></div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
        kirim: function (v) { v.iuran_id = x.iuran_id || ''; return T('iuran.simpan', v).then(function () { UI.toast('Jenis iuran disimpan.'); Router.muatUlang(); }); } });
    };
    var formPot = function (x) {
      x = x || { aktif: true, tipe: 'Gratis', iuran_id: 'Semua' };
      Q('rumah.list', {}).then(function (rl) {
        UI.dialog({ judul: x.potongan_id ? 'Ubah potongan' : 'Potongan / pembebasan baru', isi: '<form><div class="form-grid">' + K.isian({ nama: 'rumah_id', label: 'Rumah', jenis: 'select', opsi: rl.rumah.map(function (r) { return { v: r.rumah_id, l: 'Blok ' + r.label + (r.penghuni ? ' · ' + r.penghuni : ' · kosong') }; }), nilai: x.rumah_id, wajib: true }) + K.isian({ nama: 'iuran_id', label: 'Iuran', jenis: 'select', opsi: [{ v: 'Semua', l: 'Semua iuran' }].concat(iur.map(function (i) { return { v: i.iuran_id, l: i.nama }; })), nilai: x.iuran_id }) +
          K.isian({ nama: 'tipe', label: 'Tipe', jenis: 'select', opsi: [{ v: 'Gratis', l: 'Gratis (100%)' }, { v: 'Persen', l: 'Persen (%)' }, { v: 'Nominal', l: 'Nominal (Rp)' }], nilai: x.tipe }) + K.isian({ nama: 'nilai', label: 'Nilai', jenis: 'number', nilai: x.nilai, bantu: 'Abaikan untuk tipe Gratis' }) +
          K.isian({ nama: 'mulai', label: 'Mulai periode', jenis: 'month', nilai: x.mulai }) + K.isian({ nama: 'sampai', label: 'Sampai periode', jenis: 'month', nilai: x.sampai, bantu: 'Kosongkan = seterusnya' }) + K.isian({ nama: 'alasan', label: 'Alasan', nilai: x.alasan, wajib: true, penuh: true, placeholder: 'Mis. rumah kosong / warga lansia' }) + '<div class="penuh">' + K.cek('aktif', 'Aktif', x.aktif) + '</div></div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
          kirim: function (v) { v.potongan_id = x.potongan_id || ''; return T('potongan.simpan', v).then(function () { UI.toast('Potongan disimpan. Berlaku untuk tagihan yang terbit berikutnya.'); Router.muatUlang(); }); } });
      }, UI.galat);
    };
    ctx.aksi('iuran-baru', function () { formIuran(); });
    ctx.aksi('iuran', function (t) { if (keu()) formIuran(iur.filter(function (x) { return x.iuran_id === t.getAttribute('data-id'); })[0]); });
    ctx.aksi('pot-baru', function () { formPot(); });
    ctx.aksi('pot', function (t) { formPot(pot.filter(function (x) { return x.potongan_id === t.getAttribute('data-id'); })[0]); });
    ctx.aksi('pot-hapus', function (t) { UI.konfirmasi('Hapus potongan?', 'Tagihan yang sudah terbit tidak berubah.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('potongan.hapus', { potongan_id: t.getAttribute('data-id') }).then(function () { UI.toast('Potongan dihapus.'); Router.muatUlang(); }, UI.galat); }); });
  }

  /* ---------------- Kwitansi (pratinjau + PDF ber-QR) ---------------- */
  WH.kwitansi = function (id) {
    var d = UI.dialog({ judul: 'Kwitansi pembayaran', isi: '<div class="skel" style="height:300px"></div>' });
    Q('bayar.kwitansi', { bayar_id: id }).then(function (k) {
      var url = k.url_cek || (location.href.split('#')[0] + '#/cek?k=' + encodeURIComponent(k.kode));
      k.url_cek = url;
      $('.dialog-isi', d.el).innerHTML = '<div class="kartu tanpa-pad" style="overflow:hidden"><div style="background:var(--primary-900);color:#fff;padding:18px 20px" class="baris antara wrap"><div><b style="font-size:16px">KWITANSI PEMBAYARAN IURAN</b><div style="opacity:.75;font-size:12.5px">' + esc(k.perumahan.nama + (k.perumahan.rt_rw ? ' · ' + k.perumahan.rt_rw : '')) + '</div></div><div style="text-align:right"><b class="angka">' + esc(k.no_kwitansi) + '</b><div style="opacity:.75;font-size:12.5px">' + fmt.tgl(k.tgl_verifikasi) + '</div></div></div>' +
        '<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;padding:18px 20px;align-items:start"><div class="daftar">' + [['Diterima dari', k.nama], ['Rumah', 'Blok ' + k.rumah], ['Metode', k.metode]].map(function (x) { return '<div class="item" style="padding:8px 0"><span class="redup" style="width:110px">' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + k.items.map(function (i) { return '<div class="item" style="padding:8px 0"><span class="teks">' + esc(i.nama) + '</span><span class="angka">' + fmt.rp(i.nominal) + '</span></div>'; }).join('') + '<div class="item"><b class="teks">TOTAL</b><b class="angka hijau" style="font-size:20px">' + fmt.rp(k.total) + '</b></div></div>' +
        '<div class="kwitansi-qr" style="text-align:center">' + Ekspor.qrSvg(url, 148) + '<div class="redup kecil">Pindai untuk cek keaslian</div></div></div></div>' +
        '<div class="dialog-kaki"><button class="btn" data-k="salin">' + ikon('copy') + ' Salin tautan cek</button><button class="btn utama" data-k="pdf">' + ikon('download') + ' Unduh PDF</button></div>';
      $('[data-k=salin]', d.el).onclick = function () { salin(url); };
      $('[data-k=pdf]', d.el).onclick = function () { var b = this; setSibuk(b, true); Ekspor.pdfKwitansi(k).then(function (blob) { setSibuk(b, false); Ekspor.unduh(blob, k.no_kwitansi + '.pdf'); UI.toast('Kwitansi PDF diunduh.'); }, function (er) { setSibuk(b, false); UI.galat(er); }); };
    }, function (er) { d.tutup(); UI.galat(er); });
  };

  /* ====================================================================
     TAGIHAN & BAYAR (warga)
     ==================================================================== */
  Router.daftar('tagihan', {
    judul: 'Tagihan & Bayar', kerangka: 'kartu',
    izin: function () { return Sesi.peran() === 'warga'; },
    muat: function () { return [['tagihan.mine', {}]]; },
    fab: function () { return null; },
    render: function (ctx) {
      var st = ctx.st, tab = st.tab = ctx.q.tab || 'tagihan';
      return Q('tagihan.mine', {}).then(function (d) {
        if (ctx.basi()) return;
        var html = (tab === 'bayar' ? '<div class="kepala-hal"><div class="baris"><a class="btn-ikon" href="#/tagihan" aria-label="Kembali">' + ikon('arrow-left') + '</a><h1>Bayar Iuran</h1></div></div>' : K.kepala('Tagihan & Bayar', 'Blok ' + d.rumah + ' · ' + d.nama, d.belum.length ? '<a class="btn utama" href="#/tagihan?tab=bayar">' + ikon('scan') + ' Bayar Sekarang</a>' : '')) +
          (tab !== 'bayar' ? K.tab([{ id: 'tagihan', label: 'Tagihan', ikon: 'receipt', n: d.belum.length }, { id: 'riwayat', label: 'Riwayat & Kwitansi', ikon: 'history' }], tab) : '');
        ctx.el.innerHTML = html + '<div id="isi-tab"></div>';
        if (tab === 'bayar') formBayar(ctx, d); else if (tab === 'riwayat') riwayatWarga(ctx, d); else daftarTagihanWarga(ctx, d);
        ctx.aksi('tab', function (t) { Router.ke('tagihan?tab=' + t.getAttribute('data-id')); });
        ctx.aksi('kwitansi', function (t) { WH.kwitansi(t.getAttribute('data-id')); });
      });
    }
  });
  function daftarTagihanWarga(ctx, d) {
    var w = $('#isi-tab', ctx.el), baris = function (t) { return '<div class="item"><span class="ikon-kotak ' + (t.tampil === 'Terlambat' ? 'bahaya' : t.status === 'Menunggu' ? 'warn' : t.status === 'Lunas' ? '' : 'netral') + '">' + ikon(t.status === 'Lunas' ? 'check' : t.status === 'Menunggu' ? 'hourglass' : 'receipt') + '</span><span class="teks"><b>' + esc(t.nama) + '</b><small>' + (t.status === 'Lunas' ? 'Lunas ' + fmt.tgl(t.tgl_lunas) : 'Jatuh tempo ' + fmt.tgl(t.jatuh_tempo)) + (t.potongan ? ' · potongan ' + fmt.rp(t.potongan) : '') + '</small></span><span style="text-align:right"><b class="angka">' + fmt.rp(t.nominal) + '</b><br>' + K.chip(t.tampil) + '</span></div>'; };
    w.innerHTML = '<div class="grid-2"><div class="tumpuk lega">' +
      '<div class="kartu saldo" style="background:var(--grad-kpi);min-height:190px"><span style="opacity:.85">Total belum dibayar</span><span class="nilai angka" style="font-size:36px">' + fmt.rp(d.total_belum) + '</span><span style="color:#CFEFD9;font-size:13px">' + d.belum.length + ' tagihan' + (d.menunggu.length ? ' · ' + d.menunggu.length + ' menunggu verifikasi' : '') + '</span>' + (d.belum.length ? '<a class="btn blok" style="margin-top:auto;background:#fff;color:var(--primary-900);border:0;min-height:50px;font-weight:600" href="#/tagihan?tab=bayar">' + ikon('scan') + ' Bayar Sekarang</a>' : '<span class="chip" style="background:#fff;color:var(--primary-700);margin-top:auto;align-self:flex-start">' + ikon('check', 'k') + ' Semua lunas</span>') + '</div>' +
      (d.menunggu.length ? '<div class="kartu"><div class="kartu-judul"><h3>Menunggu verifikasi</h3></div><div class="daftar">' + d.menunggu.map(baris).join('') + '</div></div>' : '') + '</div>' +
      '<div class="kartu"><div class="kartu-judul"><h3>Belum dibayar</h3><span class="redup kecil">' + d.belum.length + ' tagihan</span></div><div class="daftar">' + (d.belum.length ? d.belum.map(baris).join('') : K.kosong('check-circle', 'Tidak ada tagihan', 'Terima kasih telah membayar tepat waktu.')) + '</div>' +
      (d.lunas.length ? '<div class="kartu-judul" style="margin-top:20px"><h3>Lunas terakhir</h3><a class="kecil" href="#/tagihan?tab=riwayat">Riwayat</a></div><div class="daftar">' + d.lunas.slice(0, 4).map(baris).join('') + '</div>' : '') + '</div></div>';
  }
  function formBayar(ctx, d) {
    var w = $('#isi-tab', ctx.el);
    if (!d.belum.length) { w.innerHTML = '<div class="kartu">' + K.kosong('check-circle', 'Tidak ada tagihan untuk dibayar', d.menunggu.length ? 'Pembayaran Anda sedang diverifikasi bendahara.' : 'Semua tagihan sudah lunas.', '<a class="btn" href="#/tagihan">Kembali</a>') + '</div>'; return; }
    var rek = d.rekening || {};
    w.innerHTML = '<form id="f-bayar" class="tumpuk lega" style="max-width:760px">' +
      '<div class="langkah" id="langkah"><span class="aktif"><i></i>1. Pilih Tagihan</span>' + ikon('arrow-right', 'k') + '<span><i></i>2. Transfer</span>' + ikon('arrow-right', 'k') + '<span><i></i>3. Unggah Bukti</span></div>' +
      '<div><div class="baris antara" style="margin-bottom:10px"><h3 style="font-size:16px">1. Pilih tagihan belum dibayar</h3><button class="btn kecil hantu" type="button" data-pilih-semua>Pilih semua</button></div><div class="tumpuk" style="gap:10px">' +
      d.belum.map(function (t, i) { return '<label class="pilihan-tagihan"><input type="checkbox" name="tagihan_ids" data-banyak value="' + esc(t.tagihan_id) + '" data-nominal="' + t.nominal + '"' + (i === 0 || t.periode === d.belum[0].periode || t.tampil === 'Terlambat' ? ' checked' : '') + '><span class="teks" style="flex:1"><b style="font-size:15px">' + esc(t.nama) + '</b><br><small class="' + (t.tampil === 'Terlambat' ? 'merah' : 'redup') + '">Jatuh tempo ' + fmt.tgl(t.jatuh_tempo) + (t.tampil === 'Terlambat' ? ' · terlambat' : '') + '</small></span><b class="angka" style="font-size:15px">' + fmt.rp(t.nominal) + '</b></label>'; }).join('') + '</div></div>' +
      '<div><h3 style="font-size:16px;margin-bottom:10px">2. Transfer ke rekening kas</h3><div class="rekening"><div class="baris antara"><span class="baris" style="opacity:.9">' + ikon('building', 'k') + ' ' + esc(rek.bank || 'Rekening belum diatur') + '</span><span class="chip" style="background:rgba(255,255,255,.14);color:#BDEECA">Rekening resmi</span></div><div class="baris antara wrap"><span class="no angka">' + esc(rek.nomor || '—') + '</span>' + (rek.nomor ? '<button type="button" class="btn kecil" data-salin style="background:#fff;color:var(--primary-900);border:0">' + ikon('copy', 'k') + ' Salin</button>' : '') + '</div><span style="opacity:.75;font-size:13px">a.n. ' + esc(rek.atas_nama || '-') + '</span></div></div>' +
      '<div><h3 style="font-size:16px;margin-bottom:10px">3. Unggah bukti transfer</h3>' + zonaUnggah('bukti', 'Ketuk untuk unggah foto bukti transfer (maks 5 MB)', 'Format JPG, PNG, WEBP, atau PDF · dikompres otomatis', { wajib: true }) + K.isian({ nama: 'catatan', label: 'Catatan untuk bendahara (opsional)', placeholder: 'Mis. transfer dari rekening istri' }) + '</div>' +
      '<div class="kartu rapat baris antara" style="position:sticky;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:5;box-shadow:0 -8px 30px rgba(0,0,0,.06)"><span><span class="redup kecil">Total</span><br><b class="angka" id="total-bayar" style="font-size:22px">Rp 0</b></span><button class="btn utama" type="submit" style="min-height:50px;padding:0 28px">' + ikon('send') + ' Kirim Bukti</button></div></form>';
    var f = $('#f-bayar', w), hitung = function () { var s = 0, n = 0; $$('[name=tagihan_ids]', f).forEach(function (c) { if (c.checked) { s += +c.getAttribute('data-nominal'); n++; } }); $('#total-bayar', f).textContent = fmt.rp(s); $$('#langkah span', f).forEach(function (x, i) { x.classList.toggle('aktif', i === (n ? (f.querySelector('[name=bukti]')._berkas ? 2 : 1) : 0)); x.classList.toggle('selesai', i < (n ? (f.querySelector('[name=bukti]')._berkas ? 2 : 1) : 0)); }); };
    $$('[name=tagihan_ids]', f).forEach(function (c) { c.onchange = hitung; });
    $('[data-pilih-semua]', f).onclick = function () { var semua = $$('[name=tagihan_ids]', f).every(function (c) { return c.checked; }); $$('[name=tagihan_ids]', f).forEach(function (c) { c.checked = !semua; }); hitung(); };
    var sl = $('[data-salin]', f); if (sl) sl.onclick = function () { salin(String(rek.nomor).replace(/[^\d]/g, '')); };
    pasangUnggah(f, { saatPilih: hitung });
    hitung();
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var v = ambilForm(f), btn = $('[type=submit]', f);
      if (!v.tagihan_ids.length) return UI.galat(new ApiError('VALIDATION', 'Pilih minimal satu tagihan.'));
      if (!v.bukti) { $('.unggah', f).classList.add('seret'); return UI.galat(new ApiError('VALIDATION', 'Unggah foto bukti transfer terlebih dahulu.')); }
      setSibuk(btn, true);
      T('bayar.kirim', v, { sesudah: [['tagihan.mine', {}], ['auth.boot', {}]] }).then(function (r) {
        var bt = Data.c[Data.kunci('auth.boot', {})]; if (bt) { Sesi.terapkanBoot(bt.d); App.perbaruiShell(); }
        UI.dialog({ judul: 'Bukti terkirim', ukuran: 'sempit', isi: '<div class="tumpuk lega" style="text-align:center;justify-items:center"><span class="ikon-kotak" style="width:64px;height:64px;border-radius:50%">' + ikon('check-circle', 'b') + '</span><p>' + esc(r.pesan) + '</p><b class="angka" style="font-size:22px">' + fmt.rp(r.total) + '</b></div>', kaki: '<button class="btn utama blok" data-aksi="ok">Lihat status tagihan</button>', aksi: { ok: function (t, dd) { dd.tutup(); } }, saatTutup: function () { Router.ke('tagihan'); } });
      }, function (er) { setSibuk(btn, false); UI.galat(er); if (er.code === 'CONFLICT') Router.muatUlang(true); });
    });
  }
  function riwayatWarga(ctx, d) {
    $('#isi-tab', ctx.el).innerHTML = '<div class="kartu"><div class="daftar">' + (d.pembayaran.length ? d.pembayaran.map(function (b) {
      return '<div class="item"><span class="ikon-kotak ' + (b.status === 'Disetujui' ? '' : b.status === 'Menunggu' ? 'warn' : 'bahaya') + '">' + ikon(b.status === 'Disetujui' ? 'check' : b.status === 'Menunggu' ? 'hourglass' : 'x') + '</span><span class="teks"><b>' + fmt.rp(b.total) + ' · ' + b.jumlah + ' tagihan</b><small>' + fmt.tglJam(b.tgl_bayar) + ' · ' + esc(b.metode) + (b.alasan_tolak ? ' · <span class="merah">Ditolak: ' + esc(b.alasan_tolak) + '</span>' : '') + '</small></span>' +
        (b.status === 'Disetujui' ? '<button class="btn kecil" data-aksi="kwitansi" data-id="' + esc(b.bayar_id) + '">' + ikon('receipt', 'k') + ' Kwitansi</button>' : K.chip(b.status)) + '</div>';
    }).join('') : K.kosong('history', 'Belum ada riwayat pembayaran')) + '</div></div>';
  }

  /* ====================================================================
     LAPORAN KEUANGAN (F-70..F-73)
     ==================================================================== */
  Router.daftar('laporan', {
    judul: function () { return Sesi.peran() === 'warga' ? 'Laporan Kas' : 'Laporan Keuangan'; }, kerangka: 'dasbor',
    izin: function () { return Sesi.peran() !== 'petugas'; },
    muat: function (q, st) { st = st || {}; return [['lapkeu.data', { tahun: st.tahun || new Date().getFullYear(), blok: st.blok || '' }]]; },
    render: function (ctx) {
      var st = ctx.st; st.tahun = st.tahun || new Date().getFullYear(); var warga = Sesi.peran() === 'warga';
      return Q('lapkeu.data', { tahun: st.tahun, blok: st.blok || '' }).then(function (d) {
        if (ctx.basi()) return;
        var th = new Date().getFullYear(), r = d.ringkas, maks = Math.max.apply(null, d.bulanan.map(function (b) { return Math.max(b.masuk, b.keluar); }).concat([1]));
        var warna = ['#1B6B3F', '#E9A23B', '#2E8B57', '#E5484D', '#6CC38A', '#3B82F6', '#9B6BC3', '#7A817C'];
        var ganda = '<div class="batang" style="height:220px;gap:6px">' + d.bulanan.map(function (b) { return '<div class="kol"><div style="display:flex;gap:3px;align-items:flex-end;height:100%;width:100%;justify-content:center"><div class="bar v1" title="Masuk ' + fmt.rp(b.masuk) + '" style="width:min(14px,45%);min-height:6px;height:' + Math.max(3, b.masuk / maks * 100) + '%"></div><div class="bar" title="Keluar ' + fmt.rp(b.keluar) + '" style="width:min(14px,45%);min-height:6px;background:#F4A3A6;height:' + Math.max(3, b.keluar / maks * 100) + '%"></div></div><span class="lbl">' + b.label + '</span></div>'; }).join('') + '</div>';
        var h = K.kepala(warga ? 'Laporan Kas' : 'Laporan Keuangan', warga ? 'Transparansi pemasukan dan pengeluaran kas perumahan.' : 'Ringkasan arus kas, kepatuhan iuran, dan rekap tunggakan.', warga ? '' : '<button class="btn utama" data-aksi="pdf-kas">' + ikon('download') + ' Unduh PDF</button><button class="btn" data-aksi="xlsx-kas">' + ikon('sheet') + ' Unduh Excel</button>') +
          '<div class="baris wrap" style="margin-bottom:16px">' + K.pilih('tahun', [th, th - 1, th - 2].map(function (y) { return { v: y, l: 'Jan – Des ' + y }; }), st.tahun, { attr: 'data-filter-server' }) + (warga ? '' : K.pilih('blok', [{ v: '', l: 'Semua Blok' }].concat((d.kepatuhanBlok || []).map(function (b) { return { v: b.blok, l: 'Blok ' + b.blok }; })), st.blok || '', { attr: 'data-filter-server' })) + '</div>' +
          '<div class="grid-kpi">' + [['Pemasukan ' + d.tahun, r.masuk, 'hijau'], ['Pengeluaran ' + d.tahun, r.keluar, 'merah'], ['Saldo kas saat ini', r.saldo, ''], warga ? ['Kepatuhan ' + fmt.periodePendek(d.periodeKepatuhan), r.kepatuhan + '%', 'hijau', true] : ['Total tunggakan', r.tunggakan, 'merah']].map(function (x) { return '<div class="kartu kpi-mini" style="min-height:0"><span class="redup kecil">' + x[0] + '</span><span class="nilai angka ' + x[2] + '">' + (x[3] ? x[1] : fmt.rp(x[1])) + '</span></div>'; }).join('') + '</div>' +
          '<div class="grid-3"><div class="kartu"><div class="kartu-judul"><div><h3>Pemasukan vs Pengeluaran</h3><small>Arus kas bulanan ' + d.tahun + '</small></div><div class="legenda" style="margin:0"><span><i style="background:#1B6B3F"></i>Masuk</span><span><i style="background:#F4A3A6"></i>Keluar</span></div></div>' + ganda + '</div>' +
          '<div class="kartu"><div class="kartu-judul"><div><h3>Komposisi Pengeluaran</h3><small>Distribusi anggaran operasional</small></div></div>' + (d.komposisi.length ? '<div class="donat">' + K.donat(d.komposisi.map(function (k, i) { return { nilai: k.nominal, warna: warna[i % 8] }; }), 'Total', fmt.rpPendek(r.keluar)) + '<div class="tumpuk" style="gap:8px">' + d.komposisi.slice(0, 6).map(function (k, i) { return '<div class="baris antara kecil"><span class="baris" style="gap:8px"><i style="width:10px;height:10px;border-radius:50%;background:' + warna[i % 8] + '"></i>' + esc(k.kategori) + '</span><b>' + k.persen + '%</b></div>'; }).join('') + '</div></div>' : K.kosong('chart', 'Belum ada pengeluaran')) + '</div>' +
          '<div class="kartu"><div class="kartu-judul"><div><h3>Kepatuhan per Blok</h3><small>Rumah lunas · ' + fmt.periode(d.periodeKepatuhan) + '</small></div></div><div class="tumpuk lega">' + (d.kepatuhanBlok.length ? d.kepatuhanBlok.map(function (b) { return '<div><div class="baris antara" style="margin-bottom:6px"><b>Blok ' + esc(b.blok) + '</b><span class="' + (b.persen >= 90 ? 'hijau' : b.persen >= 70 ? 'kuning' : 'merah') + ' tebal">' + b.persen + '% <small class="redup" style="font-weight:400">(' + b.lunas + '/' + b.total + ')</small></span></div><div class="bar-h"><i style="width:' + b.persen + '%"></i></div></div>'; }).join('') : K.kosong('chart', 'Belum ada tagihan pada periode ini')) + '</div></div></div>' +
          (warga ? '' : '<div class="grid-2" style="margin-bottom:16px"><div class="kartu"><div class="kartu-judul"><div><h3>Tren Tunggakan</h3><small>Jumlah rumah belum lunas per periode</small></div></div>' + K.garis(d.tren.map(function (t) { return t.label; }), [{ nilai: d.tren.map(function (t) { return t.rumah; }), warna: '#E5484D' }], { fmt: function (v) { return v + ' rumah'; }, aria: 'Tren tunggakan' }) + '</div>' +
            '<div class="kartu"><div class="kartu-judul"><div><h3>Laporan siap rapat</h3><small>Unduh dalam format PDF atau Excel</small></div></div><div class="daftar">' +
            [['Laporan Kas Bulanan', 'Pemasukan & pengeluaran per transaksi + ringkasan', 'kas'], ['Rekap Tunggakan per Blok', 'Rumah, bulan tertunggak, dan total', 'tunggakan'], ['Daftar Warga per Blok', 'Nama, rumah, status huni, kontak', 'warga']].map(function (x) { return '<div class="item"><span class="ikon-kotak">' + ikon('file') + '</span><span class="teks"><b>' + x[0] + '</b><small>' + x[1] + '</small></span><button class="btn kecil" data-aksi="lap" data-jenis="' + x[2] + '" data-f="pdf">PDF</button><button class="btn kecil" data-aksi="lap" data-jenis="' + x[2] + '" data-f="xlsx">Excel</button></div>'; }).join('') + '</div></div></div>' +
            '<div class="kartu tanpa-pad" id="tunggakan"><div class="alat-tabel"><div><b style="font-size:16px">Rekap Tunggakan</b><div class="redup kecil">Rumah dengan iuran lewat jatuh tempo yang perlu ditindaklanjuti</div></div><span class="dorong baris">' + (keu() && d.tunggakan.length ? '<button class="btn kecil utama" data-aksi="ingatkan-semua">' + ikon('send', 'k') + ' Ingatkan semua</button>' : '') + K.tombolUnduh() + '</span></div>' + K.tabel({ kolom: kolomTunggakan(), rows: d.tunggakan, st: st, per: 15, kartuHp: true, kosong: 'Tidak ada tunggakan', kosongSub: 'Semua rumah membayar tepat waktu.', ikonKosong: 'check-circle' }) + '</div>');
        ctx.el.innerHTML = h;
        $$('[data-filter-server]', ctx.el).forEach(function (s) { s.onchange = function () { st[s.name] = s.value; Router.tampilkan({ diam: true }); }; });
        ctx.aksi('hal', function (t) { st.hal = +t.getAttribute('data-hal'); Router.tampilkan({ diam: true }); });
        ctx.aksi('ingatkan', function (t) { T('wa.ingatkan', { rumah_id: t.getAttribute('data-id') }).then(function (x) { UI.toast(x.pesan); }, UI.galat); });
        ctx.aksi('ingatkan-semua', function () { UI.konfirmasi('Kirim pengingat ke ' + d.tunggakan.length + ' rumah?', 'Pesan WA dikirim bertahap lewat antrean (aman dari blokir).', { ya: 'Kirim pengingat' }).then(function (y) { if (y) T('wa.ingatkan', { rumah_ids: d.tunggakan.map(function (x) { return x.rumah_id; }) }).then(function (x) { UI.toast(x.pesan); }, UI.galat); }); });
        var lapTung = function (f) { eksporTabel(f, { nama: 'rekap-tunggakan', judul: 'Rekap Tunggakan per Blok', sub: 'Per ' + fmt.tgl(fmt.hariIni()) + (st.blok ? ' · Blok ' + st.blok : ''), kolom: kolomTunggakan(), rows: d.tunggakan, ringkasan: [['Rumah menunggak', String(d.tunggakan.length)], ['Total tunggakan', fmt.rp(r.tunggakan), '#E5484D']], total: ['', 'TOTAL', '', '', r.tunggakan] }); };
        var lapKas = function (f) { Q('kas.list', {}).then(function (k) { var rows = k.rows.filter(function (x) { return String(x.tanggal).indexOf(String(st.tahun)) === 0; }), tm = 0, tk = 0; rows.forEach(function (x) { if (x.jenis === 'Masuk') tm += x.nominal; else tk += x.nominal; }); eksporTabel(f, { nama: 'laporan-kas-' + st.tahun, judul: 'Laporan Kas ' + st.tahun, sub: rows.length + ' transaksi', kolom: kolomKas(), rows: rows, ringkasan: [['Saldo kas saat ini', fmt.rp(r.saldo)], ['Pemasukan', fmt.rp(tm), '#1B6B3F'], ['Pengeluaran', fmt.rp(tk), '#E5484D'], ['Selisih', fmt.rp(tm - tk)]], total: ['', 'TOTAL', '', tm, tk, ''] }); }, UI.galat); };
        var lapWarga = function (f) { Q('warga.list', { status: 'Aktif' }).then(function (wl) { var rows = wl.warga.filter(function (x) { return !st.blok || x.blok === st.blok; }); eksporTabel(f, { nama: 'daftar-warga', judul: 'Daftar Warga per Blok', sub: rows.length + ' warga' + (st.blok ? ' · Blok ' + st.blok : ''), kolom: [{ label: 'Blok', ekspor: function (x) { return x.blok; } }, { label: 'Rumah', ekspor: function (x) { return x.rumah; } }, { label: 'Nama', ekspor: function (x) { return x.nama; }, bobot: 2 }, { label: 'Hubungan', ekspor: function (x) { return x.hubungan_keluarga; }, bobot: 1.3 }, { label: 'Status', ekspor: function (x) { return x.tipe; } }, { label: 'WhatsApp', ekspor: function (x) { return x.no_wa; }, bobot: 1.4 }], rows: rows }); }, UI.galat); };
        ctx.aksi('lap', function (t) { var f = t.getAttribute('data-f'), j = t.getAttribute('data-jenis'); if (j === 'kas') lapKas(f); else if (j === 'tunggakan') lapTung(f); else lapWarga(f); });
        ctx.aksi('pdf-kas', function () { lapKas('pdf'); });
        ctx.aksi('xlsx-kas', function () { lapKas('xlsx'); });
        ctx.aksi('unduh-xlsx', function () { lapTung('xlsx'); });
        ctx.aksi('unduh-pdf', function () { lapTung('pdf'); });
        if (ctx.q.tab === 'tunggakan') ctx.nanti(function () { var t = $('#tunggakan'); if (t) t.scrollIntoView({ block: 'start' }); });
      });
    }
  });
  function kolomTunggakan() {
    return [
      { label: 'Rumah', nilai: function (x) { return '<b>' + esc(x.rumah) + '</b>'; }, ekspor: function (x) { return x.rumah; } },
      { label: 'Nama', nilai: function (x) { return '<span class="baris">' + K.avatar(x.nama) + esc(x.nama) + '</span>'; }, ekspor: function (x) { return x.nama; }, bobot: 1.8 },
      { label: 'Bulan tertunggak', nilai: function (x) { return x.label.map(function (l) { return '<span class="chip tolak" style="margin:2px">' + esc(l) + '</span>'; }).join(''); }, ekspor: function (x) { return x.label.join(', '); }, bobot: 2.4, hp: 'sembunyi' },
      { label: 'Jumlah', nilai: function (x) { return x.periode.length + ' bln'; }, ekspor: function (x) { return x.periode.length; }, angka: true, hp: 'sembunyi' },
      { label: 'Total', kanan: true, angka: true, nilai: function (x) { return '<b class="angka merah">' + fmt.rp(x.total) + '</b>'; }, ekspor: function (x) { return x.total; } },
      { label: 'Aksi', kanan: true, nilai: function (x) { return keu() ? '<button class="btn kecil" data-aksi="ingatkan" data-id="' + esc(x.rumah_id) + '">' + ikon('send', 'k') + ' Kirim Pengingat</button>' : ''; } }
    ];
  }
})(window);
