// Pieza «oleoducto» (ficha: oleoducto.json; reglas: scripts/maqueta_tipos/oleoducto.py): un TRAMO GENÉRICO de oleoducto en
// la selva baja (esquema, no a escala de ningún trazo real: ninguna medida, marca, rótulo ni número de estaciones como dato).
// Centrado en `lugar` y orientado por `rumbo` (u: a lo largo del tubo; v: a su izquierda). METROS; z = altura sobre el suelo
// del mundo. El corredor queda a nivel; las lomas (`relieve`) suben solo en la selva, lejos de él.
// - EL TUBO: acero oxidado SOBRE el suelo, en sus apoyos (durmiente de concreto y cuna de acero), con sus juntas; las
//   VÁLVULAS DE LÍNEA de compuerta con volante (bridas con pernos, cuerpo, bonete, yugo, vástago, volante y el tornillo de
//   pruebas) en su predio cercado con lámpara; el DERECHO DE VÍA chapeado con un camino de tierra y la maleza que lo cierra.
// - `derecho_m` (18 por defecto): el ancho del chapeo; `realce` (0 por defecto): chapeo claro, tubo más oscuro y su huella
//   pisada, para leerlo a 200–400 m; `grosor` hasta 6 (de 3 para arriba el tubo sube sobre sus apoyos).
// - `estacion`: estación de bombeo genérica del lado derecho (v < 0): patio de grava cercado, el múltiple que toma el tubo y
//   lo devuelve, tres bombas bajo un techo, dos tanques en su dique, caseta y generador, lámparas. Ilustrativa.
// - `tanques` (por defecto true): con false, la estación va sin tanques ni dique y el patio se acorta (≈ 70 × 32 m).
// - `carretera`: dos carriles al lado izquierdo (v > 0), con hombros, rayas y guardarraíl del lado del tubo.
// - CON VIDA: los pulsos del crudo por el tubo y por el múltiple; técnicos genéricos (uno en cuclillas junto a la válvula,
//   otro hablando, los demás caminando por el camino de tierra). De noche: las lámparas con su charco y la caseta encendida.
// LAS FASES (ctx.fase(id, nombre); «la fase manda»):
//   fluir (si se escribe manda; si no, 1: los pulsos corren) · agua (1 = el tubo queda quieto, en tono de agua: la lectura
//   del tratamiento, no una medida) · fuga (la válvula principal en el acento y una mancha chica a su pie; con ella, el
//   material absorbente) · personas (si se escribe manda; si no, 1: los técnicos están).
// PUBLICA en MAQ.OLEODUCTO: disposicion y piezas[id] = {W(u, v), valvula: u, estacion: u|null}.
// Seek puro (todo de t; el azar fijo es ctx.hash). Sin colores escritos; sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const WV = 90, DV = 9, VCAM = 5.2, VC = 18.5, ZT = 0.78;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const disposicion = (largo, estacion) => {
    const h = largo / 2, us = estacion ? Math.min(150, largo * 0.24) : null, principal = -Math.min(70, largo * 0.12), otras = [];
    if (largo >= 650) for (const u of [-h * 0.78, h * 0.8]) if (us === null || Math.abs(u - us) > 70) otras.push(u);
    return { principal, otras, estacion: us };
  };
  MAQ.OLEODUCTO = { WV, DV, VCAM, VC, ZT, disposicion, piezas: {} };

  MAQ.PIEZAS.oleoducto = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cSelvaS = tonos.verde.clone().lerp(tonos.campo, 0.25).multiplyScalar(0.62), cSelvaS2 = tonos.verde.clone().lerp(C("tierra_media"), 0.3).multiplyScalar(0.58);
      const cChapeo = tonos.campo.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.92), cChapeo2 = tonos.campo2.clone().lerp(tonos.arena, 0.25).multiplyScalar(0.9);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.45).multiplyScalar(0.86), cRodada = cTierra.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.85);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.9);
      const cAsfalto = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.15 : 1.0), cHombro = tonos.pavimento.clone().lerp(tonos.arena, 0.5).multiplyScalar(0.8);
      const cRaya = tonos.pavimento.clone().lerp(tonos.linea, 0.6).multiplyScalar(1.25), cRayaC = tonos.arena.clone().lerp(C("luces", "acento"), 0.45).multiplyScalar(1.1);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.74);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(dia ? 1.0 : 1.1), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cOxido = C("tierra_alta").lerp(tonos.mal, 0.22).lerp(tonos.linea, 0.25).multiplyScalar(oscuro ? 1.05 : 0.85);
      const cTuboAgua = tonos.agua.clone().lerp(C("costa"), 0.35).lerp(tonos.linea, 0.15).multiplyScalar(oscuro ? 1.6 : 1.15);
      const cValv = tonos.secundario.clone().lerp(tonos.linea, 0.35), cValvO = cValv.clone().multiplyScalar(0.72), cVolante = tonos.medio.clone().lerp(tonos.linea, 0.2);
      const cAcento = C("acento").multiplyScalar(oscuro ? 1.4 : 1.1);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.4), cMuroO = cMuro.clone().multiplyScalar(0.8), cTecho = tonos.techo.clone().lerp(tonos.linea, 0.25);
      const cTanque = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.98), cTanqueO = cTanque.clone().multiplyScalar(0.8);
      const cBomba = tonos.secundario.clone().lerp(tonos.linea, 0.3), cBombaO = cBomba.clone().multiplyScalar(0.72), cMotor = tonos.medio.clone().lerp(tonos.pavimento, 0.4);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cHoja = [tonos.verde.clone().multiplyScalar(0.78), tonos.verde.clone().lerp(tonos.campo, 0.3).multiplyScalar(0.85), tonos.verde.clone().lerp(C("tierra_media"), 0.2).multiplyScalar(0.66)];
      const cMaleza = tonos.campo.clone().lerp(tonos.verde, 0.6).multiplyScalar(0.92), cMaleza2 = tonos.campo2.clone().lerp(tonos.verde, 0.5).multiplyScalar(0.85);
      const cMancha = tonos.asfalto.clone().multiplyScalar(0.32).lerp(C("acento"), 0.08);
      const cAbsorbe = tonos.pavimento.clone().lerp(tonos.linea, 0.6).multiplyScalar(1.2);
      const cLuz = C("luces", "acento");
      const cVidrio = noche ? cLuz.clone().multiplyScalar(1.2) : tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55);
      const cFCrudo = C("acento").lerp(tonos.mal, 0.3).multiplyScalar(oscuro ? 1.5 : 1.1);
      const OCT0 = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const OCT1 = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;

      const cara = (acc, P, col, ref) => {
        const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, tapa) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, fino) => {
        const OCT = fino ? OCT1 : OCT0, cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < OCT.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = OCT[i + j] * rx, y = OCT[i + j + 1] * ry, z = OCT[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const M = metros(1), LM = clamp(p.largo_m || 600, 200, 1500), HL = LM / 2, ph = fase(p.semilla), REL = clamp(p.relieve === undefined ? 0.5 : p.relieve, 0, 1);
        const R = 0.14 * clamp(p.grosor || 1, 1, 6), EST = !!p.estacion, CAR = !!p.carretera, TQ = p.tanques === undefined ? true : !!p.tanques;
        // el derecho de vía (medio ancho, m) y el realce para tomas lejanas (0 = como siempre); con grosor > 3 el tubo sube
        const DV = clamp((p.derecho_m || 18) / 2, 6, 35), RC = clamp(p.realce || 0, 0, 1), ZT = Math.max(MAQ.OLEODUCTO.ZT, R + 0.36);
        const cCh1 = cChapeo.clone().lerp(cTierra.clone().lerp(tonos.arena, 0.5), 0.62 * RC).multiplyScalar(1 + 0.16 * RC);
        const cCh2 = cChapeo2.clone().lerp(tonos.arena.clone().lerp(cMaleza2, 0.25), 0.55 * RC).multiplyScalar(1 + 0.12 * RC);
        const cOx = cOxido.clone().multiplyScalar(1 - 0.3 * RC), cAg = cTuboAgua.clone().lerp(tonos.agua, 0.3 * RC).multiplyScalar(1 - 0.22 * RC);
        const cHuella = cRodada.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(0.8);
        const VF = TQ ? -64 : -44, VP = TQ ? -40 : -30;                        // el fondo del patio y el portón (sin tanques, el patio se acorta)
        const DS = disposicion(LM, EST), UV = DS.principal, US = DS.estacion;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const BORDE = CAR ? Math.max(26, DV + 3) : DV + 3;                                       // donde empieza la selva (v > 0)
        const enEst = (u, v) => EST && u > US - 38 && u < US + 38 && v < -8 && v > VF - 4;
        const H = (u, v) => {                                                   // el suelo: el corredor a nivel, las lomas en la selva
          const av = Math.abs(v), e = v > 0 ? BORDE : (EST && u > US - 46 && u < US + 46 ? 8 - VF : DV + 3);
          const m = liso(e + 3, e + 30, av) * liso(-HL - 30, -HL + 20, u) * (1 - liso(HL - 20, HL + 30, u));
          const loma = (0.55 + 0.45 * Math.sin(u / 57 + ph) * Math.sin(v / 31 + 0.6 * ph)) * (0.7 + 0.3 * Math.sin((u + v) / 83 + 2 * ph));
          return 0.04 + m * (REL * 15 * loma + 0.35 * Math.sin(u / 9 + ph) * Math.sin(v / 7));
        };
        const haciaU = (s) => [s * ux, 0.1, -s * uy], haciaV = (s) => [-s * uy, 0.1, -s * ux];
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => E(u, v, h)), col, ref || [0, 1, 0]);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, tope) => {
          const P = (a, b, c) => E(a, b, c);
          quad(acc, [[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, haciaV(-1));
          cara(acc, [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], col, haciaV(1));
          cara(acc, [P(u0, v0, z0), P(u0, v1, z0), P(u0, v1, z1), P(u0, v0, z1)], col, haciaU(-1));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, haciaU(1));
        };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), q0 = acc.pos.length / 3, P = [];
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv; P.push([uu, vv, hf(uu, vv)]); }
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const [uu, vv, hh] = P[i * (nv + 1) + j];
            const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
            const hu = (P[i1 * (nv + 1) + j][2] - P[i0 * (nv + 1) + j][2]) / ((i1 - i0) * (u1 - u0) / nu);
            const hv = (P[i * (nv + 1) + j1][2] - P[i * (nv + 1) + j0][2]) / ((j1 - j0) * (v1 - v0) / nv);
            const nn = Math.hypot(hu, hv, 1), nx = (-hu * ux + hv * uy) / nn, ny = (-hu * uy - hv * ux) / nn, l = sombra(nx, 1 / nn, -ny);
            const Q = E(uu, vv, hh), c = colf(uu, vv, hh);
            acc.pos.push(Q[0], Q[1], Q[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        const disco = (acc, u, v, h, Rr, n, col) => { const Cc = E(u, v, h);
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(acc, [Cc, E(u + Rr * Math.cos(a0), v + Rr * Math.sin(a0), h), E(u + Rr * Math.cos(a1), v + Rr * Math.sin(a1), h), Cc], col, [0, 1, 0]); } };
        const cil = (acc, u, v, h0, h1, Rr, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? Rr : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + Rr * Math.cos(a0), v + Rr * Math.sin(a0), h0), E(u + Rr * Math.cos(a1), v + Rr * Math.sin(a1), h0), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), h1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, Rb, n, tapa);
        };
        const nueva = () => malla.nueva();
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const aparte = (armar, u, v, h, orden) => {
          const a = nueva(); armar(a); if (!a.idx.length) return null;
          const P0 = E(u, v, h);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material({ desfase: 4 })); m.frustumCulled = false; m.renderOrder = orden || 4;
          m.position.set(P0[0], P0[1], P0[2]); scene.add(m); mats.push(m.material); return m;
        };
        const suelo = nueva(), sobre = nueva(), solido = nueva(), equipo = nueva(), tuboA = nueva(), valv = nueva(), plantas = nueva(), vid = nueva();
        const luces = [];
        const lampara = (u, v, h) => { twu(equipo, u, v, 0, u, v, h, 0.09, 6, cMetalO, null); twu(equipo, u, v, h, u + 0.9, v, h, 0.05, 4, cMetalO, null);
          caja(equipo, u + 0.6, u + 1.2, v - 0.2, v + 0.2, h - 0.25, h, cMetal); luces.push([u + 0.9, v, h - 0.35, 0.8]); };

        // ================= el suelo: selva, el derecho de vía chapeado, el camino de tierra
        const cu = Math.max(4, LM / 150);
        losa(suelo, -HL, HL, -WV, WV, cu, 4, H, (u, v) => {
          const av = Math.abs(v) + (ruido(u, v, 7, 2) - 0.5) * (2 + 2 * RC);   // la orilla del chapeo, irregular (a mano)
          const selva = v > 0 ? liso(BORDE - 3, BORDE + 2, av) : liso(DV - 1, DV + 3, av);
          const ch = cCh1.clone().lerp(cCh2, ruido(u, v, 11, 3));
          const sv = cSelvaS.clone().lerp(cSelvaS2, ruido(u, v, 17, 4));
          return ch.lerp(sv, selva).multiplyScalar(0.86 + 0.16 * ruido(u, v, 5, 5));
        });
        losa(sobre, -HL, HL, VCAM - 1.8, VCAM + 1.8, 3, 0.9, () => 0.09, (u, v) => {
          const c = cTierra.clone().multiplyScalar(0.86 + 0.16 * ruido(u, v, 2.6, 6));
          return Math.abs(Math.abs(v - VCAM) - 0.85) < 0.35 ? c.lerp(cRodada, 0.6) : c;
        });
        // la maleza que cierra el chapeo: matas bajas, más en las orillas y alguna junto al tubo
        // con realce, una huella de tierra pisada bajo el tubo: su sombra que lo separa del suelo claro a lo lejos
        if (RC > 0) { const hw = 0.5 + 1.6 * R * (0.6 + 0.4 * RC), cH = cTierra.clone().lerp(cHuella, 0.35 + 0.45 * RC);
          losa(sobre, -HL, HL, -hw, hw, 3, hw, () => 0.06, (u, v) => cH.clone().multiplyScalar((0.88 + 0.14 * ruido(u, v, 2.2, 11)) * (1 - 0.18 * (1 - Math.abs(v) / hw)))); }
        const nMat = Math.round(LM / 1.6 * Math.min(2.5, DV / 9) * (1 - 0.35 * RC));
        for (let i = 0; i < nMat; i++) {
          const u = -HL + LM * hz(i, 20), lado = hz(i, 21) < 0.5 ? -1 : 1, q = hz(i, 22);
          let v = lado * (q < 0.7 ? DV - 2.5 + 4 * hz(i, 23) : 1.3 + (DV - 3) * hz(i, 23));
          if (v > 0 && Math.abs(v - VCAM) < 2.2) v = VCAM + 2.4 * (hz(i, 24) < 0.5 ? -1 : 1);
          if (Math.abs(v) < 1.1 + (RC > 0 ? 1.6 * R : 0) || (Math.abs(u - UV) < 8 && Math.abs(v) < 7) || DS.otras.some((o) => Math.abs(u - o) < 8 && Math.abs(v) < 7)) continue;
          if (enEst(u, v)) continue;
          const s = (0.35 + 0.9 * hz(i, 25) * (Math.abs(v) > DV - 3 ? 1.2 : 0.6)) * (Math.abs(v) > DV - 3 ? 1 : 1 - 0.4 * RC), Pp = E(u, v, H(u, v) + s * 0.45);
          gema(plantas, Pp, s * (0.9 + 0.5 * hz(i, 26)), s * 0.6, s * (0.8 + 0.4 * hz(i, 27)), TAU * hz(i, 28), hz(i, 29) < 0.5 ? cMaleza : cMaleza2, false);
        }
        // la selva baja: árboles de 4–11 m (copas en una o dos capas; algún emergente), sin especie
        const areaS = LM * (2 * WV - BORDE - DV - 3), NT = Math.min(1500, Math.round(areaS / 48)), celda = Math.sqrt(areaS / Math.max(1, NT));
        let it = 0;
        for (const [va, vb] of [[BORDE + 1, WV - 2], [-WV + 2, -(DV + 2)]]) {
          for (let u = -HL + celda / 2; u < HL; u += celda) for (let v = va + celda / 2; v < vb; v += celda) {
            it++;
            const uu = u + (hz(it, 30) - 0.5) * celda * 0.9, vv = v + (hz(it, 31) - 0.5) * celda * 0.9;
            if (uu < -HL + 1 || uu > HL - 1 || enEst(uu, vv) || hz(it, 32) < 0.12) continue;
            if (EST && uu > US - 44 && uu < US + 44 && vv < -6 && vv > VF - 8) continue;
            const em = hz(it, 33) > 0.94, alto = em ? 11 + 5 * hz(it, 34) : 4 + 6 * hz(it, 34), z0 = H(uu, vv), cr = alto * (em ? 0.34 : 0.4);
            twu(plantas, uu, vv, z0 - 0.2, uu, vv, z0 + alto * 0.62, 0.14 + alto * 0.012, 5, cTronco, null);
            const ch = cHoja[Math.floor(hz(it, 35) * 3)].clone().multiplyScalar(0.85 + 0.25 * hz(it, 36));
            gema(plantas, E(uu, vv, z0 + alto * 0.74), cr * M, cr * 0.55 * M, cr * (0.85 + 0.3 * hz(it, 37)) * M, TAU * hz(it, 38), ch, em);
            if (!em && hz(it, 39) > 0.45) gema(plantas, E(uu + cr * 0.35, vv - cr * 0.2, z0 + alto * 0.9), cr * 0.65 * M, cr * 0.4 * M, cr * 0.6 * M, TAU * hz(it, 40), ch.clone().multiplyScalar(1.08), false);
          }
        }

        // ================= la carretera: hombros, asfalto, rayas, guardarraíl del lado del tubo
        if (CAR) {
          losa(sobre, -HL, HL, VC - 5.4, VC + 5.4, 6, 1.8, () => 0.1, (u, v) => cHombro.clone().multiplyScalar(0.88 + 0.14 * ruido(u, v, 3, 7)));
          losa(sobre, -HL, HL, VC - 3.6, VC + 3.6, 6, 1.8, () => 0.14, (u, v) => cAsfalto.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 7, 8)));
          for (const s of [-1, 1]) quad(sobre, [[-HL, VC + s * 3.35, 0.16], [HL, VC + s * 3.35, 0.16], [HL, VC + s * 3.2, 0.16], [-HL, VC + s * 3.2, 0.16]], cRaya);
          for (let u = -HL; u < HL - 3; u += 9) quad(sobre, [[u, VC - 0.07, 0.16], [u + 3, VC - 0.07, 0.16], [u + 3, VC + 0.07, 0.16], [u, VC + 0.07, 0.16]], cRayaC);
          const vg = VC - 5.7;
          for (let u = -HL + 1; u < HL; u += 4) caja(solido, u - 0.08, u + 0.08, vg - 0.08, vg + 0.08, 0, 0.78, cMetalO, cMetal);
          for (const z of [0.5, 0.68]) caja(equipo, -HL, HL, vg + 0.08, vg + 0.13, z - 0.08, z + 0.08, cMetal, cMetal);
        }

        // ================= el tubo: acero oxidado sobre apoyos, con sus juntas
        const ZB = ZT - R - 0.02;
        for (let u = -HL; u < HL; u += 24) twu(tuboA, u, 0, ZT, Math.min(HL, u + 24), 0, ZT, R, 16, cOx, null);
        for (let u = -HL + 6; u < HL; u += 12) twu(tuboA, u - 0.05, 0, ZT, u + 0.05, 0, ZT, R * 1.1, 16, cOx.clone().multiplyScalar(0.82), cOx.clone().multiplyScalar(0.82));
        for (let u = -HL + 3; u < HL; u += 6) {
          if (Math.abs(u - UV) < 1.5 || DS.otras.some((o) => Math.abs(u - o) < 1.5)) continue;
          caja(solido, u - 0.22, u + 0.22, -0.55, 0.55, -0.05, 0.3, cConcretoO, cConcreto);
          caja(equipo, u - 0.06, u + 0.06, -0.22, 0.22, 0.3, ZB, cMetalO, cMetal);
          caja(equipo, u - 0.1, u + 0.1, -0.28, 0.28, ZB - 0.06, ZB, cMetal);
        }
        // pulsos del crudo sobre el tubo (y sobre el múltiple de la estación)
        const DASH = [], dash = nueva();
        const pulsos = (pts, ancho, zz, vel) => {
          let s = 0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], Lk = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.floor(Lk / 2.4)), du = (ub - ua) / (Lk || 1), dv = (vb - va) / (Lk || 1);
            for (let q = 0; q < n; q++) {
              const f0 = (q + 0.1) / n, f1 = (q + 0.9) / n, A = [ua + (ub - ua) * f0, va + (vb - va) * f0], B = [ua + (ub - ua) * f1, va + (vb - va) * f1], i0 = dash.pos.length / 3;
              for (const [a, e] of [[A, -1], [B, -1], [B, 1], [A, 1]]) { const Q = E(a[0] - dv * e * ancho, a[1] + du * e * ancho, zz); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push({ i0, s: s + Lk * (q + 0.5) / n, vel });
            }
            s += Lk;
          }
        };
        pulsos([[-HL, 0], [HL, 0]], R * 0.62, ZT + R + 0.015, 6);

        // ================= las válvulas de línea: compuerta con volante, en su predio cercado
        const valvula = (acc, ua, pr) => {
          const cv = pr ? cValv : cMetal, cvO = pr ? cValvO : cMetalO;
          caja(solido, ua - 0.9, ua + 0.9, -0.75, 0.75, -0.05, 0.32, cConcretoO, cConcreto);
          caja(acc, ua - 0.22, ua + 0.22, -0.3, 0.3, 0.32, Math.max(0.4, ZT - R * 1.55), cvO, cv);                                 // el pie
          for (const s of [-1, 1]) {                                                                                  // bridas y pernos
            twu(acc, ua + s * 0.36, 0, ZT, ua + s * 0.44, 0, ZT, R * 2.0, 16, cvO, cv);
            for (let j = 0; j < 8; j++) { const a = TAU * j / 8, rv = R * 1.75 * Math.cos(a), rz = R * 1.75 * Math.sin(a);
              twu(acc, ua + s * 0.3, rv, ZT + rz, ua + s * 0.5, rv, ZT + rz, 0.022, 4, cMetalO, null); }
          }
          twu(acc, ua - 0.36, 0, ZT, ua + 0.36, 0, ZT, R * 1.55, 16, cv, cvO);                                       // el cuerpo
          cil(acc, ua, 0, ZT, ZT + 0.62, R * 1.15, 14, cv, cvO);                                                       // el bonete
          cil(acc, ua, 0, ZT + 0.62, ZT + 0.7, R * 1.5, 14, cvO, cv);
          for (const s of [-1, 1]) twu(acc, ua + s * 0.11, 0, ZT + 0.7, ua + s * 0.11, 0, ZT + 1.18, 0.025, 5, cvO, null);   // el yugo
          caja(acc, ua - 0.15, ua + 0.15, -0.05, 0.05, ZT + 1.14, ZT + 1.2, cvO, cv);
          twu(acc, ua, 0, ZT + 0.7, ua, 0, ZT + 1.42, 0.022, 6, cMetal, null);                                           // el vástago
          const rw = 0.34, zw = ZT + 1.3;                                                                              // el volante
          for (let j = 0; j < 18; j++) { const a0 = TAU * j / 18, a1 = TAU * (j + 1) / 18;
            twu(acc, ua + rw * Math.cos(a0), rw * Math.sin(a0), zw, ua + rw * Math.cos(a1), rw * Math.sin(a1), zw, 0.028, 5, pr ? cVolante : cMetalO, null); }
          for (let j = 0; j < 3; j++) { const a = TAU * j / 3 + 0.3; twu(acc, ua, 0, zw, ua + rw * Math.cos(a), rw * Math.sin(a), zw, 0.018, 4, cvO, null); }
          twu(acc, ua + 0.08, -R * 1.5, ZT - 0.05, ua + 0.08, -R * 1.5 - 0.1, ZT - 0.05, 0.03, 6, cMetal, cMetalO);   // el tornillo de pruebas
        };
        const predio = (ua) => {
          losa(sobre, ua - 6.5, ua + 6.5, -5.5, 4.2, 1.6, 1.6, () => 0.07, (a, b) => cGrava.clone().multiplyScalar(0.86 + 0.16 * ruido(a, b, 1.4, 9)));
          const P = [[ua - 6.5, -5.5], [ua + 6.5, -5.5], [ua + 6.5, 4.2], [ua - 6.5, 4.2], [ua - 6.5, -5.5]];
          for (let k = 0; k + 1 < P.length; k++) {
            const [a0, b0] = P[k], [a1, b1] = P[k + 1], Lk = Math.hypot(a1 - a0, b1 - b0), n = Math.ceil(Lk / 2.4);
            for (let j = 0; j <= n; j++) { const f = j / n, u = a0 + (a1 - a0) * f, v = b0 + (b1 - b0) * f;
              if (k === 2 && Math.abs(u - (ua + 2)) < 1.6) continue;                                                      // la puerta, del lado del camino
              if (Math.abs(v) < 0.6 && Math.abs(u - ua) > 6) continue;                                                     // por donde pasa el tubo
              twu(solido, u, v, 0, u, v, 1.9, 0.05, 5, cMetalO, null); }
            for (const z of [0.9, 1.75]) {
              const seg = k === 2 ? [[a0, ua + 3.6], [ua + 0.4, a1]] : (k === 1 || k === 3 ? [[b0, b0 > b1 ? 0.6 : -0.6], [b0 > b1 ? -0.6 : 0.6, b1]] : [[0, 1]]);
              for (const [s0, s1] of seg) {
                if (k === 2) twu(solido, s0, 4.2, z, s1, 4.2, z, 0.015, 3, cMetal, null);
                else if (k === 1 || k === 3) twu(solido, a0, s0, z, a0, s1, z, 0.015, 3, cMetal, null);
                else twu(solido, a0, b0, z, a1, b1, z, 0.015, 3, cMetal, null);
              }
            }
          }
          lampara(ua + 5.6, -4.8, 6.0);
        };
        predio(UV); valvula(valv, UV, true);
        DS.otras.forEach((u) => { predio(u); valvula(equipo, u, false); });
        // la fuga: una mancha chica a su pie y el material absorbente (aparecen con la fase)
        const mMancha = aparte((a) => {
          const n = 28, q = a.pos.length / 3, l = sombra(0, 1, 0), Cc = E(UV + 0.2, -0.6, 0.1);
          a.pos.push(Cc[0], Cc[1], Cc[2]); a.col.push(cMancha.r * l, cMancha.g * l, cMancha.b * l);
          for (let i = 0; i < n; i++) { const t = TAU * i / n, rr = 2.4 * (0.75 + 0.18 * Math.sin(3 * t + 1) + 0.1 * Math.sin(7 * t + 2)), P = E(UV + 0.2 + rr * Math.cos(t) * 1.2, -0.6 + rr * Math.sin(t), 0.1);
            const c = cMancha.clone().multiplyScalar(1.15); a.pos.push(P[0], P[1], P[2]); a.col.push(c.r * l, c.g * l, c.b * l); }
          for (let i = 0; i < n; i++) a.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
        }, UV + 0.2, -0.6, 0.1, 3);
        const mAbs = aparte((a) => {
          for (const [u0, v0, u1, v1] of [[UV - 3.4, -3.6, UV - 1.2, -3.9], [UV + 0.4, -3.9, UV + 3.2, -3.5], [UV + 3.6, -2.6, UV + 3.9, 0.8], [UV - 3.6, 1.6, UV - 1.4, 2.1]])
            twu(a, u0, v0, 0.24, u1, v1, 0.24, 0.13, 10, cAbsorbe, cAbsorbe.clone().multiplyScalar(0.85));
          for (const [u, v] of [[UV - 1.6, -2.2], [UV + 1.4, -1.9], [UV + 2.1, 1.2]]) caja(a, u - 0.3, u + 0.3, v - 0.3, v + 0.3, 0.1, 0.14, cAbsorbe);
        }, UV, -0.6, 0.1, 4);
        if (mMancha) mMancha.scale.setScalar(0.001);
        if (mAbs) mAbs.visible = false;

        // ================= la estación de bombeo (genérica): patio, múltiple, bombas, tanques, caseta, cerco
        let fanes = [];
        if (EST) {
          const u0 = US - 34, u1 = US + 34, v0 = VF, v1 = -12;
          losa(sobre, u0, u1, v0, v1, 3, 3, () => 0.08, (a, b) => cGrava.clone().multiplyScalar(0.84 + 0.18 * ruido(a, b, 2.2, 10)));
          // el cerco, con su portón del lado de la carretera de acceso
          const P = [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]];
          for (let k = 0; k + 1 < P.length; k++) {
            const [a0, b0] = P[k], [a1, b1] = P[k + 1], Lk = Math.hypot(a1 - a0, b1 - b0), n = Math.ceil(Lk / 3);
            for (let j = 0; j <= n; j++) { const f = j / n, u = a0 + (a1 - a0) * f, v = b0 + (b1 - b0) * f;
              if (k === 1 && Math.abs(v - VP) < 3) continue;
              twu(solido, u, v, 0, u, v, 2.2, 0.06, 5, cMetalO, null); }
            for (const z of [1.0, 2.1]) {
              if (k === 1) { twu(solido, u1, v0, z, u1, VP - 3, z, 0.018, 3, cMetal, null); twu(solido, u1, VP + 3, z, u1, v1, z, 0.018, 3, cMetal, null); }
              else twu(solido, a0, b0, z, a1, b1, z, 0.018, 3, cMetal, null);
            }
          }
          // el múltiple: toma el tubo en US−26, baja a las bombas y lo devuelve en US+26; la válvula de bloqueo entre las tomas
          const ZM = ZT;
          const lazo = [[US - 26, 0], [US - 26, -20.5], [US + 8, -20.5]], vuelta = [[US - 12, -25.5], [US + 26, -25.5], [US + 26, 0]];
          for (const L of [lazo, vuelta]) {
            for (let k = 0; k + 1 < L.length; k++) twu(tuboA, L[k][0], L[k][1], ZM, L[k + 1][0], L[k + 1][1], ZM, R * 0.85, 14, cOx, null);
            for (const [u, v] of L) cil(tuboA, u, v, ZM - R * 1.0, ZM + R * 1.0, R * 1.05, 12, cOx.clone().multiplyScalar(0.88), cOx);
            for (let k = 0; k + 1 < L.length; k++) { const [a0, b0] = L[k], [a1, b1] = L[k + 1], Lk = Math.hypot(a1 - a0, b1 - b0);
              for (let s = 3; s < Lk - 1; s += 6) { const u = a0 + (a1 - a0) * s / Lk, v = b0 + (b1 - b0) * s / Lk; caja(solido, u - 0.3, u + 0.3, v - 0.3, v + 0.3, 0, ZM - R * 0.85, cConcretoO, cConcreto); } }
            pulsos(L, R * 0.5, ZM + R * 0.85 + 0.015, 5);
          }
          valvula(equipo, US, false);
          for (const u of [US - 20, US + 20]) { cil(equipo, u, VCAM < 0 ? 0 : -0.01, ZT, ZT + 0.5, R * 0.9, 12, cMetal, cMetalO); }
          // el techo de las bombas sobre sus columnas
          for (const u of [US - 14, US - 2, US + 10]) for (const v of [-28, -18]) caja(solido, u - 0.18, u + 0.18, v - 0.18, v + 0.18, 0, 4.6, cMetalO, cMetal);
          for (const v of [-28, -18]) caja(solido, US - 14.2, US + 10.2, v - 0.15, v + 0.15, 4.4, 4.7, cMetalO);
          quad(solido, [[US - 14.6, -28.6, 4.75], [US + 10.6, -28.6, 4.75], [US + 10.6, -17.4, 5.2], [US - 14.6, -17.4, 5.2]], cTecho, [0, 1, 0]);
          quad(solido, [[US - 14.6, -28.6, 4.68], [US + 10.6, -28.6, 4.68], [US + 10.6, -17.4, 5.13], [US - 14.6, -17.4, 5.13]], cTecho.clone().multiplyScalar(0.6), [0, -1, 0]);
          caja(solido, US - 14, US + 10, -28, -18, 0.08, 0.22, cConcretoO, cConcreto);
          // tres bombas: patín, voluta, acople, motor con aletas y ventilador; succión y descarga al múltiple
          [US - 10, US - 2, US + 6].forEach((ub, j) => {
            caja(equipo, ub - 2.0, ub + 2.0, -23.6, -22.4, 0.22, 0.45, cMetalO, cMetal);
            twu(equipo, ub - 1.3, -23, 0.95, ub - 0.5, -23, 0.95, 0.48, 16, cBomba, cBombaO);
            twu(equipo, ub - 0.5, -23, 0.95, ub - 0.1, -23, 0.95, 0.12, 10, cMetal, null);
            twu(equipo, ub - 0.1, -23, 0.95, ub + 1.6, -23, 0.95, 0.46, 16, cMotor, cMotor.clone().multiplyScalar(0.8));
            for (let s = 0.1; s < 1.6; s += 0.22) twu(equipo, ub + s, -23, 0.95, ub + s + 0.05, -23, 0.95, 0.5, 16, cMotor.clone().multiplyScalar(0.85), null);
            caja(equipo, ub + 0.4, ub + 0.9, -23.25, -22.75, 1.4, 1.65, cMotor.clone().multiplyScalar(0.85));
            twu(equipo, ub - 0.9, -23, 1.4, ub - 0.9, -23, ZT, 0.1, 10, cOxido, null);
            twu(equipo, ub - 0.9, -23, ZT, ub - 0.9, -20.5, ZT, 0.1, 10, cOxido, null);
            twu(equipo, ub - 0.9, -23.3, 0.95, ub - 0.9, -25.5, 0.95, 0.1, 10, cOxido, null);
            twu(equipo, ub - 0.9, -25.5, 0.95, ub - 0.9, -25.5, ZT, 0.1, 10, cOxido, null);
            const f = aparte((a) => { for (let k = 0; k < 4; k++) { const t = TAU * k / 4 + 0.4; twu(a, ub + 1.72, -23, 0.95, ub + 1.72, -23 + 0.34 * Math.cos(t), 0.95 + 0.34 * Math.sin(t), 0.06, 4, cMetalO, null); } },
              ub + 1.72, -23, 0.95, 5);
            if (f) fanes.push({ m: f, w: 6 + 0.7 * j });
            cil(equipo, ub + 1.66, -23, 0.5, 0.52, 0.0, 4, cMetal);
          });
          // dos tanques genéricos en su dique: anillos, techo cónico, escalera, baranda (solo con tanques)
          if (TQ) {
          caja(solido, US - 30, US + 16, -61, -60.4, 0, 1.0, cConcretoO, cConcreto);
          caja(solido, US - 30, US + 16, -36.6, -36, 0, 1.0, cConcretoO, cConcreto);
          caja(solido, US - 30, US - 29.4, -61, -36, 0, 1.0, cConcretoO, cConcreto);
          caja(solido, US + 15.4, US + 16, -61, -36, 0, 1.0, cConcretoO, cConcreto);
          for (const [ut, rt, ht] of [[US - 17, 7, 8.5], [US + 4, 6, 7.5]]) {
            cil(equipo, ut, -48.5, 0, ht, rt, 28, cTanque, null);
            for (let z = 1.6; z < ht; z += 1.6) cil(equipo, ut, -48.5, z - 0.06, z + 0.06, rt + 0.04, 28, cTanqueO, null);
            cil(equipo, ut, -48.5, ht, ht + rt * 0.22, rt + 0.15, 28, cTecho, null, 0.4);
            disco(equipo, ut, -48.5, ht + rt * 0.22, 0.4, 8, cMetal);
            for (let k = 0; k < 20; k++) { const a = TAU * k / 20; twu(equipo, ut + (rt + 0.05) * Math.cos(a), -48.5 + (rt + 0.05) * Math.sin(a), ht, ut + (rt + 0.05) * Math.cos(a), -48.5 + (rt + 0.05) * Math.sin(a), ht + 1.0, 0.025, 3, cMetalO, null); }
            for (let k = 0; k < 20; k++) { const a0 = TAU * k / 20, a1 = TAU * (k + 1) / 20; twu(equipo, ut + (rt + 0.05) * Math.cos(a0), -48.5 + (rt + 0.05) * Math.sin(a0), ht + 1.0, ut + (rt + 0.05) * Math.cos(a1), -48.5 + (rt + 0.05) * Math.sin(a1), ht + 1.0, 0.025, 3, cMetalO, null); }
            for (const dv of [-0.35, 0.35]) twu(equipo, ut + dv, -48.5 + rt + 0.25, 0, ut + dv, -48.5 + rt + 0.25, ht + 1.0, 0.04, 4, cMetalO, null);
            for (let z = 0.4; z < ht; z += 0.4) twu(equipo, ut - 0.35, -48.5 + rt + 0.25, z, ut + 0.35, -48.5 + rt + 0.25, z, 0.02, 3, cMetalO, null);
            twu(equipo, ut, -48.5 + rt, 0.7, ut, -25.5 - 0.3, 0.7, 0.12, 10, cOxido, null);
            twu(equipo, ut, -25.8, 0.7, ut, -25.5, ZT, 0.12, 10, cOxido, null);
          }
          }
          // la caseta: muros con zócalo, ventanas, puerta, alero, aire acondicionado
          const c0 = US + 17, c1 = US + 27, d0 = -38, d1 = -31;
          caja(solido, c0 - 0.3, c1 + 0.3, d0 - 0.3, d1 + 0.3, 0, 0.3, cConcretoO, cConcreto);
          caja(solido, c0, c1, d0, d1, 0.3, 3.4, cMuroO, cMuro);
          caja(solido, c0 - 0.05, c1 + 0.05, d0 - 0.05, d1 + 0.05, 0.3, 0.7, cConcretoO);
          quad(solido, [[c0 - 1.0, d0 - 1.0, 3.5], [c1 + 1.0, d0 - 1.0, 3.5], [c1 + 1.0, d1 + 1.2, 3.85], [c0 - 1.0, d1 + 1.2, 3.85]], cTecho, [0, 1, 0]);
          quad(solido, [[c0 - 1.0, d0 - 1.0, 3.42], [c1 + 1.0, d0 - 1.0, 3.42], [c1 + 1.0, d1 + 1.2, 3.77], [c0 - 1.0, d1 + 1.2, 3.77]], cTecho.clone().multiplyScalar(0.6), [0, -1, 0]);
          for (const uw of [c0 + 1.5, c0 + 4.2, c1 - 1.6]) {
            quad(vid, [[uw - 0.8, d1 + 0.03, 1.4], [uw + 0.8, d1 + 0.03, 1.4], [uw + 0.8, d1 + 0.03, 2.5], [uw - 0.8, d1 + 0.03, 2.5]], cVidrio, haciaV(1));
            caja(solido, uw - 0.9, uw + 0.9, d1, d1 + 0.12, 1.3, 1.4, cMetal);
          }
          for (const vw of [d0 + 2.2, d1 - 2.2]) quad(vid, [[c1 + 0.03, vw - 0.7, 1.4], [c1 + 0.03, vw + 0.7, 1.4], [c1 + 0.03, vw + 0.7, 2.5], [c1 + 0.03, vw - 0.7, 2.5]], cVidrio, haciaU(1));
          quad(solido, [[c0 + 6.4, d1 + 0.04, 0.3], [c0 + 7.4, d1 + 0.04, 0.3], [c0 + 7.4, d1 + 0.04, 2.5], [c0 + 6.4, d1 + 0.04, 2.5]], cMetalO, haciaV(1));
          caja(equipo, c0 + 2.5, c0 + 3.6, d0 - 0.6, d0, 1.6, 2.4, cMetal, cMetal);
          luces.push([c0 + 6.9, d1 + 0.5, 2.8, 0.7]);
          // el generador: caja con rejillas y su escape
          const vg = TQ ? -54 : -41.5;                                          // sin tanques, junto al fondo del patio corto
          caja(equipo, US + 20, US + 26, vg, vg + 2.5, 0.2, 2.4, cMotor.clone().multiplyScalar(0.8), cMotor);
          for (let u = US + 20.5; u < US + 26; u += 0.5) caja(equipo, u, u + 0.12, vg + 2.5, vg + 2.58, 0.6, 2.0, cMetalO);
          twu(equipo, US + 25, vg + 1.3, 2.4, US + 25, vg + 1.3, 3.6, 0.1, 8, cMetalO, null);
          // lámparas del patio
          for (const [u, v] of [[u0 + 2, v1 - 2], [u1 - 2, v1 - 2], [u0 + 2, v0 + 2], [u1 - 2, v0 + 2], [US - 2, -29.5]]) lampara(u, v, u === US - 2 ? 4.2 : 8);
        }

        // ================= poner las mallas
        poner(suelo, { desfase: 2 }, 2);
        poner(sobre, { desfase: 3 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(equipo, {}, 4);
        poner(plantas, {}, 3);
        const mTubo = poner(tuboA, {}, 4), mValv = poner(valv, {}, 4), mVid = poner(vid, { desfase: 3 }, 4);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 5 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mats.push(matDash);
        const colDash = gDash.attributes.color.array, lTop = sombra(0, 1, 0);
        // el tono del tubo: de óxido a agua (por canal, sobre los colores ya sombreados)
        const tinte = (mesh, cA, cB) => { if (!mesh) return null; const col = mesh.geometry.attributes.color, a = Float32Array.from(col.array), b = new Float32Array(a.length);
          const kr = cB.r / Math.max(1e-4, cA.r), kg = cB.g / Math.max(1e-4, cA.g), kb = cB.b / Math.max(1e-4, cA.b);
          for (let i = 0; i < a.length; i += 3) { b[i] = a[i] * kr; b[i + 1] = a[i + 1] * kg; b[i + 2] = a[i + 2] * kb; }
          return { col, a, b, k: -1 }; };
        const TT = tinte(mTubo, cOx, cAg), TV = tinte(mValv, cValv, cAcento);
        const FONDO = cOx.clone().multiplyScalar(lTop), BANDA = cAg.clone().multiplyScalar(lTop * 1.05);

        // técnicos genéricos: uno en cuclillas junto a la válvula, otro hablando; los demás caminan por el camino de tierra
        const NP = clamp(p.personas === undefined ? 3 : p.personas | 0, 0, 4);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), C("costa").multiplyScalar(0.85), C("tierra_alta").multiplyScalar(0.8)];
        const GENTE = []; for (let i = 0; i < NP; i++) GENTE.push({ f0: hz(i, 100), vel: 1.0 + 0.35 * hz(i, 101) });
        const flP = NP ? ctx.flota("persona", NP, { tamano: 1, lev: 0.07, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => (i === 0 ? "cuclillas" : i === 1 ? "hablar" : "caminar") }) : null;

        // las luces: puntos y, de noche, su charco
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(Math.max(1, NL) * 3), aP = new Float32Array(Math.max(1, NL) * 2);
        luces.forEach(([u, v, h, a], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = 2.2; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        if (noche && NL) { const ch = nueva();
          luces.forEach(([u, v, h]) => { const q = ch.pos.length / 3, Rr = Math.min(9, h * 1.15 + 1.5), n = 18, c0 = cLuz.clone().multiplyScalar(0.14);
            const Cc = E(u, v, 0.2); ch.pos.push(Cc[0], Cc[1], Cc[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + Rr * Math.cos(TAU * i / n), v + Rr * Math.sin(TAU * i / n), 0.2); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh); }

        const ejeU = new THREE.Vector3(ux, 0, -uy).normalize();
        MAQ.OLEODUCTO.piezas[p.id] = { W, valvula: UV, estacion: US, DV, ZT };
        return { id: p.id, M, ux, uy, W, E, UV, mats, vidrio: mVid ? mVid.material : null, BV: noche ? 1.7 : 1.0,
          DASH, colDash, gDash, FONDO, BANDA, cFCrudo, TT, TV, mMancha, mAbs, fanes, ejeU, flP, GENTE, matP };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (s.vidrio && s.vidrio.uniforms && s.vidrio.uniforms.uBrillo) s.vidrio.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // las fases («la fase manda»): sin evento, el crudo corre y los técnicos están
        const fl = ctx.faseEscrita(s.id, "fluir") ? clamp(ctx.fase(s.id, "fluir"), 0, 1) : 1;
        const ag = clamp(ctx.fase(s.id, "agua"), 0, 1), fu = clamp(ctx.fase(s.id, "fuga"), 0, 1);
        const pe = ctx.faseEscrita(s.id, "personas") ? clamp(ctx.fase(s.id, "personas"), 0, 1) : 1;
        const kFl = fl * (1 - ag);
        // el tono del tubo y de la válvula principal (sin acumular: se recalcula de la fase)
        for (const [T, k] of [[s.TT, ag], [s.TV, 0.85 * ctx.suave(0, 1, fu)]]) {
          if (!T || Math.abs(T.k - k) < 1e-4) continue;
          const c = T.col.array; for (let i = 0; i < c.length; i++) c[i] = T.a[i] + (T.b[i] - T.a[i]) * k;
          T.col.needsUpdate = true; T.k = k;
        }
        // los pulsos: el crudo corre (fluir); con agua, la banda queda quieta en el tono del agua
        const f0r = s.FONDO.r + (s.BANDA.r - s.FONDO.r) * ag, f0g = s.FONDO.g + (s.BANDA.g - s.FONDO.g) * ag, f0b = s.FONDO.b + (s.BANDA.b - s.FONDO.b) * ag;
        for (const D of s.DASH) {
          const f = (((D.s / 10 - t * D.vel / 10) % 1) + 1) % 1, a = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3) * kFl;
          const rr = f0r + (s.cFCrudo.r - f0r) * a, gg = f0g + (s.cFCrudo.g - f0g) * a, bb = f0b + (s.cFCrudo.b - f0b) * a;
          for (let j = 0; j < 4; j++) { const o = (D.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // la fuga: la mancha crece hasta su tamaño chico; el absorbente llega después
        if (s.mMancha) s.mMancha.scale.setScalar(Math.max(0.001, ctx.suave(0, 0.7, fu)));
        if (s.mAbs) { const ka = ctx.suave(0.55, 1, fu); s.mAbs.visible = ka > 0.01; s.mAbs.scale.set(1, Math.max(0.001, ka), 1); }
        // los ventiladores de los motores giran con el bombeo
        for (const F of s.fanes) F.m.quaternion.setFromAxisAngle(s.ejeU, F.w * t * kFl);
        // los técnicos
        if (s.flP) {
          s.GENTE.forEach((g, i) => {
            if (i === 0) { const [px, py] = s.W(s.UV + 0.9, -1.25), [qx, qy] = s.W(s.UV + 0.2, -0.2); s.flP.poner(i, px, py, qx - px, qy - py, pe, 0, 0); return; }
            if (i === 1) { const [px, py] = s.W(s.UV - 1.6, -2.3), [qx, qy] = s.W(s.UV + 0.9, -1.25); s.flP.poner(i, px, py, qx - px, qy - py, pe, 0, 0); return; }
            const Lr = 60, ua = s.UV + 8 + (i - 2) * 6;
            let x = ((g.f0 * 2 * Lr + t * g.vel) % (2 * Lr) + 2 * Lr) % (2 * Lr), dir = 1;
            if (x > Lr) { x = 2 * Lr - x; dir = -1; }
            const [px, py] = s.W(ua + x, 5.2 + (i === 2 ? -0.6 : 0.6));
            s.flP.poner(i, px, py, dir * s.ux, dir * s.uy, pe, 0, g.vel);
          });
          s.flP.listo();
        }
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
