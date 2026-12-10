// Pieza «callealfombra» (ficha: callealfombra.json; reglas: scripts/maqueta_tipos/callealfombra.py): una calle GENÉRICA
// con su alfombra de aserrín de principio a fin. Arranca en `lugar` (el INICIO de la alfombra, al centro de la calle) y
// corre `largo_m` hacia `rumbo` (u: a lo largo; v: a su izquierda). METROS.
// - DOS FONDOS: `colonial` (empedrado de piedras con su junta, banquetas con su bordillo, fachadas bajas de colores con
//   zócalo, cornisa, alero de teja, portón y ventanas con reja de hierro saliente; cerros y un volcán genérico al fondo;
//   sacos en la banqueta y una familia que trabaja) y `avenida` (una avenida ancha de asfalto sin carros, edificios
//   genéricos de varias alturas, una franja larguísima y muchos grupos, cada uno en su tramo; agentes de tránsito en las
//   orillas). Nada de rótulos, marcas ni texto.
// - LA ALFOMBRA por FASES (cada una 0–1; «la fase manda»: un evento `fase` sobre «marcar», «base», «rociar», «moldes» o
//   «deshacer»; si nadie escribe, sale de `fase_inicial` + `avance`):
//   marcar (líneas de tiza, tablones de canto y el hilo en estacas a los dos lados, bolsas de aserrín sin teñir que esperan),
//   base (la capa pareja de aserrín que avanza y se come las bolsas), rociar (la capa se oscurece con el agua: alguien
//   camina con su cubeta y las gotas caen), moldes (por tramo: el CENTRO —el fondo y la figura—, las dos GUARDAS y las
//   cuatro ESQUINERAS; en cada una el molde de cartón baja, cae el aserrín de color del cernidor, y al subir queda la
//   figura), terminada (moldes ≥ 1: se van los tablones y el hilo) y deshecha (deshacer: la alfombra pisada, los colores
//   revueltos y regados; con `limpieza`, una cuadrilla barre detrás).
//   En `colonial` los tramos se hacen uno tras otro; en `avenida`, todos a la vez, cada grupo a su paso.
// - LEJOS DEL CENTRO (más de 70 m), la alfombra y la calle se dibujan simples (cada tramo un fondo y una figura plana).
// - DE NOCHE (ES.noche): las ventanas y los portones entreabiertos se encienden; con `faroles`, faroles de pared.
// Publica MAQ.CALLEALFOMBRA.piezas[id] = {L, W, Lt, NT, uC, W2, fases(t)} y sus lugares (inicio, fin, centro, guarda,
// esquinera, sacos). Sin colores escritos (ctx.tonos, ctx.COL); sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const FASES = ["marcar", "base", "rociar", "moldes", "terminada", "deshecha"];
  // la traza (la misma cuenta en callealfombra.py)
  const traza = (fondo, L, W) => {
    const colonial = fondo !== "avenida";
    const Wc = colonial ? Math.max(W + 3.5, 7.5) : Math.max(W + 12, 18), bw = colonial ? 1.3 : 3.2;
    let Lt = Math.min(6, Math.max(1.5, 0.9 * W));
    const NT = Math.max(1, Math.round(L / Lt)); Lt = L / NT;
    const jC = Math.min(NT - 1, Math.floor(Math.min(L / 2, 16) / Lt));
    return { colonial, Wc, bw, Lt, NT, jC, uC: (jC + 0.5) * Lt };
  };
  // las ventanas de cada parte dentro de un tramo: centro, guarda izq., guarda der., 4 esquineras
  const VENT = [[0, 0.45], [0.45, 0.62], [0.62, 0.79], [0.79, 0.8425], [0.8425, 0.895], [0.895, 0.9475], [0.9475, 1]];
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  MAQ.CALLEALFOMBRA = MAQ.CALLEALFOMBRA || { traza, VENT, FASES, piezas: {} };

  MAQ.PIEZAS.callealfombra = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const vivo = (col, k = 1) => { const m = Math.max(col.r, col.g, col.b, 1e-4); return col.clone().multiplyScalar(k / m); };
      // ---- los tonos (todos del estilo)
      const cPiedra = tonos.pavimento.clone().lerp(lin(COL.tierra_media), 0.3);
      const cJunta = tonos.pavimento.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.7);
      const cAsf = tonos.asfalto.clone();
      const cPintura = lin(COL.costa).lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 0.7 : 0.9);
      const cBanq = tonos.pavimento.clone().lerp(tonos.muro, 0.4);
      const cBord = tonos.pavimento.clone().lerp(lin(COL.costa), 0.35);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTabla = cMadera.clone().lerp(lin(COL.tierra_media), 0.45).multiplyScalar(oscuro ? 1.05 : 1.15);
      const cHierro = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(0.6);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.25);
      const cLuz = lin(COL.luces || COL.luz);
      const cTeja = tonos.techo.clone().lerp(lin(COL.tierra_alta), 0.25);
      const cTiza = lin(COL.costa).lerp(tonos.arena, 0.1).multiplyScalar(1.05);
      const cHilo = lin(COL.costa).lerp(tonos.mal, 0.25);
      const cSaco = tonos.arena.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(0.92);
      const cBase = tonos.arena.clone().lerp(lin(COL.tierra_alta), 0.45);           // el aserrín sin teñir
      const cMojado = cBase.clone().multiplyScalar(0.68).lerp(lin(COL.tierra_media), 0.2);
      const cCarton = lin(COL.tierra_media).lerp(tonos.linea, 0.35).multiplyScalar(0.5);
      const cCubeta = tonos.secundario.clone().lerp(tonos.muro, 0.4);
      const cAgua = lin(COL.mar || COL.costa).lerp(lin(COL.costa), 0.5);
      const cVolcan = tonos.verde.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(oscuro ? 1.2 : 0.75);
      const cCerro = tonos.verde.clone().lerp(tonos.campo2 || tonos.verde, 0.3).multiplyScalar(oscuro ? 1.1 : 0.7);
      // las fachadas coloniales: terracota, rojo, amarillo y blanco (de la paleta, apagados)
      const FACH = [tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.55), tonos.muro.clone().lerp(tonos.mal, 0.45),
        tonos.muro.clone().lerp(tonos.medio, 0.5), tonos.muro.clone().lerp(lin(COL.costa), 0.6), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3)];
      const EDIF = [tonos.muro.clone(), tonos.muro.clone().lerp(lin(COL.costa), 0.35), tonos.muro.clone().lerp(tonos.pavimento, 0.4), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.25)];
      // el aserrín teñido: azules, morados, rojos, naranjas, verdes vivos (y blanco); lo protagonista lleva el acento
      const PAL0 = [vivo(tonos.acento, 0.95), vivo(tonos.mal, 0.85), vivo(tonos.secundario, 0.8), vivo(tonos.bien, 0.75),
        vivo(tonos.medio, 0.95), vivo(tonos.mal.clone().lerp(tonos.secundario, 0.55), 0.7), lin(COL.costa).multiplyScalar(0.95)];
      const UP = [0, 1, 0];

      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const lUp = sombra(0, 1, 0);
      const tri = (acc, A, B, C, col) => { const q = acc.pos.length / 3; for (const v of [A, B, C]) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * lUp, col.g * lUp, col.b * lUp); } acc.idx.push(q, q + 1, q + 2); };
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col, plana = 0) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color(), t3 = ico1;
        for (let i = 0; i < t3.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = t3[i + j] * rx, y = t3[i + j + 1] * ry, z = t3[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };

      return piezas.map((p, np) => {
        const M = metros(1), W = clamp(+p.ancho_m || 4, 1, 8), L = clamp(+p.largo_m || 32, 4, 4000);
        const T = traza(p.fondo, L, W), { colonial, Wc, bw, Lt, NT, jC, uC } = T;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const R3 = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const DW = 70;                                               // la ventana de detalle alrededor del centro
        const det = (u) => Math.abs(u - uC) <= DW;
        const uS0 = -15, uS1 = Math.min(L + 15, 4100);
        const uD0 = Math.max(uS0, uC - DW), uD1 = Math.min(uS1, uC + DW);
        const vB = Wc / 2, vF = Wc / 2 + bw;                         // el bordillo y la línea de fachadas
        const nCol = clamp(p.colores | 0, 3, 7), PAL = PAL0.slice(0, nCol);
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const malla2 = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, colTapa) => {
          cara(acc, [E(u0, v0, h1), E(u1, v0, h1), E(u1, v1, h1), E(u0, v1, h1)], colTapa || col, UP);
          cara(acc, [E(u0, v0, h0), E(u0, v1, h0), E(u0, v1, h1), E(u0, v0, h1)], col, R3(-1, 0));
          cara(acc, [E(u1, v0, h0), E(u1, v1, h0), E(u1, v1, h1), E(u1, v0, h1)], col, R3(1, 0));
          cara(acc, [E(u0, v0, h0), E(u1, v0, h0), E(u1, v0, h1), E(u0, v0, h1)], col, R3(0, -1));
          cara(acc, [E(u0, v1, h0), E(u1, v1, h0), E(u1, v1, h1), E(u0, v1, h1)], col, R3(0, 1));
        };
        const plano = (acc, u0, u1, v0, v1, h, col) => cara(acc, [E(u0, v0, h), E(u1, v0, h), E(u1, v1, h), E(u0, v1, h)], col, UP);
        // una elipse plana (abanico) en (cu, cv), semiejes a (a lo largo de `ang`) y b
        const elip = (acc, cu, cv, a, b, ang, h, col, n = 12) => {
          const ca = Math.cos(ang), sa = Math.sin(ang), C = E(cu, cv, h);
          for (let i = 0; i < n; i++) {
            const t0 = TAU * i / n, t1 = TAU * (i + 1) / n;
            const P = (t) => E(cu + ca * a * Math.cos(t) - sa * b * Math.sin(t), cv + sa * a * Math.cos(t) + ca * b * Math.sin(t), h);
            tri(acc, C, P(t0), P(t1), col);
          }
        };
        const poli = (acc, cu, cv, pts, h, col) => { const C = E(cu, cv, h); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; tri(acc, C, E(a[0], a[1], h), E(b[0], b[1], h), col); } };
        const rect = (acc, cu, cv, a, b, ang, h, col) => {      // rectángulo girado (medio largo a, medio ancho b)
          const ca = Math.cos(ang), sa = Math.sin(ang), P = (s, t) => E(cu + ca * s - sa * t, cv + sa * s + ca * t, h);
          cara(acc, [P(-a, -b), P(a, -b), P(a, b), P(-a, b)], col, UP);
        };
        const anillo = (acc, cu, cv, r0, r1, h, col, n = 32) => {
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
            cara(acc, [E(cu + r0 * Math.cos(a0), cv + r0 * Math.sin(a0), h), E(cu + r1 * Math.cos(a0), cv + r1 * Math.sin(a0), h), E(cu + r1 * Math.cos(a1), cv + r1 * Math.sin(a1), h), E(cu + r0 * Math.cos(a1), cv + r0 * Math.sin(a1), h)], col, UP);
          }
        };

        const suelo = malla.nueva(), piedras = malla.nueva(), banq = malla.nueva(), muros = malla.nueva(), detalles = malla.nueva();
        const fierro = malla.nueva(), luces = malla.nueva(), fondo = malla.nueva(), cosas = malla.nueva();
        const conLuz = (fn) => { const q = luces.pos.length / 3; fn(); malla.marcarLuz(luces, q, noche ? 1 : 0); };

        // ================= la calzada: empedrado (colonial) o asfalto (avenida); fuera del detalle, lisa
        if (colonial) {
          plano(suelo, uS0, uS1, -vB, vB, 0.004, cJunta);
          const su = 0.34, sv = 0.3, nv = Math.ceil(Wc / sv);
          for (let u = uD0, i = 0; u < uD1; u += su, i++) for (let j = 0; j < nv; j++) {
            const v0 = -vB + j * sv, off = (j % 2) * su * 0.5, a0 = u + off + 0.03, a1 = Math.min(uD1, u + off + su - 0.03);
            if (a1 <= a0) continue;
            const k = 0.82 + 0.3 * hz(i * 131 + j, 1), h = 0.018 + 0.012 * hz(i * 37 + j, 2);
            caja(piedras, a0, a1, v0 + 0.03, v0 + sv - 0.03, 0.004, h, cPiedra.clone().multiplyScalar(k * 0.85), cPiedra.clone().multiplyScalar(k));
          }
          // fuera del detalle, el empedrado liso (un tono de piedra)
          if (uD0 > uS0) plano(suelo, uS0, uD0, -vB, vB, 0.012, cPiedra.clone().multiplyScalar(0.9));
          if (uD1 < uS1) plano(suelo, uD1, uS1, -vB, vB, 0.012, cPiedra.clone().multiplyScalar(0.9));
        } else {
          plano(suelo, uS0, uS1, -vB, vB, 0.01, cAsf);
          // la pintura de los carriles (rayas), a los lados de la franja
          for (const v of [-W / 2 - 3.2, W / 2 + 3.2]) for (let u = uS0; u < uS1; u += 9) if (det(u) || (u | 0) % 27 === 0) plano(suelo, u, u + 3, v - 0.06, v + 0.06, 0.016, cPintura);
          for (const v of [-vB + 0.5, vB - 0.5]) plano(suelo, uS0, uS1, v - 0.07, v + 0.07, 0.016, cPintura);
        }
        // ================= las banquetas con su bordillo
        for (const sg of [1, -1]) {
          const v0 = sg > 0 ? vB : -vF, v1 = sg > 0 ? vF : -vB;
          caja(banq, uS0, uS1, v0, v1, 0, 0.16, cBanq.clone().multiplyScalar(0.85), cBanq);
          const vb = sg * vB;
          caja(banq, uS0, uS1, Math.min(vb, vb + sg * 0.2), Math.max(vb, vb + sg * 0.2), 0, 0.17, cBord.clone().multiplyScalar(0.85), cBord);
          for (let u = Math.ceil(uD0); u < uD1; u += 1.2) plano(banq, u - 0.015, u + 0.015, v0 + 0.2 * (sg > 0 ? 1 : 0), v1 - 0.2 * (sg < 0 ? 1 : 0), 0.163, cBanq.clone().multiplyScalar(0.75));
        }

        // ================= las fachadas
        const ventanas = [];                                          // [u, v, sg] de cada ventana encendible (para faroles)
        for (const sg of [1, -1]) {
          let u = uS0 - 4, k = 0;
          while (u < uS1 + 4) {
            const ancho = colonial ? 6 + 6 * hz(k * 7 + (sg > 0 ? 1 : 2), 3) : 12 + 18 * hz(k * 7 + (sg > 0 ? 1 : 2), 3);
            const u0 = u, u1 = Math.min(uS1 + 6, u + ancho), d = det((u0 + u1) / 2) || det(u0) || det(u1);
            const prof = colonial ? 8 : 14, vf = sg * vF, vb2 = sg * (vF + prof);
            const va = Math.min(vf, vb2), vz = Math.max(vf, vb2);
            const hh = colonial ? 3.8 + 0.9 * hz(k * 11 + sg, 4) : 7 + 3.2 * Math.floor(1 + 4 * hz(k * 11 + sg, 4));
            const col = (colonial ? FACH : EDIF)[Math.floor(hz(k * 13 + sg, 5) * (colonial ? FACH.length : EDIF.length))].clone().multiplyScalar(0.92 + 0.12 * hz(k, 6));
            caja(muros, u0 + 0.02, u1 - 0.02, va, vz, 0.16, hh, col, colonial ? col.clone().multiplyScalar(0.8) : tonos.techo.clone().lerp(col, 0.5));
            if (d) {
              const fx = vf - sg * 0.01, n3 = R3(0, -sg);
              // zócalo y cornisa
              caja(detalles, u0 + 0.02, u1 - 0.02, Math.min(vf, vf - sg * 0.06), Math.max(vf, vf - sg * 0.06), 0.16, 0.95, col.clone().lerp(tonos.asfalto, 0.4));
              caja(detalles, u0 - 0.03, u1 + 0.03, Math.min(vf, vf - sg * 0.18), Math.max(vf, vf - sg * 0.18), hh - 0.35, hh - 0.15, col.clone().multiplyScalar(1.08));
              if (colonial) {                                         // el alero de teja, con sus canales
                const nT = Math.max(4, Math.round((u1 - u0) / 0.32));
                for (let i = 0; i < nT; i++) {
                  const a0 = u0 + (u1 - u0) * i / nT, a1 = u0 + (u1 - u0) * (i + 1) / nT;
                  cara(detalles, [E(a0, vf - sg * 0.7, hh - 0.25), E(a1, vf - sg * 0.7, hh - 0.25), E(a1, vf + sg * 1.4, hh + 0.45), E(a0, vf + sg * 1.4, hh + 0.45)], cTeja.clone().multiplyScalar(i % 2 ? 0.86 : 1.02), UP);
                }
              }
              // el portón (de madera, con su marco) y las ventanas con su reja saliente
              const nv2 = Math.max(1, Math.floor((u1 - u0) / 2.6)), puerta = Math.floor(hz(k * 17 + sg, 7) * nv2);
              const pisos = colonial ? 1 : Math.max(1, Math.floor((hh - 0.5) / 3.2));
              for (let i = 0; i < nv2; i++) {
                const uc = u0 + (u1 - u0) * (i + 0.5) / nv2;
                if (i === puerta) {
                  const pw = colonial ? 0.9 : 1.2, ph = colonial ? 2.7 : 2.9;
                  caja(detalles, uc - pw - 0.14, uc + pw + 0.14, Math.min(fx, fx - sg * 0.1), Math.max(fx, fx - sg * 0.1), 0.16, ph + 0.18, col.clone().multiplyScalar(0.82));
                  cara(detalles, [E(uc - pw, fx - sg * 0.11, 0.16), E(uc + pw, fx - sg * 0.11, 0.16), E(uc + pw, fx - sg * 0.11, ph), E(uc - pw, fx - sg * 0.11, ph)], cMadera, n3);
                  // una hoja entreabierta: la rendija enciende de noche
                  conLuz(() => cara(luces, [E(uc - 0.08, fx - sg * 0.12, 0.2), E(uc + 0.08, fx - sg * 0.12, 0.2), E(uc + 0.08, fx - sg * 0.12, ph - 0.1), E(uc - 0.08, fx - sg * 0.12, ph - 0.1)], noche ? cLuz.clone().multiplyScalar(0.7) : cHueco, n3));
                  for (const du of [-pw / 2, pw / 2]) caja(detalles, uc + du - 0.04, uc + du + 0.04, Math.min(fx - sg * 0.11, fx - sg * 0.14), Math.max(fx - sg * 0.11, fx - sg * 0.14), 0.4, ph - 0.3, cMadera.clone().multiplyScalar(0.8));   // los tableros de las hojas
                  continue;
                }
                for (let pz = 0; pz < pisos; pz++) {
                  const h0 = colonial ? 1.05 : 1.0 + 3.2 * pz, h1 = colonial ? Math.min(hh - 0.6, 2.75) : h0 + 1.6, ww = colonial ? 0.6 : 0.75;
                  const enc = noche && hz(k * 31 + i * 7 + pz, 8) < (colonial ? 0.7 : 0.55);
                  conLuz(() => cara(luces, [E(uc - ww, fx - sg * 0.02, h0), E(uc + ww, fx - sg * 0.02, h0), E(uc + ww, fx - sg * 0.02, h1), E(uc - ww, fx - sg * 0.02, h1)], enc ? cLuz.clone().multiplyScalar(0.8) : cHueco, n3));
                  if (enc) malla.marcarLuz(luces, luces.pos.length / 3 - 4, 1);
                  // el marco
                  caja(detalles, uc - ww - 0.1, uc + ww + 0.1, Math.min(fx, fx - sg * 0.05), Math.max(fx, fx - sg * 0.05), h0 - 0.12, h0, col.clone().multiplyScalar(1.1));
                  caja(detalles, uc - ww - 0.1, uc + ww + 0.1, Math.min(fx, fx - sg * 0.05), Math.max(fx, fx - sg * 0.05), h1, h1 + 0.14, col.clone().multiplyScalar(1.1));
                  if (colonial) {                                      // la reja de hierro saliente: repisa, remate y barrotes
                    const vo = fx - sg * 0.32;
                    caja(fierro, uc - ww - 0.06, uc + ww + 0.06, Math.min(fx, vo), Math.max(fx, vo), h0 - 0.18, h0 - 0.1, cHierro);
                    caja(fierro, uc - ww - 0.06, uc + ww + 0.06, Math.min(fx, vo), Math.max(fx, vo), h1 + 0.02, h1 + 0.08, cHierro);
                    const nb = Math.round(2 * ww / 0.13);
                    for (let b = 0; b <= nb; b++) tubo(fierro, E(uc - ww + 2 * ww * b / nb, vo, h0 - 0.1), E(uc - ww + 2 * ww * b / nb, vo, h1 + 0.02), 0.012 * M, 4, cHierro);
                    for (const hb of [h0 + (h1 - h0) * 0.5]) tubo(fierro, E(uc - ww, vo, hb), E(uc + ww, vo, hb), 0.012 * M, 4, cHierro);
                    for (const du of [-ww, ww]) tubo(fierro, E(uc + du, vo, h1 + 0.05), E(uc + du, fx, h1 + 0.05), 0.012 * M, 4, cHierro);
                  }
                  ventanas.push([uc, sg, h1]);
                }
              }
              // la junta entre casas (pilastra)
              caja(detalles, u0 - 0.12, u0 + 0.12, Math.min(fx, fx - sg * 0.12), Math.max(fx, fx - sg * 0.12), 0.16, hh - 0.15, col.clone().multiplyScalar(0.9));
            }
            u = u1; k++;
          }
        }
        // los faroles de pared (solo si se piden: `faroles`), uno cada ~16 m, alternando lado
        if (p.faroles) for (let u = Math.ceil(uD0 / 16) * 16, k = 0; u < uD1; u += 16, k++) {
          const sg = k % 2 ? 1 : -1, fx = sg * vF - sg * 0.02, hb = colonial ? 3.0 : 4.2;
          tubo(fierro, E(u, fx, hb), E(u, fx - sg * 0.55, hb + 0.1), 0.02 * M, 6, cHierro);
          caja(fierro, u - 0.14, u + 0.14, Math.min(fx - sg * 0.42, fx - sg * 0.68), Math.max(fx - sg * 0.42, fx - sg * 0.68), hb + 0.32, hb + 0.4, cHierro);
          conLuz(() => gema(luces, E(u, fx - sg * 0.55, hb + 0.12), 0.1 * M, 0.17 * M, 0.1 * M, 0, noche ? cLuz : cHueco.clone().lerp(lin(COL.costa), 0.4), noche ? 1 : 0.3));
        }
        // ================= el fondo: cerros y un volcán genérico al final de la calle (colonial)
        if (colonial) {
          const cono = (cu, cv, R, H, col, n = 28) => {
            const C = E(cu, cv, H);
            for (let i = 0; i < n; i++) {
              const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, f0 = 1 + 0.08 * Math.sin(5 * a0 + hz(cu | 0, 9) * 6), f1 = 1 + 0.08 * Math.sin(5 * a1 + hz(cu | 0, 9) * 6);
              const A = E(cu + R * f0 * Math.cos(a0), cv + R * f0 * Math.sin(a0), -1), B = E(cu + R * f1 * Math.cos(a1), cv + R * f1 * Math.sin(a1), -1);
              cara(fondo, [A, B, C, C], col.clone().multiplyScalar(0.85 + 0.2 * Math.max(0, Math.cos((a0 + a1) / 2 - 2.4))), [Math.cos((a0 + a1) / 2), 0.6, -Math.sin((a0 + a1) / 2)]);
            }
          };
          cono(uS1 + 140, 18, 85, 70, cVolcan, 32);
          cono(uS1 + 120, -95, 70, 26, cCerro, 20); cono(uS1 + 90, 110, 65, 22, cCerro.clone().multiplyScalar(0.95), 20);
          cono(uS0 - 120, -40, 80, 24, cCerro, 20);
        }

        // ================= los sacos de aserrín (y unas palanganas) en la banqueta, junto al centro
        const uSac = uC + 1.5, vSac = vB + bw * 0.5;
        for (let i = 0; i < 9; i++) {
          const du = (i % 5) * 0.55 - 1.1 + 0.15 * hz(i, 10), dv = Math.floor(i / 5) * 0.48 - 0.2, h = 0.16 + 0.26;
          gema(cosas, E(uSac + du, vSac + dv, h), 0.24 * M, 0.27 * M, 0.2 * M, hz(i, 11) * 3, cSaco.clone().multiplyScalar(0.88 + 0.2 * hz(i, 12)), 0.15);
          if (i % 3 === 1) elip(cosas, uSac + du, vSac + dv, 0.15, 0.12, 0, 0.16 + 0.54, PAL[i % PAL.length], 10);   // boca abierta con aserrín de color
        }
        const palangana = (acc, u, v, col) => {
          const n = 14, r0 = 0.2, r1 = 0.3, hh = 0.13;
          for (let i = 0; i < n; i++) {
            const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), 0.02), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), 0.02), E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), hh), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), hh)], cCubeta, R3(Math.cos(am), Math.sin(am)));
          }
          elip(acc, u, v, 0.27, 0.27, 0, hh - 0.015, col, 14);
        };
        // ================= la gente y sus tramos (avenida: grupos de 2–4, cada uno en su tramo)
        const NP = clamp(p.personas | 0, 0, 200), fM = clamp(+p.mujeres || 0, 0, 1);
        const grupos = [];                                            // [{j, n}]
        if (!colonial && NP) {
          let left = NP, j = 0, g = 0;
          while (left > 0 && j < NT) { const n = Math.min(left, 2 + Math.floor(3 * hz(g, 13))); grupos.push({ j, n }); left -= n; j += 1 + (hz(g, 14) < 0.25 ? 1 : 0); g++; }
        }
        for (const G of grupos) if (det((G.j + 0.5) * Lt)) palangana(cosas, (G.j + 0.5) * Lt + 0.3, (G.j % 2 ? 1 : -1) * (W / 2 + 0.75), PAL[G.j % PAL.length]);
        if (colonial) { palangana(cosas, uC - 1.2, -(W / 2 + 0.8), PAL[1 % PAL.length]); palangana(cosas, uC + 0.8, W / 2 + 0.9, PAL[0]); palangana(cosas, uSac - 2.2, vB - 0.5, PAL[2 % PAL.length]); }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 0.3 }, 2);
        poner(piedras, { textura: 0.4 }, 2);
        poner(banq, { textura: 0.3 }, 3);
        poner(muros, { textura: 0.35 }, 3);
        poner(detalles, {}, 3);
        poner(fierro, {}, 3);
        poner(fondo, { lejos: 1 }, 1);
        poner(cosas, { desfase: 1 }, 4);
        if (luces.idx.length) { const mL = malla.material({ luz: true }); mats.push(mL); malla.poner(luces, mL, 4); malla.encender(mL, noche ? 1 : 0); }

        // ================= LA ALFOMBRA: lo que aparece con cada fase, ordenado por cuándo aparece (drawRange)
        const ordenar = (lista) => { lista.sort((a, b) => a.thr - b.thr); return lista; };
        const construir = (lista, op, orden) => {
          const acc = malla.nueva(), fin = [];
          for (const e of lista) { e.gen(acc); fin.push(acc.idx.length); }
          const mesh = malla2(acc, op, orden);
          return { mesh, fin, thr: lista.map((e) => e.thr) };
        };
        const cuantos = (C, f) => { let lo = 0, hi = C.thr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (C.thr[m] <= f) lo = m + 1; else hi = m; } return lo; };
        const rango = (C, a, b) => { const i0 = a > 0 ? C.fin[a - 1] : 0, i1 = b > 0 ? C.fin[b - 1] : 0; C.mesh.geometry.setDrawRange(i0, Math.max(0, i1 - i0)); };
        const fU = (u) => clamp(u / L, 0, 1);                       // un barrido a lo largo: la fracción de la alfombra
        const SEG = det(0) && L <= 2 * DW ? 0.5 : 1.0;
        // ---- marcar: tiza (las dos orillas y las líneas de tramo), tablones de canto, estacas e hilo
        const lMarca = [];
        for (let u = 0; u < L; u += SEG) {
          const u1 = Math.min(L, u + SEG), d = det(u);
          lMarca.push({ thr: fU(u1), gen: (acc) => {
            for (const sg of [1, -1]) plano(acc, u, u1, sg * W / 2 - 0.025, sg * W / 2 + 0.025, 0.02, cTiza);
            if (d) for (const sg of [1, -1]) { caja(acc, u, u1 - 0.01, sg > 0 ? W / 2 + 0.03 : -W / 2 - 0.08, sg > 0 ? W / 2 + 0.08 : -W / 2 - 0.03, 0.0, 0.2, cTabla.clone().multiplyScalar(0.9 + 0.15 * hz(u * 10 | 0, 15)), cTabla); }
          } });
        }
        for (let j = 0; j <= NT; j++) lMarca.push({ thr: fU(j * Lt) + 1e-4, gen: (acc) => plano(acc, j * Lt - 0.02, j * Lt + 0.02, -W / 2, W / 2, 0.021, cTiza) });
        for (let u = 0; u <= L; u += 2) {
          if (!det(u)) continue;
          lMarca.push({ thr: fU(u) + 2e-4, gen: (acc) => {
            for (const sg of [1, -1]) { const v = sg * (W / 2 + 0.3); tubo(acc, E(u, v, 0), E(u, v, 0.4), 0.02 * M, 5, cTabla); if (u + 2 <= L) tubo(acc, E(u, v, 0.36), E(u + 2, v, 0.36), 0.005 * M, 3, cHilo); }
          } });
        }
        const marca = construir(ordenar(lMarca), { desfase: 2 }, 3);
        // ---- las bolsas de aserrín sin teñir: llegan con la tiza y se van cuando la base pasa
        const lBolsa = [];
        for (let u = 0.8, i = 0; u < L; u += 2.4, i++) {
          if (!det(u)) continue;
          const v = (i % 2 ? 1 : -1) * (W / 2 - 0.35);
          lBolsa.push({ thr: fU(u), u, gen: (acc) => gema(acc, E(u, v, 0.2), 0.3 * M, 0.2 * M, 0.22 * M, hz(i, 16) * 3, cSaco.clone().multiplyScalar(0.92 + 0.12 * hz(i, 17)), 0.15) });
        }
        const bolsas = construir(lBolsa, {}, 4);
        // ---- la base pareja (top + cantos) y su versión mojada (rociar)
        const capa = (h, colF) => {
          const l = [];
          for (let u = 0, i = 0; u < L; u += SEG, i++) {
            const u1 = Math.min(L, u + SEG);
            l.push({ thr: fU(u1), gen: (acc) => {
              const c = colF(i);
              plano(acc, u, u1, -W / 2, W / 2, h, c);
              for (const sg of [1, -1]) cara(acc, [E(u, sg * W / 2, 0), E(u1, sg * W / 2, 0), E(u1, sg * W / 2, h), E(u, sg * W / 2, h)], c.clone().multiplyScalar(0.8), R3(0, sg));
            } });
          }
          return l;
        };
        const base = construir(capa(0.035, (i) => cBase.clone().multiplyScalar(0.93 + 0.1 * hz(i, 18))), { desfase: 2, textura: 0.5 }, 3);
        const mojada = construir(capa(0.037, (i) => cMojado.clone().multiplyScalar(0.95 + 0.08 * hz(i, 19))), { desfase: 3, textura: 0.5 }, 3);
        // ---- las figuras: por tramo, el centro (fondo + figura), dos guardas y cuatro esquineras
        const g = Math.min(0.6, Math.max(0.2, 0.14 * W)), ee = Math.max(0.12, Math.min(0.45, 0.22 * Math.min(Lt, W - 2 * g)));
        const span = 0.65, st = (j) => colonial ? 0 : 0.35 * hz(j, 20);
        const vent = (j, e) => colonial ? [(j + VENT[e][0]) / NT, (j + VENT[e][1]) / NT] : [st(j) + span * VENT[e][0], st(j) + span * VENT[e][1]];
        const FONDOS = [vivo(tonos.secundario, 0.42), vivo(tonos.mal, 0.4), vivo(tonos.bien, 0.32), vivo(tonos.mal.clone().lerp(tonos.secundario, 0.55), 0.36)];
        const colTramo = (j, k) => PAL[(j * 3 + k + Math.floor(hz(j, 21) * PAL.length)) % PAL.length];
        const fondoDe = (j) => FONDOS[(j + Math.floor(hz(1, 22) * 4)) % FONDOS.length];
        const MOTIVOS = ["flor", "cruz", "paloma", "estrella", "ramo"];
        const motivo = (j) => MOTIVOS[(j + Math.floor(hz(2, 23) * 5)) % MOTIVOS.length];
        const H1 = 0.05, H2 = 0.06, H3 = 0.07, H4 = 0.08;
        // dibuja la figura `m` en (cu, cv) de tamaño s (≈ diámetro), a lo largo de u
        const figura = (acc, m, cu, cv, s, c1, c2, c3) => {
          const R = s / 2;
          if (m === "flor") {
            for (let i = 0; i < 8; i++) { const a = TAU * i / 8; elip(acc, cu + 0.55 * R * Math.cos(a), cv + 0.55 * R * Math.sin(a), 0.4 * R, 0.17 * R, a, H2, i % 2 ? c1 : c2, 12); }
            elip(acc, cu, cv, 0.22 * R, 0.22 * R, 0, H3, c3, 16);
            for (let i = 0; i < 16; i++) { const a = TAU * (i + 0.5) / 16; elip(acc, cu + 0.93 * R * Math.cos(a), cv + 0.93 * R * Math.sin(a), 0.06 * R, 0.06 * R, 0, H2, c3, 6); }
          } else if (m === "cruz") {
            anillo(acc, cu, cv, 0.78 * R, 0.88 * R, H2, c2, 36);
            for (let i = 0; i < 12; i++) { const a = TAU * (i + 0.5) / 12, b = 0.07; poli(acc, cu + 0.5 * R * Math.cos(a), cv + 0.5 * R * Math.sin(a), [[cu + 0.3 * R * Math.cos(a - b), cv + 0.3 * R * Math.sin(a - b)], [cu + 0.74 * R * Math.cos(a), cv + 0.74 * R * Math.sin(a)], [cu + 0.3 * R * Math.cos(a + b), cv + 0.3 * R * Math.sin(a + b)]], H2, c3); }
            rect(acc, cu, cv, 0.8 * R, 0.1 * R, 0, H3, c1); rect(acc, cu + 0.22 * R, cv, 0.1 * R, 0.5 * R, 0, H3, c1);
          } else if (m === "paloma") {
            elip(acc, cu, cv, 0.75 * R, 0.75 * R, 0, H2 - 0.004, c3, 24);
            elip(acc, cu, cv, 0.42 * R, 0.13 * R, 0, H3, c1, 14);
            elip(acc, cu + 0.45 * R, cv, 0.11 * R, 0.1 * R, 0, H3, c1, 10);
            poli(acc, cu + 0.52 * R, cv, [[cu + 0.5 * R, cv - 0.04 * R], [cu + 0.66 * R, cv], [cu + 0.5 * R, cv + 0.04 * R]], H4, c2);
            for (const sg of [1, -1]) poli(acc, cu - 0.05 * R, cv + sg * 0.3 * R, [[cu + 0.2 * R, cv + sg * 0.08 * R], [cu - 0.1 * R, cv + sg * 0.72 * R], [cu - 0.35 * R, cv + sg * 0.62 * R], [cu - 0.2 * R, cv + sg * 0.08 * R]], H3 + 0.002, c2);
            poli(acc, cu - 0.55 * R, cv, [[cu - 0.35 * R, cv], [cu - 0.72 * R, cv - 0.2 * R], [cu - 0.72 * R, cv + 0.2 * R]], H3, c1);
          } else if (m === "estrella") {
            const pts = (r0, r1, n, a0) => { const P = []; for (let i = 0; i < 2 * n; i++) { const a = a0 + Math.PI * i / n, rr = i % 2 ? r1 : r0; P.push([cu + rr * Math.cos(a), cv + rr * Math.sin(a)]); } return P; };
            poli(acc, cu, cv, pts(0.95 * R, 0.45 * R, 8, 0), H2, c1);
            poli(acc, cu, cv, pts(0.6 * R, 0.3 * R, 8, Math.PI / 8), H3, c2);
            elip(acc, cu, cv, 0.18 * R, 0.18 * R, 0, H4, c3, 14);
          } else {                                                   // ramo: hojas en abanico, tallos y tres flores
            for (let i = 0; i < 5; i++) { const a = -0.9 + 0.45 * i; elip(acc, cu + 0.1 * R + 0.45 * R * Math.cos(a), cv + 0.45 * R * Math.sin(a), 0.36 * R, 0.12 * R, a, H2, i % 2 ? c2 : c2.clone().multiplyScalar(0.8), 12); }
            for (let i = 0; i < 3; i++) rect(acc, cu - 0.4 * R, cv + (i - 1) * 0.08 * R, 0.3 * R, 0.025 * R, (i - 1) * 0.15, H2, c2.clone().multiplyScalar(0.7));
            for (let i = 0; i < 3; i++) { const a = -0.6 + 0.6 * i; elip(acc, cu + 0.55 * R * Math.cos(a), cv + 0.62 * R * Math.sin(a), 0.16 * R, 0.16 * R, 0, H3, i === 1 ? c1 : c3, 12); elip(acc, cu + 0.55 * R * Math.cos(a), cv + 0.62 * R * Math.sin(a), 0.06 * R, 0.06 * R, 0, H4, c3.clone().lerp(c1, 0.5), 8); }
          }
        };
        const lFig = [], tramos = [];
        for (let j = 0; j < NT; j++) {
          const u0 = j * Lt, u1 = (j + 1) * Lt, cu = (u0 + u1) / 2, d = det(cu), c1 = colTramo(j, 0), c2 = colTramo(j, 1), c3 = colTramo(j, 2), cf = fondoDe(j);
          const iu0 = u0 + 0.06, iu1 = u1 - 0.06, iv = W / 2 - g;
          const s = Math.max(0.3, Math.min(iu1 - iu0, 2 * iv) * 0.82);
          const vt = (e) => vent(j, e), thr = (e) => { const [a, b] = vt(e); return a + 0.5 * (b - a); };
          tramos.push({ j, u0, u1, cu, s, iv, iu0, iu1, c1, c2, c3 });
          lFig.push({ thr: thr(0), gen: (acc) => {                    // el centro: el fondo y la figura
            plano(acc, iu0, iu1, -iv, iv, H1, cf);
            if (d) { figura(acc, motivo(j), cu, 0, s, c1, c2, c3); }
            else elip(acc, cu, 0, s * 0.38, s * 0.38, 0, H2, c1, 6);
          } });
          for (const [e, sg] of [[1, 1], [2, -1]]) lFig.push({ thr: thr(e), gen: (acc) => {   // las guardas: banda y su greca
            const v0 = sg > 0 ? W / 2 - g : -W / 2, v1 = sg > 0 ? W / 2 : -W / 2 + g;
            plano(acc, u0, u1, v0, v1, H1 + 0.002, c3.clone().lerp(cf, 0.25));
            if (d) {
              const n = Math.max(2, Math.round((u1 - u0) / (g * 1.1)));
              for (let i = 0; i < n; i++) {
                const a0 = u0 + (u1 - u0) * i / n, a1 = u0 + (u1 - u0) * (i + 1) / n, vm = (v0 + v1) / 2;
                poli(acc, (a0 + a1) / 2, vm, [[a0 + 0.04, v0 + 0.05], [(a0 + a1) / 2, v1 - 0.05], [a1 - 0.04, v0 + 0.05]], H2, i % 2 ? c1 : c2);
                elip(acc, a0, vm, g * 0.12, g * 0.12, 0, H3, c2.clone().lerp(c1, 0.5), 6);
              }
            }
          } });
          const esq = [[iu0, iv], [iu1, iv], [iu1, -iv], [iu0, -iv]];
          esq.forEach(([eu, ev], k) => lFig.push({ thr: thr(3 + k), gen: (acc) => {   // las esquineras: un cuarto de flor
            if (!d) return;
            const su = eu === iu0 ? 1 : -1, sv = ev > 0 ? -1 : 1, P = [];
            const ang0 = Math.atan2(0, su), ang1 = Math.atan2(sv, 0);
            let da = ang1 - ang0; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            for (let i = 0; i <= 8; i++) { const a = ang0 + da * i / 8, rr = ee * (i % 2 ? 0.7 : 1); P.push([eu + rr * Math.cos(a), ev + rr * Math.sin(a)]); }
            P.push([eu, ev]);
            poli(acc, eu + su * ee * 0.35, ev + sv * ee * 0.35, P, H3, c2);
            elip(acc, eu + su * ee * 0.32, ev + sv * ee * 0.32, ee * 0.18, ee * 0.18, 0, H4, c1, 8);
          } }));
        }
        const figs = construir(ordenar(lFig), { desfase: 4 }, 3);
        // ---- deshecha: lo pisado y revuelto (cubre la alfombra; se riega un poco a los lados)
        const lDes = [];
        const cMezcla = PAL.reduce((a, c) => a.add(c), new THREE.Color(0, 0, 0)).multiplyScalar(1 / PAL.length).lerp(cBase, 0.35).multiplyScalar(0.7);
        for (let u = 0, i = 0; u < L; u += SEG, i++) {
          const u1 = Math.min(L, u + SEG), d = det(u);
          lDes.push({ thr: fU(u1), gen: (acc) => {
            plano(acc, u, u1, -W / 2 - 0.15 * hz(i, 24), W / 2 + 0.15 * hz(i, 25), 0.09, cMezcla.clone().multiplyScalar(0.85 + 0.25 * hz(i, 26)));
            if (d) for (let k = 0; k < 6; k++) {
              const pu = u + SEG * hz(i * 7 + k, 27), pv = (hz(i * 7 + k, 28) - 0.5) * (W + 0.6), c = PAL[Math.floor(hz(i * 7 + k, 29) * PAL.length)].clone().lerp(cMezcla, 0.45);
              elip(acc, pu, pv, 0.12 + 0.3 * hz(i * 7 + k, 30), 0.08 + 0.18 * hz(i * 7 + k, 31), hz(i * 7 + k, 32) * 3, 0.094 + 0.002 * k, c, 8);
            }
            if (d) for (let k = 0; k < 3; k++) {                       // huellas (pisadas): manchas largas y oscuras
              const pu = u + SEG * hz(i * 5 + k, 33), pv = (hz(i * 5 + k, 34) - 0.5) * W * 0.8;
              elip(acc, pu, pv, 0.14, 0.055, 0.1 * (hz(i * 5 + k, 35) - 0.5), 0.108, cMezcla.clone().multiplyScalar(0.55), 8);
            }
          } });
        }
        const des = construir(lDes, { desfase: 6 }, 3);

        // ================= los moldes que se mueven (un juego por cuadrilla de cerca) y el andamio de tablón
        const T3 = (u, h, v) => [u * M, h * M, -v * M];
        const geoMolde = (lu, lv, hu, hv) => {                      // un cartón lu × lv con un hueco hu × hv, sus agarraderas
          const a = malla.nueva(), t = 0.02;
          const cajaL = (u0, u1, v0, v1, h0, h1, col) => {
            const P = (u, h, v) => T3(u, h, v);
            cara(a, [P(u0, h1, v0), P(u1, h1, v0), P(u1, h1, v1), P(u0, h1, v1)], col, UP);
            cara(a, [P(u0, h0, v0), P(u1, h0, v0), P(u1, h1, v0), P(u0, h1, v0)], col.clone().multiplyScalar(0.8), [0, 0, 1]);
            cara(a, [P(u0, h0, v1), P(u1, h0, v1), P(u1, h1, v1), P(u0, h1, v1)], col.clone().multiplyScalar(0.8), [0, 0, -1]);
            cara(a, [P(u0, h0, v0), P(u0, h0, v1), P(u0, h1, v1), P(u0, h1, v0)], col.clone().multiplyScalar(0.85), [-1, 0, 0]);
            cara(a, [P(u1, h0, v0), P(u1, h0, v1), P(u1, h1, v1), P(u1, h1, v0)], col.clone().multiplyScalar(0.85), [1, 0, 0]);
          };
          cajaL(-lu / 2, lu / 2, hv / 2, lv / 2, 0, t, cCarton);
          cajaL(-lu / 2, lu / 2, -lv / 2, -hv / 2, 0, t, cCarton);
          cajaL(-lu / 2, -hu / 2, -hv / 2, hv / 2, 0, t, cCarton);
          cajaL(hu / 2, lu / 2, -hv / 2, hv / 2, 0, t, cCarton);
          for (const su of [-1, 1]) cajaL(su * lu / 2 - 0.04, su * lu / 2 + 0.04, -0.06, 0.06, t, t + 0.06, cMadera);   // agarraderas
          return a;
        };
        const nPool = colonial ? 1 : Math.min(8, grupos.filter((G) => det((G.j + 0.5) * Lt)).length);
        const gMol = (e, tr) => e === 0 ? [tr.s * 1.15, 2 * tr.iv - 0.05, tr.s * 1.0, tr.s * 1.0] : e <= 2 ? [Lt - 0.04, g + 0.16, Lt - 0.2, g - 0.06] : [ee * 2.1, ee * 2.1, ee * 1.6, ee * 1.6];
        const pool = [];
        const tr0 = tramos[Math.min(jC, tramos.length - 1)];
        for (let k = 0; k < nPool; k++) {
          const ms = [0, 1, 3].map((e) => { const dims = gMol(e, tr0); const m = malla2(geoMolde(...dims), { sombra: 0.6 }, 5); m.visible = false; return m; });
          pool.push({ ms, j: colonial ? -1 : grupos.filter((G) => det((G.j + 0.5) * Lt))[k].j });
        }
        // el andamio: un tablón atravesado sobre dos tacos (colonial), del lado de lo ya hecho
        const andamio = (() => {
          const a = malla.nueva(), lw = W + 1.4;
          const P = (u, h, v) => T3(u, h, v);
          const cajaL = (u0, u1, v0, v1, h0, h1, col) => {
            cara(a, [P(u0, h1, v0), P(u1, h1, v0), P(u1, h1, v1), P(u0, h1, v1)], col, UP);
            cara(a, [P(u0, h0, v0), P(u1, h0, v0), P(u1, h1, v0), P(u0, h1, v0)], col.clone().multiplyScalar(0.8), [0, 0, 1]);
            cara(a, [P(u0, h0, v1), P(u1, h0, v1), P(u1, h1, v1), P(u0, h1, v1)], col.clone().multiplyScalar(0.8), [0, 0, -1]);
            cara(a, [P(u0, h0, v0), P(u0, h0, v1), P(u0, h1, v1), P(u0, h1, v0)], col.clone().multiplyScalar(0.85), [-1, 0, 0]);
            cara(a, [P(u1, h0, v0), P(u1, h0, v1), P(u1, h1, v1), P(u1, h1, v0)], col.clone().multiplyScalar(0.85), [1, 0, 0]);
          };
          cajaL(-0.16, 0.16, -lw / 2, lw / 2, 0.16, 0.21, cTabla);
          for (const sv of [-1, 1]) cajaL(-0.2, 0.2, sv * lw / 2 - 0.25 * sv - 0.12, sv * lw / 2 - 0.25 * sv + 0.12, 0, 0.16, cMadera.clone().lerp(cBanq, 0.4));
          const m = malla2(a, {}, 5); m.visible = false; return m;
        })();
        // el polvo de color del cernidor y las gotas de la cubeta: puntos que caen (función pura de t)
        const NPP = 36, nPts = (nPool + 1) * NPP;
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(nPts * 3), colP = new Float32Array(nPts * 3), alP = new Float32Array(nPts);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aC", new THREE.BufferAttribute(colP, 3)); gP.setAttribute("aA", new THREE.BufferAttribute(alP, 1));
        const uPx = { value: 1 };
        const mPts = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 0.05 * M } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx, uTam; attribute vec3 aC; attribute float aA; varying vec3 vC; varying float vA; void main(){ vC = aC; vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.0 ? clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 9.0) : 0.0; }",
          fragmentShader: SRGB + "varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA <= 0.0) discard; gl_FragColor = vec4(srgb(vC), vA * (1.0 - r * r * 0.5)); }" });
        const pts = new THREE.Points(gP, mPts); pts.frustumCulled = false; pts.renderOrder = 7; scene.add(pts);

        // ================= la gente
        const B = (l, h, w, x, y, z) => new THREE.BoxGeometry(l, h, w).translate(x, y + h / 2, z);
        const cernidor = [{ geo: new THREE.CylinderGeometry(0.2, 0.2, 0.07, 16, 1, true).translate(0.48, 0.98, 0), color: cMadera.clone(), grupo: "torso" },
          { geo: new THREE.CylinderGeometry(0.195, 0.195, 0.005, 16).translate(0.48, 0.96, 0), color: cHierro.clone().lerp(cCarton, 0.5), grupo: "torso" }];
        const cubeta = [{ geo: new THREE.CylinderGeometry(0.15, 0.12, 0.26, 14).translate(0.38, 0.9, 0.12), color: cCubeta.clone(), grupo: "torso" },
          { geo: new THREE.CylinderGeometry(0.135, 0.135, 0.01, 14).translate(0.38, 1.02, 0.12), color: cAgua.clone(), grupo: "torso" }];
        const gorra = [{ geo: new THREE.CylinderGeometry(0.14, 0.145, 0.08, 14).translate(0, 1.71, 0), color: cHierro.clone().lerp(tonos.secundario, 0.3), grupo: "cabeza" },
          { geo: B(0.13, 0.016, 0.2, 0.15, 1.68, 0), color: cHierro.clone().lerp(tonos.secundario, 0.3), grupo: "cabeza" }];
        const cUnif = tonos.secundario.clone().lerp(tonos.asfalto, 0.45);
        const gente = [];                                             // {fl, i, rol, j, k, est}
        const cuenta = { gen: 0, muj: 0, cern: 0, roc: 0 };
        const nuevo = (fl, rol, extra) => { const q = Object.assign({ fl, i: cuenta[fl]++, rol, est: { u: 0, v: 0, du: 1, dv: 0, pose: "de_pie", vel: 0, k: 0 } }, extra); gente.push(q); return q; };
        const tipoDe = (n) => (hz(n, 36) < fM ? "muj" : "gen");
        if (colonial) {
          const roles = ["molde", "cernidor", "rociador", "andamio", "andamio", "lleva", "sacos", "dirige", "sacos", "andamio"];
          for (let n = 0; n < NP; n++) {
            const rol = n < roles.length ? roles[n] : "mira";
            nuevo(rol === "cernidor" ? "cern" : rol === "rociador" ? "roc" : tipoDe(n), rol, { n });
          }
        } else {
          let n = 0;
          for (const G of grupos) for (let k = 0; k < G.n; k++, n++) nuevo(k === 1 ? "cern" : tipoDe(n), "grupo", { j: G.j, k, n });
          if (NP) nuevo("roc", "rociador", { n: n + 1 });
        }
        const NA = clamp(p.agentes | 0, 0, 8), NL = p.limpieza ? 4 : 0;
        const semF = (k) => ((p.semilla | 0) * 11 + np * 5 + k) % 997;
        const flota = (tipo, n, op) => n ? ctx.flota(tipo, n, Object.assign({ tamano: 1, orden: 6, pieza: p.id }, op)) : null;
        const FL = {
          gen: flota("persona", cuenta.gen, { semilla: semF(1), pose: (i) => gente.find((q) => q.fl === "gen" && q.i === i).est.pose }),
          muj: flota("mujer", cuenta.muj, { semilla: semF(2), pose: (i) => gente.find((q) => q.fl === "muj" && q.i === i).est.pose }),
          cern: flota("persona", cuenta.cern, { semilla: semF(3), pose: (i) => gente.find((q) => q.fl === "cern" && q.i === i).est.pose, adjuntos: cernidor }),
          roc: flota("persona", cuenta.roc, { semilla: semF(4), pose: (i) => gente.find((q) => q.fl === "roc" && q.i === i).est.pose, adjuntos: cubeta }),
        };
        // la pose de cada quien por índice (más rápido que buscar): se rellena en `en`
        for (const k of Object.keys(FL)) { const arr = gente.filter((q) => q.fl === k); if (FL[k]) FL[k]._arr = arr; }
        const agPose = new Array(Math.max(1, NA)).fill("de_pie"), limPose = new Array(Math.max(1, NL)).fill("rastrillar");
        const fAg = flota("persona", NA, { semilla: semF(5), pose: (i) => agPose[i], color: () => cUnif.clone(), adjuntos: gorra });
        const fLim = flota("persona", NL, { semilla: semF(6), pose: (i) => limPose[i] });

        // los valores por defecto de cada fase (de `fase_inicial` y `avance`)
        const fi = Math.max(0, FASES.indexOf(p.fase_inicial)), av = clamp(+p.avance || 0, 0, 1);
        const defecto = { marcar: fi > 0 ? 1 : av, base: fi > 1 ? 1 : fi === 1 ? av : 0, rociar: fi > 2 ? 1 : fi === 2 ? av : 0,
          moldes: fi > 3 ? 1 : fi === 3 ? av : 0, deshacer: fi === 5 ? (av > 0 ? av : 1) : 0 };
        const S = { id: p.id, p, M, W, L, T, Lt, NT, uC, W2, D2, E, mats, colonial, marca, bolsas, base, mojada, figs, des, tramos, pool, andamio, gMol,
          cuantos, rango, vent, gente, FL, fAg, fLim, agPose, limPose, NA, NL, defecto, grupos, posP, colP, alP, gP, NPP, uPx, uSac, vSac, vB, g, ee, cAgua };
        MAQ.CALLEALFOMBRA.piezas[p.id] = { L, W, Lt, NT, uC, W2, fases: () => S.f || null };
        return S;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const lee = (id, nombre, defecto) => {
        const escrita = ctx.faseEscrita ? ctx.faseEscrita(id, nombre) : false, f = ctx.fase ? ctx.fase(id, nombre) : 0;
        return clamp(escrita || f > 0 ? f : defecto, 0, 1);
      };
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        // las fases (la de después que ya empezó completa las de antes)
        let dh = lee(s.id, "deshacer", s.defecto.deshacer), md = lee(s.id, "moldes", s.defecto.moldes), rc = lee(s.id, "rociar", s.defecto.rociar);
        let bs = lee(s.id, "base", s.defecto.base), mk = lee(s.id, "marcar", s.defecto.marcar);
        if (dh > 0) md = 1; if (md > 0) rc = 1; if (rc > 0) bs = 1; if (bs > 0) mk = 1;
        s.f = { marcar: mk, base: bs, rociar: rc, moldes: md, deshacer: dh };
        const L = s.L, W = s.W, fin = md >= 1;
        // marcar: la tiza siempre queda (bajo la base); tablones e hilo se van al terminar
        s.rango(s.marca, 0, s.cuantos(s.marca, mk));
        s.marca.mesh.visible = mk > 0 && !fin;
        s.bolsas.mesh.visible = mk > 0 && bs < 1;
        s.rango(s.bolsas, s.cuantos(s.bolsas, bs), s.cuantos(s.bolsas, mk));
        s.rango(s.base, 0, s.cuantos(s.base, bs)); s.base.mesh.visible = bs > 0;
        s.rango(s.mojada, 0, s.cuantos(s.mojada, rc)); s.mojada.mesh.visible = rc > 0;
        s.rango(s.figs, 0, s.cuantos(s.figs, md)); s.figs.mesh.visible = md > 0;
        s.rango(s.des, 0, s.cuantos(s.des, dh)); s.des.mesh.visible = dh > 0;
        // ---- los moldes: el elemento activo de cada cuadrilla y su s (0–1): baja · relleno · sube
        const activo = (j, f) => {
          for (let e = 0; e < 7; e++) { const [a, b2] = s.vent(j, e); if (f >= a && f < b2) return { e, sl: (f - a) / (b2 - a) }; }
          return null;
        };
        let npts = 0;
        const P3 = s.posP, C3 = s.colP, A1 = s.alP;
        const punto = (x, y, z, c, a) => { if (npts >= A1.length) return; P3[npts * 3] = x; P3[npts * 3 + 1] = y; P3[npts * 3 + 2] = z; C3[npts * 3] = c.r; C3[npts * 3 + 1] = c.g; C3[npts * 3 + 2] = c.b; A1[npts] = a; npts++; };
        const actMol = [];                                            // por cuadrilla: {tr, e, sl, u, v}
        s.pool.forEach((P, k) => {
          for (const m of P.ms) m.visible = false;
          if (md <= 0 || md >= 1 || dh > 0) return;
          const j = s.colonial ? clamp(Math.floor(md * s.NT), 0, s.NT - 1) : P.j, tr = s.tramos[j];
          const A = activo(j, md); if (!A) return;
          const { e, sl } = A, ii = e === 0 ? 0 : e <= 2 ? 1 : 2, m = P.ms[ii];
          let u = tr.cu, v = 0;
          if (e === 1) v = W / 2 - s.g / 2; else if (e === 2) v = -(W / 2 - s.g / 2);
          else if (e >= 3) { const q = [[tr.iu0, tr.iv], [tr.iu1, tr.iv], [tr.iu1, -tr.iv], [tr.iu0, -tr.iv]][e - 3]; u = q[0] + (q[0] === tr.iu0 ? 1 : -1) * s.ee * 0.35; v = q[1] + (q[1] > 0 ? -1 : 1) * s.ee * 0.35; }
          // la altura y la inclinación: baja (0–0.28), quieto con el relleno (0.28–0.72), sube y se aparta (0.72–1)
          const baja = s3((sl) / 0.28), sube = s3((sl - 0.72) / 0.28);
          const h = 0.11 + 0.7 * (1 - baja) + 0.9 * sube;
          const [x, y] = s.W2(u, v), r = Math.atan2(s.D2(1, 0)[1], s.D2(1, 0)[0]);
          m.visible = true;
          m.position.set(x, ctx.suelo(x, y) + h * s.M, -y);
          m.rotation.set(0, r, 0);
          m.rotateX(0.25 * sube * (k % 2 ? 1 : -1) + 0.1 * (1 - baja));
          // el tamaño del molde de este tramo (el pool se armó con el del centro)
          const t0 = s.tramos[Math.min(s.T.jC, s.tramos.length - 1)], d0 = s.gMol(e, t0), d1 = s.gMol(e, tr);
          m.scale.set(d1[0] / d0[0], 1, d1[1] / d0[1]);
          actMol.push({ tr, e, sl, u, v });
          // el polvo de color que cae del cernidor durante el relleno
          if (sl > 0.28 && sl < 0.62) {
            const c = e === 0 ? tr.c1 : e <= 2 ? tr.c3 : tr.c2, base = k * s.NPP;
            for (let i = 0; i < s.NPP; i++) {
              const ph = ((t * 1.3 + ctx.hash(base + i, 40)) % 1), rr = 0.18 * Math.sqrt(ctx.hash(base + i, 41)), a = 6.283 * ctx.hash(base + i, 42);
              const [px, py] = s.W2(u + (e === 0 ? -0.6 : 0) + rr * Math.cos(a), v + (e === 0 ? (v >= 0 ? -1 : 1) * 0 : 0) + rr * Math.sin(a) - (e === 0 ? 0 : 0));
              punto(px, ctx.suelo(px, py) + (0.85 - 0.75 * ph) * s.M, -py, c, 0.85);
            }
          }
        });
        // ---- el andamio (colonial, durante los moldes): un tablón del lado de lo ya hecho
        if (s.colonial && md > 0 && md < 1 && dh === 0) {
          const j = clamp(Math.floor(md * s.NT), 0, s.NT - 1), tr = s.tramos[j], u = tr.u0 - 0.3;
          const [x, y] = s.W2(Math.max(-0.4, u), 0), r = Math.atan2(s.D2(1, 0)[1], s.D2(1, 0)[0]);
          s.andamio.visible = true; s.andamio.position.set(x, ctx.suelo(x, y), -y); s.andamio.rotation.set(0, r, 0);
        } else s.andamio.visible = false;
        // ---- rociar: quien camina con la cubeta y las gotas que caen delante
        const uRoc = rc * L;
        // ---- la gente
        const ciclo = (q, per) => ((t / per + q * 0.37) % 1 + 1) % 1;
        const mol = actMol[0];
        const enCurb = (q, sg) => { const n = q.n || 0, uu = s.uC - 6 + 12 * ctx.hash(n, 50) + (s.colonial ? 0 : 20 * (ctx.hash(n, 51) - 0.5)); return { u: uu, v: sg * (s.vB - 0.35 - 0.3 * ctx.hash(n, 52)), du: 0, dv: -sg }; };
        for (const q of s.gente) {
          const e = q.est, n = q.n || 0, sg = n % 2 ? 1 : -1;
          let o = null;
          if (dh > 0) {                                              // deshecha: miran desde la orilla, lejos del frente
            o = enCurb(q, sg); o.pose = n % 3 ? "de_pie" : "hablar"; o.vel = 0;
          } else if (fin) {                                          // terminada: la miran
            o = enCurb(q, sg); o.pose = n % 4 === 1 ? "gesticular" : n % 3 ? "de_pie" : "hablar"; o.vel = 0;
          } else if (q.rol === "rociador") {
            if (rc > 0 && rc < 1) { o = { u: uRoc + 0.4, v: -(W / 2 + 0.45), du: 1, dv: 0, pose: "caminar", vel: 0.5 }; }
            else o = { u: s.uSac - 1.2, v: s.vB - 0.45, du: 0, dv: -1, pose: "de_pie", vel: 0 };
          } else if (q.rol === "grupo") {
            const tr = s.tramos[q.j], hecho = md >= 1 || (md > 0 && !activo(q.j, md) && md >= s.vent(q.j, 6)[1]);
            const ladoK = [1, -1, -1, 1][q.k % 4], du0 = [-0.3, 0.2, -0.5, 0.6][q.k % 4];
            if (hecho) o = { u: tr.cu + du0, v: ladoK * (W / 2 + 1.1), du: 0, dv: -ladoK, pose: q.k % 2 ? "hablar" : "de_pie", vel: 0 };
            else if (q.k === 1) o = { u: tr.cu - 0.5, v: ladoK * (W / 2 + 0.5), du: 0, dv: -ladoK, pose: { nombre: "clasificar", mesa: 0.55 }, vel: 0 };
            else if (q.k === 3) o = { u: tr.cu + du0, v: ladoK * (W / 2 + 0.9), du: -0.4, dv: -ladoK, pose: "gesticular", vel: 0 };
            else o = { u: tr.cu + du0, v: ladoK * (W / 2 + 0.38), du: 0, dv: -ladoK, pose: { nombre: "cuclillas", alto: 0.12 }, vel: 0 };
          } else {
            // colonial, trabajando
            const etapa = mk < 1 ? "marcar" : bs < 1 ? "base" : rc < 1 ? "rociar" : "moldes";
            const fr = etapa === "marcar" ? mk * L : etapa === "base" ? bs * L : uRoc;
            const uA = mol ? mol.u : s.uC, vA = mol ? mol.v : 0, ladoA = vA >= 0 ? 1 : -1;
            if (q.rol === "molde") {
              if (etapa === "moldes") o = { u: uA + 0.15, v: ladoA * (W / 2 + 0.4), du: 0, dv: -ladoA, pose: { nombre: "cuclillas", alto: 0.14 }, vel: 0 };
              else o = { u: fr + 0.3, v: W / 2 + 0.25, du: -1, dv: 0, pose: { nombre: "cuclillas", alto: 0.08 }, vel: 0 };
            } else if (q.rol === "cernidor") {
              if (etapa === "moldes") o = { u: uA - 0.6, v: -ladoA * (W / 2 + 0.55), du: 0.3, dv: ladoA, pose: { nombre: "clasificar", mesa: 0.55 }, vel: 0 };
              else if (etapa === "base") o = { u: fr + 0.4, v: -(W / 2 + 0.5), du: -0.3, dv: 1, pose: { nombre: "clasificar", mesa: 0.5 }, vel: 0 };
              else o = { u: s.uSac + 0.6, v: s.vB - 0.5, du: 0, dv: -1, pose: "de_pie", vel: 0 };
            } else if (q.rol === "andamio") {
              const jA = clamp(Math.floor(md * s.NT), 0, s.NT - 1), ua = s.tramos[jA].u0 - 0.3, kk = s.gente.filter((z) => z.rol === "andamio").indexOf(q);
              if (etapa === "moldes") o = { u: Math.max(-0.4, ua), v: [0.7, -0.6, 0.05][kk % 3] * (W / 2), du: 1, dv: 0, pose: { nombre: "cuclillas", alto: 0.05 }, vel: 0 };
              else if (etapa === "base") o = { u: fr - 0.6 - 0.8 * kk, v: (kk % 2 ? 1 : -1) * (W / 2 + 0.4), du: 0, dv: kk % 2 ? -1 : 1, pose: { nombre: "cuclillas", alto: 0.1 }, vel: 0 };
              else o = { u: s.uSac - 2.5 - kk, v: s.vB - 0.5, du: 0, dv: -1, pose: "hablar", vel: 0 };
            } else if (q.rol === "lleva") {                         // lleva la palangana de los sacos al molde y vuelve
              const A0 = [s.uSac - 1.0, s.vB - 0.5], B0 = [uA + 1.0, ladoA * (W / 2 + 0.7)];
              const Ld = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]) || 1, vel = 0.7, per = 2 * Ld / vel + 5, c = ciclo(n, per) * per, ida = Ld / vel;
              let f, sgn, quieto = false;
              if (c < ida) { f = c / ida; sgn = 1; } else if (c < ida + 2.5) { f = 1; sgn = 1; quieto = true; } else if (c < 2 * ida + 2.5) { f = 1 - (c - ida - 2.5) / ida; sgn = -1; } else { f = 0; sgn = -1; quieto = true; }
              o = { u: A0[0] + (B0[0] - A0[0]) * f, v: A0[1] + (B0[1] - A0[1]) * f, du: (B0[0] - A0[0]) * sgn, dv: (B0[1] - A0[1]) * sgn, pose: quieto ? "de_pie" : "caminar", vel: quieto ? 0 : vel };
            } else if (q.rol === "sacos") {
              o = { u: s.uSac - 0.4 + 0.9 * (n % 3), v: s.vB - 0.55, du: 0, dv: 1, pose: { nombre: "cuclillas", alto: 0.3 }, vel: 0 };
            } else if (q.rol === "dirige") {
              o = { u: uA - 1.6, v: (W / 2 + 1.1) * (vA >= 0 ? -1 : 1), du: 1, dv: vA >= 0 ? 1 : -1, pose: "gesticular", vel: 0 };
            } else o = enCurb(q, sg), o.pose = "de_pie", o.vel = 0;
          }
          Object.assign(e, o);
        }
        for (const k of Object.keys(s.FL)) {
          const fl = s.FL[k]; if (!fl) continue;
          fl._arr.forEach((q, i) => { const e = q.est, [x, y] = s.W2(e.u, e.v), [dx, dy] = s.D2(e.du, e.dv), l = Math.hypot(dx, dy) || 1; fl.poner(i, x, y, dx / l, dy / l, 1, 0, e.vel); });
          fl.listo();
        }
        // las gotas del rociado, delante de quien camina
        if (rc > 0 && rc < 1 && dh === 0) {
          const base = s.pool.length * s.NPP;
          for (let i = 0; i < s.NPP; i++) {
            const ph = ((t * 1.6 + ctx.hash(base + i, 43)) % 1), du = 0.5 + 1.0 * ctx.hash(base + i, 44), dv = (ctx.hash(base + i, 45)) * (W * 0.7);
            const [px, py] = s.W2(uRoc + 0.6 + du * ph, -(W / 2 + 0.1) + dv * ph);
            punto(px, ctx.suelo(px, py) + (0.95 - 0.9 * ph * ph + 0.25 * ph) * s.M, -py, s.cAgua, 0.7);
          }
        }
        for (let i = npts; i < s.alP.length; i++) s.alP[i] = 0;
        s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aC.needsUpdate = true; s.gP.attributes.aA.needsUpdate = true;
        // los agentes de tránsito (en el inicio y a lo largo de la orilla) y la cuadrilla que barre (deshacer)
        if (s.fAg) {
          for (let i = 0; i < s.NA; i++) {
            const sg = i % 2 ? 1 : -1, u = i < 2 ? -3 - 1.2 * i : Math.min(L, 12 + 25 * (i - 2)), v = i < 2 ? sg * 2.2 * (W / 2 + 1) : sg * (s.vB - 0.6);
            const [x, y] = s.W2(u, v), [dx, dy] = s.D2(i < 2 ? -1 : 0, i < 2 ? 0 : -sg);
            s.agPose[i] = i % 3 === 2 ? "gesticular" : "de_pie";
            s.fAg.poner(i, x, y, dx, dy, 1, 0, 0);
          }
          s.fAg.listo();
        }
        if (s.fLim) {
          for (let i = 0; i < s.NL; i++) {
            const vis = dh > 0 && dh < 1, u = dh * L - 2.5 - 1.3 * i, v = (i % 2 ? 1 : -1) * (0.3 + 0.5 * i) * W / 3;
            const [x, y] = s.W2(Math.max(-1, u), v), [dx, dy] = s.D2(1, 0);
            s.fLim.poner(i, x, y, dx, dy, vis ? 1 : 0, 0, vis ? 0.4 : 0);
          }
          s.fLim.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
