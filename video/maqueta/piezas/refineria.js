// Pieza «refineria» (ficha: refineria.json; reglas: scripts/maqueta_tipos/refineria.py): una REFINERÍA GENÉRICA, pequeña y
// sencilla, de mediados del siglo XX, tierra adentro, en bloque-diagrama (esquema, no a escala: ni la altura ni el número de
// torres o de tanques, ni el color, ni la disposición son datos; sin texto, marca ni rótulo). Centrada en `lugar` y orientada
// por `rumbo` (u: de la entrada del crudo, al oeste del eje, hacia la antorcha; v: a su izquierda). METROS × `tamano`;
// h = altura sobre el pie del bloque (el suelo del bloque está a LT = 3 m).
// - LA ENTRADA (u −220): el ducto que trae el crudo entra por el borde sobre durmientes, con su válvula de volante, y llena
//   el PATIO DE TANQUES (2–12 tanques genéricos de techo cónico con anillos, escalera y baliza) dentro de su dique.
// - EL PROCESO (u −70…100): el RACK DE TUBERÍA de dos pisos sobre marcos de acero con su enfriador de aire arriba y las
//   bombas debajo; el HORNO (caja con costillas sobre patas, quemadores abajo, zona de convección y su CHIMENEA alta); la
//   TORRE de destilación atmosférica (con `torres` > 1, columnas menores) con plataformas, escalera y la línea de cabeza;
//   intercambiadores y tambores horizontales; al sur, las unidades menores: un horno chico con su chimenea, tres reactores de
//   domo y un reactor alto con su separador.
// - LA SALIDA (u 100…220): el ducto de producto que sale por el borde del este y la línea de la ANTORCHA (tambor, torre con
//   vientos y la llama arriba).
// - ALREDEDOR: la caseta eléctrica / cuarto de control con su subestación, el camino con su portón, la cerca perimetral, postes
//   de luz y árboles fuera de la cerca.
// - CON VIDA: la llama de la antorcha titila, el humo sale de las chimeneas, el crudo corre en pulsos (el acento, abstracto)
//   del ducto a los tanques, de los tanques al horno y por el rack, y el producto sale por el ducto del este; los quemadores
//   brillan; operarios genéricos atienden el horno y el múltiple de tanques, uno de pie junto a la torre y otros caminan.
// LAS FASES (ctx.fase(id, nombre); «la fase manda»):
//   operar (escrita: 0 = quieta, 1 = opera; sin escribir, `operando`) · apagar (escrita: 0–1; sin escribir, `apagada`):
//   0–0.35 la llama de la antorcha se encoge y se apaga; 0.05–0.55 el humo deja de salir; 0–0.6 los pulsos se detienen y los
//   quemadores se apagan. La planta queda quieta, entera (sin derrumbe); las luces de seguridad siguen de noche.
// De noche (ES.noche): postes con su charco de luz, ventanas de la caseta, balizas de la torre, la chimenea y los tanques, el
//   brillo de los quemadores y de la llama. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); el azar fijo es ctx.hash.
// PUBLICA en MAQ.REFINERIA: LT, U0, U1, V0, tanquesPos(n), piezas[id] = {W, E, tanques, estado: {operar, apagar}}.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const LT = 3, U0 = -220, U1 = 220, V0 = 145, FU = 192, FV = 122;   // el bloque y la cerca
  const RK0 = -72, RK1 = 100, RH1 = 5.5, RH2 = 9;                    // el rack (u, y sus dos pisos)
  const HU = -22, HV = 18;                                           // el horno (centro)
  const AU = 165, AV = 86, AH = 48;                                  // la antorcha
  const tanquesPos = (n) => {
    const nr = n <= 4 ? 2 : 3, o = [];
    for (let i = 0; i < n; i++) o.push([-170 + 24 * Math.floor(i / nr), 44 + 26 * (i % nr)]);
    return o;
  };
  MAQ.REFINERIA = { LT, U0, U1, V0, tanquesPos, piezas: {} };

  MAQ.PIEZAS.refineria = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.5).multiplyScalar(0.86), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.8);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.9), cGravaO = cGrava.clone().multiplyScalar(0.85);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.3).multiplyScalar(0.72), cTierraO = cTierra.clone().multiplyScalar(0.7);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.2 : 0.9), cRaya = tonos.muro.clone().lerp(tonos.medio, 0.3);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.74);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.3), cTecho = tonos.techo.clone().lerp(tonos.linea, 0.25);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(dia ? 1.0 : 1.1), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cAcero = tonos.secundario.clone().lerp(tonos.asfalto, 0.35).multiplyScalar(oscuro ? 1.3 : 0.95), cAceroO = cAcero.clone().multiplyScalar(0.72);
      const cTanque = tonos.muro.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(oscuro ? 1.0 : 1.02), cTanqueO = cTanque.clone().multiplyScalar(0.8);
      const cTorre = tonos.muro.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.05 : 0.98), cTorreO = cTorre.clone().multiplyScalar(0.74);
      const cHorno = tonos.techo.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscuro ? 1.3 : 0.95), cHornoO = cHorno.clone().multiplyScalar(0.72);
      const cChim = tonos.asfalto.clone().lerp(tonos.techo, 0.35).multiplyScalar(oscuro ? 1.4 : 0.9), cChimB = tonos.muro.clone().multiplyScalar(0.95);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(dia ? 1.05 : 1.15), cTubo2 = cTubo.clone().lerp(tonos.secundario, 0.25);
      const cTubo3 = cTubo.clone().lerp(tonos.techo, 0.3);
      const cBomba = tonos.secundario.clone().lerp(tonos.linea, 0.3), cBombaO = cBomba.clone().multiplyScalar(0.72);
      const cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.8);
      const cCopa = tonos.verde.clone().lerp(tonos.campo, 0.2).multiplyScalar(0.82), cCopa2 = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(0.7);
      const cLuz = C("luces", "acento"), cFuego = tonos.mal.clone().lerp(C("luz", "luces"), 0.5), cNucleo = C("luz", "luces").lerp(tonos.muro, 0.2);
      const cVidrio = noche ? cLuz.clone().multiplyScalar(1.2) : tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55);
      const cHumo = noche ? tonos.secundario.clone().lerp(tonos.techo, 0.5) : C("costa").lerp(tonos.secundario, 0.45);
      const cFCrudo = C("acento").lerp(tonos.mal, 0.25).multiplyScalar(oscuro ? 1.6 : 1.15);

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
      // una bola (copa, bocanada) en coordenadas crudas alrededor de Cc
      const bola = (acc, Cc, R, col, nlo, nla, sy) => {
        const P = (i, j) => { const th = -Math.PI / 2 + Math.PI * i / nla, ph = TAU * j / nlo; return [Cc[0] + R * Math.cos(th) * Math.cos(ph), Cc[1] + R * sy * Math.sin(th), Cc[2] + R * Math.cos(th) * Math.sin(ph)]; };
        for (let i = 0; i < nla; i++) for (let j = 0; j < nlo; j++) {
          const A = P(i, j), B = P(i, j + 1), Cq = P(i + 1, j + 1), Dq = P(i + 1, j);
          const m = [(A[0] + Cq[0]) / 2 - Cc[0], (A[1] + Cq[1]) / 2 - Cc[1], (A[2] + Cq[2]) / 2 - Cc[2]];
          cara(acc, i === 0 ? [Dq, Cq, B, A] : [A, B, Cq, Dq], col, m);
        }
      };

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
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
        const lTop = sombra(0, 1, 0);
        const losa = (acc, u0, u1, v0, v1, cu, cv, hf, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv));
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            cara(acc, [[a, e], [b, e], [b, f], [a, f]].map(([uu, vv]) => E(uu, vv, hf(uu, vv))), colf((a + b) / 2, (e + f) / 2), [0, 1, 0]);
          }
        };
        const disco = (acc, u, v, h, R, n, col) => { const Cc = E(u, v, h);
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n; cara(acc, [Cc, E(u + R * Math.cos(a0), v + R * Math.sin(a0), h), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h), Cc], col, [0, 1, 0]); } };
        const cil = (acc, u, v, h0, h1, R, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), h0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), h0), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), h1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), h1)], col,
              [Math.cos(am) * ux - Math.sin(am) * uy, 0, -(Math.cos(am) * uy + Math.sin(am) * ux)]); }
          if (tapa) disco(acc, u, v, h1, Rb, n, tapa);
        };
        // un domo (arriba dir = 1, abajo dir = −1) sobre un cilindro de radio R
        const domo = (acc, u, v, h, R, n, col, dir, alto) => {
          const k = 4, Hd = (alto || 0.55) * R;
          for (let i = 0; i < k; i++) { const a = Math.PI / 2 * i / k, b = Math.PI / 2 * (i + 1) / k;
            cil(acc, u, v, h + dir * Hd * Math.sin(a), h + dir * Hd * Math.sin(b), R * Math.cos(a), n, col, null, Math.max(0.02, R * Math.cos(b))); }
        };
        const nueva = () => malla.nueva();
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };

        const suelo = nueva(), solido = nueva(), equipo = nueva(), tubos = nueva(), vid = nueva(), dash = nueva(), arbol = nueva(), brasa = nueva();
        const luces = [];      // [u, v, h, alfa, clase] (0 poste, 1 ventana, 2 baliza, 3 llama, 4 quemador)
        const charcos = [];
        const NT = clamp(p.tanques | 0, 2, 12), NTW = clamp(p.torres | 0, 1, 4);
        const TQ = tanquesPos(NT).map(([u, v], i) => ({ u, v, R: 7.5 + 1.5 * hz(i, 3), h: 10 + 3 * hz(i, 4) }));
        const nr = NT <= 4 ? 2 : 3, ncol = Math.ceil(NT / nr);
        const DU0 = -184, DU1 = -170 + 24 * (ncol - 1) + 14, DV0 = 30, DV1 = 44 + 26 * (nr - 1) + 14;

        // ================= el suelo: pasto fuera, grava dentro de la cerca (más oscura en el proceso), el bloque con sus costados
        const enProc = (u, v) => u > -80 && u < 108 && v > -40 && v < 34;
        const enDique = (u, v) => u > DU0 && u < DU1 && v > DV0 && v < DV1;
        losa(suelo, U0, U1, -V0, V0, 5, 5, () => LT, (u, v) => {
          const dentro = Math.abs(u) < FU && Math.abs(v) < FV;
          if (!dentro) return (ruido(u, v, 14, 5) > 0.55 ? cPasto2 : cPasto).clone().multiplyScalar(0.9 + 0.14 * ruido(u, v, 3, 6));
          if (enProc(u, v)) return cGravaO.clone().multiplyScalar(0.9 + 0.12 * ruido(u, v, 2.5, 7));
          if (enDique(u, v)) return cGrava.clone().multiplyScalar(0.88 + 0.12 * ruido(u, v, 2.5, 8));
          return cPasto.clone().lerp(cGrava, 0.55).multiplyScalar(0.88 + 0.14 * ruido(u, v, 6, 9));
        });
        for (const s of [-1, 1]) {
          const v = s * V0, u = s * (s > 0 ? U1 : -U0);
          cara(solido, [E(U0, v, 0), E(U1, v, 0), E(U1, v, LT), E(U0, v, LT)], cTierra, haciaV(s));
          cara(solido, [E(U0, v, 0), E(U1, v, 0), E(U1, v, 1.0), E(U0, v, 1.0)], cTierraO, haciaV(s));
          cara(solido, [E(u, -V0, 0), E(u, V0, 0), E(u, V0, LT), E(u, -V0, LT)], cTierra, haciaU(s));
          cara(solido, [E(u, -V0, 0), E(u, V0, 0), E(u, V0, 1.0), E(u, -V0, 1.0)], cTierraO, haciaU(s));
        }

        // ================= el camino (entra por el oeste, pasa el portón y llega a la caseta) y el patio de la caseta
        const ZC = LT + 0.06;
        quad(suelo, [[U0, -90, ZC], [-58, -90, ZC], [-58, -82, ZC], [U0, -82, ZC]], cAsf);
        quad(suelo, [[-66, -82, ZC], [-58, -82, ZC], [-58, -40, ZC], [-66, -40, ZC]], cAsf);
        quad(suelo, [[-58, -50, ZC], [100, -50, ZC], [100, -44, ZC], [-58, -44, ZC]], cAsf.clone().multiplyScalar(1.1));   // la calle interna
        for (let u = U0 + 2; u < -64; u += 8) quad(suelo, [[u, -86.15, ZC + 0.02], [u + 4, -86.15, ZC + 0.02], [u + 4, -85.85, ZC + 0.02], [u, -85.85, ZC + 0.02]], cRaya);

        // ================= la cerca perimetral (postes, malla en dos hilos y el portón)
        const cerca = (pts) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(L / 6));
            for (let i = 0; i <= n; i++) { const f = i / n, u = ua + (ub - ua) * f, v = va + (vb - va) * f; caja(solido, u - 0.1, u + 0.1, v - 0.1, v + 0.1, LT, LT + 2.4, cMetalO, cMetal); }
            for (const h of [LT + 0.9, LT + 1.7, LT + 2.4]) twu(solido, ua, va, h, ub, vb, h, 0.04, 4, cMetal, null);
          }
        };
        cerca([[-FU, -FV], [-FU, -93]]); cerca([[-FU, -79], [-FU, 4]]); cerca([[-FU, 16], [-FU, FV]]);
        cerca([[-FU, FV], [FU, FV]]); cerca([[-FU, -FV], [FU, -FV]]); cerca([[FU, -FV], [FU, -48]]); cerca([[FU, -36], [FU, FV]]);
        for (const v of [-93, -79]) caja(solido, -FU - 0.5, -FU + 0.5, v - 0.5, v + 0.5, LT, LT + 3.0, cConcretoO, cConcreto);
        caja(solido, -FU + 0.4, -FU + 7, -93.6, -93.2, LT + 0.3, LT + 2.2, cMetal);          // el portón, abierto
        caja(solido, -FU + 3, -FU + 7, -78, -75, LT, LT + 2.6, cMuro, cTecho);              // la garita

        // ================= el patio de tanques: dique, muros bajos y tanques
        for (const [a0, a1, b0, b1] of [[DU0, DU1, DV0, DV0 + 1.4], [DU0, DU1, DV1 - 1.4, DV1], [DU0, DU0 + 1.4, DV0, DV1], [DU1 - 1.4, DU1, DV0, DV1]]) caja(solido, a0, a1, b0, b1, LT, LT + 1.6, cConcretoO, cConcreto);
        for (let c = 1; c < ncol; c++) { const u = -170 + 24 * c - 12; caja(solido, u - 0.25, u + 0.25, DV0 + 1.4, DV1 - 1.4, LT, LT + 0.8, cConcretoO, cConcreto); }
        for (const u of [DU0 + 8, DU1 - 8]) for (let k = 0; k < 4; k++) caja(solido, u - 1, u + 1, DV0 - 2.4 + k * 0.6, DV0 - 1.8 + k * 0.6, LT, LT + 0.4 * (k + 1), cConcretoO, cConcreto);
        TQ.forEach((T, k) => {
          const { u, v, R, h } = T, z0 = LT + 0.35, zt = z0 + h;
          cil(equipo, u, v, LT, z0, R + 0.5, 24, cConcretoO, cConcreto);
          cil(equipo, u, v, z0, zt, R, 28, cTanque, null);
          for (let z = z0 + 2.2; z < zt - 0.4; z += 2.2) cil(equipo, u, v, z - 0.07, z + 0.07, R + 0.04, 28, cTanqueO, null);
          cil(equipo, u, v, zt, zt + 0.3, R + 0.12, 28, cTanqueO, null);
          cil(equipo, u, v, zt + 0.3, zt + 1.4, R + 0.12, 28, cTanqueO, cTanque, 1.2);
          cil(equipo, u, v, zt + 1.4, zt + 1.8, 0.7, 8, cMetalO, cMetal);
          const a0 = -Math.PI / 2 + 0.6 * hz(k, 5), a1 = a0 + 1.6, n = 12;
          const PE = (a, z, rr) => [u + rr * Math.cos(a), v + rr * Math.sin(a), z];
          for (let i = 0; i < n; i++) {
            const fa = i / n, fb = (i + 1) / n, aa = a0 + (a1 - a0) * fa, ab = a0 + (a1 - a0) * fb, za = z0 + h * fa, zb = z0 + h * fb;
            for (const rr of [R + 0.3, R + 1.2]) { const A = PE(aa, za + 1.0, rr), B = PE(ab, zb + 1.0, rr); twu(equipo, A[0], A[1], A[2], B[0], B[1], B[2], 0.05, 4, cMetal, null); }
            const A = PE(aa, za, R + 0.25), B = PE(aa, za, R + 1.25), A2 = PE(aa + 0.05, za, R + 0.25), B2 = PE(aa + 0.05, za, R + 1.25);
            quad(equipo, [[A[0], A[1], za + 0.05], [B[0], B[1], za + 0.05], [B2[0], B2[1], za + 0.05], [A2[0], A2[1], za + 0.05]], cMetalO, [0, 1, 0]);
          }
          luces.push([u, v, zt + 2.1, 0.8, 2]);
        });

        // ================= las tuberías y sus pulsos
        const DASH = [];
        const pulsos = (pts, ancho, lev, tipo, vel) => {
          let s = 0;
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1], Lk = Math.hypot(ub - ua, vb - va, hb - ha), n = Math.max(1, Math.floor(Lk / 2.6));
            const Lh = Math.hypot(ub - ua, vb - va), du = Lh > 1e-6 ? (ub - ua) / Lh : 1, dv = Lh > 1e-6 ? (vb - va) / Lh : 0, vert = Lh < 0.3 * Lk;
            for (let q = 0; q < n; q++) {
              const P = (f) => [ua + (ub - ua) * f, va + (vb - va) * f, ha + (hb - ha) * f], A = P((q + 0.12) / n), B = P((q + 0.88) / n), i0 = dash.pos.length / 3;
              const cuatro = vert ? [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0] + e * ancho, a[1] - lev, a[2]))
                : [[A, -1], [B, -1], [B, 1], [A, 1]].map(([a, e]) => E(a[0] - dv * e * ancho, a[1] + du * e * ancho, a[2] + lev));
              for (const Q of cuatro) { dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
              dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              DASH.push({ i0, s: s + Lk * (q + 0.5) / n, vel, tipo, c0: cTubo.clone().multiplyScalar(lTop) });
            }
            s += Lk;
          }
        };
        const tuberia = (pts, rr, col, tipo, vel, apoyos) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1];
            twu(tubos, ua, va, ha, ub, vb, hb, rr, 12, col, null);
            const Lk = Math.hypot(ub - ua, vb - va);
            if (apoyos && Lk > 1 && Math.abs(hb - ha) < 0.01) for (let s = 3; s < Lk - 1; s += 7) { const f = s / Lk, u = ua + (ub - ua) * f, v = va + (vb - va) * f, pu = Math.abs((vb - va) / Lk), pv = Math.abs((ub - ua) / Lk);
              caja(solido, u - 0.25 - pu * 0.6, u + 0.25 + pu * 0.6, v - 0.25 - pv * 0.6, v + 0.25 + pv * 0.6, LT, ha - rr, cConcretoO, cConcreto); }
          }
          for (let k = 1; k + 1 < pts.length; k++) { const [u, v, h] = pts[k]; tubo(tubos, E(u, v, h - rr * 1.1), E(u, v, h + rr * 1.1), rr * 1.12 * M, 12, col.clone().multiplyScalar(0.88), col); }
          if (tipo) pulsos(pts, rr * 0.55, rr + 0.06, tipo, vel);
        };
        // EL DUCTO DE ENTRADA: entra por el borde oeste, válvula de volante, colector a lo largo del dique y un ramal a cada columna de tanques
        const hIn = LT + 1.0, hX = LT + 2.6;
        tuberia([[U0, 12, hIn], [DU1 + 6, 12, hIn]], 0.45, cTubo, "entra", 7, true);
        caja(solido, U0 + 1, U0 + 3, 10.4, 13.6, LT, hIn - 0.4, cConcretoO, cConcreto);
        twu(tubos, U0 + 14, 12, hIn + 0.45, U0 + 14, 12, hIn + 1.7, 0.09, 8, cMetal, null);
        twu(tubos, U0 + 14, 11.2, hIn + 1.7, U0 + 14, 12.8, hIn + 1.7, 0.65, 16, cBombaO, cBomba);
        for (let c = 0; c < ncol; c++) {
          const ub = -170 + 24 * c + 10.5;
          const ult = TQ.filter((T, i) => Math.floor(i / nr) === c), vmax = ult[ult.length - 1].v;
          tuberia([[ub, 12, hIn], [ub, 16, hX], [ub, vmax, hX]], 0.28, cTubo, "entra", 7, true);
          for (const T of ult) tuberia([[ub, T.v, hX], [T.u + T.R - 0.1, T.v, hX - 1.2]], 0.22, cTubo, "entra", 7, false);
        }
        // DE LOS TANQUES AL HORNO: un colector por el sur del dique hasta el rack
        const hR1 = RH1 + 0.5, hR2 = RH2 + 0.45;
        tuberia([[DU0 + 6, DV0 - 4, LT + 2.0], [RK0 - 8, DV0 - 4, LT + 2.0], [RK0 - 8, 2.2, LT + 2.0], [RK0 - 8, 2.2, hR1], [RK0, 2.2, hR1]], 0.38, cTubo2, "proceso", 7, true);
        for (let c = 0; c < ncol; c++) { const T = TQ[c * nr]; tuberia([[T.u + 3, T.v - Math.sqrt(T.R * T.R - 9) + 0.2, LT + 1.0], [T.u + 3, DV0 - 4, LT + 2.0]], 0.22, cTubo2, "proceso", 7, false); }

        // ================= EL RACK DE TUBERÍA: marcos de acero de dos pisos, vigas, tubos (con pulsos en dos) y el pasillo
        for (let u = RK0; u <= RK1 + 0.1; u += 8) {
          for (const v of [-3.5, 3.5]) caja(solido, u - 0.22, u + 0.22, v - 0.22, v + 0.22, LT, RH2 + 0.3, cAceroO, cAcero);
          for (const v of [-3.5, 3.5]) caja(solido, u - 0.5, u + 0.5, v - 0.5, v + 0.5, LT, LT + 0.4, cConcretoO, cConcreto);
          for (const h of [RH1, RH2]) caja(solido, u - 0.2, u + 0.2, -3.7, 3.7, h - 0.35, h, cAceroO, cAcero);
          caja(solido, u - 0.12, u + 0.12, -3.5, -3.3, LT + 0.5, RH1 - 0.4, cAceroO);   // el arriostre
        }
        for (const h of [RH1, RH2]) for (const v of [-3.6, 3.6]) caja(solido, RK0, RK1, v - 0.12, v + 0.12, h - 0.3, h - 0.05, cAceroO, cAcero);
        const PR1 = [-2.6, -1.3, 0, 1.3, 2.6], PR2 = [-2.2, 0, 2.2];
        PR1.forEach((v, i) => { const pt = [[RK0, v, RH1 + 0.42], [RK1, v, RH1 + 0.42]]; if (i === 4) return; tuberia(pt, i === 1 ? 0.42 : 0.32, i % 2 ? cTubo2 : cTubo, i === 1 ? "proceso" : null, 7, false); });
        PR2.forEach((v, i) => tuberia([[RK0 + 8, v, hR2], [RK1, v, hR2]], 0.36, i === 0 ? cTubo3 : cTubo, i === 2 ? "proceso" : null, 6, false));
        // el enfriador de aire arriba del rack: el marco, la caja de tubos y tres ventiladores
        const ACU0 = 18, ACU1 = 42;
        caja(solido, ACU0, ACU1, -3.6, 3.6, RH2 + 0.9, RH2 + 2.0, cAceroO, cAcero);
        for (const u of [ACU0, ACU1]) for (const v of [-3.5, 3.5]) caja(solido, u - 0.15, u + 0.15, v - 0.15, v + 0.15, RH2, RH2 + 0.9, cAceroO);
        for (let k = 0; k < 3; k++) { const u = ACU0 + 4 + 8 * k; cil(equipo, u, 0, RH2 + 2.0, RH2 + 2.6, 3.0, 20, cMetalO, cOsc); cil(equipo, u, 0, RH2 + 2.6, RH2 + 2.75, 0.5, 8, cMetal, cMetal); }
        // las bombas bajo el rack (patín, cuerpo, motor)
        for (let k = 0; k < 6; k++) {
          const u = -40 + 14 * k, v = k % 2 ? -6.5 : 6.5;
          caja(equipo, u - 2.0, u + 2.0, v - 1.2, v + 1.2, LT, LT + 0.35, cConcretoO, cConcreto);
          twu(equipo, u - 1.6, v, LT + 1.0, u + 0.2, v, LT + 1.0, 0.6, 12, cBomba, cBombaO);
          twu(equipo, u + 0.2, v, LT + 1.0, u + 1.6, v, LT + 1.0, 0.45, 12, cBombaO, cBomba);
          twu(tubos, u - 1.0, v, LT + 1.6, u - 1.0, v * 0.55, RH1 + 0.42, 0.16, 8, cTubo, null);
        }

        // ================= EL HORNO: patas, caja radiante con costillas, mirillas, quemadores abajo, convección, chimenea alta
        const HU0 = HU - 8, HU1 = HU + 8, HV0 = HV - 5, HV1 = HV + 5, HP = LT + 2.4, HR = HP + 10.5, HCV = HR + 4;
        for (const u of [HU0 + 0.5, HU, HU1 - 0.5]) for (const v of [HV0 + 0.5, HV1 - 0.5]) caja(solido, u - 0.35, u + 0.35, v - 0.35, v + 0.35, LT, HP, cAceroO, cAcero);
        caja(equipo, HU0, HU1, HV0, HV1, HP, HR, cHorno, cHornoO);
        for (let u = HU0 + 1.3; u < HU1 - 0.6; u += 1.6) for (const [va, vb] of [[HV0 - 0.14, HV0], [HV1, HV1 + 0.14]]) caja(equipo, u - 0.12, u + 0.12, va, vb, HP, HR, cHornoO);
        for (let v = HV0 + 1.3; v < HV1 - 0.6; v += 1.6) for (const [ua, ub] of [[HU0 - 0.14, HU0], [HU1, HU1 + 0.14]]) caja(equipo, ua, ub, v - 0.12, v + 0.12, HP, HR, cHornoO);
        for (const h of [HP + 0.2, HR - 0.2]) caja(equipo, HU0 - 0.2, HU1 + 0.2, HV0 - 0.2, HV1 + 0.2, h - 0.2, h + 0.2, cHornoO, cHorno);
        caja(equipo, HU0 + 2.5, HU1 - 2.5, HV0 + 1, HV1 - 1, HR, HCV, cHorno, cHornoO);      // la convección
        caja(equipo, HU0 + 2.3, HU1 - 2.3, HV0 + 0.8, HV1 - 0.8, HR, HR + 0.6, cHornoO, cHornoO);
        cil(equipo, HU, HV, HCV, HCV + 2.5, 2.8, 16, cHornoO, null, 1.15);                     // la campana
        const HCH = HCV + 26;
        cil(equipo, HU, HV, HCV + 2.5, HCH, 1.15, 18, cChim, null, 0.95);
        for (let h = HCV + 6; h < HCH - 2; h += 6) cil(equipo, HU, HV, h - 0.3, h + 0.3, 1.22, 18, cChimB, null, 1.18);
        cil(equipo, HU, HV, HCH - 2.2, HCH, 1.05, 18, cChimB, cOsc, 1.0);
        caja(equipo, HU - 1.6, HU + 1.6, HV - 1.6, HV + 1.6, HCV + 14, HCV + 14.2, cAceroO, cAcero);   // la plataforma de muestreo
        luces.push([HU, HV, HCH + 0.6, 0.85, 2]);
        // la escalera del horno
        for (let k = 0; k < 2; k++) twu(solido, HU1 + 0.8, HV - 0.4 + 0.8 * k, LT, HU1 + 0.8, HV - 0.4 + 0.8 * k, HR, 0.05, 4, cMetal, null);
        // las mirillas y los quemadores (brasa: emiten mientras opera)
        const brasaQ = (P4, col) => { const q = brasa.pos.length / 3; for (const Q of P4) { brasa.pos.push(Q[0], Q[1], Q[2]); brasa.col.push(col.r, col.g, col.b); } brasa.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        for (let u = HU0 + 2; u < HU1 - 1; u += 3) for (const s of [-1, 1]) { const v = s < 0 ? HV0 - 0.15 : HV1 + 0.15;
          brasaQ([E(u - 0.35, v, HP + 1.0), E(u + 0.35, v, HP + 1.0), E(u + 0.35, v, HP + 1.6), E(u - 0.35, v, HP + 1.6)], cFuego); }
        for (let u = HU0 + 2.5; u < HU1 - 1; u += 3.5) { cil(equipo, u, HV, HP - 1.1, HP, 0.45, 10, cMetalO, null);
          brasaQ([E(u - 0.4, HV - 0.4, HP - 1.15), E(u + 0.4, HV - 0.4, HP - 1.15), E(u + 0.4, HV + 0.4, HP - 1.15), E(u - 0.4, HV + 0.4, HP - 1.15)], cFuego);
          luces.push([u, HV, HP - 1.3, 0.6, 4]); }
        // del rack al horno y del horno a la torre (la línea de transferencia)
        tuberia([[HU0 + 4, 2.2, hR1], [HU0 + 4, HV0 - 1.5, hR1], [HU0 + 4, HV0 - 1.5, HR - 1]], 0.32, cTubo2, "proceso", 6, false);
        const T0u = 8, T0v = 18;
        tuberia([[HU1 - 1, HV1 + 0.2, HP + 2], [HU1 + 3, HV1 + 1.5, HP + 2], [T0u - 3.2, HV1 + 1.5, HP + 2], [T0u - 2.4, T0v, HP + 2]], 0.5, cTubo3, "proceso", 6, false);

        // ================= LAS TORRES: la atmosférica alta y (con `torres` > 1) columnas menores
        const TORRES = [[T0u, T0v, 2.4, 38], [22, 22, 1.6, 24], [32, 16, 1.4, 19], [42, 22, 1.3, 17]].slice(0, NTW);
        TORRES.forEach(([u, v, R, Ht], k) => {
          const z0 = LT, z1 = LT + Ht;
          cil(equipo, u, v, z0, z0 + 0.5, R + 0.9, 16, cConcretoO, cConcreto);
          cil(equipo, u, v, z0 + 0.5, z0 + 3, R + 0.15, 20, cTorreO, null);                    // la falda
          cil(equipo, u, v, z0 + 3, z1, R, 24, cTorre, null);
          for (let h = z0 + 5; h < z1 - 1; h += 3.2) cil(equipo, u, v, h - 0.08, h + 0.08, R + 0.05, 24, cTorreO, null);
          domo(equipo, u, v, z1, R, 24, cTorre, 1, 0.5);
          // las plataformas con su baranda
          for (let h = z0 + 9; h < z1 - 2; h += 8) {
            cil(equipo, u, v, h - 0.18, h, R + 1.4, 20, cAceroO, cAcero);
            cil(equipo, u, v, h + 1.0, h + 1.08, R + 1.35, 20, cMetal, null);
            for (let i = 0; i < 6; i++) { const a = TAU * i / 6; twu(equipo, u + (R + 1.35) * Math.cos(a), v + (R + 1.35) * Math.sin(a), h, u + (R + 1.35) * Math.cos(a), v + (R + 1.35) * Math.sin(a), h + 1.05, 0.04, 4, cMetal, null); }
          }
          // la escalera de gato
          const ae = Math.PI * (0.9 + 0.3 * hz(k, 11)), eu = u + (R + 0.55) * Math.cos(ae), ev = v + (R + 0.55) * Math.sin(ae), tu = -Math.sin(ae) * 0.3, tv = Math.cos(ae) * 0.3;
          for (const s of [-1, 1]) twu(equipo, eu + s * tu, ev + s * tv, z0 + 1, eu + s * tu, ev + s * tv, z1 - 0.5, 0.05, 4, cMetal, null);
          for (let h = z0 + 1.4; h < z1 - 0.8; h += 0.9) quad(equipo, [[eu - tu, ev - tv, h], [eu + tu, ev + tv, h], [eu + tu, ev + tv, h + 0.08], [eu - tu, ev - tv, h + 0.08]], cMetalO, haciaU(1));
          // la línea de cabeza: sube del domo, cruza al rack y baja al enfriador
          const hc = z1 + R * 0.5 + 1.2;
          tuberia([[u, v, z1 + R * 0.4], [u, v, hc], [u, 3.0, hc], [ACU0 + 4 + 5 * k, 3.0, RH2 + 2.0 > hc ? RH2 + 2.2 : hc], [ACU0 + 4 + 5 * k, 3.0, RH2 + 1.4]], k ? 0.3 : 0.45, cTubo, k ? null : "proceso", 6, false);
          // la salida del fondo al rack
          tuberia([[u + R * 0.7, v - R * 0.7, z0 + 1.2], [u + R * 0.7, 3.6, z0 + 1.2], [u + R * 0.7, 2.6, hR1]], 0.26, cTubo2, null, 6, false);
          luces.push([u, v, z1 + R * 0.5 + 0.4, 0.9, 2]);
        });
        // los intercambiadores y los tambores horizontales (sobre sus monturas)
        const silla = (u, v, h, R) => caja(solido, u - 0.4, u + 0.4, v - R * 0.8, v + R * 0.8, LT, h - R * 0.5, cConcretoO, cConcreto);
        for (let k = 0; k < 3; k++) { const v = 7.5 + 2.4 * k, u0 = 50, u1 = 57.5;
          twu(equipo, u0, v, LT + 1.6, u1, v, LT + 1.6, 0.85, 16, cTanque, cTanqueO); for (const u of [u0 + 1.2, u1 - 1.2]) silla(u, v, LT + 1.6, 0.85); }
        twu(equipo, 60, 14, LT + 2.4, 70, 14, LT + 2.4, 1.5, 18, cTanque, cTanqueO); for (const u of [61.5, 68.5]) silla(u, 14, LT + 2.4, 1.5);
        tuberia([[65, 14, LT + 3.9], [65, 14, LT + 6], [65, 3.0, LT + 6], [65, 2.6, hR1]], 0.24, cTubo, null, 0, false);

        // ================= LAS UNIDADES MENORES (al sur del rack): horno chico con su chimenea, tres reactores y un reactor alto con separador
        const H2U = 2, H2V = -24;
        for (const u of [H2U - 5, H2U + 5]) for (const v of [H2V - 3, H2V + 3]) caja(solido, u - 0.3, u + 0.3, v - 0.3, v + 0.3, LT, LT + 2, cAceroO, cAcero);
        caja(equipo, H2U - 5.5, H2U + 5.5, H2V - 3.5, H2V + 3.5, LT + 2, LT + 9, cHorno, cHornoO);
        for (let u = H2U - 4.5; u < H2U + 5; u += 1.5) caja(equipo, u - 0.1, u + 0.1, H2V - 3.62, H2V - 3.5, LT + 2, LT + 9, cHornoO);
        cil(equipo, H2U, H2V, LT + 9, LT + 11, 2.2, 14, cHornoO, null, 0.8);
        const H2CH = LT + 30;
        cil(equipo, H2U, H2V, LT + 11, H2CH, 0.8, 16, cChim, null, 0.7);
        for (let h = LT + 15; h < H2CH - 1; h += 5) cil(equipo, H2U, H2V, h - 0.25, h + 0.25, 0.86, 16, cChimB, null, 0.84);
        cil(equipo, H2U, H2V, H2CH - 1.5, H2CH, 0.74, 16, cChimB, cOsc);
        luces.push([H2U, H2V, H2CH + 0.5, 0.8, 2]);
        for (let u = H2U - 3.5; u < H2U + 4; u += 3.5) { const v = H2V - 3.65; brasaQ([E(u - 0.3, v, LT + 2.8), E(u + 0.3, v, LT + 2.8), E(u + 0.3, v, LT + 3.3), E(u - 0.3, v, LT + 3.3)], cFuego); }
        const REACT = [[20, -22, 1.7, 9], [28, -22, 1.7, 9], [36, -22, 1.7, 9], [52, -22, 1.5, 13]];
        REACT.forEach(([u, v, R, Hr]) => {
          for (let i = 0; i < 4; i++) { const a = TAU * i / 4 + 0.4; caja(solido, u + R * Math.cos(a) - 0.2, u + R * Math.cos(a) + 0.2, v + R * Math.sin(a) - 0.2, v + R * Math.sin(a) + 0.2, LT, LT + 2.2, cAceroO, cAcero); }
          domo(equipo, u, v, LT + 2.2 + R * 0.5, R, 18, cTorreO, -1, 0.5);
          cil(equipo, u, v, LT + 2.2 + R * 0.5, LT + 2.2 + R * 0.5 + Hr, R, 18, cTorre, null);
          for (let h = LT + 4.5; h < LT + 2 + Hr; h += 3) cil(equipo, u, v, h - 0.07, h + 0.07, R + 0.05, 18, cTorreO, null);
          domo(equipo, u, v, LT + 2.2 + R * 0.5 + Hr, R, 18, cTorre, 1, 0.6);
          tuberia([[u, v, LT + 2.2 + R * 0.5 + Hr + R * 0.6], [u, v, LT + 2.2 + R * 0.5 + Hr + R * 0.6 + 1.2], [u, -3.0, LT + 2.2 + R * 0.5 + Hr + R * 0.6 + 1.2], [u, -2.6, hR2]], 0.2, cTubo, null, 0, false);
        });
        tuberia([[H2U + 5.5, H2V, LT + 6], [20, H2V, LT + 6]], 0.28, cTubo3, null, 0, false);
        for (const [a, b] of [[20, 28], [28, 36]]) tuberia([[a, -22, LT + 1.0], [b, -22, LT + 1.0]], 0.2, cTubo3, null, 0, false);
        twu(equipo, 58, -22, LT + 2.4, 68, -22, LT + 2.4, 1.4, 18, cTanque, cTanqueO); for (const u of [59.5, 66.5]) silla(u, -22, LT + 2.4, 1.4);
        tuberia([[63, -22, LT + 3.8], [63, -22, LT + 5.5], [63, -3.0, LT + 5.5], [63, -2.6, hR1]], 0.22, cTubo, null, 0, false);
        for (const u of [H2U, 28, 52]) tuberia([[u, -16, LT + 1.0], [u, -3.6, LT + 1.0], [u, -2.6, hR1]], 0.2, cTubo2, null, 0, false);

        // ================= LA SALIDA: el ducto de producto baja del rack y sale por el borde del este
        tuberia([[RK1, 1.3, RH1 + 0.42], [RK1 + 4, 1.3, RH1 + 0.42], [RK1 + 4, 1.3, LT + 1.0], [RK1 + 4, -40, LT + 1.0], [U1, -40, LT + 1.0]], 0.42, cTubo2, "sale", 7, true);
        caja(solido, U1 - 3, U1 - 1, -41.6, -38.4, LT, LT + 0.6, cConcretoO, cConcreto);
        twu(tubos, U1 - 16, -40, LT + 1.42, U1 - 16, -40, LT + 2.6, 0.09, 8, cMetal, null);
        twu(tubos, U1 - 16, -40.8, LT + 2.6, U1 - 16, -39.2, LT + 2.6, 0.6, 16, cBombaO, cBomba);
        // los tanques de producto junto a la salida (chicos, de techo cónico)
        for (let k = 0; k < 2; k++) { const u = 132 + 20 * k, v = -66;
          caja(solido, u - 9, u + 9, v - 9, v - 8.3, LT, LT + 1.1, cConcretoO, cConcreto); caja(solido, u - 9, u + 9, v + 8.3, v + 9, LT, LT + 1.1, cConcretoO, cConcreto);
          cil(equipo, u, v, LT, LT + 8, 6, 24, cTanque, null); for (let z = LT + 2; z < LT + 8; z += 2) cil(equipo, u, v, z - 0.06, z + 0.06, 6.04, 24, cTanqueO, null);
          cil(equipo, u, v, LT + 8, LT + 9, 6.1, 24, cTanqueO, cTanque, 1.0); luces.push([u, v, LT + 9.5, 0.7, 2]);
          tuberia([[u, v + 6, LT + 1.0], [u, -40, LT + 1.0]], 0.22, cTubo2, "sale", 7, false); }

        // ================= LA ANTORCHA: la línea desde el rack, el tambor separador, la torre con sus vientos
        tuberia([[RK1, -1.3, hR2], [RK1 + 8, -1.3, hR2], [RK1 + 8, -1.3, LT + 1.2], [RK1 + 8, AV - 8, LT + 1.2], [AU - 14, AV - 8, LT + 1.2]], 0.36, cTubo3, null, 0, true);
        twu(equipo, AU - 16, AV - 8, LT + 2.0, AU - 6, AV - 8, LT + 2.0, 1.6, 18, cTanque, cTanqueO); for (const u of [AU - 14.5, AU - 7.5]) silla(u, AV - 8, LT + 2.0, 1.6);
        tuberia([[AU - 6, AV - 8, LT + 2.0], [AU, AV - 8, LT + 2.0], [AU, AV - 1.2, LT + 2.0]], 0.36, cTubo3, null, 0, false);
        cil(solido, AU, AV, LT, LT + 1.0, 2.0, 12, cConcretoO, cConcreto);
        cil(equipo, AU, AV, LT + 1.0, LT + AH - 3, 0.75, 14, cAcero, null, 0.6);
        for (let h = LT + 6; h < LT + AH - 4; h += 6) cil(equipo, AU, AV, h - 0.12, h + 0.12, 0.8, 14, cAceroO, null, 0.78);
        cil(equipo, AU, AV, LT + AH - 3, LT + AH, 0.55, 14, cChimB, cOsc, 0.62);   // la boquilla
        for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.5, du = Math.cos(a), dv = Math.sin(a);
          for (const hf of [0.45, 0.85]) twu(solido, AU + du * 0.7, AV + dv * 0.7, LT + AH * hf, AU + du * 24, AV + dv * 24, LT + 0.3, 0.05, 4, cMetal, null);
          caja(solido, AU + du * 24 - 0.8, AU + du * 24 + 0.8, AV + dv * 24 - 0.8, AV + dv * 24 + 0.8, LT, LT + 0.5, cConcretoO, cConcreto); }
        luces.push([AU, AV, LT + AH * 0.5, 0.8, 2]);

        // ================= LA CASETA ELÉCTRICA / CUARTO DE CONTROL y la subestación
        const CU0 = -86, CU1 = -64, CV0 = -76, CV1 = -58;
        caja(solido, CU0 - 0.4, CU1 + 0.4, CV0 - 0.4, CV1 + 0.4, LT, LT + 0.5, cConcretoO, cConcreto);
        caja(solido, CU0, CU1, CV0, CV1, LT + 0.5, LT + 5.0, cMuro, cTecho);
        caja(solido, CU0 - 0.6, CU1 + 0.6, CV0 - 0.6, CV1 + 0.6, LT + 5.0, LT + 5.4, cTecho);
        for (let u = CU0 + 1.5; u < CU1 - 1.5; u += 3.2) {
          const vv = CV1 + 0.05, q = vid.pos.length / 3;
          for (const Q of [E(u, vv, LT + 2.0), E(u + 2.0, vv, LT + 2.0), E(u + 2.0, vv, LT + 3.8), E(u, vv, LT + 3.8)]) { vid.pos.push(Q[0], Q[1], Q[2]); vid.col.push(cVidrio.r, cVidrio.g, cVidrio.b); }
          vid.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          if (noche) luces.push([u + 1.0, vv + 0.6, LT + 2.9, 0.55, 1]);
        }
        for (let v = CV0 + 1.5; v < CV1 - 2; v += 3.4) { const uu = CU1 + 0.05, q = vid.pos.length / 3;
          for (const Q of [E(uu, v, LT + 2.0), E(uu, v + 2.0, LT + 2.0), E(uu, v + 2.0, LT + 3.8), E(uu, v, LT + 3.8)]) { vid.pos.push(Q[0], Q[1], Q[2]); vid.col.push(cVidrio.r, cVidrio.g, cVidrio.b); }
          vid.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
        quad(solido, [[CU1 - 4, CV1 + 0.04, LT + 0.5], [CU1 - 2.4, CV1 + 0.04, LT + 0.5], [CU1 - 2.4, CV1 + 0.04, LT + 3.2], [CU1 - 4, CV1 + 0.04, LT + 3.2]], cOsc, haciaV(1));
        caja(solido, CU1 - 4.6, CU1 - 1.8, CV1, CV1 + 2.2, LT + 3.4, LT + 3.6, cTecho);
        caja(equipo, CU0 + 3, CU0 + 7, CV0 + 3, CV0 + 6, LT + 5.4, LT + 6.6, cMetalO, cMetal);
        luces.push([CU1 - 3.2, CV1 + 1.2, LT + 3.3, 0.8, 1]);
        // la subestación: transformadores, aisladores y su cerca
        const SU0 = -112, SU1 = -92, SV0 = -76, SV1 = -60;
        caja(solido, SU0, SU1, SV0, SV1, LT, LT + 0.15, cGrava, cGrava);
        cerca([[SU0, SV0], [SU1, SV0], [SU1, SV1], [SU0, SV1], [SU0, SV0]]);
        for (let k = 0; k < 2; k++) { const u = SU0 + 6 + 8 * k, v = (SV0 + SV1) / 2;
          caja(equipo, u - 2, u + 2, v - 1.5, v + 1.5, LT + 0.15, LT + 3.2, cBombaO, cBomba);
          for (let j = -1; j <= 1; j++) cil(equipo, u + j * 1.1, v, LT + 3.2, LT + 4.6, 0.18, 8, cMetal, cMetal);
          for (const s of [-1, 1]) caja(equipo, u - 2.3, u + 2.3, v + s * 1.5 - 0.1, v + s * 1.5 + 0.1, LT + 0.6, LT + 2.8, cBombaO); }
        for (const u of [SU0 + 2, SU1 - 2]) { twu(solido, u, SV1 - 2, LT, u, SV1 - 2, LT + 10, 0.18, 8, cAcero, null); twu(solido, u, SV1 - 4, LT + 9, u, SV1, LT + 9, 0.1, 4, cAcero, null); }
        twu(solido, SU0 + 2, SV1 - 2, LT + 9.5, SU1 - 2, SV1 - 2, LT + 9.5, 0.04, 4, cMetal, null);
        twu(solido, SU1, SV1 - 4, LT + 3, CU0, CV1 - 4, LT + 3, 0.12, 6, cTubo, null);   // la bandeja de cables a la caseta

        // ================= postes de luz (con su charco de noche)
        const poste = (u, v, h0, alto, du, dv) => {
          twu(solido, u, v, h0, u, v, h0 + 0.5, 0.3, 10, cConcreto, cConcreto);
          twu(solido, u, v, h0 + 0.5, u, v, h0 + alto, 0.12, 8, cMetal, cMetal);
          twu(solido, u, v, h0 + alto - 0.3, u + du * 1.5, v + dv * 1.5, h0 + alto, 0.06, 4, cMetal, null);
          caja(solido, u + du * 1.5 - 0.4, u + du * 1.5 + 0.4, v + dv * 1.5 - 0.25, v + dv * 1.5 + 0.25, h0 + alto - 0.15, h0 + alto + 0.15, cMetal);
          luces.push([u + du * 1.5, v + dv * 1.5, h0 + alto - 0.3, 0.9, 0]);
          charcos.push([u + du * 1.5, v + dv * 1.5, h0, alto * 1.1]);
        };
        for (const u of [-180, -140, -100]) poste(u, -79.5, LT, 9, 0, -1);
        for (const u of [-40, 0, 40, 80]) poste(u, -42.5, LT, 9, 0, -1);
        poste(-70, -10, LT, 10, 1, 0); poste(-70, 28, LT, 10, 1, 0); poste(-60, DV0 - 7, LT, 10, -1, 0); poste(-120, DV0 - 7, LT, 10, 0, 1);
        poste(90, 26, LT, 10, -1, 0); poste(120, -30, LT, 9, -1, 0); poste(150, 50, LT, 9, 1, 0);

        // ================= árboles fuera de la cerca (troncos y copas de dos tonos; ninguna especie en particular)
        let na = 0;
        for (let i = 0; i < 260 && na < 70; i++) {
          const u = U0 + 4 + (U1 - U0 - 8) * hz(i, 31), v = -V0 + 4 + (2 * V0 - 8) * hz(i, 32);
          if (Math.abs(u) < FU + 4 && Math.abs(v) < FV + 4) continue;
          if (Math.abs(v + 86) < 9 && u < -FU) continue;            // el camino
          if (Math.abs(v - 12) < 5 && u < -FU) continue;            // el ducto de entrada
          if (Math.abs(v + 40) < 5 && u > FU) continue;             // el ducto de salida
          const hT = 3 + 3 * hz(i, 33), Rc = 2.6 + 2.2 * hz(i, 34);
          cil(arbol, u, v, LT, LT + hT, 0.3 + 0.1 * hz(i, 35), 6, cTronco, null, 0.2);
          bola(arbol, E(u, v, LT + hT + Rc * 0.55), Rc * M, (hz(i, 36) > 0.5 ? cCopa : cCopa2).clone().multiplyScalar(0.9 + 0.2 * hz(i, 37)), 9, 5, 0.8);
          if (hz(i, 38) > 0.5) bola(arbol, E(u + Rc * 0.5, v - Rc * 0.3, LT + hT + Rc * 0.9), Rc * 0.65 * M, cCopa.clone().multiplyScalar(1.05), 8, 4, 0.8);
          na++;
        }
        // matorrales a lo largo de la cerca por dentro
        for (let i = 0; i < 40; i++) { const lado = i % 4, f = hz(i, 41), Rm = 1.0 + 0.8 * hz(i, 42);
          const u = lado < 2 ? -FU + 4 + (2 * FU - 8) * f : (lado === 2 ? -FU + 3 : FU - 3), v = lado === 0 ? FV - 3 : lado === 1 ? -FV + 3 : -FV + 10 + (2 * FV - 20) * f;
          if ((lado === 2 && Math.abs(v + 86) < 10) || (lado === 2 && Math.abs(v - 10) < 8) || (lado === 3 && Math.abs(v + 42) < 9)) continue;
          bola(arbol, E(u, v, LT + Rm * 0.5), Rm * M, cCopa2.clone().multiplyScalar(0.95 + 0.15 * hz(i, 43)), 7, 4, 0.7); }

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(equipo, {}, 4);
        poner(tubos, {}, 4);
        poner(arbol, {}, 4);
        if (noche && vid.idx.length) malla.marcarLuz(vid, 0, 1);
        const mVid = vid.idx.length ? new THREE.Mesh(malla.geometria(vid), malla.material({ desfase: 3, luz: noche })) : null;
        if (mVid) { mVid.frustumCulled = false; mVid.renderOrder = 4; scene.add(mVid); }
        malla.marcarLuz(brasa, 0, 1);
        const matBrasa = malla.material({ desfase: 3, luz: true }), mBrasa = new THREE.Mesh(malla.geometria(brasa), matBrasa);
        mBrasa.frustumCulled = false; mBrasa.renderOrder = 5; scene.add(mBrasa);
        const gDash = malla.geometria(dash), matDash = malla.material({ desfase: 5 });
        const mDash = new THREE.Mesh(gDash, matDash); mDash.frustumCulled = false; mDash.renderOrder = 5; scene.add(mDash); mats.push(matDash);
        const colDash = gDash.attributes.color.array;
        if (noche && charcos.length) {
          const ch = nueva();
          charcos.forEach(([u, v, h, R]) => { const q = ch.pos.length / 3, n = 18, c0 = cLuz.clone().multiplyScalar(0.14), Cc = E(u, v, h + 0.06);
            ch.pos.push(Cc[0], Cc[1], Cc[2]); ch.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + R * Math.sin(TAU * i / n), h + 0.06); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); });
          const mCh = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mCh.frustumCulled = false; mCh.renderOrder = 5; scene.add(mCh);
        }

        // ================= la llama de la antorcha (dos conos que emiten; titila y se apaga con la fase)
        const llama = nueva();
        const cono = (R0, H0, col, n) => { for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
          cara(llama, [[R0 * Math.cos(a0), 0, R0 * Math.sin(a0)], [R0 * Math.cos(a1), 0, R0 * Math.sin(a1)], [0, H0, 0], [0, H0, 0]], col, [Math.cos(am), 0.3, Math.sin(am)]);
          cara(llama, [[R0 * Math.cos(a0), 0, R0 * Math.sin(a0)], [R0 * Math.cos(a1), 0, R0 * Math.sin(a1)], [0, -0.25 * R0, 0], [0, -0.25 * R0, 0]], col, [Math.cos(am), -0.3, Math.sin(am)]); } };
        cono(1.0, 4.2, cFuego, 12); cono(0.55, 2.6, cNucleo, 10);
        malla.marcarLuz(llama, 0, 1);
        const matLlama = malla.material({ luz: true }), mLlama = new THREE.Mesh(malla.geometria(llama), matLlama);
        mLlama.frustumCulled = false; mLlama.renderOrder = 6; scene.add(mLlama);
        const PL = E(AU, AV, LT + AH + 0.1);
        mLlama.position.set(PL[0], PL[1], PL[2]);

        // ================= el humo (bocanadas que suben, crecen y se apagan) de las dos chimeneas y un poco de la antorcha
        const gH = nueva(); bola(gH, [0, 0, 0], 1, cHumo, 8, 5, 0.85);
        const geoH = malla.geometria(gH), matH = malla.material({ desfase: 4 });
        const viento = [0.6 + 0.4 * hz(1, 70), 0.3 * (hz(2, 70) - 0.5)];
        const HUMOS = [];
        const humo = (u, v, h, n, per, sube, r0, crece, deriva) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geoH, matH); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
          HUMOS.push({ m, P: E(u, v, h), f: i / n + 0.3 * hz(i + HUMOS.length, 71) / n, per, sube, r0, crece, deriva, dz: hz(i + HUMOS.length, 72) - 0.5 }); } };
        humo(HU, HV, HCH + 0.6, 12, 7.5, 24, 1.2, 4.5, 14);
        humo(H2U, H2V, H2CH + 0.6, 8, 6.5, 16, 0.8, 3.2, 10);
        humo(AU, AV, LT + AH + 4.5, 6, 5.0, 12, 0.9, 2.6, 8);

        // ================= las luces (puntos)
        const NL = luces.length, gP = new THREE.BufferGeometry(), posP = new Float32Array((NL + 1) * 3), aP = new Float32Array((NL + 1) * 2);
        luces.forEach(([u, v, h, a, k], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche && k !== 4 ? a : 0; aP[j * 2 + 1] = k; });
        posP.set(E(AU, AV, LT + AH + 2.2), NL * 3); aP[NL * 2 + 1] = 3;
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz }, cB: { value: tonos.mal.clone() }, cC: { value: cFuego.clone() } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 2.6 : (aK.y < 1.5 ? 1.3 : (aK.y < 2.5 ? 0.9 : (aK.y < 3.5 ? 14.0 : 3.0))); gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 2.0, 160.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA, cB, cC; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vK.y < 1.5 ? cA : (vK.y < 2.5 ? cB : cC); vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float g = vK.y > 2.5 ? exp(-r * r * 3.0) * 0.7 + 0.3 * exp(-r * r * 20.0) : exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0); float a = vK.x * g; gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        const QUEM = []; luces.forEach((l, j) => { if (l[4] === 4) QUEM.push(j); });

        // ================= la gente: atiende el horno y el múltiple, uno de pie junto a la torre, otros caminan
        const NPER = clamp(p.personas | 0, 0, 6);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), C("costa").multiplyScalar(0.85), tonos.bien.clone(), C("tierra_alta").multiplyScalar(0.9)];
        const GENTE = [[HU0 - 1.6, HV - 1, "atender", HU0, HV - 1], [T0u - 4.2, T0v - 3.5, "de_pie", T0u, T0v], [null, null, "caminar", 0], [DU1 + 3.5, 12.8, "atender", DU1 + 6, 12], [null, null, "caminar", 1], [CU1 - 3.2, CV1 + 3.2, "de_pie", CU1 - 3.2, CV1 + 10]].slice(0, NPER);
        const flP = NPER ? ctx.flota("persona", NPER, { tamano: K * 1.35, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => GENTE[i][2] }) : null;

        const pub = MAQ.REFINERIA.piezas[p.id] = { W, E, tanques: TQ, estado: { operar: 0, apagar: 0 } };
        return { id: p.id, K, M, ux, uy, W, E, base0, mats, BV: noche ? 1.7 : 1.0, mVid,
          DASH, colDash, gDash, cFCrudo, matBrasa, mBrasa, mLlama, PL, HUMOS, viento, flP, GENTE, matP, gP, aP, NL, QUEM, noche,
          operando: p.operando !== false, apagada: !!p.apagada, pub };
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (s.mVid && s.mVid.material.uniforms && s.mVid.material.uniforms.uBrillo) s.mVid.material.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // las fases («la fase manda»)
        const kc = ctx.faseEscrita(s.id, "operar") ? clamp(ctx.fase(s.id, "operar"), 0, 1) : (s.operando ? 1 : 0);
        const off = ctx.faseEscrita(s.id, "apagar") ? clamp(ctx.fase(s.id, "apagar"), 0, 1) : (s.apagada ? 1 : 0);
        s.pub.estado = { operar: kc, apagar: off };
        const kRun = kc * (1 - suave(0, 0.6, off)), kLl = kc * (1 - suave(0, 0.35, off)), kHu = kc * (1 - suave(0.05, 0.55, off));
        // la llama
        const tit = 1 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 14.3 + 1.3) + 0.06 * Math.sin(t * 5.2 + 0.4);
        s.mLlama.visible = kLl > 0.01;
        s.mLlama.scale.set(s.M * Math.max(1e-3, kLl) * (1 + 0.05 * Math.sin(t * 11)), s.M * Math.max(1e-3, kLl) * tit, s.M * Math.max(1e-3, kLl));
        s.mLlama.rotation.set(0.12 * Math.sin(t * 1.3), 0, 0.18 + 0.08 * Math.sin(t * 2.1));
        s.aP[s.NL * 2] = kLl * (s.noche ? 0.95 : 0.45) * (0.85 + 0.15 * tit);
        // los quemadores
        ctx.malla.encender(s.matBrasa, kRun * (0.8 + 0.2 * Math.sin(t * 7.3)));
        s.mBrasa.visible = kRun > 0.01;
        for (const j of s.QUEM) s.aP[j * 2] = kRun * (s.noche ? 0.7 : 0.25) * (0.85 + 0.15 * Math.sin(t * 6.1 + j));
        s.gP.attributes.aK.needsUpdate = true;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // el humo
        for (const h of s.HUMOS) {
          const q = (((t / h.per + h.f) % 1) + 1) % 1, vive = Math.pow(Math.sin(Math.PI * q), 0.7) * kHu;
          h.m.visible = vive > 0.01;
          h.m.position.set(h.P[0] + (s.viento[0] * h.deriva + h.dz * 3) * q * s.M, h.P[1] + h.sube * q * s.M, h.P[2] - (s.viento[1] * h.deriva + h.dz * 2) * q * s.M);
          h.m.scale.setScalar(Math.max(0.01, (h.r0 + h.crece * q) * vive * s.M));
        }
        // los pulsos
        for (const Dd of s.DASH) {
          const f = (((Dd.s / 9 - t * Dd.vel / 9) % 1) + 1) % 1, a = kRun * (0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3)), c0 = Dd.c0, c1 = s.cFCrudo;
          const rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
          for (let j = 0; j < 4; j++) { const o = (Dd.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // la gente
        if (s.flP) {
          const z = s.base0 + LT * s.M;
          s.GENTE.forEach((g, i) => {
            if (g[2] === "caminar") {
              const [u0, u1, vv] = g[3] === 0 ? [-176, -72, -83.2] : [-56, 96, -47], L = u1 - u0, per = 2 * L / 1.1, q = (((t / per + 0.2 + 0.37 * g[3]) % 1) + 1) % 1, ida = q < 0.5;
              const u = ida ? u0 + L * q * 2 : u1 - L * (q - 0.5) * 2, [x, y] = s.W(u, vv);
              s.flP.poner(i, x, y, ida ? s.ux : -s.ux, ida ? s.uy : -s.uy, 1, 0, 1.1, { z });
            } else {
              const [x, y] = s.W(g[0], g[1]), [tx, ty] = s.W(g[3], g[4]), dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy) || 1;
              s.flP.poner(i, x, y, dx / l, dy / l, 1, 0, 0, { z });
            }
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
