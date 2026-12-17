/* =====================================================================
   WargaHuma — APP: boot, layar masuk/daftar/lupa sandi, kerangka (sidebar,
   topbar, navigasi bawah HP, FAB), pencarian Ctrl K, lonceng notifikasi,
   pemilih perumahan (Super Admin), pasang PWA, service worker, polling adaptif.
   ===================================================================== */
(function (G) {
  'use strict';
  var NAMA_APP = 'WargaHuma';
  var akarApp = function () { return $('#app'); };
  var pasangPrompt = null;

  /* ---------------- Mode demo: muat logika + adaptor hanya bila perlu ---------------- */
  function muatSkrip(src) { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); }
  function siapkanDemo() {
    if (!MODE_DEMO) return Promise.resolve();
    var v = (document.querySelector('script[src*="app.js"]') || {}).src || ''; v = (v.match(/\?v=[^&]+/) || [''])[0];
    return ['logika-inti', 'logika-warga', 'logika-keuangan', 'logika-komunitas', 'logika-dasbor', 'logika-seed', 'logika-ai', 'demo'].reduce(function (p, f) { return p.then(function () { return muatSkrip('./js/' + f + '.js' + v); }); }, Promise.resolve())
      .then(function () { DemoServer.mulai(); });
  }

  var App = {
    mulai: function () {
      akarApp().innerHTML = '<div class="layar-masuk"><div class="tumpuk" style="justify-items:center;color:var(--text-500)"><span class="logo-tanda" style="width:56px;height:56px;border-radius:16px">' + ikon('logo', 'b') + '</span><span>Memuat ' + NAMA_APP + '…</span></div></div>';
      daftarSW();
      return siapkanDemo().then(function () {
        var r = Router.parse();
        if (r.id === 'cek') return App.layarCek(r.q.k);
        var bootLama = Sesi.token && Sesi.bootTersimpan();
        if (Sesi.token && bootLama && bootLama.me && bootLama.me.wajibGanti) return Sesi.muatBoot().then(function (b) { if (b.me.wajibGanti) App.layarGantiSandi(); else { App.pasangShell(); Router.tampilkan(); } }, function (er) { App.layarMasuk(er.code === 'JARINGAN' ? er.message : ''); });
        if (Sesi.token && bootLama) {                                   // F5 tanpa menunggu: gambar dari boot tersimpan
          Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); App.pasangShell(); Router.tampilkan();
          API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); App.perbaruiShell(); } }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
          return;
        }
        if (Sesi.token) return Sesi.muatBoot().then(function (b) { if (b.me.wajibGanti) return App.layarGantiSandi(); App.pasangShell(); Router.tampilkan(); }, function (er) { App.layarMasuk(er.code === 'JARINGAN' ? er.message : ''); });
        App.layarMasuk();
      }).catch(function (er) { akarApp().innerHTML = '<div class="layar-masuk"><div class="kartu" style="max-width:420px">' + K.kosong('offline', 'Aplikasi gagal dimuat', er.message, '<button class="btn utama" onclick="location.reload()">Muat ulang</button>') + '</div></div>'; });
    },

    /* ---------------- Layar masuk / daftar ---------------- */
    layarMasuk: function (pesan, tab) {
      document.title = 'Masuk · ' + NAMA_APP;
      if (location.hash && !/^#\/(cek)/.test(location.hash)) { try { sessionStorage.setItem('wh_tujuan', location.hash); } catch (e) { } }
      API.hangatkan('masuk');
      akarApp().innerHTML = '<div class="layar-masuk"><div class="kartu-masuk">' +
        '<section class="sisi-hijau"><div class="logo" style="color:#fff;padding:0"><span class="logo-tanda" style="background:rgba(255,255,255,.12)">' + ikon('logo') + '</span><span style="font-size:20px">' + NAMA_APP + '</span></div>' +
        '<h1>Kelola perumahan jadi lebih rapi &amp; transparan</h1><p>Platform terpadu untuk pengurus RT/RW dan warga dalam mengelola iuran, kas, serta informasi lingkungan.</p>' +
        '<ul><li>' + ikon('check-circle') + 'Transparansi iuran &amp; kas setiap saat</li><li>' + ikon('check-circle') + 'Verifikasi bukti transfer satu klik</li><li>' + ikon('check-circle') + 'Pengumuman &amp; laporan warga terpusat</li></ul>' +
        '<div class="kaki"><span>Sistem Informasi Warga &amp; Lingkungan</span><span>Versi ' + (G.CC && CC.VERSI || '1.0.0') + '</span></div></section>' +
        '<section class="sisi-form"><div class="segmen" style="align-self:stretch;display:grid;grid-template-columns:1fr 1fr"><button class="aktif" data-tab="masuk" type="button">Masuk</button><button data-tab="daftar" type="button">Daftar</button></div><div id="form-auth"></div></section></div></div>';
      var gambar = function (t) {
        $$('.sisi-form .segmen button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tab') === t); });
        if (t === 'daftar') App.formDaftar(); else App.formMasuk(pesan);
        pesan = '';
      };
      $$('.sisi-form .segmen button').forEach(function (b) { b.onclick = function () { gambar(b.getAttribute('data-tab')); }; });
      gambar(tab || 'masuk');
    },
    formMasuk: function (pesan) {
      var w = $('#form-auth');
      w.innerHTML = '<form class="tumpuk lega" id="f-masuk" novalidate><div><h2>Selamat datang kembali</h2><p class="redup" style="margin-top:4px">Masuk untuk mengakses tagihan dan informasi warga.</p></div>' +
        (pesan ? '<div class="catatan warn">' + ikon('info') + '<span>' + esc(pesan) + '</span></div>' : '') +
        K.isian({ nama: 'login', label: 'Nomor WhatsApp atau Email', placeholder: '0812xxxx atau nama@email.com', wajib: true, attr: 'autocomplete="username" inputmode="email"' }) +
        '<div class="isian"><div class="baris antara"><label for="f-sandi" class="lbl">Kata Sandi <span class="merah">*</span></label><a href="#" id="lupa" class="kecil">Lupa sandi?</a></div><div style="position:relative"><input id="f-sandi" name="sandi" type="password" required placeholder="Masukkan kata sandi" autocomplete="current-password" style="padding-right:48px"><button type="button" class="btn hantu" id="lihat-sandi" aria-label="Tampilkan sandi" style="position:absolute;right:2px;top:1px;min-height:44px;padding:0 12px">' + ikon('eye') + '</button></div><span class="galat">Wajib diisi</span></div>' +
        '<button class="btn utama blok" type="submit">Masuk</button>' +
        '<div class="catatan">' + ikon('info') + '<span>Akun baru aktif setelah diverifikasi pengurus perumahan.</span></div>' +
        (MODE_DEMO ? '<div class="tumpuk" style="gap:8px"><span class="kecil redup">Mode demo — masuk cepat sebagai:</span><div class="demo-akun">' + DemoServer.akun.map(function (a) { return '<button type="button" data-login="' + a.login + '"><b>' + esc(a.peran) + '</b><small>' + esc(a.nama) + '</small></button>'; }).join('') + '</div><span class="kecil redup">Sandi semua akun demo: <b>' + DemoServer.sandi + '</b></span></div>' : '') +
        '</form>';
      var f = $('#f-masuk');
      $('#lihat-sandi').onclick = function () { var i = $('#f-sandi'); i.type = i.type === 'password' ? 'text' : 'password'; this.innerHTML = ikon(i.type === 'password' ? 'eye' : 'eye-off'); };
      $('#lupa').onclick = function (e) { e.preventDefault(); App.dialogLupa($('[name=login]', f).value); };
      $$('.demo-akun button', f).forEach(function (b) { b.onclick = function () { $('[name=login]', f).value = b.getAttribute('data-login'); $('[name=sandi]', f).value = DemoServer.sandi; f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit')); }; });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var d = ambilForm(f), btn = $('[type=submit]', f);
        $$('.isian.salah', f).forEach(function (x) { x.classList.remove('salah'); });
        if (!d.login || !d.sandi) { ['login', 'sandi'].forEach(function (k) { if (!d[k]) $('[name=' + k + ']', f).closest('.isian').classList.add('salah'); }); return; }
        setSibuk(btn, true);
        App.masuk(d.login, d.sandi).catch(function (er) { setSibuk(btn, false); UI.galat(er); });
      });
      if (G.innerWidth > 640) setTimeout(function () { var i = $('[name=login]', f); if (i) i.focus(); }, 50);
    },
    /* Login → kerangka + dashboard dalam 1 panggilan (_sesudah) */
    masuk: function (login, sandi) {
      Data.hapusSemua();
      return T('auth.login', { login: login, sandi: sandi }, { lengkap: true, sesudah: [['auth.boot', {}], ['dash.pengurus', { mode: 'minggu' }], ['dash.warga', {}], ['tiket.list', {}]] }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        var boot = res.sesudah && res.sesudah[0];
        var lanjut = function () {
          if (Sesi.me && Sesi.me.wajibGanti) { App.layarGantiSandi(sandi); return; }
          App.pasangShell();
          var tujuan = ''; try { tujuan = sessionStorage.getItem('wh_tujuan') || ''; sessionStorage.removeItem('wh_tujuan'); } catch (e) { }
          if (tujuan && tujuan !== location.hash) location.hash = tujuan; else Router.tampilkan();
          UI.toast('Selamat datang, ' + Sesi.me.nama.split(' ')[0] + '!');
        };
        if (!boot || !boot.ok) return Sesi.muatBoot().then(lanjut);
        Sesi.terapkanBoot(boot.data); lanjut();
      });
    },
    dialogLupa: function (login) {
      var tahap = 1, kode = '';
      var d = UI.dialog({ judul: 'Lupa kata sandi', sub: 'Kode OTP 6 digit dikirim ke WhatsApp/email Anda.', ukuran: 'sempit',
        isi: '<form class="tumpuk lega">' + K.isian({ nama: 'login', label: 'Nomor WhatsApp atau Email', nilai: login, wajib: true }) + '<div id="tahap2" hidden class="tumpuk lega">' + K.isian({ nama: 'kode', label: 'Kode OTP', attr: 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"' }) + K.isian({ nama: 'sandi', label: 'Kata sandi baru', jenis: 'password', bantu: 'Minimal 8 karakter', attr: 'autocomplete="new-password"' }) + '</div><div class="dialog-kaki" style="margin-top:6px"><button class="btn utama blok" type="submit">Kirim kode OTP</button></div></form>',
        kirim: function (v, dd, btn) {
          if (tahap === 1) return T('auth.lupa', { login: v.login }).then(function (r) { tahap = 2; $('#tahap2', dd.el).hidden = false; btn.textContent = 'Simpan sandi baru'; UI.toast(r.pesan, r.demoKode ? 'info' : 'ok'); if (r.demoKode) $('[name=kode]', dd.el).value = r.demoKode; return true; });
          return T('auth.reset', { login: v.login, kode: v.kode, sandi: v.sandi }).then(function (r) { UI.toast(r.pesan); });
        } });
    },
    formDaftar: function () {
      var w = $('#form-auth');
      w.innerHTML = '<form class="tumpuk" id="f-daftar" novalidate><div><h2>Daftar sebagai warga</h2><p class="redup" style="margin-top:4px">Isi data sesuai Kartu Keluarga. Pengurus akan memverifikasi akun Anda.</p></div>' +
        '<div class="form-grid">' + K.isian({ nama: 'housing_id', label: 'Perumahan', jenis: 'select', opsi: [{ v: '', l: 'Memuat…' }], wajib: true, penuh: true }) +
        K.isian({ nama: 'rumah_id', label: 'Blok & nomor rumah', jenis: 'select', opsi: [{ v: '', l: 'Pilih perumahan dulu' }], wajib: true, penuh: true, bantu: 'Rumah tidak ada di daftar? Pilih "Ketik manual" di paling bawah.' }) +
        '<div class="penuh form-grid" data-manual hidden>' + K.isian({ nama: 'blok_manual', label: 'Blok', wajib: true, placeholder: 'mis. A', attr: 'maxlength="10" autocapitalize="characters"' }) +
        K.isian({ nama: 'nomor_manual', label: 'Nomor rumah', wajib: true, placeholder: 'mis. 12', attr: 'maxlength="10"' }) + '</div>' +
        K.isian({ nama: 'nama', label: 'Nama lengkap', wajib: true, penuh: true, attr: 'autocomplete="name"' }) +
        K.isian({ nama: 'no_wa', label: 'Nomor WhatsApp', placeholder: '08xxxxxxxxxx', wajib: true, attr: 'inputmode="tel" autocomplete="tel"' }) +
        K.isian({ nama: 'email', label: 'Email (opsional)', jenis: 'email', attr: 'autocomplete="email"' }) +
        K.isian({ nama: 'tipe', label: 'Status', jenis: 'select', opsi: ['Pemilik', 'Penyewa'] }) +
        K.isian({ nama: 'hubungan_keluarga', label: 'Hubungan keluarga', jenis: 'select', opsi: ['Kepala Keluarga', 'Istri', 'Suami', 'Anak', 'Anggota Keluarga'] }) +
        K.isian({ nama: 'nik_kk', label: 'NIK / No. KK (opsional)', placeholder: '16 digit', attr: 'inputmode="numeric" maxlength="16"' }) +
        K.isian({ nama: 'sandi', label: 'Buat kata sandi', jenis: 'password', wajib: true, bantu: 'Minimal 8 karakter', attr: 'autocomplete="new-password"' }) + '</div>' +
        '<button class="btn utama blok" type="submit">Kirim pendaftaran</button><div class="catatan">' + ikon('info') + '<span>Akun aktif setelah diverifikasi pengurus. Anda akan dikabari lewat WhatsApp.</span></div></form>';
      var f = $('#f-daftar'), selH = $('[name=housing_id]', f), selR = $('[name=rumah_id]', f);
      T('auth.perumahan', {}).then(function (l) {
        selH.innerHTML = '<option value="">Pilih perumahan</option>' + l.map(function (x) { return '<option value="' + esc(x.housing_id) + '">' + esc(x.nama + (x.kota ? ' · ' + x.kota : '')) + '</option>'; }).join('');
        if (l.length === 1) { selH.value = l[0].housing_id; selH.dispatchEvent(new Event('change')); }
      }, UI.galat);
      selH.onchange = function () {
        selR.innerHTML = '<option value="">Memuat…</option>';
        if (!selH.value) return;
        T('auth.rumahPublik', { housing_id: selH.value }).then(function (l) { selR.innerHTML = '<option value="">Pilih rumah</option>' + l.map(function (r) { return '<option value="' + esc(r.rumah_id) + '">Blok ' + esc(r.blok + '-' + r.nomor) + '</option>'; }).join('') + '<option value="__manual__">✎ Tidak ada di daftar — ketik manual</option>'; selR.onchange(); }, UI.galat);
      };
      selR.onchange = function () {   // v1.3: tampilkan isian Blok & Nomor bila memilih ketik manual
        var m = selR.value === '__manual__', box = $('[data-manual]', f);
        box.hidden = !m; $$('input', box).forEach(function (i) { i.required = m; });
        if (m) $('[name=blok_manual]', f).focus();
      };
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var btn = $('[type=submit]', f), v = ambilForm(f);
        $$('.isian.salah', f).forEach(function (x) { x.classList.remove('salah'); });
        setSibuk(btn, true);
        T('auth.daftar', v).then(function (r) {
          $('#form-auth').innerHTML = '<div class="tumpuk lega" style="text-align:center;justify-items:center"><span class="ikon-kotak" style="width:64px;height:64px;border-radius:50%">' + ikon('check-circle', 'b') + '</span><h2>Pendaftaran terkirim</h2><p class="redup">' + esc(r.pesan) + '</p><button class="btn utama" onclick="App.layarMasuk()">Kembali ke Masuk</button></div>';
        }, function (er) { setSibuk(btn, false); tandaiGalat(f, er); });
      });
    },

    /* ---------------- v1.1: wajib ganti sandi awal (akun kolektif / reset pengurus) ---------------- */
    layarGantiSandi: function (sandiLama) {
      if (!Sesi.me) return App.layarMasuk();
      if ($('#f-ganti-awal')) return;
      document.title = 'Buat kata sandi baru · ' + NAMA_APP;
      var me = Sesi.me;
      akarApp().innerHTML = '<div class="layar-masuk"><div class="kartu" style="width:min(480px,100%);padding:28px"><div class="logo" style="padding:0 0 14px"><span class="logo-tanda">' + ikon('logo') + '</span><span>' + NAMA_APP + '</span></div>' +
        '<form class="tumpuk lega" id="f-ganti-awal" novalidate><div><h2>Halo, ' + esc(me.nama.split(' ')[0]) + '! Buat kata sandi baru</h2><p class="redup" style="margin-top:6px">Akun Anda dibuat pengurus dengan sandi awal. Demi keamanan, ganti dengan kata sandi pilihan Anda sebelum melanjutkan.</p></div>' +
        '<div class="catatan">' + ikon('shield-check') + '<span>Minimal 8 karakter dan tidak boleh <b>12345678</b>. Gunakan gabungan huruf dan angka yang mudah Anda ingat.</span></div>' +
        K.isian({ nama: 'baru', label: 'Kata sandi baru', jenis: 'password', wajib: true, attr: 'autocomplete="new-password" minlength="8"' }) +
        K.isian({ nama: 'ulang', label: 'Ulangi kata sandi baru', jenis: 'password', wajib: true, attr: 'autocomplete="new-password" minlength="8"' }) +
        '<label class="cek"><input type="checkbox" id="lihat-baru"> Tampilkan kata sandi</label>' +
        '<button class="btn utama blok" type="submit">' + ikon('check') + ' Simpan &amp; lanjutkan</button><button class="btn hantu blok" type="button" id="batal-ganti">' + ikon('logout') + ' Keluar</button></form></div></div>';
      var f = $('#f-ganti-awal');
      $('#lihat-baru').onchange = function () { var t = this.checked ? 'text' : 'password'; $$('input[type=password],input[name=baru],input[name=ulang]', f).forEach(function (i) { i.type = t; }); };
      $('#batal-ganti').onclick = function () { Sesi.hapus(); history.replaceState(null, '', '#/'); App.layarMasuk(); };
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var v = ambilForm(f), btn = $('[type=submit]', f);
        $$('.isian.salah', f).forEach(function (x) { x.classList.remove('salah'); });
        if (String(v.baru).length < 8) return tandaiGalat(f, new ApiError('VALIDATION', 'Kata sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter' }));
        if (v.baru !== v.ulang) return tandaiGalat(f, new ApiError('VALIDATION', 'Ulangi kata sandi dengan sama persis.', { ulang: 'Tidak sama' }));
        setSibuk(btn, true);
        T('auth.gantiSandi', { lama: sandiLama || '', baru: v.baru, ulang: v.ulang }, { sesudah: [['auth.boot', {}]] }).then(function (r) {
          var b = Data.c[Data.kunci('auth.boot', {})];
          var lanjut = function () { App.pasangShell(); Router.tampilkan(); UI.toast(r.pesan); };
          if (b && b.d && !b.d.me.wajibGanti) { Sesi.terapkanBoot(b.d); lanjut(); } else Sesi.muatBoot().then(lanjut);
        }, function (er) { setSibuk(btn, false); tandaiGalat(f, er); });
      });
      if (G.innerWidth > 640) setTimeout(function () { var i = $('[name=baru]', f); if (i) i.focus(); }, 50);
    },

    /* ---------------- Verifikasi kwitansi publik (pindai QR) ---------------- */
    layarCek: function (kode) {
      document.title = 'Cek Kwitansi · ' + NAMA_APP;
      akarApp().innerHTML = '<div class="layar-masuk"><div class="kartu" style="width:min(520px,100%);padding:28px" id="hasil-cek"><div class="skel" style="height:220px"></div></div></div>';
      T('kwitansi.cek', { kode: kode || '' }).then(function (r) {
        $('#hasil-cek').innerHTML = '<div class="logo" style="padding:0 0 18px">' + '<span class="logo-tanda">' + ikon('logo') + '</span><span>' + NAMA_APP + '</span></div>' +
          (r.valid ? '<div class="catatan" style="font-size:15px">' + ikon('shield-check', 'b') + '<div><b>Kwitansi ASLI &amp; terverifikasi</b><br><span class="kecil">Tanda tangan digital cocok dengan data server.</span></div></div>' +
            '<div class="daftar" style="margin-top:14px">' + [['No. kwitansi', r.no], ['Perumahan', r.perumahan], ['Rumah', 'Blok ' + r.rumah], ['Atas nama', r.nama], ['Tanggal', fmt.tglJam(r.tanggal)], ['Diverifikasi', r.verifikator]].map(function (x) { return '<div class="item"><span class="redup" style="width:120px">' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') +
            r.items.map(function (i) { return '<div class="item"><span class="teks">' + esc(i.nama) + '</span><span class="angka">' + fmt.rp(i.nominal) + '</span></div>'; }).join('') +
            '<div class="item"><b class="teks">Total</b><b class="angka hijau" style="font-size:18px">' + fmt.rp(r.total) + '</b></div></div>'
            : '<div class="catatan bahaya" style="font-size:15px">' + ikon('alert', 'b') + '<div><b>Kwitansi TIDAK valid</b><br><span class="kecil">Kode ' + esc(r.no || kode || '-') + ' tidak cocok dengan data mana pun. Kemungkinan dipalsukan atau salah ketik.</span></div></div>') +
          '<p style="margin-top:18px"><a class="btn blok" href="#/">' + ikon('login') + ' Buka ' + NAMA_APP + '</a></p>';
      }, function (er) { $('#hasil-cek').innerHTML = K.kosong('offline', 'Gagal memeriksa', er.message); });
    },

    /* ---------------- Kerangka aplikasi ---------------- */
    pasangShell: function () {
      var b = Sesi.boot, ph = b.perumahan || {}, me = b.me, pengurus = ['superadmin', 'admin', 'bendahara', 'sekretaris'].indexOf(me.peran) >= 0;
      akarApp().innerHTML = '<div class="shell">' +
        '<aside class="sidebar" aria-label="Navigasi utama"><a class="logo" href="#/' + b.beranda + '"><span class="logo-tanda">' + (ph.logo_url ? '<img alt="" src="' + esc(ph.logo_url) + '">' : ikon('logo')) + '</span><span>' + NAMA_APP + '</span></a>' +
        '<div class="menu-grup">Menu</div><nav class="menu" id="menu-utama"></nav><div class="menu-grup">Umum</div><nav class="menu" id="menu-umum"></nav>' +
        '<div class="promo" id="promo"><span class="ikon-kotak" style="background:rgba(255,255,255,.12);color:#fff;width:40px;height:40px">' + ikon('phone') + '</span><h4>Pasang ' + NAMA_APP + ' di HP</h4><p>Kelola iuran &amp; info warga lebih cepat dari layar utama.</p><button class="btn kecil" type="button" data-pasang>Pasang</button></div></aside>' +
        '<div class="utama"><div class="panel">' + (MODE_DEMO ? '<div class="pita-demo">' + ikon('info', 'k') + '<span>Mode demo — data contoh tersimpan di peramban ini.</span><button type="button" id="reset-demo">Atur ulang data demo</button></div>' : '') +
        '<header class="topbar">' + (pengurus ? '<div class="cari" id="cari">' + ikon('search') + '<input type="search" placeholder="Cari warga, rumah, tagihan…" aria-label="Cari" autocomplete="off"><kbd>Ctrl K</kbd><div class="hasil-cari" hidden></div></div>' : '<div style="flex:1"><b style="font-size:16px">' + esc(ph.nama || '') + '</b><div class="redup kecil">' + esc(me.rumah ? 'Blok ' + me.rumah + ' · ' + (ph.rt_rw || '') : ph.rt_rw || '') + '</div></div>') +
        '<span class="dorong"></span>' + (b.tenants ? '<select class="pemilih-tenant" id="pilih-tenant" aria-label="Pilih perumahan">' + b.tenants.map(function (t) { return '<option value="' + esc(t.housing_id) + '"' + (t.housing_id === b.hid ? ' selected' : '') + '>' + esc(t.nama) + '</option>'; }).join('') + '</select>' : '') +
        '<a class="btn-ikon" href="#/aspirasi" aria-label="Aspirasi & laporan">' + ikon('chat') + '</a><button class="btn-ikon" id="lonceng" type="button" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik" hidden></span></button>' +
        '<button class="profil" id="profil" type="button">' + K.avatar(me.nama) + '<span class="teks-profil"><b>' + esc(me.nama) + '</b><small>' + esc(me.peranLabel + (ph.nama ? ' · ' + ph.nama : '')) + '</small></span></button></header>' +
        '<header class="topbar-hp"><span class="logo-tanda">' + ikon('logo') + '</span><div class="potong" style="flex:1"><b>' + NAMA_APP + '</b><small id="judul-hp">' + esc(ph.nama || '') + '</small></div><button class="btn-ikon" id="lonceng-hp" type="button" aria-label="Notifikasi">' + ikon('bell') + '<span class="titik" hidden></span></button><button class="btn-ikon" id="profil-hp" type="button" aria-label="Akun" style="padding:0;overflow:hidden">' + K.avatar(me.nama) + '</button></header>' +
        '<main id="isi" tabindex="-1"></main></div></div></div><nav class="bottomnav" id="bottomnav" aria-label="Navigasi bawah"></nav><button class="fab" id="fab" type="button" hidden></button>';
      App.perbaruiShell();
      App.pasangPerilaku();
      Data.prefetch((b.menu || []).slice(0, 5).reduce(function (a, m) { var d = Halaman[m.id]; return d && d.muat ? a.concat(d.muat({})) : a; }, []));
    },
    perbaruiShell: function () {
      var b = Sesi.boot, me = b.me, badge = b.badge || {};
      var item = function (m) { var n = badge[m.id]; return '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikon(m.ikon) + '<span>' + esc(m.label) + '</span>' + (n ? '<span class="lencana">' + (n > 12 ? '12+' : n) + '</span><i class="lencana-titik"></i>' : '') + '</a>'; };
      var mu = $('#menu-utama'), mg = $('#menu-umum'); if (!mu) return;
      mu.innerHTML = b.menu.filter(function (m) { return m.grup === 'MENU'; }).map(item).join('');
      mg.innerHTML = b.menu.filter(function (m) { return m.grup === 'UMUM'; }).map(item).join('') + '<a href="#" data-keluar>' + ikon('logout') + '<span>Keluar</span></a>';
      var ada = (b.notif || []).length > 0; $$('#lonceng .titik, #lonceng-hp .titik').forEach(function (t) { t.hidden = !ada; });
      /* navigasi bawah HP: 5 ikon sesuai peran */
      var nav;
      if (me.peran === 'warga') nav = [['dashboard', 'home', 'Beranda'], ['tagihan', 'receipt', 'Tagihan'], ['tagihan?tab=bayar', 'scan', 'Bayar'], ['keluarga', 'users', 'Keluarga'], ['#menu', 'menu', 'Lainnya']];
      else if (me.peran === 'petugas') nav = [['aspirasi', 'message', 'Laporan'], ['pengumuman', 'megaphone', 'Pengumuman'], ['akun', 'user', 'Akun']];
      else nav = [['dashboard', 'home', 'Beranda'], ['warga', 'users', 'Warga'], [me.peran === 'sekretaris' ? 'keuangan?tab=kas' : 'keuangan', me.peran === 'sekretaris' ? 'wallet' : 'scan', me.peran === 'sekretaris' ? 'Kas' : 'Tagihan'], ['pengumuman', 'megaphone', 'Info'], ['#menu', 'menu', 'Lainnya']];
      $('#bottomnav').style.gridTemplateColumns = 'repeat(' + nav.length + ',1fr)';
      $('#bottomnav').innerHTML = nav.map(function (n) { var id = n[0].split('?')[0], bd = badge[id === 'tagihan' && me.peran !== 'warga' ? 'keuangan' : id]; return n[0] === '#menu' ? '<button type="button" data-menu-hp>' + ikon(n[1]) + '<span>' + n[2] + '</span></button>' : '<a href="#/' + n[0] + '" data-nav="' + n[0] + '">' + ikon(n[1]) + '<span>' + n[2] + '</span>' + (bd && n[2] !== 'Bayar' ? '<i class="titik"></i>' : '') + '</a>'; }).join('');
      if (Router.sekarang) App.tandaiMenu(Router.sekarang.id, Router.sekarang.def);
    },
    tandaiMenu: function (id, def) {
      var full = location.hash.replace(/^#\//, '');
      $$('.menu a[data-menu]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu') === id); });
      var nav = $$('#bottomnav [data-nav]'), cocok = nav.filter(function (a) { return a.getAttribute('data-nav') === full; })[0] || nav.filter(function (a) { return a.getAttribute('data-nav').split('?')[0] === id; })[0];
      nav.forEach(function (a) { a.classList.toggle('aktif', a === cocok); });
      var jh = $('#judul-hp'); if (jh && def) jh.textContent = typeof def.judul === 'function' ? def.judul() : def.judul;
      var fab = $('#fab'); if (!fab) return;
      var f = def && def.fab && def.fab();
      fab.hidden = !f; if (f) { fab.innerHTML = ikon(f.ikon || 'plus'); fab.setAttribute('aria-label', f.label); fab.onclick = f.aksi; }
    },
    pasangPerilaku: function () {
      var rd = $('#reset-demo'); if (rd) rd.onclick = function () { UI.konfirmasi('Atur ulang data demo?', 'Semua perubahan di mode demo akan dihapus dan data contoh dibuat ulang.', { ya: 'Atur ulang', bahaya: true }).then(function (y) { if (y) { DemoServer.reset(); Sesi.hapus(); location.reload(); } }); };
      document.addEventListener('click', function (e) {
        var k = e.target.closest('[data-keluar]'); if (k) { e.preventDefault(); App.keluar(); return; }
        if (e.target.closest('[data-pasang]')) { App.pasangPwa(); return; }
        if (e.target.closest('[data-menu-hp]')) { App.menuHp(); }
      });
      $('#lonceng').onclick = $('#lonceng-hp').onclick = App.dialogNotif;
      $('#profil').onclick = $('#profil-hp').onclick = App.menuProfil;
      var pt = $('#pilih-tenant'); if (pt) pt.onchange = function () { Sesi.gantiTenant(pt.value).then(function () { App.pasangShell(); Router.tampilkan(); UI.toast('Beralih ke ' + Sesi.boot.perumahan.nama); }, UI.galat); };
      /* prefetch niat: kursor/jari mendekati menu */
      var niat = {};
      ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
        document.addEventListener(ev, function (e) {
          var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return;
          var h = a.getAttribute('href').slice(2), id = h.split(/[?\/]/)[0], d = Halaman[id], q = {};
          (h.split('?')[1] || '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[p[0]] = decodeURIComponent(p[1] || ''); });
          if (!d || !d.muat || Date.now() - (niat[h] || 0) < 30000) return;
          niat[h] = Date.now(); Data.prefetch(d.muat(q, HST[id] || {}), true);
        }, { passive: true });
      });
      var cari = $('#cari'); if (cari) App.pasangCari(cari);
    },
    pasangCari: function (w) {
      var inp = $('input', w), hasil = $('.hasil-cari', w), fokus = -1;
      document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inp.focus(); inp.select(); } });
      w.onclick = function () { inp.focus(); };
      var jalankan = debounce(function () {
        var q = inp.value.trim(); if (q.length < 2) { hasil.hidden = true; return; }
        Q('cari.global', { q: q }, { ttl: 60000 }).then(function (r) {
          if (inp.value.trim() !== q) return;
          var bag = function (j, l, fn) { return l.length ? '<h5>' + j + '</h5>' + l.map(fn).join('') : ''; };
          var html = bag('Warga', r.warga, function (x) { return '<a href="#/warga?rumah=' + esc(x.rumah_id) + '">' + K.avatar(x.nama) + '<span class="teks potong"><b>' + esc(x.nama) + '</b><small class="redup">Blok ' + esc(x.rumah) + '</small></span>' + (x.status !== 'Terverifikasi' ? K.chip(x.status) : '') + '</a>'; }) +
            bag('Rumah', r.rumah, function (x) { return '<a href="#/warga?rumah=' + esc(x.rumah_id) + '"><span class="ikon-kotak" style="width:40px;height:40px">' + ikon('home') + '</span><span class="teks"><b>Blok ' + esc(x.label) + '</b></span>' + K.chip(x.status) + '</a>'; }) +
            bag('Tagihan', r.tagihan, function (x) { return '<a href="#/keuangan?tab=tagihan&q=' + encodeURIComponent(x.rumah) + '"><span class="ikon-kotak" style="width:40px;height:40px">' + ikon('receipt') + '</span><span class="teks potong"><b>' + esc(x.nama) + '</b><small class="redup">Blok ' + esc(x.rumah) + ' · ' + fmt.rp(x.nominal) + '</small></span>' + K.chip(x.status) + '</a>'; });
          hasil.innerHTML = html || '<div class="kosong" style="padding:18px">Tidak ada hasil untuk "' + esc(q) + '"</div>'; hasil.hidden = false; fokus = -1;
        }, function () { });
      }, 220);
      inp.addEventListener('input', jalankan);
      inp.addEventListener('keydown', function (e) {
        var l = $$('a', hasil); if (!l.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); fokus = (fokus + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach(function (a, i) { a.classList.toggle('fokus', i === fokus); }); }
        if (e.key === 'Enter' && fokus >= 0) { l[fokus].click(); }
        if (e.key === 'Escape') { hasil.hidden = true; inp.blur(); }
      });
      document.addEventListener('click', function (e) { if (!w.contains(e.target) || e.target.closest('.hasil-cari a')) { hasil.hidden = true; if (e.target.closest('.hasil-cari a')) inp.value = ''; } });
    },
    dialogNotif: function () {
      var l = (Sesi.boot && Sesi.boot.notif) || [];
      var d = UI.dialog({ judul: 'Notifikasi', sub: l.length ? l.length + ' hal perlu perhatian' : 'Semua beres', ukuran: 'sempit',
        isi: l.length ? '<div class="daftar">' + l.map(function (n) { return '<a class="item" href="#/' + esc(n.ke) + '" data-tutup><span class="ikon-kotak ' + (n.nada === 'danger' ? 'bahaya' : n.nada === 'warn' ? 'warn' : '') + '">' + ikon(n.ikon) + '</span><span class="teks"><b style="font-weight:500">' + esc(n.judul) + '</b>' + (n.waktu ? '<small>' + fmt.relatif(n.waktu) + '</small>' : '') + '</span>' + ikon('chev-right', 'k') + '</a>'; }).join('') + '</div>' : K.kosong('bell', 'Tidak ada notifikasi', 'Kami akan memberi tahu bila ada tagihan, verifikasi, atau laporan baru.') });
      $$('[data-tutup]', d.el).forEach(function (a) { a.addEventListener('click', function () { d.tutup(); }); });
    },
    menuProfil: function () {
      var me = Sesi.me, b = Sesi.boot;
      var d = UI.dialog({ judul: me.nama, sub: me.peranLabel + (b.perumahan ? ' · ' + b.perumahan.nama : ''), ukuran: 'sempit',
        isi: '<div class="daftar"><a class="item" href="#/akun" data-tutup><span class="ikon-kotak netral">' + ikon('user') + '</span><span class="teks"><b>Akun saya</b><small>Profil, ganti sandi, keluar dari perangkat lain</small></span></a>' +
          (Sesi.boleh(['admin', 'superadmin']) ? '<a class="item" href="#/pengaturan" data-tutup><span class="ikon-kotak netral">' + ikon('settings') + '</span><span class="teks"><b>Pengaturan</b><small>Profil perumahan, pengguna, template WA</small></span></a>' : '') +
          '<a class="item" href="#/bantuan" data-tutup><span class="ikon-kotak netral">' + ikon('help') + '</span><span class="teks"><b>Bantuan</b></span></a>' +
          '<button class="item" type="button" data-pasang><span class="ikon-kotak netral">' + ikon('phone') + '</span><span class="teks"><b>Pasang di HP</b><small>Buka seperti aplikasi dari layar utama</small></span></button>' +
          '<button class="item" type="button" data-keluar><span class="ikon-kotak bahaya">' + ikon('logout') + '</span><span class="teks"><b class="merah">Keluar</b></span></button></div>' });
      $$('[data-tutup],[data-pasang],[data-keluar]', d.el).forEach(function (a) { a.addEventListener('click', function () { d.tutup(); }); });
    },
    menuHp: function () {
      var b = Sesi.boot, badge = b.badge || {};
      var d = UI.dialog({ judul: 'Menu', ukuran: 'sempit', isi: '<div class="daftar">' + b.menu.map(function (m) { return '<a class="item" href="#/' + m.id + '" data-tutup><span class="ikon-kotak netral">' + ikon(m.ikon) + '</span><span class="teks"><b>' + esc(m.label) + '</b></span>' + (badge[m.id] ? '<span class="lencana">' + badge[m.id] + '</span>' : ikon('chev-right', 'k')) + '</a>'; }).join('') + '<button class="item" type="button" data-keluar><span class="ikon-kotak bahaya">' + ikon('logout') + '</span><span class="teks"><b class="merah">Keluar</b></span></button></div>' });
      $$('[data-tutup],[data-keluar]', d.el).forEach(function (a) { a.addEventListener('click', function () { d.tutup(); }); });
    },
    keluar: function () { UI.konfirmasi('Keluar dari ' + NAMA_APP + '?', 'Anda perlu masuk kembali untuk mengakses data.', { ya: 'Keluar' }).then(function (y) { if (!y) return; Sesi.hapus(); history.replaceState(null, '', '#/'); App.layarMasuk(); }); },
    pasangPwa: function () {
      if (pasangPrompt) { pasangPrompt.prompt(); pasangPrompt.userChoice.then(function (c) { if (c.outcome === 'accepted') UI.toast('WargaHuma terpasang di layar utama.'); pasangPrompt = null; }); return; }
      var ios = /iphone|ipad|ipod/i.test(navigator.userAgent), sudah = G.matchMedia && G.matchMedia('(display-mode: standalone)').matches;
      UI.dialog({ judul: sudah ? 'Sudah terpasang' : 'Pasang ' + NAMA_APP + ' di HP', ukuran: 'sempit', isi: sudah ? '<p class="redup">Anda sedang membuka ' + NAMA_APP + ' sebagai aplikasi.</p>' : '<div class="tumpuk"><div class="catatan">' + ikon('phone') + '<span>' + (ios ? 'Di Safari: ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) → <b>Tambahkan ke Layar Utama</b> → <b>Tambah</b>.' : 'Di Chrome Android: ketuk menu <b>⋮</b> → <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.') + '</span></div><p class="redup kecil">Ikon ' + NAMA_APP + ' akan muncul di layar HP dan terbuka layar penuh seperti aplikasi biasa.</p></div>' });
    }
  };

  /* ---------------- PWA & service worker ---------------- */
  G.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pasangPrompt = e; });
  function daftarSW() {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:' || G.self !== G.top) return;
    try { navigator.serviceWorker.register('./sw.js').catch(function () { }); } catch (e) { }
  }

  /* ---------------- Polling adaptif (hanya saat tab terlihat) ---------------- */
  var aktifTerakhir = Date.now();
  ['pointerdown', 'keydown', 'scroll'].forEach(function (ev) { G.addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
  (function cek() {
    var jeda = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
    setTimeout(function () {
      if (document.visibilityState === 'visible' && Sesi.token && Sesi.boot && $('.shell')) {
        API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b) !== hashData(Sesi.boot)) { Sesi.terapkanBoot(b); App.perbaruiShell(); } }).catch(function () { });
      }
      cek();
    }, jeda);
  })();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Sesi.token) API.hangatkan('kembali'); });
  G.addEventListener('hashchange', function () { if (!Sesi.boot) { var r = Router.parse(); if (r.id === 'cek') App.layarCek(r.q.k); return; } if (Router.parse().id === 'cek') { App.layarCek(Router.parse().q.k); return; } if (!$('.shell')) App.pasangShell(); Router.tampilkan(); });
  G.addEventListener('online', function () { document.documentElement.classList.remove('luring'); });
  G.App = App;
  document.addEventListener('DOMContentLoaded', App.mulai);
})(window);
