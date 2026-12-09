/* =====================================================================
   WargaHub — INTI KLIEN (gas-scale-turbo2 §4)
   util · API (POST text/plain tanpa preflight, ulang otomatis untuk baca) ·
   Data (SWR 30 dtk, dedupe, batch per tik, epoch tulis, prefetch, sessionStorage) ·
   Sesi (boot tunggal, F5 tanpa menunggu) · Router (skeleton > 90 ms, penjaga seq) ·
   komponen UI (toast, dialog, chip, grafik SVG, tabel data, unggah + kompres)
   ===================================================================== */
(function (G) {
  'use strict';
  var CFG = G.CONFIG || {};
  var DEMO = !CFG.GAS_API_URL || /[?&]demo=1/.test(location.search);
  G.MODE_DEMO = DEMO;

  /* ---------------- util ---------------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function keDate(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var fmt = {
    rp: function (n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-Rp ' : 'Rp ') + Math.abs(n).toLocaleString('id-ID'); },
    rpPendek: function (n) { n = Number(n) || 0; var a = Math.abs(n); return a >= 1e9 ? 'Rp ' + (n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M' : a >= 1e6 ? 'Rp ' + (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : a >= 1e3 ? 'Rp ' + Math.round(n / 1e3) + ' rb' : 'Rp ' + n; },
    angka: function (n) { return (Number(n) || 0).toLocaleString('id-ID'); },
    tgl: function (s) { var d = keDate(s); return d ? d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() : '-'; },
    tglPendek: function (s) { var d = keDate(s); return d ? d.getDate() + ' ' + BLN[d.getMonth()] : '-'; },
    hari: function (s) { var d = keDate(s); return d ? HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] : '-'; },
    jam: function (s) { var d = keDate(s); return d ? pad(d.getHours()) + '.' + pad(d.getMinutes()) : ''; },
    tglJam: function (s) { var d = keDate(s); return d ? d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad(d.getHours()) + '.' + pad(d.getMinutes()) : '-'; },
    periode: function (p) { p = String(p || ''); var m = +p.slice(5, 7); return m ? BULAN[m - 1] + ' ' + p.slice(0, 4) : p; },
    periodePendek: function (p) { p = String(p || ''); var m = +p.slice(5, 7); return m ? BLN[m - 1] + ' ' + p.slice(0, 4) : p; },
    relatif: function (s) {
      var d = keDate(s); if (!d) return '';
      var det = Math.round((Date.now() - d.getTime()) / 1000);
      if (det < 0) { var h = Math.ceil(-det / 86400); return h <= 1 ? 'besok' : h + ' hari lagi'; }
      if (det < 60) return 'baru saja'; if (det < 3600) return Math.floor(det / 60) + ' menit lalu'; if (det < 86400) return Math.floor(det / 3600) + ' jam lalu';
      if (det < 172800) return 'kemarin'; if (det < 604800) return Math.floor(det / 86400) + ' hari lalu';
      return fmt.tgl(s);
    },
    ukuran: function (b) { b = Number(b) || 0; return b > 1048576 ? (b / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; },
    hariIni: function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    periodeIni: function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); },
    geserPeriode: function (p, n) { var y = +p.slice(0, 4), m = +p.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + pad(m + 1); },
    inisial: function (n) { var p = String(n || '?').replace(/^(bpk|bapak|ibu|bu|pak)\.?\s+/i, '').split(/\s+/).filter(Boolean); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
  };

  /* ---------------- Bilah progres ---------------- */
  var Muat = {
    n: 0, el: null,
    mulai: function () { this.el = this.el || $('#progres'); if (!this.el) return; this.n++; this.el.classList.add('jalan'); this.el.style.width = Math.min(85, 20 + this.n * 25) + '%'; },
    selesai: function () { if (!this.el) return; this.n = Math.max(0, this.n - 1); if (!this.n) { this.el.style.width = '100%'; var el = this.el; setTimeout(function () { if (!Muat.n) { el.classList.remove('jalan'); el.style.width = '0'; } }, 220); } }
  };

  /* ---------------- API ---------------- */
  var BACA = {};
  function aksiBaca(d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
  aksiBaca('auth.boot auth.perumahan auth.rumahPublik dash.pengurus dash.warga cari.global rumah.list rumah.detail warga.list iuran.list potongan.list tagihan.list tagihan.mine bayar.antrean bayar.riwayat bayar.detail bayar.kwitansi kwitansi.cek kas.list kas.ringkasan lapkeu.data info.list agenda.list kegiatan.list kegiatan.detail dokumen.list polling.list tiket.list pengguna.list audit.list wa.status wa.template.list wa.pratinjau set.perumahan tenant.list rahasia.status berkas.ambil');
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);

  var API = {
    putus: false, lastMs: 0, versiServer: '',
    siapkan: function (action, payload) {
      payload = payload || {};
      if (Sesi.me && Sesi.me.peran === 'superadmin' && Sesi.hid && !payload._hid && action !== 'batch') payload._hid = Sesi.hid;
      if (action === 'batch') (payload.calls || []).forEach(function (c) { c.payload = API.siapkan(c.action, c.payload); });
      return payload;
    },
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: Sesi.token || '', payload: API.siapkan(action, JSON.parse(JSON.stringify(payload || {}))) };
      if (o.sesudah) req.payload._sesudah = o.sesudah.map(function (x) { return [x[0], API.siapkan(x[0], JSON.parse(JSON.stringify(x[1] || {})))]; });
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) Sesi.simpanToken(res.tokenBaru);
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch' && action !== 'notif.kuras') Data.setelahTulis(o.sesudah, res.sesudah);
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
      var jalan = DEMO ? G.DemoServer.panggil(req) : (function () {
        var ctrl = G.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
        return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
          .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }, function (e) { clearTimeout(batas); throw e; })
          .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } });
      })();
      return jalan.then(function (res) {
        self.putus = false; Status.online(true);
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true; Status.online(false);
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
      });
    },
    hangatkan: function (lingkup) {
      if (DEMO) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };
  var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);
  var Status = { online: function (ok) { document.documentElement.classList.toggle('luring', !ok); } };

  /* ---------------- Data: SWR + dedupe + epoch + batch + prefetch ---------------- */
  var Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
      return this._jaringan(a, p, k, false, o.paksa);
    },
    _jaringan: function (a, p, k, latar, segarkan) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pp = segarkan ? Object.assign({ _fresh: true }, p || {}) : p;
      var pr = this._antre(a, pp, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) Sesi.simpanToken(r.tokenBaru);
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (G.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  function Q(a, p, o) { return Data.ambil(a, p, o); }
  function T(a, p, o) { return API.panggil(a, p, o); }

  /* ---------------- Sesi ---------------- */
  var Sesi = {
    token: '', me: null, boot: null, uid: '', hid: '',
    init: function () { try { this.token = localStorage.getItem('wh_token') || ''; this.uid = localStorage.getItem('wh_uid') || ''; this.hid = localStorage.getItem('wh_hid') || ''; } catch (e) { } },
    simpanToken: function (t) { this.token = t; try { localStorage.setItem('wh_token', t); } catch (e) { } },
    simpan: function (token, me) { this.simpanToken(token); this.uid = me.id; try { localStorage.setItem('wh_uid', me.id); } catch (e) { } },
    terapkanBoot: function (b) {
      this.boot = b; this.me = b.me; this.uid = b.me.id;
      if (b.me.peran === 'superadmin' && b.hid) { this.hid = b.hid; try { localStorage.setItem('wh_hid', b.hid); } catch (e) { } }
      try { localStorage.setItem('wh_uid', b.me.id); sessionStorage.setItem('boot_' + b.me.id, JSON.stringify(b)); } catch (e) { }
    },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    muatBoot: function () { return API.panggil('auth.boot', {}, {}).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
    hapus: function () {
      Data.hapusSemua();
      try { sessionStorage.removeItem('boot_' + this.uid); localStorage.removeItem('wh_token'); localStorage.removeItem('wh_hid'); } catch (e) { }
      this.token = ''; this.me = null; this.boot = null; this.hid = '';
    },
    berakhir: function (pesan) { if (!this.token) return; this.hapus(); if (G.App) App.layarMasuk(pesan || 'Sesi berakhir. Silakan masuk kembali.'); },
    gantiTenant: function (hid) { this.hid = hid; try { localStorage.setItem('wh_hid', hid); } catch (e) { } Data.hapusSemua(); return this.muatBoot(); },
    peran: function () { return this.me ? this.me.peran : ''; },
    boleh: function (daftar) { return daftar.indexOf(this.peran()) >= 0; }
  };

  /* ---------------- Router ---------------- */
  var Halaman = {}, HST = {};
  var Router = {
    seq: 0, sekarang: null,
    daftar: function (id, def) { Halaman[id] = def; },
    parse: function () {
      var h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?'), id = (i >= 0 ? h.slice(0, i) : h).split('/')[0] || '', q = {};
      if (i >= 0) h.slice(i + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
      return { id: id, q: q };
    },
    ke: function (jalur) { if (location.hash === '#/' + jalur) Router.tampilkan(); else location.hash = '#/' + jalur; },
    ganti: function (q) { var r = this.parse(), s = Object.keys(q).filter(function (k) { return q[k] !== '' && q[k] != null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&'); history.replaceState(null, '', '#/' + r.id + (s ? '?' + s : '')); },
    tampilkan: function (o) {
      o = o || {};
      var r = this.parse(), def = Halaman[r.id], self = this;
      if (!def || (def.izin && !def.izin())) { var b = (Sesi.boot && Sesi.boot.beranda) || 'dashboard'; if (r.id !== b) { history.replaceState(null, '', '#/' + b); r = this.parse(); def = Halaman[r.id]; } if (!def) return; }
      var seq = ++this.seq, isi = $('#isi'), el = document.createElement('div');
      el.className = 'isi-hal' + (o.diam ? ' diam' : '');
      if (o.diam) el.style.animation = 'none';
      var hd = {}, nanti = [];
      var ctx = {
        id: r.id, q: r.q, el: el, seq: seq, st: HST[r.id] = HST[r.id] || {},
        basi: function () { return seq !== self.seq; },
        aksi: function (nama, fn) { hd[nama] = fn; },
        nanti: function (fn) { nanti.push(fn); },
        muatUlang: function () { Router.muatUlang(); }
      };
      el.addEventListener('click', function (e) { var t = e.target.closest('[data-aksi]'); if (t && el.contains(t) && hd[t.getAttribute('data-aksi')]) { e.preventDefault(); hd[t.getAttribute('data-aksi')](t, e); } });
      el.addEventListener('change', function (e) { var t = e.target.closest('[data-ubah]'); if (t && hd[t.getAttribute('data-ubah')]) hd[t.getAttribute('data-ubah')](t, e); });
      el.addEventListener('input', function (e) { var t = e.target.closest('[data-ketik]'); if (t && hd[t.getAttribute('data-ketik')]) hd[t.getAttribute('data-ketik')](t, e); });
      var skel = !o.diam && setTimeout(function () { if (seq === self.seq && !(isi.firstElementChild && isi.firstElementChild.classList.contains('memuat-ulang'))) isi.innerHTML = Kerangka[def.kerangka || 'kartu'](); }, 90);
      var gulir = o.diam ? G.scrollY : 0;
      this.sekarang = { id: r.id, def: def };
      if (G.App) App.tandaiMenu(r.id, def);
      return Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
        clearTimeout(skel); if (ctx.basi()) return;
        isi.replaceChildren(el); isi.setAttribute('data-seq', seq);
        document.title = (typeof def.judul === 'function' ? def.judul() : def.judul) + ' · ' + ((Sesi.boot && Sesi.boot.perumahan && Sesi.boot.perumahan.nama) || 'WargaHub');
        if (o.diam) G.scrollTo(0, gulir); else if (!o.tetapGulir) G.scrollTo(0, 0);
        nanti.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
      }).catch(function (er) {
        clearTimeout(skel); if (ctx.basi()) return;
        console.error(er);
        isi.innerHTML = '<div class="kartu"><div class="kosong"><div class="ikon-kotak bahaya">' + ikon('offline', 'b') + '</div><b>' + esc(er.code === 'JARINGAN' ? 'Tidak dapat terhubung' : 'Halaman gagal dimuat') + '</b><p>' + esc(er.message || er) + '</p><p style="margin-top:14px"><button class="btn utama" onclick="Router.muatUlang(true)">' + ikon('refresh') + ' Coba lagi</button></p></div></div>';
      });
    },
    muatUlang: function (paksa) {
      var cur = $('#isi > .isi-hal'); if (cur) cur.classList.add('memuat-ulang');
      if (paksa) Data.setelahTulis();
      return this.tampilkan({ tetapGulir: true });
    },
    segarkanDiam: debounce(function () { if (!$('.lapisan')) Router.tampilkan({ diam: true }); }, 120)
  };
  var Kerangka = {
    kartu: function () { return '<div class="kepala-hal"><div><div class="skel" style="width:240px;height:40px"></div><div class="skel" style="width:320px;height:16px;margin-top:10px"></div></div></div><div class="grid-2"><div class="skel" style="height:220px;border-radius:20px"></div><div class="skel" style="height:220px;border-radius:20px"></div></div>'; },
    tabel: function () { return '<div class="kepala-hal"><div><div class="skel" style="width:260px;height:40px"></div><div class="skel" style="width:340px;height:16px;margin-top:10px"></div></div></div><div class="skel" style="height:48px;width:360px;border-radius:999px;margin-bottom:18px"></div><div class="kartu tumpuk">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div class="skel" style="height:44px"></div>'; }).join('') + '</div>'; },
    dasbor: function () { return '<div class="kepala-hal"><div><div class="skel" style="width:220px;height:44px"></div><div class="skel" style="width:300px;height:16px;margin-top:10px"></div></div></div><div class="grid-kpi">' + [1, 2, 3, 4].map(function () { return '<div class="skel" style="height:196px;border-radius:20px"></div>'; }).join('') + '</div><div class="grid-3"><div class="skel" style="height:330px;border-radius:20px"></div><div class="skel" style="height:330px;border-radius:20px"></div><div class="skel" style="height:330px;border-radius:20px"></div></div>'; }
  };

  /* ---------------- UI: toast, dialog, konfirmasi ---------------- */
  var UI = {
    toast: function (pesan, jenis) {
      var w = $('#toast'); if (!w) return;
      var t = document.createElement('div'); t.className = 'toast ' + (jenis || 'ok'); t.setAttribute('role', 'status');
      t.innerHTML = ikon(jenis === 'galat' ? 'alert' : jenis === 'info' ? 'info' : 'check-circle') + '<span>' + esc(pesan) + '</span>';
      w.appendChild(t); setTimeout(function () { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 300); }, jenis === 'galat' ? 5200 : 3200);
    },
    galat: function (er) { UI.toast((er && er.message) || String(er), 'galat'); },
    dialog: function (o) {
      var lap = document.createElement('div'); lap.className = 'lapisan';
      lap.innerHTML = '<div class="dialog ' + (o.ukuran || '') + '" role="dialog" aria-modal="true" aria-labelledby="dlg-j"><div class="dialog-kepala"><div><h2 id="dlg-j">' + esc(o.judul || '') + '</h2>' + (o.sub ? '<p>' + esc(o.sub) + '</p>' : '') + '</div><button class="tutup-x" type="button" aria-label="Tutup">' + ikon('x') + '</button></div><div class="dialog-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="dialog-kaki">' + o.kaki + '</div>' : '') + '</div>';
      var fokusAwal = document.activeElement, tutup = function (v) { lap.remove(); document.removeEventListener('keydown', esc_); if (fokusAwal && fokusAwal.focus) fokusAwal.focus(); if (o.saatTutup) o.saatTutup(v); };
      var esc_ = function (e) { if (e.key === 'Escape') tutup(); };
      lap.addEventListener('mousedown', function (e) { if (e.target === lap) tutup(); });
      $('.tutup-x', lap).onclick = function () { tutup(); };
      document.addEventListener('keydown', esc_);
      document.body.appendChild(lap);
      var f = $('input:not([type=hidden]):not([readonly]),select,textarea', lap); if (f && G.innerWidth > 640) setTimeout(function () { f.focus(); }, 60);
      var d = { el: lap, isi: $('.dialog', lap), tutup: tutup };
      lap.addEventListener('click', function (e) { var t = e.target.closest('[data-aksi]'); if (t && o.aksi && o.aksi[t.getAttribute('data-aksi')]) { e.preventDefault(); o.aksi[t.getAttribute('data-aksi')](t, d, e); } });
      if (o.kirim) { var form = $('form', lap); if (form) form.addEventListener('submit', function (e) { e.preventDefault(); var btn = $('[type=submit]', lap) || $('.dialog-kaki .btn.utama', lap); bersihGalat(form); setSibuk(btn, true); Promise.resolve().then(function () { return o.kirim(ambilForm(form), d, btn); }).then(function (tetap) { setSibuk(btn, false); if (tetap !== true) tutup(true); }, function (er) { setSibuk(btn, false); tandaiGalat(form, er); }); }); }
      return d;
    },
    konfirmasi: function (judul, pesan, o) {
      o = o || {};
      return new Promise(function (ok) {
        var d = UI.dialog({ judul: judul, ukuran: 'sempit', isi: '<p class="redup" style="font-size:14.5px">' + pesan + '</p>' + (o.alasan ? '<form><div class="isian" style="margin-top:16px"><label for="alasan-k">' + esc(o.alasan) + '</label><textarea id="alasan-k" name="alasan" required placeholder="' + esc(o.placeholder || '') + '"></textarea><span class="galat">Wajib diisi</span></div></form>' : ''),
          kaki: '<button class="btn" type="button" data-aksi="batal">Batal</button><button class="btn ' + (o.bahaya ? 'bahaya isi' : 'utama') + '" type="button" data-aksi="ya">' + esc(o.ya || 'Ya, lanjutkan') + '</button>',
          /* tutup(nilai) — bukan tutup() — agar saatTutup tidak lebih dulu menjawab "tidak" (dulu setiap konfirmasi selalu batal) */
          aksi: { batal: function (t, d) { d.tutup(false); ok(false); }, ya: function (t, d) { if (o.alasan) { var v = $('#alasan-k', d.el).value.trim(); if (!v) { $('#alasan-k', d.el).closest('.isian').classList.add('salah'); return; } d.tutup(v); ok(v); } else { d.tutup(true); ok(true); } } },
          saatTutup: function (v) { if (v === undefined) ok(false); } });
      });
    },
    lihatBerkas: function (b) {
      var w = document.createElement('div'); w.className = 'pratinjau-bukti'; w.title = 'Klik untuk menutup';
      w.innerHTML = /pdf/.test(b.tipe || b.dataUrl) ? '<iframe src="' + esc(b.dataUrl || b.url) + '" title="Pratinjau berkas"></iframe>' : '<img alt="Pratinjau berkas" src="' + esc(b.dataUrl || b.url) + '">';
      w.onclick = function () { w.remove(); }; document.body.appendChild(w);
    }
  };
  function setSibuk(btn, ya) { if (!btn) return; btn.classList.toggle('sibuk', !!ya); btn.disabled = !!ya; }
  function ambilForm(form) {
    var o = {};
    $$('input,select,textarea', form).forEach(function (el) {
      if (!el.name || el.disabled) return;
      if (el.type === 'checkbox') { if (el.hasAttribute('data-banyak')) { (o[el.name] = o[el.name] || []); if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; }
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else if (el.type === 'file') { if (el._berkas) o[el.name] = el._berkas; }
      else if (el.multiple) o[el.name] = Array.prototype.filter.call(el.options, function (x) { return x.selected; }).map(function (x) { return x.value; });
      else o[el.name] = el.value.trim();
    });
    return o;
  }
  function bersihGalat(form) { $$('.isian.salah', form).forEach(function (x) { x.classList.remove('salah'); }); }
  function tandaiGalat(form, er) {
    var f = er && er.fields; var ada = false;
    if (f) Object.keys(f).forEach(function (k) { var el = form.querySelector('[name="' + k + '"]'); var w = el && el.closest('.isian'); if (w) { w.classList.add('salah'); var g = $('.galat', w); if (g) g.textContent = f[k]; ada = true; } });
    UI.galat(er);
    var pertama = $('.isian.salah input,.isian.salah select,.isian.salah textarea', form); if (pertama) pertama.focus();
    return ada;
  }

  /* ---------------- Komponen ---------------- */
  /* Gambar dari Google Drive: tautan /file/d/ID/view adalah HALAMAN, bukan gambar.
     Ubah ke alamat gambar langsung (thumbnail), cadangan lh3, lalu ikon bawaan bila tetap gagal. */
  function urlGambar(u) {
    u = String(u || '');
    var m = /drive\.google\.com\/(?:file\/d\/|thumbnail\?id=|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/.exec(u) || /googleusercontent\.com\/d\/([\w-]{20,})/.exec(u);
    return m ? { utama: 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400', cadangan: 'https://lh3.googleusercontent.com/d/' + m[1] + '=w400' } : { utama: u, cadangan: '' };
  }
  document.addEventListener('error', function (e) {
    var t = e.target; if (!t || t.tagName !== 'IMG' || !t.hasAttribute('data-logo')) return;
    var c = t.getAttribute('data-cadangan'); if (c) { t.removeAttribute('data-cadangan'); t.src = c; return; }
    var s = document.createElement('span'); s.innerHTML = ikon('logo'); if (s.firstChild) t.replaceWith(s.firstChild); else t.remove();
  }, true);
  var K = {
    logo: function (u, gaya) { var g = urlGambar(u); return '<img alt="Logo" data-logo referrerpolicy="no-referrer" src="' + esc(g.utama) + '"' + (g.cadangan ? ' data-cadangan="' + esc(g.cadangan) + '"' : '') + (gaya ? ' style="' + gaya + '"' : '') + '>'; },
    chip: function (s, teks) {
      var m = { Lunas: 'lunas', Disetujui: 'lunas', Terverifikasi: 'lunas', Terkirim: 'lunas', Selesai: 'lunas', Aktif: 'lunas', Publik: 'lunas',
        Menunggu: 'menunggu', 'Menunggu Verifikasi': 'menunggu', Proses: 'menunggu', Antre: 'menunggu', Sewa: 'info', Disewakan: 'info', Penyewa: 'info', Undangan: 'info', Pengurus: 'garis',
        Belum: 'tolak', 'Belum Bayar': 'tolak', Ditolak: 'tolak', Gagal: 'tolak', Terlambat: 'tolak', Menunggak: 'tolak', Darurat: 'tolak', Open: 'tolak', Nonaktif: 'garis', Batal: 'garis', Kosong: 'garis', Pemilik: 'lunas', Rutin: 'ok' };
      var lbl = teks || (s === 'Belum' ? 'Belum Bayar' : s === 'Sewa' ? 'Disewakan' : s === 'Pemilik' ? 'Dihuni Pemilik' : s);
      return '<span class="chip ' + (m[s] || '') + '">' + esc(lbl) + '</span>';
    },
    avatar: function (nama, cls) { var n = 0; String(nama || '').split('').forEach(function (c) { n = (n + c.charCodeAt(0)) % 6; }); return '<span class="avatar p' + (n + 1) + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + esc(fmt.inisial(nama)) + '</span>'; },
    kosong: function (ik, judul, teks, tombol) { return '<div class="kosong"><div class="ikon-kotak">' + ikon(ik || 'inbox', 'b') + '</div><b>' + esc(judul) + '</b>' + (teks ? '<p>' + esc(teks) + '</p>' : '') + (tombol ? '<p style="margin-top:14px">' + tombol + '</p>' : '') + '</div>'; },
    kepala: function (judul, sub, aksi) { return '<div class="kepala-hal"><div><h1>' + esc(judul) + '</h1>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' + (aksi ? '<div class="aksi-hal">' + aksi + '</div>' : '') + '</div>'; },
    tab: function (daftar, aktif, nama) { return '<div class="tab-kapsul" role="tablist">' + daftar.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (t.id === aktif) + '" class="' + (t.id === aktif ? 'aktif' : '') + '" data-aksi="' + (nama || 'tab') + '" data-id="' + t.id + '">' + (t.ikon ? ikon(t.ikon, 'k') : '') + esc(t.label) + (t.n ? '<span class="lencana">' + t.n + '</span>' : '') + '</button>'; }).join('') + '</div>'; },
    pilih: function (nama, opsi, nilai, o) { o = o || {}; return '<select class="input kapsul" ' + (o.attr || '') + ' name="' + nama + '" aria-label="' + esc(o.label || nama) + '">' + opsi.map(function (x) { var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x; return '<option value="' + esc(v) + '"' + (String(v) === String(nilai) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>'; },
    isian: function (o) {
      var id = 'f-' + o.nama + '-' + Math.random().toString(36).slice(2, 6), at = (o.wajib ? ' required' : '') + (o.attr ? ' ' + o.attr : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '');
      var inp;
      if (o.jenis === 'select') inp = '<select id="' + id + '" name="' + o.nama + '"' + at + '>' + (o.opsi || []).map(function (x) { var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x; return '<option value="' + esc(v) + '"' + (String(v) === String(o.nilai == null ? '' : o.nilai) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>';
      else if (o.jenis === 'textarea') inp = '<textarea id="' + id + '" name="' + o.nama + '"' + at + '>' + esc(o.nilai || '') + '</textarea>';
      else inp = '<input id="' + id + '" name="' + o.nama + '" type="' + (o.jenis || 'text') + '" value="' + esc(o.nilai == null ? '' : o.nilai) + '"' + at + '>';
      return '<div class="isian' + (o.penuh ? ' penuh' : '') + '"><label for="' + id + '">' + esc(o.label) + (o.wajib ? ' <span class="merah">*</span>' : '') + '</label>' + inp + (o.bantu ? '<span class="bantu">' + esc(o.bantu) + '</span>' : '') + '<span class="galat">Wajib diisi</span></div>';
    },
    cek: function (nama, label, nilai) { return '<label class="cek"><input type="checkbox" name="' + nama + '"' + (nilai ? ' checked' : '') + '> ' + esc(label) + '</label>'; },
    /* grafik batang kapsul (referensi Project Analytics) */
    batang: function (label, nilai, o) {
      o = o || {}; var maks = Math.max.apply(null, nilai.concat([1])), iPuncak = nilai.indexOf(maks), warna = ['v1', 'v2', '', 'v1', '', 'v2', 'v1', '', 'v2', 'v1', '', 'v2'];
      return '<div class="batang" role="img" aria-label="' + esc(o.aria || 'Grafik') + '">' + label.map(function (l, i) {
        var v = nilai[i], kosong = (o.depan && o.depan[i]) || !v, h = kosong ? 38 + (i * 13 % 30) : Math.max(14, Math.round(v / maks * 100));
        return '<div class="kol"><div class="bar ' + (kosong ? 'kosong' : i === iPuncak ? 'puncak' : warna[i % 12]) + '" style="height:' + h + '%" title="' + esc(l + ': ' + fmt.rp(v)) + '">' + (i === iPuncak && v ? '<span class="label-nilai">' + esc(o.labelNilai ? o.labelNilai(v) : fmt.rpPendek(v)) + '</span>' : '') + '</div><span class="lbl">' + esc(l) + '</span></div>';
      }).join('') + '</div>';
    },
    /* gauge setengah lingkaran: segmen [{nilai, warna|pola}] */
    gauge: function (seg, tengah, sub) {
      var tot = seg.reduce(function (s, x) { return s + x.nilai; }, 0) || 1, r = 80, keliling = Math.PI * r, mulai = 0, defs = '<defs><pattern id="pola-g" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#F1F3F1"/><rect width="2" height="7" fill="#C9CFCA"/></pattern></defs>';
      var arcs = seg.map(function (s) { var pj = s.nilai / tot * keliling, d = '<path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="' + (s.pola ? 'url(#pola-g)' : s.warna) + '" stroke-width="26" stroke-linecap="' + (s.pola ? 'butt' : 'round') + '" stroke-dasharray="' + Math.max(0, pj - (s.pola ? 0 : 0.01)) + ' ' + keliling + '" stroke-dashoffset="' + (-mulai) + '"/>'; mulai += pj; return d; });
      return '<div class="gauge"><svg viewBox="0 0 200 112" role="img" aria-label="' + esc(tengah + ' ' + (sub || '')) + '">' + defs + '<path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#EEF0EE" stroke-width="26" stroke-linecap="round"/>' + arcs.reverse().join('') + '</svg><div class="tengah"><b>' + esc(tengah) + '</b><small class="redup">' + esc(sub || '') + '</small></div></div>';
    },
    donat: function (seg, judul, sub) {
      var tot = seg.reduce(function (s, x) { return s + x.nilai; }, 0) || 1, r = 60, kel = 2 * Math.PI * r, m = 0;
      var arcs = seg.map(function (s) { var pj = s.nilai / tot * kel, d = '<circle cx="80" cy="80" r="' + r + '" fill="none" stroke="' + s.warna + '" stroke-width="22" stroke-dasharray="' + pj + ' ' + kel + '" stroke-dashoffset="' + (-m) + '" transform="rotate(-90 80 80)"/>'; m += pj; return d; }).join('');
      return '<svg viewBox="0 0 160 160" role="img" aria-label="' + esc(judul) + '"><circle cx="80" cy="80" r="' + r + '" fill="none" stroke="#EEF0EE" stroke-width="22"/>' + arcs + '<text x="80" y="74" text-anchor="middle" font-size="11" fill="#7A817C">' + esc(judul) + '</text><text x="80" y="94" text-anchor="middle" font-size="15" font-weight="700" fill="#151A17">' + esc(sub) + '</text></svg>';
    },
    garis: function (label, seri, o) {
      o = o || {}; var W = 600, H = 170, P = 26, semua = []; seri.forEach(function (s) { s.nilai.forEach(function (v) { if (v != null) semua.push(v); }); });
      var maks = Math.max.apply(null, semua.concat([1])), x = function (i) { return P + i * (W - P * 2) / Math.max(1, label.length - 1); }, y = function (v) { return H - P - v / maks * (H - P * 2); };
      var garisSeri = seri.map(function (s) { var pts = s.nilai.map(function (v, i) { return v == null ? null : x(i).toFixed(1) + ',' + y(v).toFixed(1); }).filter(Boolean); return '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + s.warna + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' + s.nilai.map(function (v, i) { return v == null ? '' : '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="#fff" stroke="' + s.warna + '" stroke-width="2.5"><title>' + esc(label[i] + ': ' + (o.fmt ? o.fmt(v) : v)) + '</title></circle>'; }).join(''); }).join('');
      return '<div class="garis-grafik"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.aria || 'Grafik garis') + '">' + [0, 0.5, 1].map(function (f) { return '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + (P + f * (H - P * 2)) + '" y2="' + (P + f * (H - P * 2)) + '" stroke="#EEF0EE"/>'; }).join('') + garisSeri + label.map(function (l, i) { return '<text x="' + x(i) + '" y="' + (H - 6) + '" font-size="11" fill="#7A817C" text-anchor="middle">' + esc(l) + '</text>'; }).join('') + '</svg></div>';
    },
    /* tabel data: kolom [{label, nilai(r) → html, ekspor(r) → teks, kanan, angka, hp}] dengan cari, halaman & unduh */
    tabel: function (o) {
      var st = o.st || {}, hal = st.hal || 1, per = o.per || 15, rows = o.rows, total = rows.length, maks = Math.max(1, Math.ceil(total / per));
      if (hal > maks) hal = st.hal = maks;
      var potong = rows.slice((hal - 1) * per, hal * per);
      var html = '<div class="tabel-wrap"><table class="tabel ' + (o.kartuHp ? 'kartu-hp' : '') + '"><thead><tr>' + o.kolom.map(function (k) { return '<th class="' + (k.kanan ? 'kanan' : '') + '">' + esc(k.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (potong.length ? potong.map(function (r) { return '<tr>' + o.kolom.map(function (k) { return '<td class="' + (k.kanan ? 'kanan' : '') + '"' + (k.hp ? ' data-hp="' + k.hp + '"' : '') + '>' + k.nilai(r) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + o.kolom.length + '">' + K.kosong(o.ikonKosong || 'inbox', o.kosong || 'Belum ada data', o.kosongSub || '') + '</td></tr>') + '</tbody></table></div>';
      if (total > per) html += '<div class="halaman-nav"><span>Menampilkan ' + ((hal - 1) * per + 1) + '–' + Math.min(total, hal * per) + ' dari ' + total + '</span><span class="baris"><button class="btn kecil" data-aksi="hal" data-hal="' + (hal - 1) + '"' + (hal <= 1 ? ' disabled' : '') + '>' + ikon('chev-left', 'k') + ' Sebelumnya</button><button class="btn kecil" data-aksi="hal" data-hal="' + (hal + 1) + '"' + (hal >= maks ? ' disabled' : '') + '>Berikutnya ' + ikon('chev-right', 'k') + '</button></span></div>';
      else if (total) html += '<div class="halaman-nav"><span>' + total + ' baris</span></div>';
      return html;
    },
    tombolUnduh: function () { return '<button class="btn kecil" data-aksi="unduh-xlsx">' + ikon('sheet', 'k') + ' Unduh Excel</button><button class="btn kecil" data-aksi="unduh-pdf">' + ikon('download', 'k') + ' Unduh PDF</button>'; }
  };
  /* ekspor data tabel yang sama dengan yang tampil di layar */
  function eksporTabel(jenis, o) {
    var kol = o.kolom.filter(function (k) { return k.ekspor; }), baris = o.rows.map(function (r) { return kol.map(function (k) { return k.ekspor(r); }); });
    var nama = (o.nama || 'laporan').replace(/[^\w-]+/g, '-') + '-' + fmt.hariIni();
    var ph = Sesi.boot && Sesi.boot.perumahan ? Sesi.boot.perumahan.nama : 'WargaHub';
    if (jenis === 'xlsx') { Ekspor.unduh(Ekspor.xlsx([{ nama: o.judul, judul: o.judul, subjudul: ph + (o.sub ? ' · ' + o.sub : ''), kolom: kol.map(function (k) { return { label: k.label, angka: k.angka }; }), baris: baris }]), nama + '.xlsx'); UI.toast('File Excel diunduh.'); return Promise.resolve(); }
    if (jenis === 'csv') { Ekspor.unduh(Ekspor.csv(kol, baris), nama + '.csv'); return Promise.resolve(); }
    UI.toast('Menyiapkan PDF…', 'info');
    return Ekspor.pdfTabel({ instansi: ph + ((Sesi.boot && Sesi.boot.perumahan && Sesi.boot.perumahan.rt_rw) ? ' · ' + Sesi.boot.perumahan.rt_rw : ''), judul: o.judul, subjudul: o.sub || '', ringkasan: o.ringkasan, kolom: kol.map(function (k) { return { label: k.label, angka: k.angka, bobot: k.bobot }; }), baris: baris, total: o.total, catatan: o.catatan })
      .then(function (b) { Ekspor.unduh(b, nama + '.pdf'); UI.toast('File PDF diunduh.'); }, UI.galat);
  }

  /* ---------------- Berkas: kompres gambar di peramban (maks 1600 px, mutu 0,7) ---------------- */
  function bacaDataUrl(file) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { gagal(new Error('Gagal membaca berkas.')); }; r.readAsDataURL(file); }); }
  function kompres(file, o) {
    o = o || {}; var maksMB = o.maksMB || 5;
    if (!file) return Promise.reject(new Error('Tidak ada berkas.'));
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) { if (file.size > maksMB * 1048576) return Promise.reject(new Error('PDF maksimal ' + maksMB + ' MB.')); return bacaDataUrl(file).then(function (d) { return { dataUrl: d, nama: file.name, tipe: 'application/pdf', ukuran: file.size }; }); }
    if (!/^image\//.test(file.type)) { if (o.bebas) return bacaDataUrl(file).then(function (d) { return { dataUrl: d, nama: file.name, tipe: file.type, ukuran: file.size }; }); return Promise.reject(new Error('Pilih gambar (JPG/PNG/WEBP) atau PDF.')); }
    return bacaDataUrl(file).then(function (src) {
      return new Promise(function (ok, gagal) {
        var img = new Image();
        img.onload = function () {
          var maks = o.maksPx || 1600, s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          var hasil = c.toDataURL('image/jpeg', o.mutu || 0.7), uk = Math.round((hasil.length - 23) * 0.75);
          if (uk > file.size && file.size < 1.5 * 1048576 && /jpe?g|png|webp/.test(file.type)) { hasil = src; uk = file.size; }
          if (uk > maksMB * 1048576) return gagal(new Error('Ukuran berkas setelah dikompres masih lebih dari ' + maksMB + ' MB.'));
          ok({ dataUrl: hasil, nama: file.name.replace(/\.\w+$/, '') + '.jpg', tipe: 'image/jpeg', ukuran: uk });
        };
        img.onerror = function () { gagal(new Error('Gambar tidak dapat dibaca.')); };
        img.src = src;
      });
    });
  }
  /* zona unggah: <div class="unggah" data-unggah="nama"> + input file tersembunyi */
  function zonaUnggah(nama, judul, sub, o) {
    o = o || {};
    return '<label class="unggah" data-zona="' + nama + '"><input type="file" name="' + nama + '" accept="' + (o.accept || 'image/*,application/pdf') + '" hidden' + (o.wajib ? ' data-wajib' : '') + '><span class="ikon-kotak">' + ikon('upload', 'b') + '</span><b>' + esc(judul) + '</b><span class="redup kecil">' + esc(sub) + '</span><span class="pratinjau"></span></label>';
  }
  function pasangUnggah(akar, o) {
    o = o || {};
    $$('.unggah input[type=file]', akar).forEach(function (inp) {
      var zona = inp.closest('.unggah'), prv = $('.pratinjau', zona);
      var proses = function (file) {
        if (!file) return;
        prv.innerHTML = '<span class="redup kecil">Mengompres…</span>';
        kompres(file, o).then(function (b) {
          inp._berkas = b;
          prv.innerHTML = (/^data:image/.test(b.dataUrl) ? '<img alt="Pratinjau" src="' + b.dataUrl + '">' : '<span class="chip ok">' + ikon('file', 'k') + ' ' + esc(b.nama) + '</span>') + '<span class="redup kecil">' + esc(b.nama) + ' · ' + fmt.ukuran(b.ukuran) + ' · ketuk untuk mengganti</span>';
          zona.querySelector('b').hidden = true; if (o.saatPilih) o.saatPilih(b);
        }, function (er) { inp._berkas = null; prv.innerHTML = ''; UI.galat(er); });
      };
      inp.addEventListener('change', function () { proses(inp.files[0]); });
      zona.addEventListener('dragover', function (e) { e.preventDefault(); zona.classList.add('seret'); });
      zona.addEventListener('dragleave', function () { zona.classList.remove('seret'); });
      zona.addEventListener('drop', function (e) { e.preventDefault(); zona.classList.remove('seret'); proses(e.dataTransfer.files[0]); });
    });
  }
  function salin(teks) {
    var ok = function () { UI.toast('Disalin ke papan klip.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(teks).then(ok, function () { cadangan(); });
    cadangan();
    function cadangan() { var t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { UI.toast('Salin manual: ' + teks, 'info'); } t.remove(); }
  }
  /* filter lokal halaman: <select data-filter name=..> & <input data-cari> → st, render ulang diam, fokus dipertahankan */
  function pasangFilter(ctx, st) {
    $$('[data-filter]', ctx.el).forEach(function (s) { s.addEventListener('change', function () { st[s.name] = s.value; st.hal = 1; Router.tampilkan({ diam: true }); }); });
    var cari = $('[data-cari]', ctx.el);
    if (cari) cari.addEventListener('input', debounce(function () { st.q = cari.value; st.hal = 1; st._fokus = true; Router.tampilkan({ diam: true }); }, 250));
    ctx.nanti(function () { if (st._fokus) { st._fokus = false; var i = $('[data-cari]', ctx.el); if (i) { i.focus(); var n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { } } } });
    ctx.aksi('hal', function (t) { st.hal = +t.getAttribute('data-hal'); Router.tampilkan({ diam: true }); });
  }
  function kategoriIkon(x) {
    var j = String((x.judul || '') + ' ' + (x.kategori || '')).toLowerCase();
    if (/listrik|lampu|pln/.test(j)) return ['lamp', 'warn']; if (/air|pdam|saluran/.test(j)) return ['droplet', 'info']; if (/ronda|keamanan|satpam|portal/.test(j)) return ['shield', 'bahaya'];
    if (/iuran|bayar|kas/.test(j)) return ['wallet', 'info']; if (/sampah/.test(j)) return ['trash', '']; if (/kerja bakti|fogging|bersih/.test(j)) return ['sparkles', ''];
    if (/darurat/.test(j)) return ['alert', 'bahaya']; if (/rapat|undangan/.test(j)) return ['users', 'info']; return ['megaphone', ''];
  }

  G.$ = $; G.$$ = $$; G.esc = esc; G.fmt = fmt; G.debounce = debounce; G.hashData = hashData;
  G.API = API; G.Data = Data; G.Q = Q; G.T = T; G.Sesi = Sesi; G.Router = Router; G.Halaman = Halaman; G.HST = HST; G.UI = UI; G.K = K; G.Muat = Muat; G.ApiError = ApiError;
  G.setSibuk = setSibuk; G.ambilForm = ambilForm; G.tandaiGalat = tandaiGalat; G.kompres = kompres; G.zonaUnggah = zonaUnggah; G.pasangUnggah = pasangUnggah; G.salin = salin; G.eksporTabel = eksporTabel; G.kategoriIkon = kategoriIkon; G.pasangFilter = pasangFilter; G.aksiBaca = aksiBaca;
  Sesi.init();
})(window);
