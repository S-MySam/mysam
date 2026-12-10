/* Carte de fidélité Nails by Kelly : ticket découpé, texture verte animée (WebGL), 10 tampons, inclinaison au survol.
   Usage : CarteFidelite.monter(element, { nom, tampons, exemple, animerDernier, inclinaison }) */
(() => {
  const REF = 741, ASPECT = 741 / 425, COIN = 25 / REF, ENCOCHE = 21 / REF, PERFO = 562 / REF;
  const reduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function chemin(w, h) {
    const r = COIN * w, n = ENCOCHE * w, p = PERFO * w;
    return `M ${r} 0 L ${p - n} 0 A ${n} ${n} 0 0 0 ${p + n} 0 L ${w - r} 0 A ${r} ${r} 0 0 0 ${w} ${r} L ${w} ${h - r} A ${r} ${r} 0 0 0 ${w - r} ${h} L ${p + n} ${h} A ${n} ${n} 0 0 0 ${p - n} ${h} L ${r} ${h} A ${r} ${r} 0 0 0 0 ${h - r} L 0 ${r} A ${r} ${r} 0 0 0 ${r} 0 Z`;
  }

  /* Texture : motif « warp » tramé, adapté du module 21st (Paper Shaders) */
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform vec2 u_res; uniform float u_time; uniform float u_px; uniform vec3 u_back; uniform vec3 u_front; uniform vec3 u_hi;
out vec4 o;
float hash21(vec2 p){ p = fract(p * vec2(0.3183099, 0.3678794)) + 0.1; p += dot(p, p + 19.19); return fract(p.x * p.y); }
void main(){
  vec2 cell = floor(gl_FragCoord.xy / u_px);
  vec2 uv = (cell + .5) * u_px / u_res.y * 2.2;
  float t = .5 * u_time;
  for (float i = 1.0; i < 6.0; i++) { uv.x += 0.6 / i * cos(i * 2.5 * uv.y + t); uv.y += 0.6 / i * cos(i * 1.5 * uv.x + t); }
  float s = .15 / max(0.001, abs(sin(t - uv.y - uv.x)));
  s = smoothstep(0.02, 1., s);
  float d = step(hash21(cell), s * .55);
  float h = step(hash21(cell + 7.3), s * .12);
  vec3 c = mix(u_back, u_front, d);
  c = mix(c, u_hi, h);
  o = vec4(c, 1.);
}`;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  function texture(canvas, anime) {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: false, antialias: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
    if (!v || !f) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    gl.uniform3fv(U("u_back"), hex("#1F4A2C")); gl.uniform3fv(U("u_front"), hex("#2A6039")); gl.uniform3fv(U("u_hi"), hex("#3E7A50"));
    let raf = 0, t0 = performance.now(), visible = true;
    const dessiner = now => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U("u_res"), canvas.width, canvas.height);
      gl.uniform1f(U("u_px"), Math.max(1, Math.round(1.6 * (window.devicePixelRatio || 1))));
      gl.uniform1f(U("u_time"), anime ? (now - t0) / 1000 * 0.35 : 2.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (anime && visible && !document.hidden) raf = requestAnimationFrame(dessiner); else raf = 0;
    };
    const relancer = () => { if (!raf) raf = requestAnimationFrame(dessiner); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) relancer(); });
    io.observe(canvas);
    document.addEventListener("visibilitychange", relancer);
    return { dessiner: () => { cancelAnimationFrame(raf); raf = 0; dessiner(performance.now()); } };
  }

  const tampon = (n, rot) => `<svg viewBox="0 0 48 48" aria-hidden="true" style="transform:rotate(${rot}deg)">
    <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="3 2.4"/>
    <circle cx="24" cy="24" r="16.5" fill="none" stroke="currentColor" stroke-width="1.2"/>
    <path d="M19 33V24c0-6 2.8-10 5-11.5 2.2 1.5 5 5.5 5 11.5v9" fill="currentColor" opacity=".9"/>
    <path d="M14.5 11.5l1.8 1.2M33.5 11.5l-1.8 1.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`;

  function monter(el, o = {}) {
    const tampons = Math.max(0, Math.min(10, Number(o.tampons) || 0));
    const nom = String(o.nom || "");
    el.classList.add("cf");
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", `Carte de fidélité${nom ? " de " + nom : ""} : ${tampons} tampon${tampons > 1 ? "s" : ""} sur 10. 5 € offerts à la 5e prestation, 10e prestation offerte.`);
    const cases = Array.from({ length: 10 }, (_, i) => {
      const plein = i < tampons, rot = ((i * 47) % 30) - 15;
      const lab = i === 4 ? "5 €" : i === 9 ? "offerte" : String(i + 1);
      return `<span class="cf-case${plein ? " plein" : ""}${i === 4 || i === 9 ? " bonus" : ""}${plein && o.animerDernier && i === tampons - 1 ? " nouveau" : ""}">${plein ? tampon(i, rot) : `<em>${lab}</em>`}</span>`;
    }).join("");
    el.innerHTML = `<div class="cf-billet"><canvas class="cf-tex" aria-hidden="true"></canvas>
      <div class="cf-perfo" aria-hidden="true"></div>
      <div class="cf-gauche">
        <p class="cf-haut">Nails by Kelly<br>Carte de fidélité</p>
        <p class="cf-nom">${nom.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])) || "&nbsp;"}</p>
        <div class="cf-grille">${cases}</div>
        <p class="cf-bas">5 € offerts à la 5e · 10e prestation offerte</p>
      </div>
      <div class="cf-talon" aria-hidden="true"><span class="cf-compte">${tampons}<small>/10</small></span><span class="cf-vertical">Fidélité</span></div>
      <div class="cf-reflet" aria-hidden="true"></div>
      ${o.exemple ? `<span class="cf-exemple">Exemple</span>` : ""}</div>`;
    const billet = el.querySelector(".cf-billet"), cv = el.querySelector(".cf-tex"), reflet = el.querySelector(".cf-reflet");
    const tex = o.texture === false ? null : texture(cv, !reduit());
    if (!tex) billet.classList.add("sans-webgl");
    const taille = () => {
      const w = el.clientWidth, h = w / ASPECT;
      billet.style.width = w + "px"; billet.style.height = h + "px";
      billet.style.setProperty("--w", w + "px");
      billet.style.clipPath = `path('${chemin(w, h)}')`;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      if (tex) tex.dessiner();
    };
    new ResizeObserver(taille).observe(el);
    taille();
    if (o.inclinaison !== false && !reduit() && window.matchMedia("(pointer: fine)").matches) {
      billet.addEventListener("pointermove", e => {
        const r = billet.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
        billet.style.transition = "none";
        billet.style.transform = `perspective(1200px) rotateX(${-dy * 14}deg) rotateY(${dx * 14}deg) scale(1.02)`;
        reflet.style.background = `radial-gradient(38% 55% at ${(dx + .5) * 100}% ${(dy + .5) * 100}%, rgba(255,255,255,.14), rgba(255,255,255,0) 70%)`;
      });
      billet.addEventListener("pointerleave", () => {
        billet.style.transition = "transform .42s cubic-bezier(.22,1,.36,1)";
        billet.style.transform = "perspective(1200px) rotateX(0) rotateY(0) scale(1)";
        reflet.style.background = "transparent";
      });
    }
  }
  window.CarteFidelite = { monter };
})();
