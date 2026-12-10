// Pieza «filaperiferico» (ficha: filaperiferico.json; reglas: scripts/maqueta_tipos/filaperiferico.py): el Anillo
// Periférico de la capital sobre su trazo de OpenStreetMap, leído como autopista —dos calzadas con sus carriles, sus
// acotamientos, el bordillo y la berma de afuera, la mediana con su bordillo y su barrera de concreto, y farolas sobre la
// mediana—, y sobre él una FILA de motos y carros QUIETOS, defensa con defensa, que se llena de un extremo del tramo al
// otro con la fase «llenar» (0 = la vía vacía, 1 = la fila completa). Lo resuelve Python (el trazo, los carriles, la
// mediana, los puentes); aquí se dibuja la vía y se COLOCA la fila: en cada carril, desde el extremo de donde se llena,
// un vehículo tras otro con su largo (moto o carro por la proporción y la semilla: ctx.hash, determinista) y la
// `separacion_m` entre defensas. Las posiciones se calculan una vez en armar (nadie se mueve); en cada cuadro solo cambia
// cuáles ya entraron (puro de t: la fase).
// Solo lo verificado: una vía urbana pavimentada en dos sentidos sobre su trazo, que pasa por los puentes que OSM marca
// (el tablero lo pone `calles`; los carriles llevan su altura). Genérico y sin rótulo: el número de carriles (2 por sentido
// por defecto), el pavimento, la mediana, la barrera, las farolas, las motos y los carros (formas genéricas, colores del
// estilo, sin placa ni marca). Sin texto en el 3D: «fila ilustrativa» y la cifra van en la capa 2D.
// CON VIDA: la fila crece con la voz (la fase); de noche los faros encendidos (puntos cálidos y su cono en el asfalto), los
// pilotos en rojo (están detenidos), las farolas con su charco de luz. De lejos (≥ ≈ 1.5 km) la fila se lee como UNA línea
// de luz continua: una cinta por carril sobre lo ya lleno (en las luces de noche, en el acento de día) que se enciende con
// la distancia de la cámara; los vehículos más allá de ≈ 3.2 km de la cámara no se dibujan (los cubre la línea).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  function correr(pts, d) {            // la polilínea corrida d unidades a su izquierda
    return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d]; });
  }
  function muestras(pts, cada, desde) {   // puntos cada `cada` a lo largo de pts: [x, y, dx, dy]
    const out = []; let s = 0, sig = desde;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!L) continue;
      while (sig <= s + L) { const u = (sig - s) / L; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / L, (b[1] - a[1]) / L]); sig += cada; }
      s += L;
    }
    return out;
  }
  const FRAG_LUZ = `uniform vec3 cColor; uniform float uAlfa, uA, uB; varying float vLado, vS;
    void main(){ if (vS < uA || vS > uB) discard; float a = uAlfa * smoothstep(0.0, 0.5, 1.0 - abs(vLado));
      vec3 c = cColor; c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }`;

  MAQ.PIEZAS.filaperiferico = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, COL, CFG, ES, sombra, lin, hash, metros, scene } = ctx;
      const noche = !!ES.noche, um = metros(1);
      const T = MAQ.TABLERO;
      // alturas sobre el suelo (unidades de la escena): por encima de las calles del set (≈ 0.3–0.42)
      const hVia = 0.62 * um, hMed = 0.78 * um, hRaya = 1.1 * um, hLuz = 1.6 * um;
      const cAsf = tonos.asfalto.clone().multiplyScalar(noche ? 1.1 : 0.96);
      const cAcot = cAsf.clone().lerp(tonos.pavimento, 0.18);
      const cBerma = tonos.pavimento.clone().lerp(tonos.borde, 0.3).multiplyScalar(noche ? 1.0 : 0.95);
      const cConc = tonos.borde.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(noche ? 1.05 : 1.12);
      const cMed = tonos.verde.clone().lerp(tonos.bien, 0.2).lerp(tonos.asfalto, 0.25).multiplyScalar(noche ? 1.1 : 0.92);
      const cPoste = tonos.linea.clone().lerp(tonos.borde, 0.55);
      const cRaya = ES.modo === 4 ? COL.linea : COL.costa;
      const cLuz = lin(COL.luces || COL.luz);
      return piezas.map((p, ip) => {
        const PU = T && p.puentes && p.puentes.length ? p.puentes.map(T.plano) : [];
        const piso = PU.length ? T.piso(ctx, PU) : null;
        const suelo = (x, y) => (piso || ctx.suelo)(x, y);
        const banda = (acc, pts, ancho, lev, paso, color) => { if (piso) T.banda(ctx, acc, pts, ancho, lev, paso, color, piso); else malla.banda(acc, pts, ancho, lev, paso, color); };
        const subir = (pts) => !piso ? pts : T.densa(pts, 8, piso.zona).map((q) => [q[0], q[1], undefined, 0, piso(q[0], q[1]) - ctx.suelo(q[0], q[1]) + ctx.relieve(q[0], q[1])]);
        const V = (acc, x, y, lev, c) => { acc.pos.push(x, suelo(x, y) + lev, -y); acc.col.push(c.r, c.g, c.b); return acc.pos.length / 3 - 1; };
        // una pared (bordillo, barrera) sobre el piso de la pieza, sombreada por su normal; s = ±1 el lado que mira
        const pared = (acc, pts, lev0, lev1, color, s) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * s, ny = (b[0] - a[0]) / L * s;
            const c = color.clone().multiplyScalar(sombra(nx, 0, -ny));
            const i0 = V(acc, a[0], a[1], lev0, c), i1 = V(acc, b[0], b[1], lev0, c), i2 = V(acc, b[0], b[1], lev1, c), i3 = V(acc, a[0], a[1], lev1, c);
            acc.idx.push(i0, i1, i2, i0, i2, i3);
          }
        };
        // un muro con sus dos caras y su canto (la barrera de concreto): base ancha y corona angosta
        const barrera = (acc, pts, h, b0, b1, color) => {
          const izq0 = correr(pts, b0 / 2), der0 = correr(pts, -b0 / 2), izq1 = correr(pts, b1 / 2), der1 = correr(pts, -b1 / 2);
          for (let i = 0; i < pts.length - 1; i++) {
            const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) || 1, nx = -(pts[i + 1][1] - pts[i][1]) / L, ny = (pts[i + 1][0] - pts[i][0]) / L;
            for (const [A0, A1, s] of [[izq0, izq1, 1], [der0, der1, -1]]) {
              const c = color.clone().multiplyScalar(sombra(nx * s * 0.9, 0.3, -ny * s * 0.9));
              const i0 = V(acc, A0[i][0], A0[i][1], hVia, c), i1 = V(acc, A0[i + 1][0], A0[i + 1][1], hVia, c), i2 = V(acc, A1[i + 1][0], A1[i + 1][1], hVia + h, c), i3 = V(acc, A1[i][0], A1[i][1], hVia + h, c);
              acc.idx.push(i0, i1, i2, i0, i2, i3);
            }
            const ct = color.clone().multiplyScalar(sombra(0, 1, 0) * 1.05);
            const j0 = V(acc, izq1[i][0], izq1[i][1], hVia + h, ct), j1 = V(acc, izq1[i + 1][0], izq1[i + 1][1], hVia + h, ct), j2 = V(acc, der1[i + 1][0], der1[i + 1][1], hVia + h, ct), j3 = V(acc, der1[i][0], der1[i][1], hVia + h, ct);
            acc.idx.push(j0, j1, j2, j0, j2, j3);
          }
        };
        const W = p.ancho, n = p.n, CR = p.carril, shIn = p.sh_in;
        const via = malla.nueva(), obra = malla.nueva(), med = malla.nueva(), focos = malla.nueva(), charcos = malla.nueva();
        const rayas = [];
        const linea = (pts, color, ancho_px, alfa, extra) => { const c = ctx.cinta(ctx.pegar(subir(pts), 8, hRaya), color, ancho_px, alfa, 6, extra); rayas.push(c); return c; };
        const A = CFG.ruta.ancho;
        const juntas = p.mediana.length > 0;
        // ================= las calzadas: asfalto, acotamientos, bordillo y berma de afuera; rayas y orillas
        for (const v of p.vias) {
          const e = v.eje;
          banda(via, e, W, hVia, 8, cAsf);
          banda(via, correr(e, W / 2 - shIn / 2), shIn, hVia + 0.01 * um, 8, cAcot);
          banda(via, correr(e, -(W / 2 - 0.6 * um)), 1.2 * um, hVia + 0.01 * um, 8, cAcot);
          // afuera (derecha de la marcha): bordillo y berma de concreto
          const borde = correr(e, -W / 2);
          pared(obra, borde, hVia - 0.1 * um, hVia + 0.22 * um, cConc.clone().multiplyScalar(0.9), 1);
          banda(obra, correr(e, -(W / 2 + 1.0 * um)), 2.0 * um, hVia + 0.22 * um, 8, cBerma);
          pared(obra, correr(e, -(W / 2 + 2.0 * um)), -0.3 * um, hVia + 0.22 * um, cBerma.clone().multiplyScalar(0.8), -1);
          // adentro: si las calzadas no corren juntas en algún trozo, su propio bordillo (la mediana común ya trae el suyo)
          if (!juntas) pared(obra, correr(e, W / 2), hVia - 0.1 * um, hVia + 0.22 * um, cConc.clone().multiplyScalar(0.9), -1);
          linea(correr(e, -(W / 2 - 1.2 * um)), cRaya, A * 0.6, 0.85);                 // la orilla de afuera
          linea(correr(e, W / 2 - shIn), COL.luces, A * 0.5, 0.75);   // la de adentro (amarilla)
          for (let k = 1; k < n; k++) linea(correr(e, W / 2 - shIn - k * CR), cRaya, A * 0.45, 0.7, { raya: 12 });
        }
        // ================= la mediana: la franja entre las dos calzadas (con su bordillo) y la barrera de concreto al centro
        for (const run of p.mediana) {
          for (let i = 0; i + 1 < run.length; i++) {
            const a = run[i], b = run[i + 1], cg = cMed.clone().multiplyScalar(0.92 + 0.14 * hash(ip * 977 + i, 41));
            const l = sombra(0, 1, 0), c = cg.clone().multiplyScalar(l);
            const q0 = V(med, a[0], a[1], hMed, c), q1 = V(med, a[2], a[3], hMed, c), q2 = V(med, b[2], b[3], hMed, c), q3 = V(med, b[0], b[1], hMed, c);
            med.idx.push(q0, q1, q2, q0, q2, q3);
          }
          pared(obra, run.map((q) => [q[0], q[1]]), hVia - 0.1 * um, hMed, cConc.clone().multiplyScalar(0.92), -1);
          pared(obra, run.map((q) => [q[2], q[3]]), hVia - 0.1 * um, hMed, cConc.clone().multiplyScalar(0.92), -1);
        }
        for (const run of p.barrera) if (run.length > 1) barrera(obra, run, 0.9 * um, 0.6 * um, 0.2 * um, cConc);
        // las farolas: sobre la barrera (doble brazo) o, sin mediana, a la orilla de afuera de A; cada ≈ 42 m
        const farolas = [];
        const sitios = p.barrera.length ? p.barrera.flatMap((run) => muestras(run, 42 * um, 18 * um).map((q) => [q, 2]))
          : muestras(correr(p.vias[0].eje, -(W / 2 + 1.0 * um)), 42 * um, 18 * um).map((q) => [q, 1]);
        for (const [[x, y, dx, dy], brazos] of sitios) {
          const z = suelo(x, y) - ctx.suelo(x, y), H = 11 * um;
          malla.caja(obra, x, y, 0.34 * um, 0.34 * um, hVia + 0.9 * um, hVia + H, Math.atan2(dy, dx), cPoste, { z });
          malla.caja(obra, x, y, 0.7 * um, 0.7 * um, hVia, hVia + 0.95 * um, Math.atan2(dy, dx), cConc.clone().multiplyScalar(0.95), { z });
          for (const s of (brazos === 2 ? [1, -1] : [1])) {
            const nx = -dy * s, ny = dx * s, bx = x + nx * 2.4 * um, by = y + ny * 2.4 * um;
            malla.caja(obra, x + nx * 1.2 * um, y + ny * 1.2 * um, 2.5 * um, 0.16 * um, hVia + H - 0.15 * um, hVia + H, Math.atan2(ny, nx), cPoste, { z });
            const d0 = focos.pos.length / 3;
            malla.caja(focos, bx, by, 0.9 * um, 0.36 * um, hVia + H - 0.32 * um, hVia + H - 0.05 * um, Math.atan2(ny, nx), noche ? cLuz : cPoste.clone().lerp(cConc, 0.4), { z });
            malla.marcarLuz(focos, d0, noche ? 1 : 0);
            farolas.push([bx + nx * 2.5 * um, by + ny * 2.5 * um]);
          }
        }
        // el charco de luz de cada farola (de noche): un abanico aditivo, claro al centro
        if (noche) for (const [x, y] of farolas) {
          const R = 9 * um, c0 = cLuz.clone().multiplyScalar(0.22), z0 = (x2, y2) => suelo(x2, y2) + hVia + 0.06 * um;
          const q = charcos.pos.length / 3; charcos.pos.push(x, z0(x, y), -y); charcos.col.push(c0.r, c0.g, c0.b);
          for (let k = 0; k <= 14; k++) { const a = TAU * k / 14, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R; charcos.pos.push(px, z0(px, py), -py); charcos.col.push(0, 0, 0); }
          for (let k = 0; k < 14; k++) charcos.idx.push(q, q + 1 + k, q + 2 + k);
        }
        const matVia = malla.material({ desfase: 3, textura: CFG.textura || 0 }), matObra = malla.material({ desfase: 2 }), matMed = malla.material({ desfase: 4 });
        malla.poner(via, matVia, 2); malla.poner(obra, matObra, 2); if (med.pos.length) malla.poner(med, matMed, 2);
        const matFoc = malla.material({ luz: true }); if (focos.pos.length) malla.poner(focos, matFoc, 3);
        if (charcos.pos.length) malla.poner(charcos, malla.material({ aditivo: true, desfase: 6 }), 4);
        ctx.linea(p.id, rayas[0]);

        // ================= la fila: en cada carril, desde el extremo de donde se llena, uno tras otro con su largo
        const MOTO = (MAQ.OBJETOS.moto && MAQ.OBJETOS.moto.medidas) || { largo_m: 2.1 }, CARRO = (MAQ.OBJETOS.carro && MAQ.OBJETOS.carro.medidas) || { largo_m: 4.5 };
        const kMoto = p.largo_moto / MOTO.largo_m, kCarro = p.largo_carro / CARRO.largo_m;
        const veh = [];                  // {o: 0 moto · 1 carro, slot, x, y, dx, dy, zp, f0, f1 (fracción del tramo donde empieza y termina), kk}
        const sem = p.semilla * 7919 + ip * 104729;
        const lineas = [];               // por carril: {nombre, L, lleno: (F) → [sA, sB]}
        let nm = 0, nc = 0, iv = 0;
        for (const v of p.vias) for (const nombre of v.carriles) {
          const cad = ctx.camino(nombre); if (!cad || cad.length < 2) continue;
          const L = cad[cad.length - 1][2];
          // ¿desde qué extremo del carril se llena? la fila crece de «inicio» a «fin» (en el sentido de la calzada A):
          // en A eso es desde el principio del carril; en B (que va al revés), desde su final. `desde: fin` lo invierte.
          const alPrincipio = (v.sentido > 0) === (p.desde !== "fin");
          let d = 0.3 * um, j = 0;
          while (true) {
            const moto = hash(sem + j * 31 + iv * 7, 3) < p.prop_motos, lm = (moto ? p.largo_moto : p.largo_carro) * um;
            if (d + lm > L - 0.3 * um) break;
            const sc = alPrincipio ? d + lm / 2 : L - d - lm / 2;      // el centro del vehículo, en el s del carril
            const q = ctx.enCamino(nombre, sc), zp = ctx.posarEnCamino(nombre, sc, 2 * um);
            veh.push({ o: moto ? 0 : 1, slot: moto ? nm++ : nc++, x: q.x, y: q.y, dx: q.dx, dy: q.dy, zp, f0: d / L, f1: (d + lm) / L, kk: moto ? kMoto : kCarro });
            d += lm + p.separacion * um; j++;
          }
          iv++;
          // la línea de luz de este carril (la fila vista de lejos): una cinta con su propio shader, visible solo en lo lleno
          const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: A * 0.85 }, cColor: { value: noche ? cLuz.clone() : lin(COL.acento) }, uAlfa: { value: 0 }, uA: { value: 0 }, uB: { value: -1 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_LUZ, transparent: true, depthWrite: false });
          const m = new THREE.Mesh(ctx.geoCinta(ctx.pegar(cad, 6 * um, hLuz)), mat); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
          ctx.registrarCinta(mat, A * 0.85, 0.9);
          lineas.push({ mat, L, alPrincipio });
        }
        // posados SOBRE el asfalto: la vía va hVia por encima del suelo (o del tablero del puente); sin esto la flota se posa
        // en el suelo y cada vehículo queda hundido 0.62 m en la calzada (solo asomaba el techo)
        const levVia = hVia / um;
        const flMoto = ctx.flota("moto", Math.max(1, nm), { lev: levVia, luces: p.faros, pieza: p.id, semilla: p.semilla, color: (j, vs) => vs[Math.floor(hash(sem + j, 11) * vs.length) % vs.length] });
        const flCarro = ctx.flota("carro", Math.max(1, nc), { lev: levVia, luces: p.faros, pieza: p.id, semilla: p.semilla + 7, color: (j, vs) => vs[Math.floor(hash(sem + j, 13) * vs.length) % vs.length] });
        // dónde está la fila (para medir de lejos la cámara): una muestra cada ≈ 60 m
        const muestra = veh.filter((_, i) => i % 24 === 0).map((q) => [q.x, q.y, q.f0]);
        return { p, veh, flotas: [flMoto, flCarro], lineas, muestra, mats: [matVia, matObra, matMed] };
      });
    },
    en(t, lista, ctx) {
      const um = ctx.metros(1), cam = ctx.camera.position, cx = cam.x, cy = -cam.z, ch = cam.y;
      const LEJOS = 3200 * um;
      for (const f of lista) {
        const fa = ctx.fase(f.p.id, "llenar"), F = ctx.clamp(fa > 0 ? fa : f.p.llenar);
        const vis = (ctx.cuadro.vis || {})[f.p.id], kv = vis === undefined ? 1 : vis;
        // la distancia de la cámara a lo ya lleno de la fila (la muestra más cercana)
        let dmin = 1e12;
        for (const [x, y, f0] of f.muestra) if (f0 <= F) { const d = Math.hypot(x - cx, y - cy, (ch - ctx.suelo(x, y)) * 0.6); if (d < dmin) dmin = d; }
        const lejos = ctx.suave(700 * um, 1500 * um, dmin);
        for (const q of f.veh) {
          // entra cuando el frente del llenado pasa por él (rampa sobre su propio largo): sin moverse, solo aparece
          let k = q.f1 > q.f0 ? ctx.clamp((F - q.f0) / (q.f1 - q.f0)) : (F >= q.f1 ? 1 : 0);
          if (F >= 1) k = 1;
          if (k > 0 && Math.hypot(q.x - cx, q.y - cy) > LEJOS) k = 0;
          f.flotas[q.o].poner(q.slot, q.x, q.y, q.dx, q.dy, k * q.kk * kv, 0.6, 0, q.zp);
        }
        for (const fl of f.flotas) fl.listo();
        for (const ln of f.lineas) {
          const hasta = F * ln.L;
          ln.mat.uniforms.uA.value = ln.alPrincipio ? 0 : ln.L - hasta;
          ln.mat.uniforms.uB.value = ln.alPrincipio ? hasta : ln.L;
          ln.mat.uniforms.uAlfa.value = F > 0 ? 0.9 * lejos * kv : 0;
        }
        const b = ctx.cuadro.brillo[f.p.id];
        for (const m of f.mats) m.uniforms.uBrillo.value = b ? 1 + 0.3 * (b - 1) : 1;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
