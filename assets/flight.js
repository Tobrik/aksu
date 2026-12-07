/* 3D flight along the Aksu: SRTM relief (AWS Terrain Tiles) + Sentinel-2 cloudless texture.
   Plain WebGL 1, no libraries, so it runs on old school PCs and from a USB stick (file://). */
(function () {
  'use strict';
  var T = window.AKSU_TERRAIN, G = window.AKSU_GEO;
  var section = document.getElementById('flight');
  var canvas = document.getElementById('fly-canvas');
  var labelsBox = document.getElementById('fly-labels');
  var cards = section ? section.querySelectorAll('.step > *') : [];
  var status = document.getElementById('fly-status');
  var profSvg = document.getElementById('fly-profile');
  var readout = document.getElementById('fly-readout');
  if (!section || !canvas) return;

  function fail(msg) {
    section.classList.add('no-gl');
    if (status) status.textContent = msg || '';
    if (labelsBox) labelsBox.style.display = 'none';
  }
  if (!T || !G) { fail('Не удалось загрузить данные рельефа, показываем снимок.'); return; }

  var EX = 2.2, BASE = 0.33;                 // vertical exaggeration, base level in km
  var N = T.n, WK = T.w, HK = T.h;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- heights ----------
  var bin = atob(T.data), H = new Float32Array(N * N);
  for (var i = 0; i < N * N; i++) H[i] = (bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)) / 1000;
  function hAt(u, v) {
    var x = Math.max(0, Math.min(N - 1.001, u * (N - 1))), y = Math.max(0, Math.min(N - 1.001, v * (N - 1)));
    var x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, k = y0 * N + x0;
    return H[k] * (1 - fx) * (1 - fy) + H[k + 1] * fx * (1 - fy) + H[k + N] * (1 - fx) * fy + H[k + N + 1] * fx * fy;
  }
  function yOf(hkm) { return (hkm - BASE) * EX; }

  // ---------- river polyline in world km ----------
  var pts = [];
  G.river.forEach(function (r) { pts.push({ u: r[0], v: r[1], e: r[2] / 1000, km: r[3] }); });
  var last = pts[pts.length - 1];
  var deltaStart = last.km, kmAcc = last.km, pu = last.u, pv = last.v;
  G.delta.forEach(function (d, idx) {
    if (idx === 0) return;
    var seg = Math.hypot((d[0] - pu) * WK, (d[1] - pv) * HK), steps = Math.max(1, Math.round(seg / 0.5));
    for (var s = 1; s <= steps; s++) {
      var t = s / steps, u = pu + (d[0] - pu) * t, v = pv + (d[1] - pv) * t;
      pts.push({ u: u, v: v, e: Math.max(0.341, last.e - (kmAcc + seg * t - deltaStart) * 0.0008), km: kmAcc + seg * t, delta: true });
    }
    kmAcc += seg; pu = d[0]; pv = d[1];
  });
  var TOTAL = kmAcc;
  pts.forEach(function (p) {
    p.x = p.u * WK; p.z = p.v * HK;
    p.y = Math.max(yOf(hAt(p.u, p.v)), yOf(p.e)) + 0.04;
  });
  function riverAt(km) {
    km = Math.max(0, Math.min(TOTAL, km));
    var lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (pts[m].km <= km) lo = m; else hi = m; }
    var a = pts[lo], b = pts[hi], t = b.km > a.km ? (km - a.km) / (b.km - a.km) : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, e: a.e + (b.e - a.e) * t };
  }

  // ---------- profile strip ----------
  var kmMarks = [['Жансугуров', 65], ['с. Аксу', 110], ['Матай', 228], ['дельта', deltaStart]];
  function drawProfile(cur) {
    if (!profSvg) return;
    var W = profSvg.clientWidth || 600, Hh = profSvg.clientHeight || 50, padB = 14;
    var x = function (km) { return km / TOTAL * W; };
    var y = function (e) { return 3 + (1 - (e - 0.3) / (3.2 - 0.3)) * (Hh - padB - 3); };
    if (!profSvg._base || profSvg._w !== W || profSvg._h !== Hh) {
      var d = 'M0,' + (Hh - padB);
      for (var i = 0; i < pts.length; i += 3) d += 'L' + x(pts[i].km).toFixed(1) + ',' + y(pts[i].e).toFixed(1);
      d += 'L' + W + ',' + y(pts[pts.length - 1].e).toFixed(1) + 'L' + W + ',' + (Hh - padB) + 'Z';
      var marks = kmMarks.map(function (m) {
        var mx = x(m[1]);
        return '<line x1="' + mx + '" x2="' + mx + '" y1="' + (Hh - padB) + '" y2="' + (Hh - padB + 4) + '" stroke="#9fc2d0"/>' +
          (W > 420 ? '<text x="' + mx + '" y="' + (Hh - 1) + '" fill="#9fc2d0" font-size="12" text-anchor="middle">' + m[0] + '</text>' : '');
      }).join('');
      profSvg.innerHTML = '<path d="' + d + '" fill="rgba(168,85,27,.55)" stroke="#e0915a" stroke-width="1.5"/>' +
        '<path id="prof-done" fill="rgba(95,224,255,.35)"/>' + marks +
        '<line id="prof-line" y1="0" y2="' + (Hh - padB) + '" stroke="#fff" stroke-width="1.5"/><circle id="prof-dot" r="5" fill="#5fe0ff" stroke="#fff" stroke-width="2"/>';
      profSvg._base = true; profSvg._w = W; profSvg._h = Hh;
    }
    var r = riverAt(cur), cx = x(cur), cy = y(r.e);
    var line = profSvg.querySelector('#prof-line'), dot = profSvg.querySelector('#prof-dot');
    line.setAttribute('x1', cx); line.setAttribute('x2', cx); dot.setAttribute('cx', cx); dot.setAttribute('cy', cy);
    if (readout) readout.textContent = 'км ' + Math.round(cur) + ' · ' + Math.round(r.e * 1000) + ' м';
  }

  // ---------- WebGL ----------
  var gl = null;
  // no WebGL: the satellite picture stays, the profile still follows the scroll
  function staticFlight() {
    var ks = [2, 6, 60, 120, 222, TOTAL - 16];
    function upd() { var q = progress() * (ks.length - 1), i = Math.min(ks.length - 2, Math.floor(q)), f = q - i; drawProfile(ks[i] + (ks[i + 1] - ks[i]) * f); }
    window.addEventListener('scroll', upd, { passive: true }); upd();
  }
  try { gl = canvas.getContext('webgl', { antialias: true, alpha: false }) || canvas.getContext('experimental-webgl'); } catch (e) { gl = null; }
  if (!gl) { fail(''); staticFlight(); return; }

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function prog(vs, fs) {
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  var terrainProg, riverProg;
  try {
    terrainProg = prog(
      'attribute vec3 p;attribute vec3 n;uniform mat4 mvp;uniform vec2 wk;uniform vec3 eye;uniform float fogd;' +
      'varying vec2 uv;varying float fog;varying float lit;' +
      'void main(){uv=p.xz/wk;vec3 L=normalize(vec3(0.45,0.8,0.4));lit=dot(normalize(n),L);' +
      'float d=length(p-eye)*fogd;fog=1.0-exp(-d*d);gl_Position=mvp*vec4(p,1.0);}',
      'precision mediump float;uniform sampler2D tex;uniform vec3 sky;varying vec2 uv;varying float fog;varying float lit;' +
      'void main(){vec3 c=texture2D(tex,uv).rgb;c*=0.72+0.42*clamp(lit,0.0,1.0);float e=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));' +
      'c=mix(c,sky,clamp(fog,0.0,0.92));c=mix(sky,c,smoothstep(0.0,0.07,e));gl_FragColor=vec4(c,1.0);}'
    );
    riverProg = prog(
      'attribute vec3 c;attribute vec2 q;attribute vec2 a;uniform mat4 mvp;uniform vec3 eye;varying vec2 va;' +
      'void main(){va=a;float d=length(c-eye);float w=clamp(d*0.0045,0.11,0.7);' +
      'vec3 pos=c+vec3(q.x,0.0,q.y)*a.x*w+vec3(0.0,d*0.0015,0.0);gl_Position=mvp*vec4(pos,1.0);}',
      'precision mediump float;uniform float prog;uniform float time;uniform float dstart;varying vec2 va;' +
      'void main(){float s=abs(va.x);float edge=1.0-smoothstep(0.3,1.0,s);float core=1.0-smoothstep(0.0,0.5,s);' +
      'float passed=1.0-smoothstep(prog-0.5,prog+0.5,va.y);float pulse=0.5+0.5*sin((va.y-time)*0.8);' +
      'float dash=va.y>dstart?step(0.45,fract(va.y/1.8)):1.0;' +
      'vec3 col=mix(vec3(0.33,0.86,1.0),vec3(1.0),core*(0.35+0.4*passed));' +
      'float al=edge*dash*(0.3+0.7*passed)*(0.78+0.22*pulse);gl_FragColor=vec4(col,al);}'
    );
  } catch (e) { fail(''); staticFlight(); return; }

  // terrain mesh
  var pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3);
  var dx = WK / (N - 1), dz = HK / (N - 1);
  for (var j = 0; j < N; j++) for (var i2 = 0; i2 < N; i2++) {
    var k = j * N + i2, o = k * 3;
    pos[o] = i2 * dx; pos[o + 1] = yOf(H[k]); pos[o + 2] = j * dz;
    var hl = H[j * N + Math.max(0, i2 - 1)], hr = H[j * N + Math.min(N - 1, i2 + 1)];
    var hu = H[Math.max(0, j - 1) * N + i2], hd = H[Math.min(N - 1, j + 1) * N + i2];
    var nx = -(hr - hl) * EX / (2 * dx), nz = -(hd - hu) * EX / (2 * dz), l = Math.sqrt(nx * nx + 1 + nz * nz);
    nor[o] = nx / l; nor[o + 1] = 1 / l; nor[o + 2] = nz / l;
  }
  var idx = new Uint16Array((N - 1) * (N - 1) * 6), q = 0;
  for (var jj = 0; jj < N - 1; jj++) for (var ii = 0; ii < N - 1; ii++) {
    var a0 = jj * N + ii, b0 = a0 + 1, c0 = a0 + N, d0 = c0 + 1;
    idx[q++] = a0; idx[q++] = c0; idx[q++] = b0; idx[q++] = b0; idx[q++] = c0; idx[q++] = d0;
  }
  function buf(data, target) { var b = gl.createBuffer(); gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  var tPos = buf(pos), tNor = buf(nor), tIdx = buf(idx, gl.ELEMENT_ARRAY_BUFFER), tCount = idx.length;

  // river ribbon (triangle strip)
  var rv = new Float32Array(pts.length * 2 * 7);
  pts.forEach(function (p, n) {
    var a = pts[Math.max(0, n - 2)], b = pts[Math.min(pts.length - 1, n + 2)];
    var tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1, px = -tz / tl, pz = tx / tl;
    for (var s = 0; s < 2; s++) {
      var o2 = (n * 2 + s) * 7;
      rv[o2] = p.x; rv[o2 + 1] = p.y; rv[o2 + 2] = p.z; rv[o2 + 3] = px; rv[o2 + 4] = pz; rv[o2 + 5] = s ? 1 : -1; rv[o2 + 6] = p.km;
    }
  });
  var rBuf = buf(rv), rCount = pts.length * 2;

  // texture
  var tex = gl.createTexture(), aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  var texReady = false;
  function upload(img) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    texReady = true; dirty = true;
  }
  // decode() unpacks the JPEG off the main thread where the browser supports it
  function loadImg(src, cb) {
    var im = new Image(), done = function () { cb(im); };
    im.src = src;
    if (im.decode) im.decode().then(done, function () { if (im.complete) done(); else im.onload = done; });
    else im.onload = done;
  }
  if (window.AKSU_TEX_LO) loadImg(window.AKSU_TEX_LO, function (im) { upload(im); window.AKSU_TEX_LO = null; });
  var hiRequested = false, hiImg = null;
  function requestHi() {
    if (hiRequested) return; hiRequested = true;
    var s = document.createElement('script'); s.src = 'assets/tex-hi.js'; s.async = true;
    s.onload = function () { if (window.AKSU_TEX_HI) loadImg(window.AKSU_TEX_HI, function (im) { hiImg = im; dirty = true; window.AKSU_TEX_HI = null; }); };
    document.body.appendChild(s);
  }

  // ---------- matrices ----------
  function persp(fovy, asp, n, f) {
    var t = 1 / Math.tan(fovy / 2), nf = 1 / (n - f);
    return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
  }
  function lookAt(e, c, up) {
    var zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], zl = Math.hypot(zx, zy, zz); zx /= zl; zy /= zl; zz /= zl;
    var xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx, xl = Math.hypot(xx, xy, xz); xx /= xl; xy /= xl; xz /= xl;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  }
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }

  // ---------- camera path: one key per chapter ----------
  var KEYS = [
    { km: 2, dist: 21, h: 14, ahead: 9, side: 0.62 },
    { km: 6, dist: 9.5, h: 6.4, ahead: 8, side: 0.45 },
    { km: 60, dist: 15, h: 7.4, ahead: 11, side: 0.42 },
    { km: 120, dist: 18, h: 8.5, ahead: 13, side: -0.35 },
    { km: 222, dist: 17, h: 7.5, ahead: 10, side: 0.4 },
    { km: TOTAL - 20, dist: 26, h: 20, ahead: 8, side: 0.1 }
  ];
  // The raw river zigzags in the gorge and its height jumps between DEM cells.
  // The camera follows a blurred copy of it, extended in a straight line past both ends.
  var CS = 0.5, C0 = -40, CN = Math.ceil((TOTAL + 80) / CS) + 1;
  var lx = new Float32Array(CN), ly = new Float32Array(CN), lz = new Float32Array(CN);
  (function () {
    var rx = new Float32Array(CN), ry = new Float32Array(CN), rz = new Float32Array(CN);
    var A = riverAt(0), A5 = riverAt(5), B = riverAt(TOTAL), B5 = riverAt(TOTAL - 5);
    for (var n = 0; n < CN; n++) {
      var km = C0 + n * CS, p, f;
      if (km < 0) { f = -km / 5; p = { x: A.x + (A.x - A5.x) * f, y: A.y + (A.y - A5.y) * f, z: A.z + (A.z - A5.z) * f }; }
      else if (km > TOTAL) { f = (km - TOTAL) / 5; p = { x: B.x + (B.x - B5.x) * f, y: B.y, z: B.z + (B.z - B5.z) * f }; }
      else p = riverAt(km);
      rx[n] = p.x; ry[n] = p.y; rz[n] = p.z;
    }
    // narrow blur in the gorge (3 km) so the line stays in the valley, wide on the plain (7 km)
    for (n = 0; n < CN; n++) {
      var km2 = C0 + n * CS, sig = (3 + 4 * Math.max(0, Math.min(1, (km2 - 30) / 40))) / CS, R = Math.ceil(sig * 3);
      var sx = 0, sy = 0, sz = 0, ws = 0;
      for (var k = -R; k <= R; k++) {
        var j = Math.max(0, Math.min(CN - 1, n + k)), wk = Math.exp(-k * k / (2 * sig * sig));
        sx += rx[j] * wk; sy += ry[j] * wk; sz += rz[j] * wk; ws += wk;
      }
      lx[n] = sx / ws; ly[n] = sy / ws; lz[n] = sz / ws;
    }
  })();
  function lineAt(km) {
    var f = Math.max(0, Math.min(CN - 1.001, (km - C0) / CS)), n = f | 0, t = f - n;
    return { x: lx[n] + (lx[n + 1] - lx[n]) * t, y: ly[n] + (ly[n + 1] - ly[n]) * t, z: lz[n] + (lz[n + 1] - lz[n]) * t };
  }
  function dirAt(km) {
    var a = lineAt(km - 6), b = lineAt(km + 12), x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  }

  // The whole flight is computed once: SPS samples per chapter, 7 numbers each (eye xyz, look xyz, km).
  // Ground clearance is a running max over the path, then blurred, so the camera
  // rises smoothly before a ridge instead of hopping over every DEM cell.
  var SPS = 120, SN = (KEYS.length - 1) * SPS + 1, CAM = new Float32Array(SN * 7);
  (function () {
    var want = new Float32Array(SN), clr = new Float32Array(SN), env = new Float32Array(SN), n, k;
    for (n = 0; n < SN; n++) {
      var s = n / SPS, i = Math.min(KEYS.length - 2, Math.floor(s)), f = s - i, e = f * f * (3 - 2 * f), A = KEYS[i], B = KEYS[i + 1];
      var km = A.km + (B.km - A.km) * e, dist = A.dist + (B.dist - A.dist) * e, h = A.h + (B.h - A.h) * e;
      var ahead = A.ahead + (B.ahead - A.ahead) * e, side = A.side + (B.side - A.side) * e;
      var t = lineAt(km + ahead), d = dirAt(km);
      var ex = t.x - d[0] * dist - d[1] * dist * side, ez = t.z - d[1] * dist + d[0] * dist * side;
      ex = Math.max(1, Math.min(WK - 1, ex)); ez = Math.max(1, Math.min(HK - 1, ez));
      var g = hAt(ex / WK, ez / HK);
      for (k = 0; k < 8; k++) g = Math.max(g, hAt((ex + Math.cos(k * 0.785) * 1.5) / WK, (ez + Math.sin(k * 0.785) * 1.5) / HK));
      var need = yOf(g) + 1.4, ty = t.y + 0.2;
      // line of sight: the eye must be high enough to see the look point over the ridges in between
      for (k = 1; k < 20; k++) {
        var q = k / 20, gy = yOf(hAt((ex + (t.x - ex) * q) / WK, (ez + (t.z - ez) * q) / HK)) + 0.35;
        need = Math.max(need, (gy - ty * q) / (1 - q));
      }
      var o = n * 7;
      CAM[o] = ex; CAM[o + 2] = ez; CAM[o + 3] = t.x; CAM[o + 4] = ty; CAM[o + 5] = t.z; CAM[o + 6] = km;
      want[n] = t.y + h; clr[n] = need;
    }
    // running max over ±R, then two tent blurs of ±R/2: the blur never reaches past the max window,
    // so the result stays above the ground everywhere
    var R = 40, H2 = R / 2, at = function (a, m) { return a[Math.max(0, Math.min(SN - 1, m))]; };
    for (n = 0; n < SN; n++) { var mx = -1e9; for (k = -R; k <= R; k++) mx = Math.max(mx, at(clr, n + k)); env[n] = mx; }
    var tent = function (src) {
      var out = new Float32Array(SN);
      for (var m = 0; m < SN; m++) {
        var sum = 0, wsum = 0;
        for (var j = -H2; j <= H2; j++) { var wt = H2 + 1 - Math.abs(j); sum += at(src, m + j) * wt; wsum += wt; }
        out[m] = sum / wsum;
      }
      return out;
    };
    env = tent(tent(env));
    for (n = 0; n < SN; n++) {
      var lo = env[n], dd = want[n] - lo;
      CAM[n * 7 + 1] = (want[n] + lo + Math.sqrt(dd * dd + 0.8)) / 2;   // smooth max(want, clearance)
    }
  })();
  // Catmull-Rom between the samples, so the speed has no kinks either
  function camAt(s) {
    var f = Math.max(0, Math.min(SN - 1.0001, s * SPS)), n = f | 0, t = f - n, t2 = t * t, t3 = t2 * t;
    var a = Math.max(0, n - 1) * 7, b = n * 7, c = (n + 1) * 7, d = Math.min(SN - 1, n + 2) * 7;
    var v = function (k) {
      var p0 = CAM[a + k], p1 = CAM[b + k], p2 = CAM[c + k], p3 = CAM[d + k];
      return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
    };
    return { eye: [v(0), v(1), v(2)], look: [v(3), v(4), v(5)], km: v(6) };
  }

  // ---------- labels ----------
  var P = G.places;
  var LBL = [
    { t: 'Исток', u: pts[0].u, v: pts[0].v, k: '' },
    { t: 'Жетысуский Алатау', u: 0.9, v: 0.95, k: '' },
    { t: 'Жансугуров', u: P.zhansugurov[0], v: P.zhansugurov[1], k: '' },
    { t: 'с. Аксу', u: P.aksu[0], v: P.aksu[1], k: '' },
    { t: 'р. Аксу', km: 160, k: 'w' },
    { t: 'ст. Матай, пост Казгидромета', u: P.matay[0], v: P.matay[1], k: 'post' },
    { t: 'залив Кукан', u: P.mouth[0], v: P.mouth[1] - 0.012, k: 'w' },
    { t: 'оз. Балкаш', u: 0.24, v: 0.06, k: 'w', far: 1 }
  ];
  LBL.forEach(function (l) {
    if (l.km != null) { var r = riverAt(l.km); l.p = [r.x, r.y, r.z]; }
    else l.p = [l.u * WK, yOf(hAt(l.u, l.v)) + 0.05, l.v * HK];
    l.el = document.createElement('div'); l.el.className = 'fl' + (l.k ? ' ' + l.k : ''); l.el.textContent = l.t;
    labelsBox.appendChild(l.el);
  });

  // ---------- render ----------
  var dirty = true, sTarget = 0, sCur = 0, sVel = 0, quality = 1, cssW = 1, cssH = 1, frames = 0, ft = [], lastT = 0, lastMove = 0, running = false, firstDone = false;
  var tLoc = {
    p: gl.getAttribLocation(terrainProg, 'p'), n: gl.getAttribLocation(terrainProg, 'n'),
    mvp: gl.getUniformLocation(terrainProg, 'mvp'), wk: gl.getUniformLocation(terrainProg, 'wk'), eye: gl.getUniformLocation(terrainProg, 'eye'),
    fogd: gl.getUniformLocation(terrainProg, 'fogd'), sky: gl.getUniformLocation(terrainProg, 'sky'), tex: gl.getUniformLocation(terrainProg, 'tex')
  };
  var rLoc = {
    c: gl.getAttribLocation(riverProg, 'c'), q: gl.getAttribLocation(riverProg, 'q'), a: gl.getAttribLocation(riverProg, 'a'),
    mvp: gl.getUniformLocation(riverProg, 'mvp'), eye: gl.getUniformLocation(riverProg, 'eye'),
    prog: gl.getUniformLocation(riverProg, 'prog'), time: gl.getUniformLocation(riverProg, 'time'), dstart: gl.getUniformLocation(riverProg, 'dstart')
  };
  var SKY = [0.70, 0.79, 0.84];

  function resize() {
    cssW = canvas.clientWidth || window.innerWidth; cssH = canvas.clientHeight || window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    var w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    profSvg && (profSvg._base = false);
    dirty = true;
  }
  function progress() {
    var r = section.getBoundingClientRect(), span = section.offsetHeight - window.innerHeight;
    return span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 0;
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    var dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0.016; lastT = now;
    var target = sTarget * (KEYS.length - 1);
    // critically damped spring: the camera speeds up and slows down gently, even when the wheel jumps
    var W = 5, ex = Math.exp(-W * dt), dx = sCur - target, tmp = (sVel + W * dx) * dt;
    sCur = target + (dx + tmp) * ex; sVel = (sVel - W * tmp) * ex;
    var moving = Math.abs(target - sCur) > 0.0004 || Math.abs(sVel) > 0.002;
    if (!moving) { sCur = target; sVel = 0; } else lastMove = now;
    if (!texReady) return;
    // the sharp texture is fetched and swapped in only while the camera stands still
    if (firstDone && !moving) {
      if (!hiRequested && now - lastMove > 700) requestHi();
      if (hiImg && now - lastMove > 200) { upload(hiImg); hiImg = null; }
    }
    if (!moving && !dirty && reduce) return;
    render(now / 1000);
    dirty = false;
    if (!firstDone) { firstDone = true; lastMove = now; canvas.classList.add('ready'); if (status) status.textContent = ''; }
    // slow PC: after warm-up look at the median frame time once and lower the resolution if needed
    if (frames < 90) {
      frames++;
      if (frames > 30) ft.push(dt * 1000);
      if (frames === 90) { ft.sort(function (a, b) { return a - b; }); if (ft[ft.length >> 1] > 45 && quality > 0.6) { quality = 0.7; resize(); } }
    }
  }

  function render(time) {
    var cam = camAt(sCur);
    var proj = persp(50 * Math.PI / 180, cssW / cssH, 0.15, 700);
    var view = lookAt(cam.eye, cam.look, [0, 1, 0]);
    var mvp = mul(proj, view);
    var fogd = 1 / (95 + cam.eye[1] * 7);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(SKY[0], SKY[1], SKY[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);

    gl.useProgram(terrainProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, tPos); gl.enableVertexAttribArray(tLoc.p); gl.vertexAttribPointer(tLoc.p, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, tNor); gl.enableVertexAttribArray(tLoc.n); gl.vertexAttribPointer(tLoc.n, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tIdx);
    gl.uniformMatrix4fv(tLoc.mvp, false, new Float32Array(mvp));
    gl.uniform2f(tLoc.wk, WK, HK); gl.uniform3fv(tLoc.eye, cam.eye); gl.uniform1f(tLoc.fogd, fogd); gl.uniform3fv(tLoc.sky, SKY);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(tLoc.tex, 0);
    gl.drawElements(gl.TRIANGLES, tCount, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(tLoc.n);

    gl.useProgram(riverProg);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, rBuf);
    gl.enableVertexAttribArray(rLoc.c); gl.vertexAttribPointer(rLoc.c, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(rLoc.q); gl.vertexAttribPointer(rLoc.q, 2, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(rLoc.a); gl.vertexAttribPointer(rLoc.a, 2, gl.FLOAT, false, 28, 20);
    gl.uniformMatrix4fv(rLoc.mvp, false, new Float32Array(mvp)); gl.uniform3fv(rLoc.eye, cam.eye);
    gl.uniform1f(rLoc.prog, cam.km + 6); gl.uniform1f(rLoc.time, reduce ? 0 : time * 7); gl.uniform1f(rLoc.dstart, deltaStart);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, rCount);
    gl.disableVertexAttribArray(rLoc.q); gl.disableVertexAttribArray(rLoc.a);
    gl.depthMask(true);

    // labels (hidden where a text card covers them)
    var bx = labelsBox.getBoundingClientRect(), covers = [];
    for (var ci = 0; ci < cards.length; ci++) {
      var cr = cards[ci].getBoundingClientRect();
      if (cr.bottom > bx.top && cr.top < bx.bottom) covers.push([cr.left - bx.left - 6, cr.top - bx.top - 6, cr.right - bx.left + 6, cr.bottom - bx.top + 6]);
    }
    LBL.forEach(function (l) {
      var p = l.p, X = mvp[0] * p[0] + mvp[4] * p[1] + mvp[8] * p[2] + mvp[12], Y = mvp[1] * p[0] + mvp[5] * p[1] + mvp[9] * p[2] + mvp[13], W4 = mvp[3] * p[0] + mvp[7] * p[1] + mvp[11] * p[2] + mvp[15];
      var dist = Math.hypot(p[0] - cam.eye[0], p[1] - cam.eye[1], p[2] - cam.eye[2]);
      if (W4 <= 0.1 || dist > (l.far ? 260 : 115)) { l.el.style.opacity = 0; return; }
      var sx = (X / W4 * 0.5 + 0.5) * cssW, sy = (1 - (Y / W4 * 0.5 + 0.5)) * cssH;
      var vis = sx > -50 && sx < cssW + 50 && sy > 60 && sy < cssH - 100, hw = l.t.length * 4 + 6;
      for (var k = 0; vis && k < covers.length; k++) { var c = covers[k]; if (sx + hw > c[0] && sx - hw < c[2] && sy > c[1] && sy - 28 < c[3]) vis = false; }
      l.el.style.opacity = vis ? 1 : 0;
      l.el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-100%)';
    });
    drawProfile(Math.max(0, Math.min(TOTAL, cam.km)));
  }

  function start() { if (running) return; running = true; lastT = 0; requestAnimationFrame(frame); }
  function stop() { running = false; }
  window.addEventListener('scroll', function () { sTarget = progress(); }, { passive: true });
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop(); fail('Видеокарта сбросила 3D, показываем снимок.'); staticFlight(); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) start(); else stop(); }); }, { threshold: 0 });
    io.observe(section);
  } else start();
  resize(); sTarget = progress(); sCur = sTarget * (KEYS.length - 1); start();
  drawProfile(0);
})();
