// Objeto «manati» (ficha: manati.json): un manatí antillano adulto genérico (≈ 3 m de hocico a la punta de la cola): cuerpo
// voluminoso en huso, sin aleta dorsal, gris pardo, la cola en PALA redonda y aplanada, dos aletas pectorales en remo con sus
// uñas, la cabeza sin cuello marcado con el hocico ancho y caído (la almohadilla del labio con sus cerdas, las narinas arriba
// en la punta) y los ojos chicos. Lo verificado (visual-golfete-h03): voluminoso, sin dorsal, gris o marrón, cola en pala; el
// largo de 3 m (manati-c11). Lo demás (pliegues, tono por zonas) es genérico: sin cicatrices, sin crías, sin texto.
// En METROS (x adelante = hocico, y arriba, z a su derecha; el origen en el SUELO bajo la panza, al centro del cuerpo): con un
// actor y `lev_m` queda a esa altura sobre el fondo de una pieza con agua que se vea por dentro (un corte, agua clara). El agua
// opaca lo tapa: ahí se ve solo cuando sube a respirar (pose `subir` con `pose_param.alto` = la altura del agua).
// El cuerpo es una malla propia por secciones (alto y ancho por perfil, sección casi redonda de panza plana), pintada en
// franjas: lomo más oscuro, flanco y panza un poco más clara (todas toman el tono de la instancia); pliegues del cuello.
// ARTICULADO (grupos con `padre`): `cuerpo` (pivote al centro: cabecea y sube) → `cabeza` (pivote en la nuca: baja a pacer) →
// `boca` (la almohadilla del labio: masca); `cuerpo` → `cola` (el pedúnculo; pivote a media espalda) → `pala` (la cola en pala:
// bate de arriba abajo con más fase); `aleta_d`/`aleta_i` (las pectorales: remo lento, al pacer «caminan» en el fondo).
// Lo que no sigue al cuerpo: `lodo` (la nube de fondo que levanta al pacer), `burbujas` y `anillos` (al soltar el aire arriba).
// POSES (`est.pose`): `nadar` (bate la pala lento, ≈ 0.35 Hz), `pacer` (baja la cabeza al fondo, masca y levanta lodo),
// `subir` (un ciclo de `periodo` s: sube con el hocico arriba, asoma las narinas, suelta el aire y vuelve a bajar; `alto` =
// metros del origen a la superficie del agua; el ritmo es ilustrativo: la especie sube cada 3 a 5 min), `quieto` (flota y
// respira). Sin pose y vel ≤ 0.05 m/s: `quieto`; con marcha: `nadar`. Todo es función pura de t (fase por instancia con ctx.hash).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  // el perfil: s ∈ [0, 1] (0 = la base de la pala, 1 = la punta del hocico); x de −0.95 a 1.5 (la pala llega a −1.5)
  const X0 = -0.95, LC = 2.45, SC = 0.42, SN = 0.8;                 // inicio, largo del cuerpo, junta de la cola, nuca
  const X = (s) => X0 + s * LC;
  const interp = (P) => (s) => {                                    // interpolación suave entre puntos de control [s, v]
    if (s <= P[0][0]) return P[0][1];
    for (let k = 1; k < P.length; k++) if (s <= P[k][0]) { const u = (s - P[k - 1][0]) / (P[k][0] - P[k - 1][0]); return P[k - 1][1] + (P[k][1] - P[k - 1][1]) * (0.5 - 0.5 * Math.cos(Math.PI * u)); }
    return P[P.length - 1][1];
  };
  const alto = interp([[0, 0.085], [0.12, 0.17], [0.3, 0.3], [0.5, 0.415], [0.64, 0.42], [0.76, 0.36], [SN, 0.3], [0.88, 0.245], [0.94, 0.2], [0.985, 0.16], [1, 0.1]]);
  const ancho = interp([[0, 0.2], [0.12, 0.25], [0.3, 0.36], [0.5, 0.49], [0.64, 0.5], [0.76, 0.42], [SN, 0.34], [0.88, 0.27], [0.94, 0.215], [0.985, 0.18], [1, 0.1]]);
  const yc = interp([[0, 0.5], [0.2, 0.47], [0.5, 0.435], [0.7, 0.44], [SN, 0.45], [0.9, 0.43], [1, 0.36]]);
  // la sección: casi redonda, la panza más plana (superelipse que se achata abajo)
  const P3 = (s, th, lado) => {
    const c = Math.cos(th), sn = Math.sin(th), e = c < 0 ? 0.78 : 1;   // abajo, más plana
    const cy = Math.sign(c) * Math.pow(Math.abs(c), e), sz = Math.pow(sn, 0.92);
    return [X(s), yc(s) + alto(s) * cy, lado * ancho(s) * sz];
  };
  // una franja del cuerpo (malla indexada: sombreado suave) entre s0..s1 y los ángulos th0..th1 (0 = lomo, π = panza), en los dos lados
  const franja = (T, s0, s1, ns, th0, th1, na) => {
    const pos = [], idx = [];
    for (const lado of [-1, 1]) {
      const b = pos.length / 3;
      for (let i = 0; i <= ns; i++) for (let k = 0; k <= na; k++) pos.push(...P3(s0 + (s1 - s0) * i / ns, th0 + (th1 - th0) * k / na, lado));
      for (let i = 0; i < ns; i++) for (let k = 0; k < na; k++) {
        const a = b + i * (na + 1) + k, c = a + na + 1;
        if (lado > 0) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  // la tapa del hocico (s = 1): un abanico cerrado
  const tapa = (T, s) => {
    const pos = [X(s) + 0.012, yc(s), 0], idx = [], n = 24;
    for (let k = 0; k <= n; k++) { const th = TAU * k / n, lado = th <= Math.PI ? 1 : -1, tt = th <= Math.PI ? th : TAU - th; pos.push(...P3(s, tt, lado)); }
    const P = [];
    for (let k = 1; k <= n; k++) { const a = pos.slice(0, 3), b = pos.slice(3 * k, 3 * k + 3), c = pos.slice(3 * k + 3, 3 * k + 6); P.push(...a, ...c, ...b, ...a, ...b, ...c); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
  };
  const elip = (T, r, c, seg = [16, 10]) => new T.SphereGeometry(1, seg[0], seg[1]).scale(r[0], r[1], r[2]).translate(c[0], c[1], c[2]);
  const PIV = [0.1, 0.45, 0], NUCA = [X(SN) - 0.05, yc(SN), 0], NARIZ = [X(1) - 0.02, yc(1) + 0.14, 0];
  MAQ.OBJETOS.manati = {
    medidas: { largo_m: 3.0, ancho_m: 1.3, alto_m: 0.95 },
    poses: ["nadar", "pacer", "subir", "quieto"],
    grupos: {
      cuerpo: { pivote: PIV },
      cabeza: { pivote: NUCA, padre: "cuerpo" },
      boca: { pivote: [X(1) - 0.04, yc(1) - 0.04, 0], padre: "cabeza" },
      cola: { pivote: [X(SC), yc(SC), 0], padre: "cuerpo" },
      pala: { pivote: [X(0.02), yc(0.02), 0], padre: "cola" },
      aleta_d: { pivote: [X(0.75), yc(0.75) - 0.16, 0.36], padre: "cuerpo" },
      aleta_i: { pivote: [X(0.75), yc(0.75) - 0.16, -0.36], padre: "cuerpo" },
      lodo: { pivote: [X(1), 0, 0] },
      burbujas: { pivote: [0, 0, 0] },
      anillos: { pivote: [0, 0, 0] },
    },
    // el gris pardo por instancia (de la tinta, la tierra y el muro del estilo; el protagonista, en el acento)
    variantes(ctx) {
      const t = ctx.tonos, C = (k) => ctx.lin(ctx.COL[k]), noche = ctx.ES.modo === 1;
      const base = noche ? t.muro.clone().lerp(C("costa"), 0.22).lerp(C("tierra_media"), 0.12)
        : C("linea").lerp(C("costa"), 0.42).lerp(C("tierra_media"), 0.2);
      return [base, base.clone().lerp(C("tierra_media"), 0.16), base.clone().multiplyScalar(0.86), base.clone().lerp(C("costa"), 0.14)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES, hash } = ctx, noche = ES.modo === 1;
      const gris = (v) => new T.Color(v, v, v);
      const oscuro = tonos.linea ? tonos.linea.clone() : lin(COL.linea);
      const negro = lin(COL.exterior || COL.linea).lerp(oscuro, 0.2).multiplyScalar(0.5);
      const P = [];
      // EL CUERPO en franjas: el lomo algo más oscuro, el flanco y la panza un poco más clara (todas con el tono de la instancia)
      for (const [s0, s1, ns, g] of [[SC - 0.03, SN + 0.02, 22, "cuerpo"], [0, SC + 0.03, 12, "cola"], [SN - 0.02, 1, 14, "cabeza"]]) {
        P.push(
          { geo: franja(T, s0, s1, ns, 0, 0.9, 8), color: gris(0.84), tinte: true, grupo: g },
          { geo: franja(T, s0, s1, ns, 0.9, 2.15, 9), color: gris(1), tinte: true, grupo: g },
          { geo: franja(T, s0, s1, ns, 2.15, Math.PI, 8), color: gris(1.16), tinte: true, grupo: g },
        );
      }
      // los pliegues de la piel: anillos finos detrás de la nuca y alrededor del cuello (algo más oscuros)
      for (let k = 0; k < 3; k++) {
        const s = 0.775 + 0.028 * k + 0.008 * hash(k, 21), th0 = 0.55, th1 = 2.0;
        const pts = [];
        for (const lado of [-1, 1]) for (let j = 0; j <= 10; j++) { const th = th0 + (th1 - th0) * j / 10, p = P3(s, th, lado * 1.012); pts.push(p); }
        for (let j = 0; j + 1 < pts.length; j++) { if (j === 10) continue;
          const a = pts[j], b = pts[j + 1], d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
          const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
          P.push({ geo: new T.CylinderGeometry(0.006, 0.006, l, 5).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color: gris(0.86), tinte: true, grupo: "cabeza" }); }
      }
      // manchas de la piel: parches apenas más claros o más oscuros en el lomo (por semilla, genéricos)
      for (let k = 0; k < 5; k++) {
        const s = 0.18 + 0.6 * hash(k, 31), th = 0.25 + 1.2 * hash(k, 32), lado = hash(k, 33) > 0.5 ? 1 : -1, p = P3(s, th, lado);
        const r = 0.05 + 0.06 * hash(k, 34);
        P.push({ geo: elip(T, [r * 1.6, 0.012, r], [p[0], p[1] - 0.008, p[2] * 0.99], [10, 5]).rotateX(0), color: gris(0.7 + 0.06 * hash(k, 35)), tinte: true, grupo: s < SC ? "cola" : "cuerpo" });
      }
      // LA CABEZA: la tapa del hocico, la almohadilla del labio (partida al medio), las narinas arriba, los ojos chicos
      P.push({ geo: tapa(T, 1), color: gris(1.05), tinte: true, grupo: "cabeza" });
      const xb = X(1) - 0.04, yb = yc(1) - 0.05;
      for (const lado of [-1, 1]) P.push({ geo: elip(T, [0.1, 0.11, 0.1], [xb, yb, lado * 0.075]), color: gris(1.12), tinte: true, grupo: "boca" });
      P.push({ geo: elip(T, [0.075, 0.06, 0.11], [xb - 0.01, yb - 0.085, 0]), color: gris(1.2), tinte: true, grupo: "boca" });   // el labio de abajo
      // las cerdas del labio: puntos oscuros sobre la almohadilla
      for (let k = 0; k < 22; k++) {
        const a = -1.1 + 2.2 * hash(k, 41), b = -0.6 + 1.3 * hash(k, 42), lado = k % 2 ? 1 : -1;
        const px = xb + 0.095 * Math.cos(b) * Math.cos(a * 0.5), py = yb + 0.1 * Math.sin(b), pz = lado * (0.075 + 0.09 * Math.abs(Math.sin(a * 0.5)));
        P.push({ geo: new T.SphereGeometry(0.008, 5, 4).translate(px, py, pz), color: negro, grupo: "boca" });
      }
      // las narinas: dos medias lunas oscuras arriba en la punta del hocico (se cierran bajo el agua)
      for (const lado of [-1, 1]) P.push({ geo: elip(T, [0.026, 0.012, 0.04], [NARIZ[0], NARIZ[1], lado * 0.055], [10, 6]).rotateY(0), color: negro, grupo: "cabeza" });
      for (const lado of [-1, 1]) { const p = P3(0.925, 1.05, lado);
        P.push({ geo: new T.SphereGeometry(0.016, 10, 8).translate(p[0], p[1], p[2] * 0.985), color: negro, grupo: "cabeza" }); }
      // LAS ALETAS pectorales: un remo aplanado con tres uñas claras en la punta
      const una = tonos.arena.clone().lerp(lin(COL.costa), noche ? 0.2 : 0.5);
      for (const [g, lado] of [["aleta_d", 1], ["aleta_i", -1]]) {
        const x0 = X(0.75), y0 = yc(0.75) - 0.16, z0 = lado * 0.36;
        const geo = elip(T, [0.24, 0.045, 0.11], [0, 0, 0], [18, 8]).rotateY(lado * 0.55).rotateX(lado * 0.35).translate(x0 + 0.12, y0 - 0.12, z0 + lado * 0.2);
        P.push({ geo, color: gris(0.9), tinte: true, grupo: g });
        P.push({ geo: elip(T, [0.1, 0.06, 0.08], [x0 + 0.01, y0 - 0.03, z0 + lado * 0.04], [12, 8]), color: gris(0.95), tinte: true, grupo: g });   // el codo
        for (let k = 0; k < 3; k++) {
          const a = lado * 0.55, r = 0.2 + 0.02 * k, px = x0 + 0.12 + r * Math.cos(a) * 0.98 + 0.02 * (k - 1), pz = z0 + lado * 0.2 + r * Math.sin(a) + 0.03 * (k - 1);
          P.push({ geo: new T.SphereGeometry(0.016, 6, 5).scale(1.3, 0.6, 1).translate(px, y0 - 0.12 - lado * 0.0 - 0.06, pz), color: una, grupo: g });
        }
      }
      // LA COLA en pala: un disco redondo y aplanado (más ancho que largo), con el borde algo más oscuro
      { const xc = X(0) - 0.27, y0 = yc(0) - 0.01;
        P.push({ geo: elip(T, [0.32, 0.055, 0.42], [xc, y0, 0], [36, 12]), color: gris(0.92), tinte: true, grupo: "pala" },
          { geo: elip(T, [0.26, 0.075, 0.3], [xc + 0.06, y0 + 0.004, 0], [28, 10]), color: gris(0.86), tinte: true, grupo: "pala" },
          { geo: elip(T, [0.26, 0.095, 0.21], [X(0) - 0.02, y0 + 0.01, 0], [20, 10]), color: gris(0.88), tinte: true, grupo: "pala" }); }
      // LO QUE NO SIGUE AL CUERPO (no se tiñe): el lodo del fondo al pacer, las burbujas y los anillos al respirar
      const costa = lin(COL.costa), LUZ = noche ? 0.12 : 0.28;
      const lodoC = tonos.suelo.clone().lerp(tonos.arena, 0.45).lerp(tonos.agua, 0.2);
      for (let k = 0; k < 9; k++) {
        const a = TAU * hash(k, 51), r = 0.1 + 0.25 * hash(k, 52), q = 0.06 + 0.06 * hash(k, 53);
        P.push({ geo: elip(T, [q * 1.5, q * 0.55, q * 1.3], [X(1) + 0.05 + r * Math.cos(a), 0.02 + 0.06 * hash(k, 54), r * Math.sin(a)], [10, 6]), color: lodoC.clone().lerp(costa, 0.15 * hash(k, 55)), grupo: "lodo" });
      }
      const espuma = (f) => tonos.agua.clone().lerp(costa, (noche ? 0.45 : 0.65) * (1 - 0.5 * f));
      for (let k = 0; k < 14; k++) {
        const a = TAU * hash(k, 61), r = 0.04 + 0.16 * hash(k, 62), y = -0.25 + 0.27 * hash(k, 63);
        P.push({ geo: new T.SphereGeometry(0.012 + 0.016 * hash(k, 64), 8, 6).translate(r * Math.cos(a), y, r * Math.sin(a)), color: espuma(0), luz: LUZ, grupo: "burbujas" });
      }
      for (let k = 0; k < 3; k++) P.push({ geo: new T.TorusGeometry(0.22 + 0.2 * k, 0.012 - 0.002 * k, 4, 32).rotateX(Math.PI / 2).translate(0, 0.006, 0), color: espuma(0.3 * k), luz: LUZ, grupo: "anillos" });
      P.push({ geo: new T.CylinderGeometry(0.16, 0.18, 0.012, 20).translate(0, 0.004, 0), color: espuma(0.1), luz: LUZ, grupo: "anillos" });
      return P;
    },
    // la pose en t (pura)
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const PO = E.pose && typeof E.pose === "object" ? E.pose : {};
      let nom = E.pose && typeof E.pose === "object" ? (E.pose.nombre || E.pose.pose) : E.pose;
      if (!nom) nom = vel !== null && vel > 0.05 ? "nadar" : "quieto";
      const fase = TAU * h(i, 71), lento = 0.5 + 0.5 * Math.sin(TAU * t / 5.2 + fase);
      // la pala: bate de arriba abajo (giro alrededor de z), lenta; el cuerpo contesta apenas
      const fq = nom === "nadar" ? 0.36 : nom === "subir" ? 0.42 : nom === "pacer" ? 0.16 : 0.12;
      const amp = nom === "nadar" ? 1 : nom === "subir" ? 0.8 : nom === "pacer" ? 0.35 : 0.3;
      const w = TAU * fq * t + fase;
      let cuerpo = [0, 0, 0.025 * amp * Math.sin(w + 1.4), 0, 0.03 * Math.sin(TAU * t / 4.1 + fase), 0];
      let cabeza = [0, 0, 0.03 * Math.sin(TAU * t / 6.3 + fase)], boca = [0, 0, 0];
      const cola = [0, 0, 0.14 * amp * Math.sin(w)], pala = [0, 0, 0.26 * amp * Math.sin(w - 1.1)];
      const remo = 0.12 * Math.sin(TAU * 0.22 * t + fase);
      let aleta_d = [0.1 + remo, 0, -0.15 + 0.5 * remo], aleta_i = [-0.1 - remo, 0, -0.15 + 0.5 * remo];
      let lodo = [0, 0, 0, 0, 0, 0, 0], burbujas = [0, 0, 0, 0, 0, 0, 0], anillos = [0, 0, 0, 0, 0, 0, 0];
      if (nom === "pacer") {
        // la cabeza baja al fondo, el cuerpo se inclina; masca (la almohadilla abre y cierra) y las aletas apoyan por turnos
        cuerpo = [0, 0, -0.09 + 0.01 * Math.sin(w), 0, 0.075 + 0.01 * lento, 0];
        const masca = Math.max(0, Math.sin(TAU * 1.1 * t + fase));
        cabeza = [0, 0.04 * Math.sin(TAU * t / 3.7 + fase), -0.3 + 0.03 * masca];
        boca = [0, 0, -0.06 * masca, 0, 0, 0, 1 + 0.04 * masca];
        const paso = Math.sin(TAU * 0.25 * t + fase);
        aleta_d = [0.15, 0, -0.42 + 0.2 * Math.max(0, paso)]; aleta_i = [-0.15, 0, -0.42 + 0.2 * Math.max(0, -paso)];
        const nube = 0.55 + 0.45 * fr(t / 2.4 + h(i, 72));
        lodo = [0, TAU * fr(t / 14), 0, 0.05 * Math.sin(TAU * t / 2.4), 0, 0, nube * (0.85 + 0.15 * lento)];
      } else if (nom === "subir") {
        // un ciclo: sube con el hocico arriba (0–0.36), asoma y suelta el aire (0.36–0.56), baja despacio (0.56–1)
        const per = Math.max(4, Number(PO.periodo) || 8), u = fr(t / per + (Number(PO.fase) || 0) + 0.25 * h(i, 73));
        const AL = Math.max(0, Number(PO.alto) || 2.0);
        const sube = u < 0.36 ? s3(u / 0.36) : u < 0.56 ? 1 : 1 - s3((u - 0.56) / 0.44);
        const arriba = u >= 0.36 && u < 0.56 ? Math.sin(Math.PI * (u - 0.36) / 0.2) : 0;
        const th = 0.48 * (u < 0.36 ? s3(u / 0.2) : u < 0.56 ? 1 : 1 - s3((u - 0.56) / 0.2)) - 0.12 * (u > 0.62 ? Math.sin(Math.PI * Math.min(1, (u - 0.62) / 0.3)) : 0);
        // las narinas quedan en la superficie: su altura con el giro th alrededor del pivote
        const nx = NARIZ[0] - PIV[0], ny = NARIZ[1] - PIV[1];
        const yN = PIV[1] + nx * Math.sin(th) + ny * Math.cos(th), xN = PIV[0] + nx * Math.cos(th) - ny * Math.sin(th);
        const dy = Math.max(0, AL - yN + 0.015) * sube;
        cuerpo = [0, 0, th + 0.02 * Math.sin(w), 0, dy, 0];
        cabeza = [0, 0, 0.1 * s3(u / 0.3) * (1 - s3((u - 0.56) / 0.2))];
        const sopla = arriba > 0 ? 0.3 + 0.7 * arriba : 0;
        burbujas = [0, TAU * fr(t / 9), 0, xN, AL, 0, sopla];
        const anillo = u >= 0.36 ? s3((u - 0.36) / 0.1) * (1 - s3((u - 0.62) / 0.2)) : 0;
        anillos = [0, 0, 0, xN - 0.05, AL, 0, anillo > 0.01 ? (0.6 + 1.2 * s3((u - 0.36) / 0.3)) * Math.min(1, anillo * 3) : 0];
        aleta_d = [0.05, 0, 0.15 - 0.2 * sube]; aleta_i = [-0.05, 0, 0.15 - 0.2 * sube];
      } else if (nom === "quieto") {
        cuerpo = [0.02 * Math.sin(TAU * t / 7 + fase), 0, 0.02 * Math.sin(TAU * t / 5 + fase), 0, 0.04 + 0.03 * lento, 0];
      }
      return { cuerpo, cabeza, boca, cola, pala, aleta_d, aleta_i, lodo, burbujas, anillos };
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
