// Objeto «volteo» (ficha: volteo.json): un camión de volteo genérico de dos ejes atrás (8.6 × 2.5 m, 3.3 m al visor) con la
// palangana (tolva) abierta llena de basura mezclada (el material `basura` de la pila: bolsas negras y blancas, botellas, cartón) sobre un
// relleno oscuro que asoma sobre las barandas. Sin logo, sin marca, sin rótulo: la cabina toma el color de la instancia
// (`tinte`, una de `variantes`; el protagonista, en el acento) y la palangana el segundo (`tinte2`: tonos de metal gastado).
// En METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al centro). Lo dibujan actor y flujo con ctx.flota.
// ARTICULADO (grupos): `cabina` (cabina, cofre, parrilla, espejos: se mece en la suspensión al rodar) · `tolva` (la palangana,
// pivote en la bisagra trasera: gira hasta 48° para volcar) → `compuerta` (la puerta trasera, colgada de su canto alto: queda
// vertical al subir la tolva) y `carga` (la basura de adentro: baja al vaciarse) · `piston0`…`piston3` (el cilindro telescópico
// de cuatro etapas entre el chasis y el frente de la tolva: apunta y se estira con ella) · `cae0`…`cae5` (bolsas y botellas que
// caen por detrás mientras vuelca) · `monton` (lo que se junta en el suelo detrás) · `humo0`…`humo4` (el escape: bocanadas).
// POSES (`est.pose`): `rodar` (por defecto: tolva abajo; se mece si avanza), `volcar` (una vez: sube la tolva desde t = 0.5 s,
// la basura cae y queda arriba), `volcando` (ciclo de 14 s contado desde t = 0: sube a 1–5 s, vacía, baja a 10–13 s; el montón
// crece ciclo a ciclo), `volcada` (ya arriba y vaciada, con el montón detrás). Todo es función pura de t (y de la velocidad que da quien lo lleva). Sin colores escritos.
// LA CARGA (2026-12-21, brief de obra): basura (por defecto: los videos hechos no cambian), `tierra` (terrones y piedras
// sobre un lomo de tierra; al volcar caen terrones y el montón es de tierra; el polvo de obra lo pone la pieza con el kit) o `grava` (piedra gris
// menuda; cae en chorro y el montón es un cono de grava). Se pide con el sufijo de la pose (`volcar_tierra`,
// `rodar_grava`…) o con la pose como objeto `{nombre, carga}` (`"tierra"`/`"grava"`, o 1/2 desde el `pose_param` del
// actor). Cada material son sus propios grupos (`cargaT`, `caeT0…`, `montonT`; `cargaG`, `caeG0…`, `montonG`):
// los del material que no va quedan en escala 0.
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  const TAU = 2 * Math.PI;
  // la bisagra de la tolva, el pie del pistón y su enganche en el frente de la tolva (en reposo, justo encima del pie)
  const HX = -4.05, HY = 1.15, PX = 1.17, PY = 0.8, ETAPA = 1.45, NP = 4, AY = PY + ETAPA, TMAX = 48 * Math.PI / 180;
  const NC = 6, NH = 5, PH = 2.6;                          // grupos de basura que cae, bocanadas del escape y su ciclo
  const XE = 1.6, YE = 3.5, ZE = 0.98;                     // la boca del escape
  const RUEDA = (T, x, z, ancho) => new T.CylinderGeometry(0.52, 0.52, ancho, 16).rotateX(Math.PI / 2).translate(x, 0.52, z);
  const RIN = (T, x, z) => new T.CylinderGeometry(0.25, 0.25, 0.04, 12).rotateX(Math.PI / 2).translate(x, 0.52, z);
  // una bolsa de basura (como en la pieza pila): un icosaedro facetado y aplastado —arrugado, no una esfera lisa que se
  // lea fruta—, con su nudo (un octaedro chico) arriba
  const BOLSA = (T, r, x, y, z, a, b) => new T.IcosahedronGeometry(r, 0).scale(1.15 + 0.25 * a, 0.6 + 0.15 * b, 0.95 - 0.15 * a).rotateY(a * 3).rotateZ(0.25 * (b - 0.5)).translate(x, y + r * 0.5, z);
  const NUDO = (T, r, x, y, z) => new T.OctahedronGeometry(r * 0.24, 0).scale(1, 1.3, 1).translate(x, y + r * 0.95 + r * 0.2, z);
  // un cartón: caja aplastada a medias o lámina tendida, ladeada
  const CARTON = (T, r, x, y, z, a, b) => (b < 0.45
    ? new T.BoxGeometry(r * 1.5, r * 0.7, r * 1.1).rotateY(a * 3).rotateX(0.3 * (b - 0.2)).translate(x, y + r * 0.35, z)
    : new T.BoxGeometry(r * 2.0, 0.035, r * 1.4).rotateY(a * 3).rotateZ(0.35 * (b - 0.7)).translate(x, y + 0.05, z));
  // la basura mezclada del material `basura` de la pieza pila: sobre todo bolsas negras y blancas, botellas y cartón; poco
  // color y nada de esferas de color (que la carga no se lea como fruta o verdura). Todo de ctx.tonos / ctx.COL.
  function BASURA(ctx) {
    const { tonos, lin, COL, ES } = ctx, modoN = ES.modo === 1;
    const sube = (c, k) => (modoN ? c.clone().lerp(tonos.muro, 0.25).multiplyScalar(k) : c.clone());
    const luz = lin(COL.luz || COL.luces);
    const negra = sube(tonos.asfalto.clone().lerp(tonos.linea, 0.1).multiplyScalar(0.7), 1.2);
    const blanca = tonos.arena.clone().lerp(luz, 0.45).multiplyScalar(modoN ? 0.8 : 1);
    return {
      masa: sube(tonos.calle.clone().lerp(tonos.techo, 0.35).multiplyScalar(0.78), 1.5),
      // [color, peso]: negras y blancas mandan; una gris y muy poco color
      bolsas: [[negra, 6], [blanca, 4.2], [sube(tonos.pavimento.clone().lerp(tonos.asfalto, 0.3), 1.4), 0.8],
        [blanca.clone().lerp(tonos.arena, 0.3), 1.0], [sube(tonos.secundario.clone().lerp(tonos.medio, 0.3).multiplyScalar(0.85), 1.1), 0.35]],
      botella: tonos.agua.clone().lerp(luz, 0.5), botellaV: tonos.verde.clone().lerp(luz, 0.4),
      carton: sube(tonos.arena.clone().lerp(tonos.techo, 0.45), 1.15),
    };
  }
  const ELEGIR = (lista, u) => { let tot = 0; for (const e of lista) tot += e[1]; let a = u * tot; for (const e of lista) { a -= e[1]; if (a <= 0) return e[0]; } return lista[lista.length - 1][0]; };
  // la carga mineral: tierra (los tonos de tierra del estilo, con su rojo de suelo) o grava (piedra gris); todo de ctx.COL/tonos
  const CARGAS = ["basura", "tierra", "grava"];
  function MINERAL(ctx) {
    const { tonos, lin, COL, ES } = ctx, modoN = ES.modo === 1;
    const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
    const sube = (c, k) => (modoN ? c.clone().lerp(tonos.muro, 0.3).multiplyScalar(k) : c.clone());
    const tierra = sube(C("tierra_media", "tierra_alta").lerp(tonos.arena, 0.3).lerp(tonos.techo, 0.12).multiplyScalar(0.82), 1.5);
    const gris = modoN ? sube(tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(tonos.linea, 0.12), 1.35) : tonos.pavimento.clone().lerp(tonos.muro, 0.3).lerp(tonos.linea, 0.4).multiplyScalar(0.82);
    return {
      tierra, tierraO: tierra.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8),
      terrones: [[tierra.clone().multiplyScalar(0.92), 5], [tierra.clone().lerp(tonos.arena, 0.35), 3], [tierra.clone().lerp(tonos.techo, 0.25).multiplyScalar(0.85), 2],
        [tierra.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(0.75), 2], [gris.clone().multiplyScalar(0.95), 0.8]],
      grava: gris.clone().multiplyScalar(0.9),
      piedras: [[gris, 5], [gris.clone().lerp(tonos.arena, 0.3), 3], [gris.clone().multiplyScalar(0.72), 3], [gris.clone().lerp(tonos.arena, 0.5), 1.5], [gris.clone().lerp(tonos.techo, 0.2), 1]],
    };
  }
  // un terrón: un dodecaedro facetado y aplastado; una piedra de grava: un icosaedro chico ladeado
  const TERRON = (T, r, x, y, z, a, b) => new T.DodecahedronGeometry(r, 0).scale(1.2 + 0.3 * a, 0.62 + 0.2 * b, 1.0 - 0.2 * a).rotateY(a * 5).rotateX(0.4 * (b - 0.5)).translate(x, y + r * 0.45, z);
  const PIEDRA = (T, r, x, y, z, a, b) => new T.IcosahedronGeometry(r, 0).scale(1.15 + 0.3 * b, 0.7 + 0.2 * a, 0.95).rotateY(a * 6).rotateZ(0.5 * (b - 0.5)).translate(x, y + r * 0.5, z);
  // la pose → [nombre, carga 0|1|2]: el sufijo `_tierra`/`_grava` o la clave `carga` de la pose como objeto
  function leerPose(P) {
    let nom = P && typeof P === "object" ? (P.nombre || P.pose) : P, carga = 0;
    const c = P && typeof P === "object" ? P.carga : null;
    if (typeof nom === "string") { const m = nom.match(/^(.*)_(basura|tierra|grava)$/); if (m) { nom = m[1]; carga = CARGAS.indexOf(m[2]); } }
    if (c === "tierra" || c === 1) carga = 1; else if (c === "grava" || c === 2) carga = 2; else if (c === "basura") carga = 0;
    return [nom, carga];
  }
  // una botella tendida: cuerpo y cuello, girada en el plano del suelo
  const BOTELLA = (T, x, y, z, giro, tumbo) => [
    new T.CylinderGeometry(0.055, 0.055, 0.24, 8).rotateZ(Math.PI / 2 + tumbo).rotateY(giro).translate(x, y + 0.06, z),
    new T.CylinderGeometry(0.022, 0.04, 0.09, 8).translate(0, 0.16, 0).rotateZ(Math.PI / 2 + tumbo).rotateY(giro).translate(x, y + 0.06, z),
  ];
  // el ángulo de la tolva (0–1), lo que cae (0–1), el montón del suelo (0–1) y la carga que queda (0–1) según la pose, en t
  function volcado(t, nom) {
    if (nom === "volcada") return { a: 1, f: 0, m: 1, c: 0.4 };
    if (nom === "volcando") {                       // ciclo de 14 s desde t = 0: espera, sube (1–5 s), vacía, baja (10–13 s)
      const n = Math.floor(t / 14), d = t - 14 * n;
      const a = d < 10 ? s3((d - 1) / 4) : 1 - s3((d - 10) / 3);
      const f = d < 3.6 ? 0 : d < 4.2 ? (d - 3.6) / 0.6 : d < 9.4 ? 1 : d < 10 ? 10 - d : 0;
      const p = s3((d - 3.6) / 6);                   // lo vaciado en este ciclo; el montón crece ciclo a ciclo (lleno al segundo)
      const m = Math.min(1, (n + p) / 2);
      const c = d < 10 ? 1 - 0.55 * p : 0.45 + 0.55 * s3((d - 10) / 4);
      return { a, f, m, c };
    }
    if (nom !== "volcar") return { a: 0, f: 0, m: 0, c: 1 };
    const d = t - 0.5;                               // una vez, desde t = 0.5 s, y queda arriba
    const a = s3(d / 4), m = s3((d - 3.1) / 6);
    const f = d < 3.1 ? 0 : d < 3.7 ? (d - 3.1) / 0.6 : d < 8.5 ? 1 : d < 9.5 ? 9.5 - d : 0;
    return { a, f, m, c: 1 - 0.6 * m };
  }
  const grupos = {
    cabina: { pivote: [2.4, 1.05, 0] },
    tolva: { pivote: [HX, HY, 0] },
    compuerta: { pivote: [-4.16, 2.52, 0], padre: "tolva" },
    carga: { pivote: [-1.6, 1.3, 0], padre: "tolva" },
    monton: { pivote: [-6.2, 0, 0] },
  };
  for (let k = 0; k < NP; k++) grupos["piston" + k] = k ? { pivote: [PX, PY, 0], padre: "piston" + (k - 1) } : { pivote: [PX, PY, 0] };
  for (let k = 0; k < NC; k++) grupos["cae" + k] = { pivote: [-5.0, 1.45, -0.8 + 0.32 * k] };
  for (let k = 0; k < NH; k++) grupos["humo" + k] = { pivote: [XE, YE, ZE] };
  for (const m of ["T", "G"]) {
    grupos["carga" + m] = { pivote: [-1.6, 1.3, 0], padre: "tolva" };
    grupos["monton" + m] = { pivote: [-6.2, 0, 0] };
    for (let k = 0; k < NC; k++) grupos["cae" + m + k] = { pivote: [-5.0, 1.45, -0.8 + 0.32 * k] };
  }

  MAQ.OBJETOS.volteo = {
    medidas: { largo_m: 8.6, ancho_m: 2.5, alto_m: 3.3 },
    cabecea: true,                       // sobre el relieve de una pieza se inclina con la pendiente (motor.js: flota)
    poses: ["rodar", "volcar", "volcando", "volcada", "rodar_tierra", "volcar_tierra", "volcando_tierra", "volcada_tierra", "rodar_grava", "volcar_grava", "volcando_grava", "volcada_grava"],
    faros: [[4.24, 1.2, -0.82], [4.24, 1.2, 0.82]], pilotos: [[-4.27, 0.82, -1.0], [-4.27, 0.82, 1.0]],
    grupos,
    variantes: (ctx) => ctx.tonos.vehiculos,
    // la palangana: metal pintado y gastado (nunca el acento), del estilo
    variantes2(ctx) {
      const { tonos, ES } = ctx, noche = ES.modo === 1;
      const base = noche ? tonos.muro.clone().lerp(tonos.techo, 0.3) : tonos.muro.clone().lerp(tonos.linea, 0.3);
      return [base, base.clone().lerp(tonos.arena, 0.35), base.clone().lerp(tonos.secundario, 0.3), base.clone().multiplyScalar(0.8), base.clone().lerp(tonos.mal, 0.2)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES, hash } = ctx, blanco = new T.Color(1, 1, 1);
      const noche = ES.modo === 1;
      const vidrio = tonos.linea.clone().lerp(tonos.techo, 0.25), llanta = tonos.linea.clone().multiplyScalar(0.85);
      const metal = tonos.linea.clone().lerp(tonos.techo, 0.55), chasis = tonos.linea.clone().lerp(tonos.muro, 0.35);
      const rin = tonos.techo.clone().lerp(tonos.arena, 0.3), cromo = tonos.techo.clone().lerp(lin(COL.luces), 0.15);
      const luzC = lin(COL.luces);
      const P = [];
      const pon = (geo, color, extra) => P.push(Object.assign({ geo, color }, extra || {}));
      // ── CHASIS (fijo): largueros, travesaños, subchasis bajo la tolva, bisagras, defensa trasera y loderas
      for (const z of [-0.45, 0.45]) pon(B(T, 8.3, 0.25, 0.12, 0, 0.75, z), chasis);
      for (const x of [-3.9, -2.4, -0.9, 0.6, 2.2, 3.7]) pon(B(T, 0.12, 0.16, 0.9, x, 0.8, 0), chasis);
      for (const z of [-0.45, 0.45]) pon(B(T, 4.9, 0.08, 0.16, -1.6, 0.98, z), chasis);
      for (const z of [-0.45, 0.45]) pon(new T.CylinderGeometry(0.09, 0.09, 0.22, 12).rotateX(Math.PI / 2).translate(HX, HY, z), metal);
      pon(B(T, 0.2, 0.2, 2.3, -4.15, 0.6, 0), chasis);
      for (const z of [-0.95, 0.95]) pon(B(T, 0.04, 0.68, 0.5, -3.75, 0.14, z), llanta);
      // ── RUEDAS: delantera sencilla y doble eje trasero con llantas dobles; rines y masas
      for (const z of [-1.05, 1.05]) { pon(RUEDA(T, 3.25, z, 0.32), llanta); pon(RIN(T, 3.25, z + Math.sign(z) * 0.16), rin); }
      for (const x of [-1.75, -3.05]) for (const z of [-1.07, -0.74, 0.74, 1.07]) pon(RUEDA(T, x, z, 0.3), llanta);
      for (const x of [-1.75, -3.05]) for (const z of [-1.07, 1.07]) pon(RIN(T, x, z + Math.sign(z) * 0.15), rin);
      for (const x of [-1.75, -3.05]) pon(new T.CylinderGeometry(0.08, 0.08, 1.6, 8).rotateX(Math.PI / 2).translate(x, 0.52, 0), chasis);
      // tanque de combustible, caja de baterías y estribos (fijos al chasis)
      pon(new T.CylinderGeometry(0.28, 0.28, 0.85, 14).rotateZ(Math.PI / 2).translate(2.2, 0.82, -0.88), cromo);
      pon(B(T, 0.6, 0.45, 0.42, 2.25, 0.6, 0.86), chasis);
      // ── LA CABINA (grupo, se mece): cabina, cofre, parrilla, defensa, guardafangos, vidrios, espejos, luces de techo
      const cab = { grupo: "cabina" };
      pon(B(T, 1.25, 2.0, 2.3, 2.38, 1.05, 0), blanco, { ...cab, tinte: true });
      pon(B(T, 1.4, 0.07, 2.36, 2.38, 3.05, 0), blanco, { ...cab, tinte: true });
      pon(B(T, 1.2, 1.05, 1.95, 3.6, 1.05, 0), blanco, { ...cab, tinte: true });
      pon(B(T, 1.1, 0.12, 1.75, 3.6, 2.1, 0), blanco, { ...cab, tinte: true });
      pon(B(T, 0.06, 0.95, 1.35, 4.22, 1.12, 0), chasis, cab);
      for (let k = 0; k < 5; k++) pon(B(T, 0.04, 0.05, 1.3, 4.26, 1.22 + k * 0.17, 0), metal, cab);
      pon(B(T, 0.22, 0.3, 2.42, 4.3, 0.74, 0), cromo, cab);
      for (const z of [-1.08, 1.08]) {
        pon(B(T, 1.25, 0.08, 0.36, 3.3, 1.12, z), blanco, { ...cab, tinte: true });
        pon(B(T, 0.4, 0.08, 0.36, 3.95, 1.0, z).rotateZ(0), blanco, { ...cab, tinte: true });
        pon(B(T, 0.75, 0.6, 0.03, 2.5, 2.25, z * 1.07), vidrio, { ...cab, luz: noche ? 0.25 : 0 });
        pon(B(T, 0.04, 0.22, 0.08, 2.15, 1.75, z * 1.075), metal, cab);                  // la manija
        pon(B(T, 0.5, 0.06, 0.4, 2.35, 0.62, z), metal, cab);                             // el estribo
        pon(B(T, 0.04, 0.04, 0.32, 3.02, 2.55, z * 1.13), metal, cab);                    // el brazo del espejo
        pon(B(T, 0.06, 0.42, 0.14, 3.02, 2.35, z * 1.27), chasis, cab);                   // el espejo
      }
      pon(B(T, 0.04, 0.62, 2.0, 3.02, 2.25, 0), vidrio, { ...cab, luz: noche ? 0.25 : 0 });
      pon(B(T, 0.06, 0.1, 2.32, 3.02, 2.92, 0), chasis, cab);
      for (const z of [-0.5, -0.25, 0, 0.25, 0.5]) pon(B(T, 0.08, 0.06, 0.1, 3.0, 3.12, z), luzC, { ...cab, luz: 0.8 });
      for (const z of [-0.82, 0.82]) pon(B(T, 0.05, 0.2, 0.36, 4.21, 1.1, z), luzC, { ...cab, luz: 1 });
      // el escape vertical detrás de la cabina, con su protector y su boca
      pon(new T.CylinderGeometry(0.075, 0.075, 2.5, 12).translate(XE, 1.0 + 1.25, ZE), metal);
      pon(new T.CylinderGeometry(0.11, 0.11, 0.8, 12).translate(XE, 2.2, ZE), cromo);
      pon(new T.CylinderGeometry(0.085, 0.075, 0.12, 12).translate(XE, YE - 0.04, ZE), chasis);
      // ── LA TOLVA (grupo): piso, costados con costillas y larguero, frente alto con visor sobre la cabina, enganche del pistón
      const tv = { grupo: "tolva", tinte2: true };
      pon(B(T, 5.08, 0.15, 2.42, -1.57, 1.15, 0), blanco, tv);
      for (const z of [-0.45, 0.45]) pon(B(T, 4.95, 0.1, 0.16, -1.6, 1.05, z), chasis, { grupo: "tolva" });
      for (const s of [-1, 1]) {
        pon(B(T, 5.08, 1.15, 0.07, -1.57, 1.3, s * 1.175), blanco, tv);
        pon(B(T, 5.16, 0.1, 0.15, -1.57, 2.45, s * 1.19), blanco, tv);
        pon(B(T, 5.08, 0.08, 0.06, -1.57, 1.85, s * 1.235), blanco, tv);
        pon(B(T, 5.08, 0.12, 0.06, -1.57, 1.18, s * 1.235), blanco, tv);
        for (let k = 0; k < 6; k++) pon(B(T, 0.08, 1.27, 0.06, -3.75 + k * 0.88, 1.2, s * 1.235), blanco, tv);
      }
      pon(B(T, 0.1, 1.95, 2.42, 0.92, 1.3, 0), blanco, tv);
      for (const z of [-0.8, 0, 0.8]) pon(B(T, 0.06, 1.95, 0.08, 0.99, 1.3, z), blanco, tv);
      pon(B(T, 1.2, 0.07, 2.42, 1.5, 3.2, 0), blanco, tv);                                   // el visor que cubre la cabina
      for (const z of [-1.1, 1.1]) pon(B(T, 1.2, 0.05, 0.06, 1.5, 3.15, z), blanco, tv);
      pon(B(T, 0.32, 0.18, 0.5, PX, AY - 0.1, 0), chasis, { grupo: "tolva" });             // el enganche del pistón
      // la compuerta trasera (grupo, cuelga de su canto alto) con sus dos refuerzos
      const cp = { grupo: "compuerta", tinte2: true };
      pon(B(T, 0.08, 1.3, 2.42, -4.15, 1.22, 0), blanco, cp);
      for (const y of [1.55, 2.05]) pon(B(T, 0.05, 0.08, 2.42, -4.21, y, 0), blanco, cp);
      for (const z of [-1.15, 1.15]) pon(B(T, 0.12, 0.12, 0.08, -4.15, 2.45, z), metal, cp);
      // ── LA CARGA (grupo): la masa de basura mezclada que asoma sobre las barandas (el material `basura` de la pila), con
      // bolsas negras y blancas, botellas tendidas y cartón encima
      const BZ = BASURA(ctx), sucio = BZ.masa;
      const bolsaC = (u) => ELEGIR(BZ.bolsas, u);
      const botellaC = (u) => (u < 0.72 ? BZ.botella : BZ.botellaV);
      const cg = { grupo: "carga" };
      pon(B(T, 4.85, 0.95, 2.28, -1.6, 1.3, 0), sucio, cg);
      // el lomo: dos cajas giradas que suben al centro (no una caja lisa)
      pon(new T.BoxGeometry(4.4, 0.4, 1.9).rotateX(0.05).translate(-1.65, 2.35, 0), sucio, cg);
      let n = 0;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
        const a = hash(n, 21), b = hash(n, 22), d = hash(n, 23), r = 0.2 + 0.12 * hash(n, 24);
        const x = -3.85 + i * 0.64 + (a - 0.5) * 0.25, z = -0.85 + j * 0.57 + (b - 0.5) * 0.2;
        const lomo = 0.28 * (1 - Math.abs(z) / 1.2) * (1 - Math.pow(Math.abs(x + 1.55) / 2.6, 2));
        const y = 2.22 + lomo + (d - 0.5) * 0.08;
        if (hash(n, 25) < 0.76) {
          const c = bolsaC(hash(n, 26)).clone().multiplyScalar(0.86 + 0.26 * hash(n, 29));
          pon(BOLSA(T, r, x, y, z, a - 0.5, b), c, cg);
          if (hash(n, 27) < 0.5) pon(NUDO(T, r, x, y, z), c.clone().multiplyScalar(0.85), cg);
        } else {
          pon(CARTON(T, r, x, y, z, a, hash(n, 28)), BZ.carton.clone().multiplyScalar(0.85 + 0.25 * hash(n, 29)), cg);
        }
        n++;
      }
      for (let k = 0; k < 14; k++) {
        const x = -3.8 + 4.5 * hash(k, 31), z = -1.0 + 2.0 * hash(k, 32);
        const lomo = 0.28 * (1 - Math.abs(z) / 1.2) * (1 - Math.pow(Math.abs(x + 1.55) / 2.6, 2));
        for (const g of BOTELLA(T, x, 2.3 + lomo + 0.1 * hash(k, 33), z, hash(k, 34) * TAU, (hash(k, 35) - 0.5) * 0.6)) pon(g, botellaC(hash(k, 36)), { ...cg, luz: noche ? 0.12 : 0 });
      }
      // ── EL PISTÓN telescópico (cuatro etapas, cada una más delgada, apiladas sobre el pie)
      for (let k = 0; k < NP; k++) {
        const r = 0.17 - 0.03 * k;
        pon(new T.CylinderGeometry(r, r, ETAPA, 14).translate(PX, PY + ETAPA / 2, 0), k ? cromo : chasis, { grupo: "piston" + k });
        pon(new T.CylinderGeometry(r + 0.02, r + 0.02, 0.08, 14).translate(PX, PY + ETAPA - 0.04, 0), chasis, { grupo: "piston" + k });
      }
      pon(B(T, 0.4, 0.14, 0.5, PX, PY - 0.08, 0), chasis);                              // el pie del pistón
      // ── LO QUE CAE (grupos cae0…cae5): una bolsa y a veces una botella, en el labio de la tolva; la pose las deja caer
      for (let k = 0; k < NC; k++) {
        const g = { grupo: "cae" + k }, z = -0.8 + 0.32 * k, r = 0.18 + 0.08 * hash(k, 41);
        pon(BOLSA(T, r, -5.0, 1.45 - r * 0.55, z, hash(k, 42) - 0.5, hash(k, 43)), bolsaC(hash(k, 46)), g);
        if (hash(k, 44) < 0.6) for (const geo of BOTELLA(T, -5.0 + 0.25, 1.4, z + 0.15, hash(k, 45) * TAU, 0.3)) pon(geo, botellaC(hash(k, 47)), g);
      }
      // ── EL MONTÓN del suelo detrás (grupo): un lomo de relleno con bolsas y botellas encima; la pose lo hace crecer
      const mg = { grupo: "monton" };
      pon(new T.SphereGeometry(1.0, 14, 7, 0, TAU, 0, Math.PI / 2).scale(1.5, 0.55, 1.35).translate(-6.2, 0, 0), sucio, mg);
      for (let k = 0; k < 16; k++) {
        const ang = hash(k, 51) * TAU, rr = 1.25 * Math.sqrt(hash(k, 52)), x = -6.2 + Math.cos(ang) * rr * 1.3, z = Math.sin(ang) * rr * 1.1;
        const y = 0.55 * Math.max(0, 1 - (rr / 1.4) * (rr / 1.4)) - 0.05, r = 0.16 + 0.1 * hash(k, 53);
        if (hash(k, 56) < 0.8) pon(BOLSA(T, r, x, y, z, hash(k, 54) - 0.5, hash(k, 55)), bolsaC(hash(k, 57)), mg);
        else pon(CARTON(T, r, x, y, z, hash(k, 54), hash(k, 55)), BZ.carton, mg);
      }
      for (let k = 0; k < 8; k++) for (const geo of BOTELLA(T, -6.2 + 2.6 * (hash(k, 61) - 0.5), 0.05 + 0.25 * hash(k, 62), 2.2 * (hash(k, 63) - 0.5), hash(k, 64) * TAU, 0.2)) pon(geo, botellaC(hash(k, 65)), mg);
      // ── LA CARGA MINERAL (grupos cargaT/cargaG, caeT·/caeG·, montonT/montonG): solo se ve la que pide la pose
      const MN = MINERAL(ctx), terronC = (u) => ELEGIR(MN.terrones, u), piedraC = (u) => ELEGIR(MN.piedras, u);
      const LOMO = (x, z, alto) => alto * (1 - Math.pow(Math.abs(z) / 1.25, 2)) * (1 - Math.pow(Math.abs(x + 1.6) / 2.7, 2));
      // tierra: el relleno, un lomo redondo que sube sobre las barandas, terrones y alguna piedra encima
      const cT = { grupo: "cargaT" };
      pon(B(T, 4.85, 0.95, 2.28, -1.6, 1.3, 0), MN.tierraO, cT);
      pon(new T.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2).scale(2.45, 0.62, 1.16).translate(-1.6, 2.2, 0), MN.tierra, cT);
      for (let k = 0; k < 46; k++) {
        const x = -3.95 + 4.7 * hash(k, 101), z = -1.05 + 2.1 * hash(k, 102), r = 0.11 + 0.17 * hash(k, 103) * hash(k, 104);
        const y = 2.2 + Math.max(0, LOMO(x, z, 0.6)) - 0.06;
        if (hash(k, 105) < 0.88) pon(TERRON(T, r, x, y, z, hash(k, 106), hash(k, 107)), terronC(hash(k, 108)).clone().multiplyScalar(0.88 + 0.24 * hash(k, 109)), cT);
        else pon(PIEDRA(T, r * 0.8, x, y, z, hash(k, 106), hash(k, 107)), piedraC(hash(k, 108)), cT);
      }
      // grava: el relleno gris, un lomo más tendido y la piedra menuda que lo cubre
      const cG = { grupo: "cargaG" };
      pon(B(T, 4.85, 0.95, 2.28, -1.6, 1.3, 0), MN.grava.clone().multiplyScalar(0.85), cG);
      pon(new T.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2).scale(2.45, 0.45, 1.16).translate(-1.6, 2.2, 0), MN.grava, cG);
      for (let k = 0; k < 150; k++) {
        const x = -3.95 + 4.7 * hash(k, 111), z = -1.08 + 2.16 * hash(k, 112), r = 0.05 + 0.06 * hash(k, 113);
        const y = 2.2 + Math.max(0, LOMO(x, z, 0.45)) - 0.03;
        pon(PIEDRA(T, r, x, y, z, hash(k, 114), hash(k, 115)), piedraC(hash(k, 116)), cG);
      }
      // lo que cae: un puñado de terrones o un chorro de piedras por grupo, en el labio de la tolva
      for (let k = 0; k < NC; k++) {
        const z = -0.8 + 0.32 * k;
        for (let j = 0; j < 3; j++) {
          const r = 0.13 + 0.1 * hash(k * 3 + j, 121), dx = 0.3 * j - 0.3, dy = 0.22 * (hash(k * 3 + j, 122) - 0.5);
          pon(TERRON(T, r, -5.0 + dx, 1.4 - r * 0.5 + dy, z + 0.12 * (hash(k * 3 + j, 123) - 0.5), hash(k * 3 + j, 124), hash(k * 3 + j, 125)), terronC(hash(k * 3 + j, 126)), { grupo: "caeT" + k });
        }
        for (let j = 0; j < 7; j++) {
          const r = 0.05 + 0.05 * hash(k * 7 + j, 131);
          pon(PIEDRA(T, r, -5.0 + 0.5 * (hash(k * 7 + j, 132) - 0.5), 1.4 + 0.5 * (hash(k * 7 + j, 133) - 0.5), z + 0.25 * (hash(k * 7 + j, 134) - 0.5), hash(k * 7 + j, 135), hash(k * 7 + j, 136)), piedraC(hash(k * 7 + j, 137)), { grupo: "caeG" + k });
        }
      }
      // el montón del suelo: de tierra (un lomo redondo con terrones que ruedan al pie) o de grava (un cono de reposo)
      const mT = { grupo: "montonT" }, mGv = { grupo: "montonG" };
      pon(new T.SphereGeometry(1.0, 18, 8, 0, TAU, 0, Math.PI / 2).scale(1.7, 0.85, 1.5).translate(-6.2, 0, 0), MN.tierra, mT);
      for (let k = 0; k < 26; k++) {
        const ang = hash(k, 141) * TAU, rr = 1.75 * Math.sqrt(hash(k, 142)), x = -6.2 + Math.cos(ang) * rr, z = Math.sin(ang) * rr * 0.9;
        const q = rr / 1.7, y = 0.85 * Math.sqrt(Math.max(0, 1 - q * q)) - 0.08, r = 0.12 + 0.16 * hash(k, 143);
        pon(TERRON(T, r, x, Math.max(0, y), z, hash(k, 144), hash(k, 145)), terronC(hash(k, 146)), mT);
      }
      pon(new T.ConeGeometry(1.75, 1.05, 22, 1, true).translate(-6.2, 0.525, 0), MN.grava, mGv);
      for (let k = 0; k < 90; k++) {
        const ang = hash(k, 151) * TAU, q = Math.sqrt(hash(k, 152)), rr = 1.72 * q, x = -6.2 + Math.cos(ang) * rr, z = Math.sin(ang) * rr;
        const r = 0.05 + 0.06 * hash(k, 153);
        pon(PIEDRA(T, r, x, 1.05 * (1 - q) - 0.04, z, hash(k, 154), hash(k, 155)), piedraC(hash(k, 156)), mGv);
      }
      // ── EL HUMO del escape (grupos humo0…humo4): bocanadas que suben, se abren y se apagan
      // gris neutro (nunca la teja ni el acento: unas bolas de color sobre la tolva se leen como fruta)
      const humo = noche ? tonos.muro.clone().lerp(lin(COL.luz || COL.luces), 0.25) : lin(COL.luz || COL.luces).lerp(tonos.linea, 0.45);
      for (let k = 0; k < NH; k++) pon(new T.IcosahedronGeometry(0.16, 1).translate(XE, YE + 0.08, ZE), humo, { grupo: "humo" + k });
      return P;
    },
    // la pose en t (pura): el mecido al rodar, el volcado (tolva, compuerta, pistón, carga, lo que cae, el montón) y el humo
    pose(t, i, ctx, est) {
      const E = est || {}, h = ctx.hash, vel = E.vel === undefined || E.vel === null ? 0 : Math.abs(E.vel);
      const [nom, mat] = leerPose(E.pose);
      const V = volcado(t, nom), th = TMAX * V.a;
      const kv = ctx.suave(0.3, 4, vel);                         // cuánto rueda (m/s): la cabina se mece y el humo se tiende
      const w = TAU * t / (0.9 + 0.3 * h(i, 71)) + h(i, 72) * TAU;
      const R = {
        cabina: [0.006 * Math.sin(w * 0.7) * kv, 0, 0.004 * Math.sin(w) * kv, 0, 0.018 * Math.sin(w * 1.3) * kv, 0],
        tolva: [0, 0, th, 0, 0.006 * Math.sin(w * 1.1 + 1) * kv * (1 - V.a), 0],
        compuerta: [0, 0, -th * 0.62],
        carga: [0, 0, 0, 0, 0, 0, mat === 0 ? Math.max(0.001, V.c) : 0],
        monton: [0, 0, 0, 0, 0, 0, mat === 0 ? Math.max(0, V.m) : 0],
        cargaT: [0, 0, 0, 0, 0, 0, mat === 1 ? Math.max(0.001, V.c) : 0],
        montonT: [0, 0, 0, 0, 0, 0, mat === 1 ? Math.max(0, V.m) : 0],
        cargaG: [0, 0, 0, 0, 0, 0, mat === 2 ? Math.max(0.001, V.c) : 0],
        montonG: [0, 0, 0, 0, 0, 0, mat === 2 ? Math.max(0, V.m) : 0],
      };
      // el pistón: del pie al enganche (que gira con la tolva), cada etapa sale un tercio de lo que falta
      const ax = PX - HX, ay = AY - HY, c = Math.cos(th), s = Math.sin(th);
      const qx = HX + ax * c - ay * s, qy = HY + ax * s + ay * c, dx = qx - PX, dy = qy - PY;
      const L = Math.hypot(dx, dy), sale = Math.max(0, L - ETAPA) / (NP - 1);
      R.piston0 = [0, 0, Math.atan2(-dx, dy)];
      for (let k = 1; k < NP; k++) R["piston" + k] = [0, 0, 0, 0, sale, 0];
      // lo que cae: del labio (que baja con la tolva) al suelo detrás, rodando; cada grupo con su desfase
      const lx = HX + (-0.05) * c - 0.3 * s, ly = HY + (-0.05) * s + 0.3 * c;   // el labio trasero, en t
      for (let k = 0; k < NC; k++) {
        const u = fr(t / (0.75 + 0.2 * h(k, 81)) + h(k, 82));
        const vive = V.f > 0 ? V.f : 0;
        const R0 = [0, 0, 4 * u, (lx - (-5.0)) - 0.25 - 0.9 * u, (ly - 1.45) - (ly - 0.15) * u * u, 0.15 * (h(k, 83) - 0.5) * u, vive > 0 ? (u < 0.9 ? 1 : (1 - u) * 10) * vive : 0];
        const nada = R0.slice(0, 6).concat([0]);
        R["cae" + k] = mat === 0 ? R0 : nada;
        // terrones: ruedan menos; la grava cae en chorro, más rápido y sin girar
        R["caeT" + k] = mat === 1 ? [0, 0, 2 * u].concat(R0.slice(3)) : nada;
        const ug = fr(t / (0.5 + 0.12 * h(k, 84)) + h(k, 85));
        R["caeG" + k] = mat === 2 ? [0, 0, 0.6 * ug, (lx - (-5.0)) - 0.2 - 0.55 * ug, (ly - 1.45) - (ly - 0.12) * ug * ug, 0.1 * (h(k, 83) - 0.5) * ug, vive > 0 ? (ug < 0.9 ? 1 : (1 - ug) * 10) * vive : 0] : nada;
      }
      // el humo: sube, se abre y se apaga; al rodar se tiende hacia atrás
      for (let k = 0; k < NH; k++) {
        const u = fr(t / PH + k / NH + h(i, 91));
        R["humo" + k] = [0, 0, 0, -(0.25 + 2.2 * kv) * u, (1.4 - 0.8 * kv) * u, 0.2 * Math.sin(TAU * (u + k * 0.37)), (0.5 + 1.6 * u) * (u < 0.75 ? 1 : (1 - u) / 0.25) * (0.75 + 0.25 * V.a)];
      }
      return R;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
