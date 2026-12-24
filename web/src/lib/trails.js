/* The hall: a metro station at night. Fourteen enamel lines are set into a polished stone floor, one per lab;
   ceiling tubes light them and mirror in the stone. Everything is solved analytically in one fragment shader, no dependencies.
   The app's opening uses it through this module; src/build.py also ships it (in /site.js) for the static pages. */

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uR; uniform float uT, uS, uF, uFlat; uniform vec4 uCam; uniform vec2 uLook; uniform vec3 uC[14];
out vec4 o;
const float N = 14.0, SP = 3.3, L = 230.0, H = 15.0, BAY = 26.0, COL = 28.5, ROW = 11.5;
const vec3 TUBE = vec3(1.0, 0.965, 0.90);
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
/* straight, a 45 degree shift, straight again: how a line bends on a metro map. The whole hall follows it. */
float bend(float z){ float t = abs(fract(z / L) * 2.0 - 1.0); float k = clamp((t - 0.40) / 0.20, 0.0, 1.0); return mix(k, k*k*(3.0-2.0*k), 0.4) * 0.10 * L * (1.0 - uFlat); }
/* two rows of fluorescent tubes on the ceiling; soft is the blur of the surface that mirrors them */
float tubes(vec2 q, float soft){
  float x = abs(abs(q.x) - ROW), z = abs(fract(q.y / BAY) - 0.5) * BAY;
  return (1.0 - smoothstep(0.34, 0.34 + soft, x)) * (1.0 - smoothstep(8.6, 8.6 + soft * 2.5, z)) / (1.0 + soft * 0.9);
}
/* light arriving at a floor point from both rows, tubes near and gaps between */
float light(vec2 q){
  float z = 0.72 + 0.28 * cos((q.y / BAY - 0.5) * 6.2832);
  float a = q.x - ROW, b = q.x + ROW;
  return z * (90.0 / (a*a + 120.0) + 90.0 / (b*b + 120.0));
}
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uR) / uR.y;
  vec3 rd = normalize(vec3(p, uCam.w));
  float c = cos(uCam.y), s = sin(uCam.y);
  rd = vec3(rd.x, rd.y*c - rd.z*s, rd.y*s + rd.z*c);
  c = cos(uCam.z); s = sin(uCam.z);
  rd = vec3(rd.x*c + rd.z*s, rd.y, rd.z*c - rd.x*s);
  float wx = uLook.x + bend(uS + 14.0 * (1.0 - uFlat));
  vec3 ro = vec3(wx, uCam.x, uS);
  float up = 1.0 - uFlat;
  vec3 haze = vec3(0.030, 0.034, 0.038) * up + vec3(0.003);
  bool down = rd.y < 0.0;
  float t = down ? -ro.y / min(rd.y, -1e-4) : (H - ro.y) / max(rd.y, 1e-4);
  vec3 P = ro + rd * t;
  float x = P.x - bend(P.z);
  float px = fwidth(x) + 1e-4, pz = fwidth(P.z) + 1e-4;
  vec3 col;
  if (down) {
    float lum = mix(light(vec2(x, P.z)), 0.72, uFlat);
    /* dark terrazzo: chips, a slow cloud, and joints between the slabs */
    float near = clamp(1.0 - pz * 0.9, 0.0, 1.0);
    float chips = noise(P.xz * 5.0) * 0.6 + noise(P.xz * 13.0) * 0.4;
    vec3 alb = vec3(0.034, 0.036, 0.040) * (0.75 + 0.5 * noise(P.xz * 0.11));
    alb += (smoothstep(0.62, 0.9, chips) * 0.05 - 0.008) * near;
    float jz = abs(fract(P.z / 6.6) - 0.5) * 6.6, jm = abs(fract(P.z / (BAY * 2.0)) - 0.5) * BAY * 2.0;
    alb *= 1.0 - 0.6 * (1.0 - smoothstep(0.02, 0.05 + pz, 3.3 - jz)) * near;
    alb = mix(alb, vec3(0.30, 0.29, 0.26), (1.0 - smoothstep(0.05, 0.08 + pz, jm)) * min(1.0, 0.4 / pz)); /* a brass strip for each month */
    float gloss = 0.0, slope = bend(P.z + 0.5) - bend(P.z - 0.5);
    float i = floor(x / SP + N * 0.5);
    for (float k = -1.0; k <= 1.0; k++) {
      float j = i + k;
      if (j < 0.0 || j >= N) continue;
      float on = uF < 0.0 || abs(j - uF) < 0.5 ? 1.0 : 0.0, h = hash(vec2(j, 7.0)), lx = (j + 0.5 - N * 0.5) * SP;
      vec3 q = mix(vec3(0.085, 0.09, 0.098), uC[int(j)] * 0.92 + 0.012, on);
      float d = abs(x - lx) / sqrt(1.0 + slope * slope);
      float body = (1.0 - smoothstep(0.46 - px * 0.4, 0.46 + px, d)) * min(1.0, 1.0 / px);
      alb *= 1.0 - 0.7 * (1.0 - smoothstep(0.50, 0.53 + px, d)) * (1.0 - body); /* the seam */
      alb = mix(alb, q, body);
      gloss = max(gloss, body);
      float cell = 23.0 + 9.0 * h, ci = floor(P.z / cell + h * 5.0), r3 = hash(vec2(ci, j + 1.0));
      if (r3 > 0.42) {
        float cz = (ci - h * 5.0 + 0.3 + 0.4 * hash(vec2(j, ci))) * cell, big = r3 > 0.84 ? 1.42 : 0.92;
        vec2 e2 = vec2(P.x - lx - bend(cz), P.z - cz);
        float e = length(e2), w = max(px, pz * 0.55), vis = min(1.0, 2.2 / w);
        float disc = (1.0 - smoothstep(big, big + w, e)) * vis;
        alb = mix(alb, vec3(0.008), (1.0 - smoothstep(big + 0.30, big + 0.30 + w, e)) * vis);
        alb = mix(alb, mix(vec3(0.20), vec3(0.86, 0.85, 0.82), 0.12 + 0.88 * on), disc);
        gloss = max(gloss, disc);
      }
    }
    col = alb * lum;
    /* polish: the ceiling mirrored in the stone, sharper on enamel, ruffled by wear */
    vec2 wear = vec2(noise(P.xz * 0.9) - 0.5, noise(P.xz * 0.9 + 37.0) - 0.5) * 0.012 + vec2(noise(P.xz * 6.0) - 0.5, noise(P.zx * 6.0 + 9.0) - 0.5) * 0.010 * near;
    vec3 r = normalize(vec3(rd.x + wear.x, -rd.y, rd.z + wear.y));
    float tr = H / max(r.y, 0.004);
    vec3 Q = P + r * tr;
    float fres = 0.045 + 0.75 * pow(1.0 - max(-rd.y, 0.0), 5.0);
    float soft = mix(2.6, 0.9, gloss) + 0.02 * tr;
    float hit = tubes(vec2(Q.x - bend(Q.z), Q.z), soft);
    col += TUBE * hit * fres * (2.6 + 1.4 * gloss) * exp(-tr * 0.006) * up;
    col += haze * fres * 0.9;
  } else {
    /* ceiling: ribbed concrete, the tubes and the light they throw on it */
    float q = tubes(vec2(x, P.z), 0.05 + pz * 0.25);
    float spill = exp(-abs(abs(x) - ROW) * 0.42) * (0.65 + 0.35 * cos((P.z / BAY - 0.5) * 6.2832));
    float rib = 0.75 + 0.25 * smoothstep(0.08, 0.16, abs(fract(P.z / 13.0) - 0.5) + pz * 0.01);
    col = vec3(0.030, 0.032, 0.034) * rib * (0.35 + 2.4 * spill) + TUBE * q * 3.2;
    col *= 1.0 - smoothstep(24.0, 40.0, abs(x)) * 0.85;
  }
  float fog = exp(-t * mix(0.0085, 0.0, uFlat));
  col = mix(haze, col, fog);
  /* two rows of round columns, following the hall */
  if (up > 0.02) {
    float best = t; vec3 cc = vec3(-1.0);
    for (float side = -1.0; side <= 1.0; side += 2.0) {
      float dx = rd.x - 0.0;
      float tx = abs(dx) > 1e-3 ? (side * COL + bend(ro.z + 30.0) - ro.x) / dx : 1e4;
      if (tx < 0.0) continue;
      float zc = floor((ro.z + rd.z * min(tx, 500.0)) / BAY);
      for (float k = -2.0; k <= 2.0; k++) {
        float cz = (zc + k + 0.5) * BAY;
        vec2 ce = vec2(side * COL + bend(cz), cz), oc = ro.xz - ce, d2 = rd.xz;
        float A = dot(d2, d2), B = dot(oc, d2), C = dot(oc, oc) - 1.7 * 1.7, D = B*B - A*C;
        if (D <= 0.0) continue;
        float th = (-B - sqrt(D)) / A;
        float y = ro.y + rd.y * th;
        if (th > 0.0 && th < best && y > 0.0 && y < H) {
          best = th;
          vec2 n = (oc + d2 * th) / 1.7;
          float lit = max(0.0, -n.x * side) * (0.35 + 0.65 * y / H) * 0.75 + 0.10;
          float grain = 0.88 + 0.24 * noise(vec2(atan(n.y, n.x) * 9.0, y * 2.4) + cz);
          vec3 k3 = vec3(0.15, 0.148, 0.142) * lit * grain;
          k3 = mix(k3, vec3(0.62, 0.42, 0.02) * lit * 1.5, smoothstep(0.0, 0.05, 0.4 - abs(y - 6.2))); /* the painted band at eye height */
          k3 *= 0.45 + 0.55 * smoothstep(0.0, 1.2, y);
          cc = mix(haze, k3, exp(-th * 0.0085));
        }
      }
    }
    if (cc.x >= 0.0) col = mix(col, cc, up);
  }
  /* bloom off the tubes, by hand */
  col += TUBE * 0.05 * exp(-abs(rd.y - 0.02) * 9.0) * exp(-abs(atan(rd.x, rd.z)) * 2.0) * up;
  col *= 1.0 - 0.42 * dot(p, p);
  col *= 1.5;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uT) * 61.0) - 0.5) * 0.035 * (1.0 - 0.6 * uFlat);
  o = vec4(col, 1.0);
}`;

const linear = (hex) => [1, 3, 5].map((k) => {
  const v = parseInt(hex.slice(k, k + 2), 16) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const mix = (a, b, t) => a + (b - a) * t;
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Runs the hall on a canvas. Returns null when WebGL 2 is missing, so the caller's CSS background stays.
 * opts: colors (14 hex), focus (index of the one line to light, -1 for all), horizon (0 top to 1 bottom), yaw.
 */
export function trails(canvas, opts) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, make(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('trails:', gl.getProgramInfoLog(pr)); return null; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ['uR', 'uT', 'uS', 'uF', 'uFlat', 'uCam', 'uLook']) U[n] = gl.getUniformLocation(pr, n);
  gl.uniform3fv(gl.getUniformLocation(pr, 'uC'), new Float32Array(opts.colors.flatMap(linear)));
  gl.uniform1f(U.uF, opts.focus ?? -1);

  const LANE = 3.3, lens = 0.9, at = opts.focus >= 0 ? (opts.focus + 0.5 - 7) * LANE : 0;
  let quality = 1, raf = 0, last = 0, clock = opts.start ?? 40, dist = opts.start ? opts.start * 5.5 : 0;
  let slow = 0, seen = true, dead = false, leave = null, mx = 0, my = 0, tx = 0, ty = 0;

  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5) * quality;
    const w = Math.max(2, Math.round(canvas.clientWidth * d)), h = Math.max(2, Math.round(canvas.clientHeight * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  function draw(now) {
    raf = 0;
    if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    // Too heavy for this device: render fewer pixels rather than fewer frames.
    if (last && now - last > 30) { if (++slow > 10 && quality > 0.45) { quality *= 0.75; slow = 0; } } else slow = Math.max(0, slow - 0.2);
    last = now;
    size();
    let go = 0;
    if (leave) {
      if (leave.t0 < 0) leave.t0 = now;
      const k = Math.min(1, (now - leave.t0) / leave.ms);
      go = inOut(k);
      if (k > 0.55 && leave.near) { leave.near(); leave.near = null; }
      if (k >= 1) { const f = leave.done; dead = true; f && f(); }
    }
    mx += (tx - mx) * Math.min(1, dt * 3); my += (ty - my) * Math.min(1, dt * 3);
    clock += dt; dist += dt * mix(5.5, 30, Math.sin(go * Math.PI));
    const horizon = 0.5 - (opts.horizon ?? 0.6), tall = canvas.width < canvas.height;
    const pitch = Math.atan(horizon / lens) + my * 0.012, yaw = (opts.yaw ?? 0) * (tall ? 0.4 : 1) + mx * 0.05;
    gl.uniform2f(U.uR, canvas.width, canvas.height);
    gl.uniform1f(U.uT, clock); gl.uniform1f(U.uS, dist);
    // Leaving: climb, look straight down and turn a quarter, so the lines lie level like the map that follows.
    gl.uniform4f(U.uCam, mix(6.4 + my * 0.25, 52, go * go), mix(pitch, Math.PI / 2 - 0.001, go), mix(yaw, -Math.PI / 2, go), lens);
    gl.uniform1f(U.uFlat, go);
    gl.uniform2f(U.uLook, mix(at + mx * 1.2, 0, go), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still && seen && !dead) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf && !dead) { last = 0; raf = requestAnimationFrame(draw); } };
  const onMove = (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); });
  io.observe(canvas);
  const ro = new ResizeObserver(kick);
  ro.observe(canvas);
  if (!still) addEventListener('pointermove', onMove, { passive: true });
  kick();
  return {
    /** Swing up into a top-down map view: near() fires as the lines level out, done() at the end. */
    leave(near, done) { if (still) { near(); done(); dead = true; return; } leave = { t0: -1, ms: 1500, near, done }; kick(); },
    dispose() { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); removeEventListener('pointermove', onMove); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
