/* =====================================================================
   WargaHuma — DATA CONTOH (murni)
   Sumber: frontend/js/logika-seed.js → backend/Logika_Seed.gs
   Dipakai mode demo peramban dan fungsi isiDataContoh() di server.
   Membuat 2 perumahan, 58 rumah, ±140 warga, 6 bulan tagihan & kas,
   pengumuman, agenda, kegiatan, dokumen, polling, laporan lingkungan.
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
/* Modul didaftarkan malas: aman walau urutan berkas .gs di editor berbeda */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u;
  function acak(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var LK = ['Hendra', 'Dimas', 'Agus', 'Rizky', 'Fajar', 'Bambang', 'Dedi', 'Joko', 'Ahmad', 'Yusuf', 'Rudi', 'Eko', 'Arif', 'Hadi', 'Irfan', 'Wahyu', 'Teguh', 'Bayu', 'Gilang', 'Reza', 'Taufik', 'Syamsul', 'Ilham', 'Hasan'];
  var PR = ['Nadia', 'Dewi', 'Rina', 'Yulianti', 'Nia', 'Ratna', 'Wulan', 'Indah', 'Putri', 'Ayu', 'Fitri', 'Maya', 'Dian', 'Intan', 'Lina', 'Andini', 'Kartika', 'Mega', 'Nurul', 'Asri'];
  var BL = ['Wijaya', 'Pratama', 'Lestari', 'Hartono', 'Saputra', 'Kurniawan', 'Nugroho', 'Setiawan', 'Marlina', 'Permata', 'Hidayat', 'Gunawan', 'Wibowo', 'Anggraini', 'Maharani', 'Firmansyah', 'Halim', 'Sulistyo', 'Ramadhan', 'Sudjatmiko'];

  /* Gambar contoh (SVG) agar demo tetap menarik tanpa foto asli */
  CC.gambarContoh = function (judul, warna, ikon) {
    warna = warna || ['#1B6B3F', '#0F3D24'];
    var t = String(judul || '').replace(/[<&>]/g, '');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + warna[0] + '"/><stop offset="1" stop-color="' + warna[1] + '"/></linearGradient></defs>' +
      '<rect width="800" height="520" fill="url(#g)"/>' +
      '<g opacity=".14" fill="none" stroke="#fff" stroke-width="2">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<path d="M-20 ' + (90 + i * 60) + ' C 200 ' + (40 + i * 60) + ', 420 ' + (150 + i * 60) + ', 820 ' + (70 + i * 60) + '"/>'; }).join('') + '</g>' +
      '<g transform="translate(400 210)" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".9">' + (ikon || '<path d="M-60 40 L0 -40 L60 40 Z"/><circle cx="0" cy="-60" r="10"/>') + '</g>' +
      '<text x="400" y="380" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="30" font-weight="600" fill="#fff" text-anchor="middle">' + t + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  CC.buktiContoh = function (nominal, nama) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900"><rect width="600" height="900" fill="#EEF3F0"/>' +
      '<rect x="60" y="40" width="480" height="820" rx="48" fill="#fff" stroke="#1F2937" stroke-width="10"/>' +
      '<rect x="220" y="62" width="160" height="22" rx="11" fill="#1F2937"/>' +
      '<circle cx="300" cy="200" r="46" fill="#E3F3E8"/><path d="M276 200 l16 16 l32 -34" stroke="#1B6B3F" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<text x="300" y="290" font-family="Arial" font-size="28" font-weight="700" fill="#1B6B3F" text-anchor="middle">Transfer Berhasil</text>' +
      '<text x="300" y="350" font-family="Arial" font-size="44" font-weight="700" fill="#111" text-anchor="middle">' + U.rp(nominal) + '</text>' +
      '<text x="300" y="392" font-family="Arial" font-size="20" fill="#6B7280" text-anchor="middle">ke Rekening Kas Perumahan</text>' +
      [['Dari', String(nama || '').slice(0, 22)], ['Tanggal', U.labelTgl(U.tgl())], ['No. Referensi', String(Math.floor(nominal * 7919) % 1e10)], ['Metode', 'Transfer Antar Bank'], ['Berita', 'Iuran Warga']].map(function (r, i) {
        return '<text x="100" y="' + (470 + i * 56) + '" font-family="Arial" font-size="20" fill="#6B7280">' + r[0] + '</text><text x="500" y="' + (470 + i * 56) + '" font-family="Arial" font-size="20" fill="#111" text-anchor="end">' + r[1].replace(/[<&>]/g, '') + '</text>';
      }).join('') +
      '<rect x="100" y="770" width="400" height="56" rx="28" fill="#1B6B3F"/><text x="300" y="806" font-family="Arial" font-size="22" fill="#fff" text-anchor="middle">Bagikan Bukti</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  var IKON = {
    kerja: '<path d="M-70 50 L70 50"/><path d="M-30 50 L-30 -20 L30 -20 L30 50"/><path d="M-50 -20 L0 -70 L50 -20"/>',
    bendera: '<path d="M-50 70 L-50 -70"/><path d="M-50 -70 L60 -45 L-50 -20"/>',
    rapat: '<circle cx="-40" cy="-30" r="18"/><circle cx="40" cy="-30" r="18"/><path d="M-80 40 C-80 0, 0 0, 0 40"/><path d="M0 40 C0 0, 80 0, 80 40"/>',
    hati: '<path d="M0 50 C-80 -10, -50 -80, 0 -35 C50 -80, 80 -10, 0 50 Z"/>',
    pohon: '<path d="M0 70 L0 10"/><path d="M-50 20 L0 -70 L50 20 Z"/>',
    lampu: '<path d="M-25 30 L25 30"/><path d="M-18 50 L18 50"/><path d="M-30 10 C-60 -30, -30 -80, 0 -80 C30 -80, 60 -30, 30 10 Z"/>',
    sampah: '<path d="M-50 -40 L50 -40"/><path d="M-40 -40 L-30 60 L30 60 L40 -40"/><path d="M-15 -60 L15 -60"/>',
    tameng: '<path d="M0 -70 L60 -45 L50 30 L0 70 L-50 30 L-60 -45 Z"/>',
    air: '<path d="M0 -70 C40 -10, 50 20, 0 60 C-50 20, -40 -10, 0 -70 Z"/>'
  };

  CC.seedContoh = function (o) {
    o = o || {};
    var db = CC.env.db, r = acak(20261207), pilih = function (a) { return a[Math.floor(r() * a.length)]; }, sandi = o.sandi || 'demo1234';
    var now = U.now(), hariIni = U.tgl(), perIni = U.periode(), sys = { u: { id: 'SISTEM', nama: 'Sistem', peran: 'admin' } };
    var simpan = function (data, hid, path, nama) { return o.tanpaBerkas ? null : CC.env.simpanBerkas({ dataUrl: data, nama: nama || 'contoh.svg' }, hid, path, { publik: true, nama: nama }); };
    var t0 = U.waktu();
    var buatUser = function (hid, wid, nama, login, peran) { var s = CC.env.salt(); db.insert('Pengguna', [{ user_id: U.id('USR'), housing_id: hid, warga_id: wid || '', nama: nama, login: login, hash_sandi: CC.env.hashSandi(sandi, s), salt: s, peran: peran, aktif: 'Ya', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: t0 }]); };
    if (!CC.semua('Pengguna').some(function (x) { return x.peran === 'superadmin'; })) buatUser('*', '', 'Super Admin WargaHuma', 'superadmin', 'superadmin');

    /* ---------- Perumahan 1: Griya Asri ---------- */
    var hid = CC.buatTenant(sys, { nama: 'Perumahan Griya Asri', alamat: 'Jl. Raya Griya Asri No. 15, Kel. Tamalanrea', kota: 'Makassar', rt_rw: 'RT 05 / RW 02', rekening_bank: 'Bank Mandiri', no_rekening: '137-00-1234567-8', atas_nama: 'Paguyuban Griya Asri' });
    sys.hid = hid;
    var khusus = { 'A-12': ['Budi Santoso', 'admin', '6281234500001'], 'B-08': ['Siti Wahyuni', 'bendahara', '6281234500002'], 'C-12': ['Andi Pratama', 'sekretaris', '6281234500003'], 'B-07': ['Sari Rahmawati', 'warga', '6281234500005'] };
    var rumahRows = [], wargaRows = [], huniRows = [], noUrut = 100;
    ['A', 'B', 'C', 'D'].forEach(function (b) {
      for (var n = 1; n <= 12; n++) {
        var label = b + '-' + U.pad(n), k = khusus[label], x = r(), st = k ? 'Pemilik' : x < 0.1 ? 'Kosong' : x < 0.3 ? 'Sewa' : 'Pemilik';
        var rm = { rumah_id: U.id('RMH'), housing_id: hid, blok: b, nomor: U.pad(n), tipe: pilih(['36/72', '45/90', '54/108']), status_huni: st, pemilik_warga_id: '', catatan: '', dibuat_pada: t0 };
        rumahRows.push(rm);
        if (st === 'Kosong') continue;
        var lk = r() < 0.75, namaK = k ? k[0] : (lk ? pilih(LK) : pilih(PR)) + ' ' + pilih(BL), noK = k ? k[2] : '628' + (12 + Math.floor(r() * 8)) + U.pad(++noUrut * 7331 % 99999999, 8);
        var tipe = st === 'Sewa' ? 'Penyewa' : 'Pemilik', kep = { warga_id: U.id('WRG'), housing_id: hid, rumah_id: rm.rumah_id, nama: namaK, nik_kk: '7371' + U.pad(Math.floor(r() * 1e12), 12), hubungan_keluarga: 'Kepala Keluarga', no_wa: noK, email: r() < 0.4 ? namaK.split(' ')[0].toLowerCase() + '.' + b.toLowerCase() + n + '@mail.com' : '', tipe: tipe, kontak_darurat: '', status_verifikasi: 'Terverifikasi', opt_out_wa: r() < 0.05 ? 'Ya' : 'Tidak', aktif: 'Ya', dibuat_pada: t0 };
        wargaRows.push(kep); if (tipe === 'Pemilik') rm.pemilik_warga_id = kep.warga_id;
        var masuk = U.tambahHari(hariIni, -Math.floor(200 + r() * 1500));
        huniRows.push({ id: U.id('RWH'), housing_id: hid, rumah_id: rm.rumah_id, warga_id: kep.warga_id, peran_huni: tipe, tgl_masuk: masuk, tgl_keluar: '', catatan: 'Kepala Keluarga' });
        var nAng = Math.floor(r() * 3);
        for (var a = 0; a < nAng; a++) {
          var ang = { warga_id: U.id('WRG'), housing_id: hid, rumah_id: rm.rumah_id, nama: (a === 0 ? (lk ? pilih(PR) : pilih(LK)) : pilih(LK.concat(PR))) + ' ' + namaK.split(' ').slice(-1)[0], nik_kk: '', hubungan_keluarga: a === 0 ? (lk ? 'Istri' : 'Suami') : 'Anak', no_wa: a === 0 && r() < 0.6 ? '628' + (13 + Math.floor(r() * 7)) + U.pad(++noUrut * 9173 % 99999999, 8) : '', email: '', tipe: tipe, kontak_darurat: '', status_verifikasi: 'Terverifikasi', opt_out_wa: 'Tidak', aktif: 'Ya', dibuat_pada: t0 };
          wargaRows.push(ang); huniRows.push({ id: U.id('RWH'), housing_id: hid, rumah_id: rm.rumah_id, warga_id: ang.warga_id, peran_huni: tipe, tgl_masuk: masuk, tgl_keluar: '', catatan: ang.hubungan_keluarga });
        }
        if (k) buatUser(hid, kep.warga_id, namaK, k[2], k[1]);
      }
    });
    /* riwayat penyewa lama yang sudah keluar (contoh F-12) */
    var rSewa = rumahRows.filter(function (x) { return x.status_huni === 'Sewa'; })[0];
    if (rSewa) { var lama = { warga_id: U.id('WRG'), housing_id: hid, rumah_id: rSewa.rumah_id, nama: 'Yoga Prasetyo', nik_kk: '', hubungan_keluarga: 'Kepala Keluarga', no_wa: '6281399887766', email: '', tipe: 'Penyewa', kontak_darurat: '', status_verifikasi: 'Terverifikasi', opt_out_wa: 'Tidak', aktif: 'Tidak', dibuat_pada: t0 }; wargaRows.push(lama); huniRows.push({ id: U.id('RWH'), housing_id: hid, rumah_id: rSewa.rumah_id, warga_id: lama.warga_id, peran_huni: 'Penyewa', tgl_masuk: U.tambahHari(hariIni, -720), tgl_keluar: U.tambahHari(hariIni, -250), catatan: 'Kontrak selesai' }); }
    /* 2 pendaftar mandiri menunggu verifikasi */
    [['Dimas Wijaya', 'D', 9], ['Rina Marlina', 'C', 4]].forEach(function (x, i) {
      var rm = rumahRows.filter(function (y) { return y.blok === x[1] && +y.nomor === x[2]; })[0]; if (!rm) return;
      var w = { warga_id: U.id('WRG'), housing_id: hid, rumah_id: rm.rumah_id, nama: x[0], nik_kk: '', hubungan_keluarga: 'Kepala Keluarga', no_wa: '62812999000' + (i + 1), email: '', tipe: 'Penyewa', kontak_darurat: '', status_verifikasi: 'Menunggu', opt_out_wa: 'Tidak', aktif: 'Ya', dibuat_pada: U.waktu(new Date(now.getTime() - (i + 1) * 5 * 3600e3)) };
      wargaRows.push(w); var s = CC.env.salt();
      db.insert('Pengguna', [{ user_id: U.id('USR'), housing_id: hid, warga_id: w.warga_id, nama: w.nama, login: w.no_wa, hash_sandi: CC.env.hashSandi(sandi, s), salt: s, peran: 'warga', aktif: 'Tidak', login_terakhir: '', sesi_min: '', gagal_login: 0, kunci_sampai: '', dibuat_pada: w.dibuat_pada }]);
    });
    db.insert('Rumah', rumahRows); db.insert('Warga', wargaRows); db.insert('RiwayatHuni', huniRows);
    buatUser(hid, '', 'Agus Salim (Satpam)', '6281234500004', 'petugas');

    /* ---------- Iuran, potongan, tagihan 6 bulan ---------- */
    var iur = [['IPL', 75000, 'Bulanan', 'Ya'], ['Keamanan', 50000, 'Bulanan', 'Ya'], ['Sampah', 25000, 'Bulanan', 'Ya'], ['Kas Sosial HUT RI', 50000, 'Sekali', 'Tidak']]
      .map(function (x) { return { iuran_id: U.id('IUR'), housing_id: hid, nama: x[0], nominal: x[1], periode: x[2], berlaku_untuk: 'Semua', target: '', aktif: x[3], dibuat_pada: t0 }; });
    db.insert('JenisIuran', iur);
    var rLansia = rumahRows.filter(function (x) { return x.blok === 'D' && x.status_huni === 'Pemilik'; })[2];
    if (rLansia) db.insert('Potongan', [{ potongan_id: U.id('POT'), housing_id: hid, rumah_id: rLansia.rumah_id, iuran_id: iur[0].iuran_id, tipe: 'Persen', nilai: 50, mulai: '', sampai: '', alasan: 'Warga lansia tinggal sendiri', aktif: 'Ya', dibuat_oleh: 'Budi Santoso', dibuat_pada: t0 }]);
    var daftarPer = []; for (var i = 5; i >= 0; i--) daftarPer.push(U.geserPeriode(perIni, -i));
    CC.terbitTagihan(sys, { periode: daftarPer, kirimWa: false, hanyaBulanan: true });

    var wpr = CC.kelompok(wargaRows.filter(function (w) { return w.status_verifikasi === 'Terverifikasi' && U.ya(w.aktif); }), 'rumah_id');
    var tg = CC.kelompok(CC.semua('Tagihan', hid), 'rumah_id'), kasRows = [], bayarRows = [];
    var senin = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    var tglAcak = function (per, kini) {
      if (!kini) return per + '-' + U.pad(1 + Math.floor(r() * 14));
      var awal = U.tgl(senin) > per + '-01' ? U.tgl(senin) : per + '-01', d0 = U.keDate(awal), selisih = Math.max(0, Math.round((U.keDate(hariIni) - d0) / 864e5));
      if (r() < 0.55) return U.tgl(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + Math.floor(r() * (selisih + 1))));
      var hMax = Math.max(1, now.getDate()); return per + '-' + U.pad(1 + Math.floor(r() * hMax));
    };
    var menungguSisa = 6, menit = [10, 25, 60, 120, 300, 1500];
    var bayarIni = function (rm, rows, st, tgl, jam) {
      var k = CC.namaKepala(rm, wpr), bid = U.id('BYR'), tot = rows.reduce(function (s, t) { return s + U.num(t.nominal); }, 0);
      var b = { bayar_id: bid, housing_id: hid, rumah_id: rm.rumah_id, warga_id: k ? k.warga_id : '', daftar_tagihan_id: rows.map(function (t) { return t.tagihan_id; }).join(','), total: tot, metode: r() < 0.85 ? 'Transfer' : 'QRIS', url_bukti: '', status: st, alasan_tolak: '', diverifikasi_oleh: '', tgl_bayar: jam || (tgl + ' ' + U.pad(7 + Math.floor(r() * 13)) + ':' + U.pad(Math.floor(r() * 60)) + ':00'), tgl_verifikasi: '', no_kwitansi: '', catatan: '' };
      if (st === 'Menunggu' || r() < 0.1) { var f = simpan(CC.buktiContoh(tot, k ? k.nama : ''), hid, ['Bukti Bayar'], bid + '.svg'); if (f) b.url_bukti = f.ref; }
      return b;
    };
    rumahRows.forEach(function (rm) {
      var list = tg[rm.rumah_id] || []; if (!list.length) return;
      var perMap = CC.kelompok(list, 'periode'), lab = CC.labelRumah(rm), istimewa = khusus[lab];
      var macet = !istimewa && r() < 0.12, telat = macet ? 1 + Math.floor(r() * 3) : 0;
      daftarPer.forEach(function (per, idx) {
        var rows = (perMap[per] || []).filter(function (t) { return t.status === 'Belum'; }); if (!rows.length) return;
        var kini = per === perIni, sisaPer = daftarPer.length - idx;
        if (telat && sisaPer <= telat) return;                               // menunggak beberapa bulan terakhir
        if (kini) {
          if (lab === 'B-07') return;                                          // Ibu Sari: belum bayar bulan ini (demo warga)
          if (menungguSisa > 0 && r() < 0.25) {
            var jam = U.waktu(new Date(now.getTime() - menit[6 - menungguSisa] * 60000)); menungguSisa--;
            var bm = bayarIni(rm, rows, 'Menunggu', jam.slice(0, 10), jam); bayarRows.push(bm);
            rows.forEach(function (t) { db.update('Tagihan', t.tagihan_id, { status: 'Menunggu', bayar_id: bm.bayar_id }); });
            return;
          }
          if (r() < 0.38) return;
        }
        var tgl = tglAcak(per, kini), b = bayarIni(rm, rows, 'Disetujui', tgl);
        b.tgl_verifikasi = tgl + ' ' + U.pad(Math.min(21, 9 + Math.floor(r() * 10))) + ':' + U.pad(Math.floor(r() * 60)) + ':00';
        if (b.tgl_verifikasi < b.tgl_bayar) b.tgl_verifikasi = b.tgl_bayar;
        b.diverifikasi_oleh = 'Siti Wahyuni'; b.no_kwitansi = CC.nomorKwitansi(hid);
        bayarRows.push(b);
        rows.forEach(function (t) { db.update('Tagihan', t.tagihan_id, { status: 'Lunas', tgl_lunas: tgl, bayar_id: b.bayar_id }); });
        var k = CC.namaKepala(rm, wpr);
        kasRows.push({ kas_id: U.id('KAS'), housing_id: hid, tanggal: tgl, jenis: 'Masuk', kategori: 'Iuran', nominal: b.total, keterangan: 'Iuran ' + U.labelPeriodePendek(per) + ' — ' + lab + (k ? ' (' + k.nama + ')' : ''), url_nota: '', ref_bayar_id: b.bayar_id, dicatat_oleh: 'Siti Wahyuni', dibuat_pada: b.tgl_verifikasi });
      });
    });
    /* satu pembayaran ditolak (contoh notifikasi warga) */
    var rSari = rumahRows.filter(function (x) { return x.blok === 'B' && x.nomor === '07'; })[0];
    if (rSari) {
      var bt = bayarIni(rSari, (tg[rSari.rumah_id] || []).filter(function (t) { return t.periode === perIni; }), 'Ditolak', U.tambahHari(hariIni, -2));
      bt.alasan_tolak = 'Nominal transfer tidak sesuai (Rp 100.000)'; bt.diverifikasi_oleh = 'Siti Wahyuni'; bt.tgl_verifikasi = U.tambahHari(hariIni, -1) + ' 09:15:00'; bt.url_bukti = '';
      bayarRows.push(bt);
    }
    db.insert('Pembayaran', bayarRows);

    /* kas: saldo awal + pengeluaran rutin & insidental */
    var awal = U.geserPeriode(perIni, -5) + '-01', oleh = 'Siti Wahyuni';
    kasRows.push({ kas_id: U.id('KAS'), housing_id: hid, tanggal: awal, jenis: 'Masuk', kategori: 'Lainnya', nominal: 6500000, keterangan: 'Saldo awal kas (pindahan buku manual)', url_nota: '', ref_bayar_id: '', dicatat_oleh: oleh, dibuat_pada: awal + ' 08:00:00' });
    daftarPer.forEach(function (per, idx) {
      var kini = per === perIni, hMax = kini ? now.getDate() : 28;
      var tambah = function (hari, kat, nom, ket, nota) { if (hari > hMax) return; var tgl = per + '-' + U.pad(hari); kasRows.push({ kas_id: U.id('KAS'), housing_id: hid, tanggal: tgl, jenis: 'Keluar', kategori: kat, nominal: nom, keterangan: ket, url_nota: nota ? nota : '', ref_bayar_id: '', dicatat_oleh: oleh, dibuat_pada: tgl + ' 16:00:00' }); };
      tambah(1, 'Keamanan', 2400000, 'Honor petugas keamanan (2 orang)');
      tambah(2, 'Kebersihan', 900000, 'Honor petugas kebersihan & angkut sampah');
      tambah(5, 'Listrik & Air', 350000 + Math.floor(r() * 8) * 10000, 'Listrik pos satpam & lampu jalan');
      if (idx % 2 === 0) tambah(12, 'Pemeliharaan', 450000, 'Perbaikan lampu jalan gang Mawar');
      if (idx === 1) tambah(18, 'Kegiatan', 750000, 'Pembelian cairan fogging nyamuk DBD');
      if (idx === 3) tambah(20, 'Sosial', 500000, 'Santunan warga sakit (Blok C)');
      if (idx === 4) tambah(9, 'Operasional', 275000, 'ATK & fotokopi undangan rapat');
    });
    kasRows.push({ kas_id: U.id('KAS'), housing_id: hid, tanggal: U.tambahHari(hariIni, -3) < perIni + '-01' ? perIni + '-01' : U.tambahHari(hariIni, -3), jenis: 'Masuk', kategori: 'Donasi', nominal: 1000000, keterangan: 'Donasi warga untuk perbaikan gapura', url_nota: '', ref_bayar_id: '', dicatat_oleh: oleh, dibuat_pada: U.waktu() });
    db.insert('BukuKas', kasRows);

    /* ---------- Pengumuman, agenda ---------- */
    var hari = function (n) { return U.tambahHari(hariIni, n); }, jamLalu = function (j) { return U.waktu(new Date(now.getTime() - j * 3600e3)); };
    db.insert('Pengumuman', [
      ['Pemadaman Listrik Terjadwal Blok A–C', 'Diberitahukan kepada seluruh warga Blok A hingga C bahwa PLN akan melakukan pemeliharaan gardu induk pada hari Sabtu pukul 09.00–14.00 WITA. Mohon persiapkan kebutuhan listrik Anda.', 'Darurat', 0, 8, 'Ya', 'Blok', 'A,B,C', 2],
      ['Jadwal Fogging & Kerja Bakti Lingkungan', 'Mari berpartisipasi dalam kerja bakti pembersihan saluran air dan fogging nyamuk demam berdarah yang akan dilaksanakan Minggu pagi pukul 07.00 WITA. Mohon tutup makanan dan wadah air.', 'Rutin', -1, 8, 'Ya', 'Semua', '', 20],
      ['Rapat Warga Akhir Tahun & Laporan Kas RT', 'Mengundang seluruh kepala keluarga RT 05 untuk menghadiri rapat evaluasi program tahunan serta pemaparan transparansi kas di Balai Warga.', 'Undangan', -3, 10, 'Tidak', 'Semua', '', 70],
      ['Jadwal Ronda Malam Bulan Ini', 'Jadwal ronda malam sudah dibagikan per blok. Petugas ronda mohon hadir di pos pukul 22.00 WITA. Silakan cek grup WA blok masing-masing.', 'Rutin', -6, 20, 'Tidak', 'Semua', '', 150],
      ['Batas Pembayaran Iuran Bulan Ini', 'Batas pembayaran iuran IPL, keamanan, dan sampah adalah tanggal 10 setiap bulan. Bayar lebih mudah lewat menu Bayar Iuran di aplikasi.', 'Rutin', -8, 12, 'Tidak', 'Semua', '', 190],
      ['Jadwal Angkut Sampah Baru', 'Mulai bulan ini, sampah diangkut setiap Senin, Rabu, dan Jumat pukul 06.00 WITA. Pisahkan sampah organik dan anorganik.', 'Rutin', -12, 25, 'Tidak', 'Semua', '', 290]
    ].map(function (x) { return { id: U.id('INF'), housing_id: hid, judul: x[0], isi: x[1], kategori: x[2], mulai: hari(x[3]), berlaku_sampai: hari(x[4]), disematkan: x[5], target: x[6], target_blok: x[7], kirim_wa: x[2] === 'Darurat' ? 'Ya' : 'Tidak', jumlah_wa: 0, dibuat_oleh: 'Andi Pratama', dibuat_pada: jamLalu(x[8]) }; }));
    var sabtu = (6 - now.getDay() + 7) % 7 || 7, minggu = sabtu + 1;
    db.insert('Agenda', [
      ['Rapat Warga Akhir Tahun', hari(sabtu), '19:30', '21:00', 'Balai Warga RT 05', 'Evaluasi program & laporan kas tahunan', 'Wajib Pengurus'],
      ['Kerja Bakti & Fogging', hari(minggu), '07:00', '10:00', 'Saluran air Blok A–C', 'Bawa alat kebersihan masing-masing', 'Semua Warga'],
      ['Posyandu Balita & Lansia', hari(minggu + 6), '08:00', '11:00', 'Pos Kesehatan Blok D', 'Penimbangan & cek tensi gratis', 'Kesehatan'],
      ['Arisan Ibu-ibu PKK', hari(-5), '16:00', '18:00', 'Rumah Ibu Ketua PKK', '', 'PKK']
    ].map(function (x) { return { agenda_id: U.id('AGD'), housing_id: hid, judul: x[0], tanggal: x[1], jam_mulai: x[2], jam_selesai: x[3], lokasi: x[4], keterangan: x[5], label: x[6] }; }));

    /* ---------- Kegiatan & dokumen ---------- */
    var th = now.getFullYear();
    [['Kerja Bakti Saluran Air Blok A–C', 'Kerja Bakti', -20, ['#2E8B57', '#0F3D24'], 'kerja', 24, 2], ['Perayaan HUT RI ke-81', '17-an', -110, ['#E5484D', '#8B1E22'], 'bendera', 48, 3], ['Rapat Koordinasi Keamanan & Portal', 'Rapat', -60, ['#3B6EA8', '#1E3A5F'], 'rapat', 8, 4], ['Posyandu & Pemeriksaan Lansia', 'Sosial', -40, ['#D9822B', '#8A4B12'], 'hati', 19, 1], ['Penghijauan Taman Utama', 'Kerja Bakti', -150, ['#6CC38A', '#1B6B3F'], 'pohon', 31, 1], ['Santunan & Silaturahmi Warga Blok D', 'Sosial', -175, ['#9B6BC3', '#4C2A70'], 'hati', 36, 2]]
      .forEach(function (x) {
        var tgl = hari(x[2]), f = CC.env.buatFolder(hid, ['Kegiatan', tgl.slice(0, 4), tgl + ' ' + x[0]], true), sampul = '';
        if (!o.tanpaBerkas) { var b1 = CC.env.simpanBerkas({ dataUrl: CC.gambarContoh(x[0], x[3], IKON[x[4]]), nama: 'sampul.svg' }, hid, null, { folderId: f.id, publik: true, nama: 'Foto 1.svg' }); sampul = b1.thumb; CC.env.simpanBerkas({ dataUrl: CC.gambarContoh('Dokumentasi 2', [x[3][1], x[3][0]], IKON[x[4]]), nama: 'foto2.svg' }, hid, null, { folderId: f.id, publik: true, nama: 'Foto 2.svg' }); }
        db.insert('Kegiatan', [{ kegiatan_id: U.id('KGT'), housing_id: hid, judul: x[0], jenis: x[1], tanggal: tgl, tahun: tgl.slice(0, 4), deskripsi: 'Dokumentasi kegiatan ' + x[0].toLowerCase() + ' bersama warga ' + 'Perumahan Griya Asri.', folder_drive_url: f.url, folder_id: f.id, sampul: sampul, jumlah_foto: x[5], jumlah_berkas: x[6], akses: x[1] === 'Rapat' ? 'Pengurus' : 'Publik', dibuat_oleh: 'Andi Pratama', dibuat_pada: tgl + ' 20:00:00' }]);
      });
    [['Tata Tertib Warga ' + th, 'AD/ART', 'Publik', 1.2], ['Notulen Rapat Koordinasi Portal', 'Notulen', 'Pengurus', 0.48], ['Laporan Panitia HUT RI ke-81', 'LPJ', 'Publik', 2.4], ['Formulir Pindah Masuk/Keluar Warga', 'Formulir', 'Publik', 0.2], ['Surat Edaran Penyesuaian Iuran', 'Surat Edaran', 'Publik', 0.3]]
      .forEach(function (x, i) {
        var url = '#', bid = '';
        if (!o.tanpaBerkas) { var b = CC.env.simpanBerkas({ dataUrl: CC.gambarContoh(x[0], ['#F5F6F5', '#E3F3E8']), nama: x[0] + '.svg' }, hid, ['Dokumen Resmi'], { publik: true, nama: x[0] + '.svg' }); url = b.url; bid = b.ref; }
        db.insert('Dokumen', [{ dokumen_id: U.id('DOK'), housing_id: hid, judul: x[0], kategori: x[1], url_berkas: url, berkas_id: bid, tipe: 'application/pdf', ukuran: Math.round(x[3] * 1048576), akses: x[2], diunggah_oleh: 'Andi Pratama', tanggal: hari(-10 - i * 25) }]);
      });

    /* ---------- Polling ---------- */
    var p1 = { polling_id: U.id('POL'), housing_id: hid, pertanyaan: 'Jadwal kerja bakti bulan ini?', opsi: JSON.stringify(['Minggu pagi (07.00 WITA)', 'Sabtu pagi (07.30 WITA)', 'Minggu sore (15.30 WITA)']), mulai: hari(-4), selesai: hari(3), satu_suara_per: 'Rumah', dibuat_oleh: 'Andi Pratama', dibuat_pada: jamLalu(96) };
    var p2 = { polling_id: U.id('POL'), housing_id: hid, pertanyaan: 'Warna cat gapura utama yang baru?', opsi: JSON.stringify(['Hijau tua', 'Abu-abu', 'Putih gading']), mulai: hari(-40), selesai: hari(-26), satu_suara_per: 'Rumah', dibuat_oleh: 'Andi Pratama', dibuat_pada: jamLalu(960) };
    db.insert('Polling', [p1, p2]);
    var suara = [];
    rumahRows.filter(function (x) { return x.status_huni !== 'Kosong'; }).forEach(function (rm, i) {
      var k = CC.namaKepala(rm, wpr); if (!k || CC.labelRumah(rm) === 'B-07') return;
      if (r() < 0.8) { var x = r(); suara.push({ id: U.id('SRA'), housing_id: hid, polling_id: p1.polling_id, rumah_id: rm.rumah_id, warga_id: k.warga_id, pilihan: String(x < 0.6 ? 0 : x < 0.86 ? 1 : 2), waktu: jamLalu(1 + i) }); }
      if (r() < 0.7) { var y = r(); suara.push({ id: U.id('SRA'), housing_id: hid, polling_id: p2.polling_id, rumah_id: rm.rumah_id, warga_id: k.warga_id, pilihan: String(y < 0.55 ? 0 : y < 0.8 ? 1 : 2), waktu: jamLalu(700 + i) }); }
    });
    db.insert('SuaraPolling', suara);

    /* ---------- Laporan lingkungan ---------- */
    var wSari = wargaRows.filter(function (w) { return w.nama === 'Sari Rahmawati'; })[0];
    var acakW = function () { return pilih(wargaRows.filter(function (w) { return w.hubungan_keluarga === 'Kepala Keluarga' && U.ya(w.aktif) && w.status_verifikasi === 'Terverifikasi'; })); };
    [['Lampu Jalan Blok B Mati', 'Lampu', 'Lampu jalan di depan B-03 padam sejak 3 hari lalu, jalan gelap saat malam.', 'Jl. Mawar depan B-03', 'Open', 2, wSari, ['#3B4A6B', '#111827'], 'lampu'],
      ['Palang Pintu Gerbang Macet', 'Keamanan', 'Palang pintu gerbang timur sering macet saat dibuka, perlu diservis.', 'Pos Satpam Gerbang Utama', 'Open', 26, null, ['#1E3A5F', '#0B1626'], 'tameng'],
      ['Bak Sampah Blok C Penuh', 'Sampah', 'Bak sampah sementara di sudut taman Blok C penuh dan berbau.', 'Sudut Taman Blok C-12', 'Proses', 5, null, ['#7A5C2E', '#3D2E17'], 'sampah'],
      ['Pembersihan Saluran Air Blok A', 'Saluran Air', 'Saluran air tersumbat daun, air menggenang saat hujan.', 'Jl. Melati Blok A-01 s/d A-10', 'Selesai', 72, wSari, ['#2E6F8B', '#123847'], 'air'],
      ['Perbaikan Lampu Taman A', 'Lampu', 'Lampu taman bermain Blok A berkedip.', 'Taman Bermain Blok A', 'Selesai', 96, null, ['#4B5563', '#111827'], 'lampu']]
      .forEach(function (x) {
        var w = x[6] || acakW(), id = U.id('LP'), f = o.tanpaBerkas ? null : CC.env.simpanBerkas({ dataUrl: CC.gambarContoh(x[0], x[7], IKON[x[8]]), nama: id + '.svg' }, hid, ['Foto Laporan'], { nama: id + '.svg' });
        db.insert('Laporan', [{ tiket_id: id, housing_id: hid, pelapor_warga_id: w ? w.warga_id : '', rumah_id: w ? w.rumah_id : '', judul: x[0], kategori: x[1], deskripsi: x[2], url_foto: f ? f.ref : '', lokasi: x[3], status: x[4], ditangani_oleh: x[4] === 'Open' ? '' : 'Agus Salim (Satpam)', catatan: x[4] === 'Selesai' ? 'Sudah diperbaiki, terima kasih laporannya.' : x[4] === 'Proses' ? 'Truk sampah dijadwalkan besok pagi.' : '', dibuat_pada: jamLalu(x[5]), diperbarui_pada: jamLalu(Math.max(1, x[5] - 20)) }]);
      });

    /* ---------- Riwayat antrean WA & audit ---------- */
    var waRows = [];
    wargaRows.filter(function (w) { return w.no_wa && w.hubungan_keluarga === 'Kepala Keluarga'; }).slice(0, 26).forEach(function (w, i) {
      var st = i === 3 || i === 17 ? 'Gagal' : 'Terkirim', jam = jamLalu(2 + i * 0.3);
      waRows.push({ id: U.id('WA'), housing_id: hid, no_tujuan: w.no_wa, nama: w.nama, pesan: '*[Darurat] Pemadaman Listrik Terjadwal Blok A–C*\n\nDiberitahukan kepada seluruh warga Blok A hingga C …', jenis: 'Notif', prioritas: 2, status: st, percobaan: st === 'Gagal' ? 3 : 1, dijadwalkan: jam, terkirim_pada: st === 'Terkirim' ? jam : '', respons: st === 'Gagal' ? 'target invalid / nomor tidak terdaftar WhatsApp' : 'sent', ref_id: '', dibuat_pada: jam });
    });
    var info0 = CC.semua('Pengumuman', hid).filter(function (x) { return x.kategori === 'Darurat'; })[0];
    if (info0) { waRows.forEach(function (x) { x.ref_id = 'info:' + info0.id; }); db.update('Pengumuman', info0.id, { jumlah_wa: waRows.length }); }
    db.insert('AntreanWA', waRows);
    CC.audit({ u: { id: 'SISTEM', nama: 'Sistem' }, hid: hid }, 'ISI_DATA_CONTOH', 'Perumahan', hid, null, { rumah: rumahRows.length, warga: wargaRows.length });
    db.insert('Ringkasan', [{ id: hid + '|rumah_aktif|' + U.geserPeriode(perIni, -1), housing_id: hid, kunci: 'rumah_aktif|' + U.geserPeriode(perIni, -1), nilai: String(CC.rumahAktif(hid) - 2), diperbarui_pada: t0 }]);
    CC.simpanRingkasan(hid);

    /* ---------- v1.1: berita & dokumentasi kegiatan ---------- */
    var kgs = CC.semua('Kegiatan', hid).filter(function (k) { return k.akses === 'Publik'; });
    [[0, 'Saluran Air Blok A–C Kini Bebas Sumbatan', 'Dokumentasi Kegiatan', 'Puluhan warga turun bersama membersihkan saluran sepanjang 400 meter. Genangan saat hujan kini surut dalam hitungan menit.', ['#2E8B57', '#0F3D24'], 'kerja', 'Ya'],
     [1, 'Meriah! Lomba Anak dan Malam Tirakatan HUT RI ke-81', 'Dokumentasi Kegiatan', 'Lomba balap karung, makan kerupuk, dan tarik tambang ditutup malam tirakatan bersama di lapangan utama.', ['#E5484D', '#8B1E22'], 'bendera', 'Tidak'],
     [-1, 'Tim Voli Griya Asri Juara 2 Turnamen Antar-RW', 'Prestasi', 'Selamat kepada tim voli putra perumahan yang meraih juara 2 turnamen antar-RW se-kelurahan.', ['#3B6EA8', '#1E3A5F'], 'rapat', 'Tidak']]
      .forEach(function (x, i) {
        var k = x[0] >= 0 ? kgs[x[0]] : null, tgl = k ? k.tanggal : hari(-12), foto = [];
        if (!o.tanpaBerkas) [1, 2].forEach(function (n) { var b = CC.env.simpanBerkas({ dataUrl: CC.gambarContoh(n === 1 ? x[1] : 'Foto ' + n, n === 1 ? x[4] : [x[4][1], x[4][0]], IKON[x[5]]), nama: 'berita' + n + '.svg' }, hid, ['Berita', tgl.slice(0, 4)], { publik: true, nama: 'Foto ' + n + '.svg' }); foto.push({ url: b.url, thumb: b.thumb || b.url, nama: 'Foto ' + n }); });
        db.insert('Berita', [{ berita_id: U.id('BRT'), housing_id: hid, judul: x[1], kategori: x[2], ringkasan: x[3], isi: x[3] + '\n\nTerima kasih kepada seluruh warga yang telah berpartisipasi. Sampai jumpa di kegiatan berikutnya!\n\n— Sekretaris RT', sampul: foto[0] ? foto[0].thumb : '', foto: JSON.stringify(foto), kegiatan_id: k ? k.kegiatan_id : '', status: 'Terbit', disematkan: x[6], penulis: 'Andi Pratama', dibuat_pada: tgl + ' 21:0' + i + ':00', diperbarui_pada: tgl + ' 21:0' + i + ':00' }]);
      });

    /* ---------- Perumahan 2: Bukit Hijau (contoh multi-tenant) ---------- */
    var hid2 = CC.buatTenant(sys, { nama: 'Perumahan Bukit Hijau', alamat: 'Jl. Bukit Hijau Raya No. 2', kota: 'Gowa', rt_rw: 'RT 02 / RW 07', rekening_bank: 'BRI', no_rekening: '0123-01-998877-50-1', atas_nama: 'Kas RT 02 Bukit Hijau' });
    var r2 = [], w2 = [];
    for (var n2 = 1; n2 <= 10; n2++) { var rr = { rumah_id: U.id('RMH'), housing_id: hid2, blok: 'A', nomor: U.pad(n2), tipe: '45/90', status_huni: n2 === 10 ? 'Kosong' : 'Pemilik', pemilik_warga_id: '', catatan: '', dibuat_pada: t0 }; r2.push(rr); if (n2 < 10) { var ww = { warga_id: U.id('WRG'), housing_id: hid2, rumah_id: rr.rumah_id, nama: pilih(LK) + ' ' + pilih(BL), nik_kk: '', hubungan_keluarga: 'Kepala Keluarga', no_wa: '62815' + U.pad(n2 * 1234567, 8), email: '', tipe: 'Pemilik', kontak_darurat: '', status_verifikasi: 'Terverifikasi', opt_out_wa: 'Tidak', aktif: 'Ya', dibuat_pada: t0 }; rr.pemilik_warga_id = ww.warga_id; w2.push(ww); } }
    db.insert('Rumah', r2); db.insert('Warga', w2);
    db.insert('JenisIuran', [{ iuran_id: U.id('IUR'), housing_id: hid2, nama: 'IPL', nominal: 100000, periode: 'Bulanan', berlaku_untuk: 'Semua', target: '', aktif: 'Ya', dibuat_pada: t0 }]);
    CC.terbitTagihan({ u: sys.u, hid: hid2 }, { periode: [perIni], kirimWa: false });
    buatUser(hid2, '', 'Rina Hartati', '6281234500010', 'admin');
    CC.simpanRingkasan(hid2);
    return { hid: hid, hid2: hid2, sandi: sandi };
  };
});
