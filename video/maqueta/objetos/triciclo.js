// Objeto «triciclo» (ficha: triciclo.json): un triciclo de carga a pedal genérico (sin marca), con la plataforma de tablas
// ATRÁS sobre un eje de dos ruedas y la carga a la vista: cajas de cartón, costales de yute o las dos cosas con un bulto
// envuelto en lona y amarrado. En METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, entre las ruedas de la
// bici). La parte de adelante ES la bicicleta de objetos/bicicleta.js (MAQ.BICI, grupos con el prefijo «f_»): así, quien
// pedalea —`persona` o un personaje con la pose `pedalear`, puesto con el actor `junto_a` el triciclo y `lado_m: 0`— cae en
// el mismo sillín, sobre los mismos pedales, y el triciclo apaga su propia bici con la pose `ciclista` (si no, las dos se
// dibujarían una encima de otra). El eje trasero es coaxial con la rueda de atrás de la bici (x = MAQ.BICI.XT).
// ARTICULADO: `rueda_a` (las dos ruedas de la plataforma), las de la bici (`f_rueda_t`, `f_rueda_d`, `f_biela`) y la carga
// (`carga1` cajas, `carga2` costales, `carga3` mixta: una a la vez, por instancia). POSES: `rodar` (por defecto: las ruedas
// giran con lo recorrido y la carga se mece apenas con el piso), `estacionado` (quieto) y `ciclista` (como rodar, sin la bici de
// adelante: la pone quien pedalea). pose_param `carga`: 0 vacío, 1 cajas, 2 costales, 3 mixta (sin él, una de tres por semilla).
// Puro de t; sin colores escritos (ctx.tonos, ctx.COL); de noche, la luz de la bici y los reflectores de atrás encendidos.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const BI0 = MAQ.BICI || { RR: 0.34, XT: -0.52, giro: (d) => -d / 0.34, recorrido: (t, e, v) => (e && typeof e.dist === "number" ? e.dist : v * t) };
  const RR = BI0.RR, XE = BI0.XT;                                  // el eje trasero: coaxial con la rueda de atrás de la bici
  const XF = -0.36, XA = -1.24, ZP = 0.64, YD = 0.76, TD = 0.035; // la plataforma: frente, atrás, medio ancho, altura y grueso
  const ZR = 0.53;                                                 // las ruedas de la plataforma (a cada lado de la bici)
  const SUP = YD + TD;                                             // la cara de arriba de las tablas
  const CARGAS = ["carga1", "carga2", "carga3"];
  // un tubo de a a b ([x, y, z]) de radio r
  const tubo3 = (T, a, b, r, seg = 8) => {
    const va = new T.Vector3(...a), vb = new T.Vector3(...b), d = vb.clone().sub(va), l = d.length();
    const g = new T.CylinderGeometry(r, r, l, seg);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  // un costal de yute tendido: cápsula aplastada (largo l a lo largo de x), con la boca amarrada en la punta de atrás
  const costal = (T, l, x, y, z, giro) => new T.CapsuleGeometry(0.17, l - 0.34, 3, 12).rotateZ(Math.PI / 2).scale(1, 0.62, 1)
    .rotateY(giro).translate(x, y + 0.105, z);

  MAQ.OBJETOS.triciclo = {
    medidas: { largo_m: 2.15, ancho_m: 1.3, alto_m: 1.4 },
    poses: ["rodar", "estacionado", "ciclista"],
    faros: [[0.47, 0.94, 0]], pilotos: [[XA - 0.02, 0.62, -ZP + 0.06], [XA - 0.02, 0.62, ZP - 0.06]],
    grupos: Object.assign(
      MAQ.BICI ? MAQ.BICI.grupos("f_") : {},
      { rueda_a: { pivote: [XE, RR, 0] }, carga1: { pivote: [-0.8, SUP, 0] }, carga2: { pivote: [-0.8, SUP, 0] }, carga3: { pivote: [-0.8, SUP, 0] } }),
    variantes: (ctx) => ctx.tonos.vehiculos,
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES, hash } = ctx, blanco = new T.Color(1, 1, 1);
      const noche = ES && ES.modo === 1, plano = ES && ES.modo === 4;
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const llanta = tonos.linea.clone().multiplyScalar(0.8), metal = tonos.linea.clone().lerp(tonos.muro, 0.55);
      const cromo = tonos.muro.clone().lerp(L(COL.luz ? "luz" : "luces"), 0.35);
      const madera = noche ? tonos.muro.clone().lerp(tonos.techo, 0.35) : plano ? tonos.muro.clone() : tonos.muro.clone().lerp(tonos.arena, 0.55).multiplyScalar(0.8);
      const maderaO = madera.clone().multiplyScalar(0.78);
      const yute = noche ? L("luces").lerp(tonos.techo, 0.5).multiplyScalar(0.8) : plano ? tonos.techo.clone().lerp(tonos.linea, 0.18) : tonos.arena.clone().lerp(tonos.linea, 0.12);
      const carton = noche ? L("luces").lerp(tonos.techo, 0.35).multiplyScalar(0.7) : plano ? tonos.techo.clone().lerp(tonos.arena, 0.4) : tonos.arena.clone().lerp(tonos.techo, 0.5).lerp(tonos.linea, 0.08);
      const cinta = carton.clone().lerp(tonos.muro, 0.45);
      const lona = noche ? tonos.secundario.clone().lerp(tonos.muro, 0.3) : L("costa").lerp(tonos.secundario, 0.45);
      const cuerda = yute.clone().lerp(tonos.linea, 0.35);
      const P = [];
      const pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));
      // LA BICI DE ADELANTE (MAQ.BICI con el prefijo f_): el cuadro toma el color de la instancia
      if (MAQ.BICI) for (const q of MAQ.BICI.partes(ctx, { pre: "f_", tinte: true })) P.push(q);
      // EL CHASIS: dos largueros bajo las tablas, travesaños, el eje coaxial con sus chumaceras y el brazo que lo une a la bici
      for (const z of [-0.42, 0.42]) pon(B(T, XF - XA, 0.045, 0.04, (XF + XA) / 2, YD - 0.045, z), blanco, { tinte: true });
      for (const x of [XF + 0.03, XE, -0.85, XA + 0.03]) pon(B(T, 0.04, 0.04, 2 * ZP - 0.04, x, YD - 0.04, 0), blanco, { tinte: true });
      pon(new T.CylinderGeometry(0.018, 0.018, 2 * ZR + 0.08, 10).rotateX(Math.PI / 2).translate(XE, RR, 0), metal);
      for (const z of [-ZR + 0.08, ZR - 0.08, -0.12, 0.12]) {
        pon(tubo3(T, [XE, RR, z], [XE + 0.12, YD - 0.04, z * 1.4], 0.014), blanco, { tinte: true });
        pon(tubo3(T, [XE, RR, z], [XE - 0.14, YD - 0.04, z * 1.4], 0.014), blanco, { tinte: true });
      }
      for (const z of [-0.06, 0.06]) pon(tubo3(T, [-0.18, 0.62, z], [XF + 0.02, YD - 0.02, z * 4], 0.016), blanco, { tinte: true });
      // LA PLATAFORMA: seis tablas a lo largo con su rendija, cada una de un tono (variación fija por hash)
      for (let k = 0; k < 6; k++) {
        const w = (2 * ZP) / 6, z = -ZP + w * (k + 0.5), c = madera.clone().multiplyScalar(0.9 + 0.16 * hash(k, 41));
        pon(B(T, XF - XA - 0.01 * hash(k, 42), TD, w - 0.012, (XF + XA) / 2, YD, z), c);
      }
      // las barandas: cabecera alta detrás del sillín, barandas bajas a los lados con sus parales y la de atrás
      for (const z of [-ZP + 0.02, ZP - 0.02]) {
        for (const x of [XF + 0.02, -0.62, -0.95, XA + 0.02]) pon(B(T, 0.035, 0.32, 0.035, x, SUP, z), blanco, { tinte: true });
        for (const y of [SUP + 0.15, SUP + 0.3]) pon(B(T, XF - XA, 0.03, 0.03, (XF + XA) / 2, y, z), blanco, { tinte: true });
      }
      for (const z of [-0.3, 0, 0.3]) pon(B(T, 0.035, 0.52, 0.03, XF + 0.02, SUP, z), blanco, { tinte: true });
      pon(B(T, 0.04, 0.035, 2 * ZP, XF + 0.02, SUP + 0.5, 0), blanco, { tinte: true });
      pon(B(T, 0.03, 0.3, 2 * ZP - 0.06, XF + 0.04, SUP + 0.02, 0), maderaO);              // tabla de la cabecera
      for (const y of [SUP + 0.15, SUP + 0.3]) pon(B(T, 0.03, 0.03, 2 * ZP, XA + 0.02, y, 0), blanco, { tinte: true });
      // guardafangos de las ruedas de atrás, reflectores (encendidos de noche) y el estribo de lámina bajo el borde trasero
      for (const z of [-ZR, ZR]) pon(new T.TorusGeometry(RR + 0.035, 0.014, 4, 16, 0.75 * Math.PI).rotateZ(0.12 * Math.PI).scale(1, 1, 3.2).translate(XE, RR, z), blanco.clone().multiplyScalar(0.88), { tinte: true });
      for (const z of [-ZP + 0.06, ZP - 0.06]) pon(B(T, 0.02, 0.06, 0.08, XA - 0.015, YD - 0.1, z), tonos.mal.clone(), { luz: noche ? 0.7 : 0.05 });
      pon(B(T, 0.18, 0.02, 2 * ZP - 0.2, XA + 0.06, YD - 0.16, 0), metal);
      // LAS RUEDAS DE LA PLATAFORMA (grupo rueda_a): llanta, rin, doce rayos y la maza, a cada lado de la bici
      for (const z of [-ZR, ZR]) {
        pon(new T.TorusGeometry(RR - 0.02, 0.024, 8, 28).translate(XE, RR, z), llanta, { grupo: "rueda_a" });
        pon(new T.TorusGeometry(RR - 0.05, 0.01, 4, 28).translate(XE, RR, z), cromo, { grupo: "rueda_a" });
        for (let k = 0; k < 12; k++) pon(new T.BoxGeometry(0.006, RR - 0.06, 0.006).translate(0, (RR - 0.06) / 2, 0).rotateZ(TAU * k / 12).translate(XE, RR, z), metal, { grupo: "rueda_a" });
        pon(new T.CylinderGeometry(0.03, 0.03, 0.1, 12).rotateX(Math.PI / 2).translate(XE, RR, z), metal, { grupo: "rueda_a" });
      }
      // LA CARGA (una por instancia; su pivote en la plataforma). carga1: cajas de cartón con su cinta
      const caja = (g, l, h, w, x, y, z, k) => {
        const c = carton.clone().multiplyScalar(0.9 + 0.18 * hash(k, 51));
        pon(B(T, l, h, w, x, y, z), c, { grupo: g });
        pon(B(T, l + 0.004, 0.006, 0.05, x, y + h, z), cinta, { grupo: g });                  // la cinta de la tapa
        pon(B(T, 0.05, h + 0.004, w + 0.004, x, y - 0.002, z), cinta.clone().multiplyScalar(0.95), { grupo: g });
      };
      caja("carga1", 0.42, 0.32, 0.5, -0.6, SUP, -0.3, 1);
      caja("carga1", 0.42, 0.32, 0.5, -0.6, SUP, 0.28, 2);
      caja("carga1", 0.4, 0.3, 0.46, -1.02, SUP, -0.32, 3);
      caja("carga1", 0.36, 0.26, 0.5, -1.02, SUP, 0.26, 4);
      caja("carga1", 0.38, 0.26, 0.44, -0.62, SUP + 0.32, -0.04, 5);
      caja("carga1", 0.3, 0.2, 0.34, -1.0, SUP + 0.3, 0.02, 6);
      for (const x of [-0.6, -1.0]) pon(B(T, 0.02, 0.02, 2 * ZP - 0.02, x, SUP + (x > -0.8 ? 0.58 : 0.5), 0), cuerda, { grupo: "carga1" });
      // carga2: costales de yute en dos camas, con su amarre
      const cos = (g, l, x, y, z, k) => {
        const c = yute.clone().multiplyScalar(0.88 + 0.16 * hash(k, 61));
        pon(costal(T, l, x, y, z, (hash(k, 62) - 0.5) * 0.25), c, { grupo: g });
        pon(new T.CylinderGeometry(0.05, 0.07, 0.09, 10).rotateZ(Math.PI / 2).translate(x - l / 2 - 0.02, y + 0.11, z), c.clone().multiplyScalar(0.8), { grupo: g });
      };
      cos("carga2", 0.78, -0.8, SUP, -0.4, 11); cos("carga2", 0.78, -0.8, SUP, 0, 12); cos("carga2", 0.78, -0.8, SUP, 0.4, 13);
      cos("carga2", 0.74, -0.78, SUP + 0.2, -0.2, 14); cos("carga2", 0.74, -0.82, SUP + 0.2, 0.2, 15);
      cos("carga2", 0.7, -0.8, SUP + 0.39, 0.0, 16);
      pon(B(T, 0.02, 0.02, 2 * ZP - 0.02, -0.8, SUP + 0.6, 0), cuerda, { grupo: "carga2" });
      // carga3: mixta: dos cajas adelante, dos costales atrás y un bulto envuelto en lona, amarrado, encima
      caja("carga3", 0.4, 0.3, 0.52, -0.58, SUP, -0.3, 21);
      caja("carga3", 0.36, 0.34, 0.46, -0.58, SUP, 0.3, 22);
      cos("carga3", 0.62, -1.0, SUP, -0.3, 23); cos("carga3", 0.62, -1.0, SUP, 0.3, 24);
      pon(new T.CapsuleGeometry(0.2, 0.5, 3, 12).rotateX(Math.PI / 2).scale(1.05, 0.8, 1).translate(-0.8, SUP + 0.37, 0), lona, { grupo: "carga3" });
      for (const x of [-0.8]) for (const z of [-0.18, 0.18]) pon(new T.TorusGeometry(0.215, 0.012, 4, 16).scale(1, 0.82, 1).translate(-0.8, SUP + 0.37, z), cuerda, { grupo: "carga3" });
      pon(B(T, 0.02, 0.02, 2 * ZP - 0.02, -0.8, SUP + 0.55, 0), cuerda, { grupo: "carga3" });
      return P;
    },
    // las ruedas giran con lo recorrido (las de atrás con la misma vuelta que la bici: son coaxiales); la carga se mece unos
    // milímetros con el piso cuando rueda; la bici de adelante se apaga en la pose `ciclista`
    pose(t, i, ctx, est) {
      const E = est || {}, O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
      const nom = O.nombre || O.pose || null, quieto = nom === "estacionado";
      const BI = MAQ.BICI || BI0;
      const d = quieto ? 0 : BI.recorrido(t, E, 2.5) + 5 * ctx.hash(i, 131), a = BI.giro(d);
      const sinFrente = nom === "ciclista";
      let c = typeof O.carga === "number" ? Math.round(O.carga) : 1 + Math.floor(ctx.hash(i, 71) * 3);
      c = Math.max(0, Math.min(3, c));
      const mece = quieto ? 0 : 0.006 * Math.sin(d * 2.3 + TAU * ctx.hash(i, 72)) + 0.004 * Math.sin(d * 5.1);
      const G = { rueda_a: [0, 0, a] };
      CARGAS.forEach((g, k) => { G[g] = [0, 0, 0.004 * Math.sin(d * 1.7), 0, mece, 0, c === k + 1 ? 1 : 0]; });
      if (MAQ.BICI) {
        const s = sinFrente ? 0 : 1;
        G.f_cuadro = [0, 0, 0, 0, 0, 0, s];
        G.f_rueda_t = [0, 0, a, 0, 0, 0, s]; G.f_rueda_d = [0, 0, a, 0, 0, 0, s];
        G.f_biela = [0, 0, a / BI.RELACION, 0, 0, 0, s];
      }
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
