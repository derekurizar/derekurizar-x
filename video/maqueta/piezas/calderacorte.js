// Pieza «calderacorte» (ficha: calderacorte.json; reglas: scripts/maqueta_tipos/calderacorte.py): un BLOQUE-DIAGRAMA
// genérico de una caldera con su lago, cortado de frente por el centro (esquema, no a escala). Centrado en `lugar` y
// orientado por `rumbo` (u: del sur, donde van los conos, al norte, por donde entran los ríos; v: hacia el fondo del
// bloque; la CARA del corte es v = 0 y pasa por el centro de la olla). METROS × `tamano`; z = altura sobre el nivel de hoy
// del lago (× exageracion_vertical / 2); el bloque baja hasta ZB y se apoya en el suelo del mundo.
// - HOY: agua honda dentro de una olla de paredes empinadas con el fondo plano; tres conos en el borde sur; dos cauces que
//   bajan por el norte con su delta; orilla con casas genéricas, muelles chicos, tul y lanchas; bosque afuera.
// - EN EL CORTE: el agua, debajo el relleno, la línea del piso viejo y la roca (afuera: suelo, depósitos y roca).
// - FASES (las mueve el evento `fase`; «la fase manda»): abrir (la mitad del frente se retira y deja ver el corte; solo si
//   hay un `fase` «abrir» de la pieza), epoca (atrás en el tiempo: el lago se vacía, los conos bajan y sube un solo cono
//   grande), erupcion (columna de ceniza CLARA de bolas low poly que crece del cráter y arriba se abre en paraguas; fracturas
//   en anillo y flujos), caldera (la columna se corta, el paraguas se abre y se deshace a los lados; el cono se hunde y
//   queda la olla vacía y gris), llenar (los ríos corren y el agua sube con el relleno), volcanes (crecen los conos del sur),
//   piso (se enciende la línea del piso viejo), salidas (0–0.4: el borde se resalta cerrado; 0.4–1: gotas que bajan a la
//   roca y vapor que sube), olas (el agua se pica: crestas claras en la cara del corte y espuma en parches sobre el lago;
//   las lanchas cabecean). Sin lava, sin humo en los conos del sur, sin fallas, sin flecha al mar.
// - PARA LEER DE LEJOS (2–4 km de cámara): `lanchas_escala` agranda las lanchas y su estela, `estela: "larga"` les pone una
//   estela en V larga y clara, `orilla_escala` agranda y llena los pueblos (casas con tejado), los muelles y el tul. Con
//   sus defectos, la pieza de siempre. Publica también orilla-norte/sur/este/oeste a la altura del agua (calderacorte.py).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma cuenta vive en calderacorte.py.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const L = 1150, WV = 1250, RU = 780, RV = 720, RHO0 = 0.42, PW = 1.6;     // el bloque y la olla (metros de maqueta)
  const RIM = 300, ZFL = -340, HC = 950, RHOC = 1.45;                           // borde, fondo de hoy y el cono viejo (m reales)
  const CONOS = [[146, 1.0, 430, 360], [124, 1.03, 390, 330], [103, 1.06, 340, 300]];   // [ángulo, rho, alto, radio]
  const RIOS = [[34, 380], [62, 780], [84, 1120]];                             // [ángulo de la boca, v donde entra al bloque]
  const PUEBLOS = [14, 48, 96];
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const zOld = (rel) => ZFL - 600 * rel;
  const zB = (rel) => zOld(rel) - 220;
  const rimN = (th, ph) => RIM * (1 + 0.07 * Math.sin(3 * th + ph) + 0.04 * Math.sin(7 * th + 2 * ph));
  const polar = (u, v) => [Math.hypot(u / RU, v / RV), Math.atan2(v / RV, u / RU)];
  // el terreno en metros reales (sin exagerar): la olla y, afuera, lomas que bajan del borde
  const terrR = (u, v, ph, rel) => {
    const [r, th] = polar(u, v), zo = zOld(rel), rm = rimN(th, ph);
    if (r <= RHO0) return zo;
    if (r <= 1) return zo + (rm - zo) * Math.pow((r - RHO0) / (1 - RHO0), PW);
    const f = liso(1, 1.25, r);
    return rm * (0.5 + 0.5 * Math.exp(-(r - 1) * 2.6)) + f * (28 * Math.sin(u / 170 + ph) * Math.sin(v / 210 + 2 * ph) + 14 * Math.sin(u / 63 - ph) * Math.sin(v / 71));
  };
  // hasta qué rho llega una superficie plana a la altura z (real) en el ángulo th
  const rhoEn = (zr, th, ph, rel) => {
    const zo = zOld(rel); if (zr <= zo) return RHO0;
    return RHO0 + (1 - RHO0) * Math.pow(Math.min(1, (zr - zo) / (rimN(th, ph) - zo)), 1 / PW);
  };
  const conoViejoR = (u, v, ph, rel) => {
    const [r, th] = polar(u, v), base = r < 1 ? RIM + (rimN(th, ph) - RIM) * r : terrR(u, v, ph, rel);
    return base + HC * Math.pow(Math.max(0, 1 - r / RHOC), 1.3);
  };
  // Lo que la pieza PUBLICA (m472): sus constantes y funciones y, por id, su estado (MAQ.CALDERACORTE.piezas[id]).
  MAQ.CALDERACORTE = { L, WV, RU, RV, RHO0, RIM, ZFL, HC, RHOC, CONOS, RIOS, terrR, rhoEn, zOld, zB, conoViejoR, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.calderacorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      MAQ.CALDERACORTE.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo). `contraste` (0–1, solo en el estilo plano, donde las caras son del color del
      // fondo): separa las tres materias del corte con tokens del estilo: el AGUA del token de agua (mar_hondo) llevado a un
      // azul claro (honda al centro, clara en la orilla), el RELLENO de ceniza crema (caliente con un poco de tierra) en
      // estratos finos, la ROCA de paredes, bloque y conos en un tono medio (línea con tierra, oscurecida) y el piso viejo
      // como una línea oscura y neta. Con 0, o en otro estilo, los de siempre.
      const tonosDe = (ctRaw) => {
        let cVerde = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.0 : 0.82);
        let cPasto = tonos.campo.clone().lerp(tonos.campo2, 0.5);
        let cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.7);
        let cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
        let cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.82), cRoca2 = cRoca.clone().lerp(C("tierra_media"), 0.35).multiplyScalar(0.86);
        let cRocaMoj = cRoca.clone().lerp(tonos.agua, 0.35).multiplyScalar(0.8);
        let cSuelo = C("tierra_media").lerp(tonos.asfalto, 0.4).multiplyScalar(0.75);
        let cDepo = C("tierra_alta").lerp(tonos.arena, 0.5).lerp(tonos.muro, 0.2), cDepo2 = cDepo.clone().lerp(cRoca, 0.3).multiplyScalar(0.92);
        let cRelleno = C("tierra_media").lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.05 : 0.9), cRelleno2 = cRelleno.clone().lerp(cRoca, 0.25).multiplyScalar(0.9);
        let cAguaH = lin(COL.mar_hondo || COL.mar).lerp(tonos.agua, 0.25).multiplyScalar(oscuro ? 1.2 : 0.85);
        let cAgua = tonos.agua.clone().lerp(C("costa"), 0.12);
        let cAguaS = tonos.agua.clone().lerp(C("costa"), 0.4).multiplyScalar(oscuro ? 1.4 : 1.1);
        let cCeniza = tonos.muro.clone().lerp(tonos.asfalto, 0.35).lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 0.5 : 1);
        let cCenizaO = cCeniza.clone().multiplyScalar(0.72);
        // la columna clara (blanco hueso): la arena y el muro del estilo llevados a una luminancia alta, con su matiz
        let aLum = (c0, Y) => { let y0 = 0.2126 * c0.r + 0.7152 * c0.g + 0.0722 * c0.b || 1e-3, c = c0.clone().lerp(c0.clone().setScalar(y0), 0.72);
          let y = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b || 1e-3, k = Y / y, m = Math.max(c.r, c.g, c.b) * k;
          return c.multiplyScalar(m > 0.98 ? k * 0.98 / m : k); };   // casi sin matiz (blanco hueso) y a la luminancia Y
        let cNubeClara = aLum(tonos.arena.clone().lerp(tonos.muro, 0.15), noche ? 0.42 : 0.95);
        let cNubeOscura = aLum(cCeniza.clone(), noche ? 0.05 : 0.09);
        let cVolc = C("tierra_media").lerp(tonos.asfalto, 0.45).lerp(tonos.muro, 0.15).multiplyScalar(0.85);
        let cVolcCima = cRoca.clone().lerp(tonos.pavimento, 0.25);
        let cArena = tonos.arena.clone().lerp(C("tierra_alta"), 0.2);
        let cTul = tonos.verde.clone().lerp(C("costa"), 0.15).multiplyScalar(oscuro ? 1.3 : 0.9);
        let cMuro = tonos.muro.clone(), cTecho = tonos.techo.clone(), cMadera = C("tierra_alta").lerp(tonos.asfalto, 0.4).multiplyScalar(0.75);
        let cLancha = tonos.muro.clone().lerp(C("costa"), 0.3), cLanchaT = tonos.secundario.clone().lerp(tonos.muro, 0.4);
        let cLuz = C("luces", "acento"), cVapor = tonos.muro.clone().lerp(C("costa"), 0.4).multiplyScalar(oscuro ? 1.3 : 1.15);
        const ct = ES.modo === 4 ? clamp(ctRaw, 0, 1) : 0;
        if (ct > 0) {
          const mx = (a, b) => a.clone().lerp(b, ct);
          const Ln = C("linea"), Co = C("costa"), Ti = C("tierra", "tierra_alta"), Ca = C("caliente", "costa"), Ag = tonos.agua.clone();
          const roca = Ln.clone().lerp(Ti, 0.35).multiplyScalar(0.34), rell = Ca.clone().lerp(Ti, 0.3);
          const aH = Ag.clone().multiplyScalar(9), aM = Ag.clone().multiplyScalar(18).lerp(Co, 0.05), aS = Ag.clone().multiplyScalar(30).lerp(Co, 0.15);
          cAguaH = mx(cAguaH, aH); cAgua = mx(cAgua, aM); cAguaS = mx(cAguaS, aS);
          cRelleno = mx(cRelleno, rell); cRelleno2 = mx(cRelleno2, rell.clone().lerp(Ti, 0.22).multiplyScalar(0.84));
          cRoca = mx(cRoca, roca); cRoca2 = mx(cRoca2, roca.clone().lerp(Ti, 0.2).multiplyScalar(0.86));
          cRocaMoj = mx(cRocaMoj, roca.clone().lerp(aM, 0.3).multiplyScalar(0.85));
          cSuelo = mx(cSuelo, roca.clone().lerp(Ti, 0.25).multiplyScalar(0.7));
          cDepo = mx(cDepo, roca.clone().lerp(rell, 0.3)); cDepo2 = mx(cDepo2, roca.clone().lerp(rell, 0.12).multiplyScalar(0.92));
          cVolc = mx(cVolc, roca.clone().lerp(Ti, 0.12).multiplyScalar(1.05)); cVolcCima = mx(cVolcCima, roca.clone().lerp(Ln, 0.22));
          cVerde = mx(cVerde, roca.clone().multiplyScalar(0.8)); cPasto = mx(cPasto, roca.clone().lerp(Ti, 0.15).multiplyScalar(0.72));
          cCopa = mx(cCopa, roca.clone().lerp(Co, 0.3).multiplyScalar(0.95)); cTronco = mx(cTronco, roca.clone().multiplyScalar(0.6));
          cArena = mx(cArena, rell.clone().lerp(roca, 0.35)); cTul = mx(cTul, Co.clone().lerp(roca, 0.5).multiplyScalar(0.9));
          cMuro = mx(cMuro, Ln.clone().multiplyScalar(0.62)); cTecho = mx(cTecho, Ti.clone().lerp(Ca, 0.25).multiplyScalar(0.75));
          cMadera = mx(cMadera, Ti.clone().multiplyScalar(0.55)); cLancha = mx(cLancha, Ln.clone().multiplyScalar(0.8));
        }
        return { ct, cVerde, cPasto, cCopa, cTronco, cRoca, cRoca2, cRocaMoj, cSuelo, cDepo, cDepo2, cRelleno, cRelleno2, cAguaH, cAgua, cAguaS, cCeniza, cCenizaO, cNubeClara, cNubeOscura, cVolc, cVolcCima, cArena, cTul, cMuro, cTecho, cMadera, cLancha, cLanchaT, cLuz, cVapor };
      };
      return piezas.map((p, np) => {
        const { ct: CT, cVerde, cPasto, cCopa, cTronco, cRoca, cRoca2, cRocaMoj, cSuelo, cDepo, cDepo2, cRelleno, cRelleno2, cAguaH, cAgua, cAguaS, cCeniza, cCenizaO, cNubeClara, cNubeOscura, cVolc, cVolcCima, cArena, cTul, cMuro, cTecho, cMadera, cLancha, cLanchaT, cLuz, cVapor } = tonosDe(p.contraste === undefined ? 1 : p.contraste);
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), rel = clamp(p.relleno, 0, 1), ex = clamp(p.exageracion_vertical, 1, 4) * 0.5;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y), ZBd = zB(rel) * ex, ZO = zOld(rel), ZOd = ZO * ex;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (z - ZBd) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const T = (u, v) => terrR(u, v, ph, rel) * ex;                  // el terreno dibujado
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const NCONOS = clamp(p.conos_sur | 0, 0, 3), NRIOS = clamp(p.rios | 0, 0, 3), CEN = clamp(p.ceniza, 0, 1);
        // lectura de lejos (defectos = la pieza de siempre): lanchas, estela y orilla
        const LE = clamp(p.lanchas_escala || 1, 1, 4), OE = clamp(p.orilla_escala || 1, 1, 3), ESTELA = p.estela === "larga", OX = OE - 1;
        const mats = [], tintes = [];
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, tope) => {
          const P = E;
          cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, wd(0, -1, 0));
          cara(acc, [P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, wd(1, 0, 0));
        };
        const solid = (acc, arr, P, rx, ry, rz, rot, col) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([P[0] + (x * cr - z * sr) * M, P[1] + y * M, P[2] + (x * sr + z * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const poner = (acc, op, orden, tinte) => {
          if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat);
          const m = malla.poner(acc, mat, orden); if (tinte) { mat.uniforms.cTinte.value.copy(cCeniza); tintes.push([mat, tinte]); } return m;
        };
        const normalT = (u, v) => { const nx = (T(u - 6, v) - T(u + 6, v)) / 12, ny = (T(u, v - 6) - T(u, v + 6)) / 12, n = wd(nx, ny, 1), l = Math.hypot(...n); return [n[0] / l, n[1] / l, n[2] / l, Math.hypot(nx, ny)]; };

        // ================= la tapa del bloque (la mitad de atrás: v de 0 a WV) y, con «abrir», la del frente
        const tapa = (acc, va, vb) => {
          const nu = 150, nv = 80, q0 = acc.pos.length / 3;
          for (let j = 0; j <= nv; j++) { const v = va + (vb - va) * j / nv;
            for (let i = 0; i <= nu; i++) { const u = -L + 2 * L * i / nu, z = T(u, v), [n0, n1, n2, g] = normalT(u, v), l = sombra(n0, n1, n2);
              const [rr] = polar(u, v), n1r = ruido(u, v, 160, 3), n2r = ruido(u, v, 40, 4);
              const empinado = liso(0.35, 1.4, g / ex);
              let c = cVerde.clone().lerp(cPasto, 0.5 * n1r).multiplyScalar(0.9 + 0.16 * n2r).lerp(cRoca2, 0.75 * empinado);
              if (rr < 1 && z < 0) c = cRocaMoj.clone().multiplyScalar(0.9 + 0.1 * n2r);
              else if (rr < 1.02 && z < 14 * ex) c = cArena.clone().lerp(cRoca2, 0.3 * empinado);
              const P = E(u, v, z); acc.pos.push(...P); acc.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
        };
        // el color de un punto del corte: adentro de la olla, roca; afuera, suelo, depósitos y roca (en bandas)
        const colCorte = (u, v, z, tp) => {
          const d = tp - z, [rr] = polar(u, v);
          const banda = 0.9 + 0.08 * Math.sin(z / (22 * ex) + 2 * ruido(u, z, 300, 7)) + 0.05 * (ruido(u + v, z, 30, 8) - 0.5);
          if (rr < 1) return (d < 8 * ex ? cRocaMoj : cRoca.clone().lerp(cRoca2, 0.5 * ruido(u, z, 120, 10))).clone().multiplyScalar(banda * 0.82);
          if (d < 12 * ex) return cSuelo.clone().multiplyScalar(0.92 + 0.1 * ruido(u + v, z, 20, 5));
          if (d < 130 * ex) return cDepo.clone().lerp(cDepo2, 0.5 + 0.5 * Math.sin(z / (9 * ex) + ph)).multiplyScalar(banda);
          return cRoca.clone().lerp(cRoca2, 0.5 * ruido(u, z, 120, 10)).multiplyScalar(banda);
        };
        const pared = (acc, pts, nW, filas) => {
          const Cn = pts.length, q0 = acc.pos.length / 3, l = sombra(nW[0], nW[1], nW[2]);
          for (let k = 0; k < filas; k++) for (let j = 0; j < Cn; j++) {
            const [u, v] = pts[j], tp = T(u, v);
            const z = k === 0 ? tp : k === 1 ? tp - 12 * ex : (tp - 12 * ex) + (ZBd - (tp - 12 * ex)) * ((k - 1) / (filas - 2));
            const c = colCorte(u, v, k === 0 ? tp - 0.5 : z, tp); acc.pos.push(...E(u, v, z)); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let k = 0; k + 1 < filas; k++) for (let j = 0; j + 1 < Cn; j++) { const a = q0 + k * Cn + j, b = a + 1, c = a + Cn, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
        };
        const alo = (v, n) => { const a = []; for (let i = 0; i <= n; i++) a.push([-L + 2 * L * i / n, v]); return a; };
        const ancho = (u, va, vb, n) => { const a = []; for (let j = 0; j <= n; j++) a.push([u, va + (vb - va) * j / n]); return a; };
        const top = malla.nueva(), caras = malla.nueva();
        tapa(top, 0, WV);
        pared(caras, alo(0, 230), wd(0, -1, 0), 56);
        pared(caras, alo(WV, 90), wd(0, 1, 0), 24);
        pared(caras, ancho(-L, 0, WV, 60), wd(-1, 0, 0), 24);
        pared(caras, ancho(L, 0, WV, 60), wd(1, 0, 0), 24);
        const mTop = poner(top, { desfase: 0, textura: 0.25 }, 2, 0.7);
        poner(caras, { desfase: 1 }, 3);
        // la mitad del frente, solo si un `fase` «abrir» de esta pieza la retira
        const ABRIR = ((ctx.M && ctx.M.eventos) || []).some((e) => e && e.tipo === "fase" && e.pieza === p.id && e.nombre === "abrir");
        let frente = null;
        if (ABRIR) {
          const ft = malla.nueva(), fc = malla.nueva(), fa = malla.nueva();
          tapa(ft, -WV, 0);
          pared(fc, alo(-WV, 90), wd(0, -1, 0), 24); pared(fc, ancho(-L, -WV, 0, 60), wd(-1, 0, 0), 24); pared(fc, ancho(L, -WV, 0, 60), wd(1, 0, 0), 24);
          { const NT = 64, q0 = fa.pos.length / 3, Cc = E(0, 0, 0.5 * ex); fa.pos.push(...Cc); fa.col.push(cAguaH.r, cAguaH.g, cAguaH.b);
            for (let i = 0; i <= NT; i++) { const th = -Math.PI * i / NT, rw = rhoEn(0, th, ph, rel); fa.pos.push(...E(RU * rw * Math.cos(th), RV * rw * Math.sin(th), 0.5 * ex)); fa.col.push(cAgua.r, cAgua.g, cAgua.b); if (i) fa.idx.push(q0, q0 + i, q0 + i + 1); } }
          frente = [poner(ft, { desfase: 0, textura: 0.25 }, 2), poner(fc, { desfase: 1 }, 3), poner(fa, { desfase: 3 }, 4)].filter(Boolean);
        }

        // ================= el bosque de afuera (se apaga con la ceniza y bajo el cono viejo)
        const veg = malla.nueva(), RIOP = [];
        for (let k = 0; k < NRIOS; k++) {               // los cauces: del borde norte del bloque a la boca, en la orilla de hoy
          const [ang, vIn] = RIOS[k], th = ang * Math.PI / 180, rw = rhoEn(0, th, ph, rel);
          const a = [L - 4, vIn], b = [RU * 1.12 * Math.cos(th), RV * 1.12 * Math.sin(th)], c = [RU * (rw - 0.015) * Math.cos(th), RV * (rw - 0.015) * Math.sin(th)];
          const pts = [];
          for (let i = 0; i <= 40; i++) { const f = i / 40, w = 26 * Math.sin(f * Math.PI * 3 + k + ph) * Math.sin(f * Math.PI);
            const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy); pts.push([x - dy / dl * w, y + dx / dl * w]); }
          for (let i = 1; i <= 14; i++) { const f = i / 14; pts.push([b[0] + (c[0] - b[0]) * f, b[1] + (c[1] - b[1]) * f]); }
          RIOP.push({ pts, boca: c, th });
        }
        const distRio = (u, v) => { let d = 1e9; for (const R of RIOP) for (const q of R.pts) d = Math.min(d, Math.hypot(u - q[0], v - q[1])); return d; };
        const conoPos = CONOS.slice(0, NCONOS).map(([ang, rho, H, R]) => { const th = ang * Math.PI / 180; return { u: RU * rho * Math.cos(th), v: RV * rho * Math.sin(th), H, R }; });
        for (let i = 0, k = 0; i < 6000 && k < 620; i++) {
          const u = -L + 10 + (2 * L - 20) * hz(i, 20), v = 10 + (WV - 20) * hz(i, 21), [rr] = polar(u, v);
          if (rr < 1.05 || hz(i, 23) > 0.35 + 0.5 * ruido(u, v, 220, 22)) continue;
          if (distRio(u, v) < 45 || conoPos.some((q) => Math.hypot(u - q.u, v - q.v) < q.R * 1.05)) continue;
          const z = T(u, v), al = 34 + 16 * hz(i, 24), rc = 12 + 6 * hz(i, 25), B = E(u, v, z - 2);
          solid(veg, oct, [B[0], B[1] + al * 0.25 * M, B[2]], 1.8, al * 0.3, 1.8, 0, cTronco);
          solid(veg, ico, [B[0], B[1] + al * 0.62 * M, B[2]], rc, al * 0.42, rc * (0.85 + 0.3 * hz(i, 27)), TAU * hz(i, 28), cCopa.clone().multiplyScalar(0.8 + 0.35 * hz(i, 26)));
          k++;
        }
        const mVeg = poner(veg, {}, 3, 0.7);

        // ================= los cauces (lecho y agua) y sus deltas
        const lecho = malla.nueva(), aguaR = malla.nueva();
        const cinta3 = (acc, pts, ancho_, lev, col) => {
          const q0 = acc.pos.length / 3;
          pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const nx = -(b[1] - a[1]) / dl * ancho_ / 2, ny = (b[0] - a[0]) / dl * ancho_ / 2;
            for (const s of [1, -1]) { const u = q[0] + nx * s, v = Math.max(0.5, q[1] + ny * s); acc.pos.push(...E(u, v, Math.max(T(u, v), T(q[0], q[1])) + lev)); acc.col.push(col.r, col.g, col.b); }
            if (i) { const k = q0 + 2 * i; acc.idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
        };
        for (const R of RIOP) { cinta3(lecho, R.pts, 52, 1.2 * ex, cRoca2.clone().lerp(cArena, 0.4).multiplyScalar(0.85)); cinta3(aguaR, R.pts, 26, 2.4 * ex, cAguaS); }
        const mLecho = poner(lecho, { desfase: 2 }, 3, 0.6);
        const matRio = malla.material({ alfa: 0.99, desfase: 3 }); mats.push(matRio); const mRio = aguaR.idx.length ? malla.poner(aguaR, matRio, 4) : null;
        const DELTAS = RIOP.map((R) => {
          const acc = malla.nueva(), [bu, bv] = R.boca, din = Math.atan2(-bv / RV, -bu / RU), NA = 14, q0 = 0;
          acc.pos.push(0, 0, 0); acc.col.push(cArena.r, cArena.g, cArena.b);
          for (let i = 0; i <= NA; i++) { const a = din - 0.9 + 1.8 * i / NA, rr = 140 * (0.75 + 0.25 * Math.cos((i / NA - 0.5) * Math.PI)) * (0.9 + 0.2 * hz(i, 31));
            const c = cArena.clone().lerp(cTul, 0.35 + 0.3 * hz(i, 32)); acc.pos.push(rr * Math.cos(a) * M, 0, 0); acc.col.push(c.r, c.g, c.b);
            acc.pos[acc.pos.length - 3] = (rr * Math.cos(a) * ux - rr * Math.sin(a) * uy) * M; acc.pos[acc.pos.length - 1] = -(rr * Math.cos(a) * uy + rr * Math.sin(a) * ux) * M;
            if (i) acc.idx.push(q0, q0 + i, q0 + i + 1); }
          const mat = malla.material({ desfase: 5 }); mats.push(mat); const m = malla.poner(acc, mat, 5);
          const P = E(bu, bv, 0.8 * ex); m.position.set(P[0], P[1], P[2]); return m;
        });

        // ================= los conos del sur (crecen con «volcanes»): sobre el terreno, sin humo
        const CONOM = conoPos.map((q, i) => {
          const NT = 56, NR = 16, base = [], g = new THREE.BufferGeometry(), pos = new Float32Array(NT * (NR + 1) * 3), col = new Float32Array(NT * (NR + 1) * 3), idx = [];
          for (let a = 0; a < NT; a++) for (let k = 0; k <= NR; k++) {
            const th = TAU * a / NT, d = q.R * k / NR, u = q.u + d * Math.cos(th), v = Math.max(0.5, q.v + d * Math.sin(th)), prof = Math.pow(1 - k / NR, 1.25);
            const tb = T(u, v), sur = 0.06 * Math.sin(th * 9 + i) * prof;
            base.push([u, v, tb, prof * (1 + sur)]);
            const [n0, n1, n2] = [Math.cos(th) * 0.6, 0.8, Math.sin(th) * 0.6], wn = wd(n0, n2, n1), l = sombra(wn[0], wn[1], wn[2]);
            const c = cVolc.clone().lerp(cVerde, 0.55 * liso(0.2, 0.75, k / NR)).lerp(cVolcCima, liso(0.85, 0.1, k / NR) * 0.6).multiplyScalar((0.9 + 0.12 * hz(a * 31 + k, 33 + i)) * l);
            col.set([c.r, c.g, c.b], (a * (NR + 1) + k) * 3);
          }
          for (let a = 0; a < NT; a++) for (let k = 0; k < NR; k++) { const a1 = (a + 1) % NT, i0 = a * (NR + 1) + k, i1 = a1 * (NR + 1) + k; idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({ desfase: 1 }); mats.push(mat); mat.uniforms.cTinte.value.copy(cCeniza); tintes.push([mat, 0.5]);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
          return { m, g, base, H: q.H * ex, k: -1, q };
        });

        // ================= el cono viejo (época): una media montaña sobre la olla que se hunde con «caldera»
        const CV = (() => {
          const NT = 72, NR = 30, g = new THREE.BufferGeometry(), n = (NT + 1) * (NR + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
          for (let a = 0; a <= NT; a++) for (let k = 0; k <= NR; k++) {
            const th = Math.PI * a / NT, rr = RHOC * k / NR, u = RU * rr * Math.cos(th), v = Math.max(0, RV * rr * Math.sin(th)), z = conoViejoR(u, v, ph, rel) * ex;
            pos.set(E(u, v, z), (a * (NR + 1) + k) * 3);
            const surco = 0.92 + 0.08 * Math.sin(th * 46 + 3 * ruido(u, v, 200, 34));
            const c = cVolc.clone().lerp(cVolcCima, liso(0.5, 0.05, rr)).lerp(cVerde, 0.4 * liso(0.9, 1.6, rr)).multiplyScalar(surco * sombra(Math.cos(th) * 0.5, 0.85, Math.sin(th) * 0.5));
            col.set([c.r, c.g, c.b], (a * (NR + 1) + k) * 3);
          }
          for (let a = 0; a < NT; a++) for (let k = 0; k < NR; k++) { const i0 = a * (NR + 1) + k, i1 = (a + 1) * (NR + 1) + k; idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({ desfase: 0 }); mats.push(mat); mat.uniforms.cTinte.value.copy(cCeniza); tintes.push([mat, 0.8]);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
          return { m, hund: (HC + RIM - ZO + 120) * ex };
        })();

        // ================= la orilla de hoy: pueblos genéricos, muelles chicos, tul y lanchas
        const casas = malla.nueva(), focos = malla.nueva(), muelles = malla.nueva(), tul = malla.nueva(), DOCK = [];
        // un tejado a dos aguas (solo con `orilla_escala` > 1: la silueta de casa que se lee de lejos)
        const tejado = (acc, u, v, a, b, z, hr, col) => {
          const a2 = a / 2 + 1, b2 = b / 2 + 1;
          cara(acc, [E(u - a2, v - b2, z), E(u + a2, v - b2, z), E(u + a2, v, z + hr), E(u - a2, v, z + hr)], col, wd(0, -1, 1.2));
          cara(acc, [E(u + a2, v + b2, z), E(u - a2, v + b2, z), E(u - a2, v, z + hr), E(u + a2, v, z + hr)], col.clone().multiplyScalar(0.9), wd(0, 1, 1.2));
          for (const sg of [-1, 1]) cara(acc, [E(u + sg * a / 2, v - b / 2, z), E(u + sg * a / 2, v + b / 2, z), E(u + sg * a / 2, v, z + hr), E(u + sg * a / 2, v, z + hr)], cMuro.clone().multiplyScalar(0.86), wd(sg, 0, 0));
        };
        const sC = 1 + 0.35 * OX, NCAS = Math.round(18 * (1 + 0.6 * OX)), NINT = Math.round(80 * (1 + 0.6 * OX));
        (OE >= 1.5 ? PUEBLOS.concat([166]) : PUEBLOS).forEach((ang, kp) => {
          const th0 = ang * Math.PI / 180, rw = rhoEn(0, th0, ph, rel);
          for (let i = 0, n = 0; i < NINT && n < NCAS; i++) {
            const th = th0 + (hz(kp * 97 + i, 40) - 0.5) * 0.22 * (1 + 0.3 * OX), rho = rhoEn((12 + 70 * hz(kp * 97 + i, 41)), th, ph, rel), u = RU * rho * Math.cos(th), v = RV * rho * Math.sin(th);
            if (v < 30 || distRio(u, v) < 60) continue;
            if (OX > 0 && conoPos.some((q) => Math.hypot(u - q.u, v - q.v) < q.R * 0.95)) continue;
            const z = T(u, v), a = (14 + 8 * hz(i, 42)) * sC, b = (10 + 5 * hz(i, 43)) * sC, h = (7 + 3 * hz(i, 44)) * sC;
            const col = cMuro.clone().lerp(C("tierra_alta"), 0.3 * hz(i, 45)).multiplyScalar(0.9 + 0.15 * hz(i, 46)), cT = cTecho.clone().multiplyScalar(0.85 + 0.2 * hz(i, 47));
            caja(casas, u - a / 2, u + a / 2, v - b / 2, v + b / 2, z - 6 * ex, z + h, col, OX > 0 ? col : cT);
            if (OX > 0) tejado(casas, u, v, a, b, z + h, b * 0.42, cT);
            if (noche && hz(i, 48) < 0.7) { const vf = v - b / 2 - 0.4, wf = 2.5 * sC, hf = 2.5 * sC;
              cara(focos, [E(u - wf, vf, z + hf), E(u + wf, vf, z + hf), E(u + wf, vf, z + 2.2 * hf), E(u - wf, vf, z + 2.2 * hf)], cLuz, wd(0, -1, 0)); }
            n++;
          }
          // dos muelles que entran al agua (el agua más abajo que los muelles, sin muelles en seco); con `orilla_escala`, más anchos y largos
          for (let m = 0; m < 2; m++) {
            const th = th0 + (m - 0.5) * 0.06, rIn = rw - 0.075 * (1 + 0.4 * OX), uA = RU * (rw + 0.01) * Math.cos(th), vA = RV * (rw + 0.01) * Math.sin(th), uB = RU * rIn * Math.cos(th), vB = RV * rIn * Math.sin(th);
            const n = 8, w = 3.2 * (1 + 0.8 * OX), pil = 1 + 0.8 * OX;
            for (let s = 0; s < n; s++) { const f0 = s / n, f1 = (s + 1) / n, ua = uA + (uB - uA) * f0, va = vA + (vB - vA) * f0, ub = uA + (uB - uA) * f1, vb = vA + (vB - vA) * f1;
              const du = -(vB - vA), dv = uB - uA, dl = Math.hypot(du, dv) || 1;
              cara(muelles, [E(ua - du / dl * w, va - dv / dl * w, 4 * ex), E(ub - du / dl * w, vb - dv / dl * w, 4 * ex), E(ub + du / dl * w, vb + dv / dl * w, 4 * ex), E(ua + du / dl * w, va + dv / dl * w, 4 * ex)], cMadera, [0, 1, 0]);
              caja(muelles, ub - pil, ub + pil, vb - pil, vb + pil, -3 * ex, 4 * ex, cMadera.clone().multiplyScalar(0.7));
              if (OX > 0) for (const sg of [-1, 1]) { const pu = ub + sg * du / dl * w, pv = vb + sg * dv / dl * w;      // pilotes a los lados
                caja(muelles, pu - pil * 0.6, pu + pil * 0.6, pv - pil * 0.6, pv + pil * 0.6, -3 * ex, 4 * ex + 1.2 * sC, cMadera.clone().multiplyScalar(0.62)); } }
            if (OX > 0) {   // el poste con su farol en la punta (de noche, encendido)
              caja(muelles, uB - 0.7, uB + 0.7, vB - 0.7, vB + 0.7, 4 * ex, 4 * ex + 9 * sC, cMadera.clone().multiplyScalar(0.55));
              if (noche) cara(focos, [E(uB - 1.6 * sC, vB - 1, 4 * ex + 8 * sC), E(uB + 1.6 * sC, vB - 1, 4 * ex + 8 * sC), E(uB + 1.6 * sC, vB - 1, 4 * ex + 11 * sC), E(uB - 1.6 * sC, vB - 1, 4 * ex + 11 * sC)], cLuz, wd(0, -1, 0));
            }
            DOCK.push([uB, vB]);
          }
          // tul en el agua somera, a los lados del pueblo (en tramos, no en toda la orilla)
          const NTUL = Math.round(70 * (1 + 0.8 * OX)), sT = 1 + 0.6 * OX;
          for (let i = 0; i < NTUL; i++) {
            const th = th0 + (hz(kp * 131 + i, 50) - 0.5) * 0.5, rr = rhoEn(0, th, ph, rel) - 0.006 - 0.02 * (1 + 0.5 * OX) * hz(i, 51), u = RU * rr * Math.cos(th), v = RV * rr * Math.sin(th);
            if (v < 6) continue; const B = E(u, v, 0); solid(tul, oct, [B[0], B[1] + 3 * sT * M, B[2]], (5 + 4 * hz(i, 52)) * sT, 5 * sT, (5 + 4 * hz(i, 53)) * sT, TAU * hz(i, 54), cTul.clone().multiplyScalar(0.85 + 0.3 * hz(i, 55)));
          }
        });
        const mCasas = poner(casas, { desfase: 1 }, 3), mMuelles = poner(muelles, { desfase: 2 }, 5), mTul = poner(tul, { desfase: 4 }, 5);
        const matFoc = focos.idx.length ? malla.material({ desfase: 2 }) : null, mFocos = matFoc ? malla.poner(focos, matFoc, 5) : null;
        if (matFoc) { matFoc.uniforms.uBrillo.value = 1.7; mats.push(matFoc); }
        const LANCHAS = [];
        if (DOCK.length >= 2) for (let i = 0; i < 4; i++) {
          const acc = malla.nueva(), c0 = cLancha.clone().multiplyScalar(0.95 + 0.1 * hz(i, 60));
          const Lb = 34, Wb = 8, P = (x, y, z) => [x * M, z * M, -y * M];
          const quad = (a, b, c, d, col, ref) => cara(acc, [P(...a), P(...b), P(...c), P(...d)], col, ref);
          quad([-Lb / 2, -Wb / 2, 0], [Lb / 2 - 6, -Wb / 2, 0], [Lb / 2 - 6, -Wb / 2, 3], [-Lb / 2, -Wb / 2, 3], c0, [0, 0, 1]);
          quad([-Lb / 2, Wb / 2, 0], [Lb / 2 - 6, Wb / 2, 0], [Lb / 2 - 6, Wb / 2, 3], [-Lb / 2, Wb / 2, 3], c0, [0, 0, -1]);
          quad([Lb / 2 - 6, -Wb / 2, 0], [Lb / 2, 0, 0], [Lb / 2, 0, 3], [Lb / 2 - 6, -Wb / 2, 3], c0, [1, 0, 1]);
          quad([Lb / 2 - 6, Wb / 2, 0], [Lb / 2, 0, 0], [Lb / 2, 0, 3], [Lb / 2 - 6, Wb / 2, 3], c0, [1, 0, -1]);
          quad([-Lb / 2, -Wb / 2, 3], [Lb / 2 - 6, -Wb / 2, 3], [Lb / 2 - 6, Wb / 2, 3], [-Lb / 2, Wb / 2, 3], c0.clone().multiplyScalar(0.8), [0, 1, 0]);
          quad([-Lb / 2 + 4, -Wb / 2 + 0.6, 6.5], [Lb / 2 - 12, -Wb / 2 + 0.6, 6.5], [Lb / 2 - 12, Wb / 2 - 0.6, 6.5], [-Lb / 2 + 4, Wb / 2 - 0.6, 6.5], cLanchaT, [0, 1, 0]);
          for (const [x, y] of [[-Lb / 2 + 4, -Wb / 2 + 0.6], [Lb / 2 - 12, -Wb / 2 + 0.6], [-Lb / 2 + 4, Wb / 2 - 0.6], [Lb / 2 - 12, Wb / 2 - 0.6]])
            quad([x - 0.4, y, 3], [x + 0.4, y, 3], [x + 0.4, y, 6.5], [x - 0.4, y, 6.5], cLanchaT.clone().multiplyScalar(0.8), [0, 0, 1]);
          const mat = malla.material({ desfase: 3 }); mats.push(mat); const m = malla.poner(acc, mat, 6);
          m.scale.setScalar(LE); m.rotation.order = "YXZ";   // de lejos, más grande (lanchas_escala); cabecea con «olas»
          const a = Math.floor(hz(i, 61) * DOCK.length) % DOCK.length, b = (a + 1 + Math.floor(hz(i, 62) * (DOCK.length - 1))) % DOCK.length;
          LANCHAS.push({ m, A: DOCK[a], B: DOCK[b], f0: hz(i, 63), T: 26 + 12 * hz(i, 64) });
        }

        // ================= lo que cambia con las fases: el agua, el relleno y las tiras del corte (posiciones por cuadro)
        const disco = (NT, NR, colAt, orden, desfase) => {
          const n = (NT + 1) * (NR + 1), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [], l = sombra(0, 1, 0);
          for (let a = 0; a <= NT; a++) for (let k = 0; k <= NR; k++) { const c = colAt(a, k); col.set([c.r * l, c.g * l, c.b * l], (a * (NR + 1) + k) * 3); }
          for (let a = 0; a < NT; a++) for (let k = 0; k < NR; k++) { const i0 = a * (NR + 1) + k, i1 = (a + 1) * (NR + 1) + k; idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({ desfase }); mats.push(mat); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return { m, g, NT, NR, mat };
        };
        const AGUA = disco(96, 6, (a, k) => cAguaH.clone().lerp(cAgua, liso(0.3, 1, k / 6)).lerp(cAguaS, 0.35 * liso(0.8, 1, k / 6)), 4, 3);
        const FONDO = disco(96, 4, (a, k) => cRelleno.clone().multiplyScalar(0.92 + 0.08 * hz(a * 7 + k, 70)), 3, 2);
        const tira = (U, NC, R, colAt, vOff, orden, desfase) => {
          const n = NC * R, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [], nw = wd(0, -1, 0), l = sombra(nw[0], nw[1], nw[2]);
          for (let k = 0; k < R; k++) for (let j = 0; j < NC; j++) { const c = colAt(k, j); col.set([c.r * l, c.g * l, c.b * l], (k * NC + j) * 3); }
          for (let k = 0; k + 1 < R; k++) for (let j = 0; j + 1 < NC; j++) { const a = k * NC + j, b = a + 1, c = a + NC, d = c + 1; idx.push(a, c, b, b, c, d); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({ desfase }); mats.push(mat); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          const bajo = Array.from({ length: NC }, (_, j) => T(-U + 2 * U * j / (NC - 1), 0));
          return { m, g, U, NC, R, vOff, bajo, mat };
        };
        const UO = RU * 1.0;
        const TAGUA = tira(UO, 160, 5, (k) => cAguaH.clone().multiplyScalar(0.75).lerp(cAgua, liso(1, 4, k)).lerp(cAguaS, 0.25 * liso(3, 4, k)), -1.5, 4, 3);
        const TREL = tira(UO, 160, CT > 0 ? 17 : 9, (k, j) => (k % 2 ? cRelleno2 : cRelleno).clone().multiplyScalar(0.94 + 0.08 * hz(j * 13 + k, 71)), -1.2, 4, 2);
        const UC = RU * RHOC;
        const TCONO = tira(UC, 200, 10, (k, j) => cVolc.clone().lerp(cRoca2, 0.5 + 0.5 * Math.sin(k * 1.9 + ph)).multiplyScalar(0.86 + 0.1 * hz(j * 11 + k, 72)), -1.8, 4, 4);

        // ================= las líneas: el borde cerrado (salidas) y el piso viejo (piso)
        const v3 = (u, v, z) => new THREE.Vector3(...E(u, v, z));
        const cadena = (lista) => { let s = 0; return lista.map((q, i) => { if (i) s += Math.hypot(...[0, 1, 2].map((j) => E(...q)[j] - E(...lista[i - 1])[j])); return { v: v3(...q), s, salto: false }; }); };
        const bordePts = [];
        for (let a = 0; a <= 90; a++) { const th = Math.PI * a / 90; bordePts.push([RU * Math.cos(th), Math.max(0.5, RV * Math.sin(th)), rimN(th, ph) * ex + 8 * ex]); }
        for (let j = 0; j <= 120; j++) { const u = -RU + 2 * RU * j / 120; bordePts.push([u, -3, T(u, 0) + 4 * ex]); }
        bordePts.push(bordePts[0]);
        const cBorde = ctx.cinta(cadena(bordePts), COL.acento, 5, 0, 9);
        const uPiso = RU * rhoEn(ZFL, 0, ph, rel), pisoPts = [];
        for (let j = 0; j <= 80; j++) { const u = -uPiso + 2 * uPiso * j / 80; pisoPts.push([u, -3, T(u, 0) + 1.5 * ex]); }
        const cPiso = ctx.cinta(cadena(pisoPts), CT > 0 ? (COL.exterior || COL.mar_hondo || COL.linea) : COL.linea, 2.5 + 1.5 * CT, 0, 8);
        const cPisoA = ctx.cinta(cadena(pisoPts), COL.acento, 6, 0, 9);

        // ================= las partículas: ceniza, gotas y ríos, vapor, luces
        const uPx = { value: 1 };
        const mkPts = (n, aditivo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 48.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + (aditivo
              ? "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.6 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }"
              : "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.45, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        const NCOL = Math.round(700 * (0.3 + 0.7 * CEN)), NANI = Math.round(260 * (0.3 + 0.7 * CEN)), NFLU = Math.round(320 * (0.3 + 0.7 * CEN));
        const kN = noche ? 0.45 : 1;   // de noche la ceniza no brilla (el resplandor la volvía luz)
        const gCen = mkPts(NCOL + NANI, false, cCeniza.clone().multiplyScalar(kN), 9), gFlu = mkPts(NFLU, false, cCenizaO.clone().multiplyScalar(kN), 8);
        // ---- la NUBE de ceniza (erupcion): bolas low poly de la columna y del paraguas, con su luz horneada; se mueven en `en`
        const NUBE = (() => {
          const cBase = p.columna_tono === "oscuro" ? cNubeOscura : cNubeClara;
          const NCOLB = Math.round(34 + 20 * CEN), NPAR = Math.round(70 + 60 * CEN), N = NCOLB + NPAR;
          const bola = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array, NV = bola.length / 3;
          const g = new THREE.BufferGeometry(), pos = new Float32Array(N * NV * 3), col = new Float32Array(N * NV * 3);
          const c = new THREE.Color();
          for (let b = 0; b < N; b++) {
            const tono = 0.86 + 0.16 * hz(b, 140);
            for (let i = 0; i < bola.length; i += 9) {
              // la normal de la cara (la bola no gira: la luz se hornea una vez)
              const ax = bola[i], ay = bola[i + 1], az = bola[i + 2], e1 = [bola[i + 3] - ax, bola[i + 4] - ay, bola[i + 5] - az], e2 = [bola[i + 6] - ax, bola[i + 7] - ay, bola[i + 8] - az];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
              const l = Math.min(1.08, 0.68 + 0.32 * sombra(nx, Math.abs(ny), nz) + 0.1 * ny);
              c.copy(cBase).multiplyScalar(tono * l);
              for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (b * NV + i / 3 + j) * 3);
            }
          }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aC", new THREE.BufferAttribute(col, 3));
          const mat = new THREE.ShaderMaterial({ uniforms: {},
            vertexShader: "attribute vec3 aC; varying vec3 vC; void main(){ vC = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "varying vec3 vC; void main(){ gl_FragColor = vec4(srgb(vC), 1.0); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m);
          // cada bola: [su fase, su ángulo, su radio relativo, su tamaño, su altura en la banda, cuándo se deshace]
          const B = [];
          for (let b = 0; b < N; b++) B.push([hz(b, 141), TAU * hz(b, 142), Math.sqrt(hz(b, 143)), hz(b, 144), hz(b, 145), 0.1 + 0.6 * hz(b, 146)]);
          return { m, g, bola, NV, NCOLB, NPAR, N, B };
        })();
        const NGOT = 90, NRIOP = NRIOS * 40, NEST = LANCHAS.length * 8;
        const gAgua = mkPts(NGOT + NRIOP + NEST, false, cAguaS, 9);
        const NVAP = 110, gVap = mkPts(NVAP, false, cVapor, 10);
        const gLuz = noche && LANCHAS.length ? mkPts(LANCHAS.length * 2, true, cLuz, 11) : null;
        // ---- la espuma: la estela larga de las lanchas (`estela: "larga"`), las crestas en la cara del corte y los parches
        // blancos sobre el lago (fase «olas»). Sin fase ni estela larga no se ve nada nuevo.
        const cEsp = C("luz", "costa").lerp(tonos.agua, 0.12).lerp(tonos.muro, 0.15);
        // una malla de espuma: tiras planas sobre el agua con su opacidad por vértice (aA), por delante del agua (polygonOffset)
        const espuma = (nv, idx, uK, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
          g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(nv), 1)); g.setIndex(idx);
          const mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: cEsp.clone() }, uK: { value: uK } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
            vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), min(1.0, vA * uK)); }" });
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m); return { g, m };
        };
        const NSG = 18, WK = ESTELA && LANCHAS.length ? (() => {
          const nb = LANCHAS.length * 3, idx = [];
          for (let b = 0; b < nb; b++) for (let j = 0; j < NSG; j++) { const q = (b * (NSG + 1) + j) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
          return Object.assign(espuma(nb * (NSG + 1) * 2, idx, noche ? 0.5 : 0.95, 7), { nb, NSG, LEN: 160 + 70 * LE });
        })() : null;
        // los parches de espuma sobre el lago (fase «olas»): rayas cortas, planas, que nacen y se deshacen (ilustrativas)
        const NPAR = 170, PAR = (() => { const idx = []; for (let i = 0; i < NPAR; i++) { const q = i * 6; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3, q + 2, q + 4, q + 3, q + 3, q + 4, q + 5); }
          return espuma(NPAR * 6, idx, noche ? 0.45 : 0.85, 7); })();
        // las crestas en la cara del corte: una tira delante del agua del corte (v = −2.4) cuyo borde de arriba es la ola
        const OLAC = (() => {
          const uL = -RU * rhoEn(0, Math.PI, ph, rel) * 0.995, uR = RU * rhoEn(0, 0, ph, rel) * 0.995, NC = 240, R = 5;
          const g = new THREE.BufferGeometry(), idx = [];
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NC * R * 3), 3));
          g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(NC * R * 3), 3));
          for (let k = 0; k + 1 < R; k++) for (let j = 0; j + 1 < NC; j++) { const a = k * NC + j, b = a + 1, c = a + NC, d = c + 1; idx.push(a, c, b, b, c, d); }
          g.setIndex(idx);
          const mat = malla.material({ desfase: 4 }); mats.push(mat); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
          const nw = wd(0, -1, 0), l = sombra(nw[0], nw[1], nw[2]);
          // la ola del corte: tres trenes que corren a lo largo de la cara (sin rumbo), crestas agudas y valles anchos
          const OL = [0, 1, 2].map((k) => ({ kx: TAU / (60 + 55 * hz(k, 150)) * (hz(k, 151) < 0.5 ? 1 : -1), w: TAU / (1.6 + 1.3 * hz(k, 152)), f: TAU * hz(k, 153), c: 1 / (1 + 0.4 * k) }));
          const SC = OL.reduce((a, o) => a + o.c, 0);
          const onda = (u, t) => { let x = 0; for (const o of OL) x += o.c * Math.sin(o.kx * u - o.w * t + o.f); const w = Math.max(-1, Math.min(1, 1.6 * x / SC)); return w > 0 ? Math.pow(w, 0.7) : 0.55 * w; };
          return { m, g, uL, uR, NC, R, l, onda, cols: [cAguaH.clone().multiplyScalar(0.78), cAgua.clone(), cAgua.clone().lerp(cAguaS, 0.5), cAguaS.clone()] };
        })();
        const NESP = 0, gEsp = mkPts(60, false, cEsp.clone().multiplyScalar(noche ? 0.6 : 1), 10);

        const st = { id: p.id, CT, K, M, E, T, W2, wd, hz, ph, rel, ex, ZBd, ZO, mats, tintes, matFoc, uPx, mTop, mVeg, mLecho, mRio, matRio, DELTAS, CONOM, CV,
          mCasas, mMuelles, mTul, mFocos, LANCHAS, LE, WK, OLAC, gEsp, NESP, cEsp, PAR, NPAR, AGUA, FONDO, TAGUA, TREL, TCONO, cBorde, cPiso, cPisoA, gCen, gFlu, NUBE, gAgua, gVap, gLuz,
          CEN, NCOL, NANI, NFLU, NGOT, NRIOP, NEST, NVAP, RIOP, frente, ux, uy, conoPos, memo: { k: [] } };
        // el estado de las fases (lo leen sus eventos; una sola cuenta): pasado, lago, conos, cono viejo, gris
        st.estado = (t) => {
          const F = (n) => (ctx.cuadro ? ctx.fase(p.id, n) : 0);
          const fe = F("epoca"), fr = F("erupcion"), fc = F("caldera"), fl = F("llenar"), fv = F("volcanes"), fp = F("piso"), fs = F("salidas"), fa = F("abrir"), fo = F("olas");
          const P = fe > 0 ? fe : (fr > 0 || fc > 0 || fl > 0 || fv > 0) ? 1 : 0;
          const lago = clamp(1 - P + fl, 0, 1), conos = clamp(1 - P + fv, 0, 1), viejo = P * (1 - fc);
          const gris = P > 0 ? clamp(0.7 * fr + fc, 0, 1) * (1 - 0.8 * Math.max(fl, fv)) : 0;
          return { fe, fr, fc, fl, fv, fp, fs, fa, fo, P, lago, conos, viejo, gris, hoy: lago > 0.97 && conos > 0.97 && viejo < 0.01 && gris < 0.1 };
        };
        MAQ.CALDERACORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && m !== s.matFoc) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const S = s.estado(t), ex = s.ex, ZO = s.ZO;
        // ---- la ceniza tiñe; el bosque y la orilla de hoy
        for (const [mat, k] of s.tintes) mat.uniforms.uTinte.value = k * S.gris;
        if (s.mVeg) s.mVeg.visible = S.gris < 0.3 && S.viejo < 0.2;
        for (const m of [s.mCasas, s.mMuelles, s.mTul, s.mFocos]) if (m) m.visible = S.hoy;
        // ---- la mitad del frente (abrir): se va hacia el frente y abajo
        if (s.frente) { const k = liso(0, 1, S.fa), d = k * 1.6 * WV * s.M, dw = s.wd(0, -1, 0);
          for (const m of s.frente) { m.visible = k < 0.999; m.position.set(dw[0] * d, -k * 0.35 * WV * s.M, dw[2] * d); } }
        // ---- el agua y el relleno
        const zW = ZO + (0 - ZO) * S.lago, zF = ZO + (ZFL - ZO) * Math.pow(S.lago, 1.5);
        s.AGUA.m.visible = zW > zF + 2; if (s.AGUA.m.visible) ponerDisco(s, s.AGUA, zW, 0.3 * ex);
        s.FONDO.m.visible = zF > ZO + 2; if (s.FONDO.m.visible) ponerDisco(s, s.FONDO, zF, 0.2 * ex);
        ponerTira(s, s.TREL, () => zF * ex);
        // agua sobre el relleno: el fondo de la tira de agua es el mayor entre el terreno y el relleno
        { const P = s.TAGUA.g.attributes.position.array, R = s.TAGUA.R, NC = s.TAGUA.NC;
          for (let j = 0; j < NC; j++) { const u = -s.TAGUA.U + 2 * s.TAGUA.U * j / (NC - 1), b = Math.max(s.TAGUA.bajo[j], zF * ex), tt = Math.max(b, zW * ex);
            for (let k = 0; k < R; k++) P.set(s.E(u, s.TAGUA.vOff, b + (tt - b) * k / (R - 1)), (k * NC + j) * 3); }
          s.TAGUA.g.attributes.position.needsUpdate = true; s.TAGUA.m.visible = zW > zF + 2; }
        // ---- el cono viejo y su corte
        const hund = s.CV.hund * Math.max(1 - S.P, S.fc);
        s.CV.m.visible = S.P > 0.001 && hund < s.CV.hund * 0.999; s.CV.m.position.y = -hund * s.M;
        ponerTira(s, s.TCONO, (u) => (S.P > 0.001 ? conoViejoR(u, 0, s.ph, s.rel) * ex - hund : -1e9));
        // ---- los conos del sur
        s.CONOM.forEach((C, i) => {
          const k = liso(i * 0.2, i * 0.2 + 0.6, S.conos); C.m.visible = k > 0.002;
          if (C.k === k || !C.m.visible) return; C.k = k;
          const P = C.g.attributes.position.array;
          C.base.forEach(([u, v, tb, pr], j) => P.set(s.E(u, v, tb - 4 * ex + (C.H + 4 * ex) * pr * k), j * 3));
          C.g.attributes.position.needsUpdate = true;
        });
        // ---- los ríos y sus deltas
        const rios = clamp(1 - S.P + S.fl, 0, 1) * (1 - S.viejo);
        if (s.mLecho) s.mLecho.visible = S.viejo < 0.5;
        if (s.mRio) { s.mRio.visible = rios > 0.01; s.matRio.uniforms.uAlfa.value = 0.9 * liso(0, 0.3, rios); }
        s.DELTAS.forEach((m) => { const k = liso(0.7, 1, S.lago) * (1 - S.viejo); m.visible = k > 0.01; m.scale.set(k, 1, k); });
        // ---- las líneas
        s.cBorde.mat.uniforms.uAlfa.value = liso(0, 0.4, S.fs) * (1 - 0.35 * liso(0.4, 0.6, S.fs));
        const hayRel = zF > ZO + 5 ? 1 : 0;
        s.cPiso.mat.uniforms.uAlfa.value = (0.55 + 0.45 * s.CT) * hayRel * (1 - S.fp);
        s.cPisoA.mat.uniforms.uAlfa.value = S.fp;
        // ---- las lanchas (solo hoy)
        const kOla = zW > zF + 2 ? 1 : 0;
        s.LANCHAS.forEach((Lc, i) => {
          Lc.m.visible = S.hoy; if (!S.hoy) return;
          const f = ((Lc.f0 + t / Lc.T) % 1 + 1) % 1, ida = f < 0.5, g = liso(0.08, 0.42, ida ? f : f - 0.5), [a, b] = ida ? [Lc.A, Lc.B] : [Lc.B, Lc.A];
          const u = a[0] + (b[0] - a[0]) * g, v = a[1] + (b[1] - a[1]) * g, dw = s.wd(b[0] - a[0], b[1] - a[1], 0);
          // con «olas» la lancha sube, cabecea y se ladea (función de t; sin fase, quieta como siempre)
          const fo = S.fo * kOla, sube = fo * 2.5 * ex * Math.sin(t * 2.3 + i * 1.7 + 0.8), P = s.E(u, v, 0.4 * ex + sube);
          Lc.m.position.set(P[0], P[1], P[2]);
          Lc.m.rotation.set(0.07 * fo * Math.sin(t * 1.9 + i), Math.atan2(-dw[2], dw[0]), 0.1 * fo * Math.sin(t * 2.3 + i * 1.7));
          Lc.pos = [u, v, b[0] - a[0], b[1] - a[1], g > 0.02 && g < 0.98 ? 1 : 0, g * Math.hypot(b[0] - a[0], b[1] - a[1])];
        });
        // ---- la ceniza: columna que se abre en paraguas, fracturas en anillo y flujos
        { const P = s.gCen.attributes.position.array, Sz = s.gCen.attributes.aS.array, A = s.gCen.attributes.aA.array;
          const act = liso(0, 0.12, S.fr) * (1 - liso(0.5, 1, S.fc)) * (S.P > 0 ? 1 : 0), crece = liso(0, 0.6, S.fr), abre = liso(0.3, 1, S.fr);
          const cima = conoViejoR(0, 1, s.ph, s.rel) * ex - hund, HCOL = 270 * ex, RUMB = 760;
          for (let i = 0; i < s.NCOL; i++) {
            const f = ((s.hz(i, 80) + t / (7 + 4 * s.hz(i, 81))) % 1 + 1) % 1, a = TAU * s.hz(i, 82), alto = HCOL * crece;
            let rr, z;
            if (f < 0.72) { rr = 40 + 150 * (f / 0.72) * (0.5 + s.hz(i, 83)); z = cima + alto * (f / 0.72); }
            else { const g = (f - 0.72) / 0.28; rr = 180 + RUMB * abre * g * (0.6 + 0.5 * s.hz(i, 84)); z = cima + alto + 70 * ex + 120 * ex * (Math.sin(g * Math.PI) * s.hz(i, 85) - 0.5 * g); }
            P.set(s.E(rr * Math.cos(a), rr * Math.sin(a), z), i * 3); Sz[i] = (150 + 120 * s.hz(i, 86)) * s.K * (0.7 + 0.6 * f);
            A[i] = (s.NUBE ? 0 : 1) * act * (0.2 + 0.35 * s.hz(i, 87)) * liso(0, 0.05, f) * (1 - liso(0.9, 1, f)) * (0.5 + 0.5 * s.CEN);
          }
          for (let j = 0; j < s.NANI; j++) {
            const i = s.NCOL + j, th = 0.08 + (Math.PI - 0.16) * s.hz(j, 90), f = ((s.hz(j, 91) + t / (4 + 2 * s.hz(j, 92))) % 1 + 1) % 1;
            const u0 = RU * 0.95 * Math.cos(th), v0 = RV * 0.95 * Math.sin(th), z0 = conoViejoR(u0, v0, s.ph, s.rel) * ex - hund;
            const rr = 20 + 90 * f; P.set(s.E(u0 + rr * Math.cos(th * 5 + j), v0 + rr * Math.sin(th * 5 + j) * 0.5, z0 + 900 * f * crece), i * 3);
            Sz[i] = (90 + 70 * f) * s.K; A[i] = act * liso(0.35, 0.6, S.fr) * 0.5 * liso(0, 0.08, f) * (1 - liso(0.75, 1, f));
          }
          s.gCen.attributes.position.needsUpdate = true; s.gCen.attributes.aS.needsUpdate = true; s.gCen.attributes.aA.needsUpdate = true;
          const PF = s.gFlu.attributes.position.array, SF = s.gFlu.attributes.aS.array, AF = s.gFlu.attributes.aA.array;
          for (let i = 0; i < s.NFLU; i++) {
            const th = 0.05 + (Math.PI - 0.1) * s.hz(i, 93), f = ((s.hz(i, 94) + t / (5 + 3 * s.hz(i, 95))) % 1 + 1) % 1, rr = 0.85 + 0.6 * f;
            const u = RU * rr * Math.cos(th), v = Math.max(5, RV * rr * Math.sin(th)), z = Math.max(s.T(u, v), conoViejoR(u, v, s.ph, s.rel) * ex - hund) + 30;
            PF.set(s.E(u, v, z), i * 3); SF[i] = (110 + 80 * f) * s.K; AF[i] = act * liso(0.5, 0.75, S.fr) * 0.55 * liso(0, 0.1, f) * (1 - liso(0.7, 1, f));
          }
          s.gFlu.attributes.position.needsUpdate = true; s.gFlu.attributes.aS.needsUpdate = true; s.gFlu.attributes.aA.needsUpdate = true; }
        // ---- la nube: la columna crece desde el cráter, arriba se abre en paraguas; con «caldera» se corta y se deshace a los lados
        { const N = s.NUBE, on = S.P > 0 && S.fr > 0.001 && S.fc < 0.999;
          N.m.visible = on;
          if (on) {
            const P = N.g.attributes.position.array, bola = N.bola, NV = N.NV;
            const crece = liso(0, 0.45, S.fr), abre = liso(0.3, 0.9, S.fr), corte = S.fc, se = liso(0, 1, corte);
            const cima = conoViejoR(0, 1, s.ph, s.rel) * s.ex, HCOL = 270 * s.ex * crece;   // la nube no baja con el cono: se queda en el cielo
            const RPAR = 760 * abre * (1 + 0.6 * se), ZPAR = cima + HCOL + 30 * s.ex - 50 * s.ex * se, GROS = 110 * s.ex * (1 - 0.45 * se);
            const poner = (b, u, v, z, rx, ry) => {
              const o = b * NV * 3;
              if (rx < 0.5) { for (let i = 0; i < NV; i++) P.set([0, -1e7, 0], o + i * 3); return; }
              const C0 = s.E(u, v, z), k = s.M;
              for (let i = 0; i < NV; i++) P.set([C0[0] + bola[i * 3] * rx * k, C0[1] + bola[i * 3 + 1] * ry * k, C0[2] + bola[i * 3 + 2] * rx * k], o + i * 3);
            };
            for (let b = 0; b < N.NCOLB; b++) {
              const [f0, a, rr, tz] = N.B[b], f = ((f0 + t / 6) % 1 + 1) % 1;
              // sube por la columna; nace en el cráter y se funde en el paraguas; con «caldera» la base se corta primero
              const h = f, z = cima - 30 * s.ex + (HCOL + 50 * s.ex) * h, ancho = 35 + 85 * h + 25 * abre;
              const k = liso(0, 0.12, f) * (1 - liso(0.88, 1, f) * abre) * (1 - liso(0.25 * h, 0.25 * h + 0.2, corte)) * liso(0, 0.06, S.fr);
              const rad = (52 + 34 * tz + 46 * h) * k * (0.8 + 0.4 * crece);
              poner(b, ancho * rr * Math.cos(a) * 0.8, ancho * rr * Math.sin(a) * 0.8, z, rad, rad * 1.05);
            }
            for (let j = 0; j < N.NPAR; j++) {
              const b = N.NCOLB + j, [f0, a, rr, tz, hb, muere] = N.B[b];
              // el paraguas: un disco hinchado, más alto al centro; respira despacio (función de t)
              const resp = 1 + 0.05 * Math.sin(t * 0.7 + f0 * TAU), r0 = RPAR * (0.12 + 0.88 * rr) * resp, deriva = a + 0.03 * Math.sin(t * 0.4 + f0 * 9);
              const z = ZPAR + GROS * (hb - 0.35) * (1 - 0.6 * rr) + 20 * s.ex * Math.sin(t * 0.9 + f0 * 7);
              const nace = liso(0, 0.25, abre - 0.6 * rr * (1 - abre)), seva = 1 - liso(muere, muere + 0.3, corte);
              const rad = (70 + 65 * tz) * (1 - 0.3 * rr) * nace * seva * (0.5 + 0.5 * abre);
              poner(b, r0 * Math.cos(deriva), r0 * Math.sin(deriva) * 0.75, z, rad * (1 + 0.4 * se), rad * (0.52 - 0.2 * se));
            }
            N.g.attributes.position.needsUpdate = true;
          }
        }
        // ---- el agua que se mueve: gotas hacia la roca (salidas), corriente de los ríos, estela de las lanchas
        { const P = s.gAgua.attributes.position.array, Sz = s.gAgua.attributes.aS.array, A = s.gAgua.attributes.aA.array;
          const actG = liso(0.4, 0.55, S.fs) * (zW > zF + 2 ? 1 : 0), uMax = RU * rhoEn(zF, 0, s.ph, s.rel) * 0.95;
          for (let i = 0; i < s.NGOT; i++) {
            const f = ((s.hz(i, 100) + t / (5 + 3 * s.hz(i, 101))) % 1 + 1) % 1, u = -uMax + 2 * uMax * s.hz(i, 102), z0 = Math.max(s.T(u, 0), zF * ex), z1 = s.ZBd + 30;
            P.set(s.E(u, -4, z0 + (z1 - z0) * f), i * 3); Sz[i] = 26 * s.K; A[i] = actG * 0.95 * liso(0, 0.06, f) * (1 - liso(0.8, 1, f));
          }
          let i = s.NGOT;
          s.RIOP.forEach((R) => { const n = R.pts.length;
            for (let j = 0; j < 40; j++, i++) {
              const f = ((j / 40 + t / 9) % 1 + 1) % 1, x = f * (n - 1), a = Math.floor(x), w = x - a, q0 = R.pts[a], q1 = R.pts[Math.min(n - 1, a + 1)];
              const u = q0[0] + (q1[0] - q0[0]) * w, v = q0[1] + (q1[1] - q0[1]) * w;
              P.set(s.E(u, v, s.T(u, v) + 5 * ex), i * 3); Sz[i] = 22 * s.K; A[i] = rios * 0.9 * liso(0, 0.05, f) * (1 - liso(0.95, 1, f));
            } });
          s.LANCHAS.forEach((Lc) => { for (let j = 0; j < 8; j++, i++) {
            if (!S.hoy || !Lc.pos || !Lc.pos[4]) { A[i] = 0; continue; }
            const [u, v, du, dv] = Lc.pos, dl = Math.hypot(du, dv) || 1, d = (22 + 9 * j) * s.LE; P.set(s.E(u - du / dl * d + (j % 2 ? 5 : -5) * s.LE, v - dv / dl * d, 0.6 * ex), i * 3);
            Sz[i] = (12 + 2 * j) * s.K * s.LE; A[i] = 0.7 * (1 - j / 8); } });
          s.gAgua.attributes.position.needsUpdate = true; s.gAgua.attributes.aS.needsUpdate = true; s.gAgua.attributes.aA.needsUpdate = true; }
        // ---- el vapor que sube del lago (salidas)
        { const P = s.gVap.attributes.position.array, Sz = s.gVap.attributes.aS.array, A = s.gVap.attributes.aA.array, act = liso(0.4, 0.6, S.fs) * (zW > zF + 2 ? 1 : 0);
          for (let i = 0; i < s.NVAP; i++) {
            const th = 0.1 + (Math.PI - 0.2) * s.hz(i, 110), rr = Math.sqrt(s.hz(i, 111)) * rhoEn(zW, th, s.ph, s.rel) * 0.9, f = ((s.hz(i, 112) + t / (6 + 3 * s.hz(i, 113))) % 1 + 1) % 1;
            P.set(s.E(RU * rr * Math.cos(th), Math.max(20, RV * rr * Math.sin(th)), zW * ex + 260 * f), i * 3); Sz[i] = (60 + 60 * f) * s.K; A[i] = act * 0.55 * liso(0, 0.12, f) * (1 - f);
          }
          s.gVap.attributes.position.needsUpdate = true; s.gVap.attributes.aS.needsUpdate = true; s.gVap.attributes.aA.needsUpdate = true; }
        // ---- la estela larga: un rastro central y dos brazos en V detrás de la popa, hasta lo que la lancha lleva recorrido
        if (s.WK) { const W = s.WK, P = W.g.attributes.position.array, A = W.g.attributes.aA.array, zE = zW * ex + 1.5 * ex; let q = 0;
          s.LANCHAS.forEach((Lc) => {
            const on = S.hoy && Lc.pos && Lc.pos[4] ? 1 : 0, [u, v, du, dv, , rec] = Lc.pos || [0, 0, 1, 0, 0, 0];
            const dl = Math.hypot(du, dv) || 1, eu = du / dl, ev = dv / dl, nu = -ev, nv = eu, popa = 17 * s.LE, Lw = Math.max(1, Math.min(W.LEN, rec - popa));
            for (let b = 0; b < 3; b++) for (let j = 0; j <= W.NSG; j++) {
              const f = j / W.NSG, d = popa + Lw * f;
              let cu = u - eu * d, cv = v - ev * d, w, a;
              if (b === 0) { w = (4 + 0.035 * Lw * f) * s.LE; a = 0.95 * Math.pow(1 - f, 1.2); }
              else { const lat = (b === 1 ? 1 : -1) * (3.5 * s.LE + 0.2 * Lw * f); cu += nu * lat; cv += nv * lat; w = 1.6 * s.LE * (1 + 0.5 * f); a = 0.6 * Math.pow(1 - f, 1.4) * liso(0, 0.1, f); }
              for (const sg of [-1, 1]) { P.set(s.E(cu + nu * w * 0.5 * sg, Math.max(1.5, cv + nv * w * 0.5 * sg), zE), q * 3); A[q] = on * a * kOla; q++; }
            }
          });
          W.g.attributes.position.needsUpdate = true; W.g.attributes.aA.needsUpdate = true; W.m.visible = S.hoy; }
        // ---- «olas»: crestas en la cara del corte y parches de espuma sobre el lago
        { const O = s.OLAC, fo = S.fo * kOla; O.m.visible = fo > 0.01;
          if (O.m.visible) {
            const P = O.g.attributes.position.array, CA = O.g.attributes.color.array, AO = 24 * Math.max(1, ex) * fo, zA = zW * ex, kE = liso(0.25, 0.8, fo), c = O.cols, cE = s.cEsp;
            for (let j = 0; j < O.NC; j++) {
              const u = O.uL + (O.uR - O.uL) * j / (O.NC - 1), fr = liso(0, 26, Math.min(u - O.uL, O.uR - u)), w = O.onda(u, t), h = AO * 0.67 * (0.55 + w) * fr;
              const zs = [zA - 9 * ex, zA - 2 * ex, zA + 0.8 + h * 0.55, zA + 0.8 + h * 0.88, zA + 0.8 + h], sp = kE * liso(0.4, 0.85, w) * fr;
              for (let k = 0; k < O.R; k++) { const n = (k * O.NC + j) * 3; P.set(s.E(u, -2.4, zs[k]), n);
                const b = k < 4 ? c[k] : c[3], e = k === 4 ? sp : k === 3 ? 0.55 * sp : 0;
                CA[n] = (b.r + (cE.r - b.r) * e) * O.l; CA[n + 1] = (b.g + (cE.g - b.g) * e) * O.l; CA[n + 2] = (b.b + (cE.b - b.b) * e) * O.l; }
            }
            O.g.attributes.position.needsUpdate = true; O.g.attributes.color.needsUpdate = true;
          }
          { const R = s.PAR, P = R.g.attributes.position.array, A = R.g.attributes.aA.array, zP = zW * ex + 1.2 * ex, kP = fo > 0.01 ? liso(0.3, 0.9, fo) : 0;
            R.m.visible = kP > 0;
            if (R.m.visible) for (let i = 0; i < s.NPAR; i++) {   // cada parche: una raya corta y curva (centro más ancho), con su vida
              const th = 0.06 + (Math.PI - 0.12) * s.hz(i, 160), rr = Math.sqrt(0.04 + 0.96 * s.hz(i, 161)) * rhoEn(zW, th, s.ph, s.rel) * 0.9, f = ((s.hz(i, 162) + t / (1.6 + 1.4 * s.hz(i, 163))) % 1 + 1) % 1;
              const cu = RU * rr * Math.cos(th), cv = Math.max(12, RV * rr * Math.sin(th)), an = TAU * s.hz(i, 164), du = Math.cos(an), dv = Math.sin(an);
              const lg = (22 + 30 * s.hz(i, 165)) * (0.5 + 0.7 * f), an2 = (2 + 2.5 * s.hz(i, 166)) * (1 - 0.4 * f), cur = 5 * (s.hz(i, 167) - 0.5);
              const vive = s.hz(i, 168) < 0.35 + 0.6 * fo ? 1 : 0, a = kP * vive * Math.pow(Math.sin(Math.PI * f), 1.2);
              const pts = [[-1, 0], [0, 1], [1, 0]];
              pts.forEach(([x, wk], j) => { const pu = cu + du * x * lg / 2 - dv * cur * (1 - x * x), pv = cv + dv * x * lg / 2 + du * cur * (1 - x * x), w = an2 * (0.25 + 0.75 * wk);
                for (const sg of [-1, 1]) { const q = i * 6 + j * 2 + (sg + 1) / 2; P.set(s.E(pu - dv * w * sg, Math.max(2, pv + du * w * sg), zP), q * 3); A[q] = a * (0.35 + 0.65 * wk); } });
            }
            R.g.attributes.position.needsUpdate = true; R.g.attributes.aA.needsUpdate = true; }
          const P = s.gEsp.attributes.position.array, Sz = s.gEsp.attributes.aS.array, A = s.gEsp.attributes.aA.array;
          for (let k = 0; k < 60; k++) {          // la rociada en la punta de las crestas de la cara
            const i = s.NESP + k, u = O.uL + (O.uR - O.uL) * s.hz(k, 166), w = O.onda(u, t), fr = liso(0, 26, Math.min(u - O.uL, O.uR - u));
            const h = 24 * Math.max(1, ex) * fo * 0.67 * (0.55 + w) * fr;
            P.set(s.E(u, -3.2, zW * ex + 0.8 + h + 2 * ex), i * 3); Sz[i] = (6 + 6 * s.hz(k, 167)) * s.K; A[i] = fo > 0.01 ? liso(0.35, 0.85, fo) * liso(0.55, 0.9, w) * fr : 0;
          }
          s.gEsp.attributes.position.needsUpdate = true; s.gEsp.attributes.aS.needsUpdate = true; s.gEsp.attributes.aA.needsUpdate = true; }
        // ---- luces de las lanchas de noche
        if (s.gLuz) { const P = s.gLuz.attributes.position.array, Sz = s.gLuz.attributes.aS.array, A = s.gLuz.attributes.aA.array;
          s.LANCHAS.forEach((Lc, i) => { for (let j = 0; j < 2; j++) { const k = i * 2 + j;
            if (!S.hoy || !Lc.pos) { A[k] = 0; continue; } P.set([Lc.m.position.x, Lc.m.position.y + (4 + 3 * j) * s.M * s.LE, Lc.m.position.z], k * 3); Sz[k] = 26 * s.K * Math.sqrt(s.LE); A[k] = 1; } });
          s.gLuz.attributes.position.needsUpdate = true; s.gLuz.attributes.aS.needsUpdate = true; s.gLuz.attributes.aA.needsUpdate = true; }
      }
    },
  };
  function ponerDisco(s, D, zr, lev) {
    const P = D.g.attributes.position.array, zd = zr * s.ex + lev;
    for (let a = 0; a <= D.NT; a++) { const th = Math.PI * a / D.NT, rw = rhoEn(zr, th, s.ph, s.rel), cs = Math.cos(th), sn = Math.sin(th);
      for (let k = 0; k <= D.NR; k++) { const f = k / D.NR; P.set(s.E(RU * rw * f * cs, RV * rw * f * sn, zd), (a * (D.NR + 1) + k) * 3); } }
    D.g.attributes.position.needsUpdate = true;
  }
  function ponerTira(s, S, arriba) {
    const P = S.g.attributes.position.array; let algo = false;
    for (let j = 0; j < S.NC; j++) { const u = -S.U + 2 * S.U * j / (S.NC - 1), b = S.bajo[j], t = Math.max(b, arriba(u, b)); if (t > b + 0.3) algo = true;
      for (let k = 0; k < S.R; k++) P.set(s.E(u, S.vOff, b + (t - b) * k / (S.R - 1)), (k * S.NC + j) * 3); }
    S.g.attributes.position.needsUpdate = true; S.m.visible = algo;
  }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
