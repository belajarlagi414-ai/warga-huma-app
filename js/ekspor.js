/* =====================================================================
   WargaHuma — EKSPOR: QR code, Excel (.xlsx), CSV, PDF (pdf-lib lokal)
   Tanpa CDN. pdf-lib (vendor/pdf-lib.min.js, MIT) dimuat hanya saat
   pengguna menekan "Unduh PDF"/"Kwitansi".
   ===================================================================== */
(function (G) {
  'use strict';
  /* ------------------------------------------------------------------
     QR Code (mode byte, koreksi galat M, versi 1–10, mask terbaik)
     ------------------------------------------------------------------ */
  var ECC_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOK_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  function rawModul(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function dataCw(v) { return Math.floor(rawModul(v) / 8) - ECC_M[v] * BLOK_M[v]; }
  function gfKali(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; }
  function rsPembagi(d) { var r = []; for (var i = 0; i < d - 1; i++) r.push(0); r.push(1); var root = 1; for (i = 0; i < d; i++) { for (var j = 0; j < r.length; j++) { r[j] = gfKali(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = gfKali(root, 0x02); } return r; }
  function rsSisa(data, div) { var r = div.map(function () { return 0; }); data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= gfKali(c, f); }); }); return r; }
  function qrMatriks(teks) {
    var bytes = (G.CC && CC.utf8e) ? CC.utf8e(teks) : Array.from(new TextEncoder().encode(teks));
    var v = 1; while (v <= 10 && bytes.length + 3 > dataCw(v)) v++;
    if (v > 10) throw new Error('Teks terlalu panjang untuk QR');
    var bits = [], tulis = function (val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    tulis(4, 4); tulis(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { tulis(b, 8); });
    var kap = dataCw(v) * 8; tulis(0, Math.min(4, kap - bits.length)); tulis(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < kap; pad ^= 0xEC ^ 0x11) tulis(pad, 8);
    var cw = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; cw.push(b); }
    /* blok + ECC + selang-seling */
    var nBlok = BLOK_M[v], eccLen = ECC_M[v], rawCw = Math.floor(rawModul(v) / 8), nPendek = nBlok - rawCw % nBlok, pjPendek = Math.floor(rawCw / nBlok);
    var div = rsPembagi(eccLen), blok = [], k = 0;
    for (i = 0; i < nBlok; i++) { var dat = cw.slice(k, k + pjPendek - eccLen + (i < nPendek ? 0 : 1)); k += dat.length; var ecc = rsSisa(dat, div); if (i < nPendek) dat.push(0); blok.push(dat.concat(ecc)); }
    var akhir = [];
    for (i = 0; i < blok[0].length; i++) blok.forEach(function (bl, j) { if (i !== pjPendek - eccLen || j >= nPendek) akhir.push(bl[i]); });
    /* modul */
    var n = v * 4 + 17, M = [], F = [];
    for (i = 0; i < n; i++) { M.push(new Array(n).fill(false)); F.push(new Array(n).fill(false)); }
    var set = function (x, y, d) { M[y][x] = d; F[y][x] = true; };
    for (i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var xx = c[0] + dx, yy = c[1] + dy, dist = Math.max(Math.abs(dx), Math.abs(dy)); if (xx >= 0 && xx < n && yy >= 0 && yy < n) set(xx, yy, dist !== 2 && dist !== 4); } });
    if (v > 1) {
      var na = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2, pos = [6];
      for (var p = n - 7; pos.length < na; p -= step) pos.splice(1, 0, p);
      pos.forEach(function (a, ai) { pos.forEach(function (b, bi) { if ((ai === 0 && bi === 0) || (ai === 0 && bi === na - 1) || (ai === na - 1 && bi === 0)) return; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }); });
    }
    var format = function (mask) {
      var d = (0 << 3) | mask, r = d; for (var t = 0; t < 10; t++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var fb = ((d << 10) | r) ^ 0x5412, bit = function (q) { return ((fb >>> q) & 1) !== 0; };
      for (var q = 0; q <= 5; q++) set(8, q, bit(q));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (q = 9; q < 15; q++) set(14 - q, 8, bit(q));
      for (q = 0; q < 8; q++) set(n - 1 - q, 8, bit(q));
      for (q = 8; q < 15; q++) set(8, n - 15 + q, bit(q));
      set(8, n - 8, true);
    };
    format(0);
    if (v >= 7) { var r = v; for (var t = 0; t < 12; t++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); var vb = (v << 12) | r; for (t = 0; t < 18; t++) { var bt = ((vb >>> t) & 1) !== 0, a = n - 11 + t % 3, bb = Math.floor(t / 3); set(a, bb, bt); set(bb, a, bt); } }
    var ib = 0;
    for (var kanan = n - 1; kanan >= 1; kanan -= 2) {
      if (kanan === 6) kanan = 5;
      for (var vert = 0; vert < n; vert++) for (j = 0; j < 2; j++) {
        var x = kanan - j, naik = ((kanan + 1) & 2) === 0, y = naik ? n - 1 - vert : vert;
        if (!F[y][x] && ib < akhir.length * 8) { M[y][x] = ((akhir[ib >>> 3] >>> (7 - (ib & 7))) & 1) !== 0; ib++; }
      }
    }
    var syarat = [function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; }, function (x) { return x % 3 === 0; }, function (x, y) { return (x + y) % 3 === 0; }, function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; }, function (x, y) { return x * y % 2 + x * y % 3 === 0; }, function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; }, function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }];
    var mask = function (m) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!F[y][x] && syarat[m](x, y)) M[y][x] = !M[y][x]; };
    var penalti = function () {
      var s = 0, gelap = 0, y, x, run;
      for (y = 0; y < n; y++) { run = 1; for (x = 1; x < n; x++) { if (M[y][x] === M[y][x - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } }
      for (x = 0; x < n; x++) { run = 1; for (y = 1; y < n; y++) { if (M[y][x] === M[y - 1][x]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } }
      for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) { var c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) s += 3; }
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (M[y][x]) gelap++;
      var tot = n * n; s += (Math.ceil(Math.abs(gelap * 20 - tot * 10) / tot) - 1) * 10;
      return s;
    };
    var terbaik = 0, min = Infinity;
    for (var m = 0; m < 8; m++) { mask(m); format(m); var pn = penalti(); if (pn < min) { min = pn; terbaik = m; } mask(m); }
    mask(terbaik); format(terbaik);
    return M;
  }
  function qrSvg(teks, ukuran, warna) {
    var M = qrMatriks(teks), n = M.length, q = 4, d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (M[y][x]) d += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + q * 2) + ' ' + (n + q * 2) + '" width="' + (ukuran || 160) + '" height="' + (ukuran || 160) + '" shape-rendering="crispEdges" role="img" aria-label="Kode QR"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="' + (warna || '#0F3D24') + '"/></svg>';
  }

  /* ------------------------------------------------------------------
     ZIP (simpan tanpa kompresi) + XLSX minimal
     ------------------------------------------------------------------ */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(berkas) {
    var enc = new TextEncoder(), bag = [], pusat = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    berkas.forEach(function (f) {
      var nama = enc.encode(f.nama), isi = typeof f.isi === 'string' ? enc.encode(f.isi) : f.isi, c = crc32(isi);
      var kepala = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(isi.length), u32(isi.length), u16(nama.length), u16(0));
      bag.push(new Uint8Array(kepala), nama, isi);
      pusat.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(isi.length), u32(isi.length), u16(nama.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nama);
      off += kepala.length + nama.length + isi.length;
    });
    var pj = pusat.reduce(function (s, a) { return s + a.length; }, 0);
    var akhir = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(berkas.length), u16(berkas.length), u32(pj), u32(off), u16(0)));
    return new Blob(bag.concat(pusat, [akhir]), { type: 'application/zip' });
  }
  function xmlEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kolomHuruf(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  /* lembar: [{nama, judul?, kolom:[{label, lebar?, angka?}], baris:[[...]]}] */
  function xlsx(lembar) {
    var f = [];
    f.push({ nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + lembar.map(function (l, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' });
    f.push({ nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    f.push({ nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + lembar.map(function (l, i) { return '<sheet name="' + xmlEsc(String(l.nama || 'Data').replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' });
    f.push({ nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + lembar.map(function (l, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
    f.push({ nama: 'xl/styles.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF0F3D24"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B6B3F"/></patternFill></fill></fills><borders count="2"><border/><border><bottom style="thin"><color rgb="FFE4E7E4"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1"/><xf fontId="2" applyFont="1"/><xf borderId="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' });
    lembar.forEach(function (l, li) {
      var r = 1, xml = '', cols = l.kolom;
      var sel = function (ci, v, gaya) {
        var ref = kolomHuruf(ci) + r;
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="' + (gaya || 2) + '"><v>' + v + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr" s="' + (gaya || 4) + '"><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
      };
      if (l.judul) { xml += '<row r="' + r + '">' + sel(0, l.judul, 3) + '</row>'; r++; if (l.subjudul) { xml += '<row r="' + r + '">' + sel(0, l.subjudul, 4) + '</row>'; r++; } r++; }
      var rh = r; xml += '<row r="' + r + '">' + cols.map(function (c, ci) { return sel(ci, c.label, 1); }).join('') + '</row>'; r++;
      l.baris.forEach(function (b) { xml += '<row r="' + r + '">' + b.map(function (v, ci) { return sel(ci, cols[ci] && cols[ci].angka ? Number(v) || 0 : v); }).join('') + '</row>'; r++; });
      var lebar = '<cols>' + cols.map(function (c, ci) { var w = c.lebar || Math.min(48, Math.max(10, String(c.label).length + 4, l.baris.slice(0, 200).reduce(function (m, b) { return Math.max(m, String(b[ci] == null ? '' : b[ci]).length + 2); }, 0))); return '<col min="' + (ci + 1) + '" max="' + (ci + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
      f.push({ nama: 'xl/worksheets/sheet' + (li + 1) + '.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="' + rh + '" topLeftCell="A' + (rh + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + lebar + '<sheetData>' + xml + '</sheetData><autoFilter ref="A' + rh + ':' + kolomHuruf(cols.length - 1) + (r - 1) + '"/></worksheet>' });
    });
    var b = zip(f);
    return new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  /* Baca .xlsx (lembar pertama) memakai DecompressionStream bawaan peramban */
  function bacaXlsx(file) {
    return file.arrayBuffer().then(function (buf) {
      var u8 = new Uint8Array(buf), dv = new DataView(buf), entri = {}, dec = new TextDecoder();
      var e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
      if (e < 0) throw new Error('Berkas bukan .xlsx yang valid.');
      var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true);
      for (var i = 0; i < n; i++) {
        var metode = dv.getUint16(p + 10, true), uk = dv.getUint32(p + 20, true), pn = dv.getUint16(p + 28, true), pe = dv.getUint16(p + 30, true), pk = dv.getUint16(p + 32, true), lok = dv.getUint32(p + 42, true);
        var nama = dec.decode(u8.subarray(p + 46, p + 46 + pn)), ln = dv.getUint16(lok + 26, true), le = dv.getUint16(lok + 28, true), mulai = lok + 30 + ln + le;
        entri[nama] = { metode: metode, data: u8.subarray(mulai, mulai + uk) };
        p += 46 + pn + pe + pk;
      }
      var buka = function (nm) { var x = entri[nm]; if (!x) return Promise.resolve(''); if (x.metode === 0) return Promise.resolve(dec.decode(x.data)); return new Response(new Blob([x.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
      var nmSheet = Object.keys(entri).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort()[0];
      return Promise.all([buka('xl/sharedStrings.xml'), buka(nmSheet)]).then(function (h) {
        var dp = new DOMParser(), ss = h[0] ? Array.prototype.map.call(dp.parseFromString(h[0], 'application/xml').getElementsByTagName('si'), function (si) { return Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''); }) : [];
        var doc = dp.parseFromString(h[1], 'application/xml'), baris = [];
        Array.prototype.forEach.call(doc.getElementsByTagName('row'), function (row) {
          var arr = [];
          Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
            var ref = c.getAttribute('r') || '', col = 0; ref.replace(/[A-Z]+/, function (m) { for (var i = 0; i < m.length; i++) col = col * 26 + m.charCodeAt(i) - 64; });
            var t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], is = c.getElementsByTagName('t')[0], val = '';
            if (t === 's' && v) val = ss[+v.textContent] || ''; else if (t === 'inlineStr' && is) val = is.textContent; else if (v) val = v.textContent;
            arr[(col || arr.length + 1) - 1] = val;
          });
          baris.push(arr.map(function (x) { return x == null ? '' : x; }));
        });
        return baris;
      });
    });
  }
  function bacaCsv(teks) {
    var sep = (teks.split('\n')[0].match(/;/g) || []).length > (teks.split('\n')[0].match(/,/g) || []).length ? ';' : (teks.indexOf('\t') > 0 ? '\t' : ',');
    var baris = [], sel = '', row = [], kutip = false;
    teks = teks.replace(/^﻿/, '');
    for (var i = 0; i < teks.length; i++) {
      var ch = teks[i];
      if (kutip) { if (ch === '"') { if (teks[i + 1] === '"') { sel += '"'; i++; } else kutip = false; } else sel += ch; continue; }
      if (ch === '"') kutip = true; else if (ch === sep) { row.push(sel); sel = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && teks[i + 1] === '\n') i++; row.push(sel); baris.push(row); row = []; sel = ''; } else sel += ch;
    }
    if (sel || row.length) { row.push(sel); baris.push(row); }
    return baris.filter(function (r) { return r.join('').trim() !== ''; });
  }
  function csv(kolom, baris) {
    var q = function (v) { v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return new Blob(['﻿' + [kolom.map(function (c) { return q(c.label); }).join(';')].concat(baris.map(function (b) { return b.map(q).join(';'); })).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  }
  function unduh(blob, nama) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ------------------------------------------------------------------
     PDF (pdf-lib, dimuat malas dari berkas lokal)
     ------------------------------------------------------------------ */
  var pdfLibJanji = null;
  function muatPdfLib() {
    if (G.PDFLib) return Promise.resolve(G.PDFLib);
    if (!pdfLibJanji) pdfLibJanji = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = './js/vendor/pdf-lib.min.js'; s.onload = function () { ok(G.PDFLib); }; s.onerror = function () { pdfLibJanji = null; gagal(new Error('Gagal memuat modul PDF. Periksa koneksi lalu coba lagi.')); }; document.head.appendChild(s); });
    return pdfLibJanji;
  }
  function aman(s) { return String(s == null ? '' : s).replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/•/g, '*').replace(/[^\x20-\x7E\xA0-\xFF]/g, ''); }
  function hex(c) { c = c.replace('#', ''); return [parseInt(c.slice(0, 2), 16) / 255, parseInt(c.slice(2, 4), 16) / 255, parseInt(c.slice(4, 6), 16) / 255]; }
  /* Laporan tabel A4 lanskap/potret dengan kop, ringkasan, nomor halaman */
  function pdfTabel(o) {
    return muatPdfLib().then(function (L) {
      return L.PDFDocument.create().then(function (doc) {
        return Promise.all([doc.embedFont(L.StandardFonts.Helvetica), doc.embedFont(L.StandardFonts.HelveticaBold)]).then(function (fn) {
          var F = fn[0], B = fn[1], rgb = function (c) { var h = hex(c); return L.rgb(h[0], h[1], h[2]); };
          var lanskap = o.kolom.length > 6, W = lanskap ? 842 : 595, H = lanskap ? 595 : 842, M = 36, lebarIsi = W - M * 2;
          var total = o.kolom.reduce(function (s, c) { return s + (c.bobot || 1); }, 0), lebar = o.kolom.map(function (c) { return lebarIsi * (c.bobot || 1) / total; });
          var hal, y, nHal = 0;
          var potongTeks = function (t, w, f, ukr) { t = aman(t); if (f.widthOfTextAtSize(t, ukr) <= w) return t; while (t.length > 1 && f.widthOfTextAtSize(t + '...', ukr) > w) t = t.slice(0, -1); return t + '...'; };
          var kepala = function () {
            hal = doc.addPage([W, H]); nHal++; y = H - M;
            if (nHal === 1) {
              hal.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: rgb('#1B6B3F') });
              hal.drawText(aman(o.instansi || 'WargaHuma'), { x: M, y: y - 4, size: 9, font: B, color: rgb('#1B6B3F') });
              hal.drawText(aman(o.judul), { x: M, y: y - 26, size: 18, font: B, color: rgb('#151A17') });
              hal.drawText(aman(o.subjudul || ''), { x: M, y: y - 42, size: 9.5, font: F, color: rgb('#7A817C') });
              y -= 58;
              if (o.ringkasan && o.ringkasan.length) {
                var bw = (lebarIsi - (o.ringkasan.length - 1) * 8) / o.ringkasan.length;
                o.ringkasan.forEach(function (r, i) { var x = M + i * (bw + 8); hal.drawRectangle({ x: x, y: y - 44, width: bw, height: 44, color: rgb('#F5F6F5'), borderColor: rgb('#E4E7E4'), borderWidth: 0.6 }); hal.drawText(aman(r[0]), { x: x + 10, y: y - 16, size: 8, font: F, color: rgb('#7A817C') }); hal.drawText(potongTeks(r[1], bw - 20, B, 12.5), { x: x + 10, y: y - 34, size: 12.5, font: B, color: rgb(r[2] || '#151A17') }); });
                y -= 58;
              }
            }
            hal.drawRectangle({ x: M, y: y - 20, width: lebarIsi, height: 20, color: rgb('#1B6B3F') });
            var x = M; o.kolom.forEach(function (c, i) { var t = potongTeks(c.label, lebar[i] - 10, B, 8.5); hal.drawText(t, { x: c.angka ? x + lebar[i] - 5 - B.widthOfTextAtSize(t, 8.5) : x + 5, y: y - 13.5, size: 8.5, font: B, color: rgb('#FFFFFF') }); x += lebar[i]; });
            y -= 20;
          };
          kepala();
          o.baris.forEach(function (b, bi) {
            if (y < M + 30) kepala();
            if (bi % 2 === 1) hal.drawRectangle({ x: M, y: y - 17, width: lebarIsi, height: 17, color: rgb('#F7F8F7') });
            var x = M;
            b.forEach(function (v, i) { var c = o.kolom[i]; if (!c) return; var t = potongTeks(c.angka && typeof v === 'number' ? v.toLocaleString('id-ID') : v, lebar[i] - 10, F, 8.5); hal.drawText(t, { x: c.angka ? x + lebar[i] - 5 - F.widthOfTextAtSize(t, 8.5) : x + 5, y: y - 12, size: 8.5, font: F, color: rgb(b._warna && b._warna[i] || '#151A17') }); x += lebar[i]; });
            hal.drawLine({ start: { x: M, y: y - 17 }, end: { x: M + lebarIsi, y: y - 17 }, thickness: 0.4, color: rgb('#E4E7E4') });
            y -= 17;
          });
          if (o.total) { if (y < M + 30) kepala(); var x2 = M; hal.drawRectangle({ x: M, y: y - 19, width: lebarIsi, height: 19, color: rgb('#E3F3E8') }); o.total.forEach(function (v, i) { var c = o.kolom[i]; if (!c) return; if (v !== '' && v != null) { var t = aman(typeof v === 'number' ? v.toLocaleString('id-ID') : v); hal.drawText(t, { x: c.angka ? x2 + lebar[i] - 5 - B.widthOfTextAtSize(t, 8.5) : x2 + 5, y: y - 13, size: 8.5, font: B, color: rgb('#0F3D24') }); } x2 += lebar[i]; }); y -= 19; }
          if (o.catatan) { if (y < M + 40) kepala(); hal.drawText(aman(o.catatan), { x: M, y: y - 18, size: 8, font: F, color: rgb('#7A817C') }); }
          var semua = doc.getPages(), dicetak = 'Dicetak ' + new Date().toLocaleString('id-ID') + ' - WargaHuma';
          semua.forEach(function (p, i) { p.drawText(aman(dicetak), { x: M, y: 18, size: 7.5, font: F, color: rgb('#7A817C') }); var hh = 'Hal. ' + (i + 1) + ' / ' + semua.length; p.drawText(hh, { x: W - M - F.widthOfTextAtSize(hh, 7.5), y: 18, size: 7.5, font: F, color: rgb('#7A817C') }); });
          return doc.save();
        });
      });
    }).then(function (bytes) { return new Blob([bytes], { type: 'application/pdf' }); });
  }
  /* Kwitansi A5 lanskap ber-QR verifikasi */
  function pdfKwitansi(k) {
    return muatPdfLib().then(function (L) {
      return L.PDFDocument.create().then(function (doc) {
        return Promise.all([doc.embedFont(L.StandardFonts.Helvetica), doc.embedFont(L.StandardFonts.HelveticaBold)]).then(function (fn) {
          var F = fn[0], B = fn[1], rgb = function (c) { var h = hex(c); return L.rgb(h[0], h[1], h[2]); }, W = 595, H = 420, M = 32, p = doc.addPage([W, H]);
          p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb('#FFFFFF') });
          p.drawRectangle({ x: 0, y: H - 78, width: W, height: 78, color: rgb('#0F3D24') });
          p.drawText('KWITANSI PEMBAYARAN IURAN', { x: M, y: H - 34, size: 15, font: B, color: rgb('#FFFFFF') });
          p.drawText(aman(k.perumahan.nama + (k.perumahan.rt_rw ? ' - ' + k.perumahan.rt_rw : '')), { x: M, y: H - 52, size: 9.5, font: F, color: rgb('#BDEECA') });
          p.drawText(aman([k.perumahan.alamat, k.perumahan.kota].filter(Boolean).join(', ')).slice(0, 95), { x: M, y: H - 66, size: 8, font: F, color: rgb('#A2D2AF') });
          var no = aman(k.no_kwitansi); p.drawText(no, { x: W - M - B.widthOfTextAtSize(no, 11), y: H - 34, size: 11, font: B, color: rgb('#FFFFFF') });
          var tg = aman(G.fmt.tgl(k.tgl_verifikasi)); p.drawText(tg, { x: W - M - F.widthOfTextAtSize(tg, 9), y: H - 52, size: 9, font: F, color: rgb('#BDEECA') });
          var y = H - 106, baris = function (lbl, val) { p.drawText(lbl, { x: M, y: y, size: 9, font: F, color: rgb('#7A817C') }); p.drawText(aman(val), { x: M + 110, y: y, size: 10, font: B, color: rgb('#151A17') }); y -= 18; };
          baris('Telah terima dari', k.nama); baris('Rumah', 'Blok ' + k.rumah); baris('Metode', k.metode + ' - diverifikasi ' + (k.diverifikasi_oleh || '-'));
          y -= 6; p.drawLine({ start: { x: M, y: y + 8 }, end: { x: W - 180, y: y + 8 }, thickness: 0.6, color: rgb('#E4E7E4') });
          k.items.slice(0, 9).forEach(function (it) { p.drawText(aman(it.nama), { x: M, y: y - 6, size: 9.5, font: F, color: rgb('#151A17') }); var v = G.fmt.rp(it.nominal); p.drawText(aman(v), { x: W - 190 - F.widthOfTextAtSize(aman(v), 9.5), y: y - 6, size: 9.5, font: F, color: rgb('#151A17') }); y -= 17; });
          if (k.items.length > 9) { p.drawText('+ ' + (k.items.length - 9) + ' tagihan lainnya', { x: M, y: y - 6, size: 8.5, font: F, color: rgb('#7A817C') }); y -= 17; }
          p.drawRectangle({ x: M, y: y - 34, width: W - M - 180, height: 30, color: rgb('#E3F3E8') });
          p.drawText('TOTAL', { x: M + 12, y: y - 23, size: 10, font: B, color: rgb('#1B6B3F') });
          var tt = aman(G.fmt.rp(k.total)); p.drawText(tt, { x: W - 192 - B.widthOfTextAtSize(tt, 14), y: y - 24, size: 14, font: B, color: rgb('#0F3D24') });
          /* QR */
          var M2 = qrMatriks(k.url_cek || k.kode), n = M2.length, sz = 118, s = sz / (n + 8), qx = W - M - sz, qy = 92;
          p.drawRectangle({ x: qx, y: qy, width: sz, height: sz, color: rgb('#FFFFFF'), borderColor: rgb('#E4E7E4'), borderWidth: 0.6 });
          for (var yy = 0; yy < n; yy++) for (var xx = 0; xx < n; xx++) if (M2[yy][xx]) p.drawRectangle({ x: qx + (xx + 4) * s, y: qy + sz - (yy + 5) * s, width: s + 0.05, height: s + 0.05, color: rgb('#0F3D24') });
          p.drawText('Pindai untuk cek keaslian', { x: qx + 6, y: qy - 13, size: 7.5, font: F, color: rgb('#7A817C') });
          p.drawText(aman('Kode: ' + k.kode), { x: M, y: 40, size: 7, font: F, color: rgb('#7A817C') });
          p.drawText('Kwitansi elektronik sah tanpa tanda tangan basah. Keaslian dapat diperiksa melalui QR di samping.', { x: M, y: 28, size: 7.5, font: F, color: rgb('#7A817C') });
          p.drawRectangle({ x: 0, y: 0, width: W, height: 6, color: rgb('#1B6B3F') });
          return doc.save();
        });
      });
    }).then(function (bytes) { return new Blob([bytes], { type: 'application/pdf' }); });
  }

  G.Ekspor = { qrMatriks: qrMatriks, qrSvg: qrSvg, xlsx: xlsx, csv: csv, bacaXlsx: bacaXlsx, bacaCsv: bacaCsv, unduh: unduh, pdfTabel: pdfTabel, pdfKwitansi: pdfKwitansi, zip: zip };
})(typeof window !== 'undefined' ? window : globalThis);
