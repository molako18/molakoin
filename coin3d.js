/* molakoin — tiny WebGL renderer for 3D brand coins (no libraries): the yellow coin with the dark "m" from molakoin-logo/ */
(function () {
  "use strict";

  var VS = [
    "attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv; attribute float aPart;",
    "uniform mat4 uProj, uView, uModel;",
    "varying vec3 vWPos; varying vec3 vONor; varying vec2 vUv; varying float vPart;",
    "void main(){",
    "  vec4 w = uModel * vec4(aPos,1.0);",
    "  vWPos = w.xyz; vONor = aNor; vUv = aUv; vPart = aPart;",
    "  gl_Position = uProj * uView * w;",
    "}"
  ].join("\n");

  var FS = [
    "precision highp float;",
    "uniform sampler2D uHeight; uniform mat4 uModel; uniform vec3 uCam; uniform float uTex;",
    "varying vec3 vWPos; varying vec3 vONor; varying vec2 vUv; varying float vPart;",
    "float H(vec2 p){ return texture2D(uHeight,p).r; }",
    "float box(vec3 r, vec3 d, float a, float b){ return smoothstep(a,b,dot(r,normalize(d))); }",
    "vec3 env(vec3 r, float w){",
    "  float sky = smoothstep(-0.4, 0.9, r.y);",
    "  vec3 c = mix(vec3(0.03,0.025,0.02), vec3(0.32,0.30,0.27), sky);",
    "  c += vec3(2.6) * box(r, vec3(-0.55,0.6,0.6), 0.86-w, 0.97);",
    "  c += vec3(1.8,1.7,1.6) * box(r, vec3(0.75,0.15,0.65), 0.9-w, 0.985);",
    "  c += vec3(0.9) * box(r, vec3(0.1,-0.7,0.7), 0.8-w, 0.95);",
    "  c += vec3(1.2) * box(r, vec3(0.0,0.2,-1.0), 0.85-w, 0.97);",
    "  return c;",
    "}",
    "void main(){",
    "  vec3 n = vONor; float h = 0.0;",
    "  if (vPart < 1.5) {",
    "    float e = uTex;",
    "    h = H(vUv);",
    "    float hu = (H(vUv+vec2(e,0.0)) - H(vUv-vec2(e,0.0))) / (2.0*e);",
    "    float hv = (H(vUv+vec2(0.0,e)) - H(vUv-vec2(0.0,e))) / (2.0*e);",
    "    float s = 0.06;",
    "    if (vPart < 0.5) { n = normalize(vec3(-hu*0.5*s, hv*0.5*s, 1.0)); }",
    "    else { n = normalize(vec3(hu*0.5*s, hv*0.5*s, -1.0)); }",
    "  } else {",
    "    float a = vUv.x;",
    "    vec3 t = vec3(-sin(a), cos(a), 0.0);",
    "    n = normalize(vec3(cos(a), sin(a), 0.0) + t * 0.35 * sin(a * 160.0));",
    "    h = 0.55;",
    "  }",
    "  vec3 N = normalize(mat3(uModel) * n);",
    "  vec3 V = normalize(uCam - vWPos);",
    "  vec3 R = reflect(-V, N);",
    "  float rough = mix(0.22, 0.04, smoothstep(0.35, 0.8, h));",
    "  vec3 gold = vec3(1.0, 0.80, 0.18);",
    "  float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);",
    "  vec3 F = mix(gold, vec3(1.0, 0.86, 0.58), fres);",
    "  vec3 col = F * env(R, rough) + gold * 0.06;",
    "  if (vPart > 1.5) col *= 0.82;",
    "  if (vPart < 1.5) { float ink = smoothstep(0.875, 0.905, h); col = mix(col, col * 0.07 + vec3(0.012), ink); }",
    "  col = col * 0.62;",
    "  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);",
    "  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  /* ---------- tiny mat4 ---------- */
  function persp(fov, asp, n, f) {
    var t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
    return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
  }
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      var s = 0;
      for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
  function rz(a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function tr(x, y, z, sc) { return [sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, x, y, z, 1]; }

  /* ---------- coin geometry ---------- */
  function coinGeometry() {
    var SEG = 160, HT = 0.075, v = [];
    function push(x, y, z, nx, ny, nz, u, w, p) { v.push(x, y, z, nx, ny, nz, u, w, p); }
    for (var i = 0; i < SEG; i++) {
      var a0 = i / SEG * Math.PI * 2, a1 = (i + 1) / SEG * Math.PI * 2;
      var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      // front (+z)
      push(0, 0, HT, 0, 0, 1, 0.5, 0.5, 0);
      push(c0, s0, HT, 0, 0, 1, 0.5 + c0 * 0.5, 0.5 - s0 * 0.5, 0);
      push(c1, s1, HT, 0, 0, 1, 0.5 + c1 * 0.5, 0.5 - s1 * 0.5, 0);
      // back (-z), mirrored so the "m" reads correctly
      push(0, 0, -HT, 0, 0, -1, 0.5, 0.5, 1);
      push(c1, s1, -HT, 0, 0, -1, 0.5 - c1 * 0.5, 0.5 - s1 * 0.5, 1);
      push(c0, s0, -HT, 0, 0, -1, 0.5 - c0 * 0.5, 0.5 - s0 * 0.5, 1);
      // edge
      push(c0, s0, HT, c0, s0, 0, a0, 0, 2);
      push(c0, s0, -HT, c0, s0, 0, a0, 1, 2);
      push(c1, s1, HT, c1, s1, 0, a1, 0, 2);
      push(c1, s1, HT, c1, s1, 0, a1, 0, 2);
      push(c0, s0, -HT, c0, s0, 0, a0, 1, 2);
      push(c1, s1, -HT, c1, s1, 0, a1, 1, 2);
    }
    return new Float32Array(v);
  }

  /* ---------- relief (height map) ---------- */
  function heightCanvas() {
    var S = 512, c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, S, S);
    g.filter = "blur(3px)";
    // field
    g.fillStyle = "rgb(70,70,70)";
    g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill();
    // raised rim
    g.strokeStyle = "rgb(215,215,215)";
    g.lineWidth = S * 0.075;
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - S * 0.04, 0, Math.PI * 2); g.stroke();
    // inner ring and the "m" monogram, in the logo's own coordinates (coin radius 46 in a 100 box)
    g.save();
    g.translate(S / 2, S / 2); g.scale(S / 92, S / 92); g.translate(-50, -50);
    g.strokeStyle = "rgb(165,165,165)"; g.lineWidth = 3.5;
    g.beginPath(); g.arc(50, 50, 36, 0, Math.PI * 2); g.stroke();
    // the letter sits highest (235): the shader reads that level as the dark monogram
    g.strokeStyle = "rgb(235,235,235)"; g.lineWidth = 8.5; g.lineCap = "round"; g.lineJoin = "round";
    g.stroke(new Path2D("M30 66 V45 Q30 35 40 35 Q50 35 50 45 V62 M50 45 Q50 35 60 35 Q70 35 70 45 V66"));
    g.restore();
    return c;
  }

  function Scene(canvas, mode) {
    var gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) { canvas.style.display = "none"; this.ok = false; return; }
    this.ok = true;
    this.gl = gl;
    this.canvas = canvas;
    this.mode = mode;

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    gl.useProgram(p);
    this.p = p;

    var data = coinGeometry();
    this.count = data.length / 9;
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    var st = 36;
    [["aPos", 3, 0], ["aNor", 3, 12], ["aUv", 2, 24], ["aPart", 1, 32]].forEach(function (a) {
      var l = gl.getAttribLocation(p, a[0]);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, st, a[2]);
    });

    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, heightCanvas());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.u = {};
    var self = this;
    ["uProj", "uView", "uModel", "uCam", "uHeight", "uTex"].forEach(function (n) { self.u[n] = gl.getUniformLocation(p, n); });
    gl.uniform1i(this.u.uHeight, 0);
    gl.uniform1f(this.u.uTex, 1.5 / 512);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    this.resize();
  }

  Scene.prototype.resize = function () {
    // phones: 1.5x is indistinguishable at this size and draws ~44% fewer pixels than 2x
    var dpr = Math.min(window.devicePixelRatio || 1, window.MK_LITE ? 1 : window.innerWidth < 700 ? 1.5 : 2), r = this.canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, w, h);
    this.aspect = w / h;
  };

  Scene.prototype.draw = function (models, camZ) {
    var gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(this.u.uProj, false, persp(0.6, this.aspect, 0.1, 100));
    gl.uniformMatrix4fv(this.u.uView, false, tr(0, 0, -camZ, 1));
    gl.uniform3f(this.u.uCam, 0, 0, camZ);
    for (var i = 0; i < models.length; i++) {
      gl.uniformMatrix4fv(this.u.uModel, false, models[i]);
      gl.drawArrays(gl.TRIANGLES, 0, this.count);
    }
  };

  window.MKCOIN = { Scene: Scene, mul: mul, rx: rx, ry: ry, rz: rz, tr: tr };

  /* ---------- public helpers ---------- */
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function onVisible(el, cb) {
    var vis = false;
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis) cb(); }, { rootMargin: "100px" }).observe(el);
    return function () { return vis; };
  }

  // one big coin: spins with scroll, tilts toward the pointer
  window.mkHeroCoin = function (canvas, trackEl) {
    var sc;
    try { sc = new Scene(canvas, "hero"); } catch (e) { canvas.style.display = "none"; return; }
    if (!sc.ok) return;
    var tx = 0, ty = 0, px = 0, py = 0, running = false;
    window.addEventListener("pointermove", function (e) {
      tx = (e.clientX / window.innerWidth - 0.5) * 0.7;
      ty = (e.clientY / window.innerHeight - 0.5) * 0.5;
    }, { passive: true });
    var visible = onVisible(canvas, start);
    window.addEventListener("resize", function () { sc.resize(); frame(performance.now()); });

    // drag left/right to spin it; a flick keeps it spinning and slows down on its own
    var user = 0, vel = 0, drag = null;
    canvas.addEventListener("pointerdown", function (e) {
      drag = { x: e.clientX, t: performance.now() };
      vel = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      canvas.classList.add("is-spinning");
      if (e.pointerType !== "touch") e.preventDefault();
      start();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var now = performance.now(), dx = e.clientX - drag.x, dt = Math.max(8, now - drag.t);
      user += dx * 0.014;
      vel = dx * 0.014 * (16 / dt);
      drag.x = e.clientX; drag.t = now;
      if (REDUCED) frame(now);
    });
    function release() {
      if (!drag) return;
      drag = null;
      if (Math.abs(vel) > 0.25 && window.mkFx) window.mkFx("clink");
      if (REDUCED) vel = 0;
      start();
    }
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);

    function progress() {
      var r = (trackEl || canvas).getBoundingClientRect(), vh = window.innerHeight;
      return Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
    }
    function frame(t) {
      px += (tx - px) * 0.06; py += (ty - py) * 0.06;
      if (!drag) { user += vel; vel *= 0.955; if (Math.abs(vel) < 0.0005) vel = 0; }
      var p = progress(), idle = REDUCED ? 0 : Math.sin(t / 1600) * 0.08;
      var spin = REDUCED ? -0.35 : p * Math.PI * 2.2 - Math.PI * 0.6;
      var m = mul(tr(0, Math.sin(t / 1300) * (REDUCED ? 0 : 0.04), 0, 1), mul(rx(0.18 + py + idle), mul(ry(spin + px + user), rz(0.06))));
      sc.draw([m], 4.0);
    }
    function loop(t) {
      if (!visible()) { running = false; return; }
      frame(t);
      if (REDUCED) { running = false; return; }
      requestAnimationFrame(loop);
    }
    function start() { if (!running) { running = true; requestAnimationFrame(loop); } }
  };

  // a slow shower of small coins behind a section
  window.mkCoinRain = function (canvas, n) {
    var sc;
    try { sc = new Scene(canvas, "rain"); } catch (e) { canvas.style.display = "none"; return; }
    if (!sc.ok) return;
    n = n || 18;
    var coins = [], running = false;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    for (var i = 0; i < n; i++) {
      coins.push({
        x: rnd(-1, 1), y: rnd(-1.2, 1.2), z: rnd(-4, 0.6),
        s: rnd(0.16, 0.3), v: rnd(0.05, 0.12),
        ax: rnd(0, 6.28), ay: rnd(0, 6.28), sx: rnd(-0.6, 0.6), sy: rnd(0.4, 1.4)
      });
    }
    var visible = onVisible(canvas, start), last = 0;
    window.addEventListener("resize", function () { sc.resize(); });
    function loop(t) {
      if (!visible()) { running = false; return; }
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      sc.resize();
      var cam = 5, halfH = Math.tan(0.3) * cam, models = [];
      for (var i = 0, nC = window.MK_LITE ? Math.ceil(coins.length / 3) : coins.length; i < nC; i++) {
        var c = coins[i], d = cam - c.z, hh = Math.tan(0.3) * d, hw = hh * sc.aspect;
        var xmax = Math.max(0, 1 - (c.s * 1.25) / hw);
        if (!REDUCED) { c.y -= c.v * dt; c.ax += c.sx * dt; c.ay += c.sy * dt; }
        if (c.y < -1.25) { c.y = 1.25; c.x = rnd(-1, 1); }
        models.push(mul(tr(Math.max(-xmax, Math.min(xmax, c.x)) * hw, c.y * hh, c.z, c.s), mul(rx(c.ax), ry(c.ay))));
      }
      sc.draw(models, cam);
      if (REDUCED) { running = false; return; }
      requestAnimationFrame(loop);
    }
    function start() { if (!running) { running = true; last = 0; requestAnimationFrame(loop); } }
  };
})();
