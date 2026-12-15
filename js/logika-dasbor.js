/* =====================================================================
   WargaHuma — LOGIKA DASHBOARD (murni)
   Sumber: frontend/js/logika-dasbor.js → backend/Logika_Dasbor.gs
   Dashboard pengurus (KPI, grafik pemasukan, agenda, pengumuman,
   pembayaran terbaru, gauge kepatuhan, saldo kas) dan dashboard warga.
   ===================================================================== */
var CC = (typeof CC !== 'undefined' && CC) || {};
/* Modul didaftarkan malas: aman walau urutan berkas .gs di editor berbeda */
(CC._modul = CC._modul || []).push(function () {
  var U = CC.u;
  var HARI = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];

  function statusRumahPeriode(tagihan, per) {
    var m = {};
    tagihan.forEach(function (t) {
      if (t.periode !== per || t.status === 'Batal') return;
      var s = m[t.rumah_id] || (m[t.rumah_id] = { lunas: 0, menunggu: 0, belum: 0 });
      s[t.status === 'Lunas' ? 'lunas' : t.status === 'Menunggu' ? 'menunggu' : 'belum']++;
    });
    var hasil = { lunas: 0, menunggu: 0, belum: 0, total: 0 };
    Object.keys(m).forEach(function (k) { var s = m[k]; hasil.total++; if (!s.belum && !s.menunggu) hasil.lunas++; else if (!s.belum) hasil.menunggu++; else hasil.belum++; });
    return hasil;
  }
  function pengumumanAktif(hid, blok) {
    var hariIni = U.tgl();
    return CC.semua('Pengumuman', hid).filter(function (x) {
      if (x.mulai && x.mulai > hariIni) return false;
      if (x.berlaku_sampai && x.berlaku_sampai < hariIni) return false;
      if (blok && x.target === 'Blok' && String(x.target_blok).split(',').map(function (s) { return s.trim(); }).indexOf(blok) < 0) return false;
      return true;
    }).sort(function (a, b) { return (U.ya(b.disematkan) - U.ya(a.disematkan)) || String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); })
      .map(function (x) { return { id: x.id, judul: x.judul, isi: x.isi, kategori: x.kategori, berlaku_sampai: x.berlaku_sampai, disematkan: U.ya(x.disematkan), dibuat_pada: x.dibuat_pada, dibuat_oleh: x.dibuat_oleh }; });
  }
  function agendaTerdekat(hid, n) {
    var hariIni = U.tgl();
    return CC.semua('Agenda', hid).filter(function (a) { return a.tanggal >= hariIni; })
      .sort(function (a, b) { return (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai); }).slice(0, n || 1).map(CC.salin);
  }

  CC.aksi('dash.pengurus', ['superadmin', 'admin', 'bendahara', 'sekretaris'], function (ctx, p) {
    var hid = CC.perluHid(ctx), now = U.now(), per = U.periode(), perLalu = U.geserPeriode(per, -1), hariIni = U.tgl();
    var tagihan = CC.semua('Tagihan', hid), kas = CC.semua('BukuKas', hid), ph = CC.perumahan(hid);
    var rumahAktif = CC.rumahAktif(hid), rumahLalu = CC.bacaRingkasan(hid, 'rumah_aktif|' + perLalu);
    var kini = statusRumahPeriode(tagihan, per), lalu = statusRumahPeriode(tagihan, perLalu);
    var menunggak = {}; tagihan.forEach(function (t) { if (t.status === 'Belum' && t.jatuh_tempo && t.jatuh_tempo < hariIni) menunggak[t.rumah_id] = 1; });
    var nMenunggu = CC.semua('Pembayaran', hid).filter(function (b) { return b.status === 'Menunggu'; }).length;

    /* grafik pemasukan iuran: minggu ini (Sen–Min) atau 12 bulan */
    var iuran = kas.filter(function (r) { return r.jenis === 'Masuk' && r.kategori === 'Iuran'; }), grafik;
    if (p.mode === 'bulan') {
      var label = [], nilai = [], depan = [];
      for (var i = 11; i >= 0; i--) { var pp = U.geserPeriode(per, -i); label.push(U.BLN[+pp.slice(5) - 1]); nilai.push(iuran.filter(function (r) { return String(r.tanggal).indexOf(pp) === 0; }).reduce(function (s, r) { return s + U.num(r.nominal); }, 0)); depan.push(false); }
      grafik = { mode: 'bulan', label: label, nilai: nilai, depan: depan, keterangan: '12 bulan terakhir' };
      grafik.perubahan = nilai[10] ? Math.round((nilai[11] - nilai[10]) / nilai[10] * 100) : null;
    } else {
      var senin = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
      var hari = [], val = [], dpn = [], lalu7 = 0;
      for (var d = 0; d < 7; d++) {
        var tg = U.tgl(new Date(senin.getFullYear(), senin.getMonth(), senin.getDate() + d)), tgL = U.tgl(new Date(senin.getFullYear(), senin.getMonth(), senin.getDate() + d - 7));
        hari.push(HARI[d]); dpn.push(tg > hariIni);
        val.push(iuran.filter(function (r) { return r.tanggal === tg; }).reduce(function (s, r) { return s + U.num(r.nominal); }, 0));
        if (tg <= hariIni) lalu7 += iuran.filter(function (r) { return r.tanggal === tgL; }).reduce(function (s, r) { return s + U.num(r.nominal); }, 0);
      }
      var tot = val.reduce(function (a, b) { return a + b; }, 0);
      grafik = { mode: 'minggu', label: hari, nilai: val, depan: dpn, keterangan: 'Minggu ini (Senin – Minggu)', perubahan: lalu7 ? Math.round((tot - lalu7) / lalu7 * 100) : null };
    }

    /* pembayaran terbaru */
    var rm = CC.peta(CC.semua('Rumah', hid), 'rumah_id'), wg = CC.peta(CC.semua('Warga', hid), 'warga_id'), tg2 = CC.peta(tagihan, 'tagihan_id');
    var bayar = CC.semua('Pembayaran', hid).sort(function (a, b) { return String(b.tgl_bayar).localeCompare(String(a.tgl_bayar)); }).slice(0, 5).map(function (b) {
      var ids = String(b.daftar_tagihan_id).split(','), t0 = tg2[ids[0]], w = wg[b.warga_id];
      var per = []; ids.forEach(function (id) { var t = tg2[id]; if (t && per.indexOf(t.periode) < 0) per.push(t.periode); });
      return { bayar_id: b.bayar_id, nama: w ? w.nama : '-', rumah: CC.labelRumah(rm[b.rumah_id]), keterangan: (t0 ? (ids.length > 1 ? ids.length + ' tagihan' : t0.nama) : 'Iuran') + (per.length ? ' · ' + per.sort().map(U.labelPeriodePendek).join(', ') : ''), total: U.num(b.total), status: b.status, tgl_bayar: b.tgl_bayar };
    });

    var saldo = CC.saldoKas(hid), target = U.num(ph.target_kepatuhan) || 90;
    return {
      perumahan: { nama: ph.nama, rt_rw: ph.rt_rw },
      kpi: {
        rumah_aktif: rumahAktif, rumah_aktif_lalu: rumahLalu === null ? null : U.num(rumahLalu), rumah_total: CC.semua('Rumah', hid).length,
        lunas: kini.lunas, lunas_lalu: lalu.lunas, rumah_ditagih: kini.total,
        menunggu: nMenunggu, menunggak: Object.keys(menunggak).length
      },
      grafik: grafik,
      agenda: agendaTerdekat(hid, 3),
      pengumuman: pengumumanAktif(hid).slice(0, 5),
      pembayaran: bayar,
      kepatuhan: { lunas: kini.lunas, menunggu: kini.menunggu, belum: kini.belum, total: kini.total, persen: kini.total ? Math.round(kini.lunas / kini.total * 100) : 0, target: target, periode: per },
      saldo: { saldo: saldo, per: hariIni, perubahan: CC.ringkasKas(hid, 2).perubahan }
    };
  });

  CC.aksi('dash.warga', ['superadmin', 'admin', 'bendahara', 'sekretaris', 'warga'], function (ctx) {
    var hid = CC.perluHid(ctx), ws = CC.wargaSaya(ctx), per = U.periode(), hariIni = U.tgl(), ph = CC.perumahan(hid);
    var out = { nama: ws.w ? ws.w.nama : ctx.u.nama, rumah: ws.r ? CC.labelRumah(ws.r) : '', perumahan: ph.nama, rt_rw: ph.rt_rw };
    if (ws.r) {
      var tg = CC.semua('Tagihan', hid).filter(function (t) { return t.rumah_id === ws.r.rumah_id && t.status !== 'Batal'; });
      var ini = tg.filter(function (t) { return t.periode === per; }), belum = tg.filter(function (t) { return t.status === 'Belum'; });
      var st = !ini.length ? 'Tidak ada' : ini.every(function (t) { return t.status === 'Lunas'; }) ? 'Lunas' : ini.some(function (t) { return t.status === 'Belum'; }) ? 'Belum Bayar' : 'Menunggu';
      out.iuran = { periode: per, label: U.labelPeriode(per), total: ini.reduce(function (s, t) { return s + U.num(t.nominal); }, 0), status: st,
        jatuh_tempo: ini[0] ? ini[0].jatuh_tempo : '', rincian: ini.map(function (t) { return t.nama.replace(/\s+\w{3}\s+\d{4}$/, ''); }).join(' & '),
        belum_total: belum.reduce(function (s, t) { return s + U.num(t.nominal); }, 0), belum_jumlah: belum.length, terlambat: belum.some(function (t) { return t.jatuh_tempo < hariIni; }) };
      out.tiket = CC.semua('Laporan', hid).filter(function (l) { return ws.w && l.pelapor_warga_id === ws.w.warga_id; })
        .sort(function (a, b) { return String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); }).slice(0, 3)
        .map(function (l) { return { tiket_id: l.tiket_id, kode: '#' + l.tiket_id.slice(-6), judul: l.judul, kategori: l.kategori, status: l.status, dibuat_pada: l.dibuat_pada }; });
    }
    out.pengumuman = pengumumanAktif(hid, ws.r ? ws.r.blok : '').slice(0, 4);
    out.agenda = agendaTerdekat(hid, 2);
    var k = CC.ringkasKas(hid, 6); out.kas = { saldo: k.saldo, perubahan: k.perubahan, tren: k.tren.map(function (t) { return t.masuk - t.keluar; }) };
    out.polling = CC.semua('Polling', hid).filter(function (x) { var s = String(x.selesai || ''); if (s.length === 10) s += ' 23:59:59'; return x.mulai <= hariIni && U.waktu() <= s; }).length;
    return out;
  });
});
