// Objeto «quetzal» (ficha: quetzal.json): el quetzal low poly. MACHO: verde brillante por arriba, pecho y vientre rojos,
// pico amarillo, la cresta de casco (un abanico corto y redondo de la frente a la nuca), las alas con sus cobertoras verdes
// y las primarias oscuras, la cola corta de abajo blanca y las cobertoras de la cola muy largas (cuatro cintas: dos largas
// que se cruzan y dos cortas; su largo NO es un dato: se dibujan sin rotular). HEMBRA (
// `variante: 1`, poses `*_hembra`): verde más apagado, pecho y vientre grises, pico oscuro, cresta chica y sin las cintas largas.
// En METROS (x adelante = el pico, y arriba, z a su derecha). EL ORIGEN es donde se paran sus patas: sobre una percha, el
// punto alto de la rama. El cuerpo está modelado HORIZONTAL (de vuelo) con el centro en C; posado, el grupo `ave` lo
// endereza ≈ 60° y la cola cuelga detrás de la rama.
// ARTICULADO: `ave` (el cuerpo; pivote en C) → `cabeza` (pivote en el cuello: mira y picotea) → `cresta`, `pico`, `pico_h`,
// `fruto` (el fruto en el pico, solo después de tomarlo); `pecho_m` / `pecho_h` (rojo o gris, uno de los dos); `plegada`
// (las alas cerradas) o `ala_d` / `ala_i` (abiertas, aletean); `rabo` (la cola corta) y `cola` → `cola2` (las cintas largas en
// dos tramos: la punta ondea con retraso). Sin padre: `patas` (posado), `rama` (una percha de bosque nuboso con musgo, una
// bromelia, hojas y frutos chicos y oscuros, sueltos) y `fruto_rama` (el fruto que toma).
// POSES (`est.pose`): `posado` (por defecto quieto: mira a los lados, se acomoda, la cola cuelga y se mece), `vuela` (el
// cuerpo horizontal, aletea; la cola ondea detrás; sin rama) y `come` (posado, sale volando, toma el fruto AL VUELO sin
// posarse, vuelve a la percha y lo traga; ciclo de `periodo` s, 8 por defecto: deja la percha a los 3.4 s de su reloj, así
// que con `pose_desde` = la frase − 3.4 sale con ella). La hembra: `posado_hembra`, `vuela_hembra`, `come_hembra`.
// `pose_param`: `tronco: 0` (sin la percha propia: se posa en el árbol de otra pieza), `periodo`, `fase` (0–1 del ciclo). Sin pose pedida y vel > 0.3 m/s: `vuela`. No se afirma un
// «vuelo ondulante»: aleteo con un leve sube y baja. Todo es función pura de t (fase por instancia con ctx.hash). Sin
// luces (un ave no lleva): de noche se aclara para leerse. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  const A = 1.05;                                   // lo que se endereza posado (rad)
  const C = [0, 0.1, 0];                            // centro del cuerpo (posado, sobre la percha)
  const NK = [C[0] + 0.08, C[1] + 0.025, 0];        // el cuello (pivote de la cabeza)
  const HD = [C[0] + 0.112, C[1] + 0.036, 0], RH = 0.04;   // centro y radio de la cabeza (marco horizontal)
  const BT = [C[0] - 0.098, C[1] + 0.004, 0];       // la base de la cola
  const LL = 0.62;                                  // las cintas largas (largo ilustrativo, sin rotular)
  const P2 = [BT[0] - LL * 0.5, BT[1] - 0.012, 0];  // donde dobla la punta de las cintas
  const F = [0.42, 0.165, 0.2];                     // el fruto que toma (en la rama propia)
  const ovo = (T, c, rx, ry, rz, seg) => new T.SphereGeometry(1, seg || 18, Math.max(10, (seg || 18) * 0.6 | 0)).scale(rx, ry, rz).translate(c[0], c[1], c[2]);
  const vara = (T, a, b, r0, r1, seg) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CylinderGeometry(r1, r0, l, seg || 10).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // una cinta de la cola: una tira continua que se afina (dos caras), de s0 a s1 (fracción del largo L), con su caída,
  // su deriva en z y un leve alabeo; el nervio central un poco más alto
  const cinta = (T, L, z0, dz, s0, s1, ancho) => {
    const N = 12, pos = [], idx = [];
    const p = (s) => [BT[0] - 0.02 - L * s, BT[1] - 0.004 - 0.05 * s * s, z0 + dz * s];
    for (let k = 0; k <= N; k++) {
      const s = s0 + (s1 - s0) * k / N, c = p(s);
      const w = ancho * (1 - 0.45 * s) * (s > 0.88 ? Math.max(0.05, 1 - (s - 0.88) / 0.12) : 1) / 2;
      pos.push(c[0], c[1] - 0.003, c[2] - w, c[0], c[1] + 0.002, c[2], c[0], c[1] - 0.003, c[2] + w);
    }
    for (let k = 0; k < N; k++) for (let j = 0; j < 2; j++) {
      const a = k * 3 + j, b = a + 1, c = a + 3, d = a + 4;
      idx.push(a, c, b, b, c, d, a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return [g];
  };
  const NOMBRES = ["posado", "vuela", "come", "posado_hembra", "vuela_hembra", "come_hembra"];
  MAQ.OBJETOS.quetzal = {
    medidas: { largo_m: 0.95, ancho_m: 0.62, alto_m: 0.36 },
    poses: NOMBRES,
    grupos: {
      ave: { pivote: C },
      cabeza: { pivote: NK, padre: "ave" },
      cresta: { pivote: [HD[0], HD[1] + RH * 0.8, 0], padre: "cabeza" },
      pico: { pivote: [HD[0] + RH, HD[1] - 0.004, 0], padre: "cabeza" },
      pico_h: { pivote: [HD[0] + RH, HD[1] - 0.004, 0], padre: "cabeza" },
      fruto: { pivote: [HD[0] + RH + 0.03, HD[1] - 0.008, 0], padre: "cabeza" },
      pecho_m: { pivote: C, padre: "ave" },
      pecho_h: { pivote: C, padre: "ave" },
      plegada: { pivote: C, padre: "ave" },
      ala_d: { pivote: [C[0] + 0.03, C[1] + 0.03, 0.045], padre: "ave" },
      ala_i: { pivote: [C[0] + 0.03, C[1] + 0.03, -0.045], padre: "ave" },
      rabo: { pivote: BT, padre: "ave" },
      cola: { pivote: BT, padre: "ave" },
      cola2: { pivote: P2, padre: "cola" },
      patas: { pivote: [0, 0, 0] },
      rama: { pivote: [0, 0, 0] },
      fruto_rama: { pivote: [F[0], F[1] + 0.035, F[2]] },
    },
    // el verde del lomo por instancia: 0 = macho (brillante), 1 = hembra (apagado); el protagonista va en el acento
    variantes(ctx) {
      const t = ctx.tonos, C2 = (k) => ctx.lin(ctx.COL[k]), noche = ctx.ES.modo === 1;
      const v = t.bien.clone().lerp(C2("tierra_baja"), 0.35).multiplyScalar(noche ? 1.9 : 1.05);
      return [v, v.clone().lerp(t.muro, 0.3).multiplyScalar(0.82), v.clone().lerp(C2("costa"), 0.12)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, noche = ES.modo === 1, B = noche ? 1.7 : 1;
      const gris = (v) => new T.Color(v, v, v), blanco = new T.Color(1, 1, 1);
      const rojo = tonos.mal.clone().multiplyScalar(noche ? 1.6 : 1.05);
      const amarillo = tonos.medio.clone().lerp(lin(COL.luces), 0.4).multiplyScalar(noche ? 1.5 : 1.08);
      const negro = tonos.asfalto.clone().multiplyScalar(noche ? 0.55 : 0.22);
      const claro = lin(COL.costa).lerp(blanco, 0.55).multiplyScalar(noche ? 0.85 : 1);
      const grisH = tonos.muro.clone().lerp(gris(0.5), 0.6).multiplyScalar(noche ? 1.3 : 0.8);
      const pata = tonos.asfalto.clone().lerp(tonos.techo, 0.3).multiplyScalar(0.5 * B);
      const corteza = lin(COL.tierra_media).lerp(tonos.asfalto, 0.5).multiplyScalar((noche ? 1.4 : 0.55));
      const musgo = lin(COL.tierra_baja).lerp(tonos.medio, 0.28).multiplyScalar(noche ? 1.5 : 0.95);
      const hoja = lin(COL.tierra_baja).multiplyScalar(noche ? 1.3 : 0.62);
      const bromelia = lin(COL.tierra_baja).lerp(tonos.mal, 0.18).multiplyScalar(noche ? 1.4 : 0.8);
      const fruta = tonos.asfalto.clone().lerp(lin(COL.tierra_baja), 0.18).multiplyScalar(noche ? 0.9 : 0.3);
      const P = [];
      const add = (geo, color, grupo, tinte) => P.push(tinte ? { geo, color, tinte: true, grupo } : { geo, color, grupo });
      // CUERPO (marco horizontal, centro C): el lomo verde, el pecho alto verde (el «babero») y la nuca
      add(ovo(T, C, 0.105, 0.062, 0.066, 26), gris(1), "ave", true);
      add(ovo(T, [C[0] - 0.01, C[1] + 0.028, 0], 0.088, 0.036, 0.056, 20), gris(1.15), "ave", true);
      add(ovo(T, [C[0] + 0.07, C[1] + 0.002, 0], 0.045, 0.052, 0.064, 18), gris(1.08), "ave", true);
      // PECHO Y VIENTRE: rojo (macho) o gris (hembra), hasta las cobertoras de abajo de la cola
      for (const [g, col] of [["pecho_m", rojo], ["pecho_h", grisH]]) {
        add(ovo(T, [C[0] - 0.006, C[1] - 0.026, 0], 0.096, 0.044, 0.061, 22), col, g);
        add(ovo(T, [C[0] - 0.07, C[1] - 0.02, 0], 0.045, 0.026, 0.04, 14), col, g);
      }
      // ALAS CERRADAS a los costados: cobertoras verdes largas, el borde y las primarias oscuras que asoman atrás
      for (const z of [-1, 1]) {
        add(ovo(T, [C[0] - 0.012, C[1] + 0.014, z * 0.056], 0.098, 0.042, 0.017, 18), gris(1.22), "plegada", true);
        add(ovo(T, [C[0] - 0.035, C[1] + 0.004, z * 0.061], 0.07, 0.026, 0.012, 14), gris(0.9), "plegada", true);
        add(ovo(T, [C[0] - 0.098, C[1] + 0.006, z * 0.042], 0.05, 0.016, 0.014, 12), negro, "plegada");
      }
      // ALAS ABIERTAS (vuelo): anchas y redondas; las cobertoras verdes y las primarias oscuras abiertas en dedos
      for (const z of [-1, 1]) {
        const g = z > 0 ? "ala_d" : "ala_i";
        add(ovo(T, [C[0] + 0.02, C[1] + 0.03, z * 0.13], 0.07, 0.009, 0.1, 16), gris(1.15), g, true);
        add(ovo(T, [C[0] - 0.01, C[1] + 0.028, z * 0.18], 0.075, 0.007, 0.12, 16), gris(0.85), g, true);
        for (let k = 0; k < 5; k++) {
          const zz = z * (0.24 + 0.024 * k), xx = C[0] - 0.035 - 0.012 * k;
          add(ovo(T, [0, 0, 0], 0.042 - 0.003 * k, 0.005, 0.03, 10).rotateY(-z * (0.15 + 0.12 * k)).translate(xx, C[1] + 0.026, zz), negro, g);
        }
      }
      // CABEZA (pivote en el cuello): el cuello, la cabeza redonda, los ojos, la cresta de casco y el pico corto
      add(vara(T, [NK[0] - 0.02, NK[1] - 0.005, 0], [HD[0] - 0.012, HD[1] - 0.004, 0], 0.042, 0.034, 14), gris(1.08), "cabeza", true);
      add(ovo(T, HD, RH, RH * 0.95, RH * 0.92, 20), gris(1.12), "cabeza", true);
      add(ovo(T, [HD[0] + 0.012, HD[1] - 0.012, 0], RH * 0.8, RH * 0.6, RH * 0.85, 14), gris(1.0), "cabeza", true);
      for (const z of [-1, 1]) {
        add(ovo(T, [HD[0] + 0.02, HD[1] + 0.008, z * 0.032], 0.009, 0.01, 0.006, 10), negro, "cabeza");
        add(ovo(T, [HD[0] + 0.021, HD[1] + 0.009, z * 0.0345], 0.004, 0.004, 0.003, 6), claro, "cabeza");
      }
      // la cresta: un abanico corto y redondeado, angosto, de la frente a la nuca (cerdas en tres capas)
      add(ovo(T, [HD[0] - 0.004, HD[1] + RH * 0.78, 0], 0.05, 0.03, 0.012, 16), gris(1.2), "cresta", true);
      add(ovo(T, [HD[0] + 0.012, HD[1] + RH * 0.7, 0], 0.035, 0.022, 0.017, 14), gris(1.1), "cresta", true);
      add(ovo(T, [HD[0] - 0.026, HD[1] + RH * 0.62, 0], 0.03, 0.02, 0.015, 12), gris(1.0), "cresta", true);
      // el pico: corto y ancho, medio cubierto de cerdas
      for (const [g, col] of [["pico", amarillo], ["pico_h", negro.clone().lerp(grisH, 0.3)]]) {
        add(new T.ConeGeometry(0.014, 0.03, 12).scale(1, 1, 1.1).rotateZ(-Math.PI / 2).translate(HD[0] + RH + 0.01, HD[1] - 0.006, 0), col, g);
      }
      add(ovo(T, [HD[0] + RH * 0.85, HD[1] - 0.002, 0], 0.012, 0.012, 0.016, 10), gris(1.15), "cabeza", true);
      // el fruto en el pico (chico, oscuro)
      add(ovo(T, [HD[0] + RH + 0.03, HD[1] - 0.008, 0], 0.012, 0.014, 0.012, 12), fruta, "fruto");
      // LA COLA CORTA (rabo): arriba oscura, abajo clara
      add(ovo(T, [BT[0] - 0.07, BT[1] + 0.002, 0], 0.08, 0.01, 0.026, 14), gris(0.75), "rabo", true);
      add(ovo(T, [BT[0] - 0.068, BT[1] - 0.007, 0], 0.078, 0.008, 0.028, 14), claro, "rabo");
      // LAS CINTAS (cobertoras de la cola): dos largas que se cruzan en dos tramos, dos cortas
      const largas = [[LL, 0.009, -0.03, 0.03], [LL * 0.93, -0.009, 0.03, 0.03]];
      for (const [L, z0, dz, w] of largas) {
        cinta(T, L, z0, dz, 0, 0.5 * LL / L, w).forEach((g) => add(g, gris(1.18), "cola", true));
        cinta(T, L, z0, dz, 0.5 * LL / L, 1, w).forEach((g) => add(g, gris(1.18), "cola2", true));
      }
      for (const [L, z0, dz] of [[0.3, 0.012, 0.01], [0.26, -0.012, -0.012]]) {
        cinta(T, L, z0, dz, 0, 1, 0.034).forEach((g) => add(g, gris(1.05), "cola", true));
      }
      // PATAS (posado): cortas, con los dedos que agarran la rama
      for (const z of [-1, 1]) {
        add(vara(T, [0.012, 0.045, z * 0.02], [0.002, 0.004, z * 0.02], 0.006, 0.005, 8), pata, "patas");
        add(new T.BoxGeometry(0.03, 0.007, 0.008).translate(0.008, 0.002, z * 0.02), pata, "patas");
        add(new T.BoxGeometry(0.014, 0.007, 0.007).rotateZ(-0.9).translate(0.024, -0.006, z * 0.02), pata, "patas");
        add(new T.BoxGeometry(0.014, 0.007, 0.007).rotateZ(0.9).translate(-0.012, -0.006, z * 0.02), pata, "patas");
      }
      // LA RAMA (percha de bosque nuboso): la rama de lado a lado (las patas en su lomo), musgo, barbas que cuelgan, una
      // bromelia, la ramita que sale adelante con hojas de laurel y frutos chicos y oscuros, sueltos (sin racimos)
      add(vara(T, [0.0, -0.034, -0.55], [0.0, -0.028, 0.0], 0.034, 0.029, 16), corteza, "rama");
      add(vara(T, [0.0, -0.028, 0.0], [0.012, -0.018, 0.55], 0.029, 0.019, 16), corteza, "rama");
      for (let k = 0; k < 14; k++) {
        const z = -0.5 + k * 0.075 + 0.03 * ctx.hash(k, 91), ang = (ctx.hash(k, 92) - 0.5) * 2.2, r = 0.012 + 0.012 * ctx.hash(k, 93);
        if (Math.abs(z) < 0.05) continue;                 // donde se para el ave, la corteza limpia
        add(new T.IcosahedronGeometry(r, 1).scale(1.4, 0.75, 1.2).translate(0.03 * Math.sin(ang), -0.028 + 0.03 * Math.cos(ang), z), musgo.clone().multiplyScalar(0.85 + 0.3 * ctx.hash(k, 94)), "rama");
      }
      for (let k = 0; k < 6; k++) {
        const z = -0.46 + k * 0.17 + 0.04 * ctx.hash(k, 95), l = 0.07 + 0.08 * ctx.hash(k, 96);
        if (Math.abs(z) < 0.08) continue;
        add(new T.ConeGeometry(0.009, l, 6).rotateX(Math.PI).translate(0.008 * (ctx.hash(k, 97) - 0.5), -0.06 - l / 2, z), musgo.clone().multiplyScalar(0.8), "rama");
      }
      // la bromelia: una roseta de hojas que se abren, sobre el lomo de la rama
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * TAU, l = 0.07 + 0.02 * (k % 2);
        add(new T.ConeGeometry(0.012, l, 5).scale(1, 1, 0.35).translate(0, l / 2, 0).rotateZ(-0.75).rotateY(a).translate(0, -0.004, -0.36), bromelia.clone().multiplyScalar(0.9 + 0.2 * (k % 3) / 2), "rama");
      }
      add(new T.ConeGeometry(0.008, 0.05, 6).translate(0, 0.02, -0.36), bromelia.clone().lerp(tonos.mal, 0.3), "rama");
      // la ramita adelante y su punta
      add(vara(T, [0.0, -0.012, 0.18], [0.16, 0.24, 0.2], 0.013, 0.01, 10), corteza, "rama");
      add(vara(T, [0.16, 0.24, 0.2], [0.5, 0.262, 0.2], 0.01, 0.006, 10), corteza, "rama");
      add(vara(T, [0.0, -0.02, -0.25], [-0.2, 0.18, -0.3], 0.012, 0.008, 10), corteza, "rama");
      const HOJAS = [[0.22, 0.27, 0.27, 0.5, 0.4], [0.33, 0.28, 0.13, -0.6, -0.3], [0.5, 0.27, 0.25, 0.3, 0.2], [0.53, 0.25, 0.14, -0.2, -0.5],
        [0.08, 0.13, 0.25, 1.0, 0.6], [-0.2, 0.2, -0.24, 0.7, -0.3], [-0.24, 0.17, -0.34, -0.4, 0.5], [-0.12, 0.13, -0.33, 0.2, 0.9],
        [0.04, -0.005, 0.5, 0.4, 0.3], [-0.03, -0.01, 0.42, -0.5, -0.4], [0.02, -0.02, -0.5, 0.8, 0.1]];
      HOJAS.forEach(([x, y, z, ry, rz], k) => {
        add(ovo(T, [0, 0, 0], 0.062, 0.004, 0.022, 10).translate(0.05, 0, 0).rotateZ(rz * 0.6 - 0.2).rotateY(ry * 2.2).translate(x, y, z), hoja.clone().multiplyScalar(0.85 + 0.3 * ctx.hash(k, 98)), "rama");
      });
      // frutos que se quedan (dos), con su pedúnculo
      for (const [x, z] of [[0.28, 0.215], [0.5, 0.18]]) {
        const y0 = 0.25;
        add(vara(T, [x, y0, z], [x, y0 - 0.045, z], 0.0025, 0.002, 5), corteza, "rama");
        add(ovo(T, [x, y0 - 0.062, z], 0.011, 0.016, 0.011, 12), fruta, "rama");
      }
      // el fruto que toma
      add(vara(T, [F[0], 0.258, F[2]], [F[0], F[1] + 0.02, F[2]], 0.0025, 0.002, 5), corteza, "rama");
      add(ovo(T, F, 0.012, 0.017, 0.012, 12), fruta, "fruto_rama");
      return P;
    },
    // la pose en t (pura): mezcla lo posado y lo que vuela con w (0 = posado, 1 = vuela)
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? null : Math.abs(E.vel);
      const Q = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose };
      let nom = Q.nombre || Q.pose;
      if (NOMBRES.indexOf(nom) < 0) nom = vel !== null && vel > 0.3 ? "vuela" : "posado";
      const hembra = /_hembra$/.test(nom);
      nom = nom.replace(/_hembra$/, "");
      // `tronco: 0` (el actor lo pasa como false): sin la percha propia
      const conRama = nom !== "vuela" && Q.tronco !== false && Q.tronco !== 0;
      const f0 = h(i, 81) * TAU;
      // la mirada (a los lados, sobre el eje del cuerpo) y la respiración
      const mira = 0.55 * Math.sin(TAU * t / (5.5 + 2 * h(i, 82)) + f0) * Math.max(0, Math.sin(TAU * t / (9 + 3 * h(i, 83)) + 2 * f0));
      const resp = Math.sin(TAU * t / 2.4 + f0);
      // estado posado
      let w = 0, dx = 0, dy = 0, dz = 0, alza = 0, cab = 0, fruto = 0, frutoRama = 1, aleteo = 0, cabMira = mira;
      // un acomodo de alas cada tanto (posado): sacude 0.4 s
      const acom = (() => { const c = 9 + 3 * h(i, 84), q = fr(t / c + h(i, 85)) * c; return q < 0.4 ? Math.sin(Math.PI * q / 0.4) : 0; })();
      if (nom === "vuela") {
        w = 1; aleteo = 1; dy = 0.015 * Math.sin(TAU * t / 1.4 + f0);
      } else if (nom === "come") {
        const per = Math.max(5, +Q.periodo || 8), q = fr(t / per + (+Q.fase || 0)) * per;
        // 0–3.4 posado · 3.4–4.1 sale · 4.1–4.9 se cierne y toma el fruto (4.55) · 4.9–5.6 vuelve · 5.6–… traga
        const T0 = 3.4, T1 = 4.1, T2 = 4.9, T3 = 5.6, TOMA = 4.55;
        const tx = F[0] - 0.158 - C[0], ty = F[1] - 0.082 - C[1], tz = F[2];
        if (q >= T0 && q < T3) {
          aleteo = 1;
          if (q < T1) { const u = s3((q - T0) / (T1 - T0)); w = s3((q - T0) / 0.25); dx = tx * u; dy = ty * u + 0.06 * Math.sin(Math.PI * u); dz = tz * u; }
          else if (q < T2) { w = 1; dx = tx; dy = ty + 0.006 * Math.sin(TAU * q * 2); dz = tz; }
          else { const u = s3((q - T2) / (T3 - T2)); w = 1 - s3((q - (T3 - 0.25)) / 0.25); dx = tx * (1 - u); dy = ty * (1 - u) + 0.05 * Math.sin(Math.PI * u); dz = tz * (1 - u); }
          cabMira = 0;
        }
        // cerniéndose: el cuerpo más erguido que en vuelo, el pico al fruto (un picotazo en TOMA)
        const cierne = q >= T1 - 0.15 && q < T2 + 0.1 ? s3((q - (T1 - 0.15)) / 0.2) * (1 - s3((q - T2 + 0.1) / 0.2)) : 0;
        alza = cierne;
        cab = -0.25 * cierne + 0.12 * Math.max(0, Math.sin(Math.PI * (q - TOMA + 0.12) / 0.24)) * (Math.abs(q - TOMA) < 0.12 ? 1 : 0);
        frutoRama = q < TOMA ? 1 : q > per - 0.7 ? s3((q - (per - 0.7)) / 0.6) : 0;
        // el fruto en el pico desde que lo toma; ya posado, lo traga (se encoge con dos cabeceos)
        fruto = q >= TOMA && q < T3 + 0.9 ? 1 - s3((q - T3 - 0.4) / 0.5) : 0;
        if (q > T3 && q < T3 + 1) cab += 0.15 * Math.sin(TAU * (q - T3) * 2) * (1 - (q - T3));
      }
      // ave: posado = enderezado A; vuela = casi horizontal; cerniéndose = 0.45
      const rzAve = A * (1 - w) + 0.06 * w + 0.39 * alza + 0.025 * resp * (1 - w) - 0.04 * aleteo * Math.sin(TAU * t * 3.1 + f0) * w;
      const ave = [0.04 * acom * (1 - w), 0, rzAve, dx, dy + 0.003 * resp * (1 - w), dz, 1];
      // la cabeza: posada mira al frente (contra el enderezado), en vuelo sigue al cuerpo
      const cabeza = [cabMira * (1 - w), 0.1 * cabMira * (1 - w), -A * (1 - w) - 0.06 * w - 0.39 * alza * 0.6 + cab, 0, 0, 0, 1];
      // alas: plegadas posado; abiertas y aleteando en vuelo (≈ 3 Hz, más rápido al cernirse)
      const abre = aleteo > 0 && w > 0.05;
      const hz = 3 + 1.2 * alza, fa = Math.sin(TAU * t * hz + f0), ang = 0.25 + 0.75 * fa;
      const ala_d = abre ? [-ang, 0.1 * fa, 0, 0, 0, 0, 1] : [0, 0, 0, 0, 0, 0, 0];
      const ala_i = abre ? [ang, -0.1 * fa, 0, 0, 0, 0, 1] : [0, 0, 0, 0, 0, 0, 0];
      const plegada = abre ? [0, 0, 0, 0, 0, 0, 0] : [0.03 * acom, 0, 0, 0, 0.004 * acom, 0, 1];
      // la cola: posada cuelga (≈ vertical, se mece despacio); en vuelo va detrás y la punta ondea con retraso
      const meceP = 0.035 * Math.sin(TAU * t / 3.3 + f0), meceV = Math.sin(TAU * t * 1.3 + f0);
      const colaRz = (0.47 + meceP) * (1 - w) + (-0.04 + 0.06 * meceV) * w + 0.45 * alza;
      const cola = [0.03 * Math.sin(TAU * t / 4.1 + f0) * (1 - w), 0, colaRz, 0, 0, 0, hembra ? 0 : 1];
      const cola2 = [0, 0, (0.05 * Math.sin(TAU * t / 3.3 + f0 - 0.8)) * (1 - w) + 0.12 * Math.sin(TAU * t * 1.3 + f0 - 1.3) * w, 0, 0, 0, 1];
      const rabo = [0, 0, colaRz * 0.9, 0, 0, 0, 1];
      const patas = w > 0.15 ? [0, 0, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 1];
      return {
        ave, cabeza, ala_d, ala_i, plegada, cola, cola2, rabo, patas,
        cresta: [0, 0, 0, 0, 0, 0, hembra ? 0.6 : 1],
        pico: [0, 0, 0, 0, 0, 0, hembra ? 0 : 1], pico_h: [0, 0, 0, 0, 0, 0, hembra ? 1 : 0],
        pecho_m: [0, 0, 0, 0, 0, 0, hembra ? 0 : 1], pecho_h: [0, 0, 0, 0, 0, 0, hembra ? 1 : 0],
        fruto: [0, 0, 0, 0, 0, 0, Math.max(0, fruto)],
        rama: [0, 0, 0, 0, 0, 0, conRama ? 1 : 0],
        fruto_rama: [0, 0, 0, 0, 0, 0, conRama ? frutoRama : 0],
      };
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
