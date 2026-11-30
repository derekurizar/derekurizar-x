// Objeto «camioncana» (ficha: camioncana.json): un cabezal genérico de cofre largo (sin logo, sin marca, sin rótulo) que
// jala uno o dos remolques de jaula alta cargados de caña cortada: la fila de camiones que llega al ingenio en zafra. En
// METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro del tren de dos remolques: 22 m de largo,
// 2.6 de ancho, 3.9 al tope de la jaula). Lo dibujan actor y flujo con ctx.flota: el cabezal toma el color de la instancia
// (`tinte`, una de `variantes`; el protagonista, en el acento) y las jaulas un metal gastado (`tinte2`, nunca el acento).
// La caña: tallos tendidos a lo largo, apilados en lomo sobre la jaula y asomando por los extremos, en un tono de paja que
// sale del estilo (la fuente no dice su color: neutro). El número de remolques NO es un dato (la fuente no lo dice): es una
// variante de dibujo.
// ARTICULADO (grupos): `cabina` (cabina y cofre: se mece en la suspensión al rodar) · `e0`…`e7` (un eje cada uno con sus
// llantas, rines y tuercas: giran con lo recorrido) · `rem2` (el segundo remolque con su lanza y sus luces) · `carga1`,
// `carga2` (la caña de cada jaula) · `resto1`, `resto2` (los tallos sueltos en el piso de la jaula vacía) · `humo0`…`humo4`.
// POSES: `rodar` (por defecto: dos remolques cargados), `uno` (un remolque cargado), `vacio` (dos jaulas vacías, el regreso
// al campo), `uno_vacio`. Con `dobla` en la pose (pose_param {dobla: 1}) el segundo remolque dobla en las curvas del
// camino (est.rumbo_atras, m528); por defecto va rígido. Lo recorrido: `est.dist` (m) si quien lo lleva lo da; si no, vel × t. Todo es función pura de t.
// Sin colores escritos: todo de ctx.tonos / ctx.COL.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const TAU = 2 * Math.PI;
  const fr = (x) => ((x % 1) + 1) % 1;
  const RR = 0.52;                                          // radio de llanta
  // los ejes: [x, dobles?]; 0–2 cabezal, 3–4 remolque 1, 5–7 remolque 2 (el 5 es la carretilla delantera)
  const EJES = [[9.55, false], [6.35, true], [5.1, true], [-0.9, true], [-2.15, true], [-4.55, true], [-9.0, true], [-10.25, true]];
  const R1 = [-3.0, 7.0], R2 = [-11.0, -3.75];             // de dónde a dónde va cada jaula (x)
  const PISO = 1.32, TOPE = 3.9;                            // piso de la jaula y tope de sus postes
  const XE = 7.55, YE = 4.05, ZE = [-1.05, 1.05];           // las bocas de los dos escapes verticales
  const NH = 5, PH = 2.4;
  const RUEDA = (T, x, z, ancho) => new T.CylinderGeometry(RR, RR, ancho, 18).rotateX(Math.PI / 2).translate(x, RR, z);
  const DISCO = (T, r, x, z, gr) => new T.CylinderGeometry(r, r, gr, 14).rotateX(Math.PI / 2).translate(x, RR, z);
  // un tallo de caña tendido a lo largo (x), con un leve cabeceo y giro para que la pila no sea un bloque
  const TALLO = (T, r, l, x, y, z, cab, giro) => new T.CylinderGeometry(r, r * 0.9, l, 6).rotateZ(Math.PI / 2 + cab).rotateY(giro).translate(x, y, z);

  const grupos = {
    cabina: { pivote: [8.4, 1.1, 0] },
    rem2: { pivote: [-3.0, 1.0, 0] },
    carga1: { pivote: [(R1[0] + R1[1]) / 2, PISO, 0] },
    carga2: { pivote: [(R2[0] + R2[1]) / 2, PISO, 0], padre: "rem2" },
    resto1: { pivote: [(R1[0] + R1[1]) / 2, PISO, 0] },
    resto2: { pivote: [(R2[0] + R2[1]) / 2, PISO, 0], padre: "rem2" },
  };
  // m528: lo del segundo remolque (su carga y sus ejes 5–7) cuelga de `rem2`: dobla con él en su enganche
  EJES.forEach(([x], k) => { grupos["e" + k] = k >= 5 ? { pivote: [x, RR, 0], padre: "rem2" } : { pivote: [x, RR, 0] }; });
  for (let k = 0; k < NH; k++) grupos["humo" + k] = { pivote: [XE, YE, ZE[k % 2]] };

  // una jaula (piso, largueros, postes, travesaños, cabecera de malla y zócalo) entre x0 y x1, en el grupo g
  function jaula(T, pon, x0, x1, g, metal, chasis, luzC, luzR) {
    const L = x1 - x0, xc = (x0 + x1) / 2, ex = g ? { grupo: g } : {};
    const tv = Object.assign({ tinte2: true }, ex), blanco = new T.Color(1, 1, 1);
    pon(B(T, L, 0.16, 2.56, xc, PISO - 0.16, 0), chasis, ex);                              // el piso
    for (const z of [-0.5, 0.5]) pon(B(T, L - 0.2, 0.3, 0.16, xc, PISO - 0.48, z), chasis, ex);   // los largueros
    for (const s of [-1, 1]) {
      pon(B(T, L, 0.22, 0.08, xc, PISO - 0.18, s * 1.27), blanco, tv);                       // el zócalo
      const n = Math.max(4, Math.round(L / 1.05));
      for (let i = 0; i <= n; i++) pon(B(T, 0.1, TOPE - PISO, 0.1, x0 + 0.05 + (L - 0.1) * i / n, PISO, s * 1.25), blanco, tv);
      for (const y of [2.05, 2.8, TOPE - 0.1]) pon(B(T, L, 0.09, 0.07, xc, y, s * 1.28), blanco, tv);
      // las luces de gálibo del costado (ámbar del estilo)
      for (const x of [x0 + 0.3, xc, x1 - 0.3]) pon(B(T, 0.12, 0.08, 0.04, x, PISO - 0.08, s * 1.32), luzC, Object.assign({ luz: 0.7 }, ex));
    }
    // la cabecera alta y la trasera: marco con malla (barras cruzadas), abierta a la vista
    for (const [x, sx] of [[x1 - 0.05, 1], [x0 + 0.05, -1]]) {
      for (const z of [-1.25, 1.25]) pon(B(T, 0.12, TOPE - PISO + 0.1, 0.12, x, PISO, z), blanco, tv);
      pon(B(T, 0.12, 0.12, 2.6, x, TOPE - 0.02, 0), blanco, tv);
      for (let k = 1; k < 6; k++) pon(B(T, 0.05, TOPE - PISO, 0.05, x, PISO, -1.25 + k * 2.5 / 6), metal, ex);
      for (const y of [1.9, 2.6, 3.3]) pon(B(T, 0.05, 0.06, 2.5, x, y, 0), metal, ex);
      if (sx < 0) {
        pon(B(T, 0.14, 0.18, 2.5, x - 0.08, 0.72, 0), chasis, ex);                             // la defensa trasera
        for (const z of [-1.05, 1.05]) pon(B(T, 0.06, 0.22, 0.3, x - 0.1, 0.95, z), luzR, Object.assign({ luz: 0.6 }, ex));
      }
    }
    // las loderas sobre los ejes de atrás
    for (const z of [-1.2, 1.2]) pon(B(T, 2.6, 0.06, 0.32, x0 + 1.8, 1.12, z), chasis, ex);
  }

  // la caña de una jaula: el cuerpo (que se ve entre los postes, rugoso) y los tallos del lomo y de los extremos
  function cana(T, pon, x0, x1, g, tonosCana, hash, semilla) {
    const L = x1 - x0, xc = (x0 + x1) / 2, ex = { grupo: g };
    const base = tonosCana[0];
    pon(B(T, L - 0.3, TOPE - PISO - 0.05, 2.4, xc, PISO, 0), base.clone().multiplyScalar(0.82), ex);
    // en las caras laterales, haces de tallos tendidos que asoman entre los postes (no una caja lisa)
    let n = semilla;
    for (const s of [-1, 1]) for (let fila = 0; fila < 7; fila++) {
      const y = PISO + 0.2 + fila * 0.34;
      let x = x0 + 0.2 + 0.4 * hash(n, 3);
      while (x < x1 - 0.6) {
        const l = Math.min(1.6 + 1.6 * hash(n, 4), x1 - 0.2 - x);
        pon(TALLO(T, 0.045, l, x + l / 2, y + 0.06 * (hash(n, 5) - 0.5), s * 1.2, 0.04 * (hash(n, 6) - 0.5), 0.03 * (hash(n, 7) - 0.5)), tonosCana[n % 3], ex);
        x += l + 0.05; n++;
      }
    }
    // el lomo: capas de tallos que suben al centro y desbordan un poco el tope de la jaula
    for (let capa = 0; capa < 3; capa++) for (let j = 0; j < 14; j++) {
      const z = -1.15 + j * (2.3 / 13);
      const lomo = 0.42 * (1 - (z / 1.3) * (z / 1.3)) - capa * 0.12;
      if (lomo < 0.04) continue;
      let x = x0 + 0.1 + 0.6 * hash(n, 8);
      while (x < x1 - 0.4) {
        const l = Math.min(1.8 + 1.8 * hash(n, 9), x1 + 0.25 - x);
        const y = TOPE - 0.08 + lomo * (capa === 0 ? 1 : 0.7) + 0.05 * hash(n, 10);
        pon(TALLO(T, 0.05, l, x + l / 2, y, z + 0.06 * (hash(n, 11) - 0.5), 0.06 * (hash(n, 12) - 0.5), 0.08 * (hash(n, 13) - 0.5)), tonosCana[(n + capa) % 3], ex);
        x += l + 0.02; n++;
      }
    }
    // las puntas que asoman por la trasera (tallos cortados) y algunas hojas secas arriba
    for (let k = 0; k < 18; k++) {
      const y = PISO + 0.3 + (TOPE - PISO) * hash(n + k, 14), z = -1.05 + 2.1 * hash(n + k, 15), l = 0.5 + 0.5 * hash(n + k, 16);
      pon(TALLO(T, 0.045, l, x0 - l / 2 + 0.25, y, z, 0.15 * (hash(n + k, 17) - 0.5), 0.2 * (hash(n + k, 18) - 0.5)), tonosCana[k % 3], ex);
    }
    for (let k = 0; k < 10; k++) {
      const x = x0 + 0.6 + (L - 1.2) * hash(n + k, 21), z = -0.9 + 1.8 * hash(n + k, 22);
      const y = TOPE + 0.32 * (1 - (z / 1.3) * (z / 1.3)) + 0.05;
      pon(new T.ConeGeometry(0.16, 0.7, 4).rotateZ(1.2 + 0.6 * hash(n + k, 23)).rotateY(TAU * hash(n + k, 24)).translate(x, y + 0.08, z), tonosCana[3], ex);
    }
  }

  // los tallos sueltos que quedan en el piso de la jaula vacía
  function resto(T, pon, x0, x1, g, tonosCana, hash, semilla) {
    for (let k = 0; k < 14; k++) {
      const n = semilla + k, x = x0 + 0.6 + (x1 - x0 - 1.2) * hash(n, 31), z = -1.0 + 2.0 * hash(n, 32), l = 0.8 + 1.4 * hash(n, 33);
      pon(TALLO(T, 0.045, l, x, PISO + 0.05, z, 0, TAU * hash(n, 34) * 0.4 - 0.4), tonosCana[k % 3], { grupo: g });
    }
  }

  MAQ.OBJETOS.camioncana = {
    medidas: { largo_m: 22.0, ancho_m: 2.6, alto_m: 3.9 },
    cabecea: true,
    poses: ["rodar", "uno", "vacio", "uno_vacio"],
    faros: [[10.95, 1.15, -0.85], [10.95, 1.15, 0.85]], pilotos: [[-3.12, 0.95, -1.05], [-3.12, 0.95, 1.05]],
    grupos,
    variantes: (ctx) => ctx.tonos.vehiculos,
    // las jaulas: metal pintado y gastado del estilo (nunca el acento)
    variantes2(ctx) {
      const { tonos, ES } = ctx, noche = ES.noche || ES.modo === 1;
      const base = noche ? tonos.muro.clone().lerp(tonos.techo, 0.3) : tonos.muro.clone().lerp(tonos.linea, 0.6);
      return [base, base.clone().lerp(tonos.arena, 0.2), base.clone().lerp(tonos.secundario, 0.25), base.clone().multiplyScalar(0.8)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES, hash } = ctx, blanco = new T.Color(1, 1, 1);
      const noche = ES.noche || ES.modo === 1;
      const vidrio = tonos.linea.clone().lerp(tonos.techo, 0.25), llanta = tonos.linea.clone().multiplyScalar(0.85);
      const metal = tonos.linea.clone().lerp(tonos.techo, 0.5), chasis = tonos.linea.clone().lerp(tonos.muro, 0.35);
      const rin = tonos.techo.clone().lerp(tonos.arena, 0.35), cromo = tonos.techo.clone().lerp(lin(COL.luces), 0.15);
      const luzC = lin(COL.luces), luzR = tonos.mal;
      // la caña: paja neutra del estilo (la fuente no dice su color), tres tonos y uno seco para las hojas
      const paja = noche ? tonos.verde.clone().lerp(tonos.muro, 0.45).lerp(luzC, 0.18) : tonos.verde.clone().lerp(tonos.arena, 0.55).multiplyScalar(0.92);
      const tonosCana = [paja, paja.clone().multiplyScalar(0.86), paja.clone().lerp(tonos.techo, 0.25), paja.clone().lerp(tonos.arena, 0.5).multiplyScalar(1.05)];
      const P = [];
      const pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));

      // ── RUEDAS (grupos e0…e7): llantas, rin con aro y seis tuercas (que se vea el giro), y la masa
      EJES.forEach(([x, dobles], k) => {
        const g = { grupo: "e" + k };
        const zs = dobles ? [-1.08, -0.75, 0.75, 1.08] : [-1.05, 1.05];
        for (const z of zs) pon(RUEDA(T, x, z, 0.3), llanta, g);
        for (const s of [-1, 1]) {
          const zf = s * (dobles ? 1.24 : 1.21);
          pon(DISCO(T, 0.3, x, zf, 0.03), rin, g);
          pon(DISCO(T, 0.1, x, zf + s * 0.02, 0.04), chasis, g);
          for (let b = 0; b < 6; b++) {
            const a = b * TAU / 6;
            pon(B(T, 0.06, 0.06, 0.03, x + 0.2 * Math.cos(a), RR + 0.2 * Math.sin(a) - 0.03, zf + s * 0.025), chasis, g);
          }
        }
        pon(new T.CylinderGeometry(0.07, 0.07, 1.7, 8).rotateX(Math.PI / 2).translate(x, RR, 0), chasis, g);
      });

      // ── EL CABEZAL: chasis, quinta rueda, tanques, cabina con cofre largo, parrilla, defensa, vidrios, espejos, escapes
      for (const z of [-0.45, 0.45]) pon(B(T, 6.8, 0.28, 0.14, 7.7, 0.72, z), chasis);
      pon(B(T, 1.6, 0.14, 2.0, 5.75, 1.05, 0), chasis);                                       // la quinta rueda
      pon(new T.CylinderGeometry(0.7, 0.7, 0.1, 18).translate(5.75, 1.24, 0), metal);
      for (const z of [-1.0, 1.0]) {
        pon(new T.CylinderGeometry(0.32, 0.32, 1.2, 16).rotateZ(Math.PI / 2).translate(7.2, 0.78, z * 0.95), cromo);
        pon(B(T, 2.2, 0.06, 0.6, 5.7, 1.14, z * 1.0), chasis);                                // las loderas del tándem
        pon(B(T, 0.5, 0.06, 0.4, 8.0, 0.55, z * 1.08), metal);                               // el estribo
      }
      const cab = { grupo: "cabina" };
      pon(B(T, 1.9, 2.15, 2.4, 8.0, 1.0, 0), blanco, { ...cab, tinte: true });               // la cabina
      pon(B(T, 1.8, 0.5, 2.3, 7.95, 3.15, 0), blanco, { ...cab, tinte: true });              // el techo alto
      pon(B(T, 2.0, 1.1, 2.0, 9.95, 1.0, 0), blanco, { ...cab, tinte: true });               // el cofre
      pon(new T.BoxGeometry(2.0, 0.2, 1.96).rotateZ(-0.08).translate(9.95, 2.18, 0), blanco, { ...cab, tinte: true });     // el lomo del cofre
      pon(B(T, 0.08, 1.0, 1.4, 10.98, 1.05, 0), chasis, cab);                                // la parrilla
      for (let k = 0; k < 6; k++) pon(B(T, 0.04, 0.05, 1.36, 11.03, 1.12 + k * 0.15, 0), metal, cab);
      pon(B(T, 0.28, 0.34, 2.5, 11.1, 0.62, 0), cromo, cab);                                 // la defensa
      for (const z of [-1.05, 1.05]) {
        pon(B(T, 1.6, 0.08, 0.42, 9.9, 1.15, z), blanco, { ...cab, tinte: true });           // los guardafangos
        pon(B(T, 0.9, 0.7, 0.03, 8.15, 2.25, z * 1.15), vidrio, { ...cab, luz: noche ? 0.3 : 0 });
        pon(B(T, 0.04, 0.04, 0.4, 9.0, 2.7, z * 1.2), metal, cab);
        pon(B(T, 0.06, 0.5, 0.14, 9.0, 2.45, z * 1.42), chasis, cab);                         // los espejos
        pon(B(T, 0.05, 0.2, 0.36, 10.96, 1.1, z * 0.82), luzC, { ...cab, luz: 1 });          // los faros
      }
      pon(B(T, 0.04, 0.72, 2.1, 8.98, 2.2, 0), vidrio, { ...cab, luz: noche ? 0.3 : 0 });     // el parabrisas
      for (const z of [-0.6, -0.3, 0, 0.3, 0.6]) pon(B(T, 0.08, 0.06, 0.1, 8.86, 3.66, z), luzC, { ...cab, luz: 0.8 });
      for (const z of ZE) {
        pon(new T.CylinderGeometry(0.08, 0.08, 3.0, 12).translate(XE, 1.0 + 1.5, z), cromo);
        pon(new T.CylinderGeometry(0.12, 0.12, 0.9, 12).translate(XE, 2.6, z), metal);
      }

      // ── REMOLQUE 1 (semirremolque de jaula sobre la quinta rueda) y su carga
      jaula(T, pon, R1[0], R1[1], null, metal, chasis, luzC, luzR);
      pon(B(T, 0.3, 0.12, 0.3, 5.75, 1.15, 0), chasis);                                     // el perno rey
      for (const z of [-0.8, 0.8]) pon(B(T, 0.12, 0.5, 0.12, 2.3, 0.6, z), chasis);           // las patas de apoyo
      cana(T, pon, R1[0], R1[1], "carga1", tonosCana, hash, 100);
      resto(T, pon, R1[0], R1[1], "resto1", tonosCana, hash, 500);

      // ── REMOLQUE 2 (grupo): lanza y carretilla, jaula, carga
      pon(B(T, 0.9, 0.12, 0.14, -3.35, 0.78, 0), chasis, { grupo: "rem2" });                 // la lanza
      for (const z of [-0.6, 0.6]) pon(B(T, 1.0, 0.1, 0.1, -4.0, 0.78, z * 0.5).rotateY(z > 0 ? -0.5 : 0.5), chasis, { grupo: "rem2" });
      pon(B(T, 1.4, 0.3, 1.9, -4.55, 0.95, 0), chasis, { grupo: "rem2" });                   // la carretilla
      jaula(T, pon, R2[0], R2[1], "rem2", metal, chasis, luzC, luzR);
      cana(T, pon, R2[0], R2[1], "carga2", tonosCana, hash, 900);
      resto(T, pon, R2[0], R2[1], "resto2", tonosCana, hash, 1300);
      pon(B(T, 0.4, 0.4, 0.06, -2.0, 0.9, 0), chasis);                                       // el enganche atrás del remolque 1

      // ── EL HUMO de los escapes (grupos humo0…humo4), gris neutro
      const humo = noche ? tonos.muro.clone().lerp(luzC, 0.25) : luzC.clone().lerp(tonos.linea, 0.45);
      for (let k = 0; k < NH; k++) pon(new T.IcosahedronGeometry(0.18, 1).translate(XE, YE + 0.08, ZE[k % 2]), humo, { grupo: "humo" + k });
      return P;
    },
    // la pose en t (pura): ruedas que giran con lo recorrido, el mecido de la cabina, remolques y carga según la pose, humo
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash;
      const nom = E.pose && typeof E.pose === "object" ? (E.pose.nombre || E.pose.pose) : E.pose;
      const vel = E.vel === undefined || E.vel === null ? 0 : Math.abs(E.vel);
      const d = typeof E.dist === "number" ? E.dist : vel * t;
      const dos = nom !== "uno" && nom !== "uno_vacio", llena = nom !== "vacio" && nom !== "uno_vacio";
      const kv = ctx.suave(0.3, 4, vel);
      const w = TAU * t / (1.0 + 0.3 * h(i, 71)) + h(i, 72) * TAU;
      const a = -d / RR + TAU * h(i, 73);
      const R = {
        cabina: [0.006 * Math.sin(w * 0.7) * kv, 0, 0.005 * Math.sin(w) * kv, 0, 0.02 * Math.sin(w * 1.3) * kv, 0],
        // m528: con `dobla` en la pose (actor: pose_param {dobla: 1}), el segundo remolque dobla en su enganche con el camino
        // que lleva atrás (la cuerda del enganche, a 3 m, a sus ejes de atrás, a 9.6 m); sin él va rígido, como siempre (un
        // camino con un quiebre corto antes de una parada lo dejaría cruzado: lo decide quien arma la escena)
        rem2: [0, E.pose && typeof E.pose === "object" && E.pose.dobla && typeof E.rumbo_atras === "function" ? E.rumbo_atras(3.0, 9.6) : 0, 0, 0, 0, 0, dos ? 1 : 0],
        carga1: [0, 0, 0, 0, 0.012 * Math.sin(w * 1.1 + 1) * kv, 0, llena ? 1 : 0],
        carga2: [0, 0, 0, 0, 0.012 * Math.sin(w * 0.9 + 2) * kv, 0, llena && dos ? 1 : 0],
        resto1: [0, 0, 0, 0, 0, 0, llena ? 0 : 1],
        resto2: [0, 0, 0, 0, 0, 0, !llena && dos ? 1 : 0],
      };
      EJES.forEach((_, k) => { R["e" + k] = [0, 0, a]; });        // (los ejes 5–7 van y se esconden con `rem2`, su padre)
      for (let k = 0; k < NH; k++) {
        const u = fr(t / PH + k / NH + h(i, 91));
        R["humo" + k] = [0, 0, 0, -(0.3 + 2.4 * kv) * u, (1.5 - 0.8 * kv) * u, 0.2 * Math.sin(TAU * (u + k * 0.37)), (0.5 + 1.7 * u) * (u < 0.75 ? 1 : (1 - u) / 0.25)];
      }
      return R;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
