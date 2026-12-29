// Hero character: aerial courier in flight armour with an articulated feather-blade wing-pack.
// three.js r128, classic script. Defines exactly one global: buildPilot.
function buildPilot(THREE, col, hot) {
  'use strict';
  var PI = Math.PI, D = PI / 180, V3 = THREE.Vector3;

  // ------------------------------------------------------------------ textures (2 canvases)
  function bladeUV(x, y) { return [x / 1.05 * 512, (1 - (y + 0.08) / 0.22) * 128]; }
  function bladePath(c, pts) {
    c.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var p = bladeUV(pts[i][0], pts[i][1]);
      if (i === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]);
    }
  }
  function leadEdge(n) {
    var a = [[0, -0.028], [0.12, -0.04]];
    for (var i = 1; i <= n; i++) {
      var t = i / n, u = 1 - t;
      a.push([u * u * 0.12 + 2 * u * t * 0.6 + t * t * 1.0, u * u * -0.04 + 2 * u * t * -0.075 + t * t * 0.075]);
    }
    return a;
  }
  function makeBladeTextures() {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    var c = cv.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#dfe3ee'); g.addColorStop(0.5, '#f6f7fb'); g.addColorStop(1, '#e6e9f2');
    c.fillStyle = g; c.fillRect(0, 0, 512, 128);
    // violet accent blocks
    c.fillStyle = '#4b2bff';
    bladePath(c, [[0.70, -0.08], [0.775, -0.08], [0.845, 0.14], [0.77, 0.14]]); c.fill();
    bladePath(c, [[0.855, -0.08], [0.875, -0.08], [0.945, 0.14], [0.925, 0.14]]); c.fill();
    c.fillStyle = '#39415a';
    bladePath(c, [[0.0, -0.08], [0.085, -0.08], [0.105, 0.14], [0.0, 0.14]]); c.fill();
    // panel lines
    c.strokeStyle = 'rgba(40,46,66,0.75)'; c.lineWidth = 1.6;
    var xs = [0.2, 0.36, 0.52, 0.64];
    for (var i = 0; i < xs.length; i++) { bladePath(c, [[xs[i], -0.08], [xs[i] + 0.07, 0.14]]); c.stroke(); }
    bladePath(c, [[0.1, 0.055], [0.5, 0.088], [0.8, 0.1]]); c.stroke();
    c.fillStyle = 'rgba(40,46,66,0.8)';
    for (i = 0; i < 5; i++) { var p = bladeUV(0.4 + i * 0.016, 0.105); c.fillRect(p[0], p[1], 3, 7); }
    // gunmetal leading edge
    c.strokeStyle = '#2c3344'; c.lineWidth = 17; c.lineJoin = 'round';
    bladePath(c, leadEdge(14)); c.stroke();
    c.strokeStyle = '#8f99b3'; c.lineWidth = 1.2;
    var le = leadEdge(14).map(function (q) { return [q[0], q[1] + 0.017]; });
    bladePath(c, le); c.stroke();
    var map = new THREE.CanvasTexture(cv);
    map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
    map.repeat.set(1 / 1.05, 1 / 0.22); map.offset.set(0, 0.08 / 0.22);

    var ce = document.createElement('canvas'); ce.width = 512; ce.height = 128;
    var e = ce.getContext('2d');
    e.fillStyle = '#15151f'; e.fillRect(0, 0, 512, 128);
    var vein = [[0.11, 0.012], [0.4, 0.02], [0.66, 0.04], [0.86, 0.07], [0.97, 0.076]];
    e.lineCap = 'round'; e.lineJoin = 'round';
    e.shadowColor = '#5a34ff'; e.shadowBlur = 9;
    e.strokeStyle = '#5a38ff'; e.lineWidth = 7; bladePath(e, vein); e.stroke();
    e.shadowBlur = 0;
    e.strokeStyle = '#cdbfff'; e.lineWidth = 2.2; bladePath(e, vein); e.stroke();
    e.fillStyle = '#6a48ff';
    for (i = 0; i < 6; i++) {
      bladePath(e, [[0.2 + i * 0.09, 0.062 + i * 0.006], [0.25 + i * 0.09, 0.066 + i * 0.006], [0.262 + i * 0.09, 0.094 + i * 0.004], [0.212 + i * 0.09, 0.09 + i * 0.004]]);
      e.fill();
    }
    var emap = new THREE.CanvasTexture(ce);
    emap.encoding = THREE.sRGBEncoding; emap.anisotropy = 4;
    emap.repeat.copy(map.repeat); emap.offset.copy(map.offset);
    return [map, emap];
  }
  var btex = makeBladeTextures();

  // ------------------------------------------------------------------ materials (9, shared)
  var baseGlowV = hot(0.85, 0.5, 3.0), baseGlowC = hot(0.3, 2.3, 2.9);
  var M = {
    pearl: new THREE.MeshPhysicalMaterial({ color: col(0xe8ebf3), roughness: 0.34, metalness: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.16 }),
    gun: new THREE.MeshStandardMaterial({ color: col(0x424a5c), roughness: 0.36, metalness: 0.88 }),
    suit: new THREE.MeshStandardMaterial({ color: col(0x181c26), roughness: 0.62, metalness: 0.2 }),
    accent: new THREE.MeshStandardMaterial({ color: col(0x4a2cff), roughness: 0.28, metalness: 0.4, emissive: col(0x3518e0), emissiveIntensity: 0.9 }),
    glowV: new THREE.MeshBasicMaterial({ color: baseGlowV.clone() }),
    glowC: new THREE.MeshBasicMaterial({ color: baseGlowC.clone() }),
    visor: new THREE.MeshStandardMaterial({ color: col(0x1b1250), roughness: 0.05, metalness: 1.0, emissive: col(0x3a20c0), emissiveIntensity: 0.5 }),
    wing: new THREE.MeshStandardMaterial({ color: 0xffffff, map: btex[0], emissiveMap: btex[1], emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.25 }),
    plume: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })
  };

  // ------------------------------------------------------------------ geometry helpers
  var _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3();
  function T(g, p, r, s) {
    _e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, 'XYZ'); _q.setFromEuler(_e);
    _p.set(p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0);
    if (typeof s === 'number') _s.set(s, s, s); else _s.set(s ? s[0] : 1, s ? s[1] : 1, s ? s[2] : 1);
    _m.compose(_p, _q, _s); g.applyMatrix4(_m); return g;
  }
  function TM(g, m) { g.applyMatrix4(m); return g; }
  function mat(p, r) {
    var m = new THREE.Matrix4();
    _e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, 'XYZ'); _q.setFromEuler(_e);
    return m.compose(new V3(p[0], p[1], p[2]), _q, new V3(1, 1, 1));
  }
  // Surface of revolution style grid around the local z axis. a = angle from +y toward +x.
  function surf(zs, as, rad, sx, sy, o) {
    o = o || {};
    var nz = zs.length, na = as.length, n = nz * na;
    var pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), cl = o.color ? new Float32Array(n * 3) : null, idx = [];
    var zi, ai, k, c3 = [0, 0, 0];
    for (zi = 0; zi < nz; zi++) for (ai = 0; ai < na; ai++) {
      k = zi * na + ai;
      var r = rad(zs[zi], as[ai], zi, ai);
      pos[k * 3] = r * sx * Math.sin(as[ai]); pos[k * 3 + 1] = r * sy * Math.cos(as[ai]); pos[k * 3 + 2] = zs[zi];
      uv[k * 2] = ai / (na - 1); uv[k * 2 + 1] = zi / (nz - 1);
      if (cl) { o.color(zi / (nz - 1), c3); cl[k * 3] = c3[0]; cl[k * 3 + 1] = c3[1]; cl[k * 3 + 2] = c3[2]; }
    }
    for (zi = 0; zi < nz - 1; zi++) for (ai = 0; ai < na - 1; ai++) {
      var a = zi * na + ai, b = a + 1, c = a + na, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (cl) g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    g.setIndex(idx); g.computeVertexNormals();
    var nr = g.attributes.normal.array, s = 0;
    for (k = 0; k < n; k++) s += nr[k * 3] * pos[k * 3] + nr[k * 3 + 1] * pos[k * 3 + 1];
    if (s < 0) {
      for (k = 0; k < idx.length; k += 3) { var t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      g.setIndex(idx); g.computeVertexNormals(); nr = g.attributes.normal.array;
    }
    if (o.closed) {
      for (zi = 0; zi < nz; zi++) {
        var i0 = zi * na * 3, i1 = (zi * na + na - 1) * 3;
        var x = nr[i0] + nr[i1], y = nr[i0 + 1] + nr[i1 + 1], z = nr[i0 + 2] + nr[i1 + 2], l = Math.sqrt(x * x + y * y + z * z) || 1;
        nr[i0] = nr[i1] = x / l; nr[i0 + 1] = nr[i1 + 1] = y / l; nr[i0 + 2] = nr[i1 + 2] = z / l;
      }
    }
    return g;
  }
  function ring(n) { var a = []; for (var i = 0; i <= n; i++) a.push(-PI + i / n * 2 * PI); return a; }
  // smooth r(z) through control points (Catmull-Rom with finite-difference tangents)
  function curve1(P) {
    return function (z) {
      var n = P.length;
      if (z <= P[0][0]) return P[0][1];
      if (z >= P[n - 1][0]) return P[n - 1][1];
      var i = 0; while (i < n - 2 && z > P[i + 1][0]) i++;
      var z0 = P[i][0], z1 = P[i + 1][0], h = z1 - z0, t = (z - z0) / h;
      var pm = P[Math.max(i - 1, 0)], pp = P[Math.min(i + 2, n - 1)];
      var m0 = (P[i + 1][1] - pm[1]) / (z1 - pm[0]) * h, m1 = (pp[1] - P[i][1]) / (pp[0] - z0) * h;
      var t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * m1;
    };
  }
  // closed limb: smooth profile sampled n times, rounded end caps
  function limb(P, sx, sy, n, seg, capA, capB) {
    var f = curve1(P), zs = [], rs = [], z0 = P[0][0], z1 = P[P.length - 1][0], i;
    if (capA) { zs.push(z0 - f(z0) * capA, z0 - f(z0) * capA * 0.75, z0 - f(z0) * capA * 0.3); rs.push(0, f(z0) * 0.62, f(z0) * 0.93); }
    for (i = 0; i <= n; i++) { var z = z0 + (z1 - z0) * i / n; zs.push(z); rs.push(f(z)); }
    if (capB) { zs.push(z1 + f(z1) * capB * 0.3, z1 + f(z1) * capB * 0.75, z1 + f(z1) * capB); rs.push(f(z1) * 0.93, f(z1) * 0.62, 0); }
    return surf(zs, ring(seg || 14), function (z, a, zi) { return rs[zi]; }, sx, sy, { closed: true });
  }
  // hard-profile lathe: P = [[z, r], ...], duplicate points give creases
  function lathe(P, sx, sy, seg) {
    var zs = P.map(function (p) { return p[0]; });
    return surf(zs, ring(seg || 14), function (z, a, zi) { return P[zi][1]; }, sx, sy, { closed: true });
  }
  // raised armour plate with chamfered edges following a base radius function
  function plate(f, z0, z1, a0, a1, off, th, sx, sy, nz, na, bz, ba) {
    nz = nz || 5; na = na || 6; bz = bz || 0.014; ba = ba || 0.06;
    a0 *= D; a1 *= D;
    var zs = [z0, z0 + bz, z0 + bz], as = [a0, a0 + ba, a0 + ba], i;
    for (i = 1; i < nz; i++) zs.push(z0 + bz + (z1 - z0 - 2 * bz) * i / nz);
    for (i = 1; i < na; i++) as.push(a0 + ba + (a1 - a0 - 2 * ba) * i / na);
    zs.push(z1 - bz, z1 - bz, z1); as.push(a1 - ba, a1 - ba, a1);
    var lz = zs.length - 1, la = as.length - 1;
    return surf(zs, as, function (z, a, zi, ai) {
      var edge = (zi === 0 || zi === lz || ai === 0 || ai === la);
      return f(z) + off + (edge ? -0.006 : th);
    }, sx, sy);
  }
  function mirrorX(g0) {
    var g = g0.index ? g0.toNonIndexed() : g0.clone();
    var names = ['position', 'normal', 'uv'];
    for (var ni = 0; ni < names.length; ni++) {
      var at = g.attributes[names[ni]]; if (!at) continue;
      var a = at.array, sz = at.itemSize, k, j, t;
      if (sz === 3) for (k = 0; k < a.length; k += 3) a[k] = -a[k];
      for (k = 0; k < a.length; k += sz * 3) for (j = 0; j < sz; j++) { t = a[k + sz + j]; a[k + sz + j] = a[k + 2 * sz + j]; a[k + 2 * sz + j] = t; }
    }
    return g;
  }
  function merge(list) {
    var n = 0, i, gs = [];
    for (i = 0; i < list.length; i++) { var g = list[i].index ? list[i].toNonIndexed() : list[i]; gs.push(g); n += g.attributes.position.count; }
    var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), o = 0;
    for (i = 0; i < gs.length; i++) {
      var at = gs[i].attributes, c = at.position.count;
      if (!at.normal) { gs[i].computeVertexNormals(); at = gs[i].attributes; }
      pos.set(at.position.array, o * 3); nor.set(at.normal.array, o * 3);
      if (at.uv) uv.set(at.uv.array, o * 2);
      o += c;
    }
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  }
  function Bag() { this.m = {}; }
  Bag.prototype.add = function (key, g, both) {
    (this.m[key] = this.m[key] || []).push(g);
    if (both) this.m[key].push(mirrorX(g));
    return this;
  };
  Bag.prototype.done = function (parent) {
    for (var k in this.m) { var me = new THREE.Mesh(merge(this.m[k]), M[k]); me.name = k; parent.add(me); }
  };
  function sph(r, w, h) { return new THREE.SphereGeometry(r, w || 14, h || 10); }
  function extr(shape, depth, bev, cs) {
    var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: cs || 6, steps: 1 });
    g.translate(0, 0, -depth / 2); g.rotateX(PI / 2); // shape x -> x, shape y -> z, thickness -> y
    return g;
  }
  function tube(pts, r) {
    var c = new THREE.CatmullRomCurve3(pts.map(function (p) { return new V3(p[0], p[1], p[2]); }));
    return new THREE.TubeGeometry(c, 12, r, 6, false);
  }

  // ------------------------------------------------------------------ hierarchy
  var group = new THREE.Group(); group.name = 'pilot';
  var rig = new THREE.Group(); rig.rotation.order = 'YXZ'; group.add(rig);
  var body = new THREE.Group(); rig.add(body);
  var BASE_TILT = 0.42;
  body.rotation.x = BASE_TILT;

  // ------------------------------------------------------------------ torso (body frame: head -z, dorsal +y)
  var SX = 1.0, SY = 0.66;
  var torsoP = [[-0.5, 0.09], [-0.455, 0.125], [-0.41, 0.225], [-0.34, 0.275], [-0.2, 0.292], [-0.03, 0.255], [0.13, 0.212], [0.27, 0.232], [0.39, 0.262], [0.47, 0.235], [0.53, 0.15]];
  var tf = curve1(torsoP);
  var tb = new Bag();
  tb.add('suit', limb(torsoP, SX, SY, 26, 20, 0, 0.6));
  // neck
  tb.add('suit', T(limb([[0, 0.078], [0.2, 0.085]], 1, 1, 3, 10), [0, 0.085, -0.66], [0.42, 0, 0]));
  tb.add('gun', T(new THREE.TorusGeometry(0.112, 0.03, 6, 18), [0, 0.012, -0.492], [0.2, 0, 0], [1, 0.8, 1]));
  // dorsal armour
  tb.add('pearl', plate(tf, -0.44, -0.07, 16, 84, 0.006, 0.024, SX, SY, 6, 7), true);
  tb.add('gun', plate(tf, -0.045, 0.03, 13, 78, 0.004, 0.016, SX, SY, 2, 6), true);
  tb.add('gun', plate(tf, 0.045, 0.12, 13, 74, 0.004, 0.016, SX, SY, 2, 6), true);
  tb.add('pearl', plate(tf, 0.14, 0.255, 13, 80, 0.005, 0.022, SX, SY, 3, 6), true);
  tb.add('gun', plate(tf, 0.275, 0.52, 13, 50, 0.004, 0.018, SX, SY, 5, 5), true);
  tb.add('pearl', plate(tf, 0.27, 0.5, 46, 92, 0.006, 0.028, SX, SY, 5, 6), true);
  tb.add('accent', plate(tf, -0.33, 0.1, 86, 101, 0.006, 0.016, SX, SY, 6, 2, 0.02, 0.03), true);
  tb.add('accent', plate(tf, 0.31, 0.46, 62, 72, 0.034, 0.006, SX, SY, 3, 2, 0.01, 0.02), true);
  // ventral armour
  tb.add('pearl', plate(tf, -0.44, -0.03, 104, 256, 0.006, 0.024, SX, SY, 6, 10));
  tb.add('gun', plate(tf, -0.01, 0.25, 104, 256, 0.004, 0.016, SX, SY, 4, 10));
  tb.add('gun', plate(tf, 0.27, 0.5, 92, 268, 0.004, 0.02, SX, SY, 4, 10));
  // spine of light, lower back
  (function () {
    for (var i = 0; i < 7; i++) {
      var z0 = -0.02 + i * 0.078;
      tb.add('gun', plate(tf, z0, z0 + 0.066, -10, 10, 0.008, 0.024, SX, SY, 1, 2, 0.012, 0.04));
      tb.add('glowV', plate(tf, z0 + 0.014, z0 + 0.052, -3.2, 3.2, 0.03, 0.007, SX, SY, 1, 1, 0.004, 0.01));
    }
  })();

  // ------------------------------------------------------------------ flight pack
  var cowlP = [[-0.5, 0.03], [-0.44, 0.1], [-0.3, 0.165], [-0.12, 0.178], [0.04, 0.14], [0.14, 0.085], [0.2, 0.03]];
  var cf = curve1(cowlP);
  (function () {
    var m = mat([0, 0.15, 0]);
    tb.add('gun', TM(limb(cowlP, 1.0, 0.7, 12, 14, 0.5, 0.5), m));
    tb.add('pearl', TM(plate(cf, -0.47, 0.12, 9, 70, 0.004, 0.02, 1.0, 0.7, 6, 5, 0.014, 0.08), m), true);
    for (var i = 0; i < 5; i++) {
      var z0 = -0.44 + i * 0.118;
      tb.add('glowV', TM(plate(cf, z0, z0 + 0.1, -4, 4, 0.012, 0.008, 1.0, 0.7, 2, 1, 0.006, 0.012), m));
    }
    tb.add('gun', TM(plate(cf, -0.46, 0.16, -8, 8, 0.002, 0.012, 1.0, 0.7, 6, 2, 0.01, 0.03), m));
  })();
  // main engines
  var ENG_P = [0.215, 0.275, -0.02], ENG_R = [-0.2, 0.09, 0], NOZ_Z = 0.3;
  var engM = mat(ENG_P, ENG_R);
  var nacP = [[-0.3, 0.052], [-0.26, 0.078], [-0.1, 0.09], [0.06, 0.088]];
  var nf = curve1(nacP);
  (function () {
    var e;
    e = lathe([[-0.275, 0.03], [-0.3, 0.05], [-0.3, 0.05], [-0.29, 0.066], [-0.24, 0.081], [-0.1, 0.09], [0.07, 0.088], [0.07, 0.088], [0.075, 0.096], [0.075, 0.096], [0.115, 0.096], [0.115, 0.096], [0.12, 0.086], [0.12, 0.086], [0.2, 0.082], [NOZ_Z, 0.066], [NOZ_Z, 0.066], [NOZ_Z, 0.056], [NOZ_Z, 0.056], [0.16, 0.05], [0.14, 0.0]], 1, 1, 16);
    tb.add('gun', TM(e, engM), true);
    tb.add('pearl', TM(plate(nf, -0.27, 0.055, -75, 75, 0.002, 0.012, 1, 1, 4, 6, 0.012, 0.1), engM), true);
    tb.add('accent', TM(lathe([[0.078, 0.09], [0.08, 0.1], [0.08, 0.1], [0.11, 0.1], [0.11, 0.1], [0.112, 0.09]], 1, 1, 16), engM), true);
    tb.add('glowC', TM(T(new THREE.CircleGeometry(0.052, 16), [0, 0, 0.165]), engM), true);
    tb.add('glowC', TM(lathe([[0.292, 0.0575], [0.3, 0.061], [0.3, 0.061], [0.302, 0.0575]], 1, 1, 16), engM), true);
    // intake glow slit on the nacelle side
    tb.add('glowC', TM(T(new THREE.BoxGeometry(0.012, 0.012, 0.1), [0.088, 0.02, -0.1]), engM), true);
    // nozzle petals
    for (var i = 0; i < 6; i++) {
      var a = i * 60 + 30;
      tb.add('gun', TM(plate(function (z) { return 0.082 - (z - 0.2) * 0.16; }, 0.2, 0.296, a - 22, a + 22, 0.002, 0.007, 1, 1, 1, 2, 0.008, 0.06), engM), true);
    }
  })();
  // wing hinge block and struts
  var HINGE = [0.345, 0.31, -0.13];
  tb.add('gun', T(sph(0.062, 12, 8), HINGE, null, [1, 1, 1.25]), true);
  tb.add('accent', T(new THREE.TorusGeometry(0.058, 0.012, 5, 14), HINGE, [PI / 2, 0, 0.5]), true);
  tb.add('gun', T(limb([[0, 0.04], [0.3, 0.032]], 1, 1, 2, 8), [0.06, 0.24, -0.13], [0, PI / 2, 0]), true);
  // hoses
  tb.add('suit', tube([[0.07, 0.07, -0.56], [0.11, 0.15, -0.52], [0.1, 0.21, -0.44], [0.07, 0.23, -0.36]], 0.017), true);
  tb.add('suit', tube([[0.1, 0.2, 0.12], [0.2, 0.19, 0.2], [0.27, 0.13, 0.3], [0.26, 0.08, 0.4]], 0.016), true);

  // courier canister (asymmetric, left lower back)
  (function () {
    var m = mat([-0.2, 0.215, 0.33], [0.12, -0.3, 0.3]);
    var c = lathe([[-0.2, 0.0], [-0.2, 0.05], [-0.2, 0.05], [-0.18, 0.066], [-0.18, 0.066], [0.15, 0.066], [0.15, 0.066], [0.17, 0.05], [0.17, 0.05], [0.17, 0.0]], 1, 1, 14);
    tb.add('pearl', TM(c, m));
    tb.add('gun', TM(lathe([[-0.215, 0.0], [-0.215, 0.058], [-0.215, 0.058], [-0.15, 0.072], [-0.15, 0.072], [-0.13, 0.072], [-0.13, 0.072], [-0.13, 0.06]], 1, 1, 14), m));
    tb.add('gun', TM(lathe([[0.1, 0.06], [0.1, 0.072], [0.1, 0.072], [0.16, 0.072], [0.16, 0.072], [0.19, 0.055], [0.19, 0.055], [0.19, 0.0]], 1, 1, 14), m));
    tb.add('accent', TM(lathe([[-0.06, 0.066], [-0.06, 0.071], [-0.06, 0.071], [0.03, 0.071], [0.03, 0.071], [0.03, 0.066]], 1, 1, 14), m));
    tb.add('glowC', TM(T(new THREE.BoxGeometry(0.014, 0.01, 0.07), [0, 0.07, -0.095]), m));
    tb.add('glowV', TM(T(new THREE.CircleGeometry(0.03, 10), [0, 0, 0.192]), m));
    // clamp straps
    tb.add('gun', T(new THREE.BoxGeometry(0.2, 0.05, 0.04), [-0.15, 0.16, 0.24], [0, 0, 0.5]));
    tb.add('gun', T(new THREE.BoxGeometry(0.2, 0.05, 0.04), [-0.17, 0.15, 0.4], [0, 0, 0.5]));
  })();
  // right hip utility pod (small) to balance
  tb.add('gun', T(sph(1, 10, 8), [0.265, 0.07, 0.36], [0, 0.1, 0], [0.05, 0.07, 0.1]));
  tb.add('glowC', T(new THREE.BoxGeometry(0.01, 0.012, 0.05), [0.312, 0.085, 0.36]));
  tb.done(body);

  // ------------------------------------------------------------------ head
  var head = new THREE.Group(); head.position.set(0, 0.1, -0.67); head.rotation.order = 'YXZ'; body.add(head);
  (function () {
    var hb = new Bag();
    var hp = [[-0.205, 0.035], [-0.185, 0.085], [-0.13, 0.133], [-0.04, 0.162], [0.05, 0.166], [0.13, 0.142], [0.19, 0.1], [0.235, 0.045]];
    var hf = curve1(hp), HX = 0.94, HY = 1.0;
    hb.add('pearl', limb(hp, HX, HY, 16, 20, 0.6, 0.6));
    hb.add('visor', plate(hf, -0.215, -0.05, -112, 112, 0.003, 0.007, HX, HY, 6, 12, 0.012, 0.05));
    hb.add('gun', plate(hf, -0.2, 0.0, 118, 242, 0.003, 0.016, HX, HY, 5, 8, 0.014, 0.06));
    hb.add('gun', plate(hf, -0.035, 0.0, -116, 116, 0.004, 0.01, HX, HY, 1, 12, 0.008, 0.04));
    hb.add('glowV', plate(hf, 0.02, 0.215, -5, 5, 0.006, 0.008, HX, HY, 6, 1, 0.006, 0.02));
    hb.add('gun', plate(hf, 0.01, 0.225, -11, 11, 0.002, 0.008, HX, HY, 6, 2, 0.008, 0.04));
    // ear pods
    hb.add('gun', T(new THREE.CylinderGeometry(0.045, 0.055, 0.04, 12), [0.15, -0.02, 0.03], [0, 0, -PI / 2]), true);
    hb.add('glowC', T(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 8), [0.172, -0.02, 0.03], [0, 0, -PI / 2]), true);
    // swept sensor vanes
    var s = new THREE.Shape();
    s.moveTo(0, -0.022); s.lineTo(0.09, -0.03); s.quadraticCurveTo(0.2, -0.02, 0.3, 0.05); s.quadraticCurveTo(0.16, 0.035, 0.05, 0.035); s.lineTo(0, 0.02); s.closePath();
    var v = extr(s, 0.01, 0.004, 5);         // long axis x, chord z, thin y
    v.rotateZ(PI / 2);                        // thin -> x, long -> y
    v.rotateX(PI / 2 - 0.5);                  // long axis sweeps back (+z) and up
    hb.add('accent', T(v, [0.158, 0.0, 0.03], [0, 0.22, -0.16]), true);
    hb.done(head);
  })();

  // ------------------------------------------------------------------ arms
  function buildArm(side) {
    var holder = new THREE.Group(); holder.scale.x = side; body.add(holder);
    var arm = new THREE.Group(); arm.position.set(0.31, 0.01, -0.36); arm.rotation.order = 'YXZ'; holder.add(arm);
    var ab = new Bag();
    var up = [[0, 0.088], [0.12, 0.09], [0.3, 0.075], [0.42, 0.066]], uf = curve1(up);
    ab.add('suit', limb(up, 1, 1, 6, 12, 0.8, 0.5));
    ab.add('pearl', T(sph(1, 16, 10), [0.03, 0.03, 0.03], [0.1, 0, -0.35], [0.118, 0.088, 0.19]));
    ab.add('gun', T(sph(1, 14, 8), [0.026, 0.008, 0.07], [0.1, 0, -0.35], [0.11, 0.086, 0.19]));
    ab.add('pearl', plate(uf, 0.2, 0.39, -50, 115, 0.004, 0.018, 1, 1, 3, 6));
    var fm = mat([0, 0, 0.43], [0.06, -0.3, 0]);
    ab.add('gun', TM(sph(0.074, 10, 8), fm));
    var fp = [[0.02, 0.07], [0.12, 0.078], [0.3, 0.06], [0.4, 0.05]], ff = curve1(fp);
    ab.add('suit', TM(limb(fp, 1, 1, 6, 12, 0.3, 0.3), fm));
    ab.add('pearl', TM(plate(ff, 0.06, 0.35, -120, 135, 0.004, 0.02, 1, 1, 4, 8), fm));
    ab.add('gun', TM(lathe([[0.355, 0.05], [0.36, 0.064], [0.36, 0.064], [0.395, 0.06], [0.395, 0.06], [0.4, 0.048]], 1, 1, 12), fm));
    ab.add('suit', TM(T(sph(1, 10, 8), [0, -0.005, 0.455], null, [0.042, 0.028, 0.07]), fm));
    ab.done(arm);
    // forearm control fin
    var fin = new THREE.Group(); fin.position.set(0.045, 0.02, 0.43); fin.rotation.set(0.06, -0.3, 0); arm.add(fin);
    var pivot = new THREE.Group(); pivot.position.set(0.03, 0, 0.2); fin.add(pivot);
    var s = new THREE.Shape();
    s.moveTo(0, -0.13); s.lineTo(0.03, -0.14); s.quadraticCurveTo(0.12, -0.05, 0.15, 0.23); s.quadraticCurveTo(0.08, 0.13, 0.02, 0.12); s.lineTo(0, 0.11); s.closePath();
    var fmesh = new THREE.Mesh(extr(s, 0.012, 0.005, 6), M.accent); fmesh.name = 'fin';
    pivot.add(fmesh);
    return { arm: arm, fin: pivot };
  }
  var armR = buildArm(1), armL = buildArm(-1);

  // ------------------------------------------------------------------ legs
  var plumeGeo = (function () {
    var zs = [], n = 10, i;
    for (i = 0; i <= n; i++) zs.push(i / n);
    function mk(c0, pw) {
      return surf(zs, ring(10), function (z) { return (0.35 + 0.65 * Math.min(1, z * 9)) * Math.pow(1 - z, 0.75) * (1 + 0.5 * z); }, 1, 1,
        { closed: true, color: function (t, c) { var k = Math.pow(1 - t, pw); c[0] = c0[0] * k; c[1] = c0[1] * k; c[2] = c0[2] * k; } });
    }
    var halo = new THREE.CircleGeometry(1, 20), hc = new Float32Array(halo.attributes.position.count * 3);
    hc[0] = 0.22; hc[1] = 0.95; hc[2] = 1.35;
    halo.setAttribute('color', new THREE.BufferAttribute(hc, 3));
    return { core: mk([1.7, 2.5, 2.8], 1.9), outer: mk([0.07, 0.6, 1.25], 1.5), halo: halo };
  })();
  var plumes = [];
  function addPlume(parent, geo, pos, rot, r, len, ph, kind) {
    var me = new THREE.Mesh(geo, M.plume); me.position.set(pos[0], pos[1], pos[2]);
    if (rot) me.rotation.set(rot[0], rot[1], rot[2]);
    me.renderOrder = 5; me.frustumCulled = false; parent.add(me);
    plumes.push({ m: me, r: r, len: len, ph: ph, kind: kind });
    return me;
  }
  function buildLeg(side) {
    var holder = new THREE.Group(); holder.scale.x = side; body.add(holder);
    var hip = new THREE.Group(); hip.position.set(0.128, -0.005, 0.46); hip.rotation.order = 'YXZ'; holder.add(hip);
    var lb = new Bag();
    var tp = [[0, 0.118], [0.1, 0.128], [0.32, 0.105], [0.52, 0.086]], thf = curve1(tp);
    lb.add('suit', limb(tp, 1.0, 0.96, 8, 14, 0.7, 0.4));
    lb.add('pearl', plate(thf, 0.09, 0.27, -58, 118, 0.004, 0.022, 1.0, 0.96, 3, 8));
    lb.add('pearl', plate(thf, 0.285, 0.44, -50, 110, 0.004, 0.022, 1.0, 0.96, 3, 8));
    lb.add('accent', plate(thf, 0.12, 0.24, 20, 34, 0.027, 0.006, 1.0, 0.96, 2, 2, 0.01, 0.04));
    lb.add('glowC', plate(thf, 0.31, 0.41, 26, 32, 0.028, 0.005, 1.0, 0.96, 1, 1, 0.006, 0.02));
    lb.add('gun', plate(thf, 0.14, 0.4, 150, 290, 0.003, 0.014, 1.0, 0.96, 4, 6));
    lb.add('gun', T(sph(0.09, 12, 8), [0, -0.005, 0.53]));
    lb.done(hip);
    var knee = new THREE.Group(); knee.position.set(0, 0, 0.53); hip.add(knee);
    var sb = new Bag();
    var sp = [[0, 0.084], [0.13, 0.1], [0.3, 0.076], [0.44, 0.06], [0.5, 0.06]], sf = curve1(sp);
    sb.add('suit', limb(sp, 0.95, 1.0, 8, 14, 0.4, 0.2));
    sb.add('pearl', plate(sf, 0.05, 0.41, -128, 128, 0.004, 0.024, 0.95, 1.0, 6, 10));
    sb.add('accent', plate(sf, 0.1, 0.36, 62, 84, 0.03, 0.006, 0.95, 1.0, 4, 2, 0.012, 0.04));
    sb.add('gun', plate(sf, 0.03, 0.4, 136, 224, 0.003, 0.016, 0.95, 1.0, 5, 5));
    sb.add('gun', lathe([[0.42, 0.058], [0.425, 0.074], [0.425, 0.074], [0.47, 0.074], [0.47, 0.074], [0.475, 0.058]], 0.95, 1, 12));
    // boot: pointed toe, sole toward dorsal
    var bp = [[0.47, 0.066], [0.54, 0.08], [0.66, 0.07], [0.76, 0.045], [0.8, 0.024]], bf = curve1(bp);
    var bm = mat([0, 0.012, 0], [0, 0, 0]);
    sb.add('pearl', TM(limb(bp, 0.82, 1.0, 8, 12, 0.3, 0.8), bm));
    sb.add('gun', TM(plate(bf, 0.5, 0.8, -48, 48, 0.004, 0.014, 0.82, 1.0, 5, 4), bm));
    sb.add('glowC', TM(plate(bf, 0.56, 0.72, -9, 9, 0.02, 0.005, 0.82, 1.0, 2, 1, 0.006, 0.03), bm));
    // calf micro-thruster pod (dorsal side of the calf)
    var POD = [0, 0.118, 0.22];
    var pm = mat(POD, [-0.1, 0, 0]);
    sb.add('gun', TM(lathe([[-0.13, 0.0], [-0.12, 0.022], [-0.06, 0.036], [0.06, 0.04], [0.06, 0.04], [0.065, 0.046], [0.065, 0.046], [0.13, 0.04], [0.13, 0.04], [0.13, 0.032], [0.13, 0.032], [0.08, 0.028], [0.07, 0.0]], 1.15, 0.9, 10), pm));
    sb.add('glowC', TM(T(new THREE.CircleGeometry(0.029, 10), [0, 0, 0.085], null, [1.15, 0.9, 1]), pm));
    sb.done(knee);
    addPlume(knee, plumeGeo.core, [0, POD[1] + 0.013, POD[2] + 0.13], [-0.1, 0, 0], 0.024, 0.26, side * 1.7 + 3, 'boot');
    return { hip: hip, knee: knee };
  }
  var legR = buildLeg(1), legL = buildLeg(-1);

  // ------------------------------------------------------------------ wings
  var bladeGeo = (function () {
    var s = new THREE.Shape();
    s.moveTo(0, -0.028); s.lineTo(0.12, -0.04);
    s.quadraticCurveTo(0.6, -0.075, 1.0, 0.075);
    s.quadraticCurveTo(0.8, 0.132, 0.5, 0.125);
    s.quadraticCurveTo(0.2, 0.12, 0.1, 0.05);
    s.lineTo(0, 0.03); s.closePath();
    return extr(s, 0.012, 0.006, 9);
  })();
  var SWEEP = [6 * D, 28 * D, 50 * D, 72 * D], BLEN = [0.975, 0.95, 0.82, 0.64];
  function buildWing(side) {
    var holder = new THREE.Group(); holder.scale.x = side; body.add(holder);
    var w = new THREE.Group(); w.position.set(HINGE[0], HINGE[1], HINGE[2]); w.rotation.order = 'XZY'; holder.add(w);
    var blades = [];
    for (var i = 0; i < 4; i++) {
      var b = new THREE.Group(); b.rotation.order = 'YXZ';
      b.position.set(0.02, -0.012 * i, 0.012 * i);
      var me = new THREE.Mesh(bladeGeo, M.wing); me.name = 'blade';
      me.scale.set(BLEN[i], 1, 1.08 + 0.14 * BLEN[i]);
      b.add(me); w.add(b); blades.push(b);
    }
    return { w: w, blades: blades };
  }
  var wingR = buildWing(1), wingL = buildWing(-1);

  // ------------------------------------------------------------------ main exhaust
  var nozLocal = [], nozzles = [];
  (function () {
    for (var s = -1; s <= 1; s += 2) {
      var p = new V3(0, 0, NOZ_Z).applyMatrix4(engM); p.x *= s;
      nozLocal.push(p.clone()); nozzles.push(p.clone());
      var rot = [ENG_R[0], ENG_R[1] * s, 0];
      addPlume(body, plumeGeo.outer, [p.x, p.y, p.z], rot, 0.07, 1.0, s * 2.1, 'outer');
      addPlume(body, plumeGeo.core, [p.x, p.y, p.z], rot, 0.036, 0.6, s * 0.7 + 1, 'core');
      var q = new V3(0, 0, NOZ_Z + 0.02).applyMatrix4(engM);
      addPlume(body, plumeGeo.halo, [q.x * s, q.y, q.z], rot, 0.14, 0, s * 1.3, 'halo');
    }
  })();

  // ------------------------------------------------------------------ animation
  var st = { bank: 0, pitch: 0, boost: 0.5, life: 1 };
  var pose = {};
  function ease(key, target, k) { var v = pose[key]; if (v === undefined) v = target; v += (target - v) * k; pose[key] = v; return v; }
  function mix(a, b, t) { return a + (b - a) * t; }

  function update(dt, s) {
    dt = Math.min(Math.max(dt || 0.016, 0), 0.1);
    s = s || {};
    var t = s.time || 0, alive = s.alive !== false;
    var kb = 1 - Math.exp(-dt * 7), kp = 1 - Math.exp(-dt * 6), ko = 1 - Math.exp(-dt * 5), kl = 1 - Math.exp(-dt * 3.2), kq = 1 - Math.exp(-dt * 9);
    st.bank += ((alive ? Math.max(-1, Math.min(1, s.bank || 0)) : 0) - st.bank) * kb;
    st.pitch += ((alive ? Math.max(-1, Math.min(1, s.pitch || 0)) : 0) - st.pitch) * kp;
    st.boost += ((alive ? Math.max(0, Math.min(1, s.boost === undefined ? 0.5 : s.boost)) : 0) - st.boost) * ko;
    st.life += ((alive ? 1 : 0) - st.life) * kl;
    var bank = st.bank, pitch = st.pitch, boost = st.boost, L = st.life, limp = 1 - L;
    var br = Math.sin(t * 1.7), sway = Math.sin(t * 0.9 + 0.6);

    // whole body
    rig.rotation.set(pitch * 0.34 * L, -bank * 0.24 * L, (-bank * 0.61 + sway * 0.025) * L);
    rig.position.set(sway * 0.012 * L, br * 0.018 * L, 0);
    body.rotation.x = BASE_TILT + br * 0.012 * L + limp * 0.1;

    // head looks into the turn
    head.rotation.set(-0.16 - pitch * 0.12 + limp * 0.55, -bank * 0.32 * L + limp * 0.25, -bank * 0.1 * L);

    // wings: R is outside wing for a left bank
    var sides = [[wingR, -bank, 0], [wingL, bank, 1.9]];
    for (var i = 0; i < 2; i++) {
      var w = sides[i][0], o = sides[i][1], ph = sides[i][2];
      var fl = Math.sin(t * 2.3 + ph) * 0.018;
      w.w.rotation.x = mix(-1.22 - boost * 0.08 - pitch * 0.3, -0.25, limp);
      w.w.rotation.z = mix(0.08 + o * 0.2 + fl - boost * 0.03, -0.55, limp);
      for (var j = 0; j < 4; j++) {
        var b = w.blades[j];
        var sw = SWEEP[j] * (1 + boost * 0.1) + boost * 0.05 - o * 0.045 * (j + 0.5) + Math.sin(t * 1.9 + j * 0.8 + ph) * 0.014;
        b.rotation.y = -mix(sw, 1.25 + j * 0.06, limp);
        b.rotation.x = mix(0.04 + j * 0.05 + pitch * 0.07 + o * 0.05 + Math.sin(t * 3.1 + j * 1.3 + ph) * 0.02, 0.3, limp);
      }
    }

    // arms and forearm fins
    var arms = [[armR, -bank], [armL, bank]];
    for (i = 0; i < 2; i++) {
      var a = arms[i][0]; o = arms[i][1];
      a.arm.rotation.y = mix(0.3 + Math.max(-0.5, o) * 0.26 + br * 0.012, 0.85, limp);
      a.arm.rotation.x = mix(0.12 - pitch * 0.12 - Math.max(0, o) * 0.1, 0.75, limp);
      a.arm.rotation.z = mix(o * 0.12, 0.3, limp);
      a.fin.rotation.z = mix(-0.25 + o * 0.5 + pitch * 0.15 + Math.sin(t * 2.7 + i * 2) * 0.03, 0.2, limp);
    }

    // legs: asymmetric relaxed trail, rudder into the turn
    var legs = [[legR, 1, -0.2, -0.42], [legL, -1, -0.1, -0.16]];
    for (i = 0; i < 2; i++) {
      var lg = legs[i][0], sd = legs[i][1];
      var kick = Math.sin(t * 1.3 + i * PI) * 0.035;
      lg.hip.rotation.x = mix(legs[i][2] + kick + pitch * 0.16 - Math.abs(bank) * 0.05, 0.35 + i * 0.2, limp);
      lg.hip.rotation.y = mix(0.07 + sd * bank * 0.14, 0.2, limp);
      lg.knee.rotation.x = mix(legs[i][3] - kick * 0.8 - boost * 0.06 + pitch * 0.1, -0.9 + i * 0.4, limp);
    }

    // lights and exhaust
    var fli = 0.9 + 0.1 * Math.sin(t * 31.0) * Math.sin(t * 7.3);
    M.glowC.color.copy(baseGlowC).multiplyScalar((0.12 + 0.88 * L) * (0.7 + 0.3 * boost) * fli);
    M.glowV.color.copy(baseGlowV).multiplyScalar(0.15 + 0.85 * L);
    M.wing.emissiveIntensity = L * (1.5 + 1.5 * boost) * (0.95 + 0.05 * Math.sin(t * 5.0));
    M.accent.emissiveIntensity = 0.25 + 0.65 * L;
    var pw = L * L;
    for (i = 0; i < plumes.length; i++) {
      var p = plumes[i], f = 1 + 0.13 * Math.sin(t * 47 + p.ph * 5) + 0.07 * Math.sin(t * 113 + p.ph * 3);
      if (pw < 0.02) { p.m.visible = false; continue; }
      p.m.visible = true;
      if (p.kind === 'halo') {
        var hs = p.r * (0.55 + 0.75 * boost) * (0.9 + 0.1 * f) * pw;
        p.m.scale.set(hs, hs, hs);
      } else {
        var len = p.len * (0.3 + 0.95 * boost) * f * pw, rr = p.r * (0.85 + 0.25 * boost) * (1 + 0.06 * Math.sin(t * 61 + p.ph)) * Math.sqrt(pw);
        p.m.scale.set(rr, rr, Math.max(len, 0.001));
      }
    }

    // keep nozzle anchors in group space
    rig.updateMatrix(); body.updateMatrix();
    for (i = 0; i < nozzles.length; i++) nozzles[i].copy(nozLocal[i]).applyMatrix4(body.matrix).applyMatrix4(rig.matrix);
  }

  update(0.016, { time: 0, bank: 0, pitch: 0, boost: 0.5, alive: true });
  return { group: group, update: update, nozzles: nozzles, mats: M, glowV: baseGlowV, glowC: baseGlowC };
}
