/* WargaHub — Halaman Pengaturan: profil perumahan, pengguna & peran, template WhatsApp,
   integrasi (Script Properties, tersamar), audit log, daftar perumahan (Super Admin) */
(function (G) {
  'use strict';
  var sa = function () { return Sesi.peran() === 'superadmin'; };
  /* Super Admin tanpa perumahan aktif (database baru): bagian yang butuh perumahan disembunyikan,
     halaman langsung membuka Daftar Perumahan agar perumahan pertama bisa dibuat. */
  var tanpaPerumahan = function () { return sa() && !(Sesi.boot && Sesi.boot.perumahan); };
  var awal = function () { return tanpaPerumahan() ? 'tenant' : 'profil'; };
  function pilihBagian(b) { return bagian().some(function (x) { return x.id === b; }) ? b : awal(); }
  function bagian() {
    if (tanpaPerumahan()) return [{ id: 'tenant', label: 'Daftar Perumahan', ikon: 'grid' }, { id: 'integrasi', label: 'Integrasi & Rahasia', ikon: 'key' }];
    var b = [{ id: 'profil', label: 'Profil Perumahan', ikon: 'building' }, { id: 'pengguna', label: 'Pengguna & Peran', ikon: 'users' }, { id: 'template', label: 'Template WhatsApp', ikon: 'chat' }, { id: 'audit', label: 'Audit Log', ikon: 'history' }];
    if (sa()) b.push({ id: 'integrasi', label: 'Integrasi & Rahasia', ikon: 'key' }, { id: 'tenant', label: 'Daftar Perumahan', ikon: 'grid' });
    return b;
  }
  function muatBagian(id) { return { profil: [['set.perumahan', {}]], pengguna: [['pengguna.list', {}]], template: [['wa.template.list', {}]], audit: [['audit.list', {}]], integrasi: [['rahasia.status', {}]], tenant: [['tenant.list', {}]] }[id] || []; }
  Router.daftar('pengaturan', {
    judul: 'Pengaturan', kerangka: 'kartu',
    izin: function () { return Sesi.boleh(['admin', 'superadmin']); },
    muat: function (q, st) { return muatBagian(pilihBagian(q.b || (st && st.b) || awal())); },
    render: function (ctx) {
      var st = ctx.st, b = st.b = pilihBagian(ctx.q.b || st.b || awal());
      return Promise.all(muatBagian(b).map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = K.kepala('Pengaturan', 'Konfigurasi profil perumahan, hak akses, template WA' + (sa() ? ', integrasi, dan multi-tenant.' : '.')) +
          '<div class="pengaturan"><nav class="kartu">' + bagian().map(function (x) { return '<a href="#/pengaturan?b=' + x.id + '" class="' + (x.id === b ? 'aktif' : '') + '">' + ikon(x.ikon) + '<span>' + x.label + '</span></a>'; }).join('') + '</nav><div id="isi-set"></div></div>';
        ({ profil: profil, pengguna: pengguna, template: template, audit: audit, integrasi: integrasi, tenant: tenant })[b](ctx, st, h[0]);
        pasangFilter(ctx, st);
      });
    }
  });

  function profil(ctx, st, p) {
    var w = $('#isi-set', ctx.el);
    w.innerHTML = '<form class="kartu tumpuk lega" id="f-profil"><div class="kartu-judul" style="margin:0"><div><h3 style="font-size:20px">Profil Perumahan</h3><small>Identitas lingkungan dan rekening resmi untuk tagihan iuran warga.</small></div>' + K.chip(p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif') + '</div>' +
      '<div class="baris" style="gap:16px"><span class="logo-tanda" style="width:76px;height:76px;border-radius:50%">' + (p.logo_url ? '<img alt="Logo" src="' + esc(p.logo_url) + '" style="border-radius:50%">' : ikon('logo', 'b')) + '</span><div class="tumpuk" style="gap:6px"><b>Logo perumahan</b><span class="redup kecil">PNG/JPG maks 2 MB. Tampil di aplikasi & kwitansi.</span><span class="baris"><label class="btn kecil">' + ikon('upload', 'k') + ' Ganti logo<input type="file" accept="image/*" hidden name="logo"></label>' + (p.logo_url ? '<button class="btn kecil hantu merah" type="button" data-aksi="hapus-logo">Hapus</button>' : '') + '</span></div></div>' +
      '<div class="form-grid">' + K.isian({ nama: 'nama', label: 'Nama perumahan', nilai: p.nama, wajib: true }) + K.isian({ nama: 'rt_rw', label: 'RT / RW', nilai: p.rt_rw, placeholder: 'RT 05 / RW 02' }) + K.isian({ nama: 'alamat', label: 'Alamat', nilai: p.alamat, jenis: 'textarea', penuh: true }) + K.isian({ nama: 'kota', label: 'Kota/Kabupaten', nilai: p.kota }) +
      K.isian({ nama: 'rekening_bank', label: 'Bank', nilai: p.rekening_bank, placeholder: 'Bank Mandiri' }) + K.isian({ nama: 'no_rekening', label: 'No. rekening', nilai: p.no_rekening }) + K.isian({ nama: 'atas_nama', label: 'Atas nama', nilai: p.atas_nama }) +
      K.isian({ nama: 'jatuh_tempo_hari', label: 'Jatuh tempo (tanggal)', jenis: 'number', nilai: p.jatuh_tempo_hari || 10, attr: 'min="1" max="28"', bantu: 'Tanggal jatuh tempo setiap bulan (1–28)' }) + K.isian({ nama: 'target_kepatuhan', label: 'Target kepatuhan (%)', jenis: 'number', nilai: p.target_kepatuhan || 90, attr: 'min="1" max="100"' }) + '</div>' +
      '<div class="baris" style="justify-content:flex-end"><button class="btn utama" type="submit">' + ikon('check') + ' Simpan Perubahan</button></div></form>';
    var f = $('#f-profil', w), logo = null;
    $('[name=logo]', f).onchange = function () { kompres(this.files[0], { maksPx: 512, maksMB: 2, mutu: 0.85 }).then(function (b) { logo = b; $('.logo-tanda', f).innerHTML = '<img alt="Logo" src="' + b.dataUrl + '" style="border-radius:50%">'; }, UI.galat); };
    ctx.aksi('hapus-logo', function () { T('set.perumahanSimpan', { nama: p.nama, hapusLogo: true }).then(function () { UI.toast('Logo dihapus.'); Sesi.muatBoot().then(function () { App.pasangShell(); Router.tampilkan(); }); }, UI.galat); });
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = ambilForm(f), btn = $('[type=submit]', f); delete v.logo; if (logo) v.logo = logo; setSibuk(btn, true); T('set.perumahanSimpan', v).then(function () { UI.toast('Profil perumahan disimpan.'); return Sesi.muatBoot(); }).then(function () { App.pasangShell(); Router.tampilkan(); }, function (er) { setSibuk(btn, false); tandaiGalat(f, er); }); });
  }

  function pengguna(ctx, st, rows) {
    var w = $('#isi-set', ctx.el), q = String(st.q || '').toLowerCase();
    var data = rows.filter(function (u) { return (!st.peran || u.peran === st.peran) && (!q || (u.nama + ' ' + u.login + ' ' + u.rumah).toLowerCase().indexOf(q) >= 0); });
    var warna = { admin: 'gelap', bendahara: 'gelap', sekretaris: 'ok', petugas: 'info', warga: 'garis' };
    w.innerHTML = '<div class="kartu tanpa-pad"><div class="alat-tabel"><div><b style="font-size:17px">Pengguna & Peran</b><div class="redup kecil">Hak akses pengurus dan warga. Perubahan peran langsung mengakhiri sesi pengguna tersebut.</div></div><button class="btn kecil utama dorong" data-aksi="tambah">' + ikon('user-plus', 'k') + ' Tambah Pengguna</button></div>' +
      '<div class="alat-tabel">' + K.pilih('peran', [{ v: '', l: 'Semua peran' }, { v: 'admin', l: 'Admin' }, { v: 'bendahara', l: 'Bendahara' }, { v: 'sekretaris', l: 'Sekretaris' }, { v: 'petugas', l: 'Petugas' }, { v: 'warga', l: 'Warga' }], st.peran || '', { attr: 'data-filter' }) + '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari nama, login, rumah" value="' + esc(st.q || '') + '"></div></div>' +
      K.tabel({ kolom: [
        { label: 'Pengguna', nilai: function (u) { return '<span class="baris">' + K.avatar(u.nama) + '<span><b>' + esc(u.nama) + '</b><br><small class="redup">' + esc(u.login) + '</small></span></span>'; } },
        { label: 'Blok / Unit', nilai: function (u) { return u.rumah ? 'Blok ' + esc(u.rumah) : '<span class="redup">—</span>'; }, hp: 'sembunyi' },
        { label: 'Peran', nilai: function (u) { return '<span class="chip ' + (warna[u.peran] || '') + '">' + esc(u.peranLabel) + '</span>'; } },
        { label: 'Masuk terakhir', nilai: function (u) { return '<small class="redup">' + (u.login_terakhir ? fmt.relatif(u.login_terakhir) : 'belum pernah') + '</small>'; }, hp: 'sembunyi' },
        { label: 'Status', nilai: function (u) { return u.menunggu ? K.chip('Menunggu') : K.chip(u.aktif ? 'Aktif' : 'Nonaktif'); } },
        { label: '', kanan: true, nilai: function (u) { return '<button class="btn kecil hantu" data-aksi="ubah" data-id="' + esc(u.user_id) + '" aria-label="Ubah">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu" data-aksi="reset" data-id="' + esc(u.user_id) + '" title="Reset sandi" aria-label="Reset sandi">' + ikon('key', 'k') + '</button>'; } }
      ], rows: data, st: st, per: 15, kartuHp: true, kosong: 'Tidak ada pengguna', ikonKosong: 'users' }) + '</div>';
    var cari = function (id) { return rows.filter(function (u) { return u.user_id === id; })[0]; };
    var form = function (u) {
      u = u || { aktif: true, peran: 'warga' };
      Q('warga.list', { status: 'Aktif' }).then(function (wl) {
        UI.dialog({ judul: u.user_id ? 'Ubah pengguna' : 'Tambah pengguna', isi: '<form><div class="form-grid">' + K.isian({ nama: 'nama', label: 'Nama', nilai: u.nama, wajib: true }) + K.isian({ nama: 'login', label: 'Login (no. WA atau email)', nilai: u.login, wajib: true }) +
          K.isian({ nama: 'peran', label: 'Peran', jenis: 'select', opsi: [{ v: 'admin', l: 'Admin Perumahan' }, { v: 'bendahara', l: 'Bendahara' }, { v: 'sekretaris', l: 'Sekretaris' }, { v: 'petugas', l: 'Petugas (keamanan/kebersihan)' }, { v: 'warga', l: 'Warga' }], nilai: u.peran }) +
          K.isian({ nama: 'warga_id', label: 'Terhubung ke data warga', jenis: 'select', opsi: [{ v: '', l: '— tidak terhubung —' }].concat(wl.warga.map(function (x) { return { v: x.warga_id, l: x.nama + ' · ' + x.rumah }; })), nilai: u.warga_id, bantu: 'Wajib untuk warga agar dapat melihat tagihan rumahnya' }) +
          K.isian({ nama: 'sandi', label: u.user_id ? 'Sandi baru (kosongkan bila tidak diganti)' : 'Sandi awal', jenis: 'text', wajib: !u.user_id, bantu: 'Minimal 8 karakter' }) + '<div class="isian">' + K.cek('aktif', 'Akun aktif', u.aktif) + '</div></div>' +
          '<div class="catatan info" style="margin-top:12px">' + ikon('shield') + '<span>Sandi disimpan sebagai hash + salt + pepper; tidak ada yang bisa membacanya, termasuk admin.</span></div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
          kirim: function (v) { v.user_id = u.user_id || ''; return T('pengguna.simpan', v).then(function () { UI.toast('Pengguna disimpan.'); Router.muatUlang(); }); } });
      }, UI.galat);
    };
    ctx.aksi('tambah', function () { form(); });
    ctx.aksi('ubah', function (t) { form(cari(t.getAttribute('data-id'))); });
    ctx.aksi('reset', function (t) { var u = cari(t.getAttribute('data-id')); UI.konfirmasi('Reset sandi ' + esc(u.nama) + '?', 'Sandi sementara dibuat acak dan hanya tampil sekali. Semua sesi pengguna ini berakhir.', { ya: 'Reset sandi' }).then(function (y) { if (y) T('pengguna.resetSandi', { user_id: u.user_id }).then(function (r) { UI.dialog({ judul: 'Sandi sementara', ukuran: 'sempit', isi: '<div class="tumpuk"><div class="rekening"><span style="opacity:.8;font-size:13px">' + esc(u.nama) + ' · ' + esc(u.login) + '</span><div class="no angka">' + esc(r.sandi) + '</div></div><p class="redup kecil">' + esc(r.pesan) + '</p><button class="btn" data-salin>' + ikon('copy') + ' Salin sandi</button></div>' }); $('[data-salin]').onclick = function () { salin(r.sandi); }; }, UI.galat); }); });
  }

  function template(ctx, st, rows) {
    var w = $('#isi-set', ctx.el);
    w.innerHTML = '<div class="kartu tumpuk lega"><div><h3 style="font-size:20px">Template WhatsApp</h3><p class="redup">Teks pesan otomatis per kejadian. Variabel dalam kurung kurawal diganti otomatis: {nama} {blok} {nominal} {periode} {jatuh_tempo} {kwitansi} {alasan} {judul} {isi} {kategori} {berlaku} {status} {catatan} {kode} {perumahan} {link}. Gunakan *teks* untuk huruf tebal.</p></div>' +
      rows.map(function (t) { return '<form class="kartu rapat tumpuk" data-kejadian="' + esc(t.kejadian) + '"><div class="baris antara wrap"><b>' + esc(t.label) + '</b><label class="cek" style="min-height:0"><input type="checkbox" name="aktif"' + (t.aktif ? ' checked' : '') + '> Aktif</label></div><div class="isian"><textarea name="isi_template" rows="4" aria-label="Isi template ' + esc(t.label) + '">' + esc(t.isi_template) + '</textarea></div><div class="baris" style="justify-content:flex-end;gap:8px"><button class="btn kecil hantu" type="button" data-bawaan>Kembalikan bawaan</button><button class="btn kecil utama" type="submit">Simpan</button></div></form>'; }).join('') + '</div>';
    $$('form[data-kejadian]', w).forEach(function (f) {
      var t = rows.filter(function (x) { return x.kejadian === f.getAttribute('data-kejadian'); })[0];
      $('[data-bawaan]', f).onclick = function () { $('textarea', f).value = t.bawaan; };
      f.addEventListener('submit', function (e) { e.preventDefault(); var v = ambilForm(f), btn = $('[type=submit]', f); v.kejadian = t.kejadian; setSibuk(btn, true); T('wa.template.simpan', v).then(function (r) { setSibuk(btn, false); UI.toast(r.pesan); }, function (er) { setSibuk(btn, false); UI.galat(er); }); });
    });
  }

  function audit(ctx, st, rows) {
    var w = $('#isi-set', ctx.el), q = String(st.q || '').toLowerCase(), ent = [];
    rows.forEach(function (a) { if (ent.indexOf(a.entitas) < 0) ent.push(a.entitas); });
    var data = rows.filter(function (a) { return (!st.entitas || a.entitas === st.entitas) && (!q || (a.aksi + ' ' + a.nama_user + ' ' + a.data_baru + ' ' + a.entitas_id).toLowerCase().indexOf(q) >= 0); });
    var kol = [
      { label: 'Waktu', nilai: function (a) { return '<small class="redup">' + fmt.tglJam(a.waktu) + '</small>'; }, ekspor: function (a) { return a.waktu; } },
      { label: 'Pengguna', nilai: function (a) { return '<span class="baris">' + K.avatar(a.nama_user) + esc(a.nama_user) + '</span>'; }, ekspor: function (a) { return a.nama_user; } },
      { label: 'Aksi', nilai: function (a) { return '<span class="chip ' + (/HAPUS|TOLAK|BATAL|RESET/.test(a.aksi) ? 'tolak' : /SETUJUI|TAMBAH|TERBIT|CATAT/.test(a.aksi) ? 'ok' : 'garis') + '">' + esc(a.aksi.replace(/_/g, ' ').toLowerCase()) + '</span>'; }, ekspor: function (a) { return a.aksi; } },
      { label: 'Data', nilai: function (a) { return '<small class="redup">' + esc(a.entitas) + ' ' + esc(a.entitas_id) + '</small>' + (a.data_baru ? '<br><code style="font-size:11.5px;word-break:break-all">' + esc(String(a.data_baru).slice(0, 160)) + '</code>' : ''); }, ekspor: function (a) { return a.entitas + ' ' + a.entitas_id + ' ' + a.data_baru; }, hp: 'sembunyi', bobot: 3 }
    ];
    w.innerHTML = '<div class="kartu tanpa-pad"><div class="alat-tabel"><div><b style="font-size:17px">Audit Log</b><div class="redup kecil">Perubahan data keuangan, peran, dan verifikasi (300 terbaru). Rahasia otomatis disamarkan.</div></div><span class="dorong baris">' + K.tombolUnduh() + '</span></div><div class="alat-tabel">' + K.pilih('entitas', [{ v: '', l: 'Semua entitas' }].concat(ent.sort()), st.entitas || '', { attr: 'data-filter' }) + '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari aksi, pengguna, data" value="' + esc(st.q || '') + '"></div></div>' + K.tabel({ kolom: kol, rows: data, st: st, per: 20, kartuHp: true, kosong: 'Belum ada catatan', ikonKosong: 'history' }) + '</div>';
    ctx.aksi('unduh-xlsx', function () { eksporTabel('xlsx', { nama: 'audit-log', judul: 'Audit Log', kolom: kol, rows: data }); });
    ctx.aksi('unduh-pdf', function () { eksporTabel('pdf', { nama: 'audit-log', judul: 'Audit Log', kolom: kol, rows: data }); });
  }

  function integrasi(ctx, st, rows) {
    var w = $('#isi-set', ctx.el);
    w.innerHTML = '<div class="kartu tumpuk lega"><div><h3 style="font-size:20px">Integrasi & Rahasia</h3><p class="redup">Disimpan di <b>Script Properties</b> Apps Script — tidak pernah di Sheets, kode, atau peramban. Token hanya ditampilkan tersamar. Kosongkan isian = tidak berubah; ketik <code>__HAPUS__</code> untuk menghapus.</p></div>' +
      rows.map(function (r) { return '<form class="kartu rapat tumpuk" data-kunci="' + esc(r.kunci) + '"><div class="baris antara wrap"><span><b class="angka">' + esc(r.kunci) + '</b><br><small class="redup">' + esc(r.label) + '</small></span>' + (r.ada ? '<span class="chip ok">' + ikon('lock', 'k') + ' ' + esc(r.nilai || 'terisi') + '</span>' : '<span class="chip garis">kosong</span>') + '</div><div class="baris">' + (r.kunci === 'WA_PROVIDER' ? K.pilih('nilai', [{ v: '', l: '— tidak diubah —' }, { v: 'fonnte', l: 'Fonnte' }, { v: 'cloud', l: 'WhatsApp Cloud API' }, { v: 'mati', l: 'Matikan pengiriman' }], '') : '<input class="input" name="nilai" type="' + (r.kunci === 'WA_TOKEN' ? 'password' : 'text') + '" autocomplete="off" placeholder="' + (r.ada ? 'Isi untuk mengganti' : 'Belum diisi') + '" style="flex:1">') + '<button class="btn kecil utama" type="submit">Simpan</button></div></form>'; }).join('') +
      '<form class="kartu rapat baris wrap" id="f-tes"><span class="teks"><b>Tes kirim WhatsApp</b><br><small class="redup">Pesan tes masuk antrean dan diproses dalam ±1 menit.</small></span><input class="input" name="no" placeholder="08xxxxxxxxxx" style="max-width:220px"><button class="btn kecil" type="submit">' + ikon('send', 'k') + ' Kirim tes</button></form>' +
      '<div class="catatan info">' + ikon('info') + '<span>Rahasia sistem (SESSION_SECRET, QR_SECRET, PEPPER) dibuat otomatis saat setup dan tidak dapat diubah dari sini. Untuk mengakhiri semua sesi, jalankan <code>rotasiSecretSesi()</code> di editor Apps Script.</span></div></div>';
    $$('form[data-kunci]', w).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); var v = ambilForm(f), btn = $('[type=submit]', f); setSibuk(btn, true); T('rahasia.simpan', { kunci: f.getAttribute('data-kunci'), nilai: v.nilai }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }, function (er) { setSibuk(btn, false); UI.galat(er); }); }); });
    $('#f-tes', w).addEventListener('submit', function (e) { e.preventDefault(); var btn = $('[type=submit]', this); setSibuk(btn, true); T('wa.tes', ambilForm(this)).then(function (r) { setSibuk(btn, false); UI.toast(r.pesan); }, function (er) { setSibuk(btn, false); UI.galat(er); }); });
  }

  function tenant(ctx, st, rows) {
    var w = $('#isi-set', ctx.el);
    w.innerHTML = '<div class="kartu tanpa-pad"><div class="alat-tabel"><div><b style="font-size:17px">Daftar Perumahan</b><div class="redup kecil">Satu aplikasi melayani banyak perumahan (multi-tenant). Data antar-perumahan terpisah oleh housing_id.</div></div><button class="btn kecil utama dorong" data-aksi="tenant-baru">' + ikon('plus', 'k') + ' Perumahan</button></div>' +
      K.tabel({ kolom: [
        { label: 'Perumahan', nilai: function (t) { return '<b>' + esc(t.nama) + '</b><br><small class="redup">' + esc([t.rt_rw, t.kota].filter(Boolean).join(' · ')) + ' · ' + esc(t.housing_id) + '</small>'; } },
        { label: 'Rumah', kanan: true, nilai: function (t) { return fmt.angka(t.rumah); } },
        { label: 'Warga aktif', kanan: true, nilai: function (t) { return fmt.angka(t.warga); }, hp: 'sembunyi' },
        { label: 'Saldo kas', kanan: true, nilai: function (t) { return '<span class="angka">' + fmt.rp(t.saldo) + '</span>'; }, hp: 'sembunyi' },
        { label: 'Status', nilai: function (t) { return K.chip(t.status); } },
        { label: '', kanan: true, nilai: function (t) { return '<button class="btn kecil" data-aksi="masuk-tenant" data-id="' + esc(t.housing_id) + '">Kelola</button><button class="btn kecil hantu" data-aksi="ubah-tenant" data-id="' + esc(t.housing_id) + '">' + ikon('edit', 'k') + '</button>'; } }
      ], rows: rows, st: st, per: 20, kartuHp: true }) + '</div>';
    var form = function (t) {
      t = t || {};
      UI.dialog({ judul: t.housing_id ? 'Ubah perumahan' : 'Daftarkan perumahan baru', sub: t.housing_id ? '' : 'Folder Drive, template WA, dan akun admin dibuat otomatis.', isi: '<form><div class="form-grid">' + K.isian({ nama: 'nama', label: 'Nama perumahan', nilai: t.nama, wajib: true, penuh: true }) + K.isian({ nama: 'rt_rw', label: 'RT / RW', nilai: t.rt_rw }) + K.isian({ nama: 'kota', label: 'Kota', nilai: t.kota }) + K.isian({ nama: 'alamat', label: 'Alamat', nilai: t.alamat, penuh: true }) +
        (t.housing_id ? K.isian({ nama: 'status', label: 'Status', jenis: 'select', opsi: ['Aktif', 'Nonaktif'], nilai: t.status }) : '<div class="penuh"><b>Akun Admin perumahan</b></div>' + K.isian({ nama: 'admin_nama', label: 'Nama admin', wajib: true }) + K.isian({ nama: 'admin_login', label: 'Login admin (no. WA / email)', wajib: true }) + K.isian({ nama: 'admin_sandi', label: 'Sandi awal admin', wajib: true, bantu: 'Minimal 8 karakter' })) + '</div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
        kirim: function (v) { v.housing_id = t.housing_id || ''; return T('tenant.simpan', v).then(function () { UI.toast('Perumahan disimpan.'); return Sesi.muatBoot(); }).then(function () { App.pasangShell(); Router.tampilkan(); }); } });
    };
    ctx.aksi('tenant-baru', function () { form(); });
    ctx.aksi('ubah-tenant', function (t) { form(rows.filter(function (x) { return x.housing_id === t.getAttribute('data-id'); })[0]); });
    ctx.aksi('masuk-tenant', function (t) { Sesi.gantiTenant(t.getAttribute('data-id')).then(function () { App.pasangShell(); Router.ke('dashboard'); UI.toast('Beralih ke ' + Sesi.boot.perumahan.nama); }, UI.galat); });
  }
})(window);
