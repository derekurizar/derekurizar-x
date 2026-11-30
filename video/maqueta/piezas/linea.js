// Pieza «linea» (ficha: linea.json; reglas: scripts/maqueta_tipos/linea.py, m245): una línea cualquiera por sus puntos (un
// tramo de frontera, un límite, un trazo que se marca), sin la semántica de una falla: ni destello de origen ni color de
// sismo. Una cinta de ancho en píxeles posada sobre el suelo que SE VE (ctx.sueloVisto: no se mete entre los vértices del
// relieve), continua o a rayas (`raya`), en el color del estilo que pida (frontera, ruta, secundario, linea; el acento solo
// si es la protagonista). El evento «trazar» (trazo: <id>) la DIBUJA: deja en ctx.cuadro.trazado[id] hasta qué s se ve;
// una línea con algún trazar no se ve antes del primero, y su frente avanza con una punta más clara. «resaltar» la sube
// (ctx.linea). Seek puro: todo sale de t.
(function (MAQ) {
  const FRAG = `uniform vec3 cColor; uniform float uAlfa, uDib, uRaya, uPunta, uHalo, uLargo; varying float vLado, vS;
    void main(){ if (vS > uDib) discard;
      float e = 1.0 - abs(vLado), a = uHalo > 0.5 ? pow(e, 2.2) * uAlfa : smoothstep(0.0, 0.5, e) * uAlfa;
      if (uRaya > 0.0) a *= step(fract(vS / uRaya), 0.55);
      vec3 c = mix(cColor, vec3(1.0), 0.45 * (1.0 - smoothstep(0.0, uPunta, uDib - vS)) * step(uDib, uLargo * 0.999));   // la punta que avanza (solo mientras se dibuja)
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, a); }`;
  MAQ.PIEZAS.linea = {
    orden: 11,
    armar(ctx, piezas) {
      const { THREE, COL, ES, lin } = ctx;
      return piezas.map((p) => {
        const col = p.protagonista ? COL.acento : COL[p.color] || COL.frontera;
        // densificada a ≤ 1/200 de su largo (y ≤ 1.5 km en un país, ≤ 6 m en una ciudad) y posada en el suelo que se ve
        const paso = Math.max(1e-3, Math.min(p.largo / 200, ctx.escala === "pais" ? 1.5 : ctx.metros(6)));
        const lev = p.lev + (ctx.escala === "pais" ? 0.25 : ctx.metros(0.6));
        const pts = ctx.pegar(p.puntos.map((q) => [q[0], q[1], q[2]]), paso, 0);
        for (const q of pts) { const x = q.v.x, y = -q.v.z; q.v.y = ctx.sueloVisto(x, y) + lev; }
        const geo = ctx.geoCinta(pts), conTrazar = ctx.M.eventos.some((e) => e.tipo === "trazar" && e.trazo === p.id);
        const capas = [];
        for (const halo of p.brillo ? [true, false] : [false]) {
          const mat = new THREE.ShaderMaterial({
            uniforms: { ...ctx.uComun(), uAncho: { value: 1 }, cColor: { value: lin(col) }, uAlfa: { value: halo ? (ES.aditivo ? 0.5 : 0.25) : 1 },
              uDib: { value: conTrazar ? -1 : 1e9 }, uRaya: { value: p.raya || 0 }, uPunta: { value: Math.max(1e-3, p.largo * 0.04) }, uLargo: { value: p.largo }, uHalo: { value: halo ? 1 : 0 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG, transparent: true, depthWrite: false,
            blending: halo && ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = halo ? 6 : 7; ctx.scene.add(m);
          const cn = ctx.registrarCinta(mat, (p.protagonista ? 1.6 : 1) * p.ancho * (halo ? 4 : 1), halo ? mat.uniforms.uAlfa.value : 1);
          if (!halo) ctx.linea(p.id, cn);
          capas.push(mat);
        }
        return { p, capas, conTrazar };
      });
    },
    en(t, lista, ctx) {
      for (const s of lista) {
        const T = (ctx.cuadro.trazado || {})[s.p.id], dib = T === undefined ? (s.conTrazar ? -1 : 1e9) : T;
        for (const m of s.capas) m.uniforms.uDib.value = dib;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
