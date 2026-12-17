/* WargaHuma — Halaman: Dashboard pengurus (tata letak referensi), Beranda warga, Akun, Bantuan */
(function (G) {
  'use strict';
  var WH = G.WH = G.WH || {};
  function pengurus() { return ['superadmin', 'admin', 'bendahara', 'sekretaris'].indexOf(Sesi.peran()) >= 0; }

  Router.daftar('dashboard', {
    judul: function () { return pengurus() ? 'Dashboard' : 'Beranda'; }, kerangka: 'dasbor',
    izin: function () { return Sesi.peran() !== 'petugas'; },
    muat: function (q, st) { return pengurus() ? [['dash.pengurus', { mode: (st && st.mode) || 'minggu' }]] : [['dash.warga', {}]]; },
    fab: function () {
      var p = Sesi.peran();
      if (p === 'warga') return { ikon: 'scan', label: 'Bayar iuran', aksi: function () { Router.ke('tagihan?tab=bayar'); } };
      if (p === 'sekretaris') return { ikon: 'plus', label: 'Buat pengumuman', aksi: function () { WH.formPengumuman(); } };
      if (p === 'admin' || p === 'bendahara') return { ikon: 'plus', label: 'Catat kas', aksi: function () { WH.catatKas('Keluar'); } };
    },
    render: function (ctx) { return pengurus() ? dasborPengurus(ctx) : dasborWarga(ctx); }
  });

  function dasborPengurus(ctx) {
    var st = ctx.st; st.mode = st.mode || 'minggu';
    return Q('dash.pengurus', { mode: st.mode }).then(function (d) {
      if (ctx.basi()) return;
      var p = Sesi.peran(), k = d.kpi, persenLunas = k.rumah_ditagih ? Math.round(k.lunas / k.rumah_ditagih * 100) : 0;
      var naik = k.rumah_aktif_lalu == null ? '' : k.rumah_aktif > k.rumah_aktif_lalu ? '<span class="tanda">' + ikon('chev-up', 'k') + '</span>Naik ' + (k.rumah_aktif - k.rumah_aktif_lalu) + ' dari bulan lalu' : k.rumah_aktif < k.rumah_aktif_lalu ? '<span class="tanda">' + ikon('chev-down', 'k') + '</span>Turun ' + (k.rumah_aktif_lalu - k.rumah_aktif) + ' dari bulan lalu' : 'Sama dengan bulan lalu';
      var aksi = (p === 'sekretaris' ? '<button class="btn utama" data-aksi="info">' + ikon('plus') + ' Pengumuman</button>' : (p === 'admin' || p === 'bendahara') ? '<button class="btn utama" data-aksi="kas">' + ikon('plus') + ' Catat Kas</button>' : '') +
        (p === 'admin' || p === 'superadmin' ? '<button class="btn" data-aksi="impor">' + ikon('upload') + ' Impor Data</button>' : p === 'bendahara' ? '<button class="btn" data-aksi="terbit">' + ikon('receipt') + ' Terbitkan Tagihan</button>' : '');
      var kpi = function (cls, judul, nilai, ket, ke, warnaKet) { return '<a class="kartu kpi ' + cls + '" href="#/' + ke + '"><span class="judul">' + judul + '</span><span class="panah">' + ikon('arrow-up-right') + '</span><span class="nilai angka">' + fmt.angka(nilai) + '</span><span class="ket ' + (warnaKet || '') + '">' + ket + '</span></a>'; };
      var g = d.grafik, agenda = d.agenda[0];
      var h = K.kepala('Dashboard', 'Pantau warga, iuran, dan kas ' + (d.perumahan.nama || 'perumahan') + ' dengan mudah.', aksi) +
        '<div class="grid-kpi">' +
        kpi('utama', 'Total Rumah Aktif', k.rumah_aktif, naik || ('dari ' + k.rumah_total + ' rumah terdaftar'), 'warga') +
        kpi('', 'Iuran Lunas', k.lunas, persenLunas + '% dari ' + k.rumah_ditagih + ' rumah', 'keuangan?tab=tagihan&status=Lunas', 'hijau') +
        kpi('', 'Menunggu Verifikasi', k.menunggu, k.menunggu ? 'Perlu dicek bendahara' : 'Semua sudah diverifikasi', 'keuangan?tab=verifikasi', k.menunggu ? 'kuning' : 'hijau') +
        kpi('', 'Rumah Menunggak', k.menunggak, k.menunggak ? 'Segera ingatkan warga' : 'Tidak ada tunggakan', 'laporan?tab=tunggakan', k.menunggak ? 'merah' : 'hijau') + '</div>' +
        '<div class="grid-3">' +
        '<div class="kartu lebar-2"><div class="kartu-judul"><div><h3>Pemasukan Iuran</h3><small>' + esc(g.keterangan) + (g.perubahan != null ? ' · <span class="' + (g.perubahan >= 0 ? 'hijau' : 'merah') + '">' + (g.perubahan >= 0 ? '+' : '') + g.perubahan + '%</span>' : '') + '</small></div><div class="segmen"><button class="' + (st.mode === 'minggu' ? 'aktif' : '') + '" data-aksi="mode" data-mode="minggu">Minggu</button><button class="' + (st.mode === 'bulan' ? 'aktif' : '') + '" data-aksi="mode" data-mode="bulan">Bulan</button></div></div>' + K.batang(g.label, g.nilai, { depan: g.depan, aria: 'Pemasukan iuran ' + g.keterangan }) + '</div>' +
        '<div class="kartu" style="display:flex;flex-direction:column"><div class="kartu-judul"><h3>Agenda Terdekat</h3><a href="#/pengumuman?tab=agenda" class="kecil">Semua</a></div>' + (agenda ? '<h2 style="font-size:24px;line-height:1.3;font-weight:500;letter-spacing:-.01em">' + esc(agenda.judul) + '</h2><p class="redup" style="margin-top:10px;font-size:14px">' + esc(fmt.hari(agenda.tanggal)) + (agenda.jam_mulai ? ' · ' + esc(agenda.jam_mulai.replace(':', '.')) + (agenda.jam_selesai ? ' – ' + esc(agenda.jam_selesai.replace(':', '.')) : '') + ' WITA' : '') + '<br>' + esc(agenda.lokasi || '') + '</p>' + (agenda.label ? '<p style="margin-top:10px">' + K.chip('', agenda.label) + '</p>' : '') + '<a class="btn utama blok" style="margin-top:auto;min-height:52px" href="#/pengumuman?tab=agenda">' + ikon('calendar') + ' Lihat Detail</a>' : K.kosong('calendar', 'Belum ada agenda', 'Tambahkan agenda di menu Pengumuman.')) + '</div>' +
        '<div class="kartu"><div class="kartu-judul"><h3>Pengumuman</h3>' + (Sesi.boleh(['admin', 'sekretaris']) ? '<button class="btn kecil" data-aksi="info">+ Baru</button>' : '<a class="kecil" href="#/pengumuman">Semua</a>') + '</div><div class="daftar">' +
        (d.pengumuman.length ? d.pengumuman.map(function (x) { var ki = kategoriIkon(x); return '<a class="item" href="#/pengumuman" style="padding:10px 0"><span class="ikon-kotak ' + ki[1] + '" style="width:40px;height:40px">' + ikon(ki[0]) + '</span><span class="teks potong"><b class="potong" style="font-weight:500">' + esc(x.judul) + '</b><small>' + (x.berlaku_sampai ? 'Berlaku s.d. ' + fmt.tgl(x.berlaku_sampai) : fmt.relatif(x.dibuat_pada)) + '</small></span></a>'; }).join('') : K.kosong('megaphone', 'Belum ada pengumuman')) + '</div></div></div>' +
        '<div class="grid-3">' +
        '<div class="kartu lebar-2"><div class="kartu-judul"><h3>Pembayaran Terbaru</h3><a class="btn kecil" href="#/keuangan?tab=riwayat">Lihat Semua</a></div><div class="daftar">' +
        (d.pembayaran.length ? d.pembayaran.map(function (b) { return '<a class="item" href="#/keuangan?tab=' + (b.status === 'Menunggu' ? 'verifikasi&id=' + b.bayar_id : 'riwayat') + '">' + K.avatar(b.nama) + '<span class="teks potong"><b>' + esc(b.nama) + '</b><small class="potong">Blok ' + esc(b.rumah) + ' · ' + esc(b.keterangan) + ' · ' + fmt.rp(b.total) + '</small></span>' + K.chip(b.status === 'Disetujui' ? 'Lunas' : b.status) + '</a>'; }).join('') : K.kosong('wallet', 'Belum ada pembayaran')) + '</div></div>' +
        '<div class="kartu"><div class="kartu-judul"><h3>Kepatuhan Iuran</h3><span class="redup kecil">Target ' + d.kepatuhan.target + '%</span></div>' + K.gauge([{ nilai: d.kepatuhan.lunas, warna: '#1B6B3F' }, { nilai: d.kepatuhan.menunggu, warna: '#6CC38A' }, { nilai: d.kepatuhan.belum, pola: true }], d.kepatuhan.persen + '%', d.kepatuhan.lunas + ' dari ' + d.kepatuhan.total + ' rumah lunas') +
        '<div class="legenda"><span><i style="background:#1B6B3F"></i>Lunas ' + d.kepatuhan.lunas + '</span><span><i style="background:#6CC38A"></i>Menunggu ' + d.kepatuhan.menunggu + '</span><span><i style="background:#C9CFCA"></i>Belum ' + d.kepatuhan.belum + '</span></div></div>' +
        '<div class="kartu saldo"><h3 style="font-size:17px;font-weight:600">Saldo Kas</h3><span class="nilai angka">' + fmt.rp(d.saldo.saldo) + '</span><span style="color:#A2D2AF;font-size:13px">Per ' + fmt.tgl(d.saldo.per) + (d.saldo.perubahan != null ? ' · pemasukan ' + (d.saldo.perubahan >= 0 ? '+' : '') + d.saldo.perubahan + '% vs bulan lalu' : '') + '</span>' +
        '<div class="baris" style="margin-top:auto;padding-top:24px">' + (Sesi.boleh(['admin', 'bendahara']) ? '<button class="bulat putih" data-aksi="kas-masuk" aria-label="Catat pemasukan">' + ikon('plus', 'b') + '</button><button class="bulat merah" data-aksi="kas" aria-label="Catat pengeluaran">' + ikon('minus', 'b') + '</button>' : '') + '<a class="btn kecil dorong" style="background:rgba(255,255,255,.12);color:#fff;border-color:transparent" href="#/keuangan?tab=kas">Buku Kas ' + ikon('arrow-right', 'k') + '</a></div></div></div>';
      ctx.el.innerHTML = h;
      ctx.aksi('mode', function (t) { st.mode = t.getAttribute('data-mode'); Router.tampilkan({ tetapGulir: true }); });
      ctx.aksi('kas', function () { WH.catatKas('Keluar'); });
      ctx.aksi('kas-masuk', function () { WH.catatKas('Masuk'); });
      ctx.aksi('info', function () { WH.formPengumuman(); });
      ctx.aksi('impor', function () { WH.formImpor(); });
      ctx.aksi('terbit', function () { WH.formTerbit(); });
    });
  }

  function dasborWarga(ctx) {
    return Q('dash.warga', {}).then(function (d) {
      if (ctx.basi()) return;
      var i = d.iuran, nama = String(d.nama || '').split(' ')[0];
      var stChip = i ? (i.status === 'Lunas' ? 'lunas' : i.status === 'Menunggu' ? 'menunggu' : i.status === 'Tidak ada' ? '' : 'tolak') : '';
      var h = '<div class="kepala-hal"><div><h1>Halo, ' + esc(nama) + '</h1><p>' + esc((d.rumah ? 'Blok ' + d.rumah + ' · ' : '') + d.perumahan) + '</p></div></div>' +
        '<div class="grid-2" style="margin-bottom:16px">' +
        (i ? '<div class="kartu saldo" style="background:var(--grad-kpi);min-height:220px"><div class="baris antara"><span style="font-size:14px;opacity:.85">Iuran ' + esc(i.label) + '</span><span class="chip ' + stChip + '" style="background:#fff">' + esc(i.status) + '</span></div><span class="nilai angka" style="font-size:36px">' + fmt.rp(i.status === 'Lunas' ? i.total : i.belum_total || i.total) + '</span><span style="color:#CFEFD9;font-size:13px">' + (i.status === 'Lunas' ? 'Terima kasih, iuran bulan ini sudah lunas.' : (i.jatuh_tempo ? 'Jatuh tempo ' + fmt.tgl(i.jatuh_tempo) : '') + (i.rincian ? ' · ' + esc(i.rincian) : '') + (i.belum_jumlah > 1 ? ' · ' + i.belum_jumlah + ' tagihan belum dibayar' : '')) + '</span>' +
          '<div style="margin-top:auto;padding-top:20px">' + (i.status === 'Lunas' ? '<a class="btn blok" style="background:rgba(255,255,255,.14);color:#fff;border:0" href="#/tagihan?tab=riwayat">' + ikon('receipt') + ' Lihat kwitansi</a>' : i.status === 'Menunggu' ? '<a class="btn blok" style="background:rgba(255,255,255,.14);color:#fff;border:0" href="#/tagihan">' + ikon('hourglass') + ' Menunggu verifikasi bendahara</a>' : '<a class="btn blok" style="background:#fff;color:var(--primary-900);border:0;min-height:52px;font-weight:600" href="#/tagihan?tab=bayar">' + ikon('scan') + ' Bayar Sekarang</a>') + '</div></div>' : '<div class="kartu">' + K.kosong('home', 'Akun belum terhubung ke rumah', 'Hubungi pengurus perumahan.') + '</div>') +
        '<div class="kartu"><div class="kartu-judul"><h3>Pengumuman Penting</h3><a class="kecil" href="#/pengumuman">Lihat Semua</a></div><div class="tumpuk">' +
        (d.pengumuman.length ? d.pengumuman.slice(0, 3).map(function (x) { return '<a href="#/pengumuman" class="kartu rapat info-item ' + esc(x.kategori) + '" style="color:inherit;display:grid;gap:6px">' + '<span class="baris">' + K.chip(x.kategori) + (x.disematkan ? '<span class="chip garis">' + ikon('pushpin', 'k') + ' Disematkan</span>' : '') + '</span><b style="font-size:15px">' + esc(x.judul) + '</b><span class="redup kecil" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(x.isi) + '</span><span class="redup kecil">' + fmt.relatif(x.dibuat_pada) + ' · ' + esc(x.dibuat_oleh || 'Pengurus') + '</span></a>'; }).join('') : K.kosong('megaphone', 'Belum ada pengumuman')) + '</div></div></div>' +
        '<div class="grid-3">' +
        '<a class="kartu" href="#/pengumuman?tab=agenda" style="color:inherit"><span class="ikon-kotak">' + ikon('calendar') + '</span><p class="redup kecil" style="margin-top:12px">Agenda Terdekat</p>' + (d.agenda[0] ? '<b style="font-size:17px;display:block;margin-top:4px">' + esc(d.agenda[0].judul) + '</b><p class="hijau kecil" style="margin-top:6px">' + esc(fmt.hari(d.agenda[0].tanggal)) + (d.agenda[0].jam_mulai ? ', ' + esc(d.agenda[0].jam_mulai.replace(':', '.')) : '') + '</p><p class="redup kecil">' + esc(d.agenda[0].lokasi || '') + '</p>' : '<b style="display:block;margin-top:4px">Belum ada agenda</b>') + '</a>' +
        '<a class="kartu" href="#/laporan" style="color:inherit"><div class="baris antara"><span class="ikon-kotak">' + ikon('wallet') + '</span>' + (d.kas.perubahan != null ? '<span class="chip ' + (d.kas.perubahan >= 0 ? 'ok' : 'tolak') + '">' + (d.kas.perubahan >= 0 ? '+' : '') + d.kas.perubahan + '%</span>' : '') + '</div><p class="redup kecil" style="margin-top:12px">Saldo Kas Perumahan</p><b class="angka" style="font-size:22px;display:block;margin-top:4px">' + fmt.rp(d.kas.saldo) + '</b><div style="height:46px;margin-top:10px">' + miniBatang(d.kas.tren) + '</div></a>' +
        '<div class="kartu"><div class="kartu-judul"><h3>Laporan Saya</h3><button class="btn kecil" data-aksi="lapor">' + ikon('plus', 'k') + ' Buat</button></div><div class="daftar">' +
        ((d.tiket || []).length ? d.tiket.map(function (t) { return '<a class="item" href="#/aspirasi"><span class="ikon-kotak netral" style="width:40px;height:40px">' + ikon(ikonKategoriTiket(t.kategori)) + '</span><span class="teks potong"><b class="potong">' + esc(t.judul) + '</b><small>' + fmt.relatif(t.dibuat_pada) + ' · ' + esc(t.kode) + '</small></span>' + K.chip(t.status) + '</a>'; }).join('') : K.kosong('message', 'Belum ada laporan', 'Laporkan lampu mati, sampah, atau masalah keamanan.')) + '</div></div></div>' +
        (d.polling ? '<a class="kartu baris" href="#/aspirasi?tab=polling" style="margin-top:16px;color:inherit"><span class="ikon-kotak info">' + ikon('poll') + '</span><span class="teks"><b>' + d.polling + ' polling sedang berlangsung</b><br><small class="redup">Berikan suara Anda untuk keputusan warga.</small></span>' + ikon('chev-right') + '</a>' : '');
      ctx.el.innerHTML = h;
      ctx.aksi('lapor', function () { WH.formLaporan(); });
    });
  }
  function miniBatang(v) {
    var m = Math.max.apply(null, v.map(Math.abs).concat([1]));
    return '<div style="display:flex;align-items:flex-end;gap:5px;height:100%">' + v.map(function (x, i) { return '<i style="flex:1;max-width:14px;border-radius:999px;height:' + Math.max(18, Math.round(Math.abs(x) / m * 100)) + '%;background:' + (x < 0 ? '#E5484D' : i === v.length - 1 ? '#0F3D24' : i % 2 ? '#6CC38A' : '#1B6B3F') + '"></i>'; }).join('') + '</div>';
  }
  function ikonKategoriTiket(k) { return { Lampu: 'lamp', Sampah: 'trash', Keamanan: 'shield', 'Saluran Air': 'droplet', Jalan: 'road' }[k] || 'message'; }
  WH.ikonKategoriTiket = ikonKategoriTiket;

  /* ---------------- Akun saya ---------------- */
  Router.daftar('akun', {
    judul: 'Akun Saya', kerangka: 'kartu',
    muat: function () { return Sesi.peran() === 'warga' && Sesi.me && Sesi.me.rumah_id ? [['rumah.detail', { rumah_id: Sesi.me.rumah_id }]] : []; },
    render: function (ctx) {
      var me = Sesi.me, b = Sesi.boot;
      var rumah = Sesi.peran() === 'warga' && me.rumah_id ? Q('rumah.detail', { rumah_id: me.rumah_id }) : Promise.resolve(null);
      return rumah.then(function (r) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = K.kepala('Akun Saya', 'Profil, keamanan, dan anggota keluarga.') +
          '<div class="grid-2"><div class="kartu"><div class="baris" style="gap:16px">' + K.avatar(me.nama, 'besar') + '<div><h3 style="font-size:20px">' + esc(me.nama) + '</h3><p class="redup">' + esc(me.peranLabel) + (me.rumah ? ' · Blok ' + esc(me.rumah) : '') + '</p><p class="redup kecil">' + esc(me.login) + '</p></div></div>' +
          '<div class="daftar" style="margin-top:14px"><button class="item" data-aksi="sandi"><span class="ikon-kotak netral">' + ikon('key') + '</span><span class="teks"><b>Ganti kata sandi</b><small>Gunakan minimal 8 karakter</small></span>' + ikon('chev-right', 'k') + '</button>' +
          '<button class="item" data-aksi="logout-semua"><span class="ikon-kotak netral">' + ikon('lock') + '</span><span class="teks"><b>Keluar dari semua perangkat lain</b><small>Sesi berlaku 7 hari; akhiri bila HP hilang</small></span>' + ikon('chev-right', 'k') + '</button>' +
          '<button class="item" data-pasang><span class="ikon-kotak netral">' + ikon('phone') + '</span><span class="teks"><b>Pasang di HP</b><small>Buka seperti aplikasi dari layar utama</small></span>' + ikon('chev-right', 'k') + '</button>' +
          '<button class="item" data-keluar><span class="ikon-kotak bahaya">' + ikon('logout') + '</span><span class="teks"><b class="merah">Keluar</b></span></button></div></div>' +
          (r ? '<div class="kartu"><div class="kartu-judul"><div><h3>Anggota keluarga · Blok ' + esc(r.label) + '</h3><small>' + esc(r.rumah.status_huni === 'Sewa' ? 'Disewakan' : 'Dihuni pemilik') + '</small></div><button class="btn kecil" data-aksi="anggota">' + ikon('plus', 'k') + ' Tambah</button></div><div class="daftar">' + r.warga.map(function (w) { var saya = w.warga_id === me.warga_id; return '<div class="item">' + K.avatar(w.nama) + '<span class="teks"><b>' + esc(w.nama) + (saya ? ' <span class="chip gelap">Anda</span>' : '') + '</b><small>' + esc(w.hubungan_keluarga + ' · ' + w.tipe + (w.no_wa ? ' · ' + w.no_wa : '')) + '</small></span>' + (w.punya_akun ? '<span class="chip ok">Punya akun</span>' : '') +
            '<button class="btn-ikon" style="width:38px;height:38px" data-aksi="ubah-anggota" data-id="' + esc(w.warga_id) + '" title="Ubah" aria-label="Ubah ' + esc(w.nama) + '">' + ikon('edit', 'k') + '</button>' + (saya ? '' : '<button class="btn-ikon merah" style="width:38px;height:38px" data-aksi="hapus-anggota" data-id="' + esc(w.warga_id) + '" title="Hapus" aria-label="Hapus ' + esc(w.nama) + '">' + ikon('trash', 'k') + '</button>') + '</div>'; }).join('') + '</div><p class="redup kecil" style="margin-top:12px">Nomor WhatsApp dipakai untuk tagihan & pengumuman. Matikan notifikasi WA lewat ubah anggota → "Tidak menerima blast WA".</p></div>' :
            '<div class="kartu"><div class="kartu-judul"><h3>Info perumahan</h3></div><div class="daftar">' + [['Perumahan', b.perumahan ? b.perumahan.nama : '-'], ['RT/RW', b.perumahan ? b.perumahan.rt_rw : '-'], ['Peran', me.peranLabel], ['Versi aplikasi', b.versi + (MODE_DEMO ? ' (demo)' : '')]].map(function (x) { return '<div class="item"><span class="redup" style="width:140px">' + x[0] + '</span><b>' + esc(x[1] || '-') + '</b></div>'; }).join('') + '</div></div>') + '</div>';
        ctx.aksi('sandi', function () {
          UI.dialog({ judul: 'Ganti kata sandi', ukuran: 'sempit', isi: '<form class="tumpuk lega">' + K.isian({ nama: 'lama', label: 'Kata sandi lama', jenis: 'password', wajib: true, attr: 'autocomplete="current-password"' }) + K.isian({ nama: 'baru', label: 'Kata sandi baru', jenis: 'password', wajib: true, bantu: 'Minimal 8 karakter', attr: 'autocomplete="new-password"' }) + '<div class="dialog-kaki"><button class="btn utama blok" type="submit">Simpan</button></div></form>',
            kirim: function (v) { return T('auth.gantiSandi', v).then(function (x) { UI.toast(x.pesan); }); } });
        });
        ctx.aksi('logout-semua', function () { UI.konfirmasi('Akhiri sesi lain?', 'Semua perangkat lain yang masuk dengan akun ini akan keluar. Perangkat ini juga perlu masuk ulang.', { ya: 'Akhiri semua sesi' }).then(function (y) { if (y) T('auth.logoutSemua', {}).then(function (x) { UI.toast(x.pesan); Sesi.hapus(); App.layarMasuk('Silakan masuk kembali.'); }, UI.galat); }); });
        ctx.aksi('anggota', function () { WH.formWarga({ rumah_id: me.rumah_id, tipe: r.rumah.status_huni === 'Sewa' ? 'Penyewa' : 'Pemilik' }, { mandiri: true }); });
        ctx.aksi('ubah-anggota', function (t) { var w = r.warga.filter(function (x) { return x.warga_id === t.getAttribute('data-id'); })[0]; w.rumah_id = me.rumah_id; WH.formWarga(w, { mandiri: true }); });
        ctx.aksi('hapus-anggota', function (t) {   // v1.3: kurangi anggota keluarga langsung dari Akun Saya
          var w = r.warga.filter(function (x) { return x.warga_id === t.getAttribute('data-id'); })[0]; if (!w) return;
          UI.konfirmasi('Hapus ' + esc(w.nama) + '?', 'Anggota ini tidak lagi tercatat tinggal di rumah Anda. Riwayatnya tetap tersimpan, dan akun login-nya (bila ada) dinonaktifkan.', { alasan: 'Alasan (mis. pindah, menikah, meninggal dunia)', ya: 'Hapus', bahaya: true })
            .then(function (a) { if (a) T('keluarga.hapus', { warga_id: w.warga_id, alasan: a }).then(function (x) { UI.toast(x.pesan); Router.muatUlang(true); }, UI.galat); });
        });
      });
    }
  });

  /* ---------------- Bantuan ---------------- */
  Router.daftar('bantuan', {
    judul: 'Bantuan', kerangka: 'kartu',
    render: function (ctx) {
      var w = Sesi.peran() === 'warga';
      var faq = (w ? [
        ['Bagaimana cara membayar iuran?', 'Buka menu Tagihan → Bayar. Pilih satu atau beberapa tagihan, transfer ke rekening kas yang tertera, lalu unggah satu foto bukti transfer. Bendahara memverifikasi maksimal 1×24 jam dan kwitansi dikirim lewat WhatsApp.'],
        ['Bukti saya ditolak, apa yang harus dilakukan?', 'Alasan penolakan tampil di notifikasi dan riwayat pembayaran. Tagihan kembali berstatus Belum Bayar sehingga Anda bisa mengunggah bukti yang benar.'],
        ['Bagaimana mengecek keaslian kwitansi?', 'Setiap kwitansi PDF memiliki kode QR. Pindai dengan kamera HP; halaman verifikasi akan menunjukkan apakah kwitansi asli.'],
        ['Saya tidak ingin menerima blast WhatsApp', 'Buka Akun Saya → pilih nama Anda → centang "Tidak menerima blast WA". Notifikasi transaksi (lunas/ditolak) tetap dikirim.']
      ] : [
        ['Bagaimana menerbitkan tagihan bulanan?', 'Tagihan bulanan terbit otomatis setiap tanggal 1. Untuk terbit manual (beberapa bulan sekaligus) buka Keuangan → Semua Tagihan → Terbitkan Tagihan. Sistem menolak tagihan ganda untuk rumah, iuran, dan periode yang sama.'],
        ['Bagaimana memverifikasi bukti transfer?', 'Keuangan → Antrean Verifikasi. Periksa bukti, lalu Setujui atau Tolak (wajib alasan). Persetujuan otomatis menandai semua tagihan terkait Lunas, mencatat pemasukan di Buku Kas, menerbitkan kwitansi ber-QR, dan mengirim WA ke warga.'],
        ['Kenapa pesan WhatsApp tidak langsung terkirim?', 'Pesan masuk antrean dan dikirim bertahap ±20 pesan/menit dengan jeda acak agar nomor aman dari blokir. Lihat status di Pengumuman → Status Pengiriman.'],
        ['Saya mengubah data langsung di Google Sheets', 'Aplikasi memakai cache agar cepat. Perubahan langsung di Sheets terbaca otomatis paling lambat esok pagi (pukul 01.00), atau segera setelah admin menjalankan fungsi bersihkanCache di Apps Script.'],
        ['Bagaimana mengimpor data warga?', 'Warga & Rumah → Impor. Unduh templat Excel, isi, lalu unggah. Pratinjau menampilkan jumlah data baru/diperbarui sebelum disimpan; impor ulang tidak menggandakan data.']
      ]);
      ctx.el.innerHTML = K.kepala('Bantuan', 'Jawaban singkat untuk pertanyaan yang sering muncul.') +
        '<div class="grid-2"><div class="kartu tumpuk">' + faq.map(function (f) { return '<details class="kartu rapat" style="border-radius:16px"><summary style="cursor:pointer;font-weight:600;font-size:15px">' + esc(f[0]) + '</summary><p class="redup" style="margin-top:10px">' + esc(f[1]) + '</p></details>'; }).join('') + '</div>' +
        '<div class="kartu tumpuk"><h3>Butuh bantuan lain?</h3><p class="redup">Hubungi pengurus ' + esc(Sesi.boot.perumahan ? Sesi.boot.perumahan.nama : '') + ' atau kirim laporan melalui menu Aspirasi.</p><a class="btn utama" href="#/aspirasi">' + ikon('message') + ' Kirim laporan</a>' + (Sesi.boot.perumahan && Sesi.boot.perumahan.no_rekening ? '<div class="rekening"><span style="opacity:.8;font-size:13px">' + esc(Sesi.boot.perumahan.rekening_bank) + ' · Rekening resmi</span><div class="no angka">' + esc(Sesi.boot.perumahan.no_rekening) + '</div><span style="opacity:.8;font-size:13px">a.n. ' + esc(Sesi.boot.perumahan.atas_nama) + '</span></div>' : '') + '<p class="redup kecil">WargaHuma v' + esc(Sesi.boot.versi) + (MODE_DEMO ? ' · mode demo' : ' · server ' + esc(API.versiServer || '-') + (API.lastMs ? ' · respons terakhir ' + API.lastMs + ' ms' : '')) + '</p></div></div>';
    }
  });
})(window);
