// Pieza «mapadato» (ficha: mapadato.json; reglas: scripts/maqueta_tipos/mapadato.py): el mapa de un dato (/relieve). Los
// departamentos (o los municipios de UN departamento) pintados SOBRE EL RELIEVE, cada uno con su borde, en un gradiente
// por su valor: el peor en el acento. Visto desde arriba se lee cada unidad; con la cámara inclinada sigue siendo maqueta
// (el relieve sombrea el color). Lo que pasa en el tiempo lo dicen los eventos «mapear» de esta pieza (pintarse,
// encenderse, levantarse, mostrar el cambio): el estado de cada unidad en `t` se calcula recorriendo esos eventos desde
// cero en cada cuadro (seek puro). Una unidad levantada es un bloque: sube su cara, salen sus paredes y deja su sombra.
(function (MAQ) {
  const suelo = (ctx) => ctx.superficieVista(ctx.altura);
  // un polígono [x0, y0, …] → triángulos de lados ≤ `max` (lo mismo que piezas/lagos.js: cada lado largo se parte por
  // su punto medio, sin costuras), para que la cara siga el relieve
  function teselar(THREE, flat, max) {
    const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
    if (pts.length < 3) return [];
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    let tris = THREE.ShapeUtils.triangulateShape(pts, []).map((t) => t.map((i) => [pts[i].x, pts[i].y]));
    const largo = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) > max, medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      const out = []; let partio = false;
      for (const [a, b, c] of tris) {
        const ab = largo(a, b), bc = largo(b, c), ca = largo(c, a), n = ab + bc + ca;
        if (!n) { out.push([a, b, c]); continue; }
        partio = true;
        const mab = ab && medio(a, b), mbc = bc && medio(b, c), mca = ca && medio(c, a);
        if (n === 3) out.push([a, mab, mca], [mab, b, mbc], [mca, mbc, c], [mab, mbc, mca]);
        else if (n === 2) { if (!ab) out.push([a, b, mbc], [a, mbc, mca], [mca, mbc, c]); else if (!bc) out.push([a, mab, mca], [mab, b, c], [mab, c, mca]); else out.push([a, mab, c], [mab, mbc, c], [mab, b, mbc]); }
        else if (ab) out.push([a, mab, c], [mab, b, c]); else if (bc) out.push([a, b, mbc], [a, mbc, c]); else out.push([a, b, mca], [mca, b, c]);
      }
      tris = out; if (!partio) break;
    }
    return tris;
  }
  const VERT = "attribute float aSh, aTop; uniform float uLift; varying float vSh; varying vec3 vPos;" +
    " void main(){ vSh = aSh; vec3 p = position + vec3(0.0, aTop * uLift, 0.0); vPos = (modelMatrix * vec4(p, 1.0)).xyz;" +
    " gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }";

  MAQ.PIEZAS.mapadato = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, COL, CFG, lin } = ctx, S = suelo(ctx);
      const fondo = lin(COL.fondo), crema = lin(COL.secundario), acento = lin(COL.acento);
      const C = {
        neutro: fondo.clone().lerp(crema, 0.2),
        bajo: fondo.clone().lerp(crema, 0.3),
        apagado: fondo.clone().lerp(crema, 0.1),
        acento, crema,
      };
      const FRAG = ctx.GLSL_COMUN + "uniform vec3 cCol; uniform float uBrillo; varying float vSh; varying vec3 vPos;" +
        " void main(){ vec3 c = cCol * vSh * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }";
      const FRAG_SOMBRA = "uniform float uAlfa; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uAlfa); }";
      // la luz del relieve sobre la cara: la misma del estilo (ctx.sombra), suavizada para que el color del dato mande
      const sh = (x, y) => { const h = 0.8, sx = (S(x + h, y) - S(x - h, y)) / (2 * h), sy = (S(x, y + h) - S(x, y - h)) / (2 * h), L = Math.hypot(sx, 1, sy);
        return 0.42 + 0.58 * Math.min(1.15, ctx.sombra(-sx / L, 1 / L, sy / L)); };
      return piezas.map((p) => {
        const muni = p.nivel === "municipio", max = muni ? 0.9 : 1.5, lev = 0.35 * Math.max(1, ctx.EXAG / 3), paso = muni ? 0.8 : 1.5;
        const evs = (ctx.M.eventos || []).filter((e) => e && e.tipo === "mapear" && e.pieza === p.id);
        const U = p.unidades.map((u) => {
          // la cara (sobre el relieve) y las paredes (de la cara hacia abajo: salen al levantarse)
          const pos = [], ash = [], atop = [], idx = [], visto = new Map();
          const vert = (q) => { const k = q[0] + "," + q[1]; let i = visto.get(k);
            if (i === undefined) { i = pos.length / 3; pos.push(q[0], S(q[0], q[1]) + lev, -q[1]); ash.push(sh(q[0], q[1])); atop.push(1); visto.set(k, i); } return i; };
          for (const an of u.anillos) for (const t of teselar(THREE, an, max)) idx.push(vert(t[0]), vert(t[1]), vert(t[2]));
          const bordes = [];
          for (const an of u.anillos) {
            const n = an.length / 2, ring = [];
            for (let i = 0; i <= n; i++) { const a = [an[2 * (i % n)], an[2 * (i % n) + 1]]; if (i) { const b = ring[ring.length - 1], L = Math.hypot(a[0] - b[0], a[1] - b[1]), k = Math.ceil(L / paso);
              for (let j = 1; j < k; j++) ring.push([b[0] + (a[0] - b[0]) * j / k, b[1] + (a[1] - b[1]) * j / k]); } ring.push(a); }
            for (let i = 0; i + 1 < ring.length; i++) {
              const a = ring[i], b = ring[i + 1], q = pos.length / 3, za = S(a[0], a[1]) + lev, zb = S(b[0], b[1]) + lev;
              pos.push(a[0], za, -a[1], b[0], zb, -b[1], b[0], zb, -b[1], a[0], za, -a[1]);
              ash.push(0.5, 0.5, 0.62, 0.62); atop.push(0, 0, 1, 1);
              idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
            bordes.push(ring);
          }
          const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
          g.setAttribute("position", F(pos, 3)); g.setAttribute("aSh", F(ash, 1)); g.setAttribute("aTop", F(atop, 1));
          g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), cCol: { value: C.neutro.clone() }, uLift: { value: 0 }, uBrillo: { value: 1 } },
            side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: VERT, fragmentShader: FRAG });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; ctx.scene.add(m);
          // la sombra del bloque: la misma cara, oscura, en el suelo y corrida hacia donde no da la luz
          const gs = g.clone(); gs.setAttribute("aTop", F(atop.map(() => 0), 1));
          const ms = new THREE.ShaderMaterial({ uniforms: { uLift: { value: 0 }, uAlfa: { value: 0 } }, transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            vertexShader: "attribute float aTop; uniform float uLift; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0.0, aTop * uLift, 0.0), 1.0); }",
            fragmentShader: FRAG_SOMBRA });
          const sm = new THREE.Mesh(gs, ms); sm.frustumCulled = false; sm.renderOrder = 1; sm.visible = false; ctx.scene.add(sm);
          // el borde: una cinta fina en el color del fondo (separa una unidad de la otra); se apaga si la unidad sube
          const cin = bordes.map((r) => { const pts = r.map((q) => ({ v: new THREE.Vector3(q[0], S(q[0], q[1]) + lev, -q[1]), s: 0, salto: false }));
            pts[pts.length - 1].salto = true;
            return ctx.cinta(pts, COL.fondo, (CFG.frontera ? CFG.frontera.ancho : 1.5) * (muni ? 1.1 : 1.6), 0.95, 6, { oculta: false }); });
          return { u, m, mat, sm, ms, cin, col: C.neutro.clone(), lit: 1, lift: 0, vis: p.inicio === "oculto" ? 0 : 1 };
        });
        const indice = new Map(U.map((s, i) => [s.u.id, i]));
        const colorDe = (u, modo) => modo === "cambio"
          ? (u.cambio > 0 ? C.acento : u.cambio < 0 ? C.crema.clone().multiplyScalar(0.85) : C.neutro)
          : C.bajo.clone().lerp(C.acento, Math.pow(u.t, 0.85));
        return { p, U, indice, evs, C, colorDe, maxLift: 1 };
      });
    },
    en(t, lista, ctx) {
      const { clamp, luzDir } = ctx, suave = (x) => ctx.suave(0, 1, x);
      for (const L of lista) {
        const { p, U, indice, evs, C, colorDe } = L;
        // el estado de partida (sin eventos)
        const est = U.map((s) => ({ col: p.inicio === "pintado" ? colorDe(s.u, "valor").clone() : C.neutro.clone(), lit: 1, lift: 0,
          vis: p.inicio === "oculto" ? 0 : 1 }));
        for (const e of evs) {
          if (t < e.t) break;
          const u0 = clamp((t - e.t) / Math.max(0.05, e.dur));
          const ids = e.unidades && e.unidades.length ? e.unidades : U.map((s) => s.u.id);
          const n = ids.length;
          ids.forEach((id, j) => {
            const i = indice.get(id); if (i === undefined) return;
            const s = est[i], u = U[i].u;
            // escalonado: en pintar, mostrar y cambio cada unidad entra en su turno (el orden lo trae el evento)
            const esc = (e.accion === "pintar" || e.accion === "cambio" || e.accion === "mostrar") && n > 1 && e.orden !== "juntos";
            const k = suave(esc ? clamp((u0 - 0.65 * j / Math.max(1, n - 1)) / 0.35) : u0);
            if (e.accion === "pintar") s.col.lerp(colorDe(u, "valor"), k);
            else if (e.accion === "cambio") s.col.lerp(colorDe(u, "cambio"), k);
            else if (e.accion === "neutro") s.col.lerp(C.neutro, k);
            else if (e.accion === "levantar") s.lift += (e.km - s.lift) * k;
            else if (e.accion === "bajar") s.lift *= 1 - k;
            else if (e.accion === "mostrar") s.vis += (1 - s.vis) * k;
            else if (e.accion === "ocultar") s.vis *= 1 - k;
          });
          // encender: SOLO las nombradas quedan a pleno; las demás se apagan (apagar: al revés); restaurar: todas a pleno
          if (e.accion === "encender" || e.accion === "apagar" || e.accion === "restaurar") {
            const k = suave(u0), set = new Set(ids);
            est.forEach((s, i) => { const on = e.accion === "restaurar" ? true : e.accion === "encender" ? set.has(U[i].u.id) : !set.has(U[i].u.id);
              s.lit += ((on ? 1 : 0) - s.lit) * k; });
          }
        }
        const br = ctx.cuadro.brillo[p.id] || 1;
        U.forEach((s, i) => {
          const e = est[i];
          const c = e.col.clone().lerp(C.apagado, 0.8 * (1 - e.lit));
          s.mat.uniforms.cCol.value.copy(c);
          s.mat.uniforms.uBrillo.value = br * (0.55 + 0.45 * e.vis);
          s.m.visible = e.vis > 0.02;
          s.mat.uniforms.uLift.value = e.lift;
          const sube = Math.min(1, e.lift / 4);
          s.sm.visible = e.lift > 0.05 && s.m.visible;
          s.ms.uniforms.uAlfa.value = 0.45 * sube;
          s.sm.position.set(-luzDir.x * e.lift * 0.9, 0, -luzDir.z * e.lift * 0.9);
          for (const c2 of s.cin) c2.mat.uniforms.uAlfa.value = 0.95 * (1 - sube) * (e.vis > 0.5 ? 1 : e.vis * 2);
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
