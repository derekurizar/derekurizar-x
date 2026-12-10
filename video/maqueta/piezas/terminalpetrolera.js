// Pieza «terminalpetrolera» (ficha: terminalpetrolera.json; reglas: scripts/maqueta_tipos/terminalpetrolera.py): una
// TERMINAL PETROLERA GENÉRICA en la costa, en bloque-diagrama (esquema, no a escala: ni la forma, el número, el color o la
// capacidad de los tanques, ni el buque, ni el sistema de carga son datos; sin texto, marca ni rótulo). Centrada en `lugar`
// (la orilla) y orientada por `rumbo` (u: de tierra hacia el mar; v: a su izquierda). METROS × `tamano`; h = altura sobre
// el pie del bloque.
// - TIERRA (u −230…−14, a LT = 5 m): pasto y grava; el PATIO DE TANQUES (2–10 tanques genéricos de techo cónico, con anillos,
//   escalera que sube rodeando el casco, baranda arriba y su baliza) en dos filas dentro de su DIQUE de concreto con muros
//   bajos que lo dividen; la TUBERÍA DE TIERRA ADENTRO sobre apoyos (entra por el borde, u = −230) con un ramal a cada
//   tanque; la de salida de cada tanque a un colector, la CASA DE BOMBAS con sus bombas sobre la línea, y la línea de
//   exportación que baja a la orilla. El camino de acceso con su raya, la oficina de dos pisos con su estacionamiento, el
//   cerco con su portón, postes de luz y PALMERAS en la playa (la copa se mece).
// - EL MAR (u −2…400, a WL = 3 m): el agua con destellos que titilan y la espuma en la orilla; el PUENTE DE TUBERÍAS sobre
//   pilotes (u −6…128), la PLATAFORMA DE CARGA (u 128…166) con defensas, bitas, caseta, dos BRAZOS DE CARGA genéricos
//   (columna, brazo y antebrazo) y los DUQUES DE ALBA con su pasarela; el BUQUE TANQUE genérico (casco con su franja de
//   flotación, cubierta con tuberías y pasarela, el múltiple al centro con su grúa, castillo de popa con puente, alas y
//   chimenea, mástil) amarrado con sus cabos a la derecha de la plataforma.
// - CON VIDA: el crudo corre en pulsos (el acento, abstracto) por la tubería de tierra adentro a los tanques y de los
//   tanques por el puente y los brazos al barco; el barco se mece; el agua titila; las palmeras se mecen; operarios
//   genéricos en la plataforma y en la casa de bombas, y alguien camina por el camino.
// LAS FASES (ctx.fase(id, nombre); «la fase manda»):
//   cargar (escrita: la intensidad de los pulsos 0–1; sin escribir, `cargando` decide) · zarpar (0–1: hasta 0.12 los
//   brazos se recogen y se sueltan los cabos; luego el barco se va mar adentro 170 m, acelerando, con su estela) · vacio
//   (> 0: el muelle sin barco, los brazos recogidos y los pulsos apagados: «entre envíos»).
// De noche (ES.noche): postes con su charco de luz, ventanas de la oficina, de la casa de bombas y del barco, balizas de los
//   tanques, luces del mástil y de popa. Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); el azar fijo es ctx.hash.
// AL REVÉS (`sentido: "descargar"`, 2026-12-09): el buque tanque llega de proa (amarrado con la proa hacia tierra) y
//   DESCARGA: los pulsos van del barco por los brazos y el puente a los tanques; los tanques se LLENAN uno tras otro (una
//   banda del color del producto sube por el casco: `nivel` es con cuánto empiezan) y, desde que el primero tiene, el
//   producto SALE por tierra: por los ramales a la línea de tierra adentro y por un ramal a una SALIDA DE TIERRA (patio
//   de concreto con su cabezal y tomas genéricas) donde esperan 0–3 PIPAS (objeto `pipa`, quietas, sin marca). Fases:
//   `llegar` (0–0.85: viene de 180 m mar adentro, frenando, con su estela; 0.86–0.98: los brazos se conectan; ≥ 0.9 los
//   cabos), `descargar` (0–1: el avance del llenado; los pulsos del barco corren mientras 0 < f < 1). Sin `sentido`, la
//   pieza es la de antes.
// PUBLICA en MAQ.TERMINALPETROLERA: LT, WL, PD, VS, UB, filas y piezas[id] = {W, E, tanques, estado: {zarpar, desplazado,
//   carga, vacio, llegar, descargar, niveles}} (lo del último cuadro).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const LT = 5, WL = 3, PD = 8, VS = -16.5, U0 = -230, U1 = 400, V0 = 150, SH = -14;
  const UB = 146, DK = WL + 6.5, ARMS = [139, 151], DESP = 170, DESPL = 180;
  const SLOTS = [-216, -202, -188], VPIPA = -23, HDR = -11, UBR = -222;   // la salida de tierra: las pipas, el cabezal, el ramal
  const filas = (n) => { const o = []; for (let i = 0; i < n; i++) o.push([-205 + 30 * Math.floor(i / 2), i % 2 === 0 ? 30 : 62]); return o; };
  MAQ.TERMINALPETROLERA = { LT, WL, PD, VS, UB, filas, piezas: {} };

  MAQ.PIEZAS.terminalpetrolera = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.5).multiplyScalar(0.86), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.35).multiplyScalar(0.8);
      const cArena = tonos.arena.clone().multiplyScalar(dia ? 1.0 : 1.05), cArenaH = tonos.arena.clone().lerp(tonos.agua, 0.35).multiplyScalar(0.8);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.9);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.3).multiplyScalar(0.72), cTierraO = cTierra.clone().multiplyScalar(0.7);
      const cAgua = tonos.agua.clone(), cAguaF = tonos.agua.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cEspuma = tonos.agua.clone().lerp(C("costa"), noche ? 0.45 : 0.7).multiplyScalar(oscuro ? 1.6 : 1.2);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1.2 : 0.9), cRaya = tonos.muro.clone().lerp(tonos.medio, 0.3);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcretoO = cConcreto.clone().multiplyScalar(0.74);
      const cMuro = tonos.muro.clone().lerp(tonos.pavimento, 0.3), cTecho = tonos.techo.clone().lerp(tonos.linea, 0.25);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.4).multiplyScalar(dia ? 1.0 : 1.1), cMetalO = cMetal.clone().multiplyScalar(0.7);
      const cTanque = tonos.muro.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(oscuro ? 1.0 : 1.02), cTanqueO = cTanque.clone().multiplyScalar(0.8);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(dia ? 1.05 : 1.15), cTubo2 = cTubo.clone().lerp(tonos.secundario, 0.25);
      const cBomba = tonos.secundario.clone().lerp(tonos.linea, 0.3), cBombaO = cBomba.clone().multiplyScalar(0.72);
      const cBrazo = tonos.medio.clone().lerp(tonos.muro, 0.35);
      const cLlanta = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.75 : 0.4), cOsc = tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(oscuro ? 1.0 : 0.5);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.8), cTroncoO = cTronco.clone().multiplyScalar(0.75);
      const cPalma = tonos.verde.clone().lerp(tonos.campo, 0.25).multiplyScalar(0.9), cPalmaO = cPalma.clone().multiplyScalar(0.7);
      const cCasco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 1.25 : 0.9), cFondo = tonos.mal.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.85);
      const cCub = tonos.bien.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.85), cSuper = tonos.muro.clone().multiplyScalar(oscuro ? 1.05 : 1.0);
      const cLuz = C("luces", "acento");
      const cVidrio = noche ? cLuz.clone().multiplyScalar(1.2) : tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55);
      const cFCrudo = C("acento").lerp(tonos.mal, 0.25).multiplyScalar(oscuro ? 1.6 : 1.15);
      const cNivel = cFCrudo.clone().lerp(cTanque, 0.3), cNivelT = cFCrudo.clone().multiplyScalar(1.15);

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
            const P = [[a, e], [b, e], [b, f], [a, f]].map(([uu, vv]) => [uu, vv, hf(uu, vv)]);
            const cc = colf((a + b) / 2, (e + f) / 2);
            cara(acc, P.map(([uu, vv, hh]) => E(uu, vv, hh)), cc, [0, 1, 0]);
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
        const nueva = () => malla.nueva();
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        // una malla con su ORIGEN en E(u, v, h): se arma en coordenadas del mundo y se corre al origen (para moverla o girarla)
        const aparte = (a, u, v, h, orden, op) => {
          if (!a.idx.length) return null;
          const P0 = E(u, v, h);
          for (let i = 0; i < a.pos.length; i += 3) { a.pos[i] -= P0[0]; a.pos[i + 1] -= P0[1]; a.pos[i + 2] -= P0[2]; }
          const m = new THREE.Mesh(malla.geometria(a), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 4;
          m.position.set(P0[0], P0[1], P0[2]); scene.add(m); mats.push(m.material); return { m, P0 };
        };

        const suelo = nueva(), agua = nueva(), solido = nueva(), equipo = nueva(), tubos = nueva(), vid = nueva(), dash = nueva();
        const luces = [];      // [u, v, h, alfa, clase] (clase 0 = poste, 1 = ventana, 2 = baliza)
        const charcos = [];
        const DESC = p.sentido === "descargar";
        const NT = clamp(p.tanques | 0, 2, 10), TQ = filas(NT).map(([u, v], i) => ({ u, v, R: 9 + 1.5 * hz(i, 3), h: 12 + 2.5 * hz(i, 4) }));
        const uT0 = TQ[0].u, uT1 = TQ[TQ.length - 1].u, DU0 = uT0 - 16, DU1 = uT1 + 20;

        // ================= el suelo: tierra (pasto, grava del patio y de la casa de bombas, arena hacia la playa), la playa, el mar
        const enDique = (u, v) => u > DU0 - 3 && u < DU1 + 3 && v > 11 && v < 83;
        const enBombas = (u, v) => u > -62 && u < -14 && v > -34 && v < 16;
        losa(suelo, U0, SH, -V0, V0, 5, 5, () => LT, (u, v) => {
          let c = (ruido(u, v, 14, 5) > 0.55 ? cPasto2 : cPasto).clone().multiplyScalar(0.9 + 0.14 * ruido(u, v, 3, 6));
          if (enDique(u, v) || enBombas(u, v)) c = cGrava.clone().multiplyScalar(0.88 + 0.12 * ruido(u, v, 2.5, 7));
          return c.lerp(cArena, ctx.suave(-46, -16, u));
        });
        const hPlaya = (u) => LT + (WL - 0.8 - LT) * (u - SH) / (6 - SH);
        losa(suelo, SH, 6, -V0, V0, 2.5, 6, (u) => hPlaya(u), (u, v) => cArena.clone().lerp(cArenaH, ctx.suave(-6, 2, u)).multiplyScalar(0.94 + 0.08 * ruido(u, v, 4, 8)));
        const colMar = (u, v) => cAgua.clone().lerp(cAguaF, 0.15 + 0.35 * ctx.suave(0, 380, u)).multiplyScalar(0.96 + 0.06 * ruido(u, v, 40, 9));
        losa(agua, -2, U1, -V0, V0, 16, 16, () => WL, colMar);
        // los costados del bloque: la tierra con su franja oscura abajo; el agua, honda
        for (const s of [-1, 1]) {
          const v = s * V0;
          cara(solido, [E(U0, v, 0), E(SH, v, 0), E(SH, v, LT), E(U0, v, LT)], cTierra, haciaV(s));
          cara(solido, [E(U0, v, 0), E(SH, v, 0), E(SH, v, 1.4), E(U0, v, 1.4)], cTierraO, haciaV(s));
          cara(solido, [E(SH, v, 0), E(-2, v, 0), E(-2, v, hPlaya(-2)), E(SH, v, LT)], cTierra, haciaV(s));
          cara(solido, [E(-2, v, 0), E(U1, v, 0), E(U1, v, WL), E(-2, v, WL)], cAguaF, haciaV(s));
        }
        cara(solido, [E(U0, -V0, 0), E(U0, V0, 0), E(U0, V0, LT), E(U0, -V0, LT)], cTierra, haciaU(-1));
        cara(solido, [E(U0, -V0, 0), E(U0, V0, 0), E(U0, V0, 1.4), E(U0, -V0, 1.4)], cTierraO, haciaU(-1));
        cara(solido, [E(U1, -V0, 0), E(U1, V0, 0), E(U1, V0, WL), E(U1, -V0, WL)], cAguaF, haciaU(1));

        // ================= el camino, su raya, el ramal a la casa de bombas y el estacionamiento de la oficina
        const ZC = LT + 0.06;
        quad(suelo, [[U0, -64, ZC], [-36, -64, ZC], [-36, -56, ZC], [U0, -56, ZC]], cAsf);
        quad(suelo, [[-44, -56, ZC], [-36, -56, ZC], [-36, -30, ZC], [-44, -30, ZC]], cAsf);
        for (let u = U0 + 2; u < -40; u += 8) quad(suelo, [[u, -60.15, ZC + 0.02], [u + 4, -60.15, ZC + 0.02], [u + 4, -59.85, ZC + 0.02], [u, -59.85, ZC + 0.02]], cRaya);
        quad(suelo, [[-160, -56, ZC], [-118, -56, ZC], [-118, -50, ZC], [-160, -50, ZC]], cAsf.clone().multiplyScalar(1.08));
        for (let u = -158; u < -120; u += 4) quad(suelo, [[u, -55.8, ZC + 0.02], [u + 0.2, -55.8, ZC + 0.02], [u + 0.2, -50.4, ZC + 0.02], [u, -50.4, ZC + 0.02]], cRaya);

        // ================= el cerco: postes, dos hilos y el portón abierto
        const cerco = (pts) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va] = pts[k], [ub, vb] = pts[k + 1], L = Math.hypot(ub - ua, vb - va), n = Math.max(1, Math.round(L / 5));
            for (let i = 0; i <= n; i++) { const f = i / n, u = ua + (ub - ua) * f, v = va + (vb - va) * f; caja(solido, u - 0.1, u + 0.1, v - 0.1, v + 0.1, LT, LT + 2.2, cMetalO, cMetal); }
            for (const h of [LT + 1.0, LT + 2.0]) twu(solido, ua, va, h, ub, vb, h, 0.04, 4, cMetal, null);
          }
        };
        cerco([[U0 + 3, -V0 + 4], [U0 + 3, -67]]); cerco([[U0 + 3, -53], [U0 + 3, 1]]); cerco([[U0 + 3, 12], [U0 + 3, V0 - 4]]);
        cerco([[U0 + 3, -V0 + 4], [-50, -V0 + 4]]); cerco([[U0 + 3, V0 - 4], [-50, V0 - 4]]);
        for (const v of [-67, -53]) caja(solido, U0 + 2.6, U0 + 3.4, v - 0.4, v + 0.4, LT, LT + 2.8, cConcretoO, cConcreto);
        caja(solido, U0 + 3.4, U0 + 10, -67.6, -67.2, LT + 0.3, LT + 2.0, cMetal);   // el portón, abierto contra el cerco

        // ================= el patio de tanques: el dique, sus muros bajos y los tanques
        for (const [a0, a1, b0, b1] of [[DU0, DU1, 12, 13.6], [DU0, DU1, 80.4, 82], [DU0, DU0 + 1.6, 12, 82], [DU1 - 1.6, DU1, 12, 82]]) caja(solido, a0, a1, b0, b1, LT, LT + 1.8, cConcretoO, cConcreto);
        for (let i = 1; i < Math.ceil(NT / 2); i++) { const u = uT0 + 30 * i - 15; caja(solido, u - 0.3, u + 0.3, 13.6, 80.4, LT, LT + 0.9, cConcretoO, cConcreto); }
        caja(solido, DU0 + 1.6, DU1 - 1.6, 45.7, 46.3, LT, LT + 0.9, cConcretoO, cConcreto);
        for (const u of [DU0 + 6, DU1 - 6]) { for (let k = 0; k < 4; k++) caja(solido, u - 1, u + 1, 9.6 + k * 0.6, 10.2 + k * 0.6, LT, LT + 0.45 * (k + 1), cConcretoO, cConcreto); }   // escalones sobre el dique
        TQ.forEach((T, k) => {
          const { u, v, R, h } = T, z0 = LT + 0.35, zt = z0 + h;
          cil(equipo, u, v, LT, z0, R + 0.5, 28, cConcretoO, cConcreto);
          cil(equipo, u, v, z0, zt, R, 32, cTanque, null);
          for (let z = z0 + 2.1; z < zt - 0.4; z += 2.1) cil(equipo, u, v, z - 0.07, z + 0.07, R + 0.04, 32, cTanqueO, null);
          cil(equipo, u, v, zt, zt + 0.35, R + 0.12, 32, cTanqueO, null);
          cil(equipo, u, v, zt + 0.35, zt + 1.5, R + 0.12, 32, cTanqueO, cTanque, 1.4);   // el techo cónico
          cil(equipo, u, v, zt + 1.5, zt + 1.9, 0.8, 10, cMetalO, cMetal);
          // la escalera que sube rodeando el casco: dos pasamanos y los peldaños
          const a0 = -Math.PI / 2 + 0.6 * hz(k, 5), a1 = a0 + 1.7, n = 14;
          const PE = (a, z, rr) => [u + rr * Math.cos(a), v + rr * Math.sin(a), z];
          for (let i = 0; i < n; i++) {
            const fa = i / n, fb = (i + 1) / n, aa = a0 + (a1 - a0) * fa, ab = a0 + (a1 - a0) * fb, za = z0 + h * fa, zb = z0 + h * fb;
            for (const rr of [R + 0.3, R + 1.3]) { const A = PE(aa, za + 1.0, rr), B = PE(ab, zb + 1.0, rr); twu(equipo, A[0], A[1], A[2], B[0], B[1], B[2], 0.05, 4, cMetal, null); }
            const A = PE(aa, za, R + 0.25), B = PE(aa, za, R + 1.35), A2 = PE(aa + 0.05, za, R + 0.25), B2 = PE(aa + 0.05, za, R + 1.35);
            quad(equipo, [[A[0], A[1], za + 0.05], [B[0], B[1], za + 0.05], [B2[0], B2[1], za + 0.05], [A2[0], A2[1], za + 0.05]], cMetalO, [0, 1, 0]);
            if (i % 3 === 0) { const Q = PE(aa, za, R + 1.3); twu(equipo, Q[0], Q[1], za, Q[0], Q[1], za + 1.0, 0.04, 4, cMetal, null); }
          }
          // la baranda de arriba (un tramo junto a la escalera) y la baliza
          for (let i = 0; i < 8; i++) { const aa = a1 - 0.12 * i, ab = a1 - 0.12 * (i + 1), A = PE(aa, zt + 0.4, R - 0.3), B = PE(ab, zt + 0.4, R - 0.3);
            twu(equipo, A[0], A[1], zt + 1.4, B[0], B[1], zt + 1.4, 0.04, 4, cMetal, null); twu(equipo, A[0], A[1], zt + 0.4, A[0], A[1], zt + 1.4, 0.04, 4, cMetal, null); }
          luces.push([u, v, zt + 2.2, 0.85, 2]);
          // el NIVEL (descargar o `nivel`): una banda del color del producto que sube por el casco (se escala en alto)
          if (DESC || (p.nivel || 0) > 0) {
            const nb = nueva(); cil(nb, u, v, z0, zt, R + 0.1, 32, cNivel, null);
            cil(nb, u, v, zt - 0.35, zt, R + 0.14, 32, cNivelT, null);
            T.banda = aparte(nb, u, v, z0, 4);
          }
        });
        // el orden de llenado: primero el más cercano al mar
        const RANK = TQ.map((T, i) => i).sort((a, b) => TQ[b].u - TQ[a].u || TQ[a].v - TQ[b].v);
        RANK.forEach((i, k) => { TQ[i].rank = k; });

        // ================= las tuberías: el tubo, sus codos, apoyos de concreto y los pulsos encima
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
        const tuberia = (pts, rr, col, tipo, vel, apoyos, piso) => {
          for (let k = 0; k + 1 < pts.length; k++) {
            const [ua, va, ha] = pts[k], [ub, vb, hb] = pts[k + 1];
            twu(tubos, ua, va, ha, ub, vb, hb, rr, 12, col, null);
            const Lk = Math.hypot(ub - ua, vb - va);
            if (apoyos && Lk > 1) for (let s = 3; s < Lk - 1; s += 7) { const f = s / Lk, u = ua + (ub - ua) * f, v = va + (vb - va) * f, h = ha + (hb - ha) * f, pu = Math.abs((vb - va) / Lk), pv = Math.abs((ub - ua) / Lk);
              caja(solido, u - 0.25 - pu * 0.6, u + 0.25 + pu * 0.6, v - 0.25 - pv * 0.6, v + 0.25 + pv * 0.6, piso === undefined ? LT : piso, h - rr, cConcretoO, cConcreto); }
          }
          for (let k = 1; k + 1 < pts.length; k++) { const [u, v, h] = pts[k]; tubo(tubos, E(u, v, h - rr * 1.1), E(u, v, h + rr * 1.1), rr * 1.12 * M, 12, col.clone().multiplyScalar(0.88), col); }
          if (tipo) pulsos(pts, rr * 0.55, rr + 0.06, tipo, vel);
        };
        // la que llega de tierra adentro (entra por el borde) y su ramal a cada tanque
        const hIn = LT + 1.0, hOut = LT + 1.7, hX = LT + 2.9;
        tuberia([[U0, 6, hIn], [uT1 + 14, 6, hIn]], 0.42, cTubo, "entra", 7, true);
        cil(tubos, U0 + 0.4, 6, hIn - 0.7, hIn + 0.7, 0.7, 12, cMetalO, null);
        caja(solido, U0 + 1, U0 + 3, 4.6, 7.4, LT, hIn - 0.4, cConcretoO, cConcreto);
        { const A = E(U0 + 12, 6, hIn + 0.42), B = E(U0 + 12, 6, hIn + 1.6); tubo(tubos, A, B, 0.09 * M, 8, cMetal, null);
          tubo(tubos, E(U0 + 12, 5.2, hIn + 1.6), E(U0 + 12, 6.8, hIn + 1.6), 0.6 * M, 16, cBombaO, cBomba); }   // la válvula de compuerta con su volante
        TQ.forEach((T, i) => {
          const fila0 = i % 2 === 0, ui = fila0 ? T.u - 3 : T.u + 12, uo = fila0 ? T.u + 3 : T.u + 18;
          if (fila0) {
            tuberia([[ui, 6, hIn], [ui, 8, hX], [ui, T.v - T.R - 0.1, hX], [ui, T.v - Math.sqrt(T.R * T.R - 9) + 0.2, hX - 1.2]], 0.26, cTubo, "entra", 7, true);
            tuberia([[uo, T.v - Math.sqrt(T.R * T.R - 9) + 0.2, LT + 1.1], [uo, 16, hX], [uo, 10, hOut]], 0.28, cTubo2, "sale", 7, true);
          } else {
            tuberia([[ui, 6, hIn], [ui, 8, hX], [ui, T.v, hX], [T.u + T.R - 0.2, T.v, hX - 1.2]], 0.26, cTubo, "entra", 7, true);
            tuberia([[T.u + T.R - 0.2, T.v + 3, LT + 1.1], [uo, T.v + 3, LT + 1.1], [uo, 12, hX + 0.5], [uo, 10, hOut]], 0.28, cTubo2, "sale", 7, true);
          }
        });
        // el colector de salida, la casa de bombas y la línea de exportación a la orilla y por el puente
        tuberia([[uT0 + 3, 10, hOut], [-56, 10, hOut], [-56, -6, hOut], [-20, -6, hOut], [-20, -1.6, hOut], [-17, -1.6, hOut], [-14, -1.6, PD + 0.75], [128, -1.6, PD + 0.75], [153, -1.6, PD + 0.75]], 0.5, cTubo2, "sale", 7, false);
        for (let u = -54; u < -22; u += 7) caja(solido, u - 0.5, u + 0.5, -6.8, -5.2, LT, hOut - 0.5, cConcretoO, cConcreto);
        for (let v = 8; v > -6; v -= 5) caja(solido, -56.8, -55.2, v - 0.5, v + 0.5, LT, hOut - 0.5, cConcretoO, cConcreto);
        for (let u = uT0 + 8; u < -58; u += 7) caja(solido, u - 0.5, u + 0.5, 9.2, 10.8, LT, hOut - 0.5, cConcretoO, cConcreto);
        for (const ua of ARMS) tuberia([[ua, -1.6, PD + 0.75], [ua, -3.5, PD + 0.75]], 0.4, cTubo2, "sale", 7, false);
        tuberia([[-24, 1.6, LT + 1.2], [-17, 1.6, LT + 1.2], [-14, 1.6, PD + 0.75], [150, 1.6, PD + 0.75]], 0.3, cTubo, null, 0, false);   // una segunda línea, sin pulsos
        // las bombas sobre la línea (patín, motor, cuerpo) y la casa de bombas
        for (let k = 0; k < 3; k++) {
          const u = -48 + k * 9;
          caja(equipo, u - 2.4, u + 2.4, -9.5, -2.5, LT, LT + 0.4, cConcretoO, cConcreto);
          tubo(equipo, E(u - 2.0, -6, LT + 1.3), E(u + 0.4, -6, LT + 1.3), 0.85 * M, 14, cBomba, cBombaO);
          tubo(equipo, E(u + 0.4, -6, LT + 1.3), E(u + 2.0, -6, LT + 1.3), 0.6 * M, 14, cBombaO, cBomba);
          caja(equipo, u - 1.0, u + 0.2, -8.5, -7.0, LT + 0.4, LT + 1.6, cMetalO, cMetal);
        }
        { const u0 = -50, u1 = -36, v0 = -30, v1 = -18, z1 = LT + 5.2;
          caja(solido, u0, u1, v0, v1, LT, LT + 0.5, cConcretoO);
          caja(solido, u0 + 0.1, u1 - 0.1, v0 + 0.1, v1 - 0.1, LT + 0.5, z1, cMuro);
          for (let uu = u0 + 1.5; uu < u1 - 2; uu += 3.2) quad(vid, [[uu, v1 + 0.03, LT + 2.4], [uu + 1.9, v1 + 0.03, LT + 2.4], [uu + 1.9, v1 + 0.03, LT + 3.8], [uu, v1 + 0.03, LT + 3.8]], cVidrio, haciaV(1));
          quad(solido, [[u1 + 0.03, v0 + 4, LT + 0.5], [u1 + 0.03, v0 + 7.5, LT + 0.5], [u1 + 0.03, v0 + 7.5, LT + 3.9], [u1 + 0.03, v0 + 4, LT + 3.9]], cOsc, haciaU(1));
          caja(solido, u0 - 0.6, u1 + 0.6, v0 - 0.6, v1 + 0.6, z1, z1 + 0.3, cTecho);
          caja(equipo, u0 + 2, u0 + 5, v0 + 3, v0 + 6, z1 + 0.3, z1 + 1.4, cMetalO, cMetal);
          luces.push([u1 + 0.5, v0 + 5.7, LT + 4.2, 0.6, 1]);
        }

        // ================= la oficina de dos pisos (bandas de ventanas, puerta, pretil, equipo en la azotea)
        { const u0 = -152, u1 = -124, v0 = -46, v1 = -32, z1 = LT + 7.4;
          caja(solido, u0, u1, v0, v1, LT, LT + 0.5, cConcretoO);
          caja(solido, u0 + 0.1, u1 - 0.1, v0 + 0.1, v1 - 0.1, LT + 0.5, z1, cMuro);
          caja(solido, u0 + 0.05, u1 - 0.05, v0 + 0.05, v1 - 0.05, LT + 3.8, LT + 4.1, cMuro.clone().multiplyScalar(0.85));
          for (const zb of [LT + 1.5, LT + 4.9]) {
            for (let uu = u0 + 1.2; uu < u1 - 1.5; uu += 2.7) quad(vid, [[uu, v0 - 0.03, zb], [uu + 1.8, v0 - 0.03, zb], [uu + 1.8, v0 - 0.03, zb + 1.5], [uu, v0 - 0.03, zb + 1.5]], cVidrio, haciaV(-1));
            for (let vv = v0 + 1.2; vv < v1 - 1.5; vv += 2.7) quad(vid, [[u1 + 0.03, vv, zb], [u1 + 0.03, vv + 1.8, zb], [u1 + 0.03, vv + 1.8, zb + 1.5], [u1 + 0.03, vv, zb + 1.5]], cVidrio, haciaU(1));
          }
          quad(solido, [[-139.5, v0 - 0.04, LT + 0.5], [-136.5, v0 - 0.04, LT + 0.5], [-136.5, v0 - 0.04, LT + 3.2], [-139.5, v0 - 0.04, LT + 3.2]], cOsc, haciaV(-1));
          caja(solido, -141, -135, v0 - 2.2, v0, LT + 3.3, LT + 3.55, cTecho);
          caja(solido, u0, u1, v0, v1, z1, z1 + 0.25, cTecho);
          for (const [a0, a1, b0, b1] of [[u0, u1, v0, v0 + 0.3], [u0, u1, v1 - 0.3, v1], [u0, u0 + 0.3, v0, v1], [u1 - 0.3, u1, v0, v1]]) caja(solido, a0, a1, b0, b1, z1 + 0.25, z1 + 1.0, cMuro);
          caja(equipo, u0 + 4, u0 + 8, v0 + 4, v0 + 7, z1 + 0.25, z1 + 1.6, cMetalO, cMetal);
          caja(equipo, u0 + 12, u0 + 14, v0 + 8, v0 + 10, z1 + 0.25, z1 + 1.2, cMetalO, cMetal);
          luces.push([-138, v0 - 2.6, LT + 3.0, 0.7, 1]);
        }

        // ================= postes de luz (con su charco de noche)
        const poste = (u, v, h0, alto, du, dv) => {
          twu(solido, u, v, h0, u, v, h0 + 0.5, 0.32, 10, cConcreto, cConcreto);
          twu(solido, u, v, h0 + 0.5, u, v, h0 + alto, 0.12, 8, cMetal, cMetal);
          twu(solido, u, v, h0 + alto - 0.3, u + du * 1.5, v + dv * 1.5, h0 + alto, 0.06, 4, cMetal, null);
          caja(solido, u + du * 1.5 - 0.4, u + du * 1.5 + 0.4, v + dv * 1.5 - 0.25, v + dv * 1.5 + 0.25, h0 + alto - 0.15, h0 + alto + 0.15, cMetal);
          luces.push([u + du * 1.5, v + dv * 1.5, h0 + alto - 0.3, 0.9, 0]);
          charcos.push([u + du * 1.5, v + dv * 1.5, h0, alto * 1.1]);
        };
        for (const u of [-214, -176, -138, -100, -62]) poste(u, -53.5, LT, 9, 0, -1);
        poste(-30, -14, LT, 9, -1, 0); poste(-62, 2, LT, 9, 1, 0); poste((DU0 + DU1) / 2, 8.4, LT, 10, 0, 1);
        for (let u = 14; u < 128; u += 28) poste(u, 3.3, PD, 7, 0, -1);
        poste(132, 7.5, PD, 9, 0, -1); poste(162, 7.5, PD, 9, 0, -1);

        // ================= la SALIDA DE TIERRA (solo al revés): patio de concreto con bordillo, su acceso al camino, el ramal
        // desde la línea de tierra adentro, el cabezal sobre apoyos y una toma genérica (columna con válvula) por puesto
        if (DESC) {
          const ZP = LT + 0.12;
          losa(suelo, -225, -178, -44, -8, 4, 4, () => ZP, (u, v) => cConcreto.clone().multiplyScalar(0.92 + 0.1 * ruido(u, v, 3, 31)));
          for (const [a0, a1, b0, b1] of [[-225, -178, -8.4, -8], [-225, -224.6, -44, -8], [-178.4, -178, -44, -8]]) caja(solido, a0, a1, b0, b1, LT, LT + 0.45, cConcretoO, cConcreto);
          quad(suelo, [[-210, -56, ZC], [-182, -56, ZC], [-182, -44, ZC], [-210, -44, ZC]], cAsf);
          for (const u of SLOTS) for (const s2 of [-1, 1]) quad(suelo, [[u + s2 * 3.6 - 0.12, -40, ZP + 0.02], [u + s2 * 3.6 + 0.12, -40, ZP + 0.02], [u + s2 * 3.6 + 0.12, -15, ZP + 0.02], [u + s2 * 3.6 - 0.12, -15, ZP + 0.02]], cRaya);
          tuberia([[UBR, 6, hIn], [UBR, HDR, hIn]], 0.34, cTubo, "tierra", 7, true);
          tuberia([[UBR, HDR, hIn], [SLOTS[2] + 2, HDR, hIn]], 0.3, cTubo, "tierra", 7, true, LT);
          for (const u of SLOTS) {
            tuberia([[u, HDR, hIn], [u, HDR - 2.6, hIn], [u, HDR - 2.6, LT + 3.4]], 0.18, cTubo2, "tierra", 7, false);
            caja(solido, u - 0.7, u + 0.7, HDR - 3.3, HDR - 1.9, LT, LT + 0.5, cConcretoO, cConcreto);
            cil(equipo, u, HDR - 2.6, LT + 0.5, LT + 3.2, 0.32, 12, cMetal, null);
            tubo(equipo, E(u - 0.45, HDR - 2.6, LT + 2.0), E(u + 0.45, HDR - 2.6, LT + 2.0), 0.42 * M, 14, cBombaO, cBomba);   // su válvula
            for (const b of [-1, 1]) caja(solido, u + b * 5.2 - 0.25, u + b * 5.2 + 0.25, HDR - 4.2, HDR - 3.7, LT, LT + 0.9, tonos.mal.clone().lerp(tonos.muro, 0.3), tonos.mal.clone().lerp(tonos.muro, 0.5));   // los bolardos del puesto
          }
          poste(-180.5, -26, LT, 9, -1, 0); poste(-180.5, -42, LT, 9, -1, 0);
        }

        // ================= el puente de tuberías: estribo, losa sobre pilotes, apoyos de tubo, barandas
        caja(solido, -14, -4, -4.2, 4.2, LT - 2.5, PD, cConcretoO, cConcreto);
        caja(solido, -6, 128, -3.5, 3.5, PD - 0.8, PD, cConcretoO, cConcreto);
        for (let u = 2; u < 128; u += 10) {
          for (const v of [-2.8, 2.8]) twu(solido, u, v, WL - 1, u, v, PD - 0.8, 0.35, 10, cConcretoO, null);
          caja(solido, u - 0.5, u + 0.5, -3.4, 3.4, PD - 1.6, PD - 0.8, cConcretoO, cConcreto);
        }
        for (let u = -2; u < 128; u += 6) caja(solido, u - 0.25, u + 0.25, -2.6, 2.6, PD, PD + 0.3, cConcretoO, cConcreto);
        for (const v of [-3.35, 3.35]) {
          for (let u = -6; u <= 128; u += 3) twu(solido, u, v, PD, u, v, PD + 1.1, 0.04, 4, cMetal, null);
          twu(solido, -6, v, PD + 1.1, 128, v, PD + 1.1, 0.05, 6, cMetal, null);
          twu(solido, -6, v, PD + 0.55, 128, v, PD + 0.55, 0.035, 4, cMetal, null);
        }
        // la plataforma de carga: losa, pilotes, defensas, bitas, la caseta y las columnas de los brazos
        caja(solido, 128, 166, -6, 8, PD - 0.9, PD, cConcretoO, cConcreto);
        for (let u = 131; u < 166; u += 8) for (const v of [-4.8, 1, 6.8]) twu(solido, u, v, WL - 1, u, v, PD - 0.9, 0.45, 10, cConcretoO, null);
        for (const u of [131, 145, 159]) { twu(solido, u, -6.6, WL - 0.6, u, -6.6, PD + 0.1, 0.75, 14, cLlanta, cLlanta); caja(solido, u - 1.2, u + 1.2, -6.4, -6.0, WL + 0.5, PD - 0.2, cOsc); }
        const bita = (u, v, h) => { twu(solido, u, v, h, u, v, h + 0.6, 0.3, 12, cOsc, cOsc); twu(solido, u, v, h + 0.6, u, v, h + 0.72, 0.42, 12, cOsc, cOsc); };
        bita(130.5, -5.1, PD); bita(164, -5.1, PD);
        { const u0 = 155, u1 = 163, v0 = 2.5, v1 = 7.2, z1 = PD + 3;
          caja(solido, u0, u1, v0, v1, PD, z1, cMuro);
          quad(vid, [[u0 + 1, v0 - 0.03, PD + 1.3], [u1 - 1, v0 - 0.03, PD + 1.3], [u1 - 1, v0 - 0.03, PD + 2.4], [u0 + 1, v0 - 0.03, PD + 2.4]], cVidrio, haciaV(-1));
          caja(solido, u0 - 0.4, u1 + 0.4, v0 - 0.6, v1 + 0.4, z1, z1 + 0.25, cTecho);
          luces.push([u0 + 4, v0 - 0.8, PD + 2.6, 0.6, 1]);
        }
        for (const v of [7.85]) { for (let u = 128; u <= 166; u += 3) twu(solido, u, v, PD, u, v, PD + 1.1, 0.04, 4, cMetal, null); twu(solido, 128, v, PD + 1.1, 166, v, PD + 1.1, 0.05, 6, cMetal, null); }
        const HP = PD + 12.5;
        for (const ua of ARMS) {
          caja(equipo, ua - 1.4, ua + 1.4, -4.9, -2.1, PD, PD + 0.5, cConcretoO, cConcreto);
          cil(equipo, ua, -3.5, PD + 0.5, HP - 0.6, 0.55, 14, cBrazo, null);
          caja(equipo, ua - 0.7, ua + 0.7, -4.2, -2.8, HP - 0.9, HP + 0.5, cBrazo.clone().multiplyScalar(0.8), cBrazo);
          caja(equipo, ua - 0.8, ua + 0.8, -2.6, -1.2, HP - 0.4, HP + 1.0, cOsc);   // el contrapeso
          for (let z = PD + 1.5; z < HP - 1; z += 3) cil(equipo, ua, -3.5, z - 0.08, z + 0.08, 0.62, 14, cBrazo.clone().multiplyScalar(0.8), null);
        }
        // los duques de alba (proa y popa del barco) y la pasarela al de proa
        caja(solido, 194, 200, -7.2, -1.8, PD - 0.8, PD, cConcretoO, cConcreto);
        for (const [u, v] of [[195, -6.2], [199, -6.2], [195, -2.8], [199, -2.8]]) twu(solido, u, v, WL - 1, u, v, PD - 0.8, 0.4, 10, cConcretoO, null);
        bita(197, -5.6, PD);
        caja(solido, 166, 194, -3.4, -2.2, PD - 0.25, PD - 0.05, cMetalO, cMetal);
        for (const v of [-3.4, -2.2]) { for (let u = 166; u <= 194; u += 3.5) twu(solido, u, v, PD - 0.05, u, v, PD + 1.0, 0.035, 4, cMetal, null); twu(solido, 166, v, PD + 1.0, 194, v, PD + 1.0, 0.04, 4, cMetal, null); }
        for (const u of [176, 186]) twu(solido, u, -2.8, WL - 1, u, -2.8, PD - 0.25, 0.22, 8, cMetalO, null);
        caja(solido, 92, 98, -7.0, -3.5, PD - 0.8, PD, cConcretoO, cConcreto);
        for (const u of [93, 97]) twu(solido, u, -6.2, WL - 1, u, -6.2, PD - 0.8, 0.4, 10, cConcretoO, null);
        bita(95, -5.6, PD);

        // ================= las palmeras: tronco curvo con anillos; la copa (hojas que cuelgan) aparte para mecerse
        const PALMAS = [];
        const sitios = [];
        for (let v = -V0 + 10; v < V0 - 8; v += 15) { if (Math.abs(v) < 16) continue; sitios.push([-26 - 9 * hz(Math.round(v) + 500, 20), v + 6 * (hz(Math.round(v) + 500, 21) - 0.5)]); }
        sitios.push([-118, -27], [-160, -27], [-114, -49], [-68, -40], [-72, 30], [-80, 100]);
        sitios.forEach(([u, v], i) => {
          const alto = 8 + 4.5 * hz(i, 22), lean = 0.12 + 0.22 * hz(i, 23), ang = (hz(i, 24) - 0.3) * 1.6, du = Math.cos(ang) * lean, dv = Math.sin(ang) * lean;
          const hb = u > SH ? hPlaya(u) : LT, n = 6, pts = [];
          for (let k = 0; k <= n; k++) { const f = k / n, b = alto * f * f * 0.55; pts.push([u + du * b, v + dv * b, hb + alto * f]); }
          for (let k = 0; k < n; k++) { const [a, b, c] = pts[k], [d, e, g] = pts[k + 1]; twu(equipo, a, b, c - 0.05, d, e, g, 0.36 - 0.022 * k, 10, k % 2 ? cTronco : cTroncoO, null);
            twu(equipo, a, b, c - 0.1, a, b, c + 0.1, 0.4 - 0.022 * k, 10, cTroncoO, null); }
          const [tu, tv, th] = pts[n], copa = nueva();
          const NH = 9;
          for (let j = 0; j < NH; j++) {
            const a = TAU * j / NH + hz(i * 13 + j, 25) * 0.4, L = 4.2 + 1.6 * hz(i * 13 + j, 26), ca = Math.cos(a), sa = Math.sin(a), rise = 0.9 + 0.5 * hz(i * 13 + j, 27);
            const P = (f) => [tu + ca * L * f, tv + sa * L * f, th + rise * f * 2 * (1 - f) - 1.9 * f * f], wf = (f) => 0.75 * Math.sin(Math.PI * Math.min(1, f * 1.3 + 0.1));
            for (let q = 0; q < 4; q++) {
              const fa = q / 4, fb = (q + 1) / 4, A = P(fa), B = P(fb), wa = wf(fa), wb = wf(fb), col = q % 2 ? cPalma : cPalmaO;
              quad(copa, [[A[0] - sa * wa, A[1] + ca * wa, A[2]], [B[0] - sa * wb, B[1] + ca * wb, B[2]], [B[0], B[1], B[2] + 0.12], [A[0], A[1], A[2] + 0.12]], col, [0, 1, 0]);
              quad(copa, [[A[0], A[1], A[2] + 0.12], [B[0], B[1], B[2] + 0.12], [B[0] + sa * wb, B[1] - ca * wb, B[2]], [A[0] + sa * wa, A[1] - ca * wa, A[2]]], col.clone().multiplyScalar(0.9), [0, 1, 0]);
            }
          }
          cil(copa, tu, tv, th - 0.7, th + 0.25, 0.45, 8, cTroncoO, cPalmaO);
          const ap = aparte(copa, tu, tv, th, 4);
          if (ap) PALMAS.push({ m: ap.m, ph: hz(i, 28) * TAU, w: 0.6 + 0.4 * hz(i, 29) });
        });

        // ================= el agua con vida: destellos que titilan y dos bandas de espuma en la orilla
        for (let i = 0; i < 380; i++) {
          const u = 8 + (U1 - 14) * hz(i, 40), v = -V0 + 4 + (2 * V0 - 8) * hz(i, 41), lg = 1.8 + 2.2 * hz(i, 42), an = 0.22 + 0.15 * hz(i, 43), i0 = dash.pos.length / 3;
          for (const [a, b] of [[-an, -lg], [an, -lg], [an, lg], [-an, lg]]) { const Q = E(u + a, v + b, WL + 0.04); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
          dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
          DASH.push({ i0, tipo: "brillo", ph: hz(i, 44) * TAU, w: 0.5 + 0.9 * hz(i, 45), c0: colMar(u, v).multiplyScalar(lTop) });
        }
        for (const [ub, an, k] of [[0.2, 0.9, 0], [3.0, 0.6, 1]]) for (let v = -V0 + 1; v < V0 - 4; v += 5) {
          if (k === 0 && Math.abs(v + 2.5) < 7) continue;
          const i0 = dash.pos.length / 3, u = ub + 0.6 * Math.sin(v / 13 + k);
          for (const [a, b] of [[-an, 0], [an, 0], [an, 4.6], [-an, 4.6]]) { const Q = E(u + a, v + b, WL + 0.05); dash.pos.push(Q[0], Q[1], Q[2]); dash.col.push(0, 0, 0); }
          dash.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
          DASH.push({ i0, tipo: "espuma", s: v, k, c0: colMar(u, v).multiplyScalar(lTop) });
        }

        // ================= el BUQUE TANQUE genérico (x: de popa a proa, w: hacia la plataforma), armado en su atraque
        const barco = nueva(), bvid = nueva();
        const sx = (x) => UB + x, sw = (w) => VS + w;
        const hCub = (x) => DK + 1.5 * ctx.suave(34, 64, x);
        const ST = [[-64, 8.0], [-60, 9], [36, 9], [48, 7.9], [56, 5.4], [61.5, 2.6], [64.5, 0]];
        const BAJA = WL - 1.2, FRANJA = WL + 1.3;
        for (let k = 0; k + 1 < ST.length; k++) {
          const [xa, wa] = ST[k], [xb, wb] = ST[k + 1];
          for (const s of [-1, 1]) {
            cara(barco, [E(sx(xa), sw(s * wa), BAJA), E(sx(xb), sw(s * wb), BAJA), E(sx(xb), sw(s * wb), FRANJA), E(sx(xa), sw(s * wa), FRANJA)], cFondo, haciaV(s));
            cara(barco, [E(sx(xa), sw(s * wa), FRANJA), E(sx(xb), sw(s * wb), FRANJA), E(sx(xb), sw(s * wb), hCub(xb)), E(sx(xa), sw(s * wa), hCub(xa))], cCasco, haciaV(s));
            twu(barco, sx(xa), sw(s * (wa - 0.15)), hCub(xa) + 1.0, sx(xb), sw(s * (wb - 0.15)), hCub(xb) + 1.0, 0.05, 4, cSuper, null);
          }
          quad(barco, [[sx(xa), sw(-wa), hCub(xa)], [sx(xb), sw(-wb), hCub(xb)], [sx(xb), sw(wb), hCub(xb)], [sx(xa), sw(wa), hCub(xa)]], cCub, [0, 1, 0]);
        }
        for (const x of [-62, -40, -20, 0, 20, 40]) for (const s of [-1, 1]) { const w = x < -59 ? 8.4 : 8.85; twu(barco, sx(x), sw(s * w), hCub(x), sx(x), sw(s * w), hCub(x) + 1.0, 0.05, 4, cSuper, null); }
        cara(barco, [E(sx(-64), sw(-8), BAJA), E(sx(-64), sw(8), BAJA), E(sx(-64), sw(8), FRANJA), E(sx(-64), sw(-8), FRANJA)], cFondo, haciaU(-1));
        cara(barco, [E(sx(-64), sw(-8), FRANJA), E(sx(-64), sw(8), FRANJA), E(sx(-64), sw(8), DK), E(sx(-64), sw(-8), DK)], cCasco, haciaU(-1));
        // la cubierta: tres tubos a lo largo, la pasarela elevada, las tapas de los tanques, el múltiple con su grúa, el mástil
        for (const w of [-2.2, -1.2, -0.2]) twu(barco, sx(-45), sw(w), DK + 0.6, sx(50), sw(w), hCub(50) + 0.6, 0.3, 10, cTubo2, cTubo2);
        caja(barco, sx(-45), sx(50), sw(0.8), sw(2.2), DK + 2.0, DK + 2.2, cMetal);
        for (let x = -44; x <= 48; x += 6) twu(barco, sx(x), sw(1.5), DK, sx(x), sw(1.5), DK + 2.0, 0.08, 4, cMetal, null);
        for (const s of [0.8, 2.2]) twu(barco, sx(-45), sw(s), DK + 3.0, sx(50), sw(s), DK + 3.0, 0.04, 4, cMetal, null);
        for (let x = -36; x <= 36; x += 12) for (const s of [-1, 1]) { const w = s * 5; caja(barco, sx(x - 1), sx(x + 1), sw(w - 0.9), sw(w + 0.9), DK, DK + 0.7, cCub.clone().multiplyScalar(0.8), cMetal); }
        for (const x of [-2.4, 0, 2.4]) {
          twu(barco, sx(x), sw(-7.5), DK + 1.1, sx(x), sw(8.2), DK + 1.1, 0.32, 10, cTubo2, cTubo2);
          tubo(barco, E(sx(x), sw(8.2), DK + 1.1), E(sx(x), sw(8.6), DK + 1.1), 0.55 * M, 14, cMetalO, cMetal);
          for (const w of [-4, 4]) { cil(barco, sx(x), sw(w), DK + 1.3, DK + 2.2, 0.12, 6, cMetal, null); cil(barco, sx(x), sw(w), DK + 2.2, DK + 2.28, 0.45, 12, cBombaO, cBomba); }
        }
        caja(barco, sx(-4), sx(4), sw(-8), sw(8.4), DK, DK + 0.3, cCub.clone().multiplyScalar(0.9));
        cil(barco, sx(7), sw(5), DK, DK + 7, 0.45, 10, cBrazo, cBrazo);
        twu(barco, sx(7), sw(5), DK + 6.6, sx(-1), sw(7), DK + 8.6, 0.2, 6, cBrazo, cBrazo);
        twu(barco, sx(56), sw(0), hCub(56), sx(56), sw(0), hCub(56) + 9, 0.22, 8, cSuper, null);
        twu(barco, sx(56), sw(-1.6), hCub(56) + 7, sx(56), sw(1.6), hCub(56) + 7, 0.08, 4, cSuper, null);
        caja(barco, sx(52), sx(55), sw(-2.5), sw(2.5), hCub(52), hCub(52) + 1.2, cMetalO, cMetal);
        // el castillo de popa: tres pisos y el puente con sus alas, ventanas, chimenea, mástil con radar, botes
        const pisos = [[DK, DK + 3, 8], [DK + 3, DK + 6, 7.6], [DK + 6, DK + 9, 7.2], [DK + 9, DK + 11.6, 7.0]];
        pisos.forEach(([z0, z1, w], k) => {
          caja(barco, sx(-63), sx(-47), sw(-w), sw(w), z0, z1, cSuper, cSuper.clone().multiplyScalar(0.92));
          const zv = z0 + (k === 3 ? 1.0 : 1.2), hv = k === 3 ? 1.2 : 0.9;
          for (let w2 = -w + 0.8; w2 < w - 1.2; w2 += 1.8) quad(bvid, [[sx(-46.97), sw(w2), zv], [sx(-46.97), sw(w2 + 1.1), zv], [sx(-46.97), sw(w2 + 1.1), zv + hv], [sx(-46.97), sw(w2), zv + hv]], cVidrio, haciaU(1));
          for (const s of [-1, 1]) for (let x = -61.5; x < -48.5; x += 2.4) quad(bvid, [[sx(x), sw(s * (w + 0.03)), zv], [sx(x + 1.3), sw(s * (w + 0.03)), zv], [sx(x + 1.3), sw(s * (w + 0.03)), zv + hv], [sx(x), sw(s * (w + 0.03)), zv + hv]], cVidrio, haciaV(s));
        });
        caja(barco, sx(-50), sx(-47.5), sw(-9.6), sw(9.6), DK + 9.4, DK + 9.7, cSuper.clone().multiplyScalar(0.9));
        caja(barco, sx(-64), sx(-46.5), sw(-9.6), sw(9.6), DK + 11.6, DK + 11.9, cSuper.clone().multiplyScalar(0.85));
        caja(barco, sx(-62), sx(-57), sw(-2.4), sw(2.4), DK + 11.9, DK + 16.5, cSuper.clone().multiplyScalar(0.95));
        caja(barco, sx(-62.1), sx(-56.9), sw(-2.5), sw(2.5), DK + 16.5, DK + 17.6, cOsc);
        twu(barco, sx(-52), sw(0), DK + 11.9, sx(-52), sw(0), DK + 17.5, 0.12, 6, cMetal, null);
        caja(barco, sx(-52.8), sx(-51.2), sw(-1.6), sw(1.6), DK + 15.6, DK + 15.9, cMetal);
        for (const s of [-1, 1]) caja(barco, sx(-60), sx(-53), sw(s * 8.3), sw(s * 9.5), DK + 4.0, DK + 5.4, tonos.mal.clone().lerp(tonos.muro, 0.25), tonos.mal.clone().lerp(tonos.muro, 0.4));
        // bitas del barco (para los cabos)
        const BB = [[52, 6.4], [-58, 7.6], [-38, 8.2], [30, 8.2]];
        for (const [x, w] of BB) { cil(barco, sx(x), sw(w), hCub(x), hCub(x) + 0.6, 0.25, 8, cOsc, cOsc); }
        // al revés el barco gira 180° (la proa a tierra): las bitas del otro costado quedan donde van los cabos
        if (DESC) for (const [x, w] of BB) { cil(barco, sx(-x), sw(-w), hCub(-x), hCub(-x) + 0.6, 0.25, 8, cOsc, cOsc); }
        const shipM = aparte(barco, UB, VS, WL, 5), shipV = aparte(bvid, UB, VS, WL, 5);
        if (shipV) { mats.splice(mats.indexOf(shipV.m.material), 1); }
        // los cabos (catenaria corta) del barco a duques y bitas
        const cabos = nueva();
        const cabo = (a, b) => { const n = 5; let A = a;
          for (let i = 1; i <= n; i++) { const f = i / n, B = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f - 0.9 * 4 * f * (1 - f)]; twu(cabos, A[0], A[1], A[2], B[0], B[1], B[2], 0.07, 4, cOsc, null); A = B; } };
        cabo([sx(52), sw(6.4), hCub(52) + 0.6], [197, -5.6, PD + 0.6]);
        cabo([sx(30), sw(8.2), hCub(30) + 0.6], [164, -5.1, PD + 0.6]);
        cabo([sx(-38), sw(8.2), DK + 0.6], [130.5, -5.1, PD + 0.6]);
        cabo([sx(-58), sw(7.6), DK + 0.6], [95, -5.6, PD + 0.6]);
        const cabosM = poner(cabos, {}, 4);
        // la estela (tras la popa) y los bigotes de proa: franjas de espuma; escalan con la velocidad
        const estela = nueva(), proa = nueva();
        const rombo = (acc, cu, cv, du, dv, l, w, col) => {
          const n = Math.hypot(du, dv) || 1, au = du / n * l / 2, av = dv / n * l / 2, pu = -dv / n * w / 2, pv = du / n * w / 2;
          quad(acc, [[cu - au, cv - av, WL + 0.08], [cu + pu, cv + pv, WL + 0.08], [cu + au, cv + av, WL + 0.08], [cu - pu, cv - pv, WL + 0.08]], col, [0, 1, 0]);
        };
        const xs = UB - 64;
        for (let j = 0; j < 9; j++) {
          const d = 4 + 10 * j, col = cAgua.clone().lerp(cEspuma, 0.9 - 0.08 * j);
          for (const s of [-1, 1]) rombo(estela, xs - d, VS + s * (5 + 0.36 * d), -1, s * 0.36, 8 - 0.4 * j, 1.3 - 0.09 * j, col);
          rombo(estela, xs - d - 2, VS + 2.2 * Math.sin(j * 1.7), -1, 0, 9 - 0.5 * j, 4.5 - 0.3 * j, cAgua.clone().lerp(cEspuma, 0.75 - 0.07 * j));
        }
        for (const s of [-1, 1]) for (let j = 0; j < 4; j++) rombo(proa, UB + 62 - 5 * j, VS + s * (2.5 + 2.2 * j), -1, s * 0.5, 5 - 0.6 * j, 0.8 - 0.12 * j, cAgua.clone().lerp(cEspuma, 0.85 - 0.15 * j));
        const estelaM = aparte(estela, xs, VS, WL, 5), proaM = aparte(proa, UB + 64, VS, WL, 5);

        // ================= los brazos de carga: brazo y antebrazo (tubos unitarios) y el acople
        const unidad = nueva(); tubo(unidad, [0, 0, 0], [1, 0, 0], 1, 12, cBrazo, cBrazo.clone().multiplyScalar(0.8));
        const gUnit = malla.geometria(unidad), matB = malla.material({}); mats.push(matB);
        const acople = nueva(); tubo(acople, [0, 0, 0], [0, -1.3, 0], 0.45, 12, cMetalO, cMetal); tubo(acople, [-0.6, 0, 0], [0.6, 0, 0], 0.35, 10, cBrazo, cBrazo);
        const gAc = malla.geometria(acople);
        const BRAZOS = ARMS.map((ua) => {
          const a = new THREE.Mesh(gUnit, matB), b = new THREE.Mesh(gUnit, matB), c = new THREE.Mesh(gAc, matB);
          for (const m of [a, b, c]) { m.frustumCulled = false; m.renderOrder = 4; scene.add(m); }
          return { ua, a, b, c };
        });

        // ================= las mallas fijas
        poner(suelo, { desfase: 2 }, 2);
        poner(agua, { desfase: 3 }, 2);
        poner(solido, { desfase: 1 }, 3);
        poner(equipo, {}, 4);
        poner(tubos, {}, 4);
        const mVid = poner(vid, { desfase: 3 }, 4);
        if (mVid) mats.splice(mats.indexOf(mVid.material), 1);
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

        // ================= las luces (puntos): las fijas y las del barco (se mueven con él)
        const LB = [[56, 0, 9.6, 0.9, 2], [-52, 0, 18.0, 0.9, 1], [-64.3, 0, DK + 2.0, 0.8, 1], [-47, 0, DK + 10.0, 0.7, 1]];
        const NL = luces.length, NLT = NL + LB.length, gP = new THREE.BufferGeometry(), posP = new Float32Array(NLT * 3), aP = new Float32Array(NLT * 2);
        luces.forEach(([u, v, h, a, k], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? a : 0; aP[j * 2 + 1] = k; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz }, cB: { value: tonos.mal.clone() } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 2.6 : (aK.y < 1.5 ? 1.3 : 0.9); gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 2.0, 64.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA, cB; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = vK.y < 1.5 ? cA : cB; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        // ================= la gente: operarios en la plataforma y en las bombas; alguien camina por el camino
        const NPER = clamp(p.personas | 0, 0, 4);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), C("costa").multiplyScalar(0.85), tonos.bien.clone()];
        const GENTE = [[ARMS[0] + 2.5, -1.6, PD, "atender", ARMS[0], -4.5], [ARMS[1] + 5.5, 1.5, PD, "de_pie", ARMS[1], -5], [null, null, LT, "caminar"], [-39, -3.2, LT, "atender", -39, -6]].slice(0, NPER);
        const flP = NPER ? ctx.flota("persona", NPER, { tamano: K * 1.35, lev: 0, orden: 6, semilla: p.semilla % 991, color: (i) => camisas[(i + p.semilla) % camisas.length],
          pose: (i) => GENTE[i][3] }) : null;

        const NPI = DESC ? clamp(p.pipas | 0, 0, 3) : 0;
        const flPipa = NPI ? ctx.flota("pipa", NPI, { tamano: K * 1.15, orden: 5, pieza: p.id, semilla: p.semilla % 89, luces: noche }) : null;

        const pub = MAQ.TERMINALPETROLERA.piezas[p.id] = { W, E, tanques: TQ, estado: { zarpar: 0, desplazado: 0, carga: 0, vacio: 0 } };
        return { id: p.id, K, M, ux, uy, W, E, base0, mats, vidrios: [mVid, shipV && shipV.m].filter(Boolean).map((m) => m.material), BV: noche ? 1.7 : 1.0,
          DASH, colDash, gDash, cFCrudo, cEspuma, PALMAS, shipM, shipV, cabosM, estelaM, proaM, BRAZOS, HP, flP, GENTE, matP, gP, posP, aP, NL, LB, noche,
          barco: p.barco !== false, cargando: p.cargando !== false, pub,
          desc: DESC, TQ, NT, flPipa, NPI, llegar: p.llegar === undefined ? 1 : +p.llegar, descargar: +(p.descargar || 0),
          nivel0: p.nivel === undefined || p.nivel === null ? (DESC ? 0.15 : 0) : +p.nivel };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        for (const m of s.vidrios) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        // las fases («la fase manda»)
        const zw = ctx.faseEscrita(s.id, "zarpar") ? clamp(ctx.fase(s.id, "zarpar"), 0, 1) : 0;
        const vac = clamp(ctx.fase(s.id, "vacio"), 0, 1);
        const cW = ctx.faseEscrita(s.id, "cargar"), dW = s.desc && ctx.faseEscrita(s.id, "descargar"), fd = dW ? clamp(ctx.fase(s.id, "descargar"), 0, 1) : 0;
        const kc = cW ? clamp(ctx.fase(s.id, "cargar"), 0, 1) : dW ? ctx.suave(0, 0.04, fd) * (1 - ctx.suave(0.96, 1, fd)) : (s.cargando ? 1 : 0);
        const ll = ctx.faseEscrita(s.id, "llegar") ? clamp(ctx.fase(s.id, "llegar"), 0, 1) : clamp(s.llegar, 0, 1);
        const hay = s.barco && vac <= 0;
        const ret = !hay ? 1 : Math.max(ctx.suave(0, 0.12, zw), 1 - ctx.suave(0.86, 0.98, ll));
        const fz = clamp((zw - 0.12) / 0.88, 0, 1), xl = clamp(ll / 0.85, 0, 1);
        const desp = DESP * Math.pow(fz, 1.7) + DESPL * (1 - xl) * (1 - xl);
        const kIn = kc * (vac > 0 ? 0 : 1 - ret * (s.barco ? 1 : 0)), kOut = hay ? kc * (1 - ret) : 0;
        // al revés: el avance del llenado y lo que sale por tierra (desde que el primer tanque tiene producto)
        const pd = s.desc ? (dW ? fd : clamp(s.descargar, 0, 1)) : 0;
        const kLand = !s.desc || vac > 0 ? 0 : cW ? kc : dW ? ctx.suave(0.12, 0.3, fd) : (s.cargando ? 1 : 0);
        const niveles = s.TQ.map((T) => s.desc ? s.nivel0 + (1 - s.nivel0) * ctx.suave(0, 1, pd * s.NT - T.rank) : s.nivel0);
        s.pub.estado = { zarpar: zw, desplazado: desp, carga: kOut, vacio: vac, llegar: ll, descargar: pd, niveles };
        s.TQ.forEach((T, i) => { if (T.banda) { const n = clamp(niveles[i], 0, 1); T.banda.m.visible = n > 0.01; T.banda.m.scale.set(1, Math.max(1e-3, n), 1); } });
        // el barco: se mece amarrado; al zarpar se va mar adentro (+u) con su estela; al revés llega de proa (girado 180°)
        const bob = 0.12 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.9 + 1);
        const D = [s.ux * desp * s.M, bob * s.M, -s.uy * desp * s.M];
        const giro = s.desc ? Math.PI : 0, C0 = s.shipM ? s.shipM.P0 : null;
        for (const o of [s.shipM, s.shipV]) if (o) { o.m.visible = hay; o.m.rotation.set(0, giro, 0); o.m.position.set(o.P0[0] + D[0], o.P0[1] + D[1], o.P0[2] + D[2]); }
        if (s.cabosM) s.cabosM.visible = hay && zw < 0.04 && ll >= 0.9;
        const kw = !hay ? 0 : s.desc ? ctx.suave(0, 0.08, ll) * (1 - ctx.suave(0.55, 0.85, ll)) : ctx.suave(0.12, 0.3, zw) * (1 - 0.7 * ctx.suave(0.9, 1, zw));
        for (const o of [s.estelaM, s.proaM]) if (o) {
          const kk = o === s.proaM ? kw * (1 - 0.5 * (s.desc ? ctx.suave(0.5, 0.85, ll) : ctx.suave(0.9, 1, zw))) : kw;
          const P = s.desc && C0 ? [2 * C0[0] - o.P0[0], o.P0[1], 2 * C0[2] - o.P0[2]] : o.P0;
          o.m.visible = kk > 0.01; o.m.rotation.set(0, giro, 0); o.m.position.set(P[0] + D[0], P[1], P[2] + D[2]); o.m.scale.set(Math.max(1e-4, kk), 1, Math.max(1e-4, kk));
        }
        // los brazos de carga: del múltiple del barco a recogidos (columna arriba, antebrazo colgando)
        const V3 = (u, v, h) => new ctx.THREE.Vector3(...s.E(u, v, h));
        const X1 = new ctx.THREE.Vector3(1, 0, 0);
        for (const A of s.BRAZOS) {
          const P = [A.ua, -3.5, s.HP], T1 = [A.ua, VS + (s.desc ? 7.8 : 8.6), DK + 1.1 + bob], T0 = [A.ua, -5.0, s.HP - 1.2];
          const T = [0, 1, 2].map((j) => T1[j] + (T0[j] - T1[j]) * ret);
          const d = [T[0] - P[0], T[1] - P[1], T[2] - P[2]], L = Math.hypot(...d) || 1, dir = d.map((x) => x / L), l1 = 8.6;
          const hgt = Math.sqrt(Math.max(0, l1 * l1 - (Math.min(L, 2 * l1 - 0.01) / 2) ** 2));
          let n = [0 - dir[2] * dir[0], 0 - dir[2] * dir[1], 1 - dir[2] * dir[2]]; const nl = Math.hypot(...n);
          n = nl > 1e-4 ? n.map((x) => x / nl) : [0, -1, 0];
          const Q = [0, 1, 2].map((j) => P[j] + d[j] / 2 + n[j] * hgt);
          const pP = V3(...P), pQ = V3(...Q), pT = V3(...T);
          const seg = (m, a, b2) => { const v = b2.clone().sub(a), l = v.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(X1, v.normalize()); m.scale.set(l, 0.34 * s.M, 0.34 * s.M); };
          seg(A.a, pP, pQ); seg(A.b, pQ, pT);
          A.c.position.copy(pT); A.c.rotation.set(0, Math.atan2(s.uy, s.ux), 0); A.c.scale.setScalar(s.M);
        }
        // las palmeras se mecen
        for (const P of s.PALMAS) { P.m.rotation.set(0.035 * Math.sin(t * P.w + P.ph), 0, 0.045 * Math.sin(t * P.w * 0.8 + P.ph * 1.3)); }
        // los pulsos, los destellos y la espuma
        for (const Dd of s.DASH) {
          let a, c1;
          if (Dd.tipo === "brillo") { a = 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * Dd.w + Dd.ph), 8); c1 = s.cEspuma; }
          else if (Dd.tipo === "espuma") { a = (Dd.k ? 0.15 : 0.35) + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.9 - Dd.s / 9 + Dd.k * 1.6), 3); c1 = s.cEspuma; }
          else { const rev = s.desc && Dd.tipo !== "tierra", kk = Dd.tipo === "tierra" ? kLand : !s.desc ? (Dd.tipo === "entra" ? kIn : kOut) : (Dd.tipo === "entra" ? kLand : kOut);
            const f = (((rev ? Dd.s / 9 + t * Dd.vel / 9 : Dd.s / 9 - t * Dd.vel / 9) % 1) + 1) % 1;
            a = kk * (0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * f), 3)); c1 = s.cFCrudo; }
          const c0 = Dd.c0, rr = c0.r + (c1.r - c0.r) * a, gg = c0.g + (c1.g - c0.g) * a, bb = c0.b + (c1.b - c0.b) * a;
          for (let j = 0; j < 4; j++) { const o = (Dd.i0 + j) * 3; s.colDash[o] = rr; s.colDash[o + 1] = gg; s.colDash[o + 2] = bb; }
        }
        s.gDash.attributes.color.needsUpdate = true;
        // las luces del barco
        const sg = s.desc ? -1 : 1;
        s.LB.forEach(([x, w, h, a, k], j) => { const P = s.E(UB + sg * x + desp, VS + sg * w, h + bob); const jj = s.NL + j; s.posP.set(P, jj * 3); s.aP[jj * 2] = s.noche && hay ? a : 0; s.aP[jj * 2 + 1] = k; });
        s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // las pipas esperan en la salida de tierra (quietas, la trompa hacia el camino)
        if (s.flPipa) {
          for (let i = 0; i < s.NPI; i++) { const [x, y] = s.W(SLOTS[i], VPIPA); s.flPipa.poner(i, x, y, s.uy, -s.ux, 1, 0, 0, { z: s.base0 + (LT + 0.12) * s.M }); }
          s.flPipa.listo();
        }
        // la gente
        if (s.flP) {
          s.GENTE.forEach((g, i) => {
            const z = s.base0 + g[2] * s.M;
            if (g[3] === "caminar") {
              const u0 = -205, u1 = -60, L = u1 - u0, per = 2 * L / 1.1, q = (((t / per + 0.2) % 1) + 1) % 1, ida = q < 0.5;
              const u = ida ? u0 + L * q * 2 : u1 - L * (q - 0.5) * 2, [x, y] = s.W(u, -54.2);
              s.flP.poner(i, x, y, ida ? s.ux : -s.ux, ida ? s.uy : -s.uy, 1, 0, 1.1, { z });
            } else {
              const [x, y] = s.W(g[0], g[1]), [tx, ty] = s.W(g[4], g[5]), dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy) || 1;
              s.flP.poner(i, x, y, dx / l, dy / l, 1, 0, 0, { z });
            }
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
