// Pieza «taludcorte» (ficha: taludcorte.json; reglas: scripts/maqueta_tipos/taludcorte.py): un escenario GENÉRICO de una
// carretera de varios carriles al pie de un cerro cortado en pared con bermas escalonadas (esquema, no a escala, sin lugar
// real). `lugar` es el PIE del talud (el centro de la pared); `rumbo` es hacia dónde MIRA la pared (de la pared a la vía).
// Ejes locales: u entra al cerro (u < 0: la vía y el lado del valle), v corre a lo largo de la vía (a la izquierda de quien
// mira la pared), z = altura sobre la calzada. METROS; el bloque baja D bajo la calzada y se apoya en el suelo del mundo.
// - LA PARED: `bermas` bancos iguales de alto `alto_m` / (bermas + 1) con su cara a `angulo` grados y bermas de 6 m
//   (ilustrativas: el número y el ancho no se afirman); con `concreto`, revestimiento solo en las bermas y en la cara del
//   banco de abajo, húmedo; con `muros`, un muro bajo de concreto al pie con pilastras y su cuneta.
// - ARRIBA: un margen de pasto, un campo agrícola genérico (surcos de tierra, sin cultivo preciso) y árboles genéricos al fondo.
// - LA VÍA: `carriles` en dos calzadas (la de la pared y la del valle) con `mediana_m` de mediana (con barrera o franja de
//   pasto y postes de luz), hombros, rayas, guardavía del lado del valle y árboles genéricos más allá.
// - EL CORTE LATERAL (`corte_lateral`): las dos puntas del bloque muestran el cerro por dentro, de UN solo material
//   arenoso (sin estratos), con el agua subterránea genérica (línea y tinte; `nivel`) que sube hacia adentro y llega a la
//   cara: ahí la pared queda mojada y el agua escurre por ella hasta el pie. Nada corre bajo la carpeta.
// - ÉPOCAS (`epoca`: corte | abatido; un «transformar» sobre la pieza las pasa): la cara va de `angulo` a `angulo_final`
//   (el pie queda; la cresta se va hacia adentro) mientras dura la obra del evento (sus volteos y obreros).
// - CON VIDA (seek puro): vehículos por los carriles (función de t), agua que escurre por la cara y que avanza en el corte,
//   lluvia (`lluvia`); de noche, faros, postes de luz encendidos.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma cuenta vive en taludcorte.py.
(function (MAQ) {
  const TAU = 2 * Math.PI, LW = 3.6, D = 12, VL = 120, BERMA = 6, NV = 96;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  // el perfil de la pared: [[u, z, clase ('c' cara | 'b' berma), banco]] desde el pie (0, 0) hasta la cresta
  const perfil = (ang, H, N) => {
    const hb = H / (N + 1), r = hb / Math.tan(ang * Math.PI / 180), P = [[0, 0, "c", 0]];
    let u = 0, z = 0;
    for (let i = 0; i <= N; i++) { u += r; z += hb; P.push([u, z, "c", i]); if (i < N) { u += BERMA; P.push([u, z, "b", i]); } }
    return P;
  };
  const cresta = (ang, H, N) => { const P = perfil(ang, H, N); return P[P.length - 1][0]; };
  // la vía: del pie hacia afuera (u < 0)
  const via = (n, med) => {
    const nA = Math.ceil(n / 2), nB = n - nA, uA0 = -2.6, uA1 = uA0 - (2 + nA * LW + 0.8), mm = Math.max(0.8, med);
    const uM1 = uA1 - mm, uB1 = uM1 - (0.8 + nB * LW + 2), UR = -uB1 + 30, lanes = [];
    for (let i = 0; i < nA; i++) lanes.push({ u: uA0 - 2 - LW * (i + 0.5), s: 1 });
    for (let i = 0; i < nB; i++) lanes.push({ u: uM1 - 0.8 - LW * (i + 0.5), s: -1 });
    return { nA, nB, uA0, uA1, uM1, uB1, UR, lanes, mm };
  };
  const fondo = (ang0, ang1, H, N) => Math.max(cresta(ang0, H, N), cresta(ang1, H, N)) + 70;
  // arriba de la cresta: la meseta con su ondulación y una loma suave al fondo (H: alto · ph: fase(semilla) · UH: el fondo)
  const meseta = (u, v, uc, H, ph, UH) => H + 1.6 * Math.sin(v / 37 + ph) * liso(uc + 2, uc + 25, u) + 0.8 * Math.sin(v / 13 + 2 * ph) * liso(uc + 4, uc + 30, u) + 7 * liso(UH - 70, UH, u);
  // el agua subterránea (genérica) para un nivel n (0–1): nace en la cara a esa altura y sube hacia adentro
  const zw = (n, u, H, UH) => { const zf = Math.min(1, Math.max(0, n)) * H * 0.9, zb = Math.max(zf + 4, H * 0.82); return zf + (zb - zf) * liso(-10, UH, u); };
  // lo que la pieza publica a sus eventos (m497: `saturar` ya no copia la cuenta de la meseta ni la del agua): las funciones
  // con sus parámetros y, por id, el estado ya armado de cada pieza (`piezas[id]` = {H, N, ph, UH, UCM, nivel, meseta(u, v,
  // uc), zw(u)})
  MAQ.TALUDCORTE = { perfil, cresta, via, fondo, D, VL, BERMA, fase, meseta, zw, piezas: {} };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.taludcorte = {
    orden: 7,
    epocas: true,   // dibuja sus épocas (corte, abatido): un «transformar» sobre ella pone solo la obra
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      // plano: todo es del color del fondo; la escalera de valor la da la línea clara: vía oscura (hacia el exterior),
      // cara en un valor medio y bermas/revestimiento claros, para que se lean separadas en el teléfono
      const plano = ES.modo === 4;
      const cAsf = plano ? C("exterior").lerp(C("linea"), 0.05) : tonos.asfalto.clone().lerp(tonos.calle, 0.25).multiplyScalar(oscuro ? 1.05 : 0.85);
      const cHombro = tonos.asfalto.clone().lerp(tonos.pavimento, 0.35);
      const cRaya = (tonos.raya || tonos.linea).clone().lerp(tonos.muro, 0.6).multiplyScalar(oscuro ? 1 : 1.1);
      const cConc = plano ? C("fondo").lerp(C("linea"), 0.42) : tonos.pavimento.clone().lerp(tonos.muro, 0.45), cConcO = cConc.clone().multiplyScalar(0.78);
      const cArena = plano ? C("fondo").lerp(C("linea"), 0.2) : C("tierra_alta").lerp(tonos.arena, 0.5).multiplyScalar(oscuro ? 1.0 : 0.95);
      const cArenaO = cArena.clone().lerp(C("tierra_media"), 0.35).multiplyScalar(0.85);
      const cMojado = cArena.clone().lerp(tonos.agua, 0.45).lerp(tonos.asfalto, 0.2).multiplyScalar(oscuro ? 0.95 : 0.72);
      const cHumus = C("tierra_media").lerp(tonos.asfalto, 0.4).multiplyScalar(0.75);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.8), cBase = tonos.pavimento.clone().lerp(tonos.arena, 0.4).multiplyScalar(0.8);
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(oscuro ? 1.05 : 0.85);
      const cCampo = C("tierra_media").lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cSurco = cCampo.clone().lerp(tonos.campo2, 0.3).multiplyScalar(1.12), cBrote = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.25 : 0.8);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.45), cLuz = C("luces", "acento");
      const cNivel = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 2.0 : 1.2);
      const cAguaV = tonos.agua.clone().lerp(C("costa"), 0.5).multiplyScalar(oscuro ? 2.2 : 1.3);
      const cLluvia = C("costa").lerp(tonos.agua, 0.35);

      return piezas.map((p, np) => {
        const M = metros(1), ph = fase(p.semilla), H = p.alto_m, N = clamp(p.bermas | 0, 0, 6);
        const ang0 = p.angulo, ang1 = p.angulo_final, V = via(clamp(p.carriles | 0, 2, 8), p.mediana_m), UR = V.UR;
        const UH = fondo(ang0, ang1, H, N), UCM = Math.max(cresta(ang0, H, N), cresta(ang1, H, N));
        const r = p.rumbo * Math.PI / 180, fx = Math.cos(r), fy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(p.x, p.y);
        const W2 = (u, v) => [p.x + (-u * fx - v * fy) * M, p.y + (-u * fy + v * fx) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const wd = (du, dv, dz) => [-du * fx - dv * fy, dz, -(-du * fy + dv * fx)];
        const ruido = (x, y, cel, k) => {
          const gx = x / cel, gy = y / cel, ix = Math.floor(gx), iy = Math.floor(gy), tx = gx - ix, ty = gy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        // arriba de la cresta: la meseta con su ondulación y una loma suave al fondo
        const meseta = (u, v, uc) => MAQ.TALUDCORTE.meseta(u, v, uc, H, ph, UH);
        // el agua subterránea (genérica): nace en la cara a `nivel` y sube hacia adentro
        const zw = (u) => MAQ.TALUDCORTE.zw(p.nivel, u, H, UH);
        MAQ.TALUDCORTE.piezas[p.id] = { H, N, ph, UH, UCM, nivel: clamp(p.nivel, 0, 1), meseta, zw };
        const nueva = () => malla.nueva();
        const solido = nueva(), marcas = nueva(), veg = nueva(), equipo = nueva(), suelo = nueva();
        const mats = [];
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, op = {}) => {
          const P = E;
          if (!op.sinTope) cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], col, wd(0, -1, 0));
          cara(acc, [P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, wd(1, 0, 0));
        };
        const cil = (acc, u, v, z0, z1, R, n, col, R1) => {
          const Rb = R1 === undefined ? R : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R * Math.cos(a0), v + R * Math.sin(a0), z0), E(u + R * Math.cos(a1), v + R * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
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
        const arbol = (u, v, z, k, i) => {
          const al = (9 + 7 * hz(i, 24)) * k, rc = (3.2 + 2.2 * hz(i, 25)) * k, B = E(u, v, z - 0.4);
          solid(veg, oct, [B[0], B[1] + al * 0.25 * M, B[2]], 0.45 * k, al * 0.3, 0.45 * k, 0, cTronco);
          solid(veg, ico, [B[0], B[1] + al * 0.66 * M, B[2]], rc, al * 0.38, rc * (0.85 + 0.3 * hz(i, 27)), TAU * hz(i, 28), cCopa.clone().multiplyScalar(0.78 + 0.34 * hz(i, 26)));
        };

        // ================= LA VÍA (estática): calzadas, hombros, rayas, mediana, guardavía, cuneta y muro al pie
        const { uA0, uA1, uM1, uB1 } = V;
        // el lado del valle: pasto con árboles genéricos
        { const nu = 16, nv = NV, q0 = suelo.pos.length / 3, u0 = -UR, u1 = uB1 - 1.2;
          for (let j = 0; j <= nv; j++) { const v = -VL + 2 * VL * j / nv;
            for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu, l = sombra(0, 1, 0), c = cPasto.clone().multiplyScalar(0.86 + 0.2 * ruido(u, v, 9, 3));
              suelo.pos.push(...E(u, v, 0)); suelo.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; suelo.idx.push(a, c, b, b, c, d); } }
        for (let i = 0, k = 0; i < 900 && k < 120; i++) {
          const u = -UR + 3 + (UR + uB1 - 7) * hz(i, 30), v = -VL + 4 + (2 * VL - 8) * hz(i, 31);
          if (hz(i, 32) > 0.45 + 0.5 * liso(uB1 - 6, -UR + 4, u)) continue;
          arbol(u, v, 0, 0.9 + 0.3 * hz(i, 33), 3000 + i); k++;
        }
        // las calzadas con sus hombros
        caja(marcas, uA1, uA0, -VL, VL, 0, 0.05, cAsf, {}); caja(marcas, uB1, uM1, -VL, VL, 0, 0.05, cAsf, {});
        caja(marcas, uA0 - 2, uA0, -VL, VL, 0.05, 0.07, cHombro, {}); caja(marcas, uB1, uB1 + 2, -VL, VL, 0.05, 0.07, cHombro, {});
        // rayas: orilla continua y discontinua entre carriles
        const raya = (u, disc) => { if (!disc) { caja(marcas, u - 0.08, u + 0.08, -VL, VL, 0.07, 0.1, cRaya, {}); return; }
          for (let v = -VL + 2; v < VL - 3; v += 12) caja(marcas, u - 0.08, u + 0.08, v, v + 4.5, 0.07, 0.1, cRaya, {}); };
        raya(uA0 - 2, false); raya(uA1 + 0.8, false); raya(uM1 - 0.8, false); raya(uB1 + 2, false);
        for (let i = 1; i < V.nA; i++) raya(uA0 - 2 - LW * i, true);
        for (let i = 1; i < V.nB; i++) raya(uM1 - 0.8 - LW * i, true);
        // la mediana: barrera de concreto si es angosta; franja de pasto con bordillos y postes de luz si es ancha
        const lamparas = [];
        if (V.mm < 1.6) {
          const uc = (uA1 + uM1) / 2;
          caja(solido, uc - 0.4, uc + 0.4, -VL, VL, 0.05, 0.35, cConc, {}); caja(solido, uc - 0.18, uc + 0.18, -VL, VL, 0.35, 1.05, cConc, {});
        } else {
          caja(solido, uM1, uA1, -VL, VL, 0.05, 0.22, cConcO, { tope: cPasto });
          caja(solido, uM1, uM1 + 0.25, -VL, VL, 0.05, 0.3, cConc, {}); caja(solido, uA1 - 0.25, uA1, -VL, VL, 0.05, 0.3, cConc, {});
        }
        { const uc = (uA1 + uM1) / 2;
          for (let v = -VL + 15; v < VL - 5; v += 40) {
            cil(equipo, uc, v, 0.2, 10, 0.16, 12, cMetal, 0.11);
            for (const s of [1, -1]) { caja(equipo, uc + s * 0.1, uc + s * 1.9, v - 0.06, v + 0.06, 9.85, 10, cMetal, {});
              caja(equipo, uc + s * 1.7, uc + s * 2.4, v - 0.22, v + 0.22, 9.7, 9.95, cMetal, {}); lamparas.push(E(uc + s * 2.05, v, 9.6)); }
          } }
        // guardavía del lado del valle
        { const ug = uB1 + 0.3;
          for (let v = -VL + 1; v <= VL - 1; v += 4) caja(equipo, ug - 0.08, ug + 0.08, v - 0.08, v + 0.08, 0.05, 0.8, cMetal, {});
          caja(equipo, ug - 0.04, ug + 0.18, -VL + 1, VL - 1, 0.5, 0.78, cMetal, {}); }
        // la cuneta al pie (concreto, en V) y el muro bajo con pilastras y corona
        cara(solido, [E(uA0 - 0.2, -VL, 0.06), E(uA0 + 0.9, -VL, -0.45), E(uA0 + 0.9, VL, -0.45), E(uA0 - 0.2, VL, 0.06)], cConcO, wd(0.4, 0, 1));
        cara(solido, [E(uA0 + 0.9, -VL, -0.45), E(-0.7, -VL, 0.1), E(-0.7, VL, 0.1), E(uA0 + 0.9, VL, -0.45)], cConcO.clone().multiplyScalar(0.92), wd(-0.4, 0, 1));
        if (p.muros) {
          caja(solido, -0.7, 0.25, -VL, VL, 0.0, 2.8, cConc, { tope: cConc.clone().multiplyScalar(1.06) });
          caja(solido, -0.85, 0.3, -VL, VL, 2.8, 3.05, cConc.clone().multiplyScalar(1.05), {});
          for (let v = -VL + 3; v < VL - 2; v += 6) caja(solido, -1.0, -0.6, v - 0.3, v + 0.3, 0.0, 2.95, cConcO, {});
        }

        // ================= ARRIBA: el campo (estático, más allá de la cresta mayor) y los árboles del fondo
        const uF0 = UCM + 10, uF1 = UH - 34;
        if (uF1 > uF0 + 6) {
          const nS = Math.floor((uF1 - uF0) / 1.7);
          for (let s = 0; s < nS; s++) { const u = uF0 + 0.85 + 1.7 * s, verde = hz(s, 40) < 0.55;
            for (let v = -VL + 10; v < VL - 12; v += 8) {
              const z = meseta(u, v + 4, UCM);
              caja(veg, u - 0.42, u + 0.42, v, v + 8.05, z - 0.3, z + 0.28, cSurco.clone().multiplyScalar(0.92 + 0.1 * hz(s * 31 + v, 41)), {});
              if (verde) for (let b = 0; b < 4; b++) { const vb = v + 1 + 2 * b + 0.6 * hz(s * 7 + b + v, 42), B = E(u, vb, z + 0.25);
                solid(veg, oct, [B[0], B[1] + 0.25 * M, B[2]], 0.5, 0.35, 0.5, hz(b, s), cBrote.clone().multiplyScalar(0.85 + 0.3 * hz(s + b * 5 + v, 43))); }
            } }
        }
        for (let i = 0, k = 0; i < 1200 && k < 110; i++) {
          const u = UH - 32 + 29 * hz(i, 50), v = -VL + 4 + (2 * VL - 8) * hz(i, 51);
          if (hz(i, 52) > 0.35 + 0.55 * liso(UH - 32, UH - 8, u)) continue;
          arbol(u, v, meseta(u, v, UCM), 1 + 0.35 * hz(i, 53), 6000 + i); k++;
        }
        // y una fila de árboles en las orillas del campo (a lo largo de u)
        for (let i = 0; i < 18; i++) { const u = uF0 + (UH - 34 - uF0) * (i + 0.5) / 18, v = (i % 2 ? 1 : -1) * (VL - 5 - 2 * hz(i, 55));
          if (u > UCM + 6) arbol(u, v, meseta(u, v, UCM), 0.9 + 0.3 * hz(i, 56), 8000 + i); }

        // ================= LAS CARAS DEL BLOQUE: el fondo y el frente del valle (estáticos)
        const tapa = (pts, nW, col0) => {   // pts: [[u, v, ztop]]; baja hasta −D
          const acc = solido;
          for (let j = 0; j + 1 < pts.length; j++) { const [ua, va, za] = pts[j], [ub, vb, zb2] = pts[j + 1];
            cara(acc, [E(ua, va, -D), E(ub, vb, -D), E(ub, vb, zb2), E(ua, va, za)], col0.clone().multiplyScalar(0.92 + 0.12 * hz(j, 60)), nW); }
        };
        { const a = []; for (let j = 0; j <= 40; j++) { const v = -VL + 2 * VL * j / 40; a.push([UH, v, meseta(UH, v, UCM)]); } tapa(a, wd(1, 0, 0), cArenaO); }
        { const a = []; for (let j = 0; j <= 20; j++) { const v = -VL + 2 * VL * j / 20; a.push([-UR, v, 0]); } tapa(a, wd(-1, 0, 0), cRelleno); }

        // ================= LO DINÁMICO: la pared con su meseta (cambia con el ángulo) y los dos cortes laterales
        // columnas de la pared: por segmento del perfil, 8 en cada cara, 3 en cada berma; la meseta 48
        const SEG = [];
        for (let k = 1; k <= 2 * N + 1; k++) SEG.push({ n: k % 2 === 1 ? 8 : 3, k });
        SEG.push({ n: 48, k: -1 });
        let nVert = 0; for (const s of SEG) { s.o = nVert; nVert += (s.n + 1) * (NV + 1); }
        const gP = new THREE.BufferGeometry(), pP = new Float32Array(nVert * 3), cP = new Float32Array(nVert * 3), iP = [];
        for (const s of SEG) for (let j = 0; j < NV; j++) for (let i = 0; i < s.n; i++) { const a = s.o + j * (s.n + 1) + i, b = a + 1, c = a + s.n + 1, d = c + 1; iP.push(a, c, b, b, c, d); }
        gP.setAttribute("position", new THREE.BufferAttribute(pP, 3)); gP.setAttribute("color", new THREE.BufferAttribute(cP, 3)); gP.setIndex(iP);
        const matP = malla.material({ desfase: 0, textura: 0.25 }); mats.push(matP);
        const mP = new THREE.Mesh(gP, matP); mP.frustumCulled = false; mP.renderOrder = 3; scene.add(mP);
        // los cortes laterales: columnas = la vía (u < 0) + las de la pared; filas en z
        const ROWS = 44, NCV = 24, CS = NCV + 1 + SEG.reduce((a, s) => a + s.n, 0);
        const LADOS = [];
        for (const sv of [-1, 1]) {
          const n = CS * ROWS, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
          for (let k = 0; k + 1 < ROWS; k++) for (let j = 0; j + 1 < CS; j++) { const a = k * CS + j, b = a + 1, c = a + CS, d = c + 1; idx.push(a, c, b, b, c, d); }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material({}); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
          // la línea del agua subterránea: una banda un poco afuera del corte (solo en el cerro)
          const NL = CS - NCV, lp = new Float32Array(NL * 2 * 3), lc = new Float32Array(NL * 2 * 3), li = [];
          for (let j = 0; j < NL; j++) { lc.set([cNivel.r, cNivel.g, cNivel.b, cNivel.r, cNivel.g, cNivel.b], j * 6); if (j) { const q = 2 * j; li.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
          const gl = new THREE.BufferGeometry(); gl.setAttribute("position", new THREE.BufferAttribute(lp, 3)); gl.setAttribute("color", new THREE.BufferAttribute(lc, 3)); gl.setIndex(li);
          const ml = malla.material({ desfase: 4 }); ml.uniforms.uBrillo.value = oscuro ? 1.5 : 1.2;
          const mL = new THREE.Mesh(gl, ml); mL.frustumCulled = false; mL.renderOrder = 4; mL.visible = !!p.corte_lateral; scene.add(mL);
          LADOS.push({ sv, g, pos, col, gl, lp, NL });
        }

        // ================= las mallas estáticas
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        poner(suelo, { desfase: 0, textura: 0.3 }, 2);
        poner(marcas, { desfase: 2, textura: 0.2 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(equipo, {}, 4);

        // ================= lo que se mueve: agua que escurre por la cara, agua en el corte, lluvia, luces, vehículos
        const uPx = { value: 1 }, uT = { value: 0 };
        const mkPts = (n, aditivo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 40.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + (aditivo
              ? "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.6 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }"
              : "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        const NE = 70, NS = p.corte_lateral ? 60 : 0;
        const ESC = [], SUB = [];
        for (let i = 0; i < NE; i++) ESC.push({ v: -VL + 3 + (2 * VL - 6) * hz(i, 70), f0: hz(i, 71), T: 3.5 + 2.5 * hz(i, 72) });
        for (let i = 0; i < NS; i++) SUB.push({ sv: i % 2 ? 1 : -1, d: 0.08 + 0.85 * hz(i, 73), f0: hz(i, 74), T: 9 + 6 * hz(i, 75) });
        const gAg = mkPts(NE + NS, false, cAguaV, 9);
        let gLamp = null;
        if (noche && lamparas.length) { gLamp = mkPts(lamparas.length, true, cLuz, 10);
          lamparas.forEach((b, i) => { gLamp.attributes.position.array.set(b, i * 3); gLamp.attributes.aS.array[i] = 7 * M; gLamp.attributes.aA.array[i] = 1; }); }
        const LL = clamp(p.lluvia || 0, 0, 1);
        let lluvia = null;
        if (LL > 0) {
          const ND = Math.round(600 + 2600 * LL), pos = [], at = [];
          for (let i = 0; i < ND; i++) {
            const u = -UR + 2 + (UR + UH - 4) * hz(i, 80), v = -VL + 2 + (2 * VL - 4) * hz(i, 81), P = E(u, v, 0), T = E(u, v, H + 40 + 30 * hz(i, 86));
            for (const e of [0, 1]) { pos.push(P[0], P[1], P[2]); at.push(T[1] - P[1], hz(i, 84), e, 1.1 + 0.6 * hz(i, 85)); }
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
          g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(at), 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uT, uM: { value: M }, cA: { value: cLluvia.clone() }, uA: { value: (noche ? 0.26 : 0.34) + 0.22 * LL } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uT, uM; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / aF.w + aF.y); vec3 p = position + vec3(0.0, aF.x * (1.0 - a) + aF.z * 3.5 * uM, 0.0); vA = smoothstep(0.0, 0.1, a) * (1.0 - smoothstep(0.85, 1.0, a)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(srgb(cA), uA * vA); }" });
          const m = new THREE.LineSegments(g, mat); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); lluvia = mat;
        }
        // los vehículos: carros y algunos camiones, en fila por carril con la misma velocidad por carril (sin choques)
        const NVh = clamp(p.vehiculos | 0, 0, 20), VEH = [];
        const porCarril = V.lanes.map(() => []);
        for (let i = 0; i < NVh; i++) porCarril[i % V.lanes.length].push(i);
        let nC = 0, nK = 0;
        porCarril.forEach((lst, l) => { const vel = 15 + 6 * hz(l, 90);
          lst.forEach((i, j) => { const cam = hz(i, 91) < 0.25 && V.lanes[l].s !== 0;
            VEH.push({ l, cam, k: cam ? nK++ : nC++, f0: (j + 0.35 * hz(i, 92)) / lst.length, vel: cam ? vel * 0.85 : vel }); }); });
        // el camión va a la velocidad de su carril (nadie alcanza a nadie)
        VEH.forEach((q) => { if (q.cam) q.vel = 15 + 6 * hz(q.l, 90); });
        const flC = nC ? ctx.flota("carro", nC, { tamano: 1, lev: 0.12, orden: 6, luces: noche, semilla: p.semilla % 991 }) : null;
        const flK = nK ? ctx.flota("camion", nK, { tamano: 1, lev: 0.12, orden: 6, luces: noche, semilla: (p.semilla + 7) % 991 }) : null;

        return { id: p.id, M, E, W2, wd, mats, uPx, uT, gP, pP, cP, SEG, LADOS, ROWS, NCV, CS, gAg, ESC, SUB, flC, flK, VEH, V, fx, fy,
          H, N, ang0, ang1, epoca: p.epoca, UH, UR, UCM, meseta, zw, ruido, hz, concreto: !!p.concreto, lateral: !!p.corte_lateral,
          humedo: 0.12 * LL, angU: null, prof: null,
          C: { pasto: cPasto, arena: cArena, arenaO: cArenaO, conc: cConc, mojado: cMojado, asf: cAsf, humus: cHumus, base: cBase, relleno: cRelleno } };
      });
    },
    en(t, lista, ctx) {
      const { clamp, sombra } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // ---- el ángulo de la cara: el de su época, o el que va pasando durante un «transformar» sobre la pieza
        const angDe = (e) => (e === "abatido" ? s.ang1 : e === "corte" ? s.ang0 : null);
        let ang = s.epoca === "abatido" ? s.ang1 : s.ang0;
        const EP = ctx.cuadro.epoca && ctx.cuadro.epoca[s.id];
        if (EP) { const a0 = angDe(EP.de), a1 = angDe(EP.a);
          if (a0 !== null && a1 !== null) { const k = clamp((EP.u - 0.12) / 0.7, 0, 1); ang = a0 + (a1 - a0) * k * k * (3 - 2 * k); } }
        if (s.angU === null || Math.abs(ang - s.angU) > 1e-4) { s.angU = ang; rehacer(s, ang, sombra); }
        // ---- el agua que escurre por la cara: de donde la cara corta el agua subterránea hasta el pie
        const P = s.gAg.attributes.position.array, S = s.gAg.attributes.aS.array, Al = s.gAg.attributes.aA.array;
        const pr = s.prof;
        let i = 0;
        for (const r of s.ESC) {
          const f = ((r.f0 + t / r.T) % 1 + 1) % 1, a = pr.sE * (1 - f), q = enArco(pr, a);
          P.set(s.E(q[0] - 0.5, r.v, q[1] + 0.35), i * 3); S[i] = 1.4 * s.M; Al[i] = pr.sE > 0.5 ? 0.85 * clamp(f / 0.08, 0, 1) * (1 - clamp((f - 0.9) / 0.1, 0, 1)) : 0; i++;
        }
        // ---- el agua subterránea en el corte: avanza hacia la cara bajo su línea
        for (const r of s.SUB) {
          const f = ((r.f0 + t / r.T) % 1 + 1) % 1, u = s.UH - 6 - (s.UH - 6 - pr.uE) * f;
          const top = alturaEn(s, pr, u, r.sv * (VL0)), z = Math.min(s.zw(u), top - 0.4) - r.d * Math.max(2, Math.min(s.zw(u), top) + D0 - 2);
          P.set(s.E(u, r.sv * (VL0 + 0.6), z), i * 3); S[i] = 1.8 * s.M; Al[i] = 0.8 * clamp(f / 0.1, 0, 1) * (1 - clamp((f - 0.88) / 0.12, 0, 1)) * (z < top - 0.5 ? 1 : 0); i++;
        }
        s.gAg.attributes.position.needsUpdate = true; s.gAg.attributes.aA.needsUpdate = true; s.gAg.attributes.aS.needsUpdate = true;
        // ---- los vehículos
        const span = 2 * VL0 - 6;
        for (const q of s.VEH) {
          const ln = s.V.lanes[q.l], f = ((q.f0 + t * q.vel / span) % 1 + 1) % 1, v = ln.s > 0 ? -VL0 + 3 + span * f : VL0 - 3 - span * f;
          const [x, y] = s.W2(ln.u, v), dx = -ln.s * s.fy, dy = ln.s * s.fx, k = clamp(f / 0.03, 0, 1) * clamp((1 - f) / 0.03, 0, 1);
          (q.cam ? s.flK : s.flC).poner(q.k, x, y, dx, dy, k, 0, q.vel);
        }
        if (s.flC) s.flC.listo(); if (s.flK) s.flK.listo();
      }
    },
  };
  const VL0 = VL, D0 = D;
  // el perfil a lo largo de su arco (para el agua que baja por la cara): pr.pts [[u, z]], pr.s acumulado
  function enArco(pr, a) {
    const { pts, sa } = pr;
    for (let k = 1; k < pts.length; k++) if (a <= sa[k] || k === pts.length - 1) {
      const w = (a - sa[k - 1]) / Math.max(1e-6, sa[k] - sa[k - 1]), c = Math.min(1, Math.max(0, w));
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * c, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * c];
    }
    return pts[0];
  }
  function alturaEn(s, pr, u, v) {
    if (u <= 0) return 0;
    const pts = pr.pts;
    for (let k = 1; k < pts.length; k++) if (u <= pts[k][0]) { const w = (u - pts[k - 1][0]) / Math.max(1e-6, pts[k][0] - pts[k - 1][0]); return pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * w; }
    return s.meseta(u, v, pr.uc);
  }
  // rehace la pared, la meseta y los cortes laterales para un ángulo (función pura del ángulo)
  function rehacer(s, ang, sombra) {
    const P0 = MAQ.TALUDCORTE.perfil(ang, s.H, s.N), pts = P0.map((q) => [q[0], q[1]]), uc = pts[pts.length - 1][0];
    // el arco del perfil y dónde corta el agua subterránea (la cara queda mojada bajo ella)
    const sa = [0]; for (let k = 1; k < pts.length; k++) sa.push(sa[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    let sE = 0, uE = 0;
    for (let k = 1; k < pts.length; k++) {
      for (let j = 1; j <= 20; j++) { const w = j / 20, u = pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * w, z = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * w;
        if (z <= s.zw(u)) { sE = sa[k - 1] + (sa[k] - sa[k - 1]) * w; uE = u; } }
    }
    s.prof = { pts, sa, sE, uE: Math.max(uE, 0.5), uc };
    const { pP, cP, E, wd, ruido, hz } = s, c = { r: 0, g: 0, b: 0 };
    // el color de un punto de la pared o de la meseta
    const col = (u, v, z, clase, banco, out) => {
      const C0 = s.C;
      let base;
      const conc = s.concreto && (clase === "b" || (clase === "c" && banco === 0));
      if (clase === "m") {
        const fz = Math.min(1, Math.max(0, (u - uc) / 8));
        base = C0.pasto.clone().multiplyScalar(0.84 + 0.22 * ruido(u, v, 7, 3)).lerp(C0.arena, 0.5 * (1 - fz));
      } else if (conc) {
        const panel = 0.92 + 0.1 * hz(Math.floor((v + 400) / 4) * 13 + banco, 5);
        base = C0.conc.clone().multiplyScalar(panel * (0.95 + 0.06 * ruido(v, z, 3, 4)));
        const chorreo = ruido(v * 1.7, 0, 2.5, 6);
        if (chorreo < 0.32) base.multiplyScalar(0.8);
      } else {
        const g = ruido(v, z, 5, 1), surco = Math.abs(ruido(v, 0, 6, 2) - 0.5) < 0.05 ? 0.82 : 1;
        base = C0.arena.clone().lerp(C0.arenaO, 0.45 * ruido(v + 50, z, 14, 7)).multiplyScalar((0.9 + 0.14 * g) * surco);
      }
      // mojado bajo el agua subterránea (y un poco por la lluvia)
      const w = clase === "m" ? 0 : 1 - liso2(s.zw(u) - 1.6, s.zw(u) + 0.6, z);
      if (w > 0) base.lerp(conc ? C0.conc.clone().multiplyScalar(0.62).lerp(C0.mojado, 0.3) : C0.mojado, 0.85 * w);
      if (s.humedo > 0 && clase !== "m") base.multiplyScalar(1 - s.humedo);
      out.r = base.r; out.g = base.g; out.b = base.b;
    };
    // la pared por segmentos
    for (const sg of s.SEG) {
      const nv = 96;
      if (sg.k > 0) {
        const A = P0[sg.k - 1], B = P0[sg.k], du = B[0] - A[0], dz = B[1] - A[1], ln = Math.hypot(du, dz) || 1;
        const nW = wd(-dz / ln, 0, du / ln), l = sombra(nW[0], nW[1], nW[2]);
        for (let j = 0; j <= nv; j++) { const v = -VL0 + 2 * VL0 * j / nv;
          for (let i = 0; i <= sg.n; i++) { const w = i / sg.n, u = A[0] + du * w, z = A[1] + dz * w, o = (sg.o + j * (sg.n + 1) + i) * 3;
            pP.set(E(u, v, z), o); col(u, v, z, B[2], B[3], c); cP[o] = c.r * l; cP[o + 1] = c.g * l; cP[o + 2] = c.b * l; } }
      } else {
        for (let j = 0; j <= nv; j++) { const v = -VL0 + 2 * VL0 * j / nv;
          for (let i = 0; i <= sg.n; i++) { const u = uc + (s.UH - uc) * i / sg.n, z = s.meseta(u, v, uc), o = (sg.o + j * (sg.n + 1) + i) * 3;
            const gu = (s.meseta(u + 1, v, uc) - s.meseta(u - 1, v, uc)) / 2, gv = (s.meseta(u, v + 1, uc) - s.meseta(u, v - 1, uc)) / 2;
            const nn = wd(-gu, -gv, 1), nl = Math.hypot(nn[0], nn[1], nn[2]), l = sombra(nn[0] / nl, nn[1] / nl, nn[2] / nl);
            pP.set(E(u, v, z), o); col(u, v, z, "m", 0, c); cP[o] = c.r * l; cP[o + 1] = c.g * l; cP[o + 2] = c.b * l; } }
      }
    }
    s.gP.attributes.position.needsUpdate = true; s.gP.attributes.color.needsUpdate = true; s.gP.computeBoundingSphere();
    // los cortes laterales
    const us = [];
    for (let j = 0; j <= s.NCV; j++) us.push(-s.UR + (s.UR) * j / s.NCV);          // la vía y el valle (hasta u = 0)
    for (const sg of s.SEG) for (let i = 1; i <= sg.n; i++) {
      if (sg.k > 0) { const A = P0[sg.k - 1], B = P0[sg.k]; us.push(A[0] + (B[0] - A[0]) * i / sg.n); }
      else us.push(uc + (s.UH - uc) * i / sg.n);
    }
    const via = s.V;
    for (const L of s.LADOS) {
      const v = L.sv * VL0, nW = wd(0, L.sv, 0), l = sombra(nW[0], nW[1], nW[2]);
      for (let j = 0; j < s.CS; j++) {
        const u = us[j], top = alturaEn(s, s.prof, u, v), enCerro = u > 0.01;
        for (let k = 0; k < s.ROWS; k++) {
          const z = k === 0 ? top : k === 1 ? top - 0.6 : k === 2 ? top - 1.6 : (top - 1.6) + (-D0 - (top - 1.6)) * ((k - 2) / (s.ROWS - 3));
          const o = (k * s.CS + j) * 3;
          L.pos.set(E(u, v + L.sv * 0.02, z), o);
          let cc;
          const enVia = u < 0 && u > via.uB1 - 0.5;
          if (!enCerro) {
            cc = k === 0 ? (enVia ? s.C.asf : s.C.humus) : k === 1 ? (enVia ? s.C.base : s.C.humus) : s.C.relleno.clone().multiplyScalar(0.92 + 0.1 * ruido(u, z, 4, 8));
          } else if (k === 0 && u > uc + 2) cc = s.C.humus;
          else {
            const g = 0.88 + 0.16 * hz(Math.round(u * 3) * 977 + Math.round(z * 2) + (L.sv > 0 ? 7 : 0), 6);
            cc = s.C.arena.clone().multiplyScalar(g * (0.95 + 0.06 * ruido(u, z, 18, 9)));
            if (s.lateral) { const zz = s.zw(u), w = 1 - liso2(zz - 1.2, zz + 1.2, z); if (w > 0) cc.lerp(s.C.mojado, 0.9 * w); }
          }
          L.col[o] = cc.r * l; L.col[o + 1] = cc.g * l; L.col[o + 2] = cc.b * l;
        }
      }
      L.g.attributes.position.needsUpdate = true; L.g.attributes.color.needsUpdate = true; L.g.computeBoundingSphere();
      // la línea del agua: por las columnas del cerro (pegada a la superficie donde la cara ya la cortó)
      for (let j = 0; j < L.NL; j++) {
        const u = us[s.NCV + j], top = alturaEn(s, s.prof, u, v), z = Math.min(s.zw(u), top - 0.35);
        const A = E(u, v + L.sv * 0.5, z + 0.55), B = E(u, v + L.sv * 0.5, z - 0.55);
        L.lp.set(A, j * 6); L.lp.set(B, j * 6 + 3);
      }
      L.gl.attributes.position.needsUpdate = true; L.gl.computeBoundingSphere();
    }
  }
  function liso2(a, b, x) { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
