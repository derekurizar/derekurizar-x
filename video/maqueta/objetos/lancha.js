// Objeto «lancha» (ficha: lancha.json): una lancha de pasajeros de lago, genérica (≈ 8.6 × 2.1 m de fibra, sin marca, nombre
// ni número), con su toldo sobre cinco pares de parales, bancas de borda a borda, un motor fuera de borda con su caña, el
// lanchero de pie a popa con la mano en la caña y hasta 12 pasajeros sin rostro sentados y repartidos al centro, con o sin
// chaleco salvavidas (los chalecos que no se ponen quedan guardados a proa: a bordo, como verificó la referencia). A proa,
// la cubierta con el ancla y el cabo enrollado; a popa, el tanque de combustible y la caja de herramientas. En METROS (x
// adelante = proa, y arriba, z a su derecha = estribor; el origen en la línea de flotación, al centro). La dibujan las
// piezas que la `usa`n (actor, flujo; o una pieza propia con ctx.flota y la pose como objeto) con ctx.flota.
// EL CASCO es una malla propia de pantoque en V: costado abierto (toma el color de la instancia: `tinte`, una de
// `variantes`; el protagonista, en el acento), fondo más oscuro, la borda con su regala, la defensa de goma, la franja del
// costado y el toldo en el segundo color (`tinte2`), el espejo de popa plano donde se monta el motor.
// ARTICULADO (grupos con `padre`): `casco` (todo lo que flota: balance, cabeceo y arfada) → `motor` (se levanta amarrada, se
// vuelca un poco con la caña al navegar), `toldo`, `cabos` (las amarras a babor: amarrada y abordar), `guardados` (los
// chalecos apilados cuando nadie los lleva puestos), `rocio` (el agua que salta a proa al cabecear), `lanchero` → `lbrazo`
// (el brazo que señala: pide el chaleco al abordar) y `lc` (su chaleco); `p0…p11` (pasajeros sentados) → `c0…c11` (sus
// chalecos); `e0…e11` (los mismos de pie, mientras abordan) → `ec0…ec11`; `s0…s5` (de pie de más: la sobrecarga) → `sc0…sc5`.
// `estela` y `proa` (la espuma que deja la popa y la ola de proa) no siguen al casco: quedan en el agua.
// POSES (`est.pose`, nombre u objeto {nombre, …}): `amarrada` (motor arriba, amarras puestas, se mece apenas), `abordar`
// (desde que arranca la pose —`pose_desde`—, los pasajeros llegan por babor desde el muelle, pasan la borda y se sientan
// uno tras otro en `periodo` s; el lanchero señala), `navegar` (proa arriba, motor abajo, estela) y `cabecear` (el oleaje:
// cabeceo y balance fuertes con periodo `periodo`, la proa que salta y levanta rocío; `ola` 0–1 lo gradúa, para que una
// pieza de agua lo lleve con su fase). Cada una con sufijo `_sinchaleco`: los pasajeros sin chaleco, los chalecos guardados.
// Parámetros de la pose: `pasajeros` (0–12, defecto 8) o, desde el actor, `carga` (0–12; de 13 a 18, los de más van de pie:
// sobrecarga), `sobrecarga` (0–1: hasta 6 de pie y el casco más hundido y escorado), `chalecos` (false los quita), `toldo`
// (false lo quita), `ola` (0–1) y `periodo` (s). Sin pose: navega si avanza (> 0.3 m/s) o si nadie da la velocidad; quieta,
// amarrada y vacía (así se ve antes del `pose_desde` de un abordaje).
// De noche (`ES.noche`): luz de tope blanca a proa, luz de popa en su asta, luces de costado y la lámpara bajo el toldo.
// Todo es función pura de t. Sin colores escritos: ctx.tonos, ctx.COL y ctx.lin.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const TAU = 2 * Math.PI;
  const L = 8.6, AN = 2.1, FL = 0.14, SEAT = 0.56, XP = -L / 2;              // largo, manga, piso, asiento, espejo de popa
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  // la planta y el perfil del casco en s ∈ [−1, 1] (−1 popa, 1 proa)
  const media = (s) => s <= 0.15 ? (AN / 2) * (0.9 + 0.1 * s3((s + 1) / 0.55))
    : (AN / 2) * Math.pow(Math.max(0, 1 - Math.pow((s - 0.15) / 0.85, 2)), 0.62);
  const tope = (s) => 0.72 + 0.3 * Math.pow(Math.max(0, s), 2.2);                 // la borda: el arrufo sube a proa
  const pant = (s) => -0.04 + 0.54 * Math.pow(Math.max(0, (s - 0.3) / 0.7), 2);    // el pantoque (la arista)
  const quilla = (s) => -0.36 + 0.81 * Math.pow(Math.max(0, (s - 0.25) / 0.75), 2.2);
  const sx = (x) => x / (L / 2);
  const adentro = (x) => Math.max(0.05, media(sx(x)) - 0.1);                      // media manga por dentro en x
  // la sección de afuera: babor (borda → costado → pantoque → fondo) → quilla → estribor
  const seccion = (s) => {
    const x = s * L / 2, w = media(s), yt = tope(s), yc = Math.min(pant(s), yt - 0.05), yk = Math.min(quilla(s), yc - 0.02), ym = lerp(yt, yc, 0.55);
    const L1 = [[-w, yt], [-0.95 * w, ym], [-0.88 * w, yc], [-0.45 * w, lerp(yc, yk, 0.6)], [0, yk]];
    return L1.concat(L1.slice(0, 4).reverse().map(([z, y]) => [-z, y])).map(([z, y]) => [x, y, z]);
  };
  // una malla de triángulos con la normal hacia `hacia(p)` (se voltea si queda al revés)
  const malla = (T) => {
    const P = [];
    const tri = (a, b, c, h) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3, d = h(mx, my, mz);
      if (nx * d[0] + ny * d[1] + nz * d[2] < 0) P.push(...a, ...c, ...b); else P.push(...a, ...b, ...c);
    };
    const quad = (a, b, c, d, h) => { tri(a, b, c, h); tri(a, c, d, h); };
    const geo = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
    return { tri, quad, geo };
  };
  const NS = 36;
  const casco = (T) => {
    const S = []; for (let i = 0; i <= NS; i++) S.push(-1 + 2 * i / NS);
    const fuera = (x, y, z) => [0, (y - 0.3) * 0.35, z];
    const COST = malla(T), FON = malla(T);
    for (let i = 0; i < NS; i++) {
      const a = seccion(S[i]), b = seccion(S[i + 1]);
      for (let k = 0; k < a.length - 1; k++) (k < 2 || k >= a.length - 3 ? COST : FON).quad(a[k], b[k], b[k + 1], a[k + 1], fuera);
    }
    // el espejo de popa: plano, en abanico desde su centro
    const E = malla(T), sp = seccion(-1), cen = [XP, (tope(-1) + quilla(-1)) / 2, 0];
    for (let k = 0; k < sp.length - 1; k++) E.tri(cen, sp[k], sp[k + 1], () => [-1, 0, 0]);
    E.quad(sp[0], sp[sp.length - 1], [XP, tope(-1), 0], [XP, tope(-1), 0], () => [-1, 0, 0]);
    // por dentro: las paredes de la borda al piso y el piso (hasta la cubierta de proa, en s = 0.62)
    const IN = malla(T), PI_ = malla(T), RE = malla(T), CU = malla(T);
    const SI = S.filter((s) => s <= 0.64);
    const interior = (s) => { const x = s * L / 2, w = media(s), yt = tope(s);
      return [[x, yt - 0.01, -(w - 0.05)], [x, FL, -(w - 0.13)], [x, FL, w - 0.13], [x, yt - 0.01, w - 0.05]]; };
    for (let i = 0; i < SI.length - 1; i++) {
      const a = interior(SI[i]), b = interior(SI[i + 1]);
      IN.quad(a[0], b[0], b[1], a[1], () => [0, 0.3, 1]);
      IN.quad(a[2], b[2], b[3], a[3], () => [0, 0.3, -1]);
      PI_.quad(a[1], b[1], b[2], a[2], () => [0, 1, 0]);
      // la regala: la tapa de la borda entre el costado y la pared de adentro (más ancha: se lee el borde)
      const oa = seccion(SI[i]), ob = seccion(SI[i + 1]), n = oa.length - 1;
      RE.quad([oa[0][0], oa[0][1] + 0.025, oa[0][2] - 0.03], [ob[0][0], ob[0][1] + 0.025, ob[0][2] - 0.03], [b[0][0], b[0][1] + 0.025, b[0][2]], [a[0][0], a[0][1] + 0.025, a[0][2]], () => [0, 1, 0]);
      RE.quad([oa[n][0], oa[n][1] + 0.025, oa[n][2] + 0.03], [ob[n][0], ob[n][1] + 0.025, ob[n][2] + 0.03], [b[3][0], b[3][1] + 0.025, b[3][2]], [a[3][0], a[3][1] + 0.025, a[3][2]], () => [0, 1, 0]);
    }
    // el mamparo de popa (por dentro del espejo) y la cubierta de proa, apenas abombada, con su brazola
    { const a = interior(-1); IN.quad(a[0], a[1], a[2], a[3], () => [1, 0, 0]); }
    const SC = S.filter((s) => s >= 0.6);
    for (let i = 0; i < SC.length - 1; i++) {
      const a = seccion(SC[i]), b = seccion(SC[i + 1]), n = a.length - 1;
      const pa = [a[0][0], a[0][1] + 0.12 * (1 - SC[i]), 0], pb = [b[0][0], b[0][1] + 0.12 * (1 - SC[i + 1]), 0];
      CU.quad(a[0], b[0], pb, pa, () => [0, 1, 0]); CU.quad(pa, pb, b[n], a[n], () => [0, 1, 0]);
    }
    { // el mamparo de la cubierta de proa: de la cubierta al piso, de banda a banda
      const s = SC[0], x = s * L / 2, w = media(s) - 0.05, yt = tope(s), yp = yt + 0.12 * (1 - s);
      CU.quad([x, FL, -w], [x, FL, w], [x, yt, w], [x, yt, -w], () => [-1, 0, 0]);
      CU.tri([x, yt, -w], [x, yt, w], [x, yp, 0], () => [-1, 0, 0]); }
    return { costado: COST.geo(), fondo: FON.geo(), espejo: E.geo(), dentro: IN.geo(), piso: PI_.geo(), regala: RE.geo(), cubierta: CU.geo() };
  };
  // una tira a lo largo del costado (por fuera), entre dos alturas bajo la borda: la defensa y la franja
  const tira = (T, d0, d1, sale, desde, hasta) => {
    const M = malla(T), S = []; for (let i = 0; i <= NS; i++) { const s = -1 + 2 * i / NS; if (s >= desde && s <= hasta) S.push(s); }
    const en = (s, d, lado) => { const sec = seccion(s), g = sec[0], m = sec[1], yt = g[1], y = yt - d, k = cl(d / Math.max(0.01, yt - m[1]), 0, 1);
      return [g[0], y, lado * (Math.abs(g[2]) + (Math.abs(m[2]) - Math.abs(g[2])) * k + sale)]; };
    for (const lado of [-1, 1]) for (let i = 0; i < S.length - 1; i++) {
      const a0 = en(S[i], d0, lado), b0 = en(S[i + 1], d0, lado), a1 = en(S[i], d1, lado), b1 = en(S[i + 1], d1, lado);
      M.quad(a0, b0, b1, a1, () => [0, 0, lado]);
      if (sale > 0.02) { const a2 = [a0[0], a0[1], a0[2] - lado * sale], b2 = [b0[0], b0[1], b0[2] - lado * sale];
        M.quad(a2, b2, b0, a0, () => [0, 1, 0]); }
    }
    return M.geo();
  };
  // un cilindro de a a b (metros, ejes del objeto)
  const vara = (T, a, b, r0, r1, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CylinderGeometry(r1, r0, l, seg).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  const capsula = (T, a, b, r) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.001, d.length());
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CapsuleGeometry(r, l, 4, 10).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // LOS ASIENTOS: cinco bancas; los pasajeros se reparten del centro hacia afuera, en pares a babor y estribor
  const FILAS = [1.95, 0.9, -0.15, -1.2, -2.25];
  const ORDEN = [[2, -1], [2, 1], [1, -1], [3, 1], [1, 1], [3, -1], [2, 0], [0, -1], [4, 1], [0, 1], [4, -1], [1, 0]];
  const ASIENTOS = ORDEN.map(([f, l]) => [FILAS[f] - 0.08, l * 0.56]);
  // los de más (sobrecarga): de pie entre las bancas, en la borda y a proa
  const DEPIE = [[1.42, -0.62], [0.37, 0.62], [-0.68, -0.62], [-1.72, 0.62], [2.75, 0.0], [-2.95, -0.05]];
  const XL = XP + 0.95, ZL = 0.42;                                    // el lanchero, de pie a popa por estribor
  const CANA = [XP + 0.64, 0.96, 0.2];                                // la mano en la caña del motor
  const PIV_MOTOR = [XP - 0.1, 0.62, 0];
  const grupos = {
    casco: { pivote: [0, 0, 0] },
    motor: { pivote: PIV_MOTOR, padre: "casco" },
    toldo: { pivote: [0, 0.8, 0], padre: "casco" },
    cabos: { pivote: [0, 0.8, 0], padre: "casco" },
    guardados: { pivote: [2.6, 0.9, 0], padre: "casco" },
    rocio: { pivote: [L / 2 - 0.4, 0.2, 0], padre: "casco" },
    lanchero: { pivote: [XL, FL, ZL], padre: "casco" },
    lbrazo: { pivote: [XL, FL + 1.3, ZL + 0.22], padre: "lanchero" },
    lc: { pivote: [XL, FL + 1.1, ZL], padre: "lanchero" },
    estela: { pivote: [XP, 0, 0] },
    proa: { pivote: [L / 2 - 1.6, 0, 0] },
  };
  ASIENTOS.forEach(([x, z], j) => {
    grupos["p" + j] = { pivote: [x, SEAT, z], padre: "casco" };
    grupos["c" + j] = { pivote: [x, SEAT + 0.4, z], padre: "p" + j };
    grupos["e" + j] = { pivote: [x, FL, z], padre: "casco" };
    grupos["ec" + j] = { pivote: [x, FL + 1.1, z], padre: "e" + j };
  });
  DEPIE.forEach(([x, z], j) => {
    grupos["s" + j] = { pivote: [x, FL, z], padre: "casco" };
    grupos["sc" + j] = { pivote: [x, FL + 1.1, z], padre: "s" + j };
  });

  // la gente sin rostro: sentada (cadera en el asiento) o de pie (pies en y0); cada parte con su grupo
  const sentado = (T, P, x, z, C, g, gc) => {
    const y = SEAT, pon = (geo, color, gr) => P.push({ geo, color, grupo: gr || g });
    pon(B(T, 0.34, 0.15, 0.38, x, y, z), C.pant);
    for (const d of [-0.1, 0.1]) {
      pon(capsula(T, [x + 0.04, y + 0.08, z + d], [x + 0.42, y + 0.09, z + d * 1.1], 0.075), C.pant);
      pon(capsula(T, [x + 0.43, y + 0.06, z + d * 1.1], [x + 0.45, FL + 0.1, z + d * 1.1], 0.06), C.pant);
      pon(B(T, 0.23, 0.07, 0.11, x + 0.51, FL, z + d * 1.1), C.zap);
    }
    pon(capsula(T, [0, y + 0.22, 0], [-0.01, y + 0.45, 0], 0.17).scale(0.72, 1, 1.08).translate(x - 0.03, 0, z), C.ropa);
    pon(capsula(T, [x - 0.04, y + 0.53, z - 0.15], [x - 0.04, y + 0.53, z + 0.15], 0.07), C.ropa);
    pon(new T.CylinderGeometry(0.05, 0.055, 0.08, 10).translate(x - 0.03, y + 0.62, z), C.piel);
    pon(new T.SphereGeometry(0.105, 16, 12).scale(0.95, 1.08, 0.92).translate(x - 0.03, y + 0.76, z), C.piel);
    pon(new T.SphereGeometry(0.112, 16, 8, 0, TAU, 0, Math.PI * 0.55).scale(0.98, 1.05, 0.95).rotateZ(0.25).translate(x - 0.045, y + 0.775, z), C.pelo);
    for (const l of [-1, 1]) {
      const h = [x - 0.04, y + 0.53, z + l * 0.21], c = [x + 0.06, y + 0.3, z + l * 0.24], m = [x + 0.3, y + 0.2, z + l * 0.13];
      pon(capsula(T, h, c, 0.055), C.ropa); pon(capsula(T, c, m, 0.045), C.piel);
    }
    // el chaleco: frente y espalda más gruesos que el torso, el cuello inflado alrededor de la nuca y la correa
    pon(capsula(T, [0, y + 0.22, 0], [-0.005, y + 0.42, 0], 0.2).scale(0.8, 1, 1.08).translate(x - 0.03, 0, z), C.chal, gc);
    pon(new T.TorusGeometry(0.115, 0.05, 8, 18).rotateX(Math.PI / 2).scale(1, 1, 1.15).translate(x - 0.045, y + 0.6, z), C.chal, gc);
    pon(B(T, 0.03, 0.04, 0.3, x + 0.135, y + 0.3, z), C.correa, gc);
    pon(B(T, 0.02, 0.24, 0.03, x + 0.14, y + 0.2, z), C.correa, gc);
  };
  const dePie = (T, P, x, z, C, g, gc, lanchero) => {
    const y = FL, pon = (geo, color, gr) => P.push({ geo, color, grupo: gr || g });
    for (const d of [-0.1, 0.1]) {
      pon(capsula(T, [x, y + 0.12, z + d], [x, y + 0.86, z + d], 0.07), C.pant);
      pon(B(T, 0.24, 0.07, 0.11, x + 0.05, y, z + d), C.zap);
    }
    pon(B(T, 0.24, 0.16, 0.36, x, y + 0.82, z), C.pant);
    pon(capsula(T, [0, y + 1.0, 0], [0, y + 1.22, 0], 0.17).scale(0.72, 1, 1.08).translate(x, 0, z), C.ropa);
    pon(capsula(T, [x, y + 1.33, z - 0.16], [x, y + 1.33, z + 0.16], 0.07), C.ropa);
    pon(new T.CylinderGeometry(0.05, 0.055, 0.08, 10).translate(x, y + 1.42, z), C.piel);
    pon(new T.SphereGeometry(0.105, 16, 12).scale(0.95, 1.08, 0.92).translate(x, y + 1.56, z), C.piel);
    if (lanchero) {   // la gorra con su visera
      pon(new T.SphereGeometry(0.115, 16, 8, 0, TAU, 0, Math.PI * 0.5).translate(x - 0.005, y + 1.585, z), C.gorra);
      pon(new T.CylinderGeometry(0.09, 0.09, 0.015, 14, 1, false, 0, Math.PI).scale(1.25, 1, 1).translate(x + 0.08, y + 1.6, z), C.gorra);
    } else pon(new T.SphereGeometry(0.112, 16, 8, 0, TAU, 0, Math.PI * 0.55).scale(0.98, 1.05, 0.95).rotateZ(0.25).translate(x - 0.015, y + 1.575, z), C.pelo);
    for (const l of [-1, 1]) {
      if (lanchero && l === 1) continue;                                // el brazo derecho del lanchero es `lbrazo`
      const h = [x, y + 1.33, z + l * 0.22];
      const m = lanchero ? CANA : [x + 0.05, y + 0.82, z + l * 0.27], c = [(h[0] + m[0]) / 2 + (lanchero ? 0 : 0.01), (h[1] + m[1]) / 2, (h[2] + m[2]) / 2 + l * 0.03];
      pon(capsula(T, h, c, 0.055), C.ropa); pon(capsula(T, c, m, 0.045), C.piel);
      pon(new T.SphereGeometry(0.05, 8, 6).translate(...m), C.piel);
    }
    pon(capsula(T, [0, y + 1.0, 0], [0, y + 1.2, 0], 0.2).scale(0.8, 1, 1.08).translate(x, 0, z), C.chal, gc);
    pon(new T.TorusGeometry(0.115, 0.05, 8, 18).rotateX(Math.PI / 2).scale(1, 1, 1.15).translate(x - 0.015, y + 1.4, z), C.chal, gc);
    pon(B(T, 0.03, 0.04, 0.3, x + 0.165, y + 1.08, z), C.correa, gc);
  };

  MAQ.OBJETOS.lancha = {
    medidas: { largo_m: L, ancho_m: AN, alto_m: 2.1 },
    poses: ["amarrada", "abordar", "navegar", "cabecear", "amarrada_sinchaleco", "abordar_sinchaleco", "navegar_sinchaleco", "cabecear_sinchaleco"],
    grupos,
    // la fibra del casco por instancia (de tonos del estilo): claros de lancha, ninguno de marca
    variantes(ctx) {
      const t = ctx.tonos, C = (k) => ctx.lin(ctx.COL[k]);
      if (ctx.ES.modo === 1) return [t.secundario.clone().multiplyScalar(0.85), C("costa").multiplyScalar(0.9), t.techo.clone().multiplyScalar(1.2), t.secundario.clone().lerp(C("costa"), 0.5)];
      return [t.muro.clone(), t.muro.clone().lerp(C("costa"), 0.5), t.muro.clone().lerp(t.secundario, 0.18), t.muro.clone().lerp(t.arena, 0.35), C("costa").multiplyScalar(0.92)];
    },
    // el toldo y la franja del costado: lonas de tonos del estilo (nunca el acento)
    variantes2(ctx) {
      const t = ctx.tonos, C = (k) => ctx.lin(ctx.COL[k]);
      if (ctx.ES.modo === 1) return [t.secundario.clone().lerp(t.muro, 0.4), C("mar").lerp(C("costa"), 0.45), t.techo.clone().lerp(t.muro, 0.3)];
      return [C("mar").lerp(t.linea, 0.25), t.secundario.clone().lerp(t.linea, 0.2), t.bien.clone().lerp(t.linea, 0.35), t.techo.clone().lerp(t.linea, 0.15), C("mar").lerp(t.muro, 0.3)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), noche = !!ES.noche;
      const gris = (v) => new T.Color(v, v, v), luces = lin(COL.luces);
      const P = [], pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));
      const CA = { grupo: "casco" };
      const H = casco(T);
      // EL CASCO: el costado en el color de la instancia, el fondo más oscuro, la regala clara, por dentro en sombra
      pon(H.costado, gris(1.0), { grupo: "casco", tinte: true });
      pon(H.fondo, gris(0.62), { grupo: "casco", tinte: true });
      pon(H.espejo, gris(0.85), { grupo: "casco", tinte: true });
      pon(H.dentro, gris(0.8), { grupo: "casco", tinte: true });
      pon(H.piso, tonos.linea.clone().lerp(tonos.muro, 0.55), CA);
      pon(H.regala, gris(1.12), { grupo: "casco", tinte: true });
      pon(H.cubierta, gris(1.04), { grupo: "casco", tinte: true });
      // la franja del costado (segundo color) y la defensa de goma bajo la borda
      pon(tira(T, 0.17, 0.27, 0.008, -1, 0.97), blanco, { grupo: "casco", tinte2: true });
      pon(tira(T, 0.0, 0.07, 0.045, -1, 0.96), tonos.linea.clone().lerp(tonos.muro, 0.2), CA);
      // la roda: un perfil a proa que sube de la quilla a la borda
      { const pts = []; for (let i = 0; i <= 8; i++) { const s = 0.82 + 0.18 * i / 8, sec = seccion(s); pts.push([sec[0][0] + 0.01, sec[4][1], 0]); }
        pts.push([L / 2 + 0.03, tope(1) + 0.02, 0]);
        for (let i = 0; i < pts.length - 1; i++) pon(vara(T, pts[i], pts[i + 1], 0.035, 0.035, 8), tonos.linea.clone().lerp(tonos.muro, 0.35), CA); }
      // el piso: tablillas (listones) sobre el fondo
      for (let k = -3; k <= 3; k++) pon(B(T, 5.6, 0.015, 0.05, -0.5, FL + 0.003, k * 0.18), tonos.linea.clone().lerp(tonos.muro, 0.4), CA);
      // LAS BANCAS de borda a borda, con su pata al centro y su listón de canto
      const madera = noche ? tonos.techo.clone().lerp(tonos.muro, 0.4) : tonos.arena.clone().lerp(tonos.techo, 0.45);
      for (const x of FILAS) {
        const w = 2 * adentro(x) + 0.06;
        pon(B(T, 0.34, 0.045, w, x - 0.08, SEAT - 0.045, 0), madera, CA);
        pon(B(T, 0.04, 0.06, w, x + 0.08, SEAT - 0.09, 0), madera.clone().multiplyScalar(0.8), CA);
        for (const z of [-0.45, 0.45]) pon(B(T, 0.06, SEAT - 0.045 - FL, 0.06, x - 0.08, FL, z), madera.clone().multiplyScalar(0.7), CA);
      }
      // A PROA: el ancla sobre la cubierta, el cabo enrollado y la bita; A POPA: tanque de combustible, caja de herramientas y bitas
      const metal = tonos.muro.clone().lerp(tonos.linea, 0.45), cabo = tonos.arena.clone().lerp(tonos.muro, 0.3);
      const yC = (x) => tope(sx(x)) + 0.12 * (1 - sx(x)) - 0.02;
      { const xa = 3.62, ya = yC(xa);   // el ancla tendida a lo largo, con su arganeo y sus dos uñas
        pon(new T.CylinderGeometry(0.025, 0.025, 0.46, 12).rotateZ(Math.PI / 2).translate(xa, ya + 0.03, -0.12), metal, CA);
        pon(new T.TorusGeometry(0.05, 0.012, 6, 12).rotateX(Math.PI / 2).translate(xa + 0.26, ya + 0.03, -0.12), metal, CA);
        for (const l of [-1, 1]) pon(B(T, 0.2, 0.03, 0.07, 0, 0, 0).rotateY(l * 0.55).translate(xa - 0.24, ya + 0.01, -0.12 + l * 0.08), metal, CA);
        pon(new T.CylinderGeometry(0.02, 0.02, 0.26, 10).rotateX(Math.PI / 2).translate(xa - 0.2, ya + 0.03, -0.12), metal, CA);
        const xr = 3.2, yr = yC(xr);     // el cabo del ancla, enrollado
        pon(new T.TorusGeometry(0.17, 0.035, 8, 22).rotateX(Math.PI / 2).translate(xr, yr + 0.03, 0.18), cabo, CA);
        pon(new T.TorusGeometry(0.12, 0.035, 8, 20).rotateX(Math.PI / 2).translate(xr, yr + 0.08, 0.18), cabo, CA);
        const xb = 4.05, yb = yC(xb);    // la bita de proa
        pon(new T.CylinderGeometry(0.035, 0.045, 0.12, 12).translate(xb, yb, 0), metal, CA);
        pon(B(T, 0.04, 0.03, 0.18, xb, yb + 0.1, 0), metal, CA); }
      pon(B(T, 0.42, 0.28, 0.3, XP + 0.5, FL, -0.55), tonos.mal.clone().lerp(tonos.linea, 0.35), CA);     // el tanque
      pon(new T.CylinderGeometry(0.035, 0.035, 0.05, 10).translate(XP + 0.6, FL + 0.28, -0.55), tonos.linea, CA);
      pon(vara(T, [XP + 0.35, FL + 0.2, -0.55], [XP + 0.08, 0.66, -0.12], 0.012, 0.012, 6), tonos.linea, CA);  // la manguera
      pon(B(T, 0.4, 0.2, 0.24, XP + 1.45, FL, -0.62), metal.clone().lerp(tonos.bien, 0.25), CA);          // herramientas
      pon(B(T, 0.08, 0.03, 0.04, XP + 1.45, FL + 0.2, -0.62), tonos.linea, CA);
      for (const l of [-1, 1]) {
        pon(new T.CylinderGeometry(0.03, 0.04, 0.1, 10).translate(XP + 0.28, tope(-1) + 0.02, l * 0.8), metal, CA);
        pon(B(T, 0.18, 0.03, 0.04, XP + 0.28, tope(-1) + 0.1, l * 0.8), metal, CA);
      }
      // las luces de navegación: de día apagadas (su caja), de noche encendidas
      const lz = noche ? 1 : 0;
      pon(new T.CylinderGeometry(0.018, 0.018, 0.4, 8).translate(3.9, yC(3.9) + 0.2, 0.12), metal, CA);
      pon(new T.SphereGeometry(0.05, 10, 8).translate(3.9, yC(3.9) + 0.42, 0.12), noche ? luces : gris(0.9), { grupo: "casco", luz: lz });
      for (const l of [-1, 1]) { const xl = 2.55, w = media(sx(xl));
        pon(B(T, 0.12, 0.06, 0.04, xl, tope(sx(xl)) - 0.09, l * (w + 0.03)), noche ? (l > 0 ? tonos.bien : tonos.mal).clone().lerp(luces, 0.2) : (l > 0 ? tonos.bien : tonos.mal).clone().multiplyScalar(0.6), { grupo: "casco", luz: lz * 0.85 }); }
      pon(new T.CylinderGeometry(0.02, 0.02, 1.25, 8).translate(XP + 0.12, tope(-1) + 0.62, -0.78), metal, CA);
      pon(new T.SphereGeometry(0.05, 10, 8).translate(XP + 0.12, tope(-1) + 1.27, -0.78), noche ? luces : gris(0.9), { grupo: "casco", luz: lz });
      // EL MOTOR fuera de borda: soporte en el espejo, pierna, placa, cola con su hélice, capota redondeada y la caña
      const MO = { grupo: "motor" }, cap = tonos.linea.clone().lerp(tonos.muro, 0.18), pie = tonos.linea.clone().lerp(tonos.muro, 0.32);
      const xm = XP - 0.28;
      pon(B(T, 0.16, 0.3, 0.22, XP - 0.08, 0.5, 0), pie, MO);
      pon(B(T, 0.16, 0.18, 0.36, XP - 0.06, tope(-1) - 0.08, 0), pie, MO);
      pon(capsula(T, [xm, -0.28, 0], [xm, 0.62, 0], 0.075).scale(1.4, 1, 0.75).translate(-xm * 0.4, 0, 0), pie, MO);
      pon(B(T, 0.5, 0.025, 0.3, xm - 0.04, -0.2, 0), pie, MO);
      pon(capsula(T, [xm + 0.12, -0.42, 0], [xm - 0.24, -0.42, 0], 0.065), pie, MO);
      pon(B(T, 0.18, 0.16, 0.025, xm - 0.04, -0.62, 0), pie, MO);
      for (let k = 0; k < 3; k++) pon(B(T, 0.04, 0.2, 0.1, 0, 0, 0).rotateX(k * TAU / 3 + 0.3).translate(xm - 0.32, -0.42, 0), pie, MO);
      pon(new T.SphereGeometry(0.27, 18, 12).scale(1.25, 0.95, 0.78).translate(xm, 0.98, 0), cap, MO);
      pon(B(T, 0.55, 0.3, 0.38, xm - 0.01, 0.62, 0), cap, MO);
      pon(B(T, 0.58, 0.035, 0.4, xm - 0.01, 0.9, 0), cap.clone().lerp(tonos.muro, 0.45), MO);           // la junta de la capota
      pon(B(T, 0.06, 0.12, 0.3, xm - 0.3, 0.7, 0), cap.clone().multiplyScalar(0.7), MO);               // la rejilla de atrás
      pon(vara(T, [xm + 0.25, 0.82, 0.04], CANA, 0.03, 0.026, 10), pie, MO);                           // la caña
      pon(capsula(T, [CANA[0] - 0.12, CANA[1] + 0.01, CANA[2] - 0.035], [CANA[0] + 0.06, CANA[1] + 0.02, CANA[2] + 0.01], 0.034), tonos.linea, MO);
      // EL TOLDO: parales a la borda y un techo de lona en arco (tablillas que se leen por los dos lados) con su fleco
      const TO = { grupo: "toldo" }, xt0 = -2.75, xt1 = 2.4, yT = 2.16, RA = 2.6;
      for (const x of [xt0 + 0.05, -1.7, -0.15, 1.0, xt1 - 0.05]) for (const l of [-1, 1]) {
        const z = l * (adentro(x) + 0.02), yb = tope(sx(x));
        pon(new T.CylinderGeometry(0.022, 0.022, yT - yb - 0.05, 12).translate(x, (yT + yb - 0.05) / 2, z), metal, TO);
        pon(new T.CylinderGeometry(0.035, 0.035, 0.04, 12).translate(x, yb + 0.02, z), metal, TO);
      }
      const NA = 12, th = Math.asin(1.08 / RA), yc = yT - RA;
      for (let k = 0; k < NA; k++) {
        const a = -th + 2 * th * (k + 0.5) / NA, w = 2 * RA * Math.sin(th / NA) + 0.012;
        pon(B(T, xt1 - xt0 + 0.2, 0.03, w, 0, -0.015, 0).rotateX(a).translate((xt0 + xt1) / 2, yc + RA * Math.cos(a), RA * Math.sin(a)), blanco, { grupo: "toldo", tinte2: true });
      }
      for (const x of [xt0 - 0.1, xt1 + 0.1]) pon(B(T, 0.04, 0.03, 2.1, x, yT - 0.15, 0), metal, TO);
      for (const l of [-1, 1]) { const z = l * RA * Math.sin(th), y = yc + RA * Math.cos(th);
        for (let k = 0; k < 16; k++) { const x = xt0 - 0.08 + (xt1 - xt0 + 0.16) * (k + 0.5) / 16;
          pon(B(T, (xt1 - xt0) / 16 - 0.03, 0.13, 0.02, x, y - 0.14, z + l * 0.01), blanco, { grupo: "toldo", tinte2: true }); }
        pon(B(T, xt1 - xt0 + 0.2, 0.03, 0.03, (xt0 + xt1) / 2, y - 0.02, z), metal, TO); }
      pon(new T.CylinderGeometry(0.07, 0.09, 0.06, 12).translate(-0.15, yT - 0.12, 0), noche ? luces : gris(0.85), { grupo: "toldo", luz: noche ? 0.9 : 0 });
      // LAS AMARRAS a babor (hacia el muelle): de la bita de proa y de la de popa, con su seno
      const CB = { grupo: "cabos" }, catena = (a, b, n, cae) => { for (let k = 0; k < n; k++) {
        const u0 = k / n, u1 = (k + 1) / n, p = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - cae * 4 * u * (1 - u), lerp(a[2], b[2], u)];
        pon(vara(T, p(u0), p(u1), 0.02, 0.02, 6), cabo, CB); } };
      catena([4.05, yC(4.05) + 0.1, -0.05], [4.6, 0.58, -(AN / 2 + 1.0)], 6, 0.18);
      catena([XP + 0.28, tope(-1) + 0.1, -0.8], [XP - 0.4, 0.58, -(AN / 2 + 1.0)], 6, 0.15);
      // LOS CHALECOS GUARDADOS (cuando nadie los lleva puestos): una pila bajo la cubierta de proa, a la vista
      const chal = tonos.medio.clone().lerp(tonos.mal, noche ? 0.15 : 0.3), correa = tonos.linea.clone().lerp(tonos.muro, 0.2);
      for (let k = 0; k < 6; k++) { const x = 2.78 + 0.05 * (k % 2), z = -0.3 + 0.3 * Math.floor(k / 2), y = yC(x) - 0.03 + 0.085 * (k % 2);
        pon(B(T, 0.3, 0.085, 0.26, x, y, z + (k % 2) * 0.04), chal, { grupo: "guardados" });
        pon(B(T, 0.02, 0.09, 0.265, x + 0.07, y, z + (k % 2) * 0.04), correa, { grupo: "guardados" }); }
      // EL ROCÍO a proa: gotas y láminas que saltan hacia los costados (crecen con el golpe de la ola)
      const costa = lin(COL.costa), LUZ = noche ? 0.1 : 0.35;
      const espuma = (f) => tonos.agua.clone().lerp(costa, (noche ? 0.45 : 0.62) * (1 - 0.6 * f));
      for (const l of [-1, 1]) for (let k = 0; k < 9; k++) {
        const u = k / 8, x = L / 2 - 0.5 - 0.9 * u, z = l * (0.75 + 0.9 * u + 0.15 * Math.sin(k * 2.3)), y = 0.35 + 0.7 * Math.sin(Math.PI * (0.25 + 0.6 * u));
        pon(new T.SphereGeometry(0.09 + 0.06 * (1 - u), 8, 6).scale(1.4, 0.7, 1).translate(x, y, z), espuma(u * 0.6), { grupo: "rocio", luz: LUZ });
      }
      // LA ESTELA: la espuma revuelta tras el motor y los dos brazos en V; la ola de proa a los costados
      for (let k = 0; k < 5; k++) pon(new T.CylinderGeometry(1, 1, 0.02, 14).scale(0.5 + 0.18 * k, 1, 0.32 + 0.1 * k).translate(XP - 0.6 - 0.75 * k, 0.025, 0), espuma(0.1 + 0.15 * k), { grupo: "estela", luz: LUZ });
      for (const l of [-1, 1]) for (let k = 0; k < 9; k++) {
        const f = k / 8, cx = XP - 0.6 - k * 1.25, cz = l * (0.55 + k * 0.48);
        pon(new T.CylinderGeometry(1, 1, 0.02, 12).scale(0.7 - 0.2 * f, 1, 0.1 - 0.05 * f).rotateY(l * 0.36).translate(cx, 0.02, cz), espuma(f), { grupo: "estela", luz: LUZ });
      }
      for (const l of [-1, 1]) for (let k = 0; k < 4; k++) {
        const x = L / 2 - 1.4 - k * 0.6, z = l * (media(sx(L / 2 - 1.4)) + 0.12 + k * 0.22);
        pon(new T.CylinderGeometry(1, 1, 0.03, 12).scale(0.45, 1, 0.09).rotateY(l * 0.42).translate(x, 0.03, z), espuma(0.15 * k), { grupo: "proa", luz: LUZ });
      }
      // LA GENTE: el lanchero de pie a popa (gorra; su brazo derecho en `lbrazo`), los pasajeros sentados (p) y los mismos
      // de pie cuando abordan (e), y los de más de la sobrecarga (s). Ropa por persona, de tonos del estilo; sin rostro.
      const pieles = ES.dia ? [lin(COL.tierra_media).lerp(tonos.secundario, 0.28), lin(COL.tierra_media).lerp(tonos.techo, 0.35), lin(COL.tierra_media).multiplyScalar(0.78)]
        : [tonos.secundario.clone().lerp(tonos.techo, 0.4), tonos.secundario.clone().lerp(tonos.techo, 0.6), tonos.techo.clone().multiplyScalar(0.9)];
      const ropas = ES.dia ? [tonos.secundario.clone().lerp(tonos.arena, 0.3), lin(COL.mar).lerp(tonos.linea, 0.3), tonos.muro.clone(), tonos.techo.clone().lerp(tonos.muro, 0.2), tonos.bien.clone().lerp(tonos.muro, 0.35), tonos.linea.clone().lerp(tonos.muro, 0.35), lin(COL.tierra_alta).multiplyScalar(0.9)]
        : [tonos.secundario.clone().lerp(tonos.muro, 0.3), tonos.muro.clone(), tonos.arena.clone().lerp(tonos.muro, 0.5), tonos.techo.clone().lerp(tonos.muro, 0.4)];
      const pants = [tonos.linea.clone().lerp(tonos.muro, 0.3), lin(COL.mar).lerp(tonos.linea, 0.55), tonos.arena.clone().lerp(tonos.linea, 0.45)];
      const pelo = tonos.linea.clone().multiplyScalar(0.55);
      const vest = (j) => ({ piel: pieles[(j * 7 + 1) % pieles.length], ropa: ropas[(j * 5 + 2) % ropas.length], pant: pants[(j * 3) % pants.length],
        zap: tonos.linea.clone().multiplyScalar(0.7), pelo, chal, correa, gorra: tonos.secundario.clone().lerp(tonos.linea, 0.4) });
      dePie(T, P, XL, ZL, Object.assign(vest(13), { ropa: tonos.muro.clone().lerp(tonos.secundario, 0.25) }), "lanchero", "lc", true);
      { const C = vest(13), h = [XL, FL + 1.33, ZL + 0.22], c = [XL + 0.04, FL + 1.06, ZL + 0.27], m = [XL + 0.12, FL + 0.82, ZL + 0.26];
        pon(capsula(T, h, c, 0.055), tonos.muro.clone().lerp(tonos.secundario, 0.25), { grupo: "lbrazo" });
        pon(capsula(T, c, m, 0.045), C.piel, { grupo: "lbrazo" });
        pon(new T.SphereGeometry(0.05, 8, 6).translate(...m), C.piel, { grupo: "lbrazo" }); }
      ASIENTOS.forEach(([x, z], j) => { sentado(T, P, x, z, vest(j), "p" + j, "c" + j); dePie(T, P, x, z, vest(j), "e" + j, "ec" + j, false); });
      DEPIE.forEach(([x, z], j) => dePie(T, P, x, z, vest(20 + j), "s" + j, "sc" + j, false));
      return P.filter((p) => p.geo.attributes.position.count > 0);
    },
    // la pose en t (pura): el mecido del casco por pose, el motor, el abordaje uno por uno, la sobrecarga y la estela
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const PO = E.pose && typeof E.pose === "object" ? E.pose : {};
      let nom = (E.pose && typeof E.pose === "object" ? (PO.nombre || PO.pose) : E.pose) || "";
      const sin = /_sinchaleco$/.test(nom); nom = nom.replace(/_sinchaleco$/, "");
      const pedida = !!nom;      // sin pose pedida (o antes de su `pose_desde`) y quieta: amarrada y vacía, lista para abordar
      if (!nom) nom = vel === null || vel > 0.3 ? "navegar" : "amarrada";
      const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
      const carga = num(PO.carga, null);
      const n = Math.round(cl(num(PO.pasajeros, carga === null ? (!pedida && nom === "amarrada" ? 0 : 8) : Math.min(12, carga)), 0, 12));
      const extra = Math.round(cl(PO.sobrecarga !== undefined ? 6 * num(+PO.sobrecarga, 0) : carga !== null && carga > 12 ? carga - 12 : 0, 0, 6));
      const sobre = extra / 6;
      const chal = !sin && PO.chalecos !== false && PO.chalecos !== 0;
      const toldo = PO.toldo !== false && PO.toldo !== 0;
      const ola = cl(num(PO.ola, 1), 0, 1);
      const f = h(i, 63) * TAU, R = {};
      // EL MECIDO por pose: amarrada apenas; navegando con la proa arriba y la vibración del motor; con oleaje, fuerte
      let roll, pitch, heave;
      const w = TAU * t / (3.4 + 0.8 * h(i, 64)) + f;
      if (nom === "cabecear") {
        const per = num(PO.periodo, 2.6 + 0.4 * h(i, 65)), wo = TAU * t / per + f, a = 0.25 + 0.75 * ola;
        pitch = a * (0.11 * Math.sin(wo) + 0.03 * Math.sin(2 * wo + 0.7)) + 0.02;
        roll = a * 0.075 * Math.sin(wo * 0.61 + 1.1) + 0.02 * Math.sin(wo * 1.7);
        heave = a * 0.2 * Math.sin(wo + 0.9);
        // el golpe de la proa contra la ola: el rocío salta cuando la proa baja
        const golpe = Math.pow(Math.max(0, -Math.sin(wo - 0.35)), 3) * a;
        R.rocio = [0, 0, 0, 0, 0, 0, Math.max(0.001, golpe * (0.7 + 0.3 * ola))];
      } else if (nom === "navegar") {
        pitch = 0.055 + 0.008 * Math.sin(w * 1.9) + 0.003 * Math.sin(t * 47 + f);
        roll = 0.015 * Math.sin(w) + 0.002 * Math.sin(t * 53 + f);
        heave = 0.03 * Math.sin(w * 1.3 + 0.4) + 0.06;
      } else {
        pitch = 0.008 * Math.sin(w * 0.73 + 1.3); roll = 0.022 * Math.sin(w); heave = 0.018 * Math.sin(w * 1.21 + 0.4);
      }
      // la sobrecarga: el casco más hundido, escorado hacia donde van los de pie, y más lento en subir
      heave -= 0.14 * sobre; roll += 0.035 * sobre; pitch -= 0.02 * sobre;
      if (!R.rocio) R.rocio = [0, 0, 0, 0, 0, 0, 0];
      R.casco = [roll, 0, pitch, 0, heave, 0];
      // EL MOTOR: arriba amarrada (la cola fuera del agua), abajo navegando; la caña se mueve un poco con el rumbo
      const arriba = nom === "amarrada" || nom === "abordar";
      R.motor = [0, arriba ? 0 : 0.05 * Math.sin(w * 0.9 + 0.5), arriba ? -0.62 : 0];
      R.toldo = [0, 0, 0, 0, 0, 0, toldo ? 1 : 0];
      R.cabos = [0, 0, 0, 0, 0, 0, arriba ? 1 : 0];
      R.guardados = [0, 0, 0, 0, 0, 0, chal ? 0 : 1];
      // EL LANCHERO: se balancea con el bote; al abordar señala (el brazo sube y marca) y al navegar mira adelante
      const bal = -roll * 0.6;
      R.lanchero = [bal, nom === "abordar" ? 0.45 : 0, 0];
      R.lc = [0, 0, 0, 0, 0, 0, chal ? 1 : 0];
      if (nom === "abordar") {
        const g = Math.sin(TAU * t / 1.3 + f);
        R.lbrazo = [-0.15, 0, 1.2 + 0.18 * g];
      } else R.lbrazo = [nom === "navegar" ? 0.05 : 0, 0, nom === "cabecear" ? 0.1 * Math.sin(w * 2) : 0];
      // LOS PASAJEROS: sentados (p) o, al abordar, de pie (e) mientras llegan por babor y se sientan uno tras otro
      const AN_ = MAQ.ANIMAR, per = Math.max(2.5, num(PO.periodo, 7)), D = 1.7;
      for (let j = 0; j < 12; j++) {
        const [xs, zs] = ASIENTOS[j], esta = j < n;
        let sent = esta ? 1 : 0, pie = 0, dp = [0, 0, 0], ry = 0, drop = 0, agacha = 0;
        if (esta && nom === "abordar") {
          const tj = 0.3 + j * Math.max(0, per - D - 0.4) / Math.max(1, n - 1), u = (t - tj) / D;
          if (u < 0) { sent = 0; pie = 0; }
          else if (u < 1) {
            sent = 0; pie = 1;
            // del muelle (babor, afuera) por la borda al piso, frente a su banca
            const w0 = media(sx(xs)), A = [xs - 1.3, 0.56 - FL, -(w0 + 0.9)], Bq = [xs - 0.2, 0.05, -(w0 - 0.3)], C = [xs - 0.42, 0, zs];
            let p;
            // camina por el muelle, se agacha bajo el toldo y baja al piso por encima de la borda, y va a su banca
            if (u < 0.35) { const k = s3(u / 0.35); p = [lerp(A[0], xs - 0.1, k), A[1] + 0.04 * Math.abs(Math.sin(u * 30)), lerp(A[2], -(w0 + 0.4), k)]; ry = -0.43; }
            else if (u < 0.62) { const k = (u - 0.35) / 0.27, kk = s3(k); p = [lerp(xs - 0.1, Bq[0], kk), lerp(A[1], 0.05, kk) + 0.08 * Math.sin(Math.PI * k), lerp(-(w0 + 0.4), Bq[2], kk)];
              ry = -Math.PI / 2; agacha = 0.38 * Math.sin(Math.PI * Math.min(1, k * 1.15)); }
            else { const k = s3((u - 0.62) / 0.38); p = [lerp(Bq[0], C[0], k), 0.05 * (1 - k), lerp(Bq[2], C[2], k)]; ry = -Math.PI / 2 * (1 - k); agacha = 0.12 * (1 - k); }
            dp = [p[0] - xs, p[1], p[2] - zs];
          } else {
            const k = Math.min(1, (u - 1) / 0.35);
            drop = AN_ ? 0.12 * (1 - AN_.sobrepaso(k, 1.2)) : 0.12 * (1 - s3(k));
          }
        }
        // sentados se mecen un poco con el bote (contra el balance) y, con oleaje, se agarran (el torso se inclina)
        const mec = nom === "cabecear" ? -roll * 0.5 : -roll * 0.25;
        R["p" + j] = [mec, 0, nom === "cabecear" ? -pitch * 0.3 : 0, 0, drop, 0, sent];
        R["c" + j] = [0, 0, 0, 0, 0, 0, chal ? 1 : 0];
        R["e" + j] = [agacha, ry, 0, dp[0], dp[1], dp[2], pie];
        R["ec" + j] = [0, 0, 0, 0, 0, 0, chal ? 1 : 0];
      }
      for (let j = 0; j < 6; j++) {
        const b = Math.sin(TAU * t / 2.1 + j * 1.7) * 0.03;
        R["s" + j] = [-roll * 0.8 + b, 0, 0, 0, 0, 0, j < extra ? 1 : 0];
        R["sc" + j] = [0, 0, 0, 0, 0, 0, chal ? 1 : 0];
      }
      // LA ESTELA y la ola de proa: crecen con la marcha (sin velocidad dada, con la pose)
      const marcha = nom === "navegar" ? (vel === null ? 1 : ctx.suave(0.3, 4, vel)) : nom === "cabecear" ? (vel === null ? 0.35 : 0.35 * ctx.suave(0.3, 3, vel)) : 0;
      R.estela = [0, 0, 0, 0, 0, 0, Math.max(0.001, marcha * (0.9 + 0.1 * Math.sin(w * 1.7)))];
      R.proa = [0, 0, 0, 0, 0, 0, Math.max(0.001, marcha)];
      return R;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
