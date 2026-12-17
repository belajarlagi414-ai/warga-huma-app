/* WargaHuma v1.1 — Halaman tambahan:
   - Berita & Dokumentasi: kabar dan dokumentasi kegiatan warga (galeri foto, tautan ke kegiatan)
   - Daftar Warga Kolektif: daftarkan banyak warga sekaligus (sandi awal 12345678, wajib diganti saat masuk) */
(function (G) {
  'use strict';
  var WH = G.WH = G.WH || {};
  var penulis = function () { return Sesi.boleh(['superadmin', 'admin', 'sekretaris']); };
  var WARNA_KAT = { 'Berita Warga': ['#1B6B3F', '#0F3D24'], 'Dokumentasi Kegiatan': ['#2E8B57', '#14532D'], Prestasi: ['#D9822B', '#8A4B12'], 'Info Lingkungan': ['#3B6EA8', '#1E3A5F'], 'Sosial & Duka': ['#6B7280', '#374151'] };
  function gambarBesar(f) { var u = /^data:/.test(f.url) ? f.url : String(f.thumb || f.url).replace(/sz=w\d+/, 'sz=w2000'); return { url: u, dataUrl: u, tipe: 'image/jpeg' }; }

  /* ====================================================================
     BERITA & DOKUMENTASI
     ==================================================================== */
  Router.daftar('berita', {
    judul: 'Berita & Dokumentasi', kerangka: 'kartu',
    muat: function () { return [['berita.list', {}]]; },
    fab: function () { return penulis() ? { ikon: 'plus', label: 'Tulis berita', aksi: function () { WH.formBerita(); } } : null; },
    render: function (ctx) {
      var st = ctx.st;
      return Q('berita.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var q = String(st.q || '').toLowerCase(), kat = st.kat || '';
        var rows = d.rows.filter(function (x) { return (!kat || x.kategori === kat) && (!q || (x.judul + ' ' + x.ringkasan).toLowerCase().indexOf(q) >= 0); });
        var utama = rows[0], sisa = rows.slice(1);
        var kartu = function (x) {
          var wn = WARNA_KAT[x.kategori] || WARNA_KAT['Berita Warga'];
          return '<button class="kartu-media kartu-berita" data-aksi="baca" data-id="' + esc(x.berita_id) + '"><div class="media" style="background:linear-gradient(135deg,' + wn[0] + ',' + wn[1] + ')">' + (x.sampul ? '<img loading="lazy" alt="" src="' + esc(x.sampul) + '">' : ikon('news', 'b')) + '<span class="chip">' + esc(x.kategori) + '</span>' + (x.status === 'Draf' ? '<span class="chip gelap" style="left:auto;right:12px">Draf</span>' : x.disematkan ? '<span class="chip gelap" style="left:auto;right:12px">' + ikon('pushpin', 'k') + ' Disematkan</span>' : '') + '</div>' +
            '<div class="isi"><b class="judul-berita">' + esc(x.judul) + '</b><span class="redup kecil ringkas-berita">' + esc(x.ringkasan) + '</span><span class="baris wrap kecil redup" style="gap:10px">' + ikon('calendar', 'k') + fmt.tgl(x.tanggal) + (x.jumlah_foto ? '<span>' + ikon('image', 'k') + ' ' + x.jumlah_foto + ' foto</span>' : '') + (x.kegiatan ? '<span>' + ikon('folder', 'k') + ' ' + esc(x.kegiatan.judul) + '</span>' : '') + '</span></div></button>';
        };
        var html = K.kepala('Berita & Dokumentasi', 'Kabar terbaru dan dokumentasi kegiatan warga ' + ((Sesi.boot.perumahan && Sesi.boot.perumahan.nama) || ''), penulis() ? '<button class="btn utama" data-aksi="tulis">' + ikon('plus') + ' Tulis Berita</button>' : '') +
          '<div class="baris antara wrap" style="margin-bottom:16px"><div class="tab-kapsul">' + [{ v: '', l: 'Semua', n: d.rows.length }].concat(d.kategori.map(function (k) { return { v: k, l: k, n: d.hitung[k] || 0 }; })).filter(function (k) { return !k.v || k.n; }).map(function (k) { return '<button class="' + (kat === k.v ? 'aktif' : '') + '" data-aksi="kat" data-v="' + esc(k.v) + '" style="min-height:38px;padding:0 14px">' + esc(k.l) + (k.n ? ' <span class="redup kecil">' + k.n + '</span>' : '') + '</button>'; }).join('') + '</div>' +
          '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari berita" value="' + esc(st.q || '') + '"></div></div>';
        if (!rows.length) html += '<div class="kartu">' + K.kosong('news', 'Belum ada berita', penulis() ? 'Bagikan kabar dan foto kegiatan warga pertama Anda.' : 'Pengurus akan membagikan kabar kegiatan warga di sini.', penulis() ? '<button class="btn utama" data-aksi="tulis">' + ikon('plus') + ' Tulis Berita</button>' : '') + '</div>';
        else {
          var wn = WARNA_KAT[utama.kategori] || WARNA_KAT['Berita Warga'];
          html += '<button class="kartu berita-utama" data-aksi="baca" data-id="' + esc(utama.berita_id) + '"><div class="media" style="background:linear-gradient(135deg,' + wn[0] + ',' + wn[1] + ')">' + (utama.sampul ? '<img alt="" src="' + esc(utama.sampul) + '">' : ikon('news', 'b')) + '</div><div class="isi"><span class="baris wrap" style="gap:6px">' + K.chip('', utama.kategori) + (utama.disematkan ? '<span class="chip gelap">' + ikon('pushpin', 'k') + ' Disematkan</span>' : '') + (utama.status === 'Draf' ? '<span class="chip gelap">Draf</span>' : '') + '</span><h2>' + esc(utama.judul) + '</h2><p class="redup">' + esc(utama.ringkasan) + '</p><span class="redup kecil">' + esc(utama.penulis || '') + ' · ' + fmt.tgl(utama.tanggal) + (utama.jumlah_foto ? ' · ' + utama.jumlah_foto + ' foto' : '') + '</span><span class="btn kecil" style="justify-self:start;margin-top:6px">Baca selengkapnya ' + ikon('arrow-right', 'k') + '</span></div></button>' +
            (sisa.length ? '<div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));margin-top:16px">' + sisa.map(kartu).join('') + '</div>' : '');
        }
        ctx.el.innerHTML = html;
        ctx.aksi('kat', function (t) { st.kat = t.getAttribute('data-v'); Router.tampilkan({ diam: true }); });
        ctx.aksi('baca', function (t) { WH.bacaBerita(t.getAttribute('data-id'), d); });
        ctx.aksi('tulis', function () { WH.formBerita(null, d); });
        pasangFilter(ctx, st);
        if (ctx.q.id) ctx.nanti(function () { WH.bacaBerita(ctx.q.id, d); Router.ganti({}); });
      });
    }
  });

  WH.bacaBerita = function (id, daftar) {
    var d = UI.dialog({ judul: 'Memuat…', ukuran: 'lebar', isi: '<div class="skel" style="height:320px"></div>' });
    Q('berita.detail', { berita_id: id }).then(function (x) {
      $('#dlg-j', d.el).textContent = x.judul;
      $('.dialog-isi', d.el).innerHTML = '<div class="baris wrap" style="margin:-8px 0 14px;gap:8px">' + K.chip('', x.kategori) + (x.status === 'Draf' ? '<span class="chip gelap">Draf</span>' : '') + '<span class="redup kecil">' + esc(x.penulis || '') + ' · ' + fmt.hari(x.tanggal) + '</span></div>' +
        (x.foto.length ? '<div class="galeri-berita">' + x.foto.map(function (f, i) { return '<button class="kartu-media" data-foto="' + i + '"><div class="media"><img loading="lazy" alt="' + esc(f.nama || 'Foto') + '" src="' + esc(f.thumb || f.url) + '"></div></button>'; }).join('') + '</div>' : '') +
        '<div class="isi-berita">' + esc(x.isi) + '</div>' +
        (x.kegiatan ? '<p style="margin-top:16px"><a class="btn kecil" href="#/kegiatan" data-tutup>' + ikon('folder', 'k') + ' Album kegiatan: ' + esc(x.kegiatan.judul) + '</a></p>' : '') +
        (penulis() ? '<div class="baris wrap" style="margin-top:18px;border-top:1px solid var(--border);padding-top:14px"><button class="btn kecil" data-b="ubah">' + ikon('edit', 'k') + ' Ubah</button><button class="btn kecil" data-b="sematkan">' + ikon('pushpin', 'k') + (x.disematkan ? ' Lepas sematan' : ' Sematkan') + '</button><button class="btn kecil bahaya dorong" data-b="hapus">' + ikon('trash', 'k') + ' Hapus</button></div>' : '');
      $$('[data-foto]', d.el).forEach(function (b) { b.onclick = function () { UI.lihatBerkas(gambarBesar(x.foto[+b.getAttribute('data-foto')])); }; });
      $$('[data-tutup]', d.el).forEach(function (a) { a.addEventListener('click', function () { d.tutup(); }); });
      var b = function (n) { return $('[data-b=' + n + ']', d.el); };
      if (b('ubah')) {
        b('ubah').onclick = function () { d.tutup(); WH.formBerita(x, daftar); };
        b('sematkan').onclick = function () { T('berita.sematkan', { berita_id: x.berita_id }).then(function (r) { UI.toast(r.disematkan ? 'Berita disematkan di urutan teratas.' : 'Sematan dilepas.'); d.tutup(); Router.muatUlang(); }, UI.galat); };
        b('hapus').onclick = function () { UI.konfirmasi('Hapus berita?', 'Berita "' + esc(x.judul) + '" tidak lagi tampil. Foto tetap tersimpan di Google Drive.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('berita.hapus', { berita_id: x.berita_id }).then(function (r) { UI.toast(r.pesan); d.tutup(); Router.muatUlang(); }, UI.galat); }); };
      }
    }, function (er) { d.tutup(); UI.galat(er); });
  };

  WH.formBerita = function (x, daftar) {
    x = x || { kategori: 'Dokumentasi Kegiatan', status: 'Terbit', foto: [] };
    var ambilDaftar = daftar ? Promise.resolve(daftar) : Q('berita.list', {});
    ambilDaftar.then(function (dl) {
      var foto = (x.foto || []).slice(), sampulLama = 0;
      foto.forEach(function (f, i) { if ((f.thumb || f.url) === x.sampul) sampulLama = i; });
      var d = UI.dialog({ judul: x.berita_id ? 'Ubah berita' : 'Tulis berita', sub: 'Foto dikompres otomatis (maks 1600 px) dan disimpan di Google Drive sebagai tautan baca-saja.', ukuran: 'lebar',
        isi: '<form><div class="form-grid">' + K.isian({ nama: 'judul', label: 'Judul', nilai: x.judul, wajib: true, penuh: true, placeholder: 'Mis. Kerja Bakti Bersihkan Saluran Blok A–C' }) +
          K.isian({ nama: 'kategori', label: 'Kategori', jenis: 'select', opsi: dl.kategori, nilai: x.kategori }) +
          K.isian({ nama: 'kegiatan_id', label: 'Tautkan ke kegiatan (opsional)', jenis: 'select', opsi: [{ v: '', l: '— Tidak ditautkan —' }].concat((dl.kegiatan || []).map(function (k) { return { v: k.kegiatan_id, l: fmt.tgl(k.tanggal) + ' · ' + k.judul }; })), nilai: x.kegiatan ? x.kegiatan.kegiatan_id : '' }) +
          K.isian({ nama: 'ringkasan', label: 'Ringkasan (tampil di kartu)', nilai: x.ringkasan, penuh: true, placeholder: 'Satu–dua kalimat inti berita', attr: 'maxlength="300"' }) +
          K.isian({ nama: 'isi', label: 'Isi berita', jenis: 'textarea', nilai: x.isi, wajib: true, penuh: true, attr: 'rows="8" style="min-height:180px"' }) +
          (foto.length ? '<div class="isian penuh"><span class="lbl">Foto saat ini — pilih sampul, centang untuk menghapus</span><div class="galeri-berita kecil">' + foto.map(function (f, i) { return '<div class="foto-ubah"><img alt="" src="' + esc(f.thumb || f.url) + '"><label class="kecil"><input type="radio" name="sampul_idx" value="' + i + '"' + (i === sampulLama ? ' checked' : '') + '> Sampul</label><label class="kecil merah"><input type="checkbox" name="hapus_foto" data-banyak value="' + esc(f.url) + '"> Hapus</label></div>'; }).join('') + '</div></div>' : '') +
          '<div class="isian penuh"><label for="berita-foto">Tambah foto (maks 12 foto per berita)</label><input id="berita-foto" type="file" multiple accept="image/*"><span class="bantu">Foto pertama menjadi sampul bila belum ada.</span><div id="pratinjau-foto" class="galeri-berita kecil"></div></div>' +
          K.isian({ nama: 'status', label: 'Status', jenis: 'select', opsi: [{ v: 'Terbit', l: 'Terbitkan sekarang' }, { v: 'Draf', l: 'Simpan sebagai draf (hanya pengurus)' }], nilai: x.status }) +
          '<div class="isian" style="align-self:end">' + K.cek('disematkan', 'Sematkan di urutan teratas', x.disematkan) + '</div></div>' +
          '<div class="dialog-kaki"><button class="btn utama" type="submit">' + ikon('check') + ' Simpan</button></div></form>',
        kirim: function (v, dd) {
          var files = Array.prototype.slice.call($('#berita-foto', dd.el).files, 0, 12);
          return Promise.all(files.map(function (f) { return kompres(f, { maksMB: 5 }); })).then(function (baru) {
            v.berita_id = x.berita_id || ''; v.foto_baru = baru; v.sampul_idx = v.sampul_idx || 0;
            return T('berita.simpan', v);
          }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); });
        } });
      $('#berita-foto', d.el).onchange = function () {
        var p = $('#pratinjau-foto', d.el); p.innerHTML = '';
        Array.prototype.slice.call(this.files, 0, 12).forEach(function (f) { var u = URL.createObjectURL(f); p.insertAdjacentHTML('beforeend', '<div class="foto-ubah"><img alt="" src="' + u + '"></div>'); });
      };
    }, UI.galat);
  };

  /* ====================================================================
     DAFTAR WARGA KOLEKTIF
     ==================================================================== */
  var KOLOM = ['blok', 'nomor', 'nama', 'no_wa', 'email', 'tipe', 'hubungan_keluarga', 'nik_kk'];
  var ALIAS = { no_hp: 'no_wa', hp: 'no_wa', whatsapp: 'no_wa', wa: 'no_wa', nomor_wa: 'no_wa', no_rumah: 'nomor', rumah: 'nomor', nama_lengkap: 'nama', status: 'tipe', hubungan: 'hubungan_keluarga', nik: 'nik_kk', kk: 'nik_kk' };
  function normKolom(h) { h = String(h || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); return ALIAS[h] || h; }
  /* teks tempelan dari Excel/Sheets (tab) atau CSV (; ,) → array objek */
  function parseTempel(teks) {
    var baris = String(teks || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); });
    if (!baris.length) return [];
    var pemisah = baris[0].indexOf('\t') >= 0 ? '\t' : baris[0].indexOf(';') >= 0 ? ';' : ',';
    var sel = baris.map(function (l) { return l.split(pemisah).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }); });
    var head = sel[0].map(normKolom), adaHead = head.indexOf('nama') >= 0 || head.indexOf('blok') >= 0;
    if (!adaHead) head = KOLOM.slice();
    return baris2objek(head, adaHead ? sel.slice(1) : sel);
  }
  function baris2objek(head, rows) {
    return rows.map(function (r) { var o = {}; head.forEach(function (h, i) { if (KOLOM.indexOf(h) >= 0) o[h] = String(r[i] == null ? '' : r[i]).trim(); }); return o; })
      .filter(function (o) { return o.nama || o.blok || o.nomor; });
  }

  Router.daftar('kolektif', {
    judul: 'Daftar Warga Kolektif', kerangka: 'tabel',
    izin: function () { return Sesi.boleh(['superadmin', 'admin']); },
    muat: function () { return [['kolektif.status', {}]]; },
    render: function (ctx) {
      var st = ctx.st, tab = st.tab = ctx.q.tab || st.tab || 'daftar';
      return Q('kolektif.status', {}).then(function (s) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = K.kepala('Daftar Warga Kolektif', 'Daftarkan banyak warga sekaligus. Setiap warga langsung punya akun dengan sandi awal ' + '12345678' + ' dan wajib menggantinya saat pertama masuk.') +
          K.tab([{ id: 'daftar', label: 'Pendaftaran', ikon: 'user-plus' }, { id: 'status', label: 'Belum ganti sandi', ikon: 'key', n: s.belum }], tab) + '<div id="isi-tab"></div>';
        if (tab === 'status') statusKolektif(ctx, st, s); else formKolektif(ctx, st);
        ctx.aksi('tab', function (t) { st.tab = t.getAttribute('data-id'); Router.ganti({ tab: st.tab }); Router.tampilkan({ tetapGulir: true }); });
      });
    }
  });

  function formKolektif(ctx, st) {
    var w = $('#isi-tab', ctx.el), data = st.data || null;
    w.innerHTML = '<div class="grid-2" style="align-items:start">' +
      '<div class="kartu tumpuk lega"><div class="langkah"><span class="aktif"><i></i>1. Siapkan data</span>' + ikon('chev-right', 'k') + '<span><i></i>2. Periksa</span>' + ikon('chev-right', 'k') + '<span><i></i>3. Daftarkan</span></div>' +
        '<div class="isian"><label for="tempel-kolektif">Tempel dari Excel / Google Sheets</label><textarea id="tempel-kolektif" rows="8" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px" placeholder="blok&#9;nomor&#9;nama&#9;no_wa&#10;A&#9;01&#9;Budi Santoso&#9;081234567890&#10;A&#9;02&#9;Siti Aminah&#9;081298765432">' + esc(st.teks || '') + '</textarea><span class="bantu">Salin sel (termasuk baris judul kolom) lalu tempel di sini. Kolom: ' + KOLOM.join(', ') + '. Wajib: blok, nomor, nama, dan no_wa atau email.</span></div>' +
        '<div class="baris wrap"><button class="btn" data-aksi="periksa">' + ikon('eye') + ' Periksa data</button><label class="btn hantu" style="cursor:pointer">' + ikon('upload') + ' Unggah .xlsx/.csv<input type="file" accept=".xlsx,.csv,text/csv" hidden id="berkas-kolektif"></label><button class="btn hantu" data-aksi="templat">' + ikon('sheet') + ' Templat Excel</button></div></div>' +
      '<div class="kartu tumpuk"><div class="kartu-judul"><h3>Cara kerja</h3></div><ul class="cek-ai">' + ['Rumah yang belum ada dibuat otomatis (blok + nomor).', 'Warga langsung berstatus Terverifikasi dan akunnya aktif.', 'Login memakai nomor WhatsApp (atau email bila tanpa nomor WA).', 'Sandi awal semua akun: <b>12345678</b>.', 'Saat pertama masuk, warga wajib membuat sandi baru sebelum bisa membuka menu apa pun.', 'Aman diulang: warga atau akun yang sudah ada tidak digandakan.'].map(function (t) { return '<li class="ok">' + ikon('check', 'k') + '<span>' + t + '</span></li>'; }).join('') + '</ul>' +
        '<div class="catatan warn">' + ikon('shield') + '<span>Sandi awal sama untuk semua akun. Bagikan secara pribadi dan pantau tab <b>Belum ganti sandi</b>.</span></div></div></div>' +
      '<div id="hasil-kolektif" style="margin-top:16px"></div>';
    var ta = $('#tempel-kolektif', w), hasil = $('#hasil-kolektif', w);
    ta.oninput = function () { st.teks = ta.value; };
    var periksa = function (rows) {
      if (!rows.length) { UI.galat(new ApiError('VALIDATION', 'Tidak ada baris data yang terbaca. Pastikan ada kolom nama, blok, dan nomor.')); return; }
      data = st.data = rows;
      hasil.innerHTML = '<div class="skel" style="height:160px"></div>';
      T('kolektif.daftar', { baris: rows, dry: true }).then(function (r) { tampilPratinjau(r); }, function (er) { hasil.innerHTML = '<div class="catatan bahaya">' + ikon('alert') + '<span>' + esc(er.message) + '</span></div>'; });
    };
    function tabelBaris(baris, denganSandi) {
      return K.tabel({ kolom: [
        { label: '#', nilai: function (b) { return '<span class="redup">' + b.no + '</span>'; } },
        { label: 'Nama', nilai: function (b) { return '<b>' + esc(b.nama || '-') + '</b>'; } },
        { label: 'Rumah', nilai: function (b) { return esc(b.rumah || '-'); } },
        { label: 'Login', nilai: function (b) { return '<span class="angka">' + esc(b.login || '-') + '</span>'; } },
        { label: 'Status', nilai: function (b) { return K.chip(b.status === 'Akun dibuat' ? 'Aktif' : b.status === 'Sudah ada' ? 'Kosong' : 'Gagal', b.status === 'Akun dibuat' ? (denganSandi ? 'Akun dibuat' : 'Akan dibuat') : b.status); } },
        { label: 'Catatan', nilai: function (b) { return '<small class="redup">' + esc(b.catatan) + '</small>'; }, hp: 'sembunyi' }
      ], rows: baris, st: { hal: 1 }, per: 500, kartuHp: true, kosong: 'Tidak ada baris' });
    }
    function tampilPratinjau(r) {
      $$('.langkah span', w).forEach(function (s, i) { s.classList.toggle('aktif', i === 1); s.classList.toggle('selesai', i < 1); });
      var g = r.ringkas;
      hasil.innerHTML = '<div class="kartu tanpa-pad"><div class="alat-tabel"><b>Pratinjau (belum disimpan)</b><span class="dorong baris wrap"><span class="chip ok">' + g.dibuat + ' akun akan dibuat</span>' + (g.rumah_baru ? '<span class="chip info">' + g.rumah_baru + ' rumah baru</span>' : '') + (g.sudah_ada ? '<span class="chip garis">' + g.sudah_ada + ' sudah punya akun</span>' : '') + (g.dilewati ? '<span class="chip tolak">' + g.dilewati + ' dilewati</span>' : '') + '</span></div>' + tabelBaris(r.baris, false) +
        '<div class="baris antara wrap" style="padding:14px 18px;border-top:1px solid var(--border)">' + K.cek('kirim_wa', 'Kirim info akun lewat WhatsApp (login + sandi awal)', true) + '<button class="btn utama" data-aksi="daftarkan"' + (g.dibuat ? '' : ' disabled') + '>' + ikon('user-plus') + ' Daftarkan ' + g.dibuat + ' warga</button></div></div>';
    }
    function tampilSelesai(r) {
      $$('.langkah span', w).forEach(function (s, i) { s.classList.toggle('aktif', i === 2); s.classList.toggle('selesai', i < 2); });
      var dibuat = r.baris.filter(function (b) { return b.status === 'Akun dibuat'; });
      hasil.innerHTML = '<div class="catatan" style="margin-bottom:12px">' + ikon('check-circle') + '<span><b>' + r.ringkas.dibuat + ' akun warga berhasil dibuat.</b> Sandi awal: <b class="angka">' + esc(r.sandi) + '</b>' + (r.wa ? ' · ' + r.wa + ' pesan WhatsApp masuk antrean.' : '') + ' Warga wajib mengganti sandi saat pertama masuk.</span></div>' +
        '<div class="kartu tanpa-pad"><div class="alat-tabel"><b>Hasil pendaftaran</b><span class="dorong baris"><button class="btn kecil" data-aksi="unduh-akun">' + ikon('sheet', 'k') + ' Unduh daftar akun (Excel)</button><button class="btn kecil" data-aksi="baru">' + ikon('plus', 'k') + ' Daftarkan lagi</button></span></div>' + tabelBaris(r.baris, true) + '</div>';
      ctx.aksi('unduh-akun', function () { Ekspor.unduh(Ekspor.xlsx([{ nama: 'Akun Warga', judul: 'Akun warga — pendaftaran kolektif', subjudul: ((Sesi.boot.perumahan && Sesi.boot.perumahan.nama) || '') + ' · sandi awal ' + r.sandi + ' (wajib diganti saat pertama masuk)', kolom: [{ label: 'Nama' }, { label: 'Rumah' }, { label: 'Login' }, { label: 'Sandi awal' }], baris: dibuat.map(function (b) { return [b.nama, b.rumah, b.login, r.sandi]; }) }]), 'akun-warga-kolektif-' + fmt.hariIni() + '.xlsx'); UI.toast('Daftar akun diunduh.'); });
    }
    ctx.aksi('periksa', function () { periksa(parseTempel(ta.value)); });
    ctx.aksi('templat', function () { Ekspor.unduh(Ekspor.xlsx([{ nama: 'Warga Kolektif', kolom: KOLOM.map(function (k) { return { label: k }; }), baris: [['A', '01', 'Budi Santoso', '081234567890', 'budi@mail.com', 'Pemilik', 'Kepala Keluarga', ''], ['A', '02', 'Siti Aminah', '081298765432', '', 'Penyewa', 'Kepala Keluarga', '']] }]), 'templat-warga-kolektif.xlsx'); });
    ctx.aksi('daftarkan', function (t) {
      var kirimWa = $('[name=kirim_wa]', hasil); kirimWa = kirimWa ? kirimWa.checked : false;
      UI.konfirmasi('Daftarkan warga sekarang?', 'Akun langsung aktif dengan sandi awal <b>12345678</b>.' + (kirimWa ? ' Info akun dikirim lewat WhatsApp.' : ''), { ya: 'Daftarkan' }).then(function (y) {
        if (!y) return; setSibuk(t, true);
        T('kolektif.daftar', { baris: data, dry: false, kirim_wa: kirimWa }, { batasMs: 120000 }).then(function (r) { st.data = null; st.teks = ''; tampilSelesai(r); UI.toast(r.ringkas.dibuat + ' akun warga dibuat.'); }, function (er) { setSibuk(t, false); UI.galat(er); });
      });
    });
    ctx.aksi('baru', function () { Router.tampilkan({ tetapGulir: true }); });
    $('#berkas-kolektif', w).onchange = function () {
      var f = this.files[0]; if (!f) return;
      (/\.xlsx$/i.test(f.name) ? Ekspor.bacaXlsx(f) : f.text().then(Ekspor.bacaCsv)).then(function (rows) {
        if (rows.length < 2) throw new Error('Berkas tidak berisi data.');
        periksa(baris2objek(rows[0].map(normKolom), rows.slice(1)));
      }).catch(function (er) { UI.galat(er); });
      this.value = '';
    };
    if (data) periksa(data);
  }

  function statusKolektif(ctx, st, s) {
    var w = $('#isi-tab', ctx.el), q = String(st.q || '').toLowerCase();
    var rows = s.rows.filter(function (r) { return !q || (r.nama + ' ' + r.rumah + ' ' + r.login).toLowerCase().indexOf(q) >= 0; });
    var kol = [
      { label: 'Nama', nilai: function (r) { return '<span class="baris">' + K.avatar(r.nama) + '<b>' + esc(r.nama) + '</b></span>'; }, ekspor: function (r) { return r.nama; }, bobot: 1.6 },
      { label: 'Rumah', nilai: function (r) { return 'Blok ' + esc(r.rumah); }, ekspor: function (r) { return r.rumah; } },
      { label: 'Login', nilai: function (r) { return '<span class="angka">' + esc(r.login) + '</span>'; }, ekspor: function (r) { return r.login; } },
      { label: 'Dibuat', nilai: function (r) { return '<span class="redup">' + fmt.tgl(r.dibuat_pada) + '</span>'; }, ekspor: function (r) { return r.dibuat_pada; }, hp: 'sembunyi' },
      { label: 'Terakhir masuk', nilai: function (r) { return r.login_terakhir ? fmt.relatif(r.login_terakhir) : '<span class="redup">Belum pernah</span>'; }, ekspor: function (r) { return r.login_terakhir || 'Belum pernah'; } }
    ];
    w.innerHTML = '<div class="grid-3s" style="margin-bottom:16px">' + [['Akun warga aktif', s.total, ''], ['Masih memakai sandi awal', s.belum, s.belum ? 'merah' : ''], ['Sudah mengganti sandi', s.total - s.belum, 'hijau']].map(function (x) { return '<div class="kartu kpi-mini"><span class="redup kecil">' + x[0] + '</span><span class="nilai angka ' + x[2] + '">' + fmt.angka(x[1]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="kartu tanpa-pad"><div class="alat-tabel"><div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari nama, rumah, login" value="' + esc(st.q || '') + '"></div><span class="dorong baris">' + K.tombolUnduh() + '</span></div>' +
      K.tabel({ kolom: kol, rows: rows, st: st, per: 20, kartuHp: true, kosong: 'Semua warga sudah mengganti sandi awal', ikonKosong: 'shield-check' }) + '</div>';
    ctx.aksi('unduh-xlsx', function () { eksporTabel('xlsx', { nama: 'warga-belum-ganti-sandi', judul: 'Warga yang belum mengganti sandi awal', kolom: kol, rows: rows }); });
    ctx.aksi('unduh-pdf', function () { eksporTabel('pdf', { nama: 'warga-belum-ganti-sandi', judul: 'Warga yang belum mengganti sandi awal', kolom: kol, rows: rows }); });
    pasangFilter(ctx, st);
  }
  /* ===================== v1.2: Keluarga Saya (warga) ===================== */
  Router.daftar('keluarga', {
    judul: 'Keluarga Saya', kerangka: 'kartu',
    muat: function () { return Sesi.me && Sesi.me.rumah_id ? [['rumah.detail', { rumah_id: Sesi.me.rumah_id }]] : []; },
    fab: function () { return { ikon: 'plus', label: 'Tambah anggota', aksi: function () { $('[data-aksi=tambah-anggota]') && $('[data-aksi=tambah-anggota]').click(); } }; },
    render: function (ctx) {
      var me = Sesi.me;
      if (!me.rumah_id) { ctx.el.innerHTML = K.kepala('Keluarga Saya', '') + '<div class="kartu">' + K.kosong('users', 'Akun belum terhubung ke rumah', 'Hubungi pengurus perumahan agar akun Anda dihubungkan ke data rumah.') + '</div>'; return; }
      return Q('rumah.detail', { rumah_id: me.rumah_id }).then(function (r) {
        if (ctx.basi()) return;
        var tipeAwal = r.rumah.status_huni === 'Sewa' ? 'Penyewa' : 'Pemilik';
        var kartu = function (w) {
          var saya = w.warga_id === me.warga_id;
          var info = [w.no_wa ? ikon('phone', 'k') + ' ' + esc(w.no_wa) : '', w.email ? esc(w.email) : '', w.nik_kk ? 'NIK/KK ' + esc(w.nik_kk) : ''].filter(Boolean).join(' · ');
          return '<div class="kartu rapat tumpuk"><div class="baris" style="gap:12px;align-items:flex-start">' + K.avatar(w.nama) + '<div style="flex:1;min-width:0"><b>' + esc(w.nama) + '</b>' + (saya ? ' <span class="chip gelap">Anda</span>' : '') +
            '<div class="redup kecil">' + esc(w.hubungan_keluarga || 'Anggota Keluarga') + ' · ' + esc(w.tipe || '') + '</div>' + (info ? '<div class="redup kecil" style="overflow-wrap:anywhere;margin-top:4px">' + info + '</div>' : '') + '</div></div>' +
            '<div class="baris wrap" style="gap:6px"><button class="btn kecil" data-aksi="ubah-anggota" data-id="' + esc(w.warga_id) + '">' + ikon('edit', 'k') + ' Ubah</button>' + (saya ? '' : '<button class="btn kecil hantu merah" data-aksi="hapus-anggota" data-id="' + esc(w.warga_id) + '">' + ikon('trash', 'k') + ' Hapus</button>') + '</div></div>';
        };
        ctx.el.innerHTML = K.kepala('Keluarga Saya', 'Anggota keluarga yang tinggal di Blok ' + r.label + '. Data ini dipakai pengurus untuk administrasi dan keadaan darurat.', '<button class="btn utama" data-aksi="tambah-anggota">' + ikon('plus') + ' Tambah Anggota</button>') +
          '<div class="grid-kpi" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' + [['Anggota aktif', r.warga.length], ['Rumah', 'Blok ' + r.label], ['Status rumah', r.rumah.status_huni === 'Sewa' ? 'Disewakan' : 'Dihuni pemilik']].map(function (x) { return '<div class="kartu rapat"><small class="redup">' + x[0] + '</small><div style="font-size:22px;font-weight:600;margin-top:4px">' + esc(x[1]) + '</div></div>'; }).join('') + '</div>' +
          (r.warga.length ? '<div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">' + r.warga.map(kartu).join('') + '</div>' : '<div class="kartu">' + K.kosong('users', 'Belum ada anggota keluarga', 'Tambahkan pasangan, anak, orang tua, atau penghuni lain di rumah Anda.', '<button class="btn utama" data-aksi="tambah-anggota">' + ikon('plus') + ' Tambah Anggota</button>') + '</div>') +
          '<div class="catatan info" style="margin-top:16px">' + ikon('info') + '<span>Anggota baru langsung tercatat di data warga perumahan. Akun login untuk anggota keluarga dibuatkan oleh pengurus bila diperlukan.</span></div>';
        ctx.aksi('tambah-anggota', function () { WH.formWarga({ rumah_id: me.rumah_id, rumah: r.label, tipe: tipeAwal }, { mandiri: true }); });
        ctx.aksi('ubah-anggota', function (t) { var w = r.warga.filter(function (x) { return x.warga_id === t.getAttribute('data-id'); })[0]; if (!w) return; w.rumah_id = me.rumah_id; w.rumah = r.label; WH.formWarga(w, { mandiri: true }); });
        ctx.aksi('hapus-anggota', function (t) {
          var w = r.warga.filter(function (x) { return x.warga_id === t.getAttribute('data-id'); })[0]; if (!w) return;
          UI.konfirmasi('Hapus ' + esc(w.nama) + '?', 'Anggota ini tidak lagi tercatat tinggal di rumah Anda. Riwayatnya tetap tersimpan, dan akun login-nya (bila ada) dinonaktifkan.', { alasan: 'Alasan (mis. pindah, menikah, meninggal dunia)', ya: 'Hapus', bahaya: true })
            .then(function (a) { if (a) T('keluarga.hapus', { warga_id: w.warga_id, alasan: a }).then(function (x) { UI.toast(x.pesan); Router.muatUlang(true); }, UI.galat); });
        });
      });
    }
  });
})(window);
