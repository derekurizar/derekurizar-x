// Pieza «evacuacionbus» (ficha: evacuacionbus.json; reglas: scripts/maqueta_tipos/evacuacionbus.py): una EVACUACIÓN
// PREVENTIVA genérica junto a una aldea, en METROS × `tamano_gente` (la escena entera: gente, buses y pickups juntos, para que
// se lea de lejos), centrada en `lugar` (la puerta del primer bus) y orientada por `rumbo` (u: hacia donde miran los buses;
// v: a su izquierda; la fila y la explanada quedan a la DERECHA, v < 0).
// - LA CARRETERA (con `calle`): calzada de 7.2 m con su línea de orilla y su hombro de grava; los buses detenidos en el
//   carril derecho, uno tras otro (`buses`), con la puerta abierta: el vano se ve oscuro de día y ENCENDIDO de noche, con su
//   charco de luz en el suelo; las ventanas del bus se encienden de noche (lo hace el objeto `buspasajeros`).
// - LA FILA: `familias` familias (2–4 cada una, por la semilla: una mujer con su mochila y a veces su niño, un hombre con
//   mochila o costal, niños y alguna abuela), una fila por bus, desde la explanada hasta el escalón; cada ~2.6 s la de
//   adelante sube y entra, y la fila da un paso (de su pie, sin empujones). Quien sube vuelve a la cola desde la oscuridad:
//   la fila no se vacía ni cuenta a nadie. Ilustrativa, ninguna cifra.
// - LOS RESCATISTAS (`rescatistas`): el primero de cada bus junto a la puerta, con la linterna, hace señas a la fila; los
//   demás caminan a lo largo de la fila alumbrando el suelo. EL PILOTO de cada bus, de pie junto al frente, hablando.
// - LOS PICKUPS de rescate (`pickups`), 4x4 de cabina doble y palangana, detenidos delante de los buses (sin barra de luces,
//   sin rótulos: ninguna fuente las describe).
// - LA EXPLANADA de tierra con la huella de la fila, bultos en el suelo junto a la puerta (costales, cajas amarradas, una
//   palangana) y, con `entorno`, casas genéricas de cuerpo simple con techo de lámina (de noche, alguna ventana con luz),
//   árboles y un cerco de postes. Ninguna casa, calle ni pueblo real afirmados.
// - DE NOCHE (ES.noche; todo × `luz`): el vano de la puerta y su charco, el resplandor del costado del bus, los conos de las
//   linternas sobre el suelo (se mueven con quien las lleva), los faros de los pickups y las ventanas de las casas. Sin
//   sirenas, balizas ni alumbrado público.
// Publica MAQ.EVACUACIONBUS: las constantes y piezas[id] = {puerta(b), fila(b, d)} (dónde está la puerta y un punto de la
// fila a d metros del escalón). Seek puro: todo lo que se mueve es función de t. Sin colores escritos (ctx.tonos, ctx.COL).
(function (MAQ) {
  const L_BUS = 11.6, X_PUERTA = 4.95, V_BUS = -1.8, SEP_BUS = 5.0, A_BUS = 2.5, TAU = 2 * Math.PI;
  const FILA = [[0.0, -3.75], [-0.8, -5.5], [-2.6, -8.5], [-3.4, -12.5], [-2.4, -17.0], [-3.6, -22.0], [-5.5, -27.0],
    [-6.0, -33.0], [-4.5, -40.0], [-5.5, -48.0], [-7.0, -58.0], [-8.0, -70.0]];
  const PASO_S = 2.6, MUEVE = 0.55, GAP_FAM = 0.85, GAP_OTRA = 1.7;
  const uBus = (b) => -X_PUERTA - b * (L_BUS + SEP_BUS);
  const fr = (x) => x - Math.floor(x);
  const md = (a, n) => ((a % n) + n) % n;
  // la fila (polilínea relativa a la puerta) y sus largos acumulados
  const FL = [0];
  for (let k = 1; k < FILA.length; k++) FL.push(FL[k - 1] + Math.hypot(FILA[k][0] - FILA[k - 1][0], FILA[k][1] - FILA[k - 1][1]));
  const enFila = (d) => {          // → [du, v, tu, tv]: el punto a d m del escalón y la dirección que se aleja de la puerta
    const dd = Math.max(0, d);
    let k = 1;
    while (k < FILA.length - 1 && FL[k] < dd) k++;
    const A = FILA[k - 1], B = FILA[k], l = FL[k] - FL[k - 1] || 1, f = (dd - FL[k - 1]) / l;
    const tu = (B[0] - A[0]) / l, tv = (B[1] - A[1]) / l;
    return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, tu, tv];
  };
  MAQ.EVACUACIONBUS = { L_BUS, X_PUERTA, V_BUS, SEP_BUS, FILA, PASO_S, uBus, enFila, piezas: {} };

  MAQ.PIEZAS.evacuacionbus = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const cTierraM = lin(COL.tierra_media), cTierraA = lin(COL.tierra_alta), cLuz = lin(COL.luces);
      const cTierra = cTierraM.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.9);
      const cHuella = cTierra.clone().lerp(tonos.arena, 0.35).multiplyScalar(1.05);
      const cPasto = tonos.campo.clone().lerp(tonos.verde, 0.45), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.2);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1 : 0.92), cGrava = tonos.arena.clone().lerp(tonos.asfalto, 0.45);
      const cRaya = tonos.muro.clone().lerp(tonos.techo, 0.3);
      const cMuro = tonos.muro.clone(), cMuro2 = tonos.muro.clone().lerp(tonos.arena, 0.35), cMuro3 = tonos.muro.clone().lerp(cTierraA, 0.25);
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLam = tonos.techo.clone().lerp(tonos.asfalto, 0.3), cLam2 = tonos.techo.clone().lerp(tonos.mal, 0.25).multiplyScalar(0.85);
      const cPuerta = cTierraA.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.8), cVent = tonos.linea.clone().lerp(tonos.agua, 0.2).multiplyScalar(0.7);
      const cVentL = cLuz.clone().multiplyScalar(0.9);
      const cTronco = cTierraA.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.7), cHoja = tonos.verde.clone().multiplyScalar(0.72), cHoja2 = tonos.verde.clone().lerp(cTierraM, 0.25).multiplyScalar(0.8);
      const cPoste = cTierraA.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.72);
      const cSaco = tonos.arena.clone().lerp(cTierraA, 0.3), cCaja = cTierraA.clone().lerp(tonos.arena, 0.55), cCuerda = tonos.arena.clone().lerp(tonos.muro, 0.4);
      const cPal = tonos.secundario.clone().lerp(tonos.muro, 0.2);
      const cLlanta = tonos.linea.clone(), cRin = tonos.muro.clone().lerp(tonos.techo, 0.35), cVidrio = tonos.linea.clone().lerp(tonos.secundario, 0.2).multiplyScalar(0.8);
      const OCT = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const B = (l, h, w, x, y, z) => new THREE.BoxGeometry(l, h, w).translate(x, y + h / 2, z);

      // ---- caras con la luz horneada
      const cara = (acc, P, col, ref) => {
        const [A, Bq, , D] = P, e1 = [Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      // caja en los ejes (a, h, b) de un marco X
      const bx = (acc, X, a0, a1, h0, h1, b0, b1, col, op = {}) => {
        const C = X((a0 + a1) / 2, (h0 + h1) / 2, (b0 + b1) / 2);
        const F = [[[a0, h1, b0], [a1, h1, b0], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a1, h0, b0], [a1, h0, b1], [a0, h0, b1]],
          [[a0, h0, b1], [a1, h0, b1], [a1, h1, b1], [a0, h1, b1]], [[a0, h0, b0], [a0, h0, b1], [a0, h1, b1], [a0, h1, b0]],
          [[a1, h0, b0], [a1, h0, b1], [a1, h1, b1], [a1, h1, b0]], [[a0, h0, b0], [a1, h0, b0], [a1, h1, b0], [a0, h1, b0]]];
        F.forEach((q, k) => {
          if ((k === 0 && op.sinTope) || (k === 1 && !op.fondo)) return;
          const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
          cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
        });
      };
      const tubo = (acc, A, Bp, r, seg, col, tapa) => {
        const d = [Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(Bp, vb), S(Bp, va)], col, o((t0 + t1) / 2));
          if (tapa) { cara(acc, [S(Bp, va), S(Bp, vb), Bp, Bp], tapa, a); cara(acc, [S(A, vb), S(A, va), A, A], tapa, a.map((x) => -x)); }
        }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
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
      const nueva = () => malla.nueva();
      // la puerta abierta del bus: partes colgadas del objeto (sus metros: x adelante, y arriba, z a su derecha)
      const ptsPuerta = (kl) => {
        const vano = noche && kl > 0 ? cLuz.clone().lerp(tonos.medio, 0.12).multiplyScalar(0.95) : tonos.linea.clone().multiplyScalar(0.45);
        const hoja = tonos.linea.clone().lerp(tonos.muro, 0.3);
        const P = [{ geo: B(0.94, 2.34, 0.03, X_PUERTA, 0.44, A_BUS / 2 + 0.05), color: vano, grupo: "caja", luz: noche ? kl : 0 }];
        for (const s of [-1, 1]) P.push({ geo: B(0.04, 2.2, 0.42, X_PUERTA + s * 0.52, 0.5, A_BUS / 2 + 0.24), color: hoja, grupo: "caja" });
        // el pasamanos de la entrada y el piso del escalón, que de noche se alumbra
        P.push({ geo: B(0.04, 1.0, 0.04, X_PUERTA - 0.42, 0.45, A_BUS / 2 + 0.12), color: tonos.muro.clone(), grupo: "caja" });
        P.push({ geo: B(0.9, 0.04, 0.4, X_PUERTA, 0.42, A_BUS / 2 - 0.12), color: noche && kl > 0 ? cLuz.clone().multiplyScalar(0.6) : tonos.linea.clone(), grupo: "caja", luz: noche ? 0.5 * kl : 0 });
        return P;
      };

      return piezas.map((p, np) => {
        const K = clamp(+p.tamano_gente || 1.5, 0.5, 4), M = metros(1) * K, KL = clamp(p.luz === undefined ? 1 : +p.luz, 0, 1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const NB = clamp(p.buses | 0 || 1, 1, 3), NF = clamp(p.familias | 0, 2, 12), NR = clamp(p.rescatistas | 0, 0, 4), NPk = clamp(p.pickups === undefined ? 1 : p.pickups | 0, 0, 3);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const gnd = (x, y) => ctx.altura(x, y);
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, gnd(x, y) + h * M, -y]; };            // pegado al suelo
        const marco = (u0, v0, ang, b0) => {                                                                  // marco propio (a adelante, b izquierda)
          const ca = Math.cos(ang), sa = Math.sin(ang);
          return (a, h, b) => { const [x, y] = W(u0 + a * ca - b * sa, v0 + a * sa + b * ca); return [x, b0 + h * M, -y]; };
        };
        const baseEn = (u, v) => { const [x, y] = W(u, v); return gnd(x, y); };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 3; scene.add(m); mats.push(m.material); return m; };
        const uMin = uBus(NB - 1) - L_BUS / 2 - 4, uMax = 8 + 7.2 * Math.max(1, NPk);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const losa = (acc, u0, u1, v0, v1, cu, cv, h, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0), q0 = acc.pos.length / 3;
          for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
            const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, P = E(uu, vv, h), c = colf(uu, vv);
            acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = q0 + i * (nv + 1) + j, b = a + nv + 1; acc.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        };
        // la fila de cada bus en coordenadas de la pieza
        const udB = (b) => uBus(b) + X_PUERTA;
        const filaUV = (b, d) => { const [du, v, tu, tv] = enFila(d); return [udB(b) + du, v, tu, tv]; };
        const lejosDeFila = (u, v) => { let m = 1e9; for (let b = 0; b < NB; b++) for (let k = 0; k < FILA.length; k++) m = Math.min(m, Math.hypot(u - (udB(b) + FILA[k][0]), v - FILA[k][1])); return m; };

        // ================= el suelo: la explanada de tierra con la huella de la fila, la carretera y su hombro
        const suelo = nueva(), calle = nueva(), solido = nueva(), plantas = nueva(), luzAcc = nueva();
        const vFin = -64;
        losa(suelo, uMin - 30, uMax + 30, vFin - 16, -4.6, 2.5, 2.5, 0.03, (u, v) => {
          const a = ruido(u, v, 9, 3), b = ruido(u, v, 3, 4), dF = lejosDeFila(u, v);
          const borde = clamp((-v - 4.6) / 6, 0, 1) * clamp((u - uMin + 30) / 14, 0, 1) * clamp((uMax + 30 - u) / 14, 0, 1);
          const pasto = clamp(1.1 - borde - 0.5 * a, 0, 1) * 0.2 + clamp((Math.abs(u - (uMin + uMax) / 2) - 26) / 14 + (a - 0.5), 0, 1) * 0.8;
          const c = cTierra.clone().lerp(cPasto, clamp(pasto, 0, 0.85)).lerp(cPasto2, 0.2 * b).multiplyScalar(0.9 + 0.18 * b);
          return dF < 2.2 ? c.lerp(cHuella, 0.55 * (1 - dF / 2.2)) : c;
        });
        losa(suelo, uMin - 30, uMax + 30, 4.6, 50, 2.5, 2.5, 0.03, (u, v) => cPasto.clone().lerp(cPasto2, ruido(u, v, 6, 5)).multiplyScalar(0.88 + 0.15 * ruido(u, v, 2.5, 6)));
        if (p.calle !== false) {
          losa(calle, uMin - 40, uMax + 40, -3.6, 3.6, 3, 1.2, 0.06, (u, v) => cAsf.clone().multiplyScalar(0.93 + 0.12 * ruido(u, v, 4, 7)));
          for (const s of [-1, 1]) losa(calle, uMin - 40, uMax + 40, s > 0 ? 3.6 : -4.7, s > 0 ? 4.7 : -3.6, 3, 1.1, 0.05, (u, v) => cGrava.clone().multiplyScalar(0.88 + 0.2 * ruido(u, v, 1.5, 8)));
          for (const s of [-1, 1]) losa(calle, uMin - 40, uMax + 40, s * 3.35 - 0.08, s * 3.35 + 0.08, 3, 0.16, 0.075, () => cRaya);
          for (let u = uMin - 40; u < uMax + 40; u += 6) losa(calle, u, u + 3, -0.07, 0.07, 3, 0.14, 0.075, () => cRaya.clone().lerp(tonos.medio, 0.35));
        }

        // ================= los bultos junto a la puerta del primer bus (costales, cajas amarradas, una palangana)
        const ud0 = udB(0);
        for (let k = 0; k < 7; k++) {
          const u = ud0 + 1.4 + (k % 4) * 0.75 + (hz(k, 50) - 0.5) * 0.3, v = -4.6 - Math.floor(k / 4) * 0.8 - hz(k, 51) * 0.3, g = baseEn(u, v), X = marco(u, v, hz(k, 52) * 1.2, g);
          if (k % 3 === 1) {
            bx(solido, X, -0.28, 0.28, 0, 0.36, -0.22, 0.22, cCaja.clone().multiplyScalar(0.9 + 0.15 * hz(k, 53)));
            bx(solido, X, -0.29, 0.29, 0.17, 0.2, -0.23, 0.23, cCuerda); bx(solido, X, -0.03, 0.03, 0, 0.375, -0.23, 0.23, cCuerda);
          } else if (k === 5) {
            tubo(solido, X(0, 0, 0), X(0, 0.2, 0), 0.32 * M, 14, cPal, cPal.clone().multiplyScalar(0.8));
          } else { const P = X(0, 0.24, 0); gema(solido, P, 0.34 * M, 0.25 * M, 0.26 * M, hz(k, 54) * 3, cSaco.clone().multiplyScalar(0.88 + 0.2 * hz(k, 55))); }
        }

        // ================= los pickups de rescate: cabina doble, palangana, cuatro llantas (sin barra de luces ni rótulos)
        const faros = [];   // [u, v, h, ang]
        const pkTonos = [tonos.muro.clone().lerp(tonos.techo, 0.2), tonos.muro.clone().lerp(tonos.mal, 0.18), tonos.muro.clone().lerp(tonos.asfalto, 0.25)];
        for (let k = 0; k < NPk; k++) {
          const u = 9 + k * 7.2, v = -1.9 + (k % 2) * -0.5, ang = (hz(k, 60) - 0.5) * 0.18, g = baseEn(u, v), X = marco(u, v, ang, g);
          const col = pkTonos[(k + (p.semilla | 0)) % pkTonos.length], colO = col.clone().multiplyScalar(0.8);
          bx(solido, X, -2.6, 2.65, 0.45, 0.62, -0.92, 0.92, tonos.linea.clone().lerp(tonos.asfalto, 0.4), { fondo: true });      // el chasis
          bx(solido, X, 1.2, 2.65, 0.62, 1.12, -0.93, 0.93, col);                                                                // el capó
          bx(solido, X, -0.6, 1.25, 0.62, 1.12, -0.95, 0.95, col);                                                               // la cabina abajo
          bx(solido, X, -0.55, 1.0, 1.12, 1.82, -0.86, 0.86, col.clone().multiplyScalar(1.03), { tope: col.clone().multiplyScalar(1.1) });
          bx(solido, X, 0.95, 1.08, 1.15, 1.72, -0.8, 0.8, cVidrio);                                                             // parabrisas
          for (const s of [-1, 1]) for (const [a0, a1] of [[-0.45, 0.2], [0.28, 0.9]]) bx(solido, X, a0, a1, 1.2, 1.7, s * 0.865 - 0.02, s * 0.865 + 0.02, cVidrio);
          bx(solido, X, -0.62, -0.55, 1.2, 1.7, -0.75, 0.75, cVidrio);
          bx(solido, X, -2.6, -0.65, 0.62, 0.72, -0.93, 0.93, colO, { fondo: true });                                           // la palangana
          for (const s of [-1, 1]) bx(solido, X, -2.6, -0.65, 0.72, 1.2, s * 0.93 - (s > 0 ? 0.07 : 0), s * 0.93 + (s < 0 ? 0.07 : 0), col);
          bx(solido, X, -2.62, -2.55, 0.62, 1.18, -0.93, 0.93, col); bx(solido, X, -0.72, -0.65, 0.72, 1.2, -0.93, 0.93, colO);
          bx(solido, X, 2.62, 2.75, 0.45, 0.7, -0.95, 0.95, tonos.linea.clone().lerp(tonos.muro, 0.4));                        // la defensa
          const qf = solido.pos.length / 3;
          for (const s of [-1, 1]) bx(solido, X, 2.63, 2.68, 0.85, 1.02, s * 0.66 - 0.16, s * 0.66 + 0.16, noche ? cLuz : tonos.muro.clone());
          if (noche) malla.marcarLuz(solido, qf, KL);
          for (const s of [-1, 1]) for (const a of [-1.7, 1.75]) { tubo(solido, X(a, 0.4, s * 0.8), X(a, 0.4, s * 1.06), 0.4 * M, 16, cLlanta, cRin); }
          bx(solido, X, -0.15, -0.05, 1.3, 1.36, -0.85, 0.85, tonos.linea.clone());                                              // una manija/estribo
          // una camilla plegada y una caja de herramienta en la palangana
          bx(solido, X, -2.4, -0.85, 0.72, 0.84, 0.1, 0.7, tonos.medio.clone().lerp(tonos.muro, 0.4));
          bx(solido, X, -2.3, -1.6, 0.72, 1.05, -0.75, -0.2, tonos.linea.clone().lerp(tonos.asfalto, 0.4));
          for (const s of [-1, 1]) faros.push([u + 2.7 * Math.cos(ang) - s * 0.66 * Math.sin(ang), v + 2.7 * Math.sin(ang) + s * 0.66 * Math.cos(ang), 0.93, ang]);
        }

        // ================= el entorno: casas genéricas de cuerpo simple, árboles y un cerco de postes
        const casasVent = [];
        if (p.entorno !== false) {
          const CS = [];
          for (let k = 0; k < 90 && CS.length < 10; k++) {
            // la mayoría al otro lado de la carretera (el fondo de la toma desde la fila); unas pocas a los lados de la explanada
            const lejos = k % 3 !== 2, u = lejos ? uMin - 8 + hz(k, 70) * (uMax - uMin + 16) : (hz(k, 70) < 0.5 ? uMin - 6 - hz(k, 69) * 14 : uMax + 2 + hz(k, 69) * 14);
            const v = lejos ? 12 + hz(k, 71) * 26 : -12 - hz(k, 71) * 30, la = 6 + hz(k, 72) * 3.5, lb = 5 + hz(k, 73) * 2;
            if (lejosDeFila(u, v) < Math.max(la, lb) * 0.75 + 4) continue;
            if (CS.some((c) => Math.hypot(c.u - u, c.v - v) < (c.la + la) * 0.62 + 3)) continue;
            CS.push({ u, v, la, lb, ang: (hz(k, 74) - 0.5) * 0.25 + (lejos ? Math.PI : (u < 0 ? Math.PI / 2 : -Math.PI / 2)), k });
          }
          for (const c of CS) {
            const g = baseEn(c.u, c.v) - 0.4 * M, X = marco(c.u, c.v, c.ang, g), hh = 2.6 + hz(c.k, 76) * 0.6 + 0.4, A2 = c.la / 2, B2 = c.lb / 2;
            const cm = [cMuro, cMuro2, cMuro3][c.k % 3].clone().multiplyScalar(0.9 + 0.12 * hz(c.k, 77));
            bx(solido, X, -A2 - 0.08, A2 + 0.08, 0, 0.75, -B2 - 0.08, B2 + 0.08, cZoc);
            bx(solido, X, -A2, A2, 0.75, hh, -B2, B2, cm);
            // el techo de lámina a dos aguas con su alero
            const cl = (c.k % 2 ? cLam : cLam2).clone().multiplyScalar(0.92 + 0.1 * hz(c.k, 78)), cum = hh + 0.9, al = 0.45;
            for (const s of [-1, 1]) cara(solido, [X(-A2 - al, hh - 0.12, s * (B2 + al)), X(A2 + al, hh - 0.12, s * (B2 + al)), X(A2 + al, cum, 0), X(-A2 - al, cum, 0)], cl, [0, 1, 0]);
            for (const s of [-1, 1]) cara(solido, [X(s * A2, hh, -B2), X(s * A2, hh, B2), X(s * A2, cum - 0.05, 0.001), X(s * A2, cum - 0.05, -0.001)], cm.clone().multiplyScalar(0.95), X(s * 5, 0, 0).map((q, j) => q - X(0, 0, 0)[j]));
            // la puerta y dos ventanas en el frente (b = −B2), con su marco
            bx(solido, X, -0.5, 0.5, 0.75, 2.75, -B2 - 0.04, -B2 + 0.02, cPuerta);
            for (const s of [-1, 1]) {
              const lit = noche && KL > 0 && hz(c.k * 3 + s, 79) < 0.6, q0 = solido.pos.length / 3;
              bx(solido, X, s * A2 * 0.55 - 0.5, s * A2 * 0.55 + 0.5, 1.6, 2.5, -B2 - 0.05, -B2 + 0.02, lit ? cVentL : cVent);
              if (lit) { malla.marcarLuz(solido, q0, 0.85 * KL); casasVent.push([c, s]); }
              bx(solido, X, s * A2 * 0.55 - 0.58, s * A2 * 0.55 + 0.58, 1.52, 1.6, -B2 - 0.09, -B2 + 0.02, cZoc);
            }
          }
          // árboles de copa redonda, lejos de la fila y de la carretera
          let na = 0;
          for (let k = 0; k < 120 && na < 18; k++) {
            const u = uMin - 26 + hz(k, 80) * (uMax - uMin + 52), v = hz(k, 87) < 0.6 ? 9 + hz(k, 81) * 40 : -10 - hz(k, 81) * 50;
            if (lejosDeFila(u, v) < 7 || Math.abs(v) < 8 || CS.some((c) => Math.hypot(c.u - u, c.v - v) < Math.max(c.la, c.lb) * 0.7 + 2.5)) continue;
            const g = baseEn(u, v), h = 4.5 + hz(k, 82) * 4, R = 1.8 + hz(k, 83) * 1.6;
            tubo(plantas, [W(u, v)[0], g, -W(u, v)[1]], [W(u, v)[0], g + h * 0.62 * M, -W(u, v)[1]], 0.18 * M, 8, cTronco);
            const [x, y] = W(u, v);
            gema(plantas, [x, g + h * 0.72 * M, -y], R * M, R * 0.75 * M, R * M, hz(k, 84) * 3, hz(k, 85) < 0.5 ? cHoja : cHoja2);
            gema(plantas, [x + 0.6 * M, g + h * 0.9 * M, -y + 0.4 * M], R * 0.7 * M, R * 0.55 * M, R * 0.7 * M, hz(k, 86) * 3, cHoja.clone().multiplyScalar(1.1));
            na++;
          }
          // el cerco: postes y dos hilos a lo largo del fondo de la explanada
          for (let u = uMin - 20; u <= uMax + 20; u += 3) {
            const v = 44 + 2 * Math.sin(u * 0.07);
            if (lejosDeFila(u, v) < 3) continue;
            const g = baseEn(u, v), X = marco(u, v, 0, g);
            bx(solido, X, -0.07, 0.07, 0, 1.3, -0.07, 0.07, cPoste);
            for (const h of [0.6, 1.1]) { const g2 = baseEn(u + 3, 44 + 2 * Math.sin((u + 3) * 0.07)), X2 = E(u + 3, 44 + 2 * Math.sin((u + 3) * 0.07), 0);
              tubo(plantas, [X(0, h, 0)[0], g + h * M, X(0, h, 0)[2]], [X2[0], g2 + h * M, X2[2]], 0.015 * M, 4, cPoste.clone().multiplyScalar(0.7)); }
          }
        }

        // ================= los charcos de luz de noche: el vano de cada puerta y el costado del bus (estáticos)
        if (noche && KL > 0) {
          const disco = (u, v, R, Rv, a) => { const q = luzAcc.pos.length / 3, n = 22, c0 = cLuz.clone().multiplyScalar(a), P0 = E(u, v, 0.08);
            luzAcc.pos.push(...P0); luzAcc.col.push(c0.r, c0.g, c0.b);
            for (let i = 0; i < n; i++) { const P = E(u + R * Math.cos(TAU * i / n), v + Rv * Math.sin(TAU * i / n), 0.08); luzAcc.pos.push(...P); luzAcc.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) luzAcc.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n)); };
          for (let b = 0; b < NB; b++) {
            disco(udB(b), -4.6, 1.9, 2.6, 0.55 * KL);
            for (let k = 0; k < 6; k++) disco(uBus(b) - 4.3 + k * 1.6, -3.7, 1.0, 1.0, 0.12 * KL);
          }
          for (const [c, s] of casasVent) { const ca = Math.cos(c.ang), sa = Math.sin(c.ang), a = s * c.la / 2 * 0.55, b2 = -c.lb / 2 - 1.2; disco(c.u + a * ca - b2 * sa, c.v + a * sa + b2 * ca, 1.3, 1.3, 0.1 * KL); }
        }
        poner(suelo, { desfase: 1 }, 1); poner(calle, { desfase: 3 }, 2);
        const mS = poner(solido, noche ? { luz: true } : {}, 4); poner(plantas, {}, 4);
        if (luzAcc.idx.length) { const m = new THREE.Mesh(malla.geometria(luzAcc), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }

        // ================= los buses (objeto buspasajeros, quietos y con la puerta abierta)
        const flB = ctx.flota("buspasajeros", NB, { tamano: K, orden: 5, luces: true, pieza: p.id, pose: "quieto", semilla: (p.semilla | 0) % 991,
          adjuntos: ptsPuerta(KL), color: (i, vs) => vs[(i * 2 + (p.semilla | 0)) % vs.length] });

        // ================= la gente de la fila: familias de 2–4, repartidas entre los buses
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const GENTE = [], COLA = Array.from({ length: NB }, () => []);
        for (let f = 0; f < NF; f++) {
          const n = 2 + Math.floor(hz(f, 10) * 3), b = f % NB;
          for (let m = 0; m < n; m++) {
            let tipo;
            if (m === 0) tipo = hz(f, 11) < 0.82 ? "migrante_mujer" : "anciana";
            else if (m === 1) tipo = hz(f, 12) < 0.62 ? "migrante_joven" : "migrante_mayor";
            else tipo = hz(f * 5 + m, 13) < 0.5 ? "nino" : "nina";
            const j = GENTE.length;
            GENTE.push({ tipo, fam: f, b, q: COLA[b].length, nino: m === 0 && tipo === "migrante_mujer" ? hz(f, 14) < 0.45 : false, kid: m >= 2 });
            COLA[b].push(j);
          }
        }
        const camisas = [tonos.mal.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.9), tonos.secundario.clone(), cTierraA.clone().multiplyScalar(0.8)];
        // el estado de la fila de un bus en t (puro): quién va adelante, cuánto lleva del paso y la distancia de cada quien
        const filaEn = (b, t) => {
          const Q = COLA[b], n = Q.length, tt = t / PASO_S + hz(b, 15), ns = Math.floor(tt), g = ctx.suave(0, MUEVE, tt - ns);
          const c = md(ns, n), cp = md(ns - 1, n), gap = (k) => (GENTE[Q[k]].fam === GENTE[Q[(k + 1) % n]].fam ? GAP_FAM : GAP_OTRA) * (GENTE[Q[k]].kid ? 0.8 : 1);
          const dist = (front) => { const D = new Array(n); let acc = 0; for (let q = 0; q < n; q++) { const k = (front + q) % n; D[k] = acc; acc += gap(k); } return D; };
          return { n, g, c, cp, Dn: dist(c), Dp: dist(cp) };
        };
        const enMovimiento = (j, t) => { const G = GENTE[j], F = filaEn(G.b, t); return F.g > 0.001 && F.g < 0.999; };
        const poseFila = (j, tc, tipo) => {
          const G = GENTE[j], mov = enMovimiento(j, tc), nom = mov ? "caminar" : "de_pie";
          if (tipo === "persona") return { nombre: nom, mochila: 1 };
          if (tipo === "migrante_mujer") return { nombre: nom, nino: G.nino };
          return nom;
        };
        const flG = PJ ? MAQ.GENTE.flota(ctx, (j) => GENTE[j].tipo, GENTE.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, pose: poseFila })
          : ctx.flota("persona", GENTE.length, { tamano: K, orden: 6, pieza: p.id, semilla: (p.semilla | 0) % 991, color: (i) => camisas[(i * 3 + (p.semilla | 0)) % camisas.length],
            pose: (i, tc) => poseFila(i, tc, "persona") });

        // ================= rescatistas (en la puerta y a lo largo de la fila) y el piloto de cada bus
        const RES = [];
        for (let k = 0; k < NR; k++) {
          if (k < NB) RES.push({ modo: "puerta", b: k });
          else RES.push({ modo: "fila", b: (k - NB) % NB, ph: hz(k, 16), largo: 0 });
        }
        for (const R of RES) if (R.modo === "fila") { const F = filaEn(R.b, 0); R.largo = clamp(Math.max(...F.Dn) * 0.85, 6, 30); }
        const poseRes = (k, tc) => (RES[k].modo === "puerta" ? { nombre: "gesticular" } : { nombre: "caminar" });
        const flR = RES.length ? (PJ ? MAQ.GENTE.flota(ctx, () => "rescatista", RES.length, { tamano: K, orden: 6, pieza: p.id, semilla: ((p.semilla | 0) + 5) % 991, pose: (k, tc) => poseRes(k, tc) })
          : ctx.flota("persona", RES.length, { tamano: K, orden: 6, pieza: p.id, color: () => tonos.linea.clone().lerp(tonos.medio, 0.3), pose: (k, tc) => poseRes(k, tc) })) : null;
        const flP = PJ ? MAQ.GENTE.flota(ctx, () => "piloto_bus", NB, { tamano: K, orden: 6, pieza: p.id, semilla: ((p.semilla | 0) + 9) % 991, pose: { nombre: "hablar" } })
          : ctx.flota("persona", NB, { tamano: K, orden: 6, pieza: p.id, color: () => tonos.muro.clone(), pose: { nombre: "hablar" } });

        // ================= las luces que se mueven: los conos de las linternas en el suelo y los puntos que brillan
        const conos = [];
        if (noche && KL > 0) {
          const g = nueva(), c1 = cLuz.clone().multiplyScalar(0.3 * KL), n = 12;
          g.pos.push(0, 0, 0); g.col.push(c1.r, c1.g, c1.b);
          for (let i = 0; i <= n; i++) { const a = -0.38 + 0.76 * i / n; g.pos.push(4.5 * Math.cos(a), 0, 4.5 * Math.sin(a) * 0.9); g.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) g.idx.push(0, 1 + i, 2 + i);
          const geo = malla.geometria(g), mat = malla.material({ aditivo: true, desfase: 6 });
          for (let k = 0; k < RES.length; k++) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; m.scale.setScalar(M); scene.add(m); conos.push(m); }
          // los conos de los faros de los pickups (fijos)
          const cf = nueva();
          for (const [u, v, , ang] of faros) { const q = cf.pos.length / 3, c2 = cLuz.clone().multiplyScalar(0.3 * KL), P0 = E(u, v, 0.09); cf.pos.push(...P0); cf.col.push(c2.r, c2.g, c2.b);
            for (let i = 0; i <= n; i++) { const a = ang - 0.3 + 0.6 * i / n, P = E(u + 16 * Math.cos(a), v + 16 * Math.sin(a), 0.09); cf.pos.push(...P); cf.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) cf.idx.push(q, q + 1 + i, q + 2 + i); }
          if (cf.idx.length) { const m = new THREE.Mesh(malla.geometria(cf), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
        }
        const NL = faros.length + RES.length + NB, gP = new THREE.BufferGeometry(), posP = new Float32Array(Math.max(1, NL) * 3), aP = new Float32Array(Math.max(1, NL) * 2);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 40.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);
        faros.forEach(([u, v, h], j) => { posP.set(E(u, v, h), j * 3); aP[j * 2] = noche ? 0.9 * KL : 0; aP[j * 2 + 1] = 1.1; });
        // el resplandor del vano de cada puerta (un punto grande y tenue)
        for (let b = 0; b < NB; b++) { const j = faros.length + RES.length + b; posP.set(E(udB(b), -3.2, 1.5), j * 3); aP[j * 2] = noche ? 0.55 * KL : 0; aP[j * 2 + 1] = 3.2; }

        const st = { id: p.id, M, K, W, E, ux, uy, NB, GENTE, COLA, filaEn, flG, flR, flP, flB, RES, conos, posP, aP, gP, matP, NF0: faros.length, mats, noche, KL, filaUV };
        MAQ.EVACUACIONBUS.piezas[p.id] = { puerta: (b) => W(udB(b || 0), -3.2), fila: (b, d) => { const [u, v] = filaUV(b || 0, d || 0); return W(u, v); } };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.35 * kb;
        const { W, M, ux, uy } = s;
        const dirW = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const gnd = (x, y) => ctx.altura(x, y);
        // ---- los buses, detenidos en su carril
        for (let bb = 0; bb < s.NB; bb++) { const [x, y] = W(uBus(bb), V_BUS), [dx, dy] = dirW(1, 0); s.flB.poner(bb, x, y, dx, dy, 1, 0, 0); }
        s.flB.listo();
        // ---- la fila: cada quien a su distancia del escalón; quien va adelante sube y vuelve a la cola desde lejos
        for (let bb = 0; bb < s.NB; bb++) {
          const Q = s.COLA[bb], F = s.filaEn(bb, t), ud = uBus(bb) + X_PUERTA;
          Q.forEach((j, k) => {
            let u, v, du, dv, kk = 1, z = null, vel = 0;
            if (k === F.cp && F.n > 0) {
              if (F.g < 0.5) {   // sube: del escalón al vano y adentro
                const h = F.g / 0.5, P = [[ud, -3.75, 0], [ud, -3.15, 0.36], [ud, -2.35, 0.74]], seg = h < 0.5 ? 0 : 1, f = h < 0.5 ? h / 0.5 : (h - 0.5) / 0.5;
                u = P[seg][0]; v = P[seg][1] + (P[seg + 1][1] - P[seg][1]) * f; const lift = P[seg][2] + (P[seg + 1][2] - P[seg][2]) * f;
                du = 0; dv = 1; kk = 1 - ctx.suave(0.7, 1, h); vel = 1.0;
                const [x, y] = W(u, v); z = gnd(x, y) + lift * M;
              } else {           // vuelve a la cola desde la oscuridad
                const h = (F.g - 0.5) / 0.5, d = F.Dn[k] + (1 - h) * 3.5, [uu, vv, tu, tv] = s.filaUV(bb, d);
                u = uu; v = vv; du = -tu; dv = -tv; kk = ctx.suave(0, 0.45, h); vel = h < 0.999 ? 1.0 : 0;
              }
            } else {
              const d = F.Dp[k] + (F.Dn[k] - F.Dp[k]) * F.g, [uu, vv, tu, tv] = s.filaUV(bb, d);
              u = uu; v = vv; du = -tu; dv = -tv; vel = F.g > 0.001 && F.g < 0.999 ? 1.0 : 0;
              // un leve desorden lateral por persona (nadie va en riel)
              const lat = (ctx.hash(j, 17) - 0.5) * 0.35; u += -tv * lat; v += tu * lat;
            }
            const [x, y] = W(u, v), [dx, dy] = dirW(du, dv);
            s.flG.poner(j, x, y, dx, dy, kk, 0, vel, z !== null ? { z } : null);
          });
        }
        s.flG.listo();
        // ---- los rescatistas: en la puerta, de frente a la fila; o caminando a lo largo de ella con la linterna
        s.RES.forEach((R, k) => {
          let u, v, du, dv, vel = 0;
          if (R.modo === "puerta") { const ud = uBus(R.b) + X_PUERTA; u = ud + 1.0; v = -4.0; du = -0.45; dv = -1; }
          else {
            const per = 2 * R.largo / 1.1, q = ((t / per + R.ph) % 1 + 1) % 1, ida = q < 0.5, w = ida ? q * 2 : 2 - q * 2;
            const d = 1.5 + ctx.suave(0, 1, w) * (R.largo - 1.5), [uu, vv, tu, tv] = s.filaUV(R.b, d);
            u = uu + tv * 1.3; v = vv - tu * 1.3; du = ida ? tu : -tu; dv = ida ? tv : -tv; vel = 1.1;
          }
          const [x, y] = W(u, v), [dx, dy] = dirW(du, dv), n = Math.hypot(dx, dy) || 1;
          if (s.flR) s.flR.poner(k, x, y, dx / n, dy / n, 1, 0, vel);
          // el cono de su linterna: hacia adelante y abajo, un poco a la derecha (la mano de la linterna)
          if (s.conos[k]) { const g = gnd(x + dx / n * 2 * M, y + dy / n * 2 * M); s.conos[k].position.set(x + dx / n * 0.6 * M, g + 0.12 * M, -y - dy / n * 0.6 * M); s.conos[k].rotation.y = Math.atan2(dy, dx) - 0.15; }
          const j = s.NF0 + k, P = [x + (dx / n * 0.35 - dy / n * 0.25) * M, gnd(x, y) + 1.0 * M, -(y + (dy / n * 0.35 + dx / n * 0.25) * M)];
          s.posP.set(P, j * 3); s.aP[j * 2] = s.noche ? 0.9 * s.KL : 0; s.aP[j * 2 + 1] = 0.9;
        });
        if (s.flR) s.flR.listo();
        // ---- el piloto, de pie junto al frente de su bus, hablando hacia la fila
        for (let bb = 0; bb < s.NB; bb++) { const [x, y] = W(uBus(bb) + L_BUS / 2 + 0.9, -3.7), [dx, dy] = dirW(-0.7, -0.7); s.flP.poner(bb, x, y, dx, dy, 1, 0, 0); }
        s.flP.listo();
        s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aK.needsUpdate = true;
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
