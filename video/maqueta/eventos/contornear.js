// Evento «contornear» (ficha: contornear.json; reglas: scripts/maqueta_tipos/contornear.py): el MODO CONTORNO de un
// resalte sobre una pieza socavon. Mientras la voz nombra el hueco, pulsa SOLO la línea de su borde: el borde del cráter
// sobre la calle (la media luna, ya abierto) y el borde del hueco en la cara del corte (de la boca al fondo). El interior
// no se tiñe: queda oscuro, como lo dibuja la pieza; así el hueco no se lee como agua o algo que lo llena (el `elemento`
// hueco de resaltar sí lo tiñe).
// La forma del borde es la de la pieza en ese cuadro: su perfil (avance de `etapa` → `hasta` con socava_desde, o la fase
// «socavar» que le escriba un evento socavar), con la misma geometría que piezas/socavon.js (constantes y perfil copiados:
// MAQ.SOCAVON publica `geo` y las constantes; el perfil se repite aquí sin tocar la pieza).
// Dos cintas por borde: el trazo en el acento (≈ 6–9 px) y un halo suave más ancho que late con él; el ancho va en píxeles
// (se recalcula de la distancia de la cámara en cada cuadro). Seek puro: todo sale de t; sin colores escritos.
(function (MAQ) {
  const PI = Math.PI;
  const VC = 0, VAB = 7.5, VFA = 10, R = 6.5, RO = 1.7, LOBULO = 1.6, S0 = 0.18, SL = 0.22;
  const ETAPAS = { intacta: 0, caverna: 0.95, crater: 2 };
  const NQ = 40, NRIM = 72, NSEG = 2 * NQ + 2 + NRIM;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const geoLocal = (casas, prop) => {
    const n = Math.max(4, Math.min(14, casas | 0)), iC = Math.floor(n / 2);
    const H = Math.max(0.5, Math.min(3, prop)) * 2 * R, D = H + 5, zc = -(H - RO);
    return { n, iC, H, D, zc };
  };
  // = piezas/socavon.js: el perfil del hueco en el avance f y su radio en planta a la altura relativa s y el ángulo th
  const perfil = (f, G, caen, ph) => {
    const zb = G.zc + RO * 0.55, a = Math.min(1, Math.max(0, (f - 0.03) / 0.92));
    const Rc = 1.0 + a * (0.85 * R - 1.0), ztD = zb + 0.6 + a * (-2.2 - zb - 0.6);
    const ab = liso(1.0, 1.05, f), zt = ztD + (0 - ztD) * ab;
    return { on: f > 0.03, abierto: f >= 1.0, zb, zt, Rc, g: liso(1.0, 1.22, f), Rw: R * (0.85 + 0.15 * liso(1.2, 1.8, f)),
      kl: caen ? liso(1.5, 1.85, f) : 0, ph };
  };
  const rad = (P, s, th) => {
    const dome = P.Rc * Math.sqrt(Math.max(0, 1 - s * s)), crat = P.Rw * (0.9 + 0.1 * s);
    const irr = 1 + 0.06 * Math.sin(3 * th + 5 * s + P.ph) + 0.04 * Math.sin(8 * th - 9 * s + 2 * P.ph) + 0.03 * Math.sin(17 * s + 3 * P.ph);
    const sn = Math.sin(th), lob = 1 + LOBULO * Math.pow(Math.max(0, sn), 16) * P.kl * (0.35 + 0.65 * s);
    return (dome * (1 - P.g) + crat * P.g) * irr * lob;
  };

  function cinta(ctx, orden) {
    const { THREE, lin, COL, ES, scene } = ctx;
    const nv = NSEG * 4, g = new THREE.BufferGeometry();
    const pos = new Float32Array(nv * 3), lado = new Float32Array(nv), idx = [];
    for (let k = 0; k < NSEG; k++) { const a = k * 4; idx.push(a, a + 1, a + 2, a, a + 2, a + 3); lado[a] = lado[a + 1] = -1; lado[a + 2] = lado[a + 3] = 1; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aLado", new THREE.BufferAttribute(lado, 1)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { cColor: { value: lin(COL.acento) }, cBlanco: { value: lin(COL.luces || COL.linea || COL.acento) }, uAlfa: { value: 0 }, uDuro: { value: 1 }, uNucleo: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      side: THREE.DoubleSide, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "attribute float aLado; varying float vLado; void main(){ vLado = aLado; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 cColor, cBlanco; uniform float uAlfa, uDuro, uNucleo; varying float vLado;
        void main(){ float d = abs(vLado), a = uAlfa * pow(clamp(1.0 - d, 0.0, 1.0), uDuro); if (a < 0.003) discard;
          vec3 c = mix(cColor, cBlanco, uNucleo * (1.0 - smoothstep(0.0, 0.35, d)));
          c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m);
    return { g, pos, mat, m };
  }

  MAQ.EVENTOS.contornear = {
    orden: 47,
    armar(ctx, lista) {
      const { metros, hash } = ctx;
      const soc = (ctx.M.piezas || []).filter((p) => p.tipo === "socavon");
      const grupos = new Map();
      for (const e of lista) {
        if (grupos.has(e.pieza)) { grupos.get(e.pieza).evs.push(e); continue; }
        const np = soc.findIndex((p) => p.id === e.pieza); if (np < 0) continue;
        const p = soc[np], K = p.tamano || 1, M = metros(1) * K;
        const r = (p.rumbo || 0) * PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, PH = 2 * PI * hash(1 + sem, 1);
        const G = geoLocal(p.casas === undefined ? 8 : p.casas, p.proporcion_hondo_ancho === undefined ? 1.5 : p.proporcion_hondo_ancho);
        const y0 = ctx.suelo(p.x, p.y);
        const E = (u, v, z) => [p.x + (u * ux - v * uy) * M, y0 + (G.D + z) * M, -(p.y + (u * uy + v * ux) * M)];
        grupos.set(e.pieza, { id: p.id, evs: [e], M, E, G, PH, CAEN: !!p.casas_caen,
          etapa: p.etapa || "intacta", hasta: p.hasta || "crater", desde: p.socava_desde === null || p.socava_desde === undefined ? null : p.socava_desde, dur: p.socava_s || 8,
          halo: cinta(ctx, 13), trazo: cinta(ctx, 14) });
      }
      return { G: [...grupos.values()] };
    },
    aplicar() {},   // todo va en `en`: ahí ya está escrita la fase «socavar» de este cuadro
    en(t, st, ctx) {
      if (!st) return;
      const { clamp, suave, camera, H } = ctx;
      const uPx = H / (2 * Math.tan(camera.fov * PI / 360));
      for (const s of st.G) {
        // el sobre: el mayor de los contornear de esta pieza activos en t
        let kv = 0, tr0 = 0, cara = false, calle = false;
        for (const e of s.evs) { if (!(t >= e.t && t <= e.t + e.dur)) continue; const tr = t - e.t;
          const k = suave(0, 0.3, tr) * suave(e.dur, e.dur - 0.4, tr); if (k > kv) { kv = k; tr0 = tr; }
          cara = cara || e.cara !== false; calle = calle || e.calle !== false; }
        // el avance de la pieza en t (igual que su `en`)
        const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "socavar") : 0;
        let f;
        if (fz > 0) f = 2 * clamp(fz, 0, 1);
        else { const f0 = ETAPAS[s.etapa] || 0, f1 = ETAPAS[s.hasta] === undefined ? 2 : ETAPAS[s.hasta];
          f = s.desde === null ? f0 : f0 + (f1 - f0) * clamp((t - s.desde) / Math.max(0.1, s.dur), 0, 1); }
        const P = perfil(f, s.G, s.CAEN, s.PH);
        const vis = kv > 0.002 && P.on;
        s.halo.m.visible = s.trazo.m.visible = vis;
        if (!vis) continue;
        // el pulso (late en la línea, nunca en el interior): ≈ 1.2 s por latido
        const lat = 0.5 + 0.5 * Math.cos(tr0 / 1.2 * 2 * PI);
        const c0 = s.E(0, VC, P.zt * 0.5), dCam = Math.hypot(camera.position.x - c0[0], camera.position.y - c0[1], camera.position.z - c0[2]);
        const px = (w) => w * dCam / (uPx * s.M);   // px → unidades locales (m × tamano)
        const wT = px(6 + 3 * lat), wH = px(20 + 10 * lat);
        // los bordes en coordenadas locales [u, v, z]
        const lineas = [];
        if (cara) { const VL = VC - 0.11, sp = P.zt - P.zb, pts = [];
          for (let j = 0; j <= NQ; j++) { const q = j / NQ; pts.push([-rad(P, q, PI), VL, P.zb + sp * q]); }
          const der = []; for (let j = NQ; j >= 0; j--) { const q = j / NQ; der.push([rad(P, q, 0), VL, P.zb + sp * q]); }
          // abierto: una U (del borde izquierdo al fondo y del fondo al borde derecho); cerrado (caverna): la vuelta entera
          if (P.abierto) lineas.push({ pts: pts.slice().reverse().concat(der.slice().reverse()), suelo: false });
          else lineas.push({ pts: pts.concat(der, [pts[0]]), suelo: false }); }
        if (calle && P.abierto) { const pts = [];
          for (let j = 0; j <= NRIM; j++) { const th = PI * j / NRIM, rr = rad(P, 1, th) + 0.15, v = Math.max(VC - 0.11, VC + rr * Math.sin(th));
            pts.push([rr * Math.cos(th), v, (v < VAB ? 0 : v < VFA ? S0 : SL) + 0.07]); }
          lineas.push({ pts, suelo: true }); }
        for (const [cn, w] of [[s.trazo, wT], [s.halo, wH]]) {
          const pos = cn.pos; let k = 0;
          for (const L of lineas) for (let j = 0; j + 1 < L.pts.length && k < NSEG; j++, k++) {
            const a = L.pts[j], b = L.pts[j + 1], du = b[0] - a[0], dv = b[1] - a[1], dz = b[2] - a[2];
            let o, tt;
            if (L.suelo) { const l = Math.hypot(du, dv) || 1; o = [-dv / l * w / 2, du / l * w / 2, 0]; tt = [du / l * w * 0.15, dv / l * w * 0.15, 0]; }
            else { const l = Math.hypot(du, dz) || 1; o = [-dz / l * w / 2, 0, du / l * w / 2]; tt = [du / l * w * 0.15, 0, dz / l * w * 0.15]; }
            // a, b alargados un poco (las uniones no dejan huecos); lado −1 a la izquierda, +1 a la derecha
            [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]].forEach(([p0, sa, sb], m) =>
              pos.set(s.E(p0[0] + sa * tt[0] + sb * o[0], p0[1] + sa * tt[1] + sb * o[1], p0[2] + sa * tt[2] + sb * o[2]), (k * 4 + m) * 3));
          }
          const Z0 = s.E(0, VC, -3 * s.G.D);
          for (; k < NSEG; k++) for (let m = 0; m < 4; m++) pos.set(Z0, (k * 4 + m) * 3);
          cn.g.attributes.position.needsUpdate = true;
        }
        s.trazo.mat.uniforms.uAlfa.value = kv * (0.82 + 0.18 * lat); s.trazo.mat.uniforms.uDuro.value = 0.35; s.trazo.mat.uniforms.uNucleo.value = 0.35 * lat;
        s.halo.mat.uniforms.uAlfa.value = kv * (0.18 + 0.27 * lat); s.halo.mat.uniforms.uDuro.value = 1.6; s.halo.mat.uniforms.uNucleo.value = 0;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
