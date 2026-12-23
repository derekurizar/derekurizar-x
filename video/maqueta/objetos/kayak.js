// Objeto «kayak» (ficha: kayak.json): un kayak de turismo genérico de 3.9 × 0.76 m, de color vivo, con su kayakista sin
// rostro (chaleco salvavidas de color genérico, gorra en algunas instancias) y un remo de DOS palas. Genérico: sin marca,
// sin número, sin texto; el casco es una malla propia (proa fina, popa llena, arrufo y quilla con balancín) con la cubierta
// combada y el hueco del asiento hundido en ella (uno, o dos con la pose `_doble`), la escotilla de proa, los elásticos de
// popa y las asas de las puntas. En METROS (x adelante = proa, y arriba, z a su derecha = estribor; el origen en la línea
// de flotación, al centro). Lo dibujan las piezas que lo `usa`n (actor, flujo) con ctx.flota.
// Colores: el casco toma el de la instancia (`tinte`, una de `variantes`: tonos vivos; el protagonista, en el acento), el
// chaleco el segundo (`tinte2`, `variantes2`); lo demás sale de ctx.tonos y ctx.COL. Sin colores escritos.
// ARTICULADO (grupos anidados con `padre`): `mecer` (todo lo que flota: balance, guiñada, cabeceo y arfada) → `casco1` |
// `casco2` (el casco de una o de dos plazas, con sus asientos: uno se ve) · `kayA`/`kayB` (cadera y piernas del kayakista
// de popa —o el único— y el de proa; `kayA` se corre a su asiento de popa con `_doble`) → `torsoA`/`torsoB` (gira y se
// inclina con la palada) → `chalecoA`/`chalecoB`, `gorraA`/`gorraB`, `remoA`/`remoB` (brazos y el remo: rola para meter una
// pala y luego la otra, y barre de proa a popa) · `varado` (el remo tendido en la cubierta y el chaleco sobre los elásticos).
// Lo que no sigue al casco (queda en el agua o en la arena): `estela`, `bigote` (la ola de proa), `salpA*`/`salpB*` (el
// remolino de cada pala al jalar) y `arrastre` (el surco y la arena que el casco empujó al vararlo).
// POSES (`est.pose`, texto o {nombre, periodo, alto, fase}): `remar` (por defecto si avanza o si nadie da la velocidad),
// `quieto` (el remo en las rodillas), `varado` (en la playa, sin kayakista: el casco apoyado en la quilla) y `cabecear`
// (sube y baja con el oleaje: `periodo` s de la ola, `alto` m de la ola —ilustrativo—; el kayakista compensa y apoya el
// remo); sufijos `_doble` (dos plazas) y `_sinchaleco` (el kayakista sin chaleco). Sin pose y vel ≤ 0.3 m/s: `quieto`.
// Todo es función pura de t (ctx.hash desfasa cada instancia). Sin luces: un kayak no lleva; de noche se lee por su tono.
(function (MAQ) {
  const TAU = 2 * Math.PI, ab = Math.abs;
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const s3 = (u) => { const v = cl(u, 0, 1); return v * v * (3 - 2 * v); };
  const sm = (a, b, x) => s3((x - a) / (b - a));
  const fr = (x) => ((x % 1) + 1) % 1;
  // el casco: L de largo, HW de media manga, Q la quilla bajo el agua, CR la comba de la cubierta
  const L = 3.9, HW = 0.38, Q = -0.11, CR = 0.075, HONDO = 0.12;
  const X1 = -0.2, XA2 = -0.78, XB = 0.42, YH = 0.195;        // asientos: solo · popa y proa con dos plazas; la cadera
  const POZOS = { 1: [[X1 - 0.42, X1 + 0.8]], 2: [[XA2 - 0.42, XA2 + 0.76], [XB - 0.4, XB + 0.78]] };
  const NS = 104, NK = 56;
  const arrufo = (s) => 0.2 + 0.07 * s * s * (s > 0 ? 1.25 : 0.8);
  const media = (s) => Math.max(0.004, HW * Math.pow(Math.max(0, 1 - Math.pow(ab(s), s > 0 ? 2.1 : 2.7)), 0.55));
  const quilla = (s) => Q + (arrufo(s) - 0.03 - Q) * Math.pow(ab(s), 3.2);
  const comba = (s) => CR * Math.pow(Math.max(0, 1 - s * s), 0.6) + 0.008;
  // cuánto se hunde la cubierta en (x, z) por los huecos de los asientos (0 fuera, 1 en el piso del hueco)
  const hueco = (x, z, pz) => {
    let r = 0;
    for (const [a, b] of pz) r = Math.max(r, sm(a - 0.03, a + 0.06, x) * (1 - sm(b - 0.06, b + 0.03, x)));
    return r * (1 - sm(0.17, 0.235, ab(z)));
  };
  // la altura de la cubierta (sin hueco) en (x, z)
  const cub = (x, z) => {
    const s = cl(x / (L / 2), -1, 1), w = media(s), c = Math.min(1, ab(z) / w);
    const cc = Math.pow(c, 1.25), sn = Math.sqrt(Math.max(0, 1 - cc * cc));
    return arrufo(s) + comba(s) * Math.pow(sn, 1.2);
  };
  // la malla del casco (anillos cerrados: el fondo de estribor a babor por la quilla y la cubierta de vuelta), con normales
  // suaves y un tono por vértice: el fondo más oscuro, la junta del canto, el hueco del asiento en sombra
  const casco = (T, pz) => {
    const pos = [], col = [], idx = [];
    for (let i = 0; i <= NS; i++) {
      const u = i / NS, s = -1 + 2 * (u < 0.5 ? 0.5 * Math.pow(2 * u, 1.15) : 1 - 0.5 * Math.pow(2 - 2 * u, 1.15));
      const x = s * L / 2, w = media(s), y1 = arrufo(s), y0 = quilla(s), cr = comba(s);
      for (let k = 0; k < NK; k++) {
        const th = TAU * k / NK, c = Math.cos(th), sn = Math.sin(th);
        const z = w * Math.sign(c) * Math.pow(ab(c), 0.8);
        let y, g;
        if (sn >= 0) { y = y1 - (y1 - y0) * Math.pow(sn, 0.75); g = 0.8 - 0.1 * sn; }
        else {
          const r = hueco(x, z, pz);
          y = y1 + cr * Math.pow(-sn, 1.2) - HONDO * r;
          g = 0.95 - 0.42 * r + 0.1 * (r > 0.12 && r < 0.75 ? 1 : 0);
        }
        if (ab(sn) < 0.09) g = 0.62;                        // la junta del canto (cubierta con casco)
        pos.push(x, y, z); col.push(g, g, g);
      }
    }
    for (let i = 0; i < NS; i++) for (let k = 0; k < NK; k++) {
      const a = i * NK + k, b = i * NK + (k + 1) % NK, c = (i + 1) * NK + k, d = (i + 1) * NK + (k + 1) % NK;
      idx.push(a, c, b, b, c, d);
    }
    // las puntas: un abanico al centro de cada anillo final (en los dos sentidos: se ve de donde se mire)
    for (const i of [0, NS]) {
      const c = pos.length / 3; let my = 0;
      for (let k = 0; k < NK; k++) my += pos[(i * NK + k) * 3 + 1];
      pos.push(pos[i * NK * 3], my / NK, 0); col.push(0.85, 0.85, 0.85);
      for (let k = 0; k < NK; k++) { const a = i * NK + k, b = i * NK + (k + 1) % NK; idx.push(c, a, b, c, b, a); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    // la normal del fondo, en la quilla al centro, tiene que mirar hacia abajo: si no, se voltea cada triángulo
    if (g.attributes.normal.getY((NS >> 1) * NK + (NK >> 2)) > 0) {
      const I = g.index.array; for (let j = 0; j < I.length; j += 3) { const v = I[j + 1]; I[j + 1] = I[j + 2]; I[j + 2] = v; }
      g.index.needsUpdate = true; g.computeVertexNormals();
    }
    return g;
  };
  // un cilindro de a a b (metros, ejes del objeto)
  const vara = (T, a, b, r0, r1, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CylinderGeometry(r1, r0, l, seg).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // el remo: la caña a lo ancho frente al pecho; las palas, en el plano vertical (empujan el agua hacia popa)
  const HOMBRO = 0.645, CANA_X = 0.36, CANA_Y = YH + 0.33, MANO_Z = 0.32, MEDIO = 1.1;
  const asiento = (T, XS, P, col) => {
    P.push({ geo: B(T, 0.34, 0.035, 0.36, XS, YH - 0.035, 0), color: col.cojin, grupo: col.g });
    P.push({ geo: new T.BoxGeometry(0.04, 0.25, 0.36).translate(0, 0.125, 0).rotateZ(0.32).translate(XS - 0.17, YH - 0.01, 0), color: col.cojin, grupo: col.g });
    // las correas del respaldo a los costados del hueco
    for (const z of [-0.17, 0.17]) P.push({ geo: vara(T, [XS - 0.22, YH + 0.2, z], [XS + 0.05, YH + 0.09, z * 1.25], 0.006, 0.006, 6), color: col.correa, grupo: col.g });
  };
  const kayakista = (T, XS, S, C, P) => {
    const g = (n) => n + S;
    // cadera y piernas (no giran con el torso): short de baño, rodillas arriba, pies contra el fondo del hueco
    P.push({ geo: B(T, 0.28, 0.12, 0.34, XS, YH, 0), color: C.short, grupo: g("kay") });
    for (const z of [-0.11, 0.11]) {
      const cad = [XS + 0.06, YH + 0.07, z * 0.9], rod = [XS + 0.4, YH + 0.24, z * 1.1], tob = [XS + 0.7, YH + 0.04, z];
      P.push({ geo: vara(T, cad, rod, 0.07, 0.058, 12), color: C.short, grupo: g("kay") },
        { geo: new T.SphereGeometry(0.056, 12, 8).translate(...rod), color: C.piel, grupo: g("kay") },
        { geo: vara(T, rod, tob, 0.05, 0.04, 12), color: C.piel, grupo: g("kay") },
        { geo: B(T, 0.09, 0.17, 0.09, XS + 0.74, YH - 0.02, z), color: C.sandalia, grupo: g("kay") });
    }
    // el torso (camiseta), los hombros, el cuello, la cabeza sin rostro y el pelo
    P.push({ geo: new T.CylinderGeometry(0.15, 0.14, 0.44, 16).scale(0.72, 1, 1.15).translate(XS, YH + 0.28, 0), color: C.camisa, grupo: g("torso") });
    for (const z of [-0.17, 0.17]) P.push({ geo: new T.SphereGeometry(0.066, 12, 8).translate(XS - 0.005, HOMBRO - 0.01, z), color: C.camisa, grupo: g("torso") });
    P.push({ geo: new T.CylinderGeometry(0.045, 0.05, 0.08, 12).translate(XS, HOMBRO + 0.08, 0), color: C.piel, grupo: g("torso") },
      { geo: new T.SphereGeometry(0.1, 16, 12).scale(0.95, 1.08, 0.9).translate(XS, HOMBRO + 0.19, 0), color: C.piel, grupo: g("torso") },
      { geo: new T.SphereGeometry(0.105, 16, 8, 0, TAU, 0, Math.PI * 0.55).scale(1, 1.05, 0.93).translate(XS - 0.012, HOMBRO + 0.2, 0), color: C.pelo, grupo: g("torso") });
    // el chaleco salvavidas (toma el segundo color de la instancia): cuerpo, hombreras, cuello, dos correas con su hebilla, cierre
    const ch = g("chaleco");
    P.push({ geo: new T.CylinderGeometry(0.168, 0.162, 0.33, 18).scale(0.8, 1, 1.16).translate(XS, YH + 0.265, 0), color: C.blanco, tinte2: true, grupo: ch });
    for (const z of [-0.105, 0.105]) P.push({ geo: B(T, 0.25, 0.04, 0.08, XS - 0.005, HOMBRO - 0.04, z), color: C.blanco, tinte2: true, grupo: ch });
    P.push({ geo: B(T, 0.06, 0.09, 0.26, XS - 0.115, HOMBRO - 0.06, 0), color: C.gris(0.85), tinte2: true, grupo: ch });
    for (const y of [YH + 0.17, YH + 0.3]) {
      P.push({ geo: new T.CylinderGeometry(0.171, 0.171, 0.024, 18).scale(0.8, 1, 1.16).translate(XS, y, 0), color: C.correa, grupo: ch },
        { geo: B(T, 0.02, 0.04, 0.05, XS + 0.137, y - 0.02, 0), color: C.hebilla, grupo: ch });
    }
    P.push({ geo: B(T, 0.012, 0.3, 0.016, XS + 0.131, YH + 0.1, 0), color: C.gris(0.6), tinte2: true, grupo: ch });
    // la gorra (no todas las instancias): copa y visera
    P.push({ geo: new T.SphereGeometry(0.11, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.78, 0.95).translate(XS, HOMBRO + 0.215, 0), color: C.gorra, grupo: g("gorra") },
      { geo: new T.CylinderGeometry(0.085, 0.085, 0.012, 16).scale(1, 1, 1.25).translate(XS + 0.1, HOMBRO + 0.22, 0), color: C.gorra.clone().multiplyScalar(0.8), grupo: g("gorra") });
    // REMO: brazos (manga corta, antebrazo, codo y mano), la caña, los anillos contra el goteo y las dos palas
    const r = g("remo");
    for (const sz of [-1, 1]) {
      const h = [XS - 0.005, HOMBRO - 0.015, 0.17 * sz], c = [XS + 0.17, CANA_Y - 0.035, 0.3 * sz], m = [XS + CANA_X, CANA_Y, MANO_Z * sz];
      const mg = [h[0] + (c[0] - h[0]) * 0.4, h[1] + (c[1] - h[1]) * 0.4, h[2] + (c[2] - h[2]) * 0.4];
      P.push({ geo: vara(T, h, mg, 0.056, 0.052, 10), color: C.camisa, grupo: r },
        { geo: vara(T, mg, c, 0.045, 0.042, 10), color: C.piel, grupo: r },
        { geo: new T.SphereGeometry(0.044, 10, 8).translate(...c), color: C.piel, grupo: r },
        { geo: vara(T, c, m, 0.041, 0.036, 10), color: C.piel, grupo: r },
        { geo: new T.SphereGeometry(0.046, 10, 8).scale(1, 0.9, 1.25).translate(...m), color: C.piel, grupo: r },
        { geo: new T.TorusGeometry(0.034, 0.008, 6, 14).translate(XS + CANA_X, CANA_Y, 0.6 * sz), color: C.anillo, grupo: r },
        { geo: new T.CylinderGeometry(1, 1, 0.014, 20).rotateZ(Math.PI / 2).scale(1, 0.092, 0.235).translate(XS + CANA_X, CANA_Y, 0.875 * sz), color: C.pala, grupo: r },
        { geo: B(T, 0.026, 0.02, 0.42, XS + CANA_X, CANA_Y - 0.01, 0.86 * sz), color: C.pala.clone().multiplyScalar(0.8), grupo: r });
    }
    P.push({ geo: vara(T, [XS + CANA_X, CANA_Y, -MEDIO], [XS + CANA_X, CANA_Y, MEDIO], 0.017, 0.017, 12), color: C.cana, grupo: r });
  };
  // el remolino y las gotas de una pala al jalar (queda en el agua: no se mece con el casco)
  const salpica = (T, XS, sz, nom, C, P, hash) => {
    const cx = XS + CANA_X, cz = 0.92 * sz;
    for (let k = 0; k < 3; k++) P.push({ geo: new T.TorusGeometry(0.09 + 0.1 * k, 0.014 - 0.003 * k, 4, 20).rotateX(Math.PI / 2).scale(1.3, 1, 1).translate(cx - 0.08 * k, 0.02, cz + 0.02 * k * sz), color: C.espuma(0.2 + 0.3 * k), luz: C.LUZ, grupo: nom });
    for (let k = 0; k < 5; k++) P.push({ geo: new T.SphereGeometry(0.018 + 0.01 * hash(k, 91), 6, 4).translate(cx - 0.15 + 0.3 * hash(k, 92), 0.05 + 0.16 * hash(k, 93), cz + (0.12 * hash(k, 94) - 0.02) * sz), color: C.espuma(0.1), luz: C.LUZ, grupo: nom });
  };
  MAQ.OBJETOS.kayak = {
    medidas: { largo_m: L, ancho_m: 2 * HW, alto_m: 1.0 },
    poses: ["remar", "quieto", "varado", "cabecear", "remar_doble", "quieto_doble", "varado_doble", "cabecear_doble",
      "remar_sinchaleco", "quieto_sinchaleco", "cabecear_sinchaleco"],
    grupos: {
      mecer: { pivote: [0, 0, 0] },
      casco1: { pivote: [0, 0, 0], padre: "mecer" },
      casco2: { pivote: [0, 0, 0], padre: "mecer" },
      kayA: { pivote: [X1, YH, 0], padre: "mecer" },
      torsoA: { pivote: [X1, YH, 0], padre: "kayA" },
      chalecoA: { pivote: [X1, YH, 0], padre: "torsoA" },
      gorraA: { pivote: [X1, HOMBRO + 0.2, 0], padre: "torsoA" },
      remoA: { pivote: [X1, HOMBRO, 0], padre: "torsoA" },
      kayB: { pivote: [XB, YH, 0], padre: "mecer" },
      torsoB: { pivote: [XB, YH, 0], padre: "kayB" },
      chalecoB: { pivote: [XB, YH, 0], padre: "torsoB" },
      gorraB: { pivote: [XB, HOMBRO + 0.2, 0], padre: "torsoB" },
      remoB: { pivote: [XB, HOMBRO, 0], padre: "torsoB" },
      varado: { pivote: [0, 0.3, 0], padre: "mecer" },
      arrastre: { pivote: [-L / 2, 0, 0] },
      estela: { pivote: [-L / 2, 0, 0] },
      bigote: { pivote: [L / 2 - 0.3, 0, 0] },
      salpAD: { pivote: [X1 + CANA_X, 0.02, 0.92] },
      salpAI: { pivote: [X1 + CANA_X, 0.02, -0.92] },
      salpBD: { pivote: [XB + CANA_X, 0.02, 0.92] },
      salpBI: { pivote: [XB + CANA_X, 0.02, -0.92] },
    },
    // el casco por instancia: tonos vivos del estilo (rojo, amarillo, verde, azul de lago, el secundario)
    variantes(ctx) {
      const { tonos: t, lin, COL } = ctx, noche = ctx.ES.modo === 1;
      const vivo = (c) => (noche ? c.clone().multiplyScalar(0.85) : c.clone());
      return [vivo(t.mal.clone().lerp(t.medio, 0.2)), vivo(t.medio), vivo(t.bien), vivo(lin(COL.mar).lerp(lin(COL.costa), 0.3)), vivo(t.secundario)];
    },
    // el chaleco: colores de seguridad genéricos (no se afirma uno), distintos del casco en la misma semilla
    variantes2(ctx) {
      const { tonos: t, lin, COL } = ctx;
      return [t.medio.clone().lerp(t.mal, 0.35), lin(COL.mar).lerp(t.linea, 0.25), t.mal.clone(), t.medio.clone()];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES, hash } = ctx, noche = ES.modo === 1;
      const gris = (v) => new T.Color(v, v, v);
      const costa = lin(COL.costa), LUZ = noche ? 0.1 : 0.35;
      const C = {
        blanco: new T.Color(1, 1, 1), gris,
        piel: ES.dia ? lin(COL.tierra_media).lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4),
        short: ES.dia ? lin(COL.mar).lerp(tonos.linea, 0.55) : tonos.linea.clone().lerp(tonos.muro, 0.5),
        camisa: ES.dia ? costa.clone().lerp(tonos.secundario, 0.18) : tonos.arena.clone().lerp(tonos.muro, 0.35),
        pelo: tonos.linea.clone().lerp(tonos.techo, 0.25).multiplyScalar(ES.dia ? 0.55 : 0.8),
        gorra: ES.dia ? costa.clone().lerp(tonos.linea, 0.12) : tonos.muro.clone().lerp(tonos.arena, 0.5),
        sandalia: tonos.linea.clone().lerp(tonos.muro, 0.45),
        correa: tonos.linea.clone().lerp(tonos.muro, 0.35).multiplyScalar(0.7),
        hebilla: costa.clone().lerp(tonos.linea, 0.3),
        cana: tonos.linea.clone().lerp(tonos.muro, 0.3),
        pala: tonos.secundario.clone().lerp(tonos.linea, 0.45),
        anillo: tonos.linea.clone().multiplyScalar(0.6),
        espuma: (f) => tonos.agua.clone().lerp(costa, (noche ? 0.45 : 0.6) * (1 - 0.6 * f)), LUZ,
      };
      const P = [];
      // los dos cascos (uno se ve): una plaza o dos, cada uno con su asiento
      const g1 = casco(T, POZOS[1]), g2 = casco(T, POZOS[2]);
      P.push({ geo: g1, color: gris(1), tinte: true, suave: true, porVertice: true, grupo: "casco1" });
      P.push({ geo: g2, color: gris(1), tinte: true, suave: true, porVertice: true, grupo: "casco2" });
      const cojin = tonos.linea.clone().lerp(tonos.muro, 0.4).multiplyScalar(noche ? 1 : 0.8);
      asiento(T, X1, P, { cojin, correa: C.correa, g: "casco1" });
      asiento(T, XA2, P, { cojin, correa: C.correa, g: "casco2" });
      asiento(T, XB, P, { cojin, correa: C.correa, g: "casco2" });
      // la escotilla de proa (tapa y aro), los elásticos de popa con sus argollas y las asas de las puntas
      { const x = 1.48, y = cub(x, 0);
        P.push({ geo: new T.CylinderGeometry(0.1, 0.106, 0.03, 24).translate(x, y - 0.005, 0), color: C.correa, grupo: "mecer" },
          { geo: new T.TorusGeometry(0.104, 0.011, 6, 24).rotateX(Math.PI / 2).translate(x, y + 0.008, 0), color: C.anillo, grupo: "mecer" }); }
      const cuerda = (a, b) => {
        const A = [a[0], cub(a[0], a[1]) + 0.012, a[1]], Bp = [b[0], cub(b[0], b[1]) + 0.012, b[1]];
        P.push({ geo: vara(T, A, Bp, 0.007, 0.007, 6), color: C.correa, grupo: "mecer" });
        for (const p of [A, Bp]) P.push({ geo: B(T, 0.03, 0.014, 0.03, p[0], p[1] - 0.012, p[2]), color: C.anillo, grupo: "mecer" });
      };
      cuerda([-1.3, -0.12], [-1.72, -0.09]); cuerda([-1.3, 0.12], [-1.72, 0.09]);
      cuerda([-1.3, -0.12], [-1.72, 0.09]); cuerda([-1.3, 0.12], [-1.72, -0.09]);
      cuerda([1.15, -0.12], [1.32, -0.08]); cuerda([1.15, 0.12], [1.32, 0.08]);
      P.push({ geo: new T.TorusGeometry(0.045, 0.009, 6, 14).translate(L / 2 + 0.015, arrufo(1) - 0.005, 0), color: C.correa, grupo: "mecer" },
        { geo: new T.TorusGeometry(0.045, 0.009, 6, 14).translate(-L / 2 - 0.015, arrufo(-1) - 0.005, 0), color: C.correa, grupo: "mecer" });
      // los dos kayakistas (A: el único o el de popa; B: el de proa con dos plazas)
      kayakista(T, X1, "A", C, P);
      kayakista(T, XB, "B", C, P);
      // VARADO: el remo tendido a lo largo de la cubierta y el chaleco bajo los elásticos de popa
      { const a = [-0.95, 0.2], b = [1.2, 0.1], y = Math.max(cub(a[0], a[1]), cub(b[0], b[1]), cub(0.1, 0.15)) + 0.025;
        P.push({ geo: vara(T, [a[0], y, a[1]], [b[0], y, b[1]], 0.017, 0.017, 12), color: C.cana, grupo: "varado" });
        const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        for (const [p, sx] of [[a, -1], [b, 1]]) P.push({ geo: new T.CylinderGeometry(1, 1, 0.014, 20).scale(0.235, 1, 0.092).rotateY(ang).translate(p[0] + sx * 0.2, y + 0.004, p[1] - sx * 0.01), color: C.pala, grupo: "varado" });
        const yv = cub(-1.5, 0) + 0.004;
        P.push({ geo: B(T, 0.3, 0.055, 0.34, -1.5, yv, 0).rotateY(0.12), color: C.blanco, tinte2: true, grupo: "varado" },
          { geo: B(T, 0.31, 0.012, 0.05, -1.5, yv + 0.05, -0.08), color: C.correa, grupo: "varado" },
          { geo: B(T, 0.31, 0.012, 0.05, -1.5, yv + 0.05, 0.08), color: C.correa, grupo: "varado" }); }
      // ARRASTRE: el surco de la quilla tras la popa, sus bordes y la arena que el casco empujó a los costados
      { const arena = tonos.arena.clone(), surco = arena.clone().multiplyScalar(0.78), borde = arena.clone().lerp(costa, 0.25);
        P.push({ geo: B(T, 2.6, 0.006, 0.26, -L / 2 - 1.2, 0, 0), color: surco, grupo: "arrastre" });
        for (const sz of [-1, 1]) {
          P.push({ geo: B(T, 2.6, 0.012, 0.06, -L / 2 - 1.2, 0, sz * 0.16), color: borde, grupo: "arrastre" });
          for (let k = 0; k < 3; k++) P.push({ geo: new T.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2).scale(0.45 + 0.15 * hash(k, 81), 0.05, 0.14).translate(-1.2 + 1.1 * k, 0, sz * (0.36 + 0.04 * hash(k, 82))), color: borde, grupo: "arrastre" });
        } }
      // ESTELA: franjas de espuma en V tras la popa; BIGOTE: la ola de proa
      for (const lado of [-1, 1]) for (let k = 0; k < 5; k++) {
        const f = k / 4, cx = -L / 2 - 0.3 - k * 0.6, cz = lado * (0.2 + k * 0.24);
        P.push({ geo: new T.CylinderGeometry(1, 1, 0.02, 12).scale(0.36 - 0.1 * f, 1, 0.06 - 0.025 * f).rotateY(lado * 0.36).translate(cx, 0.02, cz), color: C.espuma(f), luz: LUZ, grupo: "estela" });
      }
      for (const lado of [-1, 1]) for (let k = 0; k < 2; k++) P.push({ geo: new T.CylinderGeometry(1, 1, 0.025, 12).scale(0.42 - 0.12 * k, 1, 0.05).rotateY(lado * (0.42 + 0.1 * k)).translate(L / 2 - 0.55 - 0.45 * k, 0.025, lado * (0.3 + 0.12 * k)), color: C.espuma(0.15 + 0.3 * k), luz: LUZ, grupo: "bigote" });
      salpica(T, X1, 1, "salpAD", C, P, hash); salpica(T, X1, -1, "salpAI", C, P, hash);
      salpica(T, XB, 1, "salpBD", C, P, hash); salpica(T, XB, -1, "salpBI", C, P, hash);
      return P;
    },
    // la pose en t (pura): el mecido, la palada de dos palas, el cabeceo con la ola o el casco varado
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const O = E.pose && typeof E.pose === "object" ? E.pose : {};
      const nom = String((typeof E.pose === "string" ? E.pose : O.nombre || O.pose) || "");
      const tok = nom ? nom.split("_") : [];
      let acc = tok[0] || (vel !== null && vel <= 0.3 ? "quieto" : "remar");
      if (["remar", "quieto", "varado", "cabecear"].indexOf(acc) < 0) acc = "remar";
      const doble = tok.indexOf("doble") >= 0, sinch = tok.indexOf("sinchaleco") >= 0;
      const varado = acc === "varado", cab = acc === "cabecear", rema = acc === "remar";
      const a = rema ? (vel === null ? 1 : Math.max(0.35, ctx.suave(0.2, 1.0, vel))) : 0;
      // la palada: una pala entra a proa, jala hasta la cadera y sale mientras la otra baja (un ciclo = las dos palas)
      const per = rema && O.periodo > 0 ? O.periodo : 1.9 + 0.4 * h(i, 71);
      const u = fr(t / per + (O.fase || 0) + h(i, 72)), ph = TAU * u, sn = Math.sin(ph);
      const hondo = Math.sign(sn) * Math.pow(ab(sn), 0.6);
      // el mecido de siempre (fase por instancia)
      const f = h(i, 73) * TAU, w = TAU * t / (3.1 + 0.8 * h(i, 74)) + f;
      let roll = 0.028 * Math.sin(w), yaw = 0, pitch = 0.012 * Math.sin(w * 0.73 + 1.3), heave = 0.015 * Math.sin(w * 1.21 + 0.4);
      // el torso y el remo (relativo al torso)
      let tRx = 0, tRy = 0, tRz = -0.04, rRx = 0, rRy = 0, rRz = 0, rDy = 0, big = 0;
      if (rema) {
        roll += 0.025 * sn * a; yaw = 0.02 * sn * a; pitch += 0.006 * ab(sn) * a;
        tRx = 0.06 * sn * a; tRy = 0.22 * Math.cos(ph) * a; tRz = -0.04 - 0.1 * a;
        rRx = (0.62 * hondo - 0.06 * sn) * a; rRy = 0.24 * Math.cos(ph) * a; rDy = -0.03 * ab(sn) * a;
        big = vel === null ? 0.7 : 0.7 * ctx.suave(0.3, 1.6, vel);
      } else if (acc === "quieto") {
        rRz = -0.25; rRx = 0.04 * Math.sin(0.4 * w); tRz = -0.03;
      } else if (cab) {
        // la ola: `periodo` s y `alto` m (ilustrativos); la proa sube, cae y salpica al bajar
        const pw = O.periodo > 0 ? O.periodo : 2.4 + 0.3 * h(i, 75), H = cl(O.alto > 0 ? O.alto : 0.4, 0.1, 1.5);
        const wp = TAU * (t / pw + (O.fase || 0) + 0.25 * h(i, 76));
        pitch = 0.3 * H * Math.sin(wp); heave = 0.3 * H * Math.sin(wp - 1.2);
        roll = (0.04 + 0.06 * H) * Math.sin(0.63 * wp + 1.1);
        tRz = -0.05 - 0.6 * pitch; tRx = -0.4 * roll;
        rRz = -0.12; rRx = -0.7 * roll + 0.14 * Math.sin(0.5 * wp + 0.7); rDy = -0.02;
        big = s3((-Math.sin(wp) - 0.15) / 0.6) * Math.min(1, 0.4 + H);
      }
      const est_ = rema ? (vel === null ? 1 : ctx.suave(0.2, 1.5, vel)) : 0;
      const vis = varado ? 0 : 1, dA = doble ? XA2 - X1 : 0;
      const sAD = rema ? a * s3((sn - 0.35) / 0.45) : 0, sAI = rema ? a * s3((-sn - 0.35) / 0.45) : 0;
      const persona = (k) => ({
        kay: [0, 0, 0, k === "A" ? dA : 0, 0, 0, k === "A" ? vis : (doble && !varado ? 1 : 0)],
        torso: [tRx, tRy, tRz],
        chaleco: [0, 0, 0, 0, 0, 0, sinch ? 0 : 1],
        gorra: [0, 0, 0, 0, 0, 0, h(i, k === "A" ? 77 : 78) < (k === "A" ? 0.55 : 0.4) ? 1 : 0],
        remo: [rRx, rRy, rRz, 0, rDy, 0],
      });
      const A = persona("A"), Bp = persona("B");
      return {
        mecer: varado ? [0.055, 0, 0.012, 0, -Q + 0.004, 0] : [roll, yaw, pitch, 0, heave, 0],
        casco1: [0, 0, 0, 0, 0, 0, doble ? 0 : 1],
        casco2: [0, 0, 0, 0, 0, 0, doble ? 1 : 0],
        kayA: A.kay, torsoA: A.torso, chalecoA: A.chaleco, gorraA: A.gorra, remoA: A.remo,
        kayB: Bp.kay, torsoB: Bp.torso, chalecoB: Bp.chaleco, gorraB: Bp.gorra, remoB: Bp.remo,
        varado: [0, 0, 0, 0, 0, 0, varado ? 1 : 0],
        arrastre: [0, 0, 0, 0, 0, 0, varado ? 1 : 0],
        estela: [0, 0, 0, 0, 0, 0, est_ * (0.85 + 0.15 * Math.sin(w * 1.7))],
        bigote: [0, 0, 0, 0, 0, 0, varado ? 0 : big],
        salpAD: [0, 0, 0, dA, 0, 0, sAD], salpAI: [0, 0, 0, dA, 0, 0, sAI],
        salpBD: [0, 0, 0, 0, 0, 0, doble ? sAD : 0], salpBI: [0, 0, 0, 0, 0, 0, doble ? sAI : 0],
      };
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
