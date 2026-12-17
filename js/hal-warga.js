/* WargaHuma — Halaman Warga & Rumah: kartu rumah per blok, direktori warga, verifikasi akun,
   detail rumah (anggota & riwayat huni), form rumah/warga, keluar penghuni, impor Excel/CSV */
(function (G) {
  'use strict';
  var WH = G.WH = G.WH || {};
  var kelola = function () { return Sesi.boleh(['admin', 'superadmin']); };

  Router.daftar('warga', {
    judul: 'Warga & Rumah', kerangka: 'tabel',
    izin: function () { return Sesi.boleh(['superadmin', 'admin', 'bendahara', 'sekretaris']); },
    muat: function (q, st) { st = st || {}; var tab = q.tab || st.tab || 'rumah'; return tab === 'rumah' ? [['rumah.list', {}]] : [['warga.list', { status: tab === 'verifikasi' ? 'Menunggu' : (st.status || 'Aktif') }]]; },
    fab: function () { return kelola() ? { ikon: 'plus', label: 'Tambah rumah', aksi: function () { WH.formRumah({}); } } : null; },
    render: function (ctx) {
      var st = ctx.st, tab = st.tab = ctx.q.tab || st.tab || 'rumah';
      if (ctx.q.rumah) setTimeout(function () { WH.detailRumah(ctx.q.rumah); Router.ganti({ tab: tab }); }, 0);
      var p1 = tab === 'rumah' ? Q('rumah.list', {}) : Q('warga.list', { status: tab === 'verifikasi' ? 'Menunggu' : (st.status || 'Aktif') });
      return p1.then(function (d) {
        if (ctx.basi()) return;
        var aksi = kelola() ? '<button class="btn utama" data-aksi="tambah-rumah">' + ikon('plus') + ' Tambah Rumah</button><button class="btn" data-aksi="impor">' + ikon('upload') + ' Impor Excel</button>' : '';
        var nMenunggu = tab === 'rumah' ? ((Sesi.boot.badge || {}).warga || 0) : d.menunggu;
        var h = K.kepala('Warga & Rumah', 'Kelola direktori rumah per blok dan data penghuni.', aksi) +
          K.tab([{ id: 'rumah', label: 'Rumah', ikon: 'home' }, { id: 'warga', label: 'Warga', ikon: 'users' }].concat(kelola() ? [{ id: 'verifikasi', label: 'Menunggu Verifikasi', ikon: 'user-plus', n: nMenunggu }] : []), tab);
        if (tab === 'rumah') h += tampilRumah(d, st); else if (tab === 'warga') h += tampilWarga(d, st); else h += tampilVerifikasi(d);
        ctx.el.innerHTML = h;
        ctx.aksi('tab', function (t) { st.tab = t.getAttribute('data-id'); st.hal = 1; Router.ganti({ tab: st.tab }); Router.tampilkan({ tetapGulir: true }); });
        ctx.aksi('tambah-rumah', function () { WH.formRumah({}); });
        ctx.aksi('impor', function () { WH.formImpor(); });
        ctx.aksi('rumah', function (t) { WH.detailRumah(t.getAttribute('data-id')); });
        ctx.aksi('setujui', function (t) { verifikasi(t.getAttribute('data-id'), true); });
        ctx.aksi('tolak', function (t) { verifikasi(t.getAttribute('data-id'), false); });
        ctx.aksi('unduh-xlsx', function () { eksporWarga(d, st, 'xlsx'); });
        ctx.aksi('unduh-pdf', function () { eksporWarga(d, st, 'pdf'); });
        pasangFilter(ctx, st);
      });
    }
  });

  function filterLokal(rows, st, kunciCari) {
    var q = String(st.q || '').toLowerCase();
    return rows.filter(function (r) { return (!st.blok || r.blok === st.blok) && (!st.status_huni || r.status_huni === st.status_huni) && (!st.tipe || r.tipe === st.tipe) && (!q || kunciCari(r).toLowerCase().indexOf(q) >= 0); });
  }
  function tampilRumah(d, st) {
    var rows = filterLokal(d.rumah, st, function (r) { return r.label + ' ' + r.penghuni; });
    var blokList = [{ v: '', l: 'Semua Blok' }].concat(d.blok.map(function (b) { return { v: b, l: 'Blok ' + b }; }));
    var h = '<div class="baris wrap" style="margin-bottom:16px">' + K.pilih('blok', blokList, st.blok || '', { attr: 'data-filter', label: 'Filter blok' }) + K.pilih('status_huni', [{ v: '', l: 'Status Huni' }, { v: 'Pemilik', l: 'Dihuni Pemilik' }, { v: 'Sewa', l: 'Disewakan' }, { v: 'Kosong', l: 'Kosong' }], st.status_huni || '', { attr: 'data-filter', label: 'Filter status huni' }) +
      '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari nomor rumah atau nama" value="' + esc(st.q || '') + '" aria-label="Cari rumah"></div>' +
      '<span class="dorong redup kecil baris" style="gap:12px"><span><i class="tanda-iuran lunas" style="display:inline-block;width:8px;height:8px;border-radius:50%;position:static"></i> lunas</span><span><i class="tanda-iuran menunggu" style="display:inline-block;width:8px;height:8px;border-radius:50%"></i> menunggu</span><span><i class="tanda-iuran belum" style="display:inline-block;width:8px;height:8px;border-radius:50%"></i> belum bayar</span></span></div>' +
      '<div class="grid-4" style="margin-bottom:12px">' + [['Total rumah', d.ringkas.total, ''], ['Dihuni pemilik', d.ringkas.pemilik, 'hijau'], ['Disewakan', d.ringkas.sewa, ''], ['Kosong', d.ringkas.kosong, 'redup']].map(function (x) { return '<div class="kartu rapat kpi-mini"><span class="redup kecil">' + x[0] + '</span><span class="nilai angka ' + x[2] + '">' + x[1] + '</span></div>'; }).join('') + '</div>';
    var perBlok = {}; rows.forEach(function (r) { (perBlok[r.blok] = perBlok[r.blok] || []).push(r); });
    var bloks = Object.keys(perBlok);
    if (!bloks.length) return h + '<div class="kartu">' + K.kosong('home', 'Tidak ada rumah', st.q || st.blok ? 'Ubah filter pencarian.' : 'Tambahkan rumah atau impor dari Excel.') + '</div>';
    return h + bloks.map(function (b) {
      return '<h3 style="margin:22px 0 12px;font-size:16px">Blok ' + esc(b) + ' · <span class="redup" style="font-weight:500">' + perBlok[b].length + ' rumah</span></h3><div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">' +
        perBlok[b].map(function (r) { return '<button class="kartu-rumah" data-aksi="rumah" data-id="' + esc(r.rumah_id) + '"><span class="tanda-iuran ' + (r.iuran === 'tidak-ada' ? '' : r.iuran) + '" title="Iuran bulan ini: ' + r.iuran + '"></span><span class="no">' + esc(r.label) + '</span><span class="redup potong" style="font-size:13.5px">' + esc(r.penghuni || '—') + (r.jml_warga > 1 ? ' · ' + r.jml_warga + ' jiwa' : '') + '</span><span>' + K.chip(r.status_huni) + '</span></button>'; }).join('') + '</div>';
    }).join('');
  }
  function kolomWarga() {
    return [
      { label: 'Nama', nilai: function (w) { return '<button class="baris" data-aksi="rumah" data-id="' + esc(w.rumah_id) + '" style="border:0;background:none;padding:0;text-align:left">' + K.avatar(w.nama) + '<span><b>' + esc(w.nama) + '</b><br><small class="redup">' + esc(w.hubungan_keluarga) + '</small></span></button>'; }, ekspor: function (w) { return w.nama; }, bobot: 2 },
      { label: 'Rumah', nilai: function (w) { return '<b>' + esc(w.rumah) + '</b>'; }, ekspor: function (w) { return w.rumah; } },
      { label: 'Status', nilai: function (w) { return K.chip(w.tipe); }, ekspor: function (w) { return w.tipe; } },
      { label: 'WhatsApp', nilai: function (w) { return w.no_wa ? '<span class="angka">' + esc(w.no_wa) + '</span>' + (w.opt_out_wa ? ' <span class="chip garis">opt-out</span>' : '') : '<span class="redup">—</span>'; }, ekspor: function (w) { return w.no_wa; }, hp: 'sembunyi' },
      { label: 'Akun', nilai: function (w) { return w.punya_akun ? '<span class="chip ok">Aktif</span>' : '<span class="redup kecil">—</span>'; }, ekspor: function (w) { return w.punya_akun ? 'Ya' : 'Tidak'; }, hp: 'sembunyi' },
      { label: 'Hubungan', ekspor: function (w) { return w.hubungan_keluarga; }, nilai: null }
    ];
  }
  function tampilWarga(d, st) {
    var rows = filterLokal(d.warga, st, function (w) { return w.nama + ' ' + w.rumah + ' ' + w.no_wa; });
    var blok = []; d.warga.forEach(function (w) { if (blok.indexOf(w.blok) < 0) blok.push(w.blok); }); blok.sort();
    var kol = kolomWarga().filter(function (k) { return k.nilai; });
    return '<div class="kartu tanpa-pad"><div class="alat-tabel">' + K.pilih('blok', [{ v: '', l: 'Semua Blok' }].concat(blok.map(function (b) { return { v: b, l: 'Blok ' + b }; })), st.blok || '', { attr: 'data-filter' }) + K.pilih('tipe', [{ v: '', l: 'Pemilik & Penyewa' }, 'Pemilik', 'Penyewa'], st.tipe || '', { attr: 'data-filter' }) +
      '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari nama, rumah, nomor WA" value="' + esc(st.q || '') + '"></div><span class="dorong baris">' + K.tombolUnduh() + '</span></div>' +
      K.tabel({ kolom: kol, rows: rows, st: st, per: 20, kartuHp: true, kosong: 'Tidak ada warga', ikonKosong: 'users' }) + '</div>';
  }
  function eksporWarga(d, st, jenis) {
    var rows = filterLokal(d.warga || [], st, function (w) { return w.nama + ' ' + w.rumah + ' ' + w.no_wa; });
    eksporTabel(jenis, { nama: 'daftar-warga', judul: 'Daftar Warga per Blok', sub: (st.blok ? 'Blok ' + st.blok : 'Semua blok') + ' · ' + rows.length + ' warga', kolom: kolomWarga(), rows: rows });
  }
  function tampilVerifikasi(d) {
    if (!d.warga.length) return '<div class="kartu">' + K.kosong('check-circle', 'Tidak ada akun menunggu', 'Pendaftaran warga baru akan muncul di sini.') + '</div>';
    return '<div class="grid-2">' + d.warga.map(function (w) {
      return '<div class="kartu tumpuk"><div class="baris">' + K.avatar(w.nama, 'besar') + '<div class="teks"><b style="font-size:16px">' + esc(w.nama) + '</b><div class="redup kecil">Daftar ' + fmt.relatif(w.dibuat_pada) + '</div></div>' + K.chip('Menunggu') + '</div>' +
        '<div class="daftar">' + [['Rumah', 'Blok ' + w.rumah], ['Status', w.tipe + ' · ' + w.hubungan_keluarga], ['WhatsApp', w.no_wa], ['Email', w.email || '—'], ['NIK/KK', w.nik_kk || '—']].map(function (x) { return '<div class="item" style="padding:8px 0"><span class="redup" style="width:90px">' + x[0] + '</span><span class="angka">' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
        '<div class="baris"><button class="btn bahaya" data-aksi="tolak" data-id="' + esc(w.warga_id) + '">' + ikon('x') + ' Tolak</button><button class="btn utama dorong" data-aksi="setujui" data-id="' + esc(w.warga_id) + '">' + ikon('check') + ' Setujui</button></div></div>';
    }).join('') + '</div>';
  }
  function verifikasi(id, setuju) {
    (setuju ? Promise.resolve(true) : UI.konfirmasi('Tolak pendaftaran?', 'Warga akan diberi tahu lewat WhatsApp beserta alasannya.', { alasan: 'Alasan penolakan', placeholder: 'Mis. bukan penghuni rumah tersebut', ya: 'Tolak', bahaya: true }))
      .then(function (alasan) { if (!alasan) return; return T('warga.verifikasi', { warga_id: id, setuju: setuju, alasan: setuju ? '' : alasan }, { sesudah: [['warga.list', { status: 'Menunggu' }], ['auth.boot', {}]] }); })
      .then(function (r) { if (!r) return; UI.toast(r.pesan); var b = Data.c[Data.kunci('auth.boot', {})]; if (b) { Sesi.terapkanBoot(b.d); App.perbaruiShell(); } Router.muatUlang(); }, UI.galat);
  }

  /* ---------------- Detail rumah ---------------- */
  WH.detailRumah = function (id) {
    var d = UI.dialog({ judul: 'Memuat rumah…', ukuran: 'lebar', isi: '<div class="skel" style="height:260px"></div>' });
    Q('rumah.detail', { rumah_id: id }).then(function (r) {
      var kl = kelola();
      $('#dlg-j', d.el).textContent = 'Blok ' + r.label;
      d.isi.querySelector('.dialog-isi').innerHTML = '<div class="baris wrap" style="margin:-8px 0 16px">' + K.chip(r.rumah.status_huni) + (r.rumah.tipe ? '<span class="chip garis">Tipe ' + esc(r.rumah.tipe) + '</span>' : '') + (r.tagihan.belum ? '<span class="chip tolak">' + r.tagihan.belum + ' tagihan belum dibayar · ' + fmt.rp(r.tagihan.total_belum) + '</span>' : '<span class="chip ok">Tidak ada tunggakan</span>') + '</div>' +
        '<div class="grid-2"><div><div class="kartu-judul"><h3>Penghuni</h3>' + (kl ? '<button class="btn kecil" data-aksi="tambah">' + ikon('plus', 'k') + ' Tambah warga</button>' : '') + '</div><div class="daftar">' +
        (r.warga.length ? r.warga.map(function (w) { return '<div class="item">' + K.avatar(w.nama) + '<span class="teks"><b>' + esc(w.nama) + '</b><small>' + esc(w.hubungan_keluarga + ' · ' + w.tipe) + (w.no_wa ? ' · ' + esc(w.no_wa) : '') + '</small></span>' + (w.status_verifikasi !== 'Terverifikasi' ? K.chip(w.status_verifikasi) : '') + (kl ? '<button class="btn kecil hantu" data-aksi="ubah" data-id="' + esc(w.warga_id) + '" aria-label="Ubah">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu" data-aksi="keluar" data-id="' + esc(w.warga_id) + '" aria-label="Catat keluar" title="Catat pindah/keluar">' + ikon('logout', 'k') + '</button>' : '') + '</div>'; }).join('') : K.kosong('users', 'Rumah kosong', 'Belum ada penghuni aktif.')) + '</div></div>' +
        '<div><div class="kartu-judul"><h3>Riwayat penghuni</h3></div><div class="daftar">' + (r.riwayat.length ? r.riwayat.map(function (h) { return '<div class="item"><span class="ikon-kotak netral" style="width:36px;height:36px">' + ikon('history', 'k') + '</span><span class="teks"><b>' + esc(h.nama) + '</b><small>' + esc(h.peran_huni) + ' · ' + fmt.tgl(h.tgl_masuk) + ' – ' + (h.tgl_keluar ? fmt.tgl(h.tgl_keluar) : 'sekarang') + (h.catatan ? ' · ' + esc(h.catatan) : '') + '</small></span></div>'; }).join('') : '<p class="redup">Belum ada riwayat.</p>') + '</div>' +
        '<div class="baris wrap" style="margin-top:16px"><a class="btn kecil" href="#/keuangan?tab=tagihan&q=' + encodeURIComponent(r.label) + '">' + ikon('receipt', 'k') + ' Tagihan rumah ini</a>' + (kl ? '<button class="btn kecil" data-aksi="ubah-rumah">' + ikon('edit', 'k') + ' Ubah rumah</button><button class="btn kecil bahaya" data-aksi="hapus-rumah">' + ikon('trash', 'k') + ' Hapus</button>' : '') + '</div></div></div>';
      var aksi = {
        tambah: function () { d.tutup(); WH.formWarga({ rumah_id: r.rumah.rumah_id, tipe: r.rumah.status_huni === 'Sewa' ? 'Penyewa' : 'Pemilik', hubungan_keluarga: r.warga.length ? 'Anggota Keluarga' : 'Kepala Keluarga' }); },
        ubah: function (t) { var w = r.warga.filter(function (x) { return x.warga_id === t.getAttribute('data-id'); })[0]; w.rumah_id = r.rumah.rumah_id; d.tutup(); WH.formWarga(w); },
        keluar: function (t) { var w = r.warga.filter(function (x) { return x.warga_id === t.getAttribute('data-id'); })[0]; d.tutup(); WH.formKeluar(w, r); },
        'ubah-rumah': function () { d.tutup(); WH.formRumah(r.rumah); },
        'hapus-rumah': function () { UI.konfirmasi('Hapus Blok ' + r.label + '?', 'Rumah hanya dapat dihapus bila tidak ada penghuni aktif dan belum pernah ditagih.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('rumah.hapus', { rumah_id: r.rumah.rumah_id }).then(function () { d.tutup(); UI.toast('Rumah dihapus.'); Router.muatUlang(); }, UI.galat); }); }
      };
      d.el.addEventListener('click', function (e) { var t = e.target.closest('[data-aksi]'); if (t && aksi[t.getAttribute('data-aksi')]) aksi[t.getAttribute('data-aksi')](t); });
    }, function (er) { d.tutup(); UI.galat(er); });
  };

  WH.formRumah = function (r) {
    UI.dialog({ judul: r.rumah_id ? 'Ubah rumah ' + r.blok + '-' + r.nomor : 'Tambah rumah', ukuran: 'sempit',
      isi: '<form><div class="form-grid">' + K.isian({ nama: 'blok', label: 'Blok', nilai: r.blok, wajib: true, placeholder: 'A' }) + K.isian({ nama: 'nomor', label: 'Nomor', nilai: r.nomor, wajib: true, placeholder: '12' }) +
        K.isian({ nama: 'tipe', label: 'Tipe rumah', nilai: r.tipe, placeholder: '36/72' }) + K.isian({ nama: 'status_huni', label: 'Status huni', jenis: 'select', opsi: [{ v: 'Pemilik', l: 'Dihuni Pemilik' }, { v: 'Sewa', l: 'Disewakan' }, { v: 'Kosong', l: 'Kosong' }], nilai: r.status_huni || 'Kosong' }) +
        K.isian({ nama: 'catatan', label: 'Catatan', nilai: r.catatan, penuh: true }) + '</div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
      kirim: function (v) { v.rumah_id = r.rumah_id || ''; return T('rumah.simpan', v).then(function () { UI.toast('Rumah disimpan.'); Router.muatUlang(); }); } });
  };

  WH.formWarga = function (w, o) {
    o = o || {}; var baru = !w.warga_id, admin = !o.mandiri && kelola();
    UI.dialog({ judul: baru ? (o.mandiri ? 'Tambah anggota keluarga' : 'Tambah warga') : 'Ubah ' + w.nama, sub: w.rumah ? 'Blok ' + w.rumah : '',
      isi: '<form><div class="form-grid">' + K.isian({ nama: 'nama', label: 'Nama lengkap', nilai: w.nama, wajib: true, penuh: true }) +
        K.isian({ nama: 'hubungan_keluarga', label: 'Hubungan keluarga', jenis: 'select', opsi: ['Kepala Keluarga', 'Istri', 'Suami', 'Anak', 'Orang Tua', 'Anggota Keluarga', 'Asisten Rumah Tangga'], nilai: w.hubungan_keluarga || 'Anggota Keluarga' }) +
        K.isian({ nama: 'tipe', label: 'Status', jenis: 'select', opsi: ['Pemilik', 'Penyewa'], nilai: w.tipe || 'Pemilik' }) +
        K.isian({ nama: 'no_wa', label: 'Nomor WhatsApp', nilai: w.no_wa, placeholder: '08xxxxxxxxxx', attr: 'inputmode="tel"' }) +
        K.isian({ nama: 'email', label: 'Email', nilai: w.email, jenis: 'email' }) +
        K.isian({ nama: 'nik_kk', label: 'NIK / No. KK', nilai: w.nik_kk && w.nik_kk.indexOf('•') < 0 ? w.nik_kk : '', placeholder: '16 digit (opsional)', attr: 'inputmode="numeric" maxlength="16"' }) +
        K.isian({ nama: 'kontak_darurat', label: 'Kontak darurat', nilai: w.kontak_darurat, placeholder: 'Nama & nomor' }) +
        '<div class="penuh">' + K.cek('opt_out_wa', 'Tidak menerima blast/pengumuman WhatsApp (opt-out)', w.opt_out_wa) + '</div>' +
        (admin && baru ? '<div class="penuh">' + K.cek('buat_akun', 'Buatkan akun login untuk warga ini', false) + '</div><div class="penuh" data-sandi hidden>' + K.isian({ nama: 'sandi', label: 'Sandi awal (min. 8 karakter)', jenis: 'text', bantu: 'Berikan sandi ini kepada warga dan minta segera diganti.' }) + '</div>' : '') +
        '</div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
      kirim: function (v) { v.warga_id = w.warga_id || ''; v.rumah_id = w.rumah_id; return T('warga.simpan', v).then(function () { UI.toast('Data warga disimpan.'); Router.muatUlang(); }); } });
    var cb = $('.lapisan [name=buat_akun]'); if (cb) cb.onchange = function () { $('.lapisan [data-sandi]').hidden = !cb.checked; };
  };

  WH.formKeluar = function (w, r) {
    UI.dialog({ judul: 'Catat pindah/keluar', sub: w.nama + ' · Blok ' + r.label, ukuran: 'sempit',
      isi: '<form class="tumpuk lega"><div class="catatan warn">' + ikon('info') + '<span>Riwayat huni ditutup dan akun login penghuni dinonaktifkan otomatis. Data & riwayat pembayaran tetap tersimpan.</span></div>' + K.isian({ nama: 'tgl_keluar', label: 'Tanggal keluar', jenis: 'date', nilai: fmt.hariIni(), wajib: true }) + K.isian({ nama: 'catatan', label: 'Keterangan', placeholder: 'Mis. kontrak selesai, pindah kota' }) + K.cek('sekeluarga', 'Seluruh anggota keluarga di rumah ini ikut keluar', w.hubungan_keluarga === 'Kepala Keluarga') + '<div class="dialog-kaki"><button class="btn bahaya isi" type="submit">Catat keluar</button></div></form>',
      kirim: function (v) { v.warga_id = w.warga_id; return T('warga.keluar', v).then(function (x) { UI.toast(x.pesan); Router.muatUlang(); }); } });
  };

  /* ---------------- Impor massal (F-13) ---------------- */
  var KOLOM_IMPOR = ['blok', 'nomor', 'tipe_rumah', 'status_huni', 'nama', 'hubungan_keluarga', 'tipe', 'no_wa', 'email', 'nik_kk', 'kontak_darurat'];
  WH.formImpor = function () {
    var baris = null;
    var d = UI.dialog({ judul: 'Impor rumah & warga', sub: 'Excel (.xlsx) atau CSV · berdasarkan nama kolom · aman diulang', ukuran: 'lebar',
      isi: '<div class="tumpuk lega"><div class="langkah"><span class="aktif"><i></i>1. Unduh templat</span>' + ikon('chev-right', 'k') + '<span><i></i>2. Unggah berkas</span>' + ikon('chev-right', 'k') + '<span><i></i>3. Pratinjau &amp; simpan</span></div>' +
        '<div class="baris wrap"><button class="btn" data-aksi="templat">' + ikon('sheet') + ' Unduh templat Excel</button><span class="redup kecil">Kolom: ' + KOLOM_IMPOR.join(', ') + '. Satu baris = satu warga; rumah tanpa nama = rumah kosong.</span></div>' +
        '<label class="unggah"><input type="file" accept=".xlsx,.csv,text/csv" hidden id="berkas-impor"><span class="ikon-kotak">' + ikon('upload', 'b') + '</span><b>Pilih berkas .xlsx atau .csv</b><span class="redup kecil">Baris pertama harus berisi nama kolom</span></label><div id="pratinjau-impor"></div></div>',
      kaki: '<button class="btn" data-aksi="batal">Tutup</button><button class="btn utama" data-aksi="simpan" disabled>' + ikon('check') + ' Simpan ke database</button>',
      aksi: {
        templat: function () { Ekspor.unduh(Ekspor.xlsx([{ nama: 'Data Warga', kolom: KOLOM_IMPOR.map(function (k) { return { label: k }; }), baris: [['A', '01', '36/72', 'Pemilik', 'Budi Santoso', 'Kepala Keluarga', 'Pemilik', '081234567890', 'budi@mail.com', '', ''], ['A', '01', '', '', 'Ani Santoso', 'Istri', 'Pemilik', '', '', '', ''], ['A', '02', '45/90', 'Sewa', 'Rudi Hartono', 'Kepala Keluarga', 'Penyewa', '081298765432', '', '', ''], ['A', '03', '36/72', 'Kosong', '', '', '', '', '', '', '']] }]), 'templat-impor-warga.xlsx'); },
        batal: function (t, dd) { dd.tutup(); },
        simpan: function (t, dd) { setSibuk(t, true); T('warga.impor', { baris: baris, dry: false }).then(function (r) { dd.tutup(); UI.toast('Impor selesai: ' + r.rumah_baru + ' rumah & ' + r.warga_baru + ' warga baru, ' + r.warga_ubah + ' diperbarui.'); Router.muatUlang(); }, function (er) { setSibuk(t, false); UI.galat(er); }); }
      } });
    $('#berkas-impor', d.el).onchange = function () {
      var f = this.files[0]; if (!f) return; var prv = $('#pratinjau-impor', d.el); prv.innerHTML = '<div class="skel" style="height:120px"></div>';
      (/\.xlsx$/i.test(f.name) ? Ekspor.bacaXlsx(f) : f.text().then(Ekspor.bacaCsv)).then(function (rows) {
        if (rows.length < 2) throw new Error('Berkas tidak berisi data.');
        var head = rows[0].map(function (h) { return String(h).trim().toLowerCase().replace(/[^a-z_]/g, '_').replace(/^no_hp$|^hp$|^whatsapp$/, 'no_wa').replace(/^no_rumah$/, 'nomor'); });
        baris = rows.slice(1).map(function (r) { var o = {}; head.forEach(function (h, i) { if (KOLOM_IMPOR.indexOf(h) >= 0) o[h] = String(r[i] == null ? '' : r[i]).trim(); }); return o; }).filter(function (o) { return o.blok || o.nomor || o.nama; });
        if (!head.some(function (h) { return h === 'blok'; }) || !head.some(function (h) { return h === 'nomor'; })) throw new Error('Kolom "blok" dan "nomor" wajib ada di baris pertama.');
        return T('warga.impor', { baris: baris, dry: true });
      }).then(function (r) {
        $$('.langkah span', d.el).forEach(function (s, i) { s.classList.toggle('aktif', i === 2); s.classList.toggle('selesai', i < 2); });
        prv.innerHTML = '<div class="kartu rapat tumpuk"><b>Pratinjau (belum disimpan)</b><div class="grid-4">' + [['Baris dibaca', baris.length], ['Rumah baru', r.rumah_baru], ['Warga baru', r.warga_baru], ['Diperbarui', r.warga_ubah]].map(function (x) { return '<div class="kpi-mini"><span class="redup kecil">' + x[0] + '</span><span class="nilai angka">' + x[1] + '</span></div>'; }).join('') + '</div>' +
          (r.galat.length ? '<div class="catatan warn">' + ikon('alert') + '<span>' + r.galat.map(esc).join('<br>') + '</span></div>' : '<div class="catatan">' + ikon('check-circle') + '<span>Data siap disimpan. Baris yang sudah ada tidak akan digandakan.</span></div>') + '</div>';
        $('[data-aksi=simpan]', d.el).disabled = !(r.rumah_baru || r.warga_baru || r.warga_ubah);
      }).catch(function (er) { prv.innerHTML = '<div class="catatan bahaya">' + ikon('alert') + '<span>' + esc(er.message) + '</span></div>'; });
    };
  };
})(window);
