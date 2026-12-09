/* WargaHub — Halaman Pengumuman (pengumuman, agenda, blast WA, status pengiriman),
   Kegiatan & Dokumen, Aspirasi (laporan lingkungan & polling) */
(function (G) {
  'use strict';
  var WH = G.WH = G.WH || {};
  var info = function () { return Sesi.boleh(['admin', 'sekretaris']); };
  var bolehBlast = function () { return Sesi.boleh(['admin', 'sekretaris', 'bendahara']); };

  /* ====================================================================
     PENGUMUMAN & BLAST WA
     ==================================================================== */
  function tabInfo() {
    var t = [{ id: 'pengumuman', label: 'Pengumuman', ikon: 'megaphone' }, { id: 'agenda', label: 'Agenda', ikon: 'calendar' }];
    if (bolehBlast()) t.push({ id: 'blast', label: 'Blast WhatsApp', ikon: 'send' }, { id: 'status', label: 'Status Pengiriman', ikon: 'list' });
    return t;
  }
  function muatInfo(tab) { return tab === 'agenda' ? [['agenda.list', {}]] : tab === 'status' ? [['wa.status', {}]] : tab === 'blast' ? [['wa.status', {}]] : [['info.list', {}]]; }
  Router.daftar('pengumuman', {
    judul: 'Pengumuman', kerangka: 'kartu',
    muat: function (q, st) { return muatInfo(q.tab || (st && st.tab) || 'pengumuman'); },
    fab: function () { return info() ? { ikon: 'plus', label: 'Buat pengumuman', aksi: function () { WH.formPengumuman(); } } : null; },
    render: function (ctx) {
      var st = ctx.st, tab = st.tab = ctx.q.tab || st.tab || 'pengumuman';
      if (!tabInfo().some(function (t) { return t.id === tab; })) tab = st.tab = 'pengumuman';
      return Promise.all(muatInfo(tab).map(function (x) { return Q(x[0], x[1], tab === 'status' ? { ttl: 8000 } : {}); })).then(function (h) {
        if (ctx.basi()) return;
        var aksi = tab === 'agenda' && info() ? '<button class="btn utama" data-aksi="agenda-baru">' + ikon('plus') + ' Agenda</button>' : info() ? '<button class="btn utama" data-aksi="buat">' + ikon('plus') + ' Buat Pengumuman</button>' : '';
        ctx.el.innerHTML = K.kepala(bolehBlast() ? 'Pengumuman & Blast WA' : 'Pengumuman', bolehBlast() ? 'Kelola pengumuman warga dan antrean siaran WhatsApp.' : 'Informasi terbaru dari pengurus perumahan.', aksi) + K.tab(tabInfo(), tab) + '<div id="isi-tab"></div>';
        ({ pengumuman: tampilPengumuman, agenda: tampilAgenda, blast: tampilBlast, status: tampilStatus })[tab](ctx, st, h[0]);
        ctx.aksi('tab', function (t) { st.tab = t.getAttribute('data-id'); Router.ganti({ tab: st.tab }); Router.tampilkan({ tetapGulir: true }); });
        ctx.aksi('buat', function () { WH.formPengumuman(); });
        ctx.aksi('agenda-baru', function () { formAgenda({}); });
      });
    }
  });
  function pratinjauWA(x) {
    var ph = Sesi.boot.perumahan || {};
    return '*[' + (x.kategori || 'Rutin') + '] ' + (x.judul || 'Judul pengumuman') + '*\n\n' + (x.isi || 'Isi pengumuman…') + '\n\nBerlaku s.d. ' + (x.berlaku_sampai ? fmt.tgl(x.berlaku_sampai) : '-') + '\n— Pengurus ' + (ph.nama || '');
  }
  function gelembung(teks, jam) { return '<div class="wa-latar"><div class="wa-gelembung">' + esc(teks).replace(/\*([^*\n]+)\*/g, '<b>$1</b>') + '<div style="text-align:right;font-size:11px;color:#667;margin-top:6px">' + esc(jam || fmt.jam(fmt.hariIni() + ' ' + new Date().toTimeString().slice(0, 5))) + ' ✓✓</div></div></div>'; }
  function tampilPengumuman(ctx, st, rows) {
    var w = $('#isi-tab', ctx.el), pilih = rows.filter(function (x) { return x.id === st.pilih; })[0] || rows[0], lebar = G.innerWidth >= 1024 && bolehBlast();
    var kartu = function (x) {
      return '<article class="kartu info-item ' + esc(x.kategori) + '" style="' + (x.aktif ? '' : 'opacity:.62') + '"><div class="baris antara wrap"><span class="baris wrap" style="gap:6px">' + K.chip(x.kategori) + (x.disematkan ? '<span class="chip garis">' + ikon('pushpin', 'k') + ' Disematkan</span>' : '') + (x.target === 'Blok' ? '<span class="chip info">Blok ' + esc(x.target_blok) + '</span>' : '') + (!x.aktif ? '<span class="chip garis">Tidak aktif</span>' : '') + '</span><span class="redup kecil">' + fmt.relatif(x.dibuat_pada) + '</span></div>' +
        '<h3 style="font-size:17px;margin:12px 0 6px">' + esc(x.judul) + '</h3><p class="redup" style="white-space:pre-line">' + esc(x.isi) + '</p>' +
        '<div class="baris antara wrap" style="border-top:1px solid var(--border);margin-top:14px;padding-top:12px"><span class="redup kecil baris">' + ikon('calendar', 'k') + ' Berlaku s.d. ' + (x.berlaku_sampai ? fmt.tgl(x.berlaku_sampai) : 'tanpa batas') + '</span><span class="baris" style="gap:6px">' + (x.wa_total ? '<span class="chip ok">' + ikon('check', 'k') + ' Terkirim ke ' + x.wa_terkirim + '/' + x.wa_total + ' warga</span>' : '') +
        (info() ? '<button class="btn kecil hantu" data-aksi="pilih" data-id="' + esc(x.id) + '" aria-label="Pratinjau WA">' + ikon('eye', 'k') + '</button><button class="btn kecil hantu" data-aksi="sematkan" data-id="' + esc(x.id) + '" aria-label="Sematkan">' + ikon('pushpin', 'k') + '</button><button class="btn kecil hantu" data-aksi="ubah" data-id="' + esc(x.id) + '" aria-label="Ubah">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu merah" data-aksi="hapus" data-id="' + esc(x.id) + '" aria-label="Hapus">' + ikon('trash', 'k') + '</button>' : '') + '</span></div></article>';
    };
    var daftar = rows.length ? rows.map(kartu).join('') : '<div class="kartu">' + K.kosong('megaphone', 'Belum ada pengumuman', info() ? 'Buat pengumuman pertama untuk warga.' : '') + '</div>';
    w.innerHTML = lebar ? '<div style="display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px;align-items:start"><div class="tumpuk lega">' + daftar + '</div><div class="kartu tumpuk" style="position:sticky;top:100px"><div class="baris antara"><div class="baris">' + '<span class="ikon-kotak" style="width:40px;height:40px">' + ikon('chat') + '</span><div><b>Pratinjau Pesan WhatsApp</b><div class="redup kecil">Tampilan di ponsel warga</div></div></div>' + (pilih && pilih.kirim_wa ? '<span class="chip ok">Aktif</span>' : '<span class="chip garis">WA mati</span>') + '</div>' +
      (pilih ? gelembung(pratinjauWA(pilih)) + '<div><div class="baris antara kecil" style="margin-bottom:6px"><span class="redup">Status antrean siaran</span><b class="hijau">Terkirim ' + pilih.wa_terkirim + ' / ' + pilih.wa_total + '</b></div><div class="bar-h"><i style="width:' + (pilih.wa_total ? Math.round(pilih.wa_terkirim / pilih.wa_total * 100) : 0) + '%"></i></div><p class="redup kecil" style="margin-top:6px">' + (pilih.wa_total - pilih.wa_terkirim > 0 ? 'Estimasi selesai ±' + Math.ceil((pilih.wa_total - pilih.wa_terkirim) / 20) + ' menit · ' + (pilih.wa_total - pilih.wa_terkirim) + ' pesan dalam antrean' : pilih.wa_total ? 'Semua pesan sudah diproses.' : 'Pengumuman ini tidak dikirim lewat WA.') + '</p></div>' +
        '<div class="grid-2" style="gap:10px"><button class="btn" data-aksi="ubah" data-id="' + esc(pilih.id) + '">Ubah Pesan</button><button class="btn utama" data-aksi="kirim-ulang" data-id="' + esc(pilih.id) + '">' + ikon('send', 'k') + ' Kirim ' + (pilih.wa_total ? 'Ulang' : 'ke WA') + '</button></div>' : K.kosong('chat', 'Pilih pengumuman')) + '</div></div>' : '<div class="tumpuk lega">' + daftar + '</div>';
    var cari = function (id) { return rows.filter(function (x) { return x.id === id; })[0]; };
    ctx.aksi('pilih', function (t) { st.pilih = t.getAttribute('data-id'); if (lebar) Router.tampilkan({ diam: true }); else UI.dialog({ judul: 'Pratinjau WhatsApp', ukuran: 'sempit', isi: gelembung(pratinjauWA(cari(st.pilih))) }); });
    ctx.aksi('ubah', function (t) { WH.formPengumuman(cari(t.getAttribute('data-id'))); });
    ctx.aksi('sematkan', function (t) { T('info.sematkan', { id: t.getAttribute('data-id') }).then(function () { Router.muatUlang(); }, UI.galat); });
    ctx.aksi('hapus', function (t) { UI.konfirmasi('Hapus pengumuman?', 'Pengumuman tidak lagi tampil untuk warga.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('info.hapus', { id: t.getAttribute('data-id') }).then(function () { UI.toast('Pengumuman dihapus.'); Router.muatUlang(); }, UI.galat); }); });
    ctx.aksi('kirim-ulang', function (t) { var x = cari(t.getAttribute('data-id')); UI.konfirmasi('Kirim ke WhatsApp warga?', 'Pesan masuk antrean dan dikirim bertahap ±20 pesan/menit ke semua warga.', { ya: 'Kirim' }).then(function (y) { if (!y) return; var p = Object.assign({}, x, { kirim_wa: true, kirim_ulang: true }); T('info.simpan', p).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }, UI.galat); }); });
  }
  WH.formPengumuman = function (x) {
    x = x || { kategori: 'Rutin', target: 'Semua', mulai: fmt.hariIni(), kirim_wa: true };
    var d = UI.dialog({ judul: x.id ? 'Ubah pengumuman' : 'Buat pengumuman', ukuran: 'lebar',
      isi: '<form><div style="display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:18px" class="grid-form-wa"><div class="form-grid">' +
        K.isian({ nama: 'judul', label: 'Judul', nilai: x.judul, wajib: true, penuh: true, placeholder: 'Mis. Kerja Bakti Blok A–C' }) +
        K.isian({ nama: 'isi', label: 'Isi pengumuman', jenis: 'textarea', nilai: x.isi, wajib: true, penuh: true }) +
        K.isian({ nama: 'kategori', label: 'Kategori', jenis: 'select', opsi: ['Rutin', 'Undangan', 'Darurat'], nilai: x.kategori }) +
        K.isian({ nama: 'target', label: 'Target', jenis: 'select', opsi: [{ v: 'Semua', l: 'Semua warga' }, { v: 'Blok', l: 'Blok tertentu' }], nilai: x.target }) +
        '<div class="penuh" data-blok' + (x.target === 'Blok' ? '' : ' hidden') + '>' + K.isian({ nama: 'target_blok', label: 'Blok (pisahkan koma)', nilai: x.target_blok, placeholder: 'A,B,C' }) + '</div>' +
        K.isian({ nama: 'mulai', label: 'Mulai tampil', jenis: 'date', nilai: x.mulai }) + K.isian({ nama: 'berlaku_sampai', label: 'Berlaku sampai', jenis: 'date', nilai: x.berlaku_sampai }) +
        '<div class="penuh">' + K.cek('disematkan', 'Sematkan di atas (pin)', x.disematkan) + K.cek('kirim_wa', 'Kirim juga ke WhatsApp warga (lewat antrean, aman dari blokir)', x.kirim_wa && !x.id) + '</div></div>' +
        '<div class="tumpuk"><b class="kecil">Pratinjau WhatsApp</b><div id="pv-wa"></div><p class="redup kecil">Pesan tidak dikirim saat klik — masuk antrean dan dikirim pemicu tiap menit (maks ±20 pesan/menit, jeda acak 3–8 detik).</p></div></div>' +
        '<div class="dialog-kaki"><button class="btn utama" type="submit">' + ikon('send', 'k') + ' Simpan &amp; terbitkan</button></div></form>',
      kirim: function (v) { v.id = x.id || ''; return T('info.simpan', v).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }); } });
    var f = $('form', d.el), upd = function () { var v = ambilForm(f); $('#pv-wa', d.el).innerHTML = gelembung(pratinjauWA(v)); $('[data-blok]', d.el).hidden = v.target !== 'Blok'; };
    f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
    if (G.innerWidth < 760) $('.grid-form-wa', d.el).style.gridTemplateColumns = '1fr';
  };
  function tampilAgenda(ctx, st, d) {
    var w = $('#isi-tab', ctx.el), kartu = function (a, lalu) {
      var t = new Date((a.tanggal || '') + 'T00:00:00'), bl = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'][t.getMonth()];
      return '<div class="item" style="' + (lalu ? 'opacity:.6' : '') + '"><div class="agenda-tgl"><small>' + bl + '</small><b>' + t.getDate() + '</b></div><span class="teks"><b style="font-size:15px">' + esc(a.judul) + '</b><small>' + esc(fmt.hari(a.tanggal)) + (a.jam_mulai ? ' · ' + esc(a.jam_mulai.replace(':', '.')) + (a.jam_selesai ? '–' + esc(a.jam_selesai.replace(':', '.')) : '') + ' WITA' : '') + (a.lokasi ? ' · ' + esc(a.lokasi) : '') + '</small>' + (a.keterangan ? '<small>' + esc(a.keterangan) + '</small>' : '') + '</span>' + (a.label ? '<span class="chip garis sembunyi-hp">' + esc(a.label) + '</span>' : '') + (info() ? '<button class="btn kecil hantu" data-aksi="ubah-agenda" data-id="' + esc(a.agenda_id) + '">' + ikon('edit', 'k') + '</button><button class="btn kecil hantu merah" data-aksi="hapus-agenda" data-id="' + esc(a.agenda_id) + '">' + ikon('trash', 'k') + '</button>' : '') + '</div>';
    };
    w.innerHTML = '<div class="grid-2"><div class="kartu"><div class="kartu-judul"><h3>Agenda mendatang</h3><span class="redup kecil">' + d.mendatang.length + ' agenda</span></div><div class="daftar">' + (d.mendatang.length ? d.mendatang.map(function (a) { return kartu(a); }).join('') : K.kosong('calendar', 'Belum ada agenda')) + '</div></div>' +
      '<div class="kartu"><div class="kartu-judul"><h3>Sudah lewat</h3></div><div class="daftar">' + (d.lalu.length ? d.lalu.map(function (a) { return kartu(a, true); }).join('') : '<p class="redup">—</p>') + '</div></div></div>';
    var semua = d.mendatang.concat(d.lalu), cari = function (id) { return semua.filter(function (a) { return a.agenda_id === id; })[0]; };
    ctx.aksi('ubah-agenda', function (t) { formAgenda(cari(t.getAttribute('data-id'))); });
    ctx.aksi('hapus-agenda', function (t) { UI.konfirmasi('Hapus agenda?', '', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('agenda.hapus', { agenda_id: t.getAttribute('data-id') }).then(function () { Router.muatUlang(); }, UI.galat); }); });
  }
  function formAgenda(a) {
    UI.dialog({ judul: a.agenda_id ? 'Ubah agenda' : 'Agenda baru', isi: '<form><div class="form-grid">' + K.isian({ nama: 'judul', label: 'Judul', nilai: a.judul, wajib: true, penuh: true }) + K.isian({ nama: 'tanggal', label: 'Tanggal', jenis: 'date', nilai: a.tanggal, wajib: true }) + K.isian({ nama: 'lokasi', label: 'Lokasi', nilai: a.lokasi, placeholder: 'Balai Warga' }) + K.isian({ nama: 'jam_mulai', label: 'Jam mulai', jenis: 'time', nilai: a.jam_mulai }) + K.isian({ nama: 'jam_selesai', label: 'Jam selesai', jenis: 'time', nilai: a.jam_selesai }) + K.isian({ nama: 'label', label: 'Label', nilai: a.label, placeholder: 'Wajib Pengurus / Semua Warga' }) + K.isian({ nama: 'keterangan', label: 'Keterangan', nilai: a.keterangan }) + '</div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan</button></div></form>',
      kirim: function (v) { v.agenda_id = a.agenda_id || ''; return T('agenda.simpan', v).then(function () { UI.toast('Agenda disimpan.'); Router.muatUlang(); }); } });
  }
  function tampilBlast(ctx, st, status) {
    var w = $('#isi-tab', ctx.el), bendahara = Sesi.peran() === 'bendahara';
    var vars = ['{nama}', '{blok}', '{nominal}', '{periode}', '{perumahan}', '{link}'];
    var bawaan = bendahara ? 'Yth. {nama} ({blok}), tercatat tunggakan iuran *{periode}* sebesar *{nominal}*. Mohon segera melakukan pembayaran melalui aplikasi: {link}\n— Bendahara {perumahan}' : 'Halo {nama} ({blok}),\n\n';
    w.innerHTML = (!status.siap && !status.demo ? '<div class="catatan warn" style="margin-bottom:14px">' + ikon('alert') + '<span>Token WhatsApp belum diisi. Pesan tetap masuk antrean tetapi akan gagal sampai Super Admin mengisi token di Pengaturan › Integrasi.</span></div>' : '') +
      '<div class="grid-2"><form class="kartu tumpuk lega" id="f-blast"><h3>Siaran terstruktur</h3>' +
      '<div class="isian"><span class="lbl">Sasaran</span><div class="tab-kapsul" style="margin:0">' + (bendahara ? [['penunggak', 'Penunggak']] : [['semua', 'Semua warga'], ['blok', 'Per blok'], ['penunggak', 'Penunggak']]).map(function (s, i) { return '<label class="btn kecil' + (i === 0 ? ' utama' : '') + '"><input type="radio" name="sasaran" value="' + s[0] + '" hidden' + (i === 0 ? ' checked' : '') + '>' + s[1] + '</label>'; }).join('') + '</div></div>' +
      '<div class="isian" data-blok hidden><label for="blast-blok">Blok (pisahkan koma)</label><input id="blast-blok" name="blok_teks" placeholder="A,B"></div>' +
      '<div class="isian"><label for="blast-pesan">Pesan</label><textarea id="blast-pesan" name="pesan" rows="7" required>' + esc(bawaan) + '</textarea><span class="bantu">Variabel: ' + vars.map(function (v) { return '<button type="button" class="chip garis" data-var="' + v + '" style="cursor:pointer">' + v + '</button>'; }).join(' ') + '</span></div>' +
      '<div class="catatan info">' + ikon('shield') + '<span>Anti-blokir: dikirim ±20 pesan/menit dengan jeda acak 3–8 detik, gagal diulang maks 3×.</span></div>' +
      '<div class="baris" style="justify-content:flex-end"><button class="btn" type="button" data-aksi="pratinjau-blast">' + ikon('eye') + ' Pratinjau</button><button class="btn utama" type="submit">' + ikon('send') + ' Masukkan antrean</button></div></form>' +
      '<div class="kartu tumpuk"><b>Pratinjau penerima</b><div id="pv-blast">' + K.kosong('users', 'Tekan Pratinjau', 'Untuk melihat jumlah penerima dan contoh pesan.') + '</div></div></div>';
    var f = $('#f-blast', w), ambil = function () { var v = ambilForm(f); v.blok = String(v.blok_teks || '').split(',').map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean); return v; };
    $$('[name=sasaran]', f).forEach(function (r) { r.onchange = function () { $$('[name=sasaran]', f).forEach(function (x) { x.parentNode.classList.toggle('utama', x.checked); }); $('[data-blok]', f).hidden = r.value !== 'blok'; }; });
    $$('[data-var]', f).forEach(function (b) { b.onclick = function () { var ta = $('[name=pesan]', f), p = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, p) + b.getAttribute('data-var') + ta.value.slice(p); ta.focus(); }; });
    ctx.aksi('pratinjau-blast', function (t) { setSibuk(t, true); Q('wa.pratinjau', ambil(), { ttl: 0 }).then(function (r) { setSibuk(t, false); $('#pv-blast', w).innerHTML = '<div class="kpi-mini" style="margin-bottom:12px"><span class="redup kecil">Penerima</span><span class="nilai angka hijau">' + r.jumlah + '</span></div>' + (r.contoh ? gelembung(r.contoh) : '<p class="redup">Tidak ada penerima.</p>') + '<p class="redup kecil" style="margin-top:8px">Perkiraan selesai ±' + Math.max(1, Math.ceil(r.jumlah / 20)) + ' menit.</p>'; }, function (er) { setSibuk(t, false); UI.galat(er); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var v = ambil(), btn = $('[type=submit]', f);
      UI.konfirmasi('Kirim blast WhatsApp?', 'Pesan dimasukkan ke antrean dan dikirim bertahap. Anda dapat menghentikannya di tab Status Pengiriman.', { ya: 'Masukkan antrean' }).then(function (y) {
        if (!y) return; setSibuk(btn, true);
        T('wa.blast', v).then(function (r) { setSibuk(btn, false); UI.toast(r.pesan); Router.ke('pengumuman?tab=status'); }, function (er) { setSibuk(btn, false); UI.galat(er); });
      });
    });
  }
  function tampilStatus(ctx, st, d) {
    var w = $('#isi-tab', ctx.el), r = d.ringkas, prov = { fonnte: 'Fonnte', cloud: 'WhatsApp Cloud API', mati: 'Dimatikan' }[d.provider] || d.provider;
    w.innerHTML = '<div class="grid-kpi">' + [['Dalam antrean', (r.Antre || 0) + (r.Proses || 0), 'kuning', 'hourglass'], ['Terkirim hari ini', r.hari_ini || 0, 'hijau', 'check-circle'], ['Total terkirim', r.Terkirim || 0, '', 'send'], ['Gagal', r.Gagal || 0, 'merah', 'alert']].map(function (x) { return '<div class="kartu kpi-mini"><span class="baris antara"><span class="redup kecil">' + x[0] + '</span>' + ikon(x[3], 'k') + '</span><span class="nilai angka ' + x[2] + '">' + fmt.angka(x[1]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="kartu tanpa-pad"><div class="alat-tabel"><span class="chip ' + (d.siap || d.demo ? 'ok' : 'tolak') + '">' + ikon('chat', 'k') + ' ' + esc(prov) + (d.demo ? ' (simulasi demo)' : d.siap ? ' · siap' : ' · token belum diisi') + '</span>' + K.pilih('status', [{ v: '', l: 'Semua status' }, 'Antre', 'Proses', 'Terkirim', 'Gagal', 'Batal'], st.status || '', { attr: 'data-filter' }) + '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari nama atau isi pesan" value="' + esc(st.q || '') + '"></div>' +
      '<span class="dorong baris"><button class="btn kecil" data-aksi="segarkan">' + ikon('refresh', 'k') + ' Segarkan</button>' + (info() ? (r.Gagal ? '<button class="btn kecil" data-aksi="ulang">' + ikon('refresh', 'k') + ' Kirim ulang gagal</button>' : '') + (r.Antre ? '<button class="btn kecil bahaya" data-aksi="hentikan">' + ikon('x', 'k') + ' Hentikan blast</button>' : '') : '') + '</span></div>' +
      K.tabel({ kolom: [
        { label: 'Penerima', nilai: function (x) { return '<b>' + esc(x.nama || '-') + '</b><br><small class="redup angka">' + esc(x.tujuan) + '</small>'; } },
        { label: 'Pesan', nilai: function (x) { return '<span class="redup kecil" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:420px">' + esc(x.pesan) + '</span>'; }, hp: 'sembunyi' },
        { label: 'Jenis', nilai: function (x) { return '<span class="chip garis">' + esc(x.jenis) + '</span>'; }, hp: 'sembunyi' },
        { label: 'Status', nilai: function (x) { return K.chip(x.status) + (x.percobaan > 1 ? ' <small class="redup">' + x.percobaan + '×</small>' : '') + (x.status === 'Gagal' && x.respons ? '<br><small class="merah">' + esc(x.respons) + '</small>' : ''); } },
        { label: 'Waktu', nilai: function (x) { return '<small class="redup">' + fmt.relatif(x.terkirim_pada || x.dijadwalkan) + '</small>'; } }
      ], rows: d.rows.filter(function (x) { var q = String(st.q || '').toLowerCase(); return (!st.status || x.status === st.status) && (!q || (x.nama + ' ' + x.pesan).toLowerCase().indexOf(q) >= 0); }), st: st, per: 20, kartuHp: true, kosong: 'Belum ada pesan', ikonKosong: 'send' }) + '</div>';
    ctx.aksi('segarkan', function () { Data.ambil('wa.status', {}, { paksa: true }).then(function () { Router.tampilkan({ diam: true }); }); });
    ctx.aksi('ulang', function () { T('wa.ulang', {}).then(function (x) { UI.toast(x.pesan); Router.muatUlang(); }, UI.galat); });
    ctx.aksi('hentikan', function () { UI.konfirmasi('Hentikan blast?', 'Pesan blast yang masih antre dibatalkan. Notifikasi transaksi tetap dikirim.', { ya: 'Hentikan', bahaya: true }).then(function (y) { if (y) T('wa.hentikan', {}).then(function (x) { UI.toast(x.pesan); Router.muatUlang(); }, UI.galat); }); });
  }

  /* ====================================================================
     KEGIATAN & DOKUMEN (F-30..F-32)
     ==================================================================== */
  var IKON_JENIS = { 'Kerja Bakti': 'sparkles', '17-an': 'trending', Rapat: 'users', Sosial: 'leaf' };
  var WARNA_JENIS = { 'Kerja Bakti': ['#2E8B57', '#0F3D24'], '17-an': ['#E5484D', '#8B1E22'], Rapat: ['#3B6EA8', '#1E3A5F'], Sosial: ['#D9822B', '#8A4B12'] };
  Router.daftar('kegiatan', {
    judul: 'Kegiatan & Dokumen', kerangka: 'kartu',
    izin: function () { return Sesi.peran() !== 'petugas'; },
    muat: function (q, st) { return (q.tab || (st && st.tab)) === 'dokumen' ? [['dokumen.list', {}]] : [['kegiatan.list', {}], ['dokumen.list', {}]]; },
    fab: function () { return info() ? { ikon: 'plus', label: 'Kegiatan baru', aksi: function () { formKegiatan({}); } } : null; },
    render: function (ctx) {
      var st = ctx.st, tab = st.tab = ctx.q.tab || st.tab || 'kegiatan';
      var muat = tab === 'dokumen' ? [Q('dokumen.list', {})] : [Q('kegiatan.list', {}), Q('dokumen.list', {})];
      return Promise.all(muat).then(function (h) {
        if (ctx.basi()) return;
        var aksi = info() ? (tab === 'dokumen' ? '<button class="btn utama" data-aksi="dok-baru">' + ikon('upload') + ' Unggah Dokumen</button>' : '<button class="btn utama" data-aksi="keg-baru">' + ikon('plus') + ' Kegiatan Baru</button>') : '';
        var html = K.kepala('Kegiatan & Dokumen', 'Arsip dokumentasi kegiatan warga dan pusat dokumen resmi.', aksi) + '<div class="baris antara wrap" style="margin-bottom:4px">' + K.tab([{ id: 'kegiatan', label: 'Kegiatan', ikon: 'calendar' }, { id: 'dokumen', label: 'Pusat Dokumen', ikon: 'folder' }], tab);
        if (tab === 'kegiatan') {
          var d = h[0], th = st.tahun || '';
          html += '<div class="tab-kapsul">' + [{ v: '', l: 'Semua' }].concat(d.tahun.map(function (y) { return { v: y, l: y }; })).map(function (y) { return '<button class="' + (String(th) === String(y.v) ? 'aktif' : '') + '" data-aksi="tahun" data-v="' + y.v + '" style="min-height:38px;padding:0 16px">' + y.l + '</button>'; }).join('') + '</div></div>';
          var rows = d.rows.filter(function (x) { return (!th || x.tahun === String(th)) && (!st.jenis || x.jenis === st.jenis); });
          html += '<div class="baris wrap" style="margin-bottom:16px">' + K.pilih('jenis', [{ v: '', l: 'Semua jenis' }, 'Kerja Bakti', '17-an', 'Rapat', 'Sosial'], st.jenis || '', { attr: 'data-filter' }) + '</div>' +
            '<div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));margin-bottom:22px">' + (rows.length ? rows.map(function (x) { var wn = WARNA_JENIS[x.jenis] || ['#1B6B3F', '#0F3D24']; return '<button class="kartu-media" data-aksi="keg" data-id="' + esc(x.kegiatan_id) + '"><div class="media" style="background:linear-gradient(135deg,' + wn[0] + ',' + wn[1] + ')">' + (x.sampul ? '<img loading="lazy" alt="" src="' + esc(x.sampul) + '">' : ikon(IKON_JENIS[x.jenis] || 'image', 'b')) + '<span class="chip">' + esc(x.jenis) + '</span>' + (x.akses === 'Pengurus' ? '<span class="chip gelap" style="left:auto;right:12px;position:absolute;top:12px">' + ikon('lock', 'k') + ' Pengurus</span>' : '') + '</div><div class="isi"><span class="redup kecil">' + fmt.tgl(x.tanggal) + '</span><b style="font-size:15.5px">' + esc(x.judul) + '</b><span class="baris antara redup kecil"><span class="baris">' + ikon('image', 'k') + ' ' + x.jumlah_foto + ' Foto · ' + x.jumlah_berkas + ' Berkas</span><span class="hijau baris tebal">Lihat ' + ikon('arrow-right', 'k') + '</span></span></div></button>'; }).join('') : '<div class="kartu" style="grid-column:1/-1">' + K.kosong('calendar', 'Belum ada kegiatan', info() ? 'Buat kegiatan dan unggah foto dokumentasi.' : '') + '</div>') + '</div>' +
            '<div class="kartu"><div class="kartu-judul"><div><h3>Dokumen Terbaru</h3><small>Berkas resmi yang siap diunduh</small></div><button class="btn kecil" data-aksi="ke-dok">Semua Dokumen ' + ikon('arrow-right', 'k') + '</button></div><div class="grid-auto">' + h[1].slice(0, 3).map(kartuDok).join('') + '</div></div>';
        } else {
          var dok = h[0], q = String(st.q || '').toLowerCase();
          html += '</div><div class="baris wrap" style="margin-bottom:16px">' + K.pilih('kategori', [{ v: '', l: 'Semua kategori' }, 'AD/ART', 'Surat Edaran', 'Formulir', 'Notulen', 'LPJ', 'Lainnya'], st.kategori || '', { attr: 'data-filter' }) + '<div class="cari-kecil">' + ikon('search') + '<input data-cari placeholder="Cari judul dokumen" value="' + esc(st.q || '') + '"></div></div>';
          var rd = dok.filter(function (x) { return (!st.kategori || x.kategori === st.kategori) && (!q || x.judul.toLowerCase().indexOf(q) >= 0); });
          html += '<div class="grid-auto">' + (rd.length ? rd.map(kartuDok).join('') : '<div class="kartu" style="grid-column:1/-1">' + K.kosong('folder', 'Tidak ada dokumen') + '</div>') + '</div>';
        }
        ctx.el.innerHTML = html;
        ctx.aksi('tab', function (t) { st.tab = t.getAttribute('data-id'); Router.ganti({ tab: st.tab }); Router.tampilkan({ tetapGulir: true }); });
        ctx.aksi('tahun', function (t) { st.tahun = t.getAttribute('data-v'); Router.tampilkan({ diam: true }); });
        ctx.aksi('keg', function (t) { detailKegiatan(t.getAttribute('data-id')); });
        ctx.aksi('keg-baru', function () { formKegiatan({}); });
        ctx.aksi('dok-baru', function () { formDokumen({}); });
        ctx.aksi('ke-dok', function () { Router.ke('kegiatan?tab=dokumen'); });
        ctx.aksi('dok-hapus', function (t) { UI.konfirmasi('Hapus dokumen?', 'Dokumen tidak lagi tampil di aplikasi.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('dokumen.hapus', { dokumen_id: t.getAttribute('data-id') }).then(function () { UI.toast('Dokumen dihapus.'); Router.muatUlang(); }, UI.galat); }); });
        ctx.aksi('dok-buka', function (t) { var u = t.getAttribute('data-url'); if (/^data:/.test(u)) UI.lihatBerkas({ dataUrl: u, tipe: u.slice(5, 20) }); else window.open(u, '_blank', 'noopener'); });
        pasangFilter(ctx, st);
      });
    }
  });
  function kartuDok(x) {
    var pdf = /pdf/.test(x.tipe), gbr = /image/.test(x.tipe);
    return '<div class="kartu rapat baris" style="align-items:flex-start"><span class="ikon-kotak ' + (pdf ? 'bahaya' : gbr ? 'info' : '') + '">' + ikon(pdf ? 'file' : gbr ? 'image' : 'file') + '</span><span class="teks potong" style="flex:1"><b class="potong" style="display:block">' + esc(x.judul) + '</b><span class="baris wrap" style="gap:6px;margin-top:4px">' + K.chip(x.akses) + '<span class="chip garis">' + esc(x.kategori) + '</span><small class="redup">' + fmt.ukuran(x.ukuran) + ' · ' + fmt.tgl(x.tanggal) + '</small></span></span><span class="baris" style="gap:2px"><button class="btn-ikon" style="width:40px;height:40px" data-aksi="dok-buka" data-url="' + esc(x.url) + '" aria-label="Buka / unduh">' + ikon('download', 'k') + '</button>' + (info() ? '<button class="btn kecil hantu merah" data-aksi="dok-hapus" data-id="' + esc(x.dokumen_id) + '" aria-label="Hapus">' + ikon('trash', 'k') + '</button>' : '') + '</span></div>';
  }
  function detailKegiatan(id) {
    var d = UI.dialog({ judul: 'Memuat…', ukuran: 'lebar', isi: '<div class="skel" style="height:300px"></div>' });
    Q('kegiatan.detail', { kegiatan_id: id }).then(function (x) {
      $('#dlg-j', d.el).textContent = x.judul;
      var foto = x.berkas.filter(function (b) { return b.gambar; }), lain = x.berkas.filter(function (b) { return !b.gambar; });
      $('.dialog-isi', d.el).innerHTML = '<div class="baris wrap" style="margin:-8px 0 14px">' + K.chip('', x.jenis) + K.chip(x.akses) + '<span class="redup kecil">' + fmt.hari(x.tanggal) + '</span></div><p class="redup" style="white-space:pre-line">' + esc(x.deskripsi || '') + '</p>' +
        '<h4 style="margin:18px 0 10px">Foto dokumentasi (' + foto.length + ')</h4>' + (foto.length ? '<div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px">' + foto.map(function (b, i) { return '<button class="kartu-media" data-foto="' + i + '" style="border-radius:14px"><div class="media" style="aspect-ratio:4/3"><img loading="lazy" alt="' + esc(b.nama) + '" src="' + esc(b.thumb || b.url) + '"></div></button>'; }).join('') + '</div>' : '<p class="redup">Belum ada foto.</p>') +
        (lain.length ? '<h4 style="margin:18px 0 10px">Berkas (proposal, LPJ)</h4><div class="daftar">' + lain.map(function (b) { return '<a class="item" href="' + esc(b.url) + '" target="_blank" rel="noopener"><span class="ikon-kotak netral">' + ikon('file') + '</span><span class="teks"><b>' + esc(b.nama) + '</b></span>' + ikon('external', 'k') + '</a>'; }).join('') + '</div>' : '') +
        (x.folder_drive_url ? '<p style="margin-top:16px"><a class="btn kecil" href="' + esc(x.folder_drive_url) + '" target="_blank" rel="noopener">' + ikon('folder', 'k') + ' Buka folder Google Drive</a></p>' : '') +
        (info() ? '<form class="tumpuk" style="margin-top:18px;border-top:1px solid var(--border);padding-top:16px" id="f-unggah-keg"><b>Tambah foto / berkas</b><input type="file" multiple accept="image/*,application/pdf" name="berkas" class="input"><div class="baris"><button class="btn bahaya kecil" type="button" data-hapus-keg>' + ikon('trash', 'k') + ' Hapus kegiatan</button><button class="btn utama kecil dorong" type="submit">' + ikon('upload', 'k') + ' Unggah</button></div></form>' : '');
      $$('[data-foto]', d.el).forEach(function (b) { b.onclick = function () { var f = foto[+b.getAttribute('data-foto')]; UI.lihatBerkas({ url: /^data:/.test(f.url) ? f.url : (f.thumb || f.url).replace('sz=w800', 'sz=w2000'), dataUrl: /^data:/.test(f.url) ? f.url : (f.thumb || f.url).replace('sz=w800', 'sz=w2000'), tipe: f.tipe }); }; });
      var fu = $('#f-unggah-keg', d.el);
      if (fu) {
        fu.addEventListener('submit', function (e) { e.preventDefault(); var files = Array.prototype.slice.call($('[name=berkas]', fu).files, 0, 8), btn = $('[type=submit]', fu); if (!files.length) return; setSibuk(btn, true); Promise.all(files.map(function (f) { return kompres(f, { maksMB: 10 }); })).then(function (berkas) { return T('kegiatan.simpan', Object.assign({}, x, { berkas: berkas })); }).then(function (r) { UI.toast(r.diunggah + ' berkas diunggah.'); d.tutup(); Router.muatUlang(); }, function (er) { setSibuk(btn, false); UI.galat(er); }); });
        $('[data-hapus-keg]', fu).onclick = function () { UI.konfirmasi('Hapus kegiatan?', 'Kegiatan hilang dari daftar. Folder Google Drive tetap tersimpan.', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('kegiatan.hapus', { kegiatan_id: x.kegiatan_id }).then(function (r) { UI.toast(r.pesan); d.tutup(); Router.muatUlang(); }, UI.galat); }); };
      }
    }, function (er) { d.tutup(); UI.galat(er); });
  }
  function formKegiatan(x) {
    var d = UI.dialog({ judul: 'Kegiatan baru', sub: 'Folder Google Drive dibuat otomatis: Kegiatan/{tahun}/{judul}', isi: '<form><div class="form-grid">' + K.isian({ nama: 'judul', label: 'Judul kegiatan', wajib: true, penuh: true, placeholder: 'Kerja Bakti Saluran Air Blok A–C' }) + K.isian({ nama: 'jenis', label: 'Jenis', jenis: 'select', opsi: ['Kerja Bakti', '17-an', 'Rapat', 'Sosial'] }) + K.isian({ nama: 'tanggal', label: 'Tanggal', jenis: 'date', nilai: fmt.hariIni(), wajib: true }) + K.isian({ nama: 'akses', label: 'Akses', jenis: 'select', opsi: [{ v: 'Publik', l: 'Publik (semua warga)' }, { v: 'Pengurus', l: 'Khusus pengurus' }] }) + K.isian({ nama: 'deskripsi', label: 'Deskripsi', jenis: 'textarea', penuh: true }) +
      '<div class="isian penuh"><label for="keg-berkas">Foto dokumentasi, proposal, LPJ (maks 8 berkas)</label><input id="keg-berkas" type="file" multiple accept="image/*,application/pdf" name="berkas_file"><span class="bantu">Foto dikompres otomatis (maks 1600 px) sebelum diunggah.</span></div></div><div class="dialog-kaki"><button class="btn utama" type="submit">Simpan kegiatan</button></div></form>',
      kirim: function (v, dd) { var files = Array.prototype.slice.call($('#keg-berkas', dd.el).files, 0, 8); return Promise.all(files.map(function (f) { return kompres(f, { maksMB: 10 }); })).then(function (berkas) { v.berkas = berkas; return T('kegiatan.simpan', v); }).then(function (r) { UI.toast('Kegiatan disimpan' + (r.diunggah ? ' dengan ' + r.diunggah + ' berkas.' : '.')); Router.muatUlang(); }); } });
  }
  function formDokumen() {
    var d = UI.dialog({ judul: 'Unggah dokumen', ukuran: 'sempit', isi: '<form class="tumpuk lega">' + K.isian({ nama: 'judul', label: 'Judul dokumen', wajib: true }) + '<div class="form-grid">' + K.isian({ nama: 'kategori', label: 'Kategori', jenis: 'select', opsi: ['AD/ART', 'Surat Edaran', 'Formulir', 'Notulen', 'LPJ', 'Lainnya'] }) + K.isian({ nama: 'akses', label: 'Akses', jenis: 'select', opsi: [{ v: 'Publik', l: 'Publik' }, { v: 'Pengurus', l: 'Pengurus' }] }) + '</div>' + zonaUnggah('berkas', 'Pilih berkas (PDF/gambar, maks 10 MB)', 'Dibagikan sebagai tautan baca-saja') + '<div class="dialog-kaki"><button class="btn utama" type="submit">Unggah</button></div></form>',
      kirim: function (v) { if (!v.berkas) throw new ApiError('VALIDATION', 'Pilih berkas dokumen.'); return T('dokumen.simpan', v).then(function () { UI.toast('Dokumen diunggah.'); Router.muatUlang(); }); } });
    pasangUnggah(d.el, { maksMB: 10, maksPx: 2200, mutu: 0.8 });
  }

  /* ====================================================================
     ASPIRASI: laporan lingkungan (F-51) & polling (F-50)
     ==================================================================== */
  var ubahStatus = function () { return Sesi.boleh(['superadmin', 'admin', 'petugas']); };
  Router.daftar('aspirasi', {
    judul: 'Aspirasi & Layanan', kerangka: 'kartu',
    muat: function (q, st) { return (q.tab || (st && st.tab)) === 'polling' ? [['polling.list', {}]] : [['tiket.list', {}]]; },
    fab: function () { return Sesi.boleh(['warga', 'admin', 'sekretaris', 'petugas']) ? { ikon: 'plus', label: 'Buat laporan', aksi: function () { WH.formLaporan(); } } : null; },
    render: function (ctx) {
      var st = ctx.st, tab = st.tab = ctx.q.tab || st.tab || 'laporan', petugas = Sesi.peran() === 'petugas';
      if (petugas) tab = st.tab = 'laporan';
      return Q(tab === 'polling' ? 'polling.list' : 'tiket.list', {}).then(function (d) {
        if (ctx.basi()) return;
        var aksi = tab === 'polling' ? (info() ? '<button class="btn utama" data-aksi="poll-baru">' + ikon('plus') + ' Buat Polling</button>' : '') : (Sesi.boleh(['warga', 'admin', 'sekretaris', 'petugas']) ? '<button class="btn utama" data-aksi="lapor">' + ikon('plus') + ' Buat Laporan</button>' : '');
        ctx.el.innerHTML = K.kepala('Aspirasi & Layanan', Sesi.peran() === 'warga' ? 'Laporkan masalah lingkungan dan ikut menentukan keputusan warga.' : 'Pantau laporan masalah lingkungan dan jajak pendapat warga.', aksi) + (petugas ? '' : K.tab([{ id: 'laporan', label: 'Laporan Lingkungan', ikon: 'message' }, { id: 'polling', label: 'Polling', ikon: 'poll' }], tab)) + '<div id="isi-tab"></div>';
        if (tab === 'polling') tampilPolling(ctx, st, d); else tampilTiket(ctx, st, d);
        ctx.aksi('tab', function (t) { st.tab = t.getAttribute('data-id'); Router.ganti({ tab: st.tab }); Router.tampilkan({ tetapGulir: true }); });
        ctx.aksi('lapor', function () { WH.formLaporan(); });
        ctx.aksi('poll-baru', function () { formPolling(); });
      });
    }
  });
  function kartuTiket(t) {
    return '<button class="kartu rapat tumpuk" style="text-align:left;gap:10px" data-aksi="tiket" data-id="' + esc(t.tiket_id) + '"><span class="baris antara"><span class="chip garis">' + ikon(WH.ikonKategoriTiket(t.kategori), 'k') + ' ' + esc(t.kategori) + '</span>' + K.chip(t.status) + '</span><b style="font-size:15px">' + esc(t.judul) + '</b>' + (t.lokasi ? '<span class="redup kecil baris">' + ikon('pin', 'k') + esc(t.lokasi) + '</span>' : '') +
      '<span class="baris antara" style="border-top:1px solid var(--border);padding-top:10px"><span class="baris kecil">' + K.avatar(t.pelapor) + esc(t.pelapor) + (t.rumah !== '-' ? ' (' + esc(t.rumah) + ')' : '') + '</span><span class="redup kecil">' + fmt.relatif(t.dibuat_pada) + '</span></span>' + (t.ada_foto ? '<span class="redup kecil baris">' + ikon('image', 'k') + ' ada foto</span>' : '') + '</button>';
  }
  function tampilTiket(ctx, st, d) {
    var w = $('#isi-tab', ctx.el), warga = Sesi.peran() === 'warga', f = st.f || '';
    var rows = d.rows.filter(function (t) { return !f || t.status === f; });
    var filter = '<div class="tab-kapsul">' + [['', 'Semua'], ['Open', 'Open'], ['Proses', 'Proses'], ['Selesai', 'Selesai']].map(function (x) { return '<button class="' + (f === x[0] ? 'aktif' : '') + '" data-aksi="f-tiket" data-v="' + x[0] + '" style="min-height:38px">' + x[1] + (x[0] ? ' (' + (d.ringkas[x[0]] || 0) + ')' : '') + '</button>'; }).join('') + '</div>';
    if (warga || G.innerWidth < 1024 || f) w.innerHTML = filter + '<div class="grid-auto" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">' + (rows.length ? rows.map(kartuTiket).join('') : '<div class="kartu" style="grid-column:1/-1">' + K.kosong('message', warga ? 'Belum ada laporan' : 'Tidak ada laporan', warga ? 'Laporkan lampu mati, sampah menumpuk, atau masalah keamanan di sekitar Anda.' : '') + '</div>') + '</div>';
    else w.innerHTML = filter + '<div class="kolom-kanban">' + ['Open', 'Proses', 'Selesai'].map(function (s) { var l = rows.filter(function (t) { return t.status === s; }); return '<div class="tumpuk"><div class="baris antara" style="padding:0 4px">' + K.chip(s) + '<span class="redup kecil">' + l.length + '</span></div>' + (l.length ? l.map(kartuTiket).join('') : '<div class="kartu rapat redup kecil" style="text-align:center">Kosong</div>') + '</div>'; }).join('') + '</div>';
    ctx.aksi('f-tiket', function (t) { st.f = t.getAttribute('data-v'); Router.tampilkan({ diam: true }); });
    ctx.aksi('tiket', function (t) { detailTiket(d.rows.filter(function (x) { return x.tiket_id === t.getAttribute('data-id'); })[0]); });
  }
  function detailTiket(t) {
    var d = UI.dialog({ judul: t.judul, sub: t.kode + ' · dilaporkan ' + fmt.relatif(t.dibuat_pada),
      isi: '<div class="baris wrap" style="margin:-6px 0 12px"><span class="chip garis">' + esc(t.kategori) + '</span>' + K.chip(t.status) + '</div>' + (t.ada_foto ? '<div id="foto-tiket" style="border-radius:16px;overflow:hidden;margin-bottom:14px;background:var(--bg-panel);min-height:160px;display:grid;place-items:center"><div class="skel" style="width:100%;height:220px"></div></div>' : '') +
        '<p style="white-space:pre-line">' + esc(t.deskripsi) + '</p><div class="daftar" style="margin-top:10px">' + [['Lokasi', t.lokasi || '-'], ['Pelapor', t.pelapor + (t.rumah !== '-' ? ' · Blok ' + t.rumah : '')], ['Ditangani', t.ditangani_oleh || '-'], ['Catatan', t.catatan || '-'], ['Diperbarui', fmt.tglJam(t.diperbarui_pada)]].map(function (x) { return '<div class="item" style="padding:8px 0"><span class="redup" style="width:100px">' + x[0] + '</span><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
        (t.ada_foto_tindak ? '<div style="margin-top:14px"><b>Foto bukti penanganan</b><div id="foto-tindak" style="border-radius:16px;overflow:hidden;margin-top:8px;background:var(--bg-panel);min-height:160px;display:grid;place-items:center"><div class="skel" style="width:100%;height:220px"></div></div></div>' : '') +
        (ubahStatus() ? '<form class="tumpuk" style="margin-top:16px;border-top:1px solid var(--border);padding-top:14px"><b>Perbarui status</b><div class="segmen" style="display:grid;grid-template-columns:repeat(3,1fr)">' + ['Open', 'Proses', 'Selesai'].map(function (s) { return '<button type="button" data-st="' + s + '" class="' + (s === t.status ? 'aktif' : '') + '">' + s + '</button>'; }).join('') + '</div><input type="hidden" name="status" value="' + esc(t.status) + '">' + K.isian({ nama: 'catatan', label: 'Catatan untuk pelapor (dikirim via WA)', placeholder: 'Mis. teknisi menuju lokasi' }) + zonaUnggah('foto', t.ada_foto_tindak ? 'Ganti foto bukti penanganan (opsional)' : 'Foto bukti penanganan (opsional)', 'Mis. foto setelah diperbaiki/dibersihkan', { accept: 'image/*' }) + '<div class="dialog-kaki"><button class="btn utama" type="submit">Simpan status</button></div></form>' : ''),
      kirim: ubahStatus() ? function (v) { v.tiket_id = t.tiket_id; return T('tiket.status', v).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }); } : null });
    $$('[data-st]', d.el).forEach(function (b) { b.onclick = function () { $$('[data-st]', d.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); $('[name=status]', d.el).value = b.getAttribute('data-st'); }; });
    if (ubahStatus()) pasangUnggah(d.el);
    if (t.ada_foto_tindak) T('berkas.ambil', { ref: 'tiket-tindak', id: t.tiket_id }).then(function (f) { var el = $('#foto-tindak', d.el); if (el) { el.innerHTML = '<img alt="Foto bukti penanganan" src="' + f.dataUrl + '" style="width:100%;max-height:360px;object-fit:cover;cursor:zoom-in">'; el.onclick = function () { UI.lihatBerkas(f); }; } }, function () { var el = $('#foto-tindak', d.el); if (el) el.innerHTML = '<span class="redup kecil">Foto tidak tersedia</span>'; });
    if (t.ada_foto) T('berkas.ambil', { ref: 'tiket', id: t.tiket_id }).then(function (f) { var el = $('#foto-tiket', d.el); if (el) el.innerHTML = '<img alt="Foto laporan" src="' + f.dataUrl + '" style="width:100%;max-height:360px;object-fit:cover;cursor:zoom-in">'; if (el) el.onclick = function () { UI.lihatBerkas(f); }; }, function () { var el = $('#foto-tiket', d.el); if (el) el.innerHTML = '<span class="redup kecil">Foto tidak tersedia</span>'; });
  }
  WH.formLaporan = function () {
    var d = UI.dialog({ judul: 'Laporkan masalah lingkungan', sub: 'Pengurus/petugas akan menindaklanjuti; status dikabarkan lewat WhatsApp.', isi: '<form><div class="form-grid">' + K.isian({ nama: 'judul', label: 'Judul singkat', wajib: true, penuh: true, placeholder: 'Lampu jalan Blok B mati' }) + K.isian({ nama: 'kategori', label: 'Kategori', jenis: 'select', opsi: ['Lampu', 'Sampah', 'Keamanan', 'Saluran Air', 'Jalan', 'Lainnya'] }) + K.isian({ nama: 'lokasi', label: 'Lokasi', placeholder: 'Depan B-03' }) + K.isian({ nama: 'deskripsi', label: 'Deskripsi', jenis: 'textarea', wajib: true, penuh: true }) + '<div class="penuh">' + zonaUnggah('foto', 'Tambahkan foto (opsional)', 'Foto membantu petugas memahami masalah', { accept: 'image/*' }) + '</div></div><div class="dialog-kaki"><button class="btn utama" type="submit">' + ikon('send', 'k') + ' Kirim laporan</button></div></form>',
      kirim: function (v) { return T('tiket.simpan', v).then(function (r) { UI.toast(r.pesan); if (Router.sekarang && /aspirasi|dashboard/.test(Router.sekarang.id)) Router.muatUlang(); else Router.ke('aspirasi'); }); } });
    pasangUnggah(d.el);
  };
  function tampilPolling(ctx, st, rows) {
    var w = $('#isi-tab', ctx.el);
    w.innerHTML = rows.length ? '<div class="grid-2">' + rows.map(function (p) {
      var bisa = p.aktif && p.pilihan_saya == null && p.boleh_pilih;
      return '<div class="kartu tumpuk"><div class="baris antara wrap"><span class="chip ' + (p.aktif ? 'ok' : 'garis') + '">' + ikon('poll', 'k') + ' ' + (p.aktif ? 'Polling Aktif' : 'Selesai') + '</span><span class="redup kecil">' + (p.aktif && p.sisa_hari != null ? 'Sisa ' + Math.max(0, p.sisa_hari) + ' hari · ' : '') + p.total + ' suara · 1 suara/' + p.satu_suara_per.toLowerCase() + '</span></div><h3 style="font-size:18px">' + esc(p.pertanyaan) + '</h3><div class="tumpuk" style="gap:8px">' +
        p.hasil.map(function (h, i) { var dipilih = p.pilihan_saya === i, tag = bisa ? 'button' : 'div'; return '<' + tag + ' class="opsi-polling' + (dipilih ? ' dipilih' : '') + '"' + (bisa ? ' type="button" data-aksi="vote" data-id="' + esc(p.polling_id) + '" data-i="' + i + '"' : '') + '><span class="baris antara"><span>' + esc(h.opsi) + (dipilih ? ' ' + ikon('check', 'k') : '') + '</span>' + (bisa ? '' : '<b>' + h.persen + '%</b>') + '</span>' + (bisa ? '' : '<div class="bar-h" style="height:8px;background:#EEF0EE;border:0"><i style="width:' + h.persen + '%;background:' + (dipilih ? 'var(--primary-700)' : 'var(--primary-300)') + '"></i></div>') + '</' + tag + '>'; }).join('') + '</div>' +
        (bisa ? '<p class="redup kecil">Ketuk salah satu pilihan untuk memberi suara. Hasil tampil setelah Anda memilih.</p>' : p.pilihan_saya != null ? '<p class="hijau kecil">Terima kasih, suara Anda tercatat.</p>' : '') +
        (info() ? '<div class="baris" style="justify-content:flex-end">' + (p.aktif ? '<button class="btn kecil" data-aksi="tutup-poll" data-id="' + esc(p.polling_id) + '">Tutup polling</button>' : '') + '<button class="btn kecil bahaya" data-aksi="hapus-poll" data-id="' + esc(p.polling_id) + '">' + ikon('trash', 'k') + '</button></div>' : '') + '</div>';
    }).join('') + '</div>' : '<div class="kartu">' + K.kosong('poll', 'Belum ada polling', info() ? 'Buat polling untuk menentukan jadwal kerja bakti, warna cat gapura, dll.' : '') + '</div>';
    ctx.aksi('vote', function (t) { var p = rows.filter(function (x) { return x.polling_id === t.getAttribute('data-id'); })[0], i = +t.getAttribute('data-i'); UI.konfirmasi('Pilih "' + esc(p.hasil[i].opsi) + '"?', 'Suara tidak dapat diubah setelah dikirim.', { ya: 'Kirim suara' }).then(function (y) { if (y) T('polling.vote', { polling_id: p.polling_id, pilihan: i }, { sesudah: [['polling.list', {}]] }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }, UI.galat); }); });
    ctx.aksi('tutup-poll', function (t) { T('polling.tutup', { polling_id: t.getAttribute('data-id') }).then(function (r) { UI.toast(r.pesan); Router.muatUlang(); }, UI.galat); });
    ctx.aksi('hapus-poll', function (t) { UI.konfirmasi('Hapus polling beserta suaranya?', '', { ya: 'Hapus', bahaya: true }).then(function (y) { if (y) T('polling.hapus', { polling_id: t.getAttribute('data-id') }).then(function () { Router.muatUlang(); }, UI.galat); }); });
  }
  function formPolling() {
    var d = UI.dialog({ judul: 'Buat polling', isi: '<form><div class="form-grid">' + K.isian({ nama: 'pertanyaan', label: 'Pertanyaan', wajib: true, penuh: true, placeholder: 'Jadwal kerja bakti bulan ini?' }) + '<div class="isian penuh"><span class="lbl">Pilihan jawaban</span><div class="tumpuk" id="opsi-poll" style="gap:8px">' + [1, 2, 3].map(function (i) { return '<input class="input" name="opsi" data-opsi placeholder="Pilihan ' + i + '">'; }).join('') + '</div><button type="button" class="btn kecil hantu" data-tambah-opsi style="justify-self:start">' + ikon('plus', 'k') + ' Tambah pilihan</button></div>' +
      K.isian({ nama: 'mulai', label: 'Mulai', jenis: 'date', nilai: fmt.hariIni() }) + K.isian({ nama: 'selesai', label: 'Batas waktu', jenis: 'date', wajib: true }) + K.isian({ nama: 'satu_suara_per', label: 'Satu suara per', jenis: 'select', opsi: [{ v: 'Rumah', l: 'Rumah (1 KK 1 suara)' }, { v: 'Warga', l: 'Warga (tiap akun)' }] }) + '</div><div class="dialog-kaki"><button class="btn utama" type="submit">Terbitkan polling</button></div></form>',
      kirim: function (v, dd) { v.opsi = $$('[data-opsi]', dd.el).map(function (i) { return i.value.trim(); }).filter(Boolean); return T('polling.simpan', v).then(function () { UI.toast('Polling diterbitkan.'); Router.muatUlang(); }); } });
    $('[data-tambah-opsi]', d.el).onclick = function () { var w = $('#opsi-poll', d.el); if (w.children.length >= 10) return; var i = document.createElement('input'); i.className = 'input'; i.setAttribute('data-opsi', ''); i.placeholder = 'Pilihan ' + (w.children.length + 1); w.appendChild(i); i.focus(); };
  }
})(window);
