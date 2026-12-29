/* city.js : twilight megacity environment for the forward-flying skyway runner.
   three.js r128, classic script. Defines exactly one global: buildCity(). */
function buildCity(THREE, scene, renderer, col, hot) {
  'use strict';

  // ------------------------------------------------------------------ constants
  var NEAR_ZMIN = -340, NEAR_LEN = 380;      // near/mid layer wraps z in [-340, 40]
  var FAR_ZMIN = -1150, FAR_LEN = 1250;      // far megatower layer wraps z in [-1150, 100]
  var FAR_PARALLAX = 0.3;
  var FLOOR_PERIOD = 960, HAZE_PERIOD = 1200, TRAFFIC_PERIOD = 760;

  var sunDir = new THREE.Vector3(0.274, 0.096, -0.957).normalize();
  var planetDir = new THREE.Vector3(-0.227, 0.342, -0.912).normalize();

  // ------------------------------------------------------------------ prng
  var _s = 1234567;
  function rnd() { _s |= 0; _s = _s + 0x6D2B79F5 | 0; var t = Math.imul(_s ^ _s >>> 15, 1 | _s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function rr(a, b) { return a + (b - a) * rnd(); }
  function pickPal() { var r = rnd(); return r < 0.34 ? 0 : r < 0.68 ? 1 : r < 0.88 ? 2 : 3; }

  // ------------------------------------------------------------------ shared GLSL
  var GLSL_ATMO = [
    'uniform vec3 uSun;',
    'vec3 skyGrad(vec3 d){',
    '  float h=d.y;',
    '  float sd=max(dot(normalize(vec3(d.x,max(d.y,0.0)*0.5,d.z)),normalize(vec3(uSun.x,0.0,uSun.z))),0.0);',
    '  float lobe=pow(sd,22.0);',
    '  vec3 hor=mix(vec3(0.46,0.19,0.52),vec3(0.95,0.40,0.22),lobe);',
    '  vec3 rose=mix(vec3(0.24,0.075,0.40),vec3(0.66,0.16,0.32),lobe);',
    '  vec3 vio=vec3(0.075,0.045,0.30);',
    '  vec3 ind=vec3(0.02,0.028,0.16);',
    '  vec3 zen=vec3(0.008,0.011,0.06);',
    '  float t=max(h,0.0);',
    '  vec3 c=mix(hor,rose,smoothstep(0.0,0.10,t));',
    '  c=mix(c,vio,smoothstep(0.06,0.25,t));',
    '  c=mix(c,ind,smoothstep(0.18,0.50,t));',
    '  c=mix(c,zen,smoothstep(0.42,0.95,t));',
    '  if(h<0.0){',
    '    vec3 low=mix(vec3(0.045,0.15,0.26),vec3(0.26,0.14,0.27),lobe);',
    '    c=mix(hor,low,smoothstep(0.0,-0.30,h));',
    '    c=mix(c,vec3(0.010,0.04,0.07),smoothstep(-0.09,-0.75,h));',
    '  }',
    '  return c;',
    '}',
    'vec3 atmo(vec3 d){',
    '  float s=max(dot(d,uSun),0.0);',
    '  return skyGrad(d)+vec3(1.0,0.42,0.15)*(pow(s,48.0)*0.20+pow(s,520.0)*0.40);',
    '}',
    'float nearFog(float d){ return 1.0-exp(-pow(d/175.0,1.8)); }'
  ].join('\n');

  var GLSL_OUT = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';

  var uSunU = { value: sunDir };
  var uTime = { value: 0 };
  var uScroll = { value: new THREE.Vector2(0, 0) };   // x near (wrapped), y far (wrapped)
  var uLod = { value: 0 };
  var PAL = [hot(0.08, 1.0, 0.74), hot(0.10, 0.40, 1.25), hot(0.60, 0.24, 1.0), hot(1.0, 0.20, 0.70)];
  var uPal0 = { value: PAL[0] }, uPal1 = { value: PAL[1] }, uPal2 = { value: PAL[2] }, uPal3 = { value: PAL[3] };
  var GLSL_PAL = 'uniform vec3 uPal0;uniform vec3 uPal1;uniform vec3 uPal2;uniform vec3 uPal3;\n' +
    'vec3 pal(float i){ if(i<0.5) return uPal0; if(i<1.5) return uPal1; if(i<2.5) return uPal2; return uPal3; }\n';

  // ------------------------------------------------------------------ canvas textures (2)
  function makeNoiseTexture() {
    var S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    var ctx = c.getContext('2d'), img = ctx.createImageData(S, S), d = img.data;
    function layer(seed) {
      var out = new Float32Array(S * S), amp = 1, tot = 0;
      for (var o = 0; o < 5; o++) {
        var n = 4 << o, lat = new Float32Array(n * n);
        for (var i = 0; i < n * n; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; lat[i] = seed / 4294967296; }
        for (var y = 0; y < S; y++) {
          var fy = y / S * n, y0 = Math.floor(fy), ty = fy - y0; ty = ty * ty * (3 - 2 * ty); var y1 = (y0 + 1) % n;
          for (var x = 0; x < S; x++) {
            var fx = x / S * n, x0 = Math.floor(fx), tx = fx - x0; tx = tx * tx * (3 - 2 * tx); var x1 = (x0 + 1) % n;
            var a = lat[y0 * n + x0], b = lat[y0 * n + x1], e = lat[y1 * n + x0], f = lat[y1 * n + x1];
            out[y * S + x] += amp * ((a + (b - a) * tx) * (1 - ty) + (e + (f - e) * tx) * ty);
          }
        }
        tot += amp; amp *= 0.5;
      }
      for (var k = 0; k < S * S; k++) out[k] /= tot;
      return out;
    }
    var A = layer(11), B = layer(977), C = layer(4242);
    for (var i2 = 0; i2 < S * S; i2++) { d[i2 * 4] = A[i2] * 255; d[i2 * 4 + 1] = B[i2] * 255; d[i2 * 4 + 2] = C[i2] * 255; d[i2 * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }

  // Invented glyph atlas: two 256x1024 banners on the left, eight 256x256 emblems on the right.
  function makeGlyphTexture() {
    var S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = '#fff';
    function glyph(cx, cy, s) {             // abstract mark on a 3x3 lattice
      var pts = []; for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) pts.push([cx + (i - 1) * s, cy + (j - 1) * s]);
      g.lineWidth = s * 0.26; g.shadowBlur = s * 0.5;
      var n = 2 + Math.floor(rnd() * 3), cur = Math.floor(rnd() * 9);
      g.beginPath(); g.moveTo(pts[cur][0], pts[cur][1]);
      for (var k = 0; k < n; k++) { var nx = Math.floor(rnd() * 9); if (nx === cur) nx = (nx + 4) % 9; cur = nx; g.lineTo(pts[cur][0], pts[cur][1]); }
      g.stroke();
      if (rnd() < 0.6) { var p = pts[Math.floor(rnd() * 9)]; g.beginPath(); g.arc(p[0], p[1], s * 0.24, 0, 6.2832); g.fill(); }
      if (rnd() < 0.4) { g.beginPath(); g.arc(cx, cy, s * 1.05, rnd() * 6.28, rnd() * 6.28 + 2.2); g.stroke(); }
    }
    function banner(x0) {
      var w = 256, h = 1024, m = 26;
      g.lineWidth = 5; g.shadowBlur = 10;
      g.strokeRect(x0 + m, m, w - 2 * m, h - 2 * m);
      g.fillRect(x0 + m, m, w - 2 * m, 16); g.fillRect(x0 + m, h - m - 16, w - 2 * m, 16);
      for (var i = 0; i < 5; i++) glyph(x0 + w / 2, 150 + i * 152, 44);
      g.lineWidth = 4;
      for (var k = 0; k < 9; k++) { var yy = 870 + k * 11; g.fillRect(x0 + 52, yy, 30 + rnd() * 120, 5); }
    }
    function emblem(x0, y0, kind) {
      var cx = x0 + 128, cy = y0 + 128;
      g.shadowBlur = 10;
      if (kind === 0) {            // concentric arcs with ticks
        for (var r = 34; r <= 104; r += 23) { g.lineWidth = 3 + rnd() * 7; var a = rnd() * 6.28; g.beginPath(); g.arc(cx, cy, r, a, a + 2 + rnd() * 3.6); g.stroke(); }
        g.lineWidth = 3; for (var i = 0; i < 24; i++) { var an = i / 24 * 6.2832; g.beginPath(); g.moveTo(cx + Math.cos(an) * 110, cy + Math.sin(an) * 110); g.lineTo(cx + Math.cos(an) * 118, cy + Math.sin(an) * 118); g.stroke(); }
        g.beginPath(); g.arc(cx, cy, 12, 0, 6.2832); g.fill();
      } else if (kind === 1) {     // chevron stack
        g.lineWidth = 12; for (var k = 0; k < 4; k++) { var yy = y0 + 56 + k * 44; g.beginPath(); g.moveTo(x0 + 48, yy + 30); g.lineTo(cx, yy); g.lineTo(x0 + 208, yy + 30); g.stroke(); }
      } else if (kind === 2) {     // big glyph in bracket frame
        glyph(cx, cy, 52); g.lineWidth = 6;
        g.beginPath(); g.moveTo(x0 + 60, y0 + 24); g.lineTo(x0 + 24, y0 + 24); g.lineTo(x0 + 24, y0 + 232); g.lineTo(x0 + 60, y0 + 232); g.stroke();
        g.beginPath(); g.moveTo(x0 + 196, y0 + 24); g.lineTo(x0 + 232, y0 + 24); g.lineTo(x0 + 232, y0 + 232); g.lineTo(x0 + 196, y0 + 232); g.stroke();
      } else if (kind === 3) {     // data bars
        for (var b = 0; b < 9; b++) { var hh = 30 + rnd() * 150; g.fillRect(x0 + 34 + b * 22, y0 + 218 - hh, 12, hh); }
        g.fillRect(x0 + 28, y0 + 226, 204, 5);
      } else if (kind === 4) {     // hex cell cluster
        g.lineWidth = 6; var R = 38;
        var cs = [[0, 0], [1.75, 0], [-1.75, 0], [0.875, 1.52], [-0.875, 1.52], [0.875, -1.52], [-0.875, -1.52]];
        for (var q = 0; q < cs.length; q++) { if (rnd() < 0.25) continue; var hx = cx + cs[q][0] * R, hy = cy + cs[q][1] * R; g.beginPath(); for (var e = 0; e < 7; e++) { var ae = e / 6 * 6.2832 + 0.5236; var px = hx + Math.cos(ae) * R * 0.92, py = hy + Math.sin(ae) * R * 0.92; if (e === 0) g.moveTo(px, py); else g.lineTo(px, py); } g.stroke(); if (rnd() < 0.4) g.fill(); }
      } else if (kind === 5) {     // glyph row
        for (var gi = 0; gi < 3; gi++) glyph(x0 + 56 + gi * 72, cy - 20, 24);
        g.fillRect(x0 + 30, y0 + 190, 196, 8); g.fillRect(x0 + 30, y0 + 208, 110, 5);
      } else if (kind === 6) {     // diamond target
        g.lineWidth = 8; for (var s = 100; s > 20; s -= 34) { g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s, cy); g.closePath(); g.stroke(); }
        g.fillRect(cx - 118, cy - 3, 40, 6); g.fillRect(cx + 78, cy - 3, 40, 6);
      } else {                     // waveform
        g.lineWidth = 7; g.beginPath(); for (var x = 0; x <= 200; x += 5) { var yv = cy + Math.sin(x * 0.07 + 1) * 50 * Math.sin(x * 0.0157) + Math.sin(x * 0.31) * 14; if (x === 0) g.moveTo(x0 + 28 + x, yv); else g.lineTo(x0 + 28 + x, yv); } g.stroke();
        glyph(x0 + 60, y0 + 52, 14); glyph(x0 + 196, y0 + 204, 14);
      }
    }
    banner(0); banner(256);
    for (var i = 0; i < 8; i++) emblem(512 + (i % 2) * 256, Math.floor(i / 2) * 256, i);
    var t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return t;
  }

  var noiseTex = makeNoiseTexture();
  var glyphTex = makeGlyphTexture();

  // ------------------------------------------------------------------ sky dome
  var skyUniforms = { uSun: uSunU, uPlanet: { value: planetDir }, uEnv: { value: 0 }, uLod: uLod };
  var skyVS = 'varying vec3 vDir;\nvoid main(){ vDir=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position=p.xyww; }';
  var skyFS = [
    GLSL_ATMO,
    'uniform vec3 uPlanet; uniform float uEnv; uniform float uLod;',
    'varying vec3 vDir;',
    'float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
    'float h31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }',
    'float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y); }',
    'float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ if(float(i)>3.5-uLod) break; s+=a*vnoise(p); p=p*2.03+vec2(17.3,9.1); a*=0.5; } return s; }',
    'void main(){',
    '  vec3 d=normalize(vDir);',
    '  vec3 c=atmo(d);',
    '  float sunA=max(dot(d,uSun),0.0);',
    '  float lobe=pow(sunA,6.0);',
    // ---- ringed planet
    '  float pmask=0.0;',
    '  {',
    '    vec3 C=uPlanet; float r=0.108;',
    '    vec3 A=normalize(vec3(0.40,0.72,-0.57));',
    '    vec3 L=normalize(vec3(0.72,-0.34,0.22));',
    '    float b=dot(d,C); float disc=b*b-(1.0-r*r); float tS=1.0e5;',
    '    if(disc>0.0&&b>0.0){',
    '      tS=b-sqrt(disc); vec3 n=(d*tS-C)/r;',
    '      float lit=smoothstep(-0.10,0.60,dot(n,L));',
    '      float lat=dot(n,A);',
    '      float bands=0.5+0.5*sin(lat*26.0+sin(lat*61.0)*1.2);',
    '      vec3 alb=mix(vec3(0.36,0.60,0.80),vec3(0.78,0.52,0.86),bands);',
    '      alb=mix(alb,vec3(0.95,0.66,0.62),smoothstep(0.55,1.0,sin(lat*9.0+1.0))*0.8);',
    '      float rim=pow(1.0-max(dot(n,-d),0.0),2.5);',
    '      float edge=smoothstep(0.0,0.0007,disc);',
    '      vec3 q0=d*tS-C; float sA=dot(q0,A);',                      // ring shadow band on the globe
    '      vec3 pc=c*0.55+alb*lit*0.66+vec3(0.22,0.50,0.75)*rim*lit*0.4;',
    '      pc*=1.0-0.35*smoothstep(0.012,0.0,abs(sA+0.012))*lit;',
    '      c=mix(c,pc,edge); pmask=edge;',
    '    }',
    '    float dn=dot(d,A); float tR=dot(C,A)/dn;',
    '    if(tR>0.0&&tR<tS){',
    '      vec3 q=d*tR-C; float rq=length(q)/r;',
    '      float m=smoothstep(1.30,1.36,rq)*smoothstep(2.38,2.30,rq);',
    '      float dens=(0.55+0.45*sin(rq*38.0))*(0.6+0.4*sin(rq*11.0+1.0));',
    '      dens*=1.0-0.92*smoothstep(1.76,1.79,rq)*smoothstep(1.90,1.87,rq);',
    '      float pr=dot(q,L); float sh=(pr<0.0&&length(q-L*pr)<r)?0.12:1.0;',
    '      c+=vec3(0.82,0.60,0.88)*m*dens*sh*0.46; pmask=max(pmask,m*dens*0.7);',
    '    }',
    '  }',
    // ---- stars
    '  if(uEnv<0.5){',
    '    vec3 sp=d*210.0; vec3 ip=floor(sp); vec3 fp=fract(sp)-0.5; float sh=h31(ip);',
    '    float star=step(0.9955,sh)*smoothstep(0.40,0.05,length(fp))*smoothstep(0.16,0.50,d.y);',
    '    c+=star*mix(vec3(0.7,0.8,1.0),vec3(1.0,0.8,0.9),fract(sh*77.7))*(0.5+2.2*fract(sh*913.7))*(1.0-pmask);',
    '  }',
    // ---- cloud bands lit from below
    '  if(d.y>0.004){',
    '    vec2 cp=d.xz/(d.y+0.11);',
    '    vec2 q=vec2(cp.x*0.20,cp.y*0.95)+vec2(3.1,1.7);',
    '    float n=fbm(q);',
    '    float n2=fbm(q+vec2(uSun.x,uSun.z)*vec2(0.05,0.22));',
    '    float cov=smoothstep(0.45,0.66,n)*smoothstep(0.012,0.07,d.y)*smoothstep(0.80,0.30,d.y);',
    '    float lit=clamp((n2-n)*7.0+0.45,0.0,1.0);',
    '    float lowF=smoothstep(0.50,0.03,d.y);',
    '    vec3 clDark=vec3(0.085,0.04,0.19);',
    '    vec3 clLit=mix(vec3(0.80,0.20,0.46),vec3(1.0,0.48,0.22),lobe);',
    '    vec3 cc=mix(clDark,clLit,clamp(lit*lowF*0.95+0.06,0.0,1.0));',
    '    c=mix(c,cc,cov*0.86*(1.0-0.55*pmask));',
    '  }',
    // ---- sun disc
    '  c+=vec3(5.5,2.7,1.0)*smoothstep(0.99962,0.99982,sunA);',
    // ---- very distant skyline, painted
    '  if(uEnv<0.5){',
    '    float az=atan(d.x,-d.z);',
    '    float calm=smoothstep(0.03,0.22,abs(az));',
    '    float k1=h21(vec2(floor(az*150.0),3.0)); float k2=h21(vec2(floor(az*47.0),9.0));',
    '    float hh=0.006+0.030*k1*k1*calm+0.050*step(0.86,k2)*k2*calm;',
    '    float sk=smoothstep(hh+0.0012,hh-0.0012,d.y)*step(-0.02,d.y);',
    '    vec3 hz=skyGrad(vec3(d.x,0.0,d.z));',
    '    c=mix(c,hz*0.52+vec3(0.02,0.015,0.06),sk*0.72);',
    '  } else {',
    '    c+=vec3(0.02,0.16,0.20)*smoothstep(0.0,-0.6,d.y);',
    '    c=min(c,vec3(5.0));',
    '  }',
    '  gl_FragColor=vec4(c,1.0);',
    GLSL_OUT,
    '}'
  ].join('\n');
  var skyGeo = new THREE.SphereGeometry(1, 48, 24);
  var skyMat = new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
  var sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false; sky.renderOrder = 1000; sky.matrixAutoUpdate = false;
  scene.add(sky);

  // one-time environment bake from the sky
  (function bakeEnv() {
    var envMat = new THREE.ShaderMaterial({ uniforms: { uSun: uSunU, uPlanet: { value: planetDir }, uEnv: { value: 1 }, uLod: { value: 0 } }, vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false });
    var es = new THREE.Scene(), em = new THREE.Mesh(skyGeo, envMat); em.frustumCulled = false; es.add(em);
    var pm = new THREE.PMREMGenerator(renderer);
    var rt = pm.fromScene(es, 0.02, 0.1, 50);
    scene.environment = rt.texture;
    pm.dispose(); envMat.dispose();
  })();

  // ------------------------------------------------------------------ fog + lights
  // centre-of-frame horizon haze, mirrors skyGrad() for the forward direction
  var fl = Math.pow(Math.max(-sunDir.z / Math.hypot(sunDir.x, sunDir.z), 0), 22);
  var fogColor = new THREE.Color(0.46 + (0.95 - 0.46) * fl, 0.19 + (0.40 - 0.19) * fl, 0.52 + (0.22 - 0.52) * fl);
  scene.fog = new THREE.Fog(fogColor.clone(), 70, 330);
  scene.background = fogColor.clone().multiplyScalar(0.5);

  var sunLight = new THREE.DirectionalLight(col(0xffb27a), 2.6);
  sunLight.position.copy(sunDir).multiplyScalar(100);
  var skyFill = new THREE.HemisphereLight(col(0x7f8cff), col(0x241a4a), 0.85);
  var bounce = new THREE.DirectionalLight(col(0x2fd6c4), 0.75);
  bounce.position.set(0.15, -1, 0.35).multiplyScalar(100);
  scene.add(sunLight, skyFill, bounce);

  // ------------------------------------------------------------------ world generation
  var inst = { box: [], cyl: [], tap: [] };
  var sprites = [], signs = [], shafts = [], nearA = { '-1': [], '1': [] }, roofs = [];

  function add(geo, x, y, z, sx, sy, sz, seed, palIdx, layer, kind, prio) {
    if (layer === 0 && Math.abs(x) - sx / 2 < 8 && y + sy / 2 > -4 && y - sy / 2 < 14) return;   // corridor guard
    inst[geo].push({ x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, seed: seed, pal: palIdx, layer: layer, kind: kind, prio: prio });
  }
  function sprite(x, y, z, size, c, rate, phase, layer, prio) { sprites.push({ x: x, y: y, z: z, size: size, c: c, rate: rate, phase: phase, layer: layer, prio: prio || 0 }); }

  function addTower(side, xi, wx, zc, wz, top, layer, detail) {
    var base = layer ? -230 : -135;
    var xc = side * (xi + wx / 2), seed = rnd(), p = pickPal();
    var shape = rnd(), H, mainTop = top, t;
    var round = shape < 0.13 && wx > 11 && wz > 11;
    // optional upper tiers
    var tiers = [];
    if (top > 40 && rnd() < 0.62) {
      var cut = top - rr(0.12, 0.38) * (top + 30);
      mainTop = cut; var f = rr(0.58, 0.82);
      tiers.push({ y0: cut, y1: top, fx: f, fz: rr(0.58, 0.85), ox: (rnd() - 0.5) * (1 - f) * wx * 0.8 });
      if (top - cut > 50 && rnd() < 0.45) { var c2 = top - (top - cut) * rr(0.3, 0.5); tiers[0].y1 = c2; tiers.push({ y0: c2, y1: top, fx: f * 0.62, fz: f * 0.62, ox: tiers[0].ox }); }
    }
    H = mainTop - base;
    if (round) { var dd = Math.min(wx, wz); add('cyl', xc, base + H / 2, zc, dd, H, dd, seed, p, layer, 0, 0); }
    else add('box', xc, base + H / 2, zc, wx, H, wz, seed, p, layer, 0, 0);
    for (t = 0; t < tiers.length; t++) {
      var T = tiers[t], th = T.y1 - T.y0;
      add(round ? 'cyl' : 'box', xc + T.ox, T.y0 + th / 2, zc, wx * T.fx, th, wz * T.fz, seed + 0.11 * (t + 1), p, layer, 0, 1);
    }
    var topW = tiers.length ? wx * tiers[tiers.length - 1].fx : wx, topD = tiers.length ? wz * tiers[tiers.length - 1].fz : wz;
    var topX = xc + (tiers.length ? tiers[0].ox : 0), peak = top;
    if (rnd() < 0.34) { var hc = rr(0.5, 1.4) * Math.min(topW, topD) + 6; add('tap', topX, top + hc / 2, zc, topW * 0.96, hc, topD * 0.96, seed + 0.4, p, layer, 0, 1); peak = top + hc; topW *= 0.6; topD *= 0.6; }
    if (rnd() < 0.55) {
      var sh = rr(14, 46) * (layer ? 2.4 : 1), sw = layer ? 2.2 : 0.7;
      var sx0 = topX + (rnd() - 0.5) * topW * 0.5, sz0 = zc + (rnd() - 0.5) * topD * 0.5;
      add('tap', sx0, peak + sh / 2, sz0, sw, sh, sw, seed, p, layer, 1, 2);
      sprite(sx0, peak + sh + 0.4, sz0, layer ? 16 : 5.5, rnd() < 0.6 ? [2.4, 0.35, 1.5] : [1.6, 1.2, 2.6], rr(0.5, 1.0), rnd() * 6.28, layer, layer ? 2 : 0);
    } else if (!layer && rnd() < 0.5) {
      sprite(topX + (rnd() - 0.5) * topW * 0.7, peak + 0.6, zc + (rnd() - 0.5) * topD * 0.7, 4.5, [1.7, 1.1, 2.6], rr(0.5, 0.9), rnd() * 6.28, 0, 1);
    }
    if (detail > 0 && !round) {
      // vertical ribs on the corridor-facing face and on the face that looks back at the camera
      var nr = 2 + Math.floor(rnd() * 3), i, ribTop = mainTop, ribH = ribTop - base, neonRib = rnd() < 0.55;
      for (i = 0; i < nr; i++) {
        var rz = zc - wz / 2 + wz * (i + 0.5) / nr;
        add('box', side * (xi - 0.3), base + ribH / 2, rz, 0.6, ribH, 0.7, seed, p, layer, 1, 2);
        if (neonRib && i % 2 === 0) add('box', side * (xi - 0.66), base + ribH / 2, rz, 0.14, ribH, 0.3, seed, p, layer, 2, 2);
      }
      if (rnd() < 0.7) for (i = 0; i < 2; i++) add('box', xc + (i ? 1 : -1) * wx * 0.3, base + ribH / 2, zc + wz / 2 + 0.3, 0.7, ribH, 0.6, seed, p, layer, 1, 2);
      // belts
      var by = rr(-70, -40), sp = rr(26, 52);
      for (; by < mainTop - 6; by += sp) {
        add('box', xc, by, zc, wx + 1.2, 1.3, wz + 1.2, seed, p, layer, 1, 2);
        if (rnd() < 0.5) add('box', xc, by - 0.95, zc, wx + 1.3, 0.42, wz + 1.3, seed, (p + (rnd() < 0.3 ? 2 : 0)) % 4, layer, 2, 2);
      }
    }
    if (detail > 0 && !round && peak === top) {
      var nb = 2 + Math.floor(rnd() * 3);
      for (var q = 0; q < nb; q++) { var bw = rr(1.6, Math.max(2, topW * 0.3)), bd = rr(1.6, Math.max(2, topD * 0.3)), bh = rr(0.8, 3.2); add('box', topX + (rnd() - 0.5) * (topW - bw - 1), top + bh / 2, zc + (rnd() - 0.5) * (topD - bd - 1), bw, bh, bd, rnd(), p, layer, 1, 2); }
    }
    roofs.push({ x: topX, y: peak, z: zc, layer: layer });
    return { side: side, xi: xi, wx: wx, zc: zc, wz: wz, top: mainTop, xc: xc, seed: seed, p: p };
  }

  // rows of the near/mid layer
  (function genNear() {
    var s, z, side, i, t;
    var talls = [];
    function wallSigns(t, side) {
      if (rnd() < 0.8) {            // blade banner sticking out toward the skyway
        var w = rr(3.0, 4.8), h = w * 4;
        var yb = rr(-6, Math.max(-4, Math.min(t.top - h - 4, 40)));
        if (t.xi - w - 0.3 < 8.4 && yb < 15) yb = 15.5;
        if (yb + h < t.top) signs.push({ x: side * (t.xi - w / 2 - 0.3), y: yb + h / 2, z: t.zc + (rnd() - 0.5) * t.wz * 0.6, w: w, h: h, rect: [rnd() < 0.5 ? 0 : 0.25, 0, 0.25, 1], pal: pickPal(), seed: rnd() });
      }
      if (rnd() < 0.6) {            // emblem panel on the face that looks back at the camera
        var sz = Math.min(rr(5, 10), t.wx * 0.8), cell = Math.floor(rnd() * 8);
        signs.push({ x: t.xc, y: rr(12, Math.max(14, Math.min(t.top - sz, 70))), z: t.zc + t.wz / 2 + 0.9, w: sz, h: sz, rect: [0.5 + (cell % 2) * 0.25, Math.floor(cell / 2) * 0.25, 0.25, 0.25], pal: pickPal(), seed: rnd() });
      }
    }
    for (s = 0; s < 2; s++) {
      side = s ? 1 : -1;
      // row A: low blocks whose roofs pass beneath and beside the skyway
      z = NEAR_ZMIN + rr(0, 10);
      while (z < NEAR_ZMIN + NEAR_LEN - 16) {
        var wz = rr(12, 28); if (z + wz > NEAR_ZMIN + NEAR_LEN - 2) break;
        var top = rnd() < 0.88 ? rr(-60, -3) : rr(5, 13);
        nearA[side].push(addTower(side, rr(11, 17), rr(10, 22), z + wz / 2, wz, top, 0, 1));
        z += wz + (rnd() < 0.3 ? rr(14, 30) : rr(3, 10));
      }
      // row A2: slender supertalls set back from the skyway
      z = NEAR_ZMIN + rr(10, 50);
      while (z < NEAR_ZMIN + NEAR_LEN - 30) {
        t = addTower(side, rr(21, 32), rr(8, 13), z, rr(8, 13), rr(90, 270), 0, 1);
        talls.push(t); wallSigns(t, side);
        z += rr(85, 140);
      }
      // row B
      z = NEAR_ZMIN + rr(0, 20);
      while (z < NEAR_ZMIN + NEAR_LEN - 24) {
        var wzB = rr(18, 34); if (z + wzB > NEAR_ZMIN + NEAR_LEN - 2) break;
        var kB = rnd(), topB = kB < 0.55 ? rr(-44, 6) : kB < 0.75 ? rr(20, 70) : rr(120, 330);
        t = addTower(side, rr(46, 70), rr(16, 30), z + wzB / 2, wzB, topB, 0, 1);
        if (topB > 60 && rnd() < 0.5) { var es = rr(9, 15), ec = Math.floor(rnd() * 8); signs.push({ x: t.xc, y: rr(20, Math.min(topB - es, 110)), z: t.zc + t.wz / 2 + 0.9, w: es, h: es, rect: [0.5 + (ec % 2) * 0.25, Math.floor(ec / 2) * 0.25, 0.25, 0.25], pal: pickPal(), seed: rnd() }); }
        z += wzB + rr(8, 40);
      }
      // row C: mid city
      z = NEAR_ZMIN + rr(0, 30);
      while (z < NEAR_ZMIN + NEAR_LEN - 40) {
        var wzC = rr(26, 50); if (z + wzC > NEAR_ZMIN + NEAR_LEN - 2) break;
        addTower(side, rr(84, 112), rr(24, 46), z + wzC / 2, wzC, (function (k) { return k < 0.45 ? rr(-30, 20) : k < 0.7 ? rr(30, 90) : rr(120, 420); })(rnd()), 0, 0);
        if (rnd() < 0.7) addTower(side, rr(135, 180), rr(30, 55), z + wzC / 2 + rr(-10, 10), wzC, rnd() < 0.5 ? rr(10, 90) : rr(120, 440), 0, 0);
        z += wzC + rr(10, 46);
      }
    }
    function bridge(xa, xb, y, zc) {
      var span = xb - xa, xm = (xa + xb) / 2, seed = rnd(), p = pickPal();
      add('box', xm, y, zc, span, 3.2, 4.6, seed, p, 0, 0, 1);
      add('box', xm, y - 1.85, zc, span, 0.4, 0.7, seed, p, 0, 2, 1);
      add('box', xm, y + 1.9, zc, span, 0.6, 5.4, seed, p, 0, 1, 2);
      if (rnd() < 0.6) { add('box', xm, y - 4.2, zc, span * 0.5, 0.5, 0.5, seed, p, 0, 1, 2); add('box', xm - span * 0.25, y - 2.9, zc, 0.5, 2.6, 0.5, seed, p, 0, 1, 2); add('box', xm + span * 0.25, y - 2.9, zc, 0.5, 2.6, 0.5, seed, p, 0, 1, 2); }
      sprite(xa + 1.2, y + 2.8, zc, 2.4, [1.5, 1.0, 2.6], 0, 0, 0, 1); sprite(xb - 1.2, y + 2.8, zc, 2.4, [1.5, 1.0, 2.6], 0, 0, 0, 1);
    }
    // overhead skybridges: a supertall, a partner pylon across the skyway, and a span between them
    var lastZ = -1e9;
    talls.sort(function (a, b) { return a.zc - b.zc; });
    for (i = 0; i < talls.length; i++) {
      t = talls[i];
      if (t.zc - lastZ < 62 || rnd() < 0.25) continue;
      var y = rr(24, Math.min(t.top - 14, 62)), oxi = rr(21, 30), ow = rr(7, 11);
      addTower(-t.side, oxi, ow, t.zc, rr(8, 11), y + rr(12, 60), 0, 1);
      var x0 = t.side * (t.xi + 1), x1 = -t.side * (oxi + 1);
      bridge(Math.min(x0, x1), Math.max(x0, x1), y, t.zc); lastZ = t.zc;
    }
    // low bridges between the blocks beneath the skyway
    var L = nearA['-1'], R = nearA['1'], j; lastZ = -1e9;
    for (i = 0; i < L.length; i++) for (j = 0; j < R.length; j++) {
      var a = L[i], b = R[j];
      var z0 = Math.max(a.zc - a.wz / 2, b.zc - b.wz / 2) + 2.5, z1 = Math.min(a.zc + a.wz / 2, b.zc + b.wz / 2) - 2.5;
      if (z1 - z0 < 1 || (z0 + z1) / 2 - lastZ < 44) continue;
      var lim = Math.min(a.top, b.top, -4) - 6; if (lim < -70) continue;
      bridge(-(a.xi + 1), b.xi + 1, rr(Math.max(lim - 26, -64), lim), (z0 + z1) / 2); lastZ = (z0 + z1) / 2;
    }
    // free-floating large holograms out among the mid towers, well away from the skyway
    for (i = 0; i < 7; i++) {
      var hs = rr(14, 26), c8 = Math.floor(rnd() * 8), sd = rnd() < 0.5 ? -1 : 1;
      signs.push({ x: sd * rr(34, 44), y: rr(26, 100), z: NEAR_ZMIN + (i + rnd()) * NEAR_LEN / 7, w: hs, h: hs, rect: [0.5 + (c8 % 2) * 0.25, Math.floor(c8 / 2) * 0.25, 0.25, 0.25], pal: pickPal(), seed: rnd() });
    }
  })();

  // far megatower layer (slow parallax)
  (function genFar() {
    for (var s = 0; s < 2; s++) {
      var side = s ? 1 : -1, z = FAR_ZMIN;
      while (z < FAR_ZMIN + FAR_LEN - 60) {
        var n = 1 + Math.floor(rnd() * 2);
        for (var k = 0; k < n; k++) {
          var w = rr(46, 120);
          addTower(side, rr(240, 780), w, z + rr(0, 60), rr(46, 110), rnd() < 0.22 ? rr(300, 560) : rr(40, 260), 1, 0);
        }
        z += rr(55, 110);
      }
    }
  })();

  // ------------------------------------------------------------------ towers: 3 instanced draw calls
  var towerVS = [
    'attribute vec4 aStyle;',
    'uniform vec2 uScroll;',
    'varying vec3 vWorld; varying vec3 vLocal; varying vec3 vScale; varying vec3 vN; varying vec3 vNo; varying vec4 vStyle; varying float vDim;',
    'void main(){',
    '  vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));',
    '  float oz=instanceMatrix[3].z; float lay=aStyle.z;',
    '  float zmin=mix(' + NEAR_ZMIN.toFixed(1) + ',' + FAR_ZMIN.toFixed(1) + ',lay);',
    '  float len=mix(' + NEAR_LEN.toFixed(1) + ',' + FAR_LEN.toFixed(1) + ',lay);',
    '  float dz=mod(oz+mix(uScroll.x,uScroll.y,lay)-zmin,len)+zmin-oz;',
    '  vec3 pos=position; vDim=1.0;',
    '  if(aStyle.w>1.5){',                                   // keep thin neon tubes at least ~1.4 px wide, dimmed to match
    '    float ms=length(instanceMatrix[3].xyz+vec3(0.0,0.0,dz)-cameraPosition)*0.0026;',
    '    vec3 k=max(vec3(1.0),ms/sc); pos*=k; vDim=1.0/max(k.x,max(k.y,k.z));',
    '  }',
    '  vec4 wp=instanceMatrix*vec4(pos,1.0); wp.z+=dz;',
    '  vWorld=wp.xyz; vLocal=pos*sc; vScale=sc; vNo=normal; vN=normalize(normal/sc); vStyle=aStyle;',
    '  gl_Position=projectionMatrix*viewMatrix*wp;',
    '}'
  ].join('\n');
  var towerFS = [
    GLSL_ATMO, GLSL_PAL,
    'uniform float uTime; uniform float uLod;',
    'varying vec3 vWorld; varying vec3 vLocal; varying vec3 vScale; varying vec3 vN; varying vec3 vNo; varying vec4 vStyle; varying float vDim;',
    'float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
    'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }',
    'void main(){',
    '  vec3 toP=vWorld-cameraPosition; float dist=length(toP); vec3 V=toP/dist;',
    '  float seed=floor(vStyle.x*4096.0+0.5)/4096.0, lay=vStyle.z, kind=vStyle.w;',
    '  float vis=lay<0.5?smoothstep(336.0,290.0,dist):smoothstep(1180.0,980.0,dist);',
    '  if(vis<0.999&&vis<ign(gl_FragCoord.xy)) discard;',
    '  vec3 N=normalize(vN); vec3 an=abs(vNo);',
    '  vec3 neon=pal(vStyle.y);',
    '  vec2 fc; float halfW; float roof=0.0;',
    '  if(an.y>0.7){ fc=vLocal.xz; halfW=vScale.x*0.5; roof=1.0; }',
    '  else if(an.x>an.z){ fc=vec2(vLocal.z,vLocal.y); halfW=vScale.z*0.5; }',
    '  else { fc=vec2(vLocal.x,vLocal.y); halfW=vScale.x*0.5; }',
    '  vec3 base=vec3(0.012,0.016,0.032);',
    '  vec3 emis=vec3(0.0); float glass=0.0; float gloss=0.45; vec2 id=vec2(0.0); float aa=1.0; float lit=0.0;',
    '  if(kind<0.5&&roof<0.5){',
    '    float cw=mix(1.25,3.0,lay), fh=mix(1.85,4.0,lay);',
    '    vec2 g=vec2(fc.x/cw,fc.y/fh)+vec2(seed*37.0,seed*91.0);',
    '    id=floor(g); vec2 f=fract(g);',
    '    float fw=max(fwidth(g.x),fwidth(g.y));',
    '    aa=smoothstep(0.18,0.70,fw);',
    '    vec2 bid=floor(g/vec2(5.0,7.0));',
    '    float bn=mix(hash(bid+seed*3.1),0.55,smoothstep(2.0,6.0,fw));',
    '    float sect=hash(vec2(floor(g.y/29.0),seed*7.7));',
    '    float prob=mix(0.04,0.74,smoothstep(0.22,0.95,bn))*mix(0.30,1.0,sect);',
    '    float on=step(hash(id+seed),prob);',
    '    float wx=smoothstep(0.07,0.14,f.x)*smoothstep(0.93,0.86,f.x);',
    '    float wy=smoothstep(0.20,0.27,f.y)*smoothstep(0.90,0.83,f.y);',
    '    glass=wx*wy*(1.0-aa);',
    '    float br=hash(id+11.3); br=br*br*br*1.1+0.10+step(0.965,hash(id+5.7))*1.4;',
    '    float h2=hash(id+2.9);',
    '    float inner=(0.50+0.50*smoothstep(0.25,0.9,f.y))*mix(1.0,smoothstep(h2*0.6,h2*0.6+0.06,f.y),step(0.5,hash(id+8.1)));',
    '    float ph=hash(bid*1.73+seed);',
    '    vec3 wc=ph<0.40?vec3(0.50,0.74,1.0):(ph<0.68?vec3(0.16,0.90,0.80):(ph<0.90?vec3(0.72,0.36,1.0):vec3(1.0,0.56,0.60)));',
    '    float mull=1.0-0.75*(1.0-smoothstep(0.02,0.045,abs(f.x-0.5)));',
    '    float win=mix(on*wx*wy*br*inner*mull,prob*0.22,aa);',
    '    lit=on*wx*wy*(1.0-aa);',
    '    emis+=wc*win*0.85;',
    '    float strip=step(0.968,hash(vec2(id.y,seed*5.0)));',
    '    emis+=neon*mix(strip*wy*1.1,0.012,aa);',
    // neon edges, anti-aliased
    '    float hasEdge=step(0.38,fract(seed*17.3));',
    '    float e=halfW-abs(fc.x); float ew=0.15+1.1*fwidth(fc.x);',
    '    float edge=(1.0-smoothstep(ew*0.55,ew,e))*(0.15/ew*0.75+0.25);',
    '    float topd=vScale.y*0.5-vLocal.y; float tw=0.35+1.1*fwidth(vLocal.y);',
    '    float crown=(1.0-smoothstep(tw*0.55,tw,topd))*(0.35/tw*0.7+0.3);',
    '    emis+=neon*1.5*max(edge,crown)*hasEdge;',
    '    gloss=mix(0.30,1.0,wx*wy*(1.0-aa)+aa*0.7);',
    '  } else if(kind<0.5){',
    '    float e2=min(vScale.x*0.5-abs(vLocal.x),vScale.z*0.5-abs(vLocal.z));',
    '    float ew2=0.25+1.1*max(fwidth(vLocal.x),fwidth(vLocal.z));',
    '    float fwr=max(fwidth(vLocal.x),fwidth(vLocal.z));',
    '    emis+=neon*1.3*(1.0-smoothstep(ew2*0.5,ew2,e2))*(0.25/ew2*0.7+0.3);',
    '    float rs=min(vScale.x,vScale.z);',
    '    float ring=abs(length(vLocal.xz)-rs*0.27); float rw=0.14+fwr;',
    '    emis+=neon*0.9*(1.0-smoothstep(rw*0.5,rw,ring))*step(0.45,fract(seed*9.1))*step(7.0,rs)*(0.14/rw*0.7+0.3);',
    '    vec2 rp=fract(vLocal.xz/3.2); float seamr=step(0.05,rp.x)*step(0.05,rp.y);',
    '    base*=mix(0.6,2.2,seamr*(1.0-smoothstep(0.2,0.8,fwr)))+hash(floor(vLocal.xz/3.2)+seed)*1.5;',
    '    gloss=0.30;',
    '  } else if(kind<1.5){',
    '    vec2 pg=fract(fc/vec2(3.0,4.0)); float seam=step(0.04,pg.x)*step(0.03,pg.y);',
    '    base*=mix(0.5,1.6,seam); gloss=0.55*seam;',
    '  }',
    '  vec3 col;',
    '  if(kind>1.5){',
    '    col=neon*(1.55+0.3*sin(uTime*1.3+seed*40.0))*mix(0.35,1.0,vDim);',
    '  } else {',
    '    vec3 Np=N;',
    '    if(uLod<0.5&&kind<0.5) Np=normalize(N+(vec3(hash(id+3.3),hash(id+4.4),hash(id+5.5))-0.5)*0.10*(1.0-smoothstep(0.08,0.35,fwidth(fc.x)+fwidth(fc.y))));',
    '    vec3 R=reflect(V,Np);',
    '    float ndv=max(dot(-V,N),0.0);',
    '    float fres=0.07+0.93*pow(1.0-ndv,3.5);',
    '    vec3 env=uLod<1.5?atmo(R):mix(vec3(0.03,0.10,0.16),vec3(0.35,0.14,0.36),smoothstep(-0.2,0.3,R.y));',
    '    env+=vec3(1.0,0.46,0.26)*min(pow(max(dot(R,uSun),0.0),260.0)*4.0,1.0);',
    '    vec3 dif=base*(vec3(1.0,0.55,0.32)*max(dot(N,uSun),0.0)*7.0+vec3(0.30,0.34,0.75)*(0.7+0.3*N.y)+vec3(0.0,0.55,0.60)*smoothstep(10.0,-110.0,vWorld.y));',
    '    float warm=max(N.x*uSun.x+N.z*uSun.z,0.0);',
    '    col=dif+env*fres*gloss*(1.0-0.7*lit)+vec3(0.95,0.26,0.30)*warm*0.24*(0.35+0.65*gloss)+emis;',
    '  }',
    '  float f=lay<0.5?nearFog(dist):max(0.68,1.0-exp(-pow(dist/640.0,1.7)));',
    '  float hf=smoothstep(-22.0,-112.0,vWorld.y);',
    '  vec3 fogC=mix(atmo(V),vec3(0.03,0.18,0.25),hf*0.8);',
    '  f=max(f,hf*hf);',
    '  col=mix(col,fogC,f);',
    '  gl_FragColor=vec4(col,1.0);',
    GLSL_OUT,
    '}'
  ].join('\n');
  var towerMat = new THREE.ShaderMaterial({
    uniforms: { uSun: uSunU, uTime: uTime, uScroll: uScroll, uLod: uLod, uPal0: uPal0, uPal1: uPal1, uPal2: uPal2, uPal3: uPal3 },
    vertexShader: towerVS, fragmentShader: towerFS, fog: false, extensions: { derivatives: true }
  });

  var geoBox = new THREE.BoxGeometry(1, 1, 1);
  var geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1);
  var geoTap = new THREE.CylinderGeometry(0.30 / 0.7071, 0.5 / 0.7071, 1, 4, 1).toNonIndexed();
  geoTap.rotateY(Math.PI / 4); geoTap.computeVertexNormals();

  var towerMeshes = [], _m = new THREE.Matrix4();
  function buildInstanced(list, geo) {
    list.sort(function (a, b) { return a.prio - b.prio; });
    var mesh = new THREE.InstancedMesh(geo, towerMat, list.length), st = new Float32Array(list.length * 4), cnt = [0, 0, 0];
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      _m.makeScale(o.sx, o.sy, o.sz); _m.setPosition(o.x, o.y, o.z); mesh.setMatrixAt(i, _m);
      st[i * 4] = o.seed; st[i * 4 + 1] = o.pal; st[i * 4 + 2] = o.layer; st[i * 4 + 3] = o.kind;
      cnt[o.prio]++;
    }
    mesh.geometry = geo.clone();
    mesh.geometry.setAttribute('aStyle', new THREE.InstancedBufferAttribute(st, 4));
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    mesh.userData.counts = [list.length, list.length, cnt[0] + cnt[1], cnt[0]];
    scene.add(mesh); towerMeshes.push(mesh);
  }
  buildInstanced(inst.box, geoBox);
  if (inst.cyl.length) buildInstanced(inst.cyl, geoCyl);
  if (inst.tap.length) buildInstanced(inst.tap, geoTap);

  // ------------------------------------------------------------------ glowing mist floor far below
  var floorMat = new THREE.ShaderMaterial({
    uniforms: { uSun: uSunU, uNoise: { value: noiseTex }, uScrollF: { value: 0 }, uTime: uTime },
    vertexShader: 'varying vec3 vWorld;\nvoid main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWorld=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
    fragmentShader: [
      GLSL_ATMO,
      'uniform sampler2D uNoise; uniform float uScrollF; uniform float uTime; varying vec3 vWorld;',
      'void main(){',
      '  vec3 toP=vWorld-cameraPosition; float dist=length(toP); vec3 V=toP/dist;',
      '  vec2 p=vec2(vWorld.x,vWorld.z-uScrollF);',
      '  float n1=texture2D(uNoise,p/480.0).r;',
      '  float n2=texture2D(uNoise,p/160.0+vec2(uTime*0.003,n1*0.25)).g;',
      '  float mist=n1*0.6+n2*0.4;',
      '  vec2 gf=abs(fract(p/48.0)-0.5);',
      '  float wd=fwidth(p.x/48.0)+fwidth(p.y/48.0);',
      '  float lx=exp(-gf.x*gf.x*(700.0/(1.0+wd*40.0))), lz=exp(-gf.y*gf.y*(700.0/(1.0+wd*40.0)));',
      '  float glow=exp(-gf.x*gf.x*40.0)+exp(-gf.y*gf.y*40.0);',
      '  float veil=smoothstep(0.35,0.75,mist);',
      '  vec3 col=vec3(0.02,0.15,0.21)*(0.35+1.3*mist)+vec3(0.14,0.03,0.20)*smoothstep(0.45,0.8,n2);',
      '  col+=(vec3(0.20,0.85,0.95)*lx+vec3(0.85,0.22,0.80)*lz)*(1.0-veil*0.8)*0.55/(1.0+wd*8.0);',
      '  col+=vec3(0.05,0.30,0.38)*glow*0.35*(1.0-veil*0.5);',
      '  float f=1.0-exp(-pow(dist/430.0,1.6));',
      '  col=mix(col,atmo(V),f);',
      '  gl_FragColor=vec4(col,1.0);',
      GLSL_OUT, '}'
    ].join('\n'),
    fog: false, extensions: { derivatives: true }
  });
  var floorGeo = new THREE.PlaneGeometry(2400, 1700, 1, 1); floorGeo.rotateX(-Math.PI / 2);
  var floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, -122, -650); floor.frustumCulled = false; floor.updateMatrix(); floor.matrixAutoUpdate = false;
  scene.add(floor);

  // ------------------------------------------------------------------ drifting haze sheets (1 draw call)
  var hazeDefs = [
    { y: -30, c: [0.10, 0.30, 0.42], a: 0.30, s: 1.0, par: 1.0 },
    { y: -62, c: [0.30, 0.12, 0.40], a: 0.42, s: 0.63, par: 1.0 },
    { y: -92, c: [0.06, 0.34, 0.40], a: 0.55, s: 0.8, par: 1.0 },
    { y: 96, c: [0.42, 0.14, 0.40], a: 0.22, s: 0.5, par: 0.6 }
  ];
  var hazeGeo = new THREE.InstancedBufferGeometry();
  (function () {
    var pg = new THREE.PlaneGeometry(1500, 1300, 1, 1); pg.rotateX(-Math.PI / 2);
    hazeGeo.index = pg.index; hazeGeo.setAttribute('position', pg.attributes.position);
    var a = new Float32Array(hazeDefs.length * 4), b = new Float32Array(hazeDefs.length * 4);
    hazeDefs.forEach(function (h, i) { a[i * 4] = h.y; a[i * 4 + 1] = h.a; a[i * 4 + 2] = h.s; a[i * 4 + 3] = h.par; b[i * 4] = h.c[0]; b[i * 4 + 1] = h.c[1]; b[i * 4 + 2] = h.c[2]; b[i * 4 + 3] = i * 0.37; });
    hazeGeo.setAttribute('aH', new THREE.InstancedBufferAttribute(a, 4));
    hazeGeo.setAttribute('aHC', new THREE.InstancedBufferAttribute(b, 4));
    hazeGeo.instanceCount = hazeDefs.length;
  })();
  var hazeMat = new THREE.ShaderMaterial({
    uniforms: { uSun: uSunU, uNoise: { value: noiseTex }, uScrollH: { value: 0 }, uTime: uTime },
    vertexShader: [
      'attribute vec4 aH; attribute vec4 aHC; varying vec3 vWorld; varying vec4 vH; varying vec4 vHC;',
      'void main(){ vec3 p=position+vec3(0.0,aH.x,-480.0); vWorld=p; vH=aH; vHC=aHC; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }'
    ].join('\n'),
    fragmentShader: [
      GLSL_ATMO,
      'uniform sampler2D uNoise; uniform float uScrollH; uniform float uTime; varying vec3 vWorld; varying vec4 vH; varying vec4 vHC;',
      'void main(){',
      '  vec3 toP=vWorld-cameraPosition; float dist=length(toP); vec3 V=toP/dist;',
      '  vec2 p=vec2(vWorld.x,vWorld.z-uScrollH*vH.w)+vHC.w*311.0;',
      '  float n=texture2D(uNoise,p*vH.z/600.0+vec2(uTime*0.004,0.0)).b;',
      '  float n2=texture2D(uNoise,p*vH.z/240.0-vec2(uTime*0.006,uTime*0.002)).r;',
      '  float a=smoothstep(0.34,0.72,n*0.65+n2*0.35)*vH.y;',
      '  a*=smoothstep(25.0,110.0,dist)*smoothstep(800.0,380.0,dist)*smoothstep(0.02,0.10,abs(V.y));',
      '  vec3 col=mix(vHC.rgb*1.15,atmo(V),clamp(dist/520.0,0.0,0.85));',
      '  gl_FragColor=vec4(col,a);',
      GLSL_OUT, '}'
    ].join('\n'),
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  var haze = new THREE.Mesh(hazeGeo, hazeMat); haze.frustumCulled = false; haze.renderOrder = -10; haze.matrixAutoUpdate = false;
  scene.add(haze);

  // ------------------------------------------------------------------ light shafts: searchlights + sun rays (1 draw call)
  (function genShafts() {
    var tall = roofs.filter(function (r) { return r.layer === 0 && r.y > 70 && Math.abs(r.x) > 34; });
    for (var i = 0; i < 6 && tall.length; i++) {
      var r = tall.splice(Math.floor(rnd() * tall.length), 1)[0];
      shafts.push({ x: r.x, y: r.y, z: r.z, len: rr(240, 360), a0: (r.x > 0 ? 1 : -1) * rr(0.15, 0.5), amp: rr(0.2, 0.45), rate: rr(0.12, 0.25), ph: rnd() * 6.28, w0: 2.5, w1: rr(26, 40), I: 0.20, c: i % 2 ? [0.55, 0.60, 1.0] : [0.45, 0.85, 1.0], scroll: 1 });
    }
    // crepuscular rays fanning from the sun through the haze, fixed to the sky
    var sb = sunDir.clone().multiplyScalar(250); sb.y += 5.6; sb.z += 10;
    var angs = [-1.42, -1.75, -2.08, -2.5, 1.9, 2.4];
    for (var k = 0; k < angs.length; k++) shafts.push({ x: sb.x, y: sb.y, z: sb.z, len: rr(300, 420), a0: angs[k], amp: 0.02, rate: 0.05, ph: k, w0: 5, w1: rr(60, 100), I: k < 4 ? 0.085 : 0.06, c: [1.0, 0.50, 0.30], scroll: 0 });
  })();
  var shaftGeo = new THREE.InstancedBufferGeometry();
  (function () {
    var pg = new THREE.PlaneGeometry(1, 1, 1, 1);
    shaftGeo.index = pg.index; shaftGeo.setAttribute('position', pg.attributes.position); shaftGeo.setAttribute('uv', pg.attributes.uv);
    var n = shafts.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 4), d = new Float32Array(n * 4);
    shafts.forEach(function (s, i) {
      a.set([s.x, s.y, s.z, s.len], i * 4); b.set([s.a0, s.amp, s.rate, s.ph], i * 4); c.set([s.w0, s.w1, s.I, s.scroll], i * 4); d.set([s.c[0], s.c[1], s.c[2], 0], i * 4);
    });
    shaftGeo.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); shaftGeo.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4));
    shaftGeo.setAttribute('aW', new THREE.InstancedBufferAttribute(c, 4)); shaftGeo.setAttribute('aC', new THREE.InstancedBufferAttribute(d, 4));
    shaftGeo.instanceCount = n;
  })();
  var shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uTime, uScroll: uScroll },
    vertexShader: [
      'attribute vec4 aA; attribute vec4 aB; attribute vec4 aW; attribute vec4 aC; uniform float uTime; uniform vec2 uScroll;',
      'varying vec2 vUv; varying vec3 vCol; varying float vI;',
      'void main(){',
      '  float u=uv.y; float s=uv.x-0.5;',
      '  float ang=aB.x+aB.y*sin(uTime*aB.z+aB.w);',
      '  vec3 dir=vec3(sin(ang),cos(ang),0.0); vec3 per=vec3(cos(ang),-sin(ang),0.0);',
      '  vec3 b=aA.xyz;',
      '  if(aW.w>0.5) b.z=mod(b.z+uScroll.x+340.0,380.0)-340.0;',
      '  vec3 p=b+dir*(u*aA.w)+per*(s*mix(aW.x,aW.y,u));',
      '  float d=length(p-cameraPosition);',
      '  float fade=aW.w>0.5?smoothstep(336.0,250.0,length(b-cameraPosition))*smoothstep(-30.0,-90.0,b.z):1.0;',
      '  vUv=uv; vCol=aC.rgb; vI=aW.z*fade;',
      '  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec2 vUv; varying vec3 vCol; varying float vI;',
      'void main(){',
      '  float s=1.0-abs(vUv.x*2.0-1.0); s=s*s*(3.0-2.0*s);',
      '  float a=s*pow(1.0-vUv.y,1.6)*smoothstep(0.0,0.03,vUv.y);',
      '  gl_FragColor=vec4(vCol*a*vI,1.0);',
      GLSL_OUT, '}'
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  var shaftMesh = new THREE.Mesh(shaftGeo, shaftMat); shaftMesh.frustumCulled = false; shaftMesh.renderOrder = -9; shaftMesh.matrixAutoUpdate = false;
  scene.add(shaftMesh);

  // ------------------------------------------------------------------ holographic signage (1 draw call)
  var signGeo = new THREE.InstancedBufferGeometry();
  (function () {
    var pg = new THREE.PlaneGeometry(1, 1, 1, 1);
    signGeo.index = pg.index; signGeo.setAttribute('position', pg.attributes.position); signGeo.setAttribute('uv', pg.attributes.uv);
    var n = signs.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 4);
    signs.forEach(function (s, i) { a.set([s.x, s.y, s.z, s.seed], i * 4); b.set([s.w, s.h, s.pal, 0], i * 4); c.set(s.rect, i * 4); });
    signGeo.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); signGeo.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); signGeo.setAttribute('aR', new THREE.InstancedBufferAttribute(c, 4));
    signGeo.instanceCount = n;
  })();
  var signMat = new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: glyphTex }, uTime: uTime, uScroll: uScroll, uPal0: uPal0, uPal1: uPal1, uPal2: uPal2, uPal3: uPal3 },
    vertexShader: [
      'attribute vec4 aA; attribute vec4 aB; attribute vec4 aR; uniform vec2 uScroll;',
      'varying vec2 vUv; varying vec4 vR; varying vec3 vS; varying float vFade;',
      'void main(){',
      '  vec3 c=aA.xyz; c.z=mod(c.z+uScroll.x+340.0,380.0)-340.0;',
      '  vec3 p=c+vec3(position.x*aB.x,position.y*aB.y,0.0);',
      '  float d=length(p-cameraPosition);',
      '  vFade=exp(-pow(d/205.0,2.0))*smoothstep(336.0,290.0,length(c-cameraPosition))*smoothstep(14.0,46.0,d);',
      '  vUv=uv; vR=aR; vS=vec3(aB.y,aB.z,aA.w);',
      '  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      GLSL_PAL,
      'uniform sampler2D uAtlas; uniform float uTime; varying vec2 vUv; varying vec4 vR; varying vec3 vS; varying float vFade;',
      'void main(){',
      '  vec2 uv=vR.xy+vec2(vUv.x,vUv.y)*vR.zw; uv.y=1.0-uv.y;',
      '  float g=texture2D(uAtlas,vec2(uv.x,1.0-uv.y)).r;',
      '  float scan=0.72+0.28*sin(vUv.y*vS.x*5.0-uTime*2.5+vS.z*20.0);',
      '  float fl=0.82+0.18*step(0.10,fract(sin(floor(uTime*9.0)+vS.z*57.0)*43758.5));',
      '  float sweep=smoothstep(0.92,1.0,sin(vUv.y*3.0-uTime*0.8+vS.z*9.0));',
      '  vec2 e=abs(vUv-0.5)*2.0; float panel=(1.0-smoothstep(0.86,1.0,max(e.x,e.y)));',
      '  vec3 c=pal(vS.y);',
      '  vec3 col=(c*(g*1.0+sweep*g*0.8)+c*0.05*panel)*scan*fl*vFade;',
      '  gl_FragColor=vec4(col,1.0);',
      GLSL_OUT, '}'
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  var signMesh = new THREE.Mesh(signGeo, signMat); signMesh.frustumCulled = false; signMesh.renderOrder = -8; signMesh.matrixAutoUpdate = false;
  scene.add(signMesh);

  // ------------------------------------------------------------------ traffic, guide rails, speed motes (1 draw call)
  var streaks = [];
  function streak(x, y, z, len, speed, width, mode, c, prio) { streaks.push({ x: x, y: y, z: z, len: len, speed: Math.round(speed * 2) / 2, width: width, mode: mode, c: c, prio: prio }); }
  (function genStreaks() {
    var i, k, s;
    var RAIL = [0.22, 0.78, 2.1], RAIL2 = [0.75, 0.35, 2.0];
    // guide rails framing the skyway
    for (s = -1; s <= 1; s += 2) for (k = 0; k < 2; k++) {
      var ry = k ? 9.7 : -0.3;
      for (i = 0; i < 40; i++) streak(s * 6.5, ry, NEAR_ZMIN + i * 9.5, 2.2, 0, 0.07, 2, (i % 4 === 0) ? RAIL2 : RAIL, 0);
    }
    // ordered lanes to the sides
    var HEAD = [0.75, 1.25, 1.45], TAIL = [1.45, 0.30, 1.05], BLUE = [0.3, 0.6, 1.6];
    var lanes = [[30, -22], [31, 34], [60, -44], [62, 8], [64, 58], [116, -30], [118, 40], [120, 100], [58, 130]];
    for (s = -1; s <= 1; s += 2) for (k = 0; k < lanes.length; k++) {
      for (var sub = 0; sub < 2; sub++) {
        var dirn = sub ? 1 : -1, sp = dirn > 0 ? rr(18, 40) : -rr(50, 90), n = 16 + Math.floor(rnd() * 10);
        for (i = 0; i < n; i++) streak(s * (lanes[k][0] + sub * 2.4), lanes[k][1] + sub * 1.2 + (rnd() - 0.5) * 0.5, NEAR_ZMIN + (i + rnd() * 0.7) * NEAR_LEN / n, 2.5 + Math.abs(sp) * 0.07, sp, 0.34, 0, dirn > 0 ? HEAD : (rnd() < 0.8 ? TAIL : BLUE), 1 + (i % 2));
      }
    }
    // deep lanes beneath the skyway
    var under = [[-3.2, -34], [3.2, -36], [-2.4, -74], [2.4, -76], [-8.6, -52], [8.6, -54], [-6, -96], [6, -98]];
    for (k = 0; k < under.length; k++) {
      var spu = k % 2 ? rr(14, 30) : -rr(50, 80), nu = 18;
      for (i = 0; i < nu; i++) streak(under[k][0], under[k][1], NEAR_ZMIN + (i + rnd() * 0.6) * NEAR_LEN / nu, 4, spu, 0.4, 0, k % 2 ? HEAD : TAIL, 1 + (i % 2));
    }
    // cross traffic
    var cross = [[-36, -46], [-110, -28], [-190, -60], [-270, -40], [-80, 44], [-230, 62], [-150, 120], [-300, 96]];
    for (k = 0; k < cross.length; k++) for (var d2 = 0; d2 < 2; d2++) {
      var spc = (d2 ? 1 : -1) * rr(30, 60), nc = 22;
      for (i = 0; i < nc; i++) streak(-190 + (i + rnd() * 0.6) * 380 / nc, cross[k][1] + d2 * 1.4, cross[k][0] + d2 * 2.6, 4.5, spc, 0.36, 1, d2 ? HEAD : TAIL, 1 + (i % 2));
    }
    // speed motes rushing past, kept outside the play corridor
    for (i = 0; i < 70; i++) {
      var mx = (rnd() < 0.5 ? -1 : 1) * rr(8.3, 34), my = rr(-14, 28);
      streak(mx, my, NEAR_ZMIN + rnd() * NEAR_LEN, 1.4, 0, 0.04, 2, [0.3, 0.5, 0.7], 2);
    }
  })();
  var streakGeo = new THREE.InstancedBufferGeometry(), streakCounts;
  (function () {
    streaks.sort(function (a, b) { return a.prio - b.prio; });
    var pg = new THREE.PlaneGeometry(1, 1, 1, 1);
    streakGeo.index = pg.index; streakGeo.setAttribute('position', pg.attributes.position); streakGeo.setAttribute('uv', pg.attributes.uv);
    var n = streaks.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3), cnt = [0, 0, 0];
    streaks.forEach(function (s, i) { a.set([s.x, s.y, s.z, s.len], i * 4); b.set([s.speed, s.width, s.mode, rnd()], i * 4); c.set(s.c, i * 3); cnt[s.prio]++; });
    streakGeo.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); streakGeo.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); streakGeo.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3));
    streakGeo.instanceCount = n;
    streakCounts = [n, n, cnt[0] + cnt[1], cnt[0]];
  })();
  var uSpeed = { value: 40 }, uTT = { value: 0 };
  var streakMat = new THREE.ShaderMaterial({
    uniforms: { uScroll: uScroll, uTT: uTT, uSpeed: uSpeed },
    vertexShader: [
      'attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; uniform vec2 uScroll; uniform float uTT; uniform float uSpeed;',
      'varying vec2 vUv; varying vec3 vCol; varying float vFade; varying float vCar;',
      'void main(){',
      '  vec3 c=aA.xyz; vec3 ax=vec3(0.0,0.0,1.0); float len=aA.w; float zz=c.z+uScroll.x; float car=1.0;',
      '  if(aB.z<0.5){ zz+=aB.x*uTT; }',
      '  else if(aB.z<1.5){ c.x=mod(c.x+aB.x*uTT+190.0,380.0)-190.0; ax=vec3(1.0,0.0,0.0); }',
      '  else { len*=1.0+uSpeed*0.02; car=0.0; }',
      '  c.z=mod(zz+340.0,380.0)-340.0;',
      '  vec3 cv=(viewMatrix*vec4(c,1.0)).xyz; vec3 av=mat3(viewMatrix)*ax;',
      '  vec3 pv=cv+av*(position.x*len);',
      '  vec3 sd=normalize(cross(av,pv));',
      '  float d=length(pv); float w=max(aB.y,0.0017*d);',
      '  pv+=sd*(position.y*w);',
      '  vFade=(aB.y/w)*exp(-pow(d/215.0,2.0))*smoothstep(338.0,296.0,length(cv));',
      '  vUv=vec2(aB.x<0.0?1.0-uv.x:uv.x,uv.y); vCol=aC; vCar=car;',
      '  gl_Position=projectionMatrix*vec4(pv,1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec2 vUv; varying vec3 vCol; varying float vFade; varying float vCar;',
      'void main(){',
      '  float a=1.0-abs(vUv.y*2.0-1.0); a*=a;',
      '  float along=mix(smoothstep(0.0,0.12,vUv.x)*smoothstep(1.0,0.88,vUv.x),pow(vUv.x,1.6),vCar);',
      '  gl_FragColor=vec4(vCol*(a*along*vFade*2.2),1.0);',
      GLSL_OUT, '}'
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  var streakMesh = new THREE.Mesh(streakGeo, streakMat); streakMesh.frustumCulled = false; streakMesh.renderOrder = -7; streakMesh.matrixAutoUpdate = false;
  scene.add(streakMesh);

  // ------------------------------------------------------------------ glow sprites: beacons, rail posts, sun veil (1 draw call)
  (function genSprites() {
    for (var s = -1; s <= 1; s += 2) for (var i = 0; i < 10; i++) {
      sprite(s * 6.5, -0.3, NEAR_ZMIN + i * 38, 1.1, [0.9, 0.45, 2.4], 0, 0, 0, 0);
      sprite(s * 6.5, 9.7, NEAR_ZMIN + i * 38, 1.1, [0.9, 0.45, 2.4], 0, 0, 0, 0);
    }
    // soft sun veil hanging in the haze beyond the first towers (static)
    var sb = sunDir.clone().multiplyScalar(170); sb.y += 5.6; sb.z += 10;
    sprite(sb.x, sb.y, sb.z, 200, [0.20, 0.085, 0.04], 0, 0, 2, 0);
  })();
  var spriteGeo = new THREE.InstancedBufferGeometry(), spriteCounts;
  (function () {
    sprites.sort(function (a, b) { return a.prio - b.prio; });
    var pg = new THREE.PlaneGeometry(1, 1, 1, 1);
    spriteGeo.index = pg.index; spriteGeo.setAttribute('position', pg.attributes.position); spriteGeo.setAttribute('uv', pg.attributes.uv);
    var n = sprites.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3), cnt = [0, 0, 0];
    sprites.forEach(function (s, i) { a.set([s.x, s.y, s.z, s.size], i * 4); b.set([s.rate, s.phase, s.layer, 0], i * 4); c.set(s.c, i * 3); cnt[s.prio]++; });
    spriteGeo.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); spriteGeo.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); spriteGeo.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3));
    spriteGeo.instanceCount = n;
    spriteCounts = [n, n, cnt[0] + cnt[1], cnt[0]];
  })();
  var spriteMat = new THREE.ShaderMaterial({
    uniforms: { uScroll: uScroll, uTime: uTime },
    vertexShader: [
      'attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; uniform vec2 uScroll; uniform float uTime;',
      'varying vec2 vUv; varying vec3 vCol; varying float vSoft;',
      'void main(){',
      '  vec3 c=aA.xyz; float lay=aB.z; float fade=1.0;',
      '  if(lay<0.5){ c.z=mod(c.z+uScroll.x+340.0,380.0)-340.0; float d=length(c-cameraPosition); fade=exp(-pow(d/230.0,2.0))*smoothstep(338.0,296.0,d); }',
      '  else if(lay<1.5){ c.z=mod(c.z+uScroll.y+1150.0,1250.0)-1150.0; float d2=length(c-cameraPosition); fade=0.5*smoothstep(1180.0,950.0,d2); }',
      '  float blink=aB.x>0.0?0.12+0.88*smoothstep(0.55,0.95,sin(uTime*aB.x*2.0+aB.y)):1.0;',
      '  vec4 cv=viewMatrix*vec4(c,1.0);',
      '  float sz=max(aA.w,lay<1.5?0.006*length(cv.xyz):0.0);',
      '  cv.xy+=position.xy*sz;',
      '  vUv=uv; vCol=aC*fade*blink*min(1.0,(aA.w/sz)*1.6); vSoft=lay>1.5?1.0:0.0;',
      '  gl_Position=projectionMatrix*cv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec2 vUv; varying vec3 vCol; varying float vSoft;',
      'void main(){',
      '  float r=length(vUv-0.5)*2.0; float r2=r*r;',
      '  float a=mix(exp(-r2*26.0)+exp(-r2*5.0)*0.22,exp(-r2*3.2),vSoft)*(1.0-smoothstep(0.8,1.0,r));',
      '  gl_FragColor=vec4(vCol*a,1.0);',
      GLSL_OUT, '}'
    ].join('\n'),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  });
  var spriteMesh = new THREE.Mesh(spriteGeo, spriteMat); spriteMesh.frustumCulled = false; spriteMesh.renderOrder = -6; spriteMesh.matrixAutoUpdate = false;
  scene.add(spriteMesh);

  // ------------------------------------------------------------------ runtime
  var sNear = 0, sFar = 0, sFloor = 0, sHaze = 0;
  function update(dt, speed, time) {
    var d = speed * dt;
    sNear = (sNear + d) % NEAR_LEN;
    sFar = (sFar + d * FAR_PARALLAX) % FAR_LEN;
    sFloor = (sFloor + d) % FLOOR_PERIOD;
    sHaze = (sHaze + d) % HAZE_PERIOD;
    uScroll.value.set(sNear, sFar);
    floorMat.uniforms.uScrollF.value = sFloor;
    hazeMat.uniforms.uScrollH.value = sHaze;
    uTime.value = time;
    uTT.value = time % TRAFFIC_PERIOD;
    uSpeed.value = speed;
  }

  function setQuality(q) {
    q = Math.max(0, Math.min(3, q | 0));
    uLod.value = q;
    for (var i = 0; i < towerMeshes.length; i++) towerMeshes[i].count = towerMeshes[i].userData.counts[q];
    streakGeo.instanceCount = streakCounts[q];
    spriteGeo.instanceCount = spriteCounts[q];
    hazeGeo.instanceCount = q === 0 ? hazeDefs.length : (q === 1 ? 3 : 0);
    haze.visible = q < 2;
    shaftMesh.visible = q < 2;
    signMesh.visible = q < 3;
    floor.visible = q < 3;
  }

  update(0, 0, 0);
  return { update: update, setQuality: setQuality, sunDir: sunDir, lights: { sun: sunLight, sky: skyFill, bounce: bounce }, fogColor: fogColor };
}
