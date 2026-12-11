// Objeto «persona» (ficha: persona.json): UNA persona (1.75 m) con POSES CON NOMBRE y sus accesorios. Muñeco sin rostro,
// genérico; low-poly con primitivas de three.js, en METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al
// centro). Lo dibujan las piezas que lo `usa`n (actor, flujo, beneficio, tostaduria) con ctx.flota: las partes con `tinte`
// (camisa y mangas) toman el color de la instancia. Sin colores escritos: todo sale de ctx.tonos, ctx.COL y ctx.lin.
// ESQUELETO (grupos anidados con `padre`): `cuerpo` (raíz: baja al sentarse) → `torso` (cadera; se inclina) → `cabeza`
// (cuello) → `sombrero`; `torso` → `brazo_d|i` (hombro) → `antebrazo_d|i` (codo; la mano y el vaso); `cuerpo` → `pierna_d|i`
// (cadera) → `espinilla_d|i` (rodilla). Los brazos se colocan con una IK de dos huesos hacia un punto (la rama, el rastrillo,
// el saco, la boca), así la mano llega a donde tiene que estar.
// ACCESORIOS (grupos que solo salen en su pose: escala 0 en las demás): sombrero de ala (cosechar, rastrillar), costal al
// costado (cosechar), rastrillo (rastrillar), saco (cargar, descargar), vaso para llevar (sorber), delantal (atender), banco
// (sentado, sentado_sorber), taza con su asa (sentado_sorber).
// POSES (`est.pose`: el nombre que pidió quien la puso; o un objeto {nombre, periodo, fase, saco, banco} con el que una pieza
// sincroniza el ciclo con lo suyo y apaga un accesorio que dibuja ella): de_pie (respira, mira alrededor), caminar (paso de
// 0.9–1.1 s con rodillas y codos, escalado por `vel`; con `est.dist` —metros recorridos— el paso va ligado al suelo), cosechar (el brazo sube a la rama y baja al costal), rastrillar (torso
// inclinado, el rastrillo va y viene; si avanza, pasos cortos), cargar (sube el saco del pecho a una tolva alta, lo inclina,
// lo baja: fases 0.1 · 0.3 · 0.76 · 0.9 de su ciclo, ~6 s), sorber (lleva el vaso a la cintura y lo sube a la boca cada
// 4–6 s; camina si avanza), sentado (cadera abajo, rodillas a 90°, manos en los muslos), atender (detrás de un mostrador: las
// manos al frente se mueven poco), clasificar (frente a una mesa: inclinado, las dos manos alternan barridas cortas sobre la
// mesa; `mesa` = su altura), descargar (toma un costal de la plataforma de un camión, lo lleva al hombro, se da la vuelta,
// camina dos pasos, lo deja en el suelo y vuelve; los costales quedan en una PILA que crece (hasta 8; `pila: 0` = el costal se
// va como antes); `alto` = la altura donde lo toma, `alcance` = a cuánto está la orilla),
// sentado_sorber (como sentado; sube la taza de la mesa a la boca cada 4–6 s y la baja; `mesa`, `taza: false`), pedalear (en
// la bici de objetos/bicicleta.js, los pies en los pedales), patinar (patines en línea: empuja y se desliza). Sin pose pedida: `caminar` si vel > 0.3 m/s (o si nadie da la velocidad), `de_pie` si no.
// m404/m418: empujar_vara (el balsero: hinca la vara adelante, la empuja hacia atrás bajando las manos por ella y la saca;
// `vara` = su largo, 4.2 m; `periodo`), hachar (alza el hacha sobre la cabeza y la deja caer sobre un trozo al frente;
// `tronco: false` lo apaga), empujar (inclinada, las dos manos al frente a la altura `alto` —1.1 m—: una carreta, un carro
// varado; si avanza, pasos cortos), hablar y gesticular (de pie, las manos marcan lo que dice; gesticular, más amplio y con
// las dos), sentado_escribir (sentada frente a una mesa de altura `mesa` —0.74 m—: la mano derecha escribe con el lápiz
// sobre la hoja y la izquierda la sostiene; `banco: false`, `papel: false`). MOCHILA: `mochila: true` (o 1) en cualquier
// pose (el actor la pide con `pose_param`).
// m481: acostado (boca arriba, tendida a lo largo de su eje con la cabeza hacia atrás, los brazos a los lados; respira y
// mueve apenas la cabeza; `sobre` = la altura en m de lo que la sostiene —un petate 0, un camastro 0.45—; la cama la
// dibuja la pieza) y cuclillas (agachada con la cadera a 0.25 m y las rodillas abiertas arriba, el torso hacia adelante y
// las dos manos ocupadas al frente a la altura `alto` —0.4 m—, que se mueven despacio: quien atiende a alguien en el
// suelo, quien enciende un fogón; `quieto: 1` deja las manos en las rodillas).
// m849: agarrado (de pie sobre un peldaño de una escalerilla vertical —la de un vagón— con el cuerpo de frente a ella: las
// dos manos arriba en los rieles, una más alta, las rodillas un poco dobladas y un balanceo leve con el traqueteo; los pies
// en el origen —el peldaño— y la escalerilla a `alcance` m al frente —0.32—; `alto`: la mano más alta sobre el peldaño,
// 1.8 m) y, en `sentado`, `sobre_mochila: 1`: sentada sobre su mochila tumbada en el suelo (el techo de un tren, una
// orilla) en vez del banco; con `mochila` puesta, la de la espalda se apaga (es el asiento).
// Todo es función pura de t, desfasada por instancia con ctx.hash(i).
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const CADERA = 0.88, RODILLA = 0.47, HOMBRO = 1.4, CUELLO = 1.45, CODO = 1.11, MUNECA = 0.85;
  const PZ = 0.095, HZ = 0.255, L1 = HOMBRO - CODO, L2 = CODO - MUNECA + 0.05, LT = HOMBRO - CADERA;
  const PIERNA = 0.28, BRAZO = 0.23, TAU = 2 * Math.PI;
  const s3 = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  const fr = (x) => ((x % 1) + 1) % 1;
  // la PILA de `descargar` (m281): hasta NPILA costales que se quedan donde los dejó, en dos capas; [dx, dy, dz] de cada lugar
  // desde donde cae el primero (dx hacia atrás, lejos del camión; dy, la segunda capa)
  const PILA = [[0, 0, 0], [0, 0, 0.36], [0, 0, -0.36], [-0.52, 0, 0], [-0.52, 0, 0.36], [-0.52, 0, -0.36], [0, 0.28, 0.18], [0, 0.28, -0.18]];
  const NPILA = PILA.length;
  const ZANCADA = 1.5;                  // m por ciclo de paso (dos pasos) cuando quien la lleva da la distancia (`est.dist`)
  const ACC = ["sombrero", "costal", "rastrillo", "saco", "vaso", "delantal", "banco", "taza"].concat(PILA.map((_, k) => "pila" + k),
    ["bici_cuadro", "bici_rueda_t", "bici_rueda_d", "bici_biela", "patin_d", "patin_i"], ["mochila", "vara", "hacha", "tronco", "papel", "lapiz", "mochila_suelo"]);
  const ZPATIN = 3.2, SK = 0.1;          // m por ciclo de zancada al patinar (con `est.dist`) · lo que suben los patines
  const POSES = ["de_pie", "caminar", "cosechar", "rastrillar", "cargar", "sorber", "sentado", "atender", "clasificar", "descargar", "sentado_sorber", "pedalear", "patinar",
    "empujar_vara", "hachar", "empujar", "hablar", "gesticular", "sentado_escribir", "acostado", "cuclillas", "agarrado"];
  const VARA = 4.2, VARA_ARRIBA = 0.6;   // la vara del balsero: largo y lo que sobresale arriba de la mano de arriba (m)
  const MANGO = 0.82;                    // el mango del hacha: de la mano izquierda (el cabo) a la cabeza (m)
  // IK de dos huesos de la PIERNA: el pie (la suela) hacia (fx, fy) del objeto con el cuerpo corrido (dx, dy) → [rz del muslo,
  // rz de la rodilla] (0 = colgando; muslo + = hacia adelante; rodilla − = se dobla hacia atrás)
  const ikPierna = (fx, fy, dx, dy) => {
    const L1 = CADERA - RODILLA, L2 = RODILLA, vx = fx - dx, vy = fy - (CADERA + dy);
    const d = Math.max(0.1, Math.min(L1 + L2 - 0.003, Math.hypot(vx, vy))), fT = Math.atan2(vx, -vy);
    const al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const be = Math.acos(Math.max(-1, Math.min(1, (L2 * L2 + d * d - L1 * L1) / (2 * L2 * d))));
    return [fT + al, -(al + be)];
  };
  // sentado_sorber: cuánto está arriba la taza (0 en la mesa, 1 en la boca) a qq segundos de su ciclo. Lo exporta el objeto
  // (tazaArriba) para que una pieza apague el vapor de la mesa mientras la taza no está
  const sorbo = (qq) => (qq < 0.8 ? s3(qq / 0.8) : qq < 1.9 ? 1 : qq < 2.7 ? 1 - s3((qq - 1.9) / 0.8) : 0);
  // IK de dos huesos en el plano del brazo: la mano hacia (tx, ty) del cuerpo; el torso inclinado th (rz) y el cuerpo corrido
  // dy. Devuelve [rz del brazo relativo al torso, rz del codo] (0 = colgando; + = hacia adelante)
  const ik = (tx, ty, th, dy) => {
    const sx = -LT * Math.sin(th), sy = CADERA + dy + LT * Math.cos(th);
    const vx = tx - sx, vy = ty - sy, d = Math.max(0.06, Math.min(L1 + L2 - 0.005, Math.hypot(vx, vy)));
    const fT = Math.atan2(vx, -vy);
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L2 * L2 + d * d - L1 * L1) / (2 * L2 * d))));
    return [fT - a - th, a + b];
  };
  // OFICIO 2 (m601; solo con `maqueta.oficio` ≥ 2 —M.oficio—; con 1, la geometría y la pose exactas de antes): que cien
  // personas no sean cien maniquíes iguales. Por instancia y deterministas (ctx.hash de la instancia + la semilla): la
  // ESTATURA (de 0.92 a 1.08 de la nominal: escala del `cuerpo` desde los pies, solo en las poses libres —de pie, caminar,
  // hablar, gesticular, sorber—, donde nada tiene que alcanzar un punto fijo) y TRES SILUETAS de ropa y pelo: la camisa de
  // siempre; gorra con visera y complexión ancha (playera holgada, hombros y panza); chumpa larga con cuello y mangas hasta
  // la muñeca, con el pelo con volumen. Toda la ropa nueva lleva `tinte` (el color de la instancia, más oscuro en la
  // chumpa): en /pueblo-100 el COLOR del evento sigue mandando y dos grupos no se confunden. Sin tocar poses ni accesorios
  // (con el delantal puesto o el sombrero, la ropa de la silueta se aparta). Los grupos `v_*` cuelgan del esqueleto.
  const of2 = (ctx) => ((ctx.M && ctx.M.oficio) || 1) >= 2;
  const LIBRES = ["de_pie", "caminar", "hablar", "gesticular", "sorber"];
  const SILUETAS = [[], ["v_gorra", "v_ancho"], ["v_chumpa", "v_manga_d", "v_manga_i", "v_pelo"]], PESO_SIL = [0.4, 0.3, 0.3];
  const VGR = ["v_gorra", "v_ancho", "v_chumpa", "v_manga_d", "v_manga_i", "v_pelo"];
  const silueta = (ctx, i) => { const u = ctx.hash(i, 601); return u < PESO_SIL[0] ? 0 : u < PESO_SIL[0] + PESO_SIL[1] ? 1 : 2; };
  const estatura = (ctx, i) => 0.92 + 0.16 * ctx.hash(i, 604);
  function oficio2(G, i, ctx, nom) {
    const k = silueta(ctx, i), sil = SILUETAS[k];
    for (const g of VGR) G[g] = [0, 0, 0, 0, 0, 0, sil.indexOf(g) >= 0 ? 1 : 0];
    if (G.sombrero[6]) G.v_gorra[6] = 0;                                         // el sombrero de ala va en vez de la gorra
    if (G.delantal[6] || G.costal[6]) { G.v_ancho[6] = 0; G.v_chumpa[6] = 0; }    // el delantal y la correa quedan por fuera
    if (LIBRES.indexOf(nom) >= 0) G.cuerpo[6] = estatura(ctx, i);
  }
  function partesV(ctx, T, blanco, pelo, oscuro) {
    const osc = blanco.clone().multiplyScalar(0.78);
    const P = [
      // GORRA con visera al frente (sobre el casquete del pelo)
      { geo: new T.SphereGeometry(0.142, 10, 6, 0, TAU, 0, 0.5 * Math.PI).scale(1, 0.82, 1).translate(-0.005, 1.63, 0), color: osc, tinte: true, grupo: "v_gorra" },
      { geo: B(T, 0.16, 0.022, 0.2, 0.17, 1.635, 0), color: osc, tinte: true, grupo: "v_gorra" },
      // COMPLEXIÓN ANCHA: la playera holgada, los hombros y la panza
      { geo: B(T, 0.34, LT - 0.02, 0.48, 0, CADERA - 0.03, 0), color: blanco, tinte: true, grupo: "v_ancho" },
      { geo: B(T, 0.26, 0.08, 0.54, 0, HOMBRO - 0.07, 0), color: blanco, tinte: true, grupo: "v_ancho" },
      { geo: new T.SphereGeometry(0.17, 10, 8).scale(0.75, 1, 1.3).translate(0.07, CADERA + 0.12, 0), color: blanco, tinte: true, grupo: "v_ancho" },
      // CHUMPA larga (hasta la cadera), con cuello, el cierre al frente y las mangas hasta la muñeca
      { geo: B(T, 0.32, LT + 0.14, 0.44, 0, CADERA - 0.12, 0), color: osc, tinte: true, grupo: "v_chumpa" },
      { geo: B(T, 0.2, 0.07, 0.3, -0.03, HOMBRO + 0.0, 0), color: osc, tinte: true, grupo: "v_chumpa" },
      { geo: B(T, 0.012, LT + 0.1, 0.03, 0.162, CADERA - 0.1, 0), color: oscuro, grupo: "v_chumpa" },
      { geo: B(T, 0.1, CODO - MUNECA - 0.01, 0.1, 0, MUNECA + 0.03, HZ), color: osc, tinte: true, grupo: "v_manga_d" },
      { geo: B(T, 0.1, CODO - MUNECA - 0.01, 0.1, 0, MUNECA + 0.03, -HZ), color: osc, tinte: true, grupo: "v_manga_i" },
      // el PELO con volumen: copete y nuca
      { geo: new T.SphereGeometry(0.15, 10, 8, 0, TAU, 0, 0.55 * Math.PI).scale(1.02, 0.95, 1).translate(-0.02, 1.625, 0), color: pelo, grupo: "v_pelo" },
      { geo: B(T, 0.11, 0.05, 0.18, 0.05, 1.705, 0), color: pelo, grupo: "v_pelo" },
      { geo: B(T, 0.06, 0.07, 0.2, -0.115, 1.53, 0), color: pelo, grupo: "v_pelo" },
    ];
    return P;
  }
  MAQ.OBJETOS.persona = {
    medidas: { largo_m: 0.5, ancho_m: 0.5, alto_m: 1.75 },
    poses: POSES,
    grupos: {
      cuerpo: { pivote: [0, 0, 0] },
      torso: { pivote: [0, CADERA, 0], padre: "cuerpo" },
      cabeza: { pivote: [0, CUELLO, 0], padre: "torso" },
      sombrero: { pivote: [0, 1.68, 0], padre: "cabeza" },
      brazo_d: { pivote: [0, HOMBRO, HZ], padre: "torso" },
      brazo_i: { pivote: [0, HOMBRO, -HZ], padre: "torso" },
      antebrazo_d: { pivote: [0, CODO, HZ], padre: "brazo_d" },
      antebrazo_i: { pivote: [0, CODO, -HZ], padre: "brazo_i" },
      pierna_d: { pivote: [0, CADERA, PZ], padre: "cuerpo" },
      pierna_i: { pivote: [0, CADERA, -PZ], padre: "cuerpo" },
      espinilla_d: { pivote: [0, RODILLA, PZ], padre: "pierna_d" },
      espinilla_i: { pivote: [0, RODILLA, -PZ], padre: "pierna_i" },
      costal: { pivote: [0.07, 0.96, 0.33], padre: "torso" },
      delantal: { pivote: [0.15, CADERA, 0], padre: "torso" },
      vaso: { pivote: [0, MUNECA - 0.06, HZ], padre: "antebrazo_d" },
      saco: { pivote: [0.38, 1.2, 0], padre: "cuerpo" },
      rastrillo: { pivote: [0.5, 1.0, 0.05], padre: "cuerpo" },
      banco: { pivote: [0, 0, 0] },
      taza: { pivote: [0.005, MUNECA - 0.05, HZ], padre: "antebrazo_d" },
      // m404/m418: la mochila (en la espalda: sigue al torso), la vara del balsero y el hacha (en el marco del cuerpo: la pose
      // las pone donde están las manos), el trozo donde se hacha, la hoja sobre la mesa y el lápiz en la mano derecha
      mochila: { pivote: [-0.22, 1.1, 0], padre: "torso" },
      mochila_suelo: { pivote: [0, 0, 0] },              // m849: la mochila tumbada donde se sienta (sentado con sobre_mochila: 1)
      vara: { pivote: [0, 0, 0], padre: "cuerpo" }, hacha: { pivote: [0, 0, 0], padre: "cuerpo" }, tronco: { pivote: [0, 0, 0] },
      papel: { pivote: [0, 0, 0] }, lapiz: { pivote: [0.005, MUNECA - 0.06, HZ], padre: "antebrazo_d" },
      // la bicicleta de `pedalear` (geometría de objetos/bicicleta.js → MAQ.BICI) y los patines de `patinar`
      bici_cuadro: { pivote: [0, 0, 0] }, bici_rueda_t: { pivote: [-0.52, 0.34, 0] }, bici_rueda_d: { pivote: [0.53, 0.34, 0] },
      bici_biela: { pivote: [-0.02, 0.3, 0] },
      patin_d: { pivote: [0, RODILLA, PZ], padre: "espinilla_d" }, patin_i: { pivote: [0, RODILLA, -PZ], padre: "espinilla_i" },
      // los costales de la pila (descargar): sin padre, quietos en el marco del objeto; la pose los pone en su lugar
      pila0: { pivote: [0, 0, 0] }, pila1: { pivote: [0, 0, 0] }, pila2: { pivote: [0, 0, 0] }, pila3: { pivote: [0, 0, 0] },
      pila4: { pivote: [0, 0, 0] }, pila5: { pivote: [0, 0, 0] }, pila6: { pivote: [0, 0, 0] }, pila7: { pivote: [0, 0, 0] },
      // m601 (oficio 2): la ropa y el pelo de cada silueta, colgados del esqueleto (con oficio 1 ninguna parte los usa)
      v_gorra: { pivote: [0, CUELLO, 0], padre: "cabeza" }, v_pelo: { pivote: [0, CUELLO, 0], padre: "cabeza" },
      v_ancho: { pivote: [0, CADERA, 0], padre: "torso" }, v_chumpa: { pivote: [0, CADERA, 0], padre: "torso" },
      v_manga_d: { pivote: [0, CODO, HZ], padre: "antebrazo_d" }, v_manga_i: { pivote: [0, CODO, -HZ], padre: "antebrazo_i" },
    },
    // sentado_sorber: 0–1, la taza arriba en t (con el periodo y la fase que la pieza le pasó a la pose)
    tazaArriba(t, periodo, fase) { return sorbo(fr(t / periodo + fase) * periodo); },
    variantes: (ctx) => ctx.tonos.vehiculos,
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), dia = !!(ES && ES.dia), noche = ES && ES.modo === 1;
      const oscuro = tonos.linea.clone().lerp(tonos.muro, 0.5);
      const piel = dia && lin && COL ? lin(COL.tierra_media).lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const zapato = oscuro.clone().multiplyScalar(0.7);
      const pelo = tonos.linea.clone().lerp(tonos.muro, noche ? 0.4 : 0.12);
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const paja = noche ? L("luces").lerp(tonos.techo, 0.3) : ES && ES.modo === 4 ? tonos.techo.clone() : L("luces").lerp(tonos.arena, 0.55);
      const yute = noche ? L("luces").lerp(tonos.techo, 0.5).multiplyScalar(0.8)
        : ES && ES.modo === 4 ? tonos.techo.clone().lerp(tonos.linea, 0.18) : tonos.arena.clone().lerp(tonos.linea, 0.12);
      const madera = tonos.techo.clone().lerp(tonos.linea, 0.45).multiplyScalar(dia ? 0.8 : 1.2);
      const fierro = tonos.linea.clone().lerp(tonos.asfalto || tonos.muro, 0.4);
      const vaso = dia ? tonos.secundario.clone().lerp(L("costa"), 0.2) : tonos.secundario.clone().lerp(tonos.muro, 0.15);
      const funda = dia ? L("tierra_alta").lerp(L("tierra_media"), 0.25) : tonos.arena.clone().lerp(tonos.linea, 0.2);
      const delantal = dia ? L("costa").lerp(tonos.secundario, 0.4) : tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const taza = tonos.secundario.clone().lerp(L("costa"), 0.6).multiplyScalar(noche ? 0.95 : 1.05);
      const eje = (g) => g.rotateZ(-Math.PI / 2);                     // de y a +x (el vaso: queda derecho con el antebrazo al frente)
      const P = [
        // CUERPO (raíz): la cadera, que tapa el arranque de las piernas
        { geo: B(T, 0.26, 0.14, 0.36, 0, CADERA - 0.1, 0), color: oscuro, grupo: "cuerpo" },
        // TORSO: camisa con su tinte y los hombros
        { geo: B(T, 0.28, LT + 0.02, 0.4, 0, CADERA, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: B(T, 0.22, 0.07, 0.46, 0, HOMBRO - 0.04, 0), color: blanco, tinte: true, grupo: "torso" },
        // CABEZA: cuello, cabeza sin rostro (coronilla a 1.73 m) y el pelo como un casquete
        { geo: new T.CylinderGeometry(0.05, 0.055, 0.1, 8).translate(0, HOMBRO + 0.07, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.13, 10, 8).translate(0, 1.6, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.136, 10, 8, 0, TAU, 0, 0.5 * Math.PI).scale(1, 0.92, 0.98).translate(-0.012, 1.615, 0), color: pelo, grupo: "cabeza" },
        // SOMBRERO de ala ancha (paja): ala, copa y cinta
        { geo: new T.CylinderGeometry(0.29, 0.29, 0.025, 16).translate(0, 1.67, 0), color: paja, grupo: "sombrero" },
        { geo: new T.CylinderGeometry(0.115, 0.135, 0.12, 12).translate(0, 1.74, 0), color: paja, grupo: "sombrero" },
        { geo: new T.CylinderGeometry(0.137, 0.137, 0.03, 12).translate(0, 1.695, 0), color: paja.clone().multiplyScalar(0.55), grupo: "sombrero" },
        // COSTAL al costado derecho, con la boca abierta y la correa que cruza el pecho hasta el hombro izquierdo
        { geo: B(T, 0.26, 0.36, 0.2, 0.07, 0.6, 0.33), color: yute, grupo: "costal" },
        { geo: B(T, 0.28, 0.04, 0.22, 0.07, 0.96, 0.33), color: yute.clone().multiplyScalar(1.15), grupo: "costal" },
        // DELANTAL al frente, del pecho a la rodilla
        { geo: B(T, 0.02, 0.78, 0.34, 0.15, 0.48, 0), color: delantal, grupo: "delantal" },
        { geo: B(T, 0.015, 0.03, 0.42, 0.152, CADERA - 0.02, 0), color: delantal.clone().multiplyScalar(0.75), grupo: "delantal" },
        // SACO de yute (lleno, con el amarre atrás): centrado en el pivote, a lo largo de x
        { geo: B(T, 0.5, 0.3, 0.34, 0.38, 1.05, 0), color: yute, grupo: "saco" },
        { geo: B(T, 0.08, 0.16, 0.2, 0.38 - 0.27, 1.12, 0), color: yute.clone().multiplyScalar(0.8), grupo: "saco" },
        // VASO para llevar en la mano derecha (eje a lo largo de +x: derecho con el antebrazo al frente), funda y tapa
        { geo: eje(new T.CylinderGeometry(0.05, 0.04, 0.19, 12)).translate(0.03, MUNECA - 0.06, HZ - 0.05), color: vaso, grupo: "vaso" },
        { geo: eje(new T.CylinderGeometry(0.0505, 0.0465, 0.08, 12)).translate(0.04, MUNECA - 0.06, HZ - 0.05), color: funda, grupo: "vaso" },
        { geo: eje(new T.CylinderGeometry(0.054, 0.054, 0.02, 12)).translate(0.127, MUNECA - 0.06, HZ - 0.05), color: vaso.clone().multiplyScalar(0.84), grupo: "vaso" },
        // BANCO (para sentarse donde no hay silla): asiento y cuatro patas
        { geo: B(T, 0.42, 0.05, 0.42, 0.08, 0.34, 0), color: madera, grupo: "banco" },
        // TAZA en la mano derecha (el asa en la mano, el cuerpo 7.5 cm adelante; la base 4 cm bajo el pivote, que es la mano):
        // la pose la mantiene derecha contra el giro del brazo
        { geo: new T.CylinderGeometry(0.044, 0.036, 0.085, 14).translate(0.08, MUNECA - 0.05 - 0.04 + 0.0425, HZ), color: taza, grupo: "taza" },
        { geo: new T.CylinderGeometry(0.038, 0.038, 0.004, 14).translate(0.08, MUNECA - 0.05 + 0.037, HZ), color: L("tierra_media").multiplyScalar(0.3), grupo: "taza" },
        { geo: new T.TorusGeometry(0.022, 0.0075, 6, 12).translate(0.032, MUNECA - 0.05 + 0.005, HZ), color: taza, grupo: "taza" },
      ];
      // los costales de la pila: el mismo saco (0.5 × 0.3 × 0.34, base en el suelo) con su amarre, un tono distinto cada uno
      for (let k = 0; k < NPILA; k++) {
        const c = yute.clone().multiplyScalar(0.9 + 0.05 * (k % 3));
        P.push({ geo: B(T, 0.5, 0.3, 0.34, 0, 0, 0), color: c, grupo: "pila" + k });
        P.push({ geo: B(T, 0.08, 0.16, 0.2, -0.27, 0.07, 0), color: c.clone().multiplyScalar(0.8), grupo: "pila" + k });
      }
      // la BICICLETA (pedalear): la de objetos/bicicleta.js, con el cuadro en un tono fijo (la camisa es la que lleva el tinte)
      if (MAQ.BICI) for (const q of MAQ.BICI.partes(ctx, { pre: "bici_", cuadro: tonos.secundario.clone().lerp(tonos.linea, 0.25) })) P.push(q);
      // los PATINES en línea (patinar): bota alta, la placa, el riel y cuatro ruedas bajo la suela (suben SK = 0.1 m)
      { const bota = tonos.muro.clone().lerp(tonos.linea, 0.25), rueda = L("luces").lerp(tonos.linea, 0.45), riel = tonos.linea.clone().lerp(tonos.muro, 0.5);
        for (const [sd, z] of [["d", PZ], ["i", -PZ]]) {
          const g = "patin_" + sd;
          P.push({ geo: B(T, 0.17, 0.2, 0.155, 0.0, 0.05, z), color: bota, grupo: g });
          P.push({ geo: B(T, 0.28, 0.03, 0.12, 0.045, -0.03, z), color: bota.clone().multiplyScalar(0.8), grupo: g });
          P.push({ geo: B(T, 0.3, 0.03, 0.03, 0.045, -0.06, z), color: riel, grupo: g });
          for (let k = 0; k < 4; k++) P.push({ geo: new T.CylinderGeometry(0.035, 0.035, 0.024, 10).rotateX(Math.PI / 2).translate(-0.065 + 0.073 * k, -0.065, z), color: rueda, grupo: g });
        } }
      // MOCHILA (m404): el cuerpo en la espalda, la tapa, la bolsa de enfrente y las dos correas que pasan por los hombros
      { const mo = dia ? L("tierra_alta").lerp(tonos.linea, 0.35) : tonos.muro.clone().lerp(tonos.linea, 0.45).lerp(tonos.secundario, 0.15);
        P.push({ geo: B(T, 0.19, 0.46, 0.34, -0.24, 0.94, 0), color: mo, grupo: "mochila" });
        P.push({ geo: B(T, 0.21, 0.07, 0.32, -0.24, 1.36, 0), color: mo.clone().multiplyScalar(0.82), grupo: "mochila" });
        P.push({ geo: B(T, 0.06, 0.2, 0.26, -0.355, 0.98, 0), color: mo.clone().multiplyScalar(0.9), grupo: "mochila" });
        for (const z of [-0.11, 0.11]) {
          P.push({ geo: B(T, 0.32, 0.03, 0.05, -0.02, HOMBRO - 0.01, z), color: mo.clone().multiplyScalar(0.7), grupo: "mochila" });
          P.push({ geo: B(T, 0.025, 0.36, 0.05, 0.15, 1.05, z), color: mo.clone().multiplyScalar(0.7), grupo: "mochila" });
        }
        // m849: la MOCHILA TUMBADA de `sentado` con asiento «mochila»: de costado bajo la cadera (a lo largo de z), la tapa, dos
        // correas que la abrazan y la colchoneta enrollada a un lado; arriba a 0.37 m, donde se apoya quien se sienta
        P.push({ geo: B(T, 0.34, 0.33, 0.56, -0.04, 0, 0), color: mo, grupo: "mochila_suelo" });
        P.push({ geo: B(T, 0.36, 0.04, 0.58, -0.04, 0.33, 0), color: mo.clone().multiplyScalar(0.82), grupo: "mochila_suelo" });
        for (const z of [-0.17, 0.17]) P.push({ geo: B(T, 0.35, 0.025, 0.06, -0.04, 0.09, z), color: mo.clone().multiplyScalar(0.7), grupo: "mochila_suelo" });
        P.push({ geo: new T.CylinderGeometry(0.075, 0.075, 0.34, 12).rotateZ(Math.PI / 2).translate(-0.04, 0.075, -0.36), color: mo.clone().lerp(tonos.arena, 0.45), grupo: "mochila_suelo" });
      }
      // VARA del balsero (m404): a lo largo de −y desde el pivote (la mano de arriba), con VARA_ARRIBA de más por encima
      P.push({ geo: new T.CylinderGeometry(0.024, 0.03, VARA, 8).translate(0, VARA_ARRIBA - VARA / 2, 0), color: madera, grupo: "vara" });
      // HACHA (m418): el mango a lo largo de +x desde el pivote (la mano del cabo) y la cabeza de fierro con su filo abajo
      P.push({ geo: new T.CylinderGeometry(0.02, 0.024, MANGO + 0.1, 8).rotateZ(Math.PI / 2).translate((MANGO + 0.1) / 2 - 0.06, 0, 0), color: madera, grupo: "hacha" });
      P.push({ geo: B(T, 0.09, 0.07, 0.05, MANGO - 0.01, 0.0, 0), color: fierro, grupo: "hacha" });
      P.push({ geo: B(T, 0.13, 0.14, 0.022, MANGO + 0.005, -0.14, 0), color: fierro.clone().multiplyScalar(1.15), grupo: "hacha" });
      // el TROZO donde se hacha: un tronco corto al frente (1.05 m) con su corte claro, y un leño encima
      P.push({ geo: new T.CylinderGeometry(0.22, 0.24, 0.4, 12).translate(1.05, 0.2, 0), color: madera.clone().multiplyScalar(0.9), grupo: "tronco" });
      P.push({ geo: new T.CylinderGeometry(0.205, 0.205, 0.01, 12).translate(1.05, 0.405, 0), color: paja.clone().lerp(madera, 0.4), grupo: "tronco" });
      P.push({ geo: new T.CylinderGeometry(0.06, 0.06, 0.34, 8).rotateX(Math.PI / 2).translate(1.05, 0.46, 0.02), color: madera, grupo: "tronco" });
      // la HOJA sobre la mesa (sentado_escribir; la altura la pone la pose) y el LÁPIZ en la mano derecha (hacia abajo)
      P.push({ geo: B(T, 0.21, 0.004, 0.29, 0, 0, 0), color: tonos.secundario.clone().lerp(L("luces"), 0.35).multiplyScalar(noche ? 0.8 : 1.12), grupo: "papel" });
      P.push({ geo: eje(new T.CylinderGeometry(0.006, 0.006, 0.15, 6)).translate(-0.04, MUNECA - 0.07, HZ - 0.02), color: L("luces").lerp(tonos.techo, 0.4), grupo: "lapiz" });
      // la correa del costal: del costal (derecha, abajo) al hombro izquierdo, por delante del pecho
      { const a = [0.15, 0.98, 0.3], b = [0.15, HOMBRO + 0.02, -0.18], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz);
        P.push({ geo: new T.BoxGeometry(0.02, l, 0.05).rotateX(Math.atan2(dz, dy)).translate(a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
                 color: yute.clone().multiplyScalar(0.7), grupo: "costal" }); }
      for (const [x, z] of [[-0.1, -0.18], [-0.1, 0.18], [0.26, -0.18], [0.26, 0.18]]) P.push({ geo: B(T, 0.04, 0.34, 0.04, x, 0, z), color: madera.clone().multiplyScalar(0.8), grupo: "banco" });
      // RASTRILLO: el palo de las manos (0.45, 1.02) al suelo (1.55, 0.1), el travesaño y los dientes
      { const ax = 0.42, ay = 1.04, bx = 1.55, by = 0.1, l = Math.hypot(bx - ax, by - ay);
        P.push({ geo: new T.BoxGeometry(l, 0.04, 0.04).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, 0.05), color: madera, grupo: "rastrillo" });
        P.push({ geo: B(T, 0.08, 0.06, 0.8, bx, 0.06, 0.05), color: fierro, grupo: "rastrillo" });
        for (let k = 0; k < 9; k++) P.push({ geo: B(T, 0.05, 0.07, 0.025, bx + 0.02, 0, 0.05 - 0.37 + 0.74 * k / 8), color: fierro, grupo: "rastrillo" }); }
      // PIERNAS: muslo (pantalón) y espinilla con su zapato
      for (const [s, z] of [["d", PZ], ["i", -PZ]]) P.push(
        { geo: B(T, 0.16, CADERA - RODILLA + 0.03, 0.15, 0, RODILLA - 0.02, z), color: oscuro, grupo: "pierna_" + s },
        { geo: B(T, 0.145, RODILLA - 0.04, 0.135, 0, 0.05, z), color: oscuro, grupo: "espinilla_" + s },
        { geo: B(T, 0.25, 0.07, 0.13, 0.045, 0, z), color: zapato, grupo: "espinilla_" + s },
      );
      // BRAZOS: manga (tinte) hasta el codo; antebrazo y mano (piel)
      for (const [s, z] of [["d", HZ], ["i", -HZ]]) P.push(
        { geo: B(T, 0.11, L1 + 0.03, 0.11, 0, CODO - 0.02, z), color: blanco, tinte: true, grupo: "brazo_" + s },
        { geo: B(T, 0.085, CODO - MUNECA + 0.02, 0.085, 0, MUNECA, z), color: piel, grupo: "antebrazo_" + s },
        { geo: B(T, 0.09, 0.09, 0.075, 0.005, MUNECA - 0.09, z), color: piel, grupo: "antebrazo_" + s },
      );
      if (of2(ctx)) P.push(...partesV(ctx, T, blanco, pelo, oscuro));   // m601
      return P;
    },
    silueta, estatura,                     // m601: la silueta (0–2) y la estatura de la instancia i con oficio 2
    // la pose en t (función pura). est = {vel (m/s o null), pose (nombre u objeto {nombre, periodo, fase, saco, banco})}
    pose(t, i, ctx, est) {
      const h = ctx.hash, E = est || {};
      const O = E.pose && typeof E.pose === "object" ? E.pose : { nombre: E.pose || null };
      const vel = E.vel !== null && E.vel !== undefined ? E.vel : null;
      let nom = O.nombre || O.pose || null;
      if (nom === "acostada" || nom === "recostado" || nom === "recostada") nom = "acostado";   // m481: los nombres de la embarazada valen aquí
      if (!nom || POSES.indexOf(nom) < 0) nom = vel === null || vel > 0.3 ? "caminar" : "de_pie";
      const G = {};
      for (const g of Object.keys(MAQ.OBJETOS.persona.grupos)) G[g] = [0, 0, 0, 0, 0, 0, ACC.indexOf(g) >= 0 ? 0 : 1];
      const pon = (g, r) => { for (let k = 0; k < r.length; k++) G[g][k] = r[k]; };
      const ve = (g) => { G[g][6] = 1; };
      const brazo = (s, tx, ty, th, dy, rx = 0) => { const [a, e] = ik(tx, ty, th, dy); pon("brazo_" + s, [rx, 0, a]); pon("antebrazo_" + s, [0, 0, e]); };
      // el paso (lo comparten caminar, rastrillar y sorber): f = cuánto camina (por la velocidad)
      const paso = (f, amp = 1) => {
        // con la distancia recorrida (`est.dist`, m) el paso va ligado al suelo (los pies no resbalan); sin ella, por reloj
        const per = 0.9 + 0.2 * h(i, 81), dist = typeof E.dist === "number" ? E.dist : null;
        const w = TAU * (dist !== null ? dist / (ZANCADA * (0.92 + 0.16 * h(i, 81))) + h(i, 82) : t / (2 * per) + h(i, 82)), s = f * Math.sin(w), c = Math.cos(w);
        const a = PIERNA * (0.9 + 0.2 * h(i, 83)) * s * amp;
        pon("pierna_d", [0, 0, a]); pon("pierna_i", [0, 0, -a]);
        pon("espinilla_d", [0, 0, -f * amp * (0.08 + 0.5 * Math.max(0, c))]); pon("espinilla_i", [0, 0, -f * amp * (0.08 + 0.5 * Math.max(0, -c))]);
        return s;
      };
      const fv = (v0) => (vel === null ? 1 : Math.min(1, Math.max(0, vel) / v0));
      const respira = Math.sin(TAU * (t / (3.4 + 0.8 * h(i, 85)) + h(i, 86)));
      const mira = Math.sin(TAU * (t / (7 + 3 * h(i, 87)) + h(i, 88)));

      if (nom === "de_pie") {
        pon("torso", [0, 0, 0.012 * respira]);
        pon("cabeza", [0, 0.2 * mira, -0.04]);
        pon("brazo_d", [-0.06, 0, 0.03 + 0.015 * respira]); pon("brazo_i", [0.06, 0, 0.03 + 0.015 * respira]);
        pon("antebrazo_d", [0, 0, 0.1]); pon("antebrazo_i", [0, 0, 0.1]);
        pon("pierna_d", [-0.03, 0, 0]); pon("pierna_i", [0.03, 0, 0]);
      } else if (nom === "caminar") {
        const f = fv(0.5), s = paso(f), b = BRAZO * (0.9 + 0.2 * h(i, 84)) * s;
        pon("torso", [0, 0, -0.04 * f]);
        pon("brazo_d", [-0.04, 0, -b]); pon("brazo_i", [0.04, 0, b]);
        pon("antebrazo_d", [0, 0, 0.15 + 0.2 * f * Math.max(0, -s)]); pon("antebrazo_i", [0, 0, 0.15 + 0.2 * f * Math.max(0, s)]);
      } else if (nom === "cosechar") {
        ve("sombrero"); ve("costal");
        const per = 1.8 + 0.6 * h(i, 71), u = fr(t / per + h(i, 72));
        const r = u < 0.34 ? s3(u / 0.34) : u < 0.52 ? 1 : u < 0.84 ? 1 - s3((u - 0.52) / 0.32) : 0;
        const tiron = u > 0.38 && u < 0.5 ? Math.sin(Math.PI * (u - 0.38) / 0.12) : 0;
        const suelta = u > 0.84 ? Math.sin(Math.PI * (u - 0.84) / 0.16) : 0;
        const alto = 1.5 + 0.28 * h(i, 73), th = -0.07 - 0.17 * r - 0.04 * tiron;
        pon("torso", [0, 0, th]);
        brazo("d", 0.12 + 0.4 * r, 0.95 + (alto - 0.95) * r - 0.07 * tiron + 0.05 * suelta, th, 0, -0.18 * (1 - r));
        brazo("i", 0.44 + 0.03 * Math.sin(TAU * u), 1.42 + 0.05 * Math.sin(TAU * u) - 0.03 * tiron, th, 0, 0.05);
        pon("cabeza", [0, -0.28 * (1 - r), 0.42 * r - 0.38 * (1 - r)]);
        pon("pierna_d", [-0.04, 0, 0.06]); pon("pierna_i", [0.04, 0, -0.04]);
        pon("espinilla_d", [0, 0, -0.1]); pon("espinilla_i", [0, 0, -0.06]);
      } else if (nom === "rastrillar") {
        ve("sombrero"); ve("rastrillo");
        const per = 1.2 + 0.3 * h(i, 55), va = Math.sin(TAU * (t / per + h(i, 56))), d = 0.24 * va;
        const th = -0.3 - 0.1 * va;
        pon("torso", [0, 0, th]);
        pon("rastrillo", [0, 0, 0, d, 0.02 * Math.max(0, -va), 0]);
        brazo("d", 0.6 + d, 0.88 - 0.05 * va, th, 0, 0.3);
        brazo("i", 0.42 + d, 1.03 - 0.04 * va, th, 0, -0.45);
        pon("cabeza", [0, 0, -0.22]);
        const f = vel === null ? 0 : Math.min(1, Math.max(0, vel) / 0.6);
        paso(f, 0.6);
        G.pierna_i[2] += 0.16; G.pierna_d[2] -= 0.06; G.espinilla_i[2] -= 0.12; G.espinilla_d[2] -= 0.08;
      } else if (nom === "cargar") {
        const per = O.periodo || 5.6 + 0.8 * h(i, 61), f = fr(t / per + (O.fase !== undefined ? O.fase : h(i, 62)));
        const solo = O.saco !== false;                 // sin saco propio: lo dibuja la pieza (y aparece y se va)
        if (solo) ve("saco");
        let q, tilt, baja = 0;
        if (f < 0.1) { q = 0; tilt = 0; }
        else if (f < 0.3) { q = s3((f - 0.1) / 0.2); tilt = 0.95 * q; }
        else if (f < 0.76) { const w = (f - 0.3) / 0.46; q = 1; tilt = 0.95 + 0.3 * w; baja = 0.045 * w; }
        else if (f < 0.9) { const w = s3((f - 0.76) / 0.14); q = 1 - w; tilt = 1.25 * (1 - w); baja = 0.045 * (1 - w); }
        else { q = 0; tilt = 0; }
        // cuánto sostiene: con saco propio, siempre; sin él, se prende al aparecer el saco y se suelta al irse
        const e = solo ? 1 : f < 0.1 ? s3(f / 0.1) : f < 0.83 ? 1 : f < 0.9 ? 1 - s3((f - 0.83) / 0.07) : 0;
        const cx = 0.38 + 0.33 * q, cy = 1.2 + 0.715 * q + 0.136 * Math.sin(Math.PI * q) - baja;
        G.saco = [0, 0, -tilt, cx - 0.38, cy - 1.2, 0, solo ? 1 : 0];
        const th = 0.06 * q - 0.08 * (1 - q) * e;
        pon("torso", [0, 0, th]);
        const ct = Math.cos(tilt), st = Math.sin(tilt);
        const rd = [cx - 0.16 * ct, cy + 0.16 * st - 0.13], ri = [cx + 0.08 * ct, cy - 0.08 * st - 0.15];
        const reposo = [0.03, 0.78];
        brazo("d", reposo[0] + (rd[0] - reposo[0]) * e, reposo[1] + (rd[1] - reposo[1]) * e, th, 0, 0.12 * e - 0.05);
        brazo("i", reposo[0] + (ri[0] - reposo[0]) * e, reposo[1] + (ri[1] - reposo[1]) * e, th, 0, -0.12 * e + 0.05);
        pon("cabeza", [0, 0, 0.3 * q * e - 0.1 * (1 - q) * e]);
        pon("pierna_i", [0, 0, 0.14]); pon("pierna_d", [0, 0, -0.08]); pon("espinilla_i", [0, 0, -0.1]); pon("espinilla_d", [0, 0, -0.04]);
      } else if (nom === "sorber") {
        ve("vaso");
        const f = vel === null ? 0 : Math.min(1, Math.max(0, vel) / 0.5), s = paso(f), b = BRAZO * s;
        const per = 4 + 2 * h(i, 91), qq = fr(t / per + h(i, 92)) * per;
        const r = qq < 0.7 ? s3(qq / 0.7) : qq < 1.6 ? 1 : qq < 2.4 ? 1 - s3((qq - 1.6) / 0.8) : 0;
        pon("torso", [0, 0, 0.015 * respira]);
        brazo("d", 0.27 + (0.15 - 0.27) * r, 1.0 + (1.47 - 1.0) * r, 0, 0, -0.02 + 0.3 * r);
        G.antebrazo_d[0] = -0.55 * r;
        pon("brazo_i", [0.05, 0, 0.03 + b]); pon("antebrazo_i", [0, 0, 0.12]);
        pon("cabeza", [0, 0.15 * mira * (1 - r), 0.17 * r - 0.03]);
      } else if (nom === "sentado") {
        const sobreMochila = !!O.sobre_mochila, banco = O.banco !== false && !sobreMochila;
        if (banco) ve("banco");
        if (sobreMochila) ve("mochila_suelo");
        const dy = 0.47 - CADERA, th = -0.05 + 0.01 * respira;
        pon("cuerpo", [0, 0, 0, 0, dy, 0]);
        pon("torso", [0, 0, th]);
        pon("pierna_d", [-0.04, 0, Math.PI / 2]); pon("pierna_i", [0.04, 0, Math.PI / 2]);
        pon("espinilla_d", [0, 0, -Math.PI / 2 + 0.06]); pon("espinilla_i", [0, 0, -Math.PI / 2 - 0.04]);
        brazo("d", 0.3, 0.6, th, dy, -0.05); brazo("i", 0.26, 0.6, th, dy, 0.05);
        pon("cabeza", [0, 0.25 * mira, -0.05]);
      } else if (nom === "atender") {
        ve("delantal");
        const per = 2.6 + 0.9 * h(i, 95), w = TAU * (t / per + h(i, 96)), th = -0.07;
        pon("torso", [0, 0, th + 0.01 * respira]);
        brazo("d", 0.4 + 0.06 * Math.sin(w), 1.0 + 0.03 * Math.sin(2 * w), th, 0, 0.1);
        brazo("i", 0.36 + 0.025 * Math.sin(0.5 * w + 1), 0.98, th, 0, -0.1);
        pon("cabeza", [0, 0.12 * mira, -0.16 + 0.05 * Math.sin(0.5 * w)]);
      } else if (nom === "clasificar") {
        // de pie frente a la mesa (su altura: `mesa`, 0.85 m): inclinado, la cabeza hacia la mesa; cada mano barre el grano
        // hacia sí apoyada y vuelve adelante apenas levantada; la izquierda a media vuelta de la derecha
        const mesa = O.mesa || 0.85, per = O.periodo || 1.3 + 0.4 * h(i, 101), f0 = O.fase !== undefined ? O.fase : h(i, 102);
        const th = -0.36 + 0.012 * respira;
        pon("torso", [0, 0, th]);
        const mano = (s, ph, rx) => {
          const u = fr(t / per + f0 + ph);
          let x, y;
          if (u < 0.6) { x = 0.57 - 0.13 * s3(u / 0.6); y = mesa + 0.05; }
          else { const v = s3((u - 0.6) / 0.4); x = 0.44 + 0.13 * v; y = mesa + 0.05 + 0.05 * Math.sin(Math.PI * v); }
          brazo(s, x, y, th, 0, rx);
        };
        mano("d", 0, 0.16); mano("i", 0.5, -0.16);
        pon("cabeza", [0, 0.12 * Math.sin(TAU * (t / (3 * per) + f0)), -0.32]);
        pon("pierna_d", [-0.03, 0, -0.05]); pon("pierna_i", [0.03, 0, 0.04]);
        pon("espinilla_d", [0, 0, -0.04]); pon("espinilla_i", [0, 0, -0.06]);
      } else if (nom === "descargar") {
        // baja un costal de la plataforma de un camión: lo toma a la altura `alto` (1.3 m) sobre la orilla, que está a `alcance`
        // (0.75 m) de donde lo pusieron; se arrima, lo jala al hombro derecho, se da la vuelta, camina dos pasos, se agacha, lo
        // deja en el suelo, se da la vuelta y vuelve. Ciclo ~7 s (fases 0.1 · 0.28 · 0.36 · 0.56 · 0.7 · 0.77 · 0.96).
        // El costal es el `saco` (con `saco: false` no sale: lo dibuja la pieza). En el suelo queda quieto hasta 0.9 y se va.
        const per = O.periodo || 6.6 + 1.0 * h(i, 111), f0 = O.fase !== undefined ? O.fase : h(i, 112), f = fr(t / per + f0);
        const solo = O.saco !== false;
        // la pila (m281): cuántos costales ya quedaron (las veces que el ciclo pasó por 0.9 desde t = 0) y dónde cae el de
        // ahora; con `pila: 0` (o sin saco propio) el costal del suelo se encoge y se va, como antes
        const NP_ = solo ? Math.max(0, Math.min(NPILA, O.pila === undefined || O.pila === true ? NPILA : (+O.pila || 0))) : 0;
        const hechos = Math.max(0, Math.floor(t / per + f0 - 0.9) - Math.floor(f0 - 0.9));
        const enPila = Math.min(hechos, NP_), lugar = hechos < NP_ ? PILA[hechos] : null;
        const alto = O.alto || 1.3, AC = O.alcance || 0.75, X1 = Math.max(0, AC - 0.5), X2 = X1 - (O.trecho || 0.9);
        let X = X1, yaw = 0, q = 0, b = 0, e = 1, camina = 0, cae = -1;
        if (f < 0.1) { e = s3(f / 0.1); }
        else if (f < 0.28) { q = s3((f - 0.1) / 0.18); }
        else if (f < 0.36) { q = 1; yaw = Math.PI * s3((f - 0.28) / 0.08); camina = 0.35; }
        else if (f < 0.56) { q = 1; yaw = Math.PI; const w = (f - 0.36) / 0.2; X = X1 + (X2 - X1) * (0.15 * s3(w) + 0.85 * w); camina = 1; }
        else if (f < 0.66) { q = 1; yaw = Math.PI; X = X2; b = s3((f - 0.56) / 0.1); }
        else if (f < 0.7) { yaw = Math.PI; X = X2; b = 1 - 0.4 * s3((f - 0.66) / 0.04); cae = (f - 0.66) / 0.04; e = 1 - s3((f - 0.66) / 0.04); }
        else if (f < 0.77) { const w = s3((f - 0.7) / 0.07); yaw = Math.PI * (1 + w); X = X2; b = 0.6 * (1 - w); e = 0; camina = 0.35; }
        else if (f < 0.96) { const w = (f - 0.77) / 0.19; yaw = 0; X = X2 + (X1 - X2) * (0.85 * w + 0.15 * s3(w)); e = 0; camina = 1; }
        else { e = 0; }
        // agacharse sin hundir los pies: muslo a 0.6·b, rodilla a −1.2·b, la cadera baja lo que bajan las dos
        const dy = 0.88 * (Math.cos(0.6 * b) - 1), th = -0.5 * b - 0.12 * (1 - q) * e * (1 - b) + 0.04 * q * (1 - b);
        pon("cuerpo", [0, yaw, 0, X, dy, 0]);
        pon("torso", [0, 0, th]);
        const s = camina > 0 ? paso(camina, 0.9) : 0;
        if (b > 0) { G.pierna_d[2] += 0.6 * b; G.pierna_i[2] += 0.6 * b; G.espinilla_d[2] -= 1.2 * b; G.espinilla_i[2] -= 1.2 * b; }
        // el costal, en el marco del cuerpo: en la plataforma (q 0) → al hombro (q 1) → bajado al frente (b 1) → cae y queda
        const pl = [AC - X1 + 0.15, alto + 0.15, 0], hom = [0.0, 1.6, 0.27], bajo = [0.45, 0.62, 0];
        let cx, cy, cz, rz = 0, rx = 0;
        if (b > 0 || cae >= 0) {
          const bb = cae >= 0 ? 1 : b;
          cx = hom[0] + (bajo[0] - hom[0]) * bb; cy = hom[1] + (bajo[1] - hom[1]) * bb + 0.12 * Math.sin(Math.PI * bb); cz = hom[2] * (1 - bb);
          rx = 0.15 * (1 - bb);
        } else {
          cx = pl[0] + (hom[0] - pl[0]) * q; cy = pl[1] + (hom[1] - pl[1]) * q + 0.16 * Math.sin(Math.PI * q); cz = hom[2] * q * q; rx = 0.15 * q;
        }
        let ks = 1, ry = 0;
        const enSuelo = cae >= 0 || f >= 0.7;
        if (enSuelo) {
          // en el suelo, quieto en el mundo: dónde quedó (marco del padre) y de vuelta al marco del cuerpo que ya se mueve
          const L0 = lugar || [0, 0, 0], g = cae >= 0 ? Math.min(1, cae) : 1, py = 0.62 - (0.62 - 0.15 - L0[1]) * g * g;
          const wx = X2 - bajo[0] + L0[0] * g, wz = L0[2] * g, c = Math.cos(yaw), sn = Math.sin(yaw), ax = wx - X, az = wz;
          cx = ax * c - az * sn; cz = ax * sn + az * c; cy = py - dy; ry = Math.PI - yaw; rx = 0; rz = 0.12 * g;
          if (f >= 0.9) ks = lugar ? 0 : 1 - s3((f - 0.9) / 0.1);   // con lugar en la pila, la pila lo toma en 0.9
        }
        if (f < 0.05) ks = s3(f / 0.05);
        G.saco = [rx, ry, rz, cx - 0.38, cy - 1.2, cz, solo ? ks : 0];
        for (let k = 0; k < enPila; k++) { const L1_ = PILA[k]; G["pila" + k] = [0, 0.04 * (h(i * 7 + k, 113) - 0.5), 0, X2 - bajo[0] + L1_[0], L1_[1], L1_[2], 1]; }
        // las manos: a los costados del costal mientras lo jala; luego la derecha lo sostiene en el hombro; al bajar, las dos
        const reposo = [0.03, 0.8];
        const lerp2 = (A, B2, k) => [A[0] + (B2[0] - A[0]) * k, A[1] + (B2[1] - A[1]) * k];
        let md, mi, rxd = 0.1, rxi = -0.1;
        if (b > 0 || cae >= 0) {
          const bb = cae >= 0 ? 1 : b, P = [cx - 0.08, cy + 0.03];
          md = lerp2([0.22, 1.6], P, s3(Math.min(1, bb * 2))); mi = lerp2(lerp2(reposo, [0.1, 1.0], 0.0), P, s3(Math.min(1, bb * 1.6)));
          if (cae >= 0) { md = lerp2(md, reposo, e < 1 ? 1 - e : 0); mi = lerp2(mi, reposo, 1 - e); }
        } else if (f >= 0.7) {
          md = [reposo[0] - 0.1 * s, reposo[1]]; mi = [reposo[0] + 0.1 * s, reposo[1]];
        } else {
          const G0 = [pl[0] - 0.1, pl[1] - 0.03];
          const tomar = [cx - 0.1, cy - 0.03];
          const enS = q > 0 ? tomar : G0;
          md = q < 1 ? lerp2(lerp2(reposo, enS, e), [0.22, 1.6], s3(Math.max(0, (q - 0.5) / 0.5))) : [0.22, 1.6];
          mi = lerp2(lerp2(reposo, enS, e), [reposo[0] + 0.1 * s, reposo[1]], s3(Math.max(0, (q - 0.55) / 0.45)));
          if (q >= 1) rxd = 0.0;
        }
        brazo("d", md[0], md[1], th, dy, rxd); brazo("i", mi[0], mi[1], th, dy, rxi);
        pon("cabeza", [-0.22 * q * (1 - b), 0, (b > 0 ? -0.3 * b : 0.25 * (1 - q) * e - 0.05)]);
      } else if (nom === "pedalear") {
        // m353: sentada en el sillín de la bici (MAQ.BICI, objetos/bicicleta.js), inclinada al manubrio; los pies siguen los
        // pedales (IK de la pierna) y las ruedas y la biela giran con lo recorrido (est.dist; si no, vel × t, o 4 m/s)
        const BI = MAQ.BICI;
        if (BI) {
          for (const g of ["bici_cuadro", "bici_rueda_t", "bici_rueda_d", "bici_biela"]) ve(g);
          const d = BI.recorrido(t, E, 4) + 5 * h(i, 131), a = BI.giro(d), ph = a / BI.RELACION;
          G.bici_rueda_t[2] = a; G.bici_rueda_d[2] = a; G.bici_biela[2] = ph;
          const dx = BI.SILLIN[0] + 0.02, dy = BI.SILLIN[1] + 0.025 - (CADERA - 0.1), th = -0.55 + 0.015 * Math.sin(2 * ph);
          pon("cuerpo", [0, 0, 0, dx, dy, 0]);
          pon("torso", [0, 0, th]);
          for (const [sd, q] of [["d", ph], ["i", ph + Math.PI]]) {
            const [aa, bb] = ikPierna(BI.BB[0] + BI.BIELA * Math.cos(q), BI.BB[1] + BI.BIELA * Math.sin(q) + 0.012, dx, dy);
            pon("pierna_" + sd, [sd === "d" ? -0.02 : 0.02, 0, aa]); pon("espinilla_" + sd, [0, 0, bb]);
          }
          brazo("d", BI.MANUBRIO[0] - dx, BI.MANUBRIO[1] + 0.02, th, dy, 0.02); brazo("i", BI.MANUBRIO[0] - dx, BI.MANUBRIO[1] + 0.02, th, dy, -0.02);
          pon("cabeza", [0, 0.1 * mira, 0.38]);
        }
      } else if (nom === "patinar") {
        // m353: en patines en línea: agachada, una pierna se desliza doblada mientras la otra empuja hacia el costado y atrás;
        // los brazos van y vienen y el torso gira con la zancada. Paso ligado a lo recorrido (est.dist) o por reloj (1.4 s)
        ve("patin_d"); ve("patin_i");
        const f = vel === null ? 1 : Math.min(1, Math.max(0, vel) / 1.5), dist = typeof E.dist === "number" ? E.dist : null;
        const w = TAU * (dist !== null ? dist / ZPATIN + h(i, 141) : t / (1.3 + 0.2 * h(i, 142)) + h(i, 141)), sw = Math.sin(w);
        const pierna = (sd, p) => { const a = 0.38 - 0.5 * p, b = -0.7 + 0.6 * p, rx = (sd === "d" ? -1 : 1) * (0.05 + 0.27 * p);
          pon("pierna_" + sd, [rx, 0, a]); pon("espinilla_" + sd, [0, 0, b]);
          return (( CADERA - RODILLA) * Math.cos(a) + RODILLA * Math.cos(a + b)) * Math.cos(rx); };
        const hd = pierna("d", f * Math.max(0, sw)), hi = pierna("i", f * Math.max(0, -sw));
        const dy = Math.max(hd, hi) + SK - CADERA, th = -0.42 + 0.03 * Math.sin(2 * w);
        pon("cuerpo", [0, 0, 0, 0, dy, 0]);
        pon("torso", [0, 0.12 * f * sw, th]);
        pon("brazo_d", [-0.12, 0, -0.55 * f * sw]); pon("brazo_i", [0.12, 0, 0.55 * f * sw]);
        pon("antebrazo_d", [0, 0, 0.35]); pon("antebrazo_i", [0, 0, 0.35]);
        pon("cabeza", [0, -0.1 * f * sw, 0.32]);
      } else if (nom === "sentado_sorber") {
        // sentado como `sentado` (con su banco salvo `banco: false`) frente a una mesa de altura `mesa` (0.74 m): la taza en la
        // mesa a `tazax` (0.5 m) al frente; cada 4–6 s la sube a la boca (0.8 s), sorbe (1.1 s) y la baja (0.8 s)
        const banco = O.banco !== false;
        if (banco) ve("banco");
        if (O.taza !== false) ve("taza");
        const mesa = O.mesa || 0.74, TX = O.tazax || 0.5;
        const per = O.periodo || 4 + 2 * h(i, 121), r = sorbo(fr(t / per + (O.fase !== undefined ? O.fase : h(i, 122))) * per);
        const dy = 0.47 - CADERA, th = -0.09 + 0.04 * r + 0.01 * respira;
        pon("cuerpo", [0, 0, 0, 0, dy, 0]);
        pon("torso", [0, 0, th]);
        pon("pierna_d", [-0.04, 0, Math.PI / 2]); pon("pierna_i", [0.04, 0, Math.PI / 2]);
        pon("espinilla_d", [0, 0, -Math.PI / 2 + 0.06]); pon("espinilla_i", [0, 0, -Math.PI / 2 - 0.04]);
        // en la mesa: el brazo gira hacia adentro (ry) para dejar la taza al centro; en la boca, el antebrazo cruza (rx)
        const sx = -LT * Math.sin(th), dz = HZ - 0.0, rr = Math.hypot(TX - sx, dz), yaw0 = Math.atan2(dz, TX - sx);
        const mesaM = [sx + rr - 0.08, mesa + 0.05], boca = [0.12, 1.47 - 0.41];
        const tx = mesaM[0] + (boca[0] - mesaM[0]) * r, ty = mesaM[1] + (boca[1] - mesaM[1]) * r + 0.06 * Math.sin(Math.PI * r);
        const [a, e2] = ik(tx, ty, th, dy);
        const ry = yaw0 * (1 - r);
        pon("brazo_d", [0.28 * r, ry, a]); pon("antebrazo_d", [-0.55 * r, 0, e2]);
        // la taza derecha contra el giro del brazo y, en la boca, inclinada hacia la cara
        G.taza = [0.5 * r, 0, -(a + e2 + th) + 0.55 * r, 0, 0, 0, O.taza !== false ? 1 : 0];
        brazo("i", 0.3, 0.6, th, dy, 0.05);
        pon("cabeza", [0, 0.2 * mira * (1 - r), -0.12 * (1 - r) + 0.12 * r]);
      } else if (nom === "empujar_vara") {
        // m404: el balsero. La vara cuelga de la mano de arriba (P) con ángulo a (0 = vertical; + = la punta hacia adelante).
        // Ciclo (`periodo`, ~3.4 s): la hinca adelante (0–0.15), la empuja hacia atrás mientras las manos bajan por ella y el
        // torso se dobla (0.15–0.78), la saca del agua y la lleva otra vez adelante (0.78–1)
        ve("vara");
        const per = O.periodo || 3.2 + 0.5 * h(i, 151), u = fr(t / per + (O.fase !== undefined ? O.fase : h(i, 152)));
        let a, px, py, sube = 0, th;
        if (u < 0.15) { const w = s3(u / 0.15); a = -0.1 + 0.4 * w; px = 0.12 + 0.2 * w; py = 1.62 - 0.04 * w; sube = 0.35 * (1 - w); th = -0.12 - 0.05 * w; }
        else if (u < 0.78) { const w = s3((u - 0.15) / 0.63); a = 0.3 - 0.85 * w; px = 0.32 - 0.36 * w; py = 1.58 - 0.5 * w; th = -0.17 - 0.33 * w; }
        else { const w = s3((u - 0.78) / 0.22); a = -0.55 + 0.45 * w; px = -0.04 + 0.16 * w; py = 1.08 + 0.54 * w; sube = 0.35 * Math.sin(Math.PI * Math.min(1, w * 1.4)); th = -0.5 + 0.38 * w; }
        const sa = Math.sin(a), ca = Math.cos(a), dvx = sa, dvy = -ca;          // hacia la punta (abajo)
        G.vara = [0, 0, a, px + 0.12, py + sube, 0.3, 1];          // a la derecha del cuerpo (no lo atraviesa)
        pon("torso", [0, 0, th]);
        brazo("d", px + 0.12, py + sube, th, 0, -0.06);
        brazo("i", px + 0.12 + 0.55 * dvx, py + sube + 0.55 * dvy, th, 0, -0.55);
        pon("cabeza", [0, 0.1 * mira, -0.1 + 0.15 * th]);
        pon("pierna_d", [-0.05, 0, 0.22]); pon("pierna_i", [0.05, 0, -0.18]);
        pon("espinilla_d", [0, 0, -0.28 + 0.2 * th]); pon("espinilla_i", [0, 0, -0.06]);
      } else if (nom === "hachar") {
        // m418: alza el hacha por encima de la cabeza (0–0.5), la deja caer de golpe sobre el trozo (0.5–0.6), queda clavada
        // un instante (0.6–0.78) y la suelta para la siguiente (0.78–1). El cabo en la mano izquierda, la derecha más arriba
        ve("hacha"); if (O.tronco !== false) ve("tronco");
        const per = O.periodo || 1.6 + 0.4 * h(i, 161), u = fr(t / per + (O.fase !== undefined ? O.fase : h(i, 162)));
        let k;   // 0 = el golpe (la cabeza en el trozo), 1 = arriba
        if (u < 0.5) k = s3(u / 0.5);
        else if (u < 0.6) { const w = (u - 0.5) / 0.1; k = 1 - w * w; }
        else if (u < 0.78) k = 0;
        else k = 0.18 * s3((u - 0.78) / 0.22);
        const golpe = u >= 0.6 && u < 0.66 ? Math.sin(Math.PI * (u - 0.6) / 0.06) : 0;
        const hx = 0.42 + (0.02 - 0.42) * k, hy = 0.72 + (1.9 - 0.72) * k + 0.02 * golpe, a = -0.44 + (2.25 + 0.44) * k;
        const ca = Math.cos(a), sa = Math.sin(a), th = -0.5 + 0.58 * k - 0.04 * golpe;
        G.hacha = [0, 0, a, hx, hy, 0.02, 1];
        pon("torso", [0, 0, th]);
        brazo("i", hx, hy, th, 0, -0.2);
        brazo("d", hx + 0.28 * ca, hy + 0.28 * sa, th, 0, 0.12);
        pon("cabeza", [0, 0, -0.35 + 0.45 * k]);
        const fl = 1 - k;                                                      // las rodillas se doblan en el golpe
        pon("pierna_d", [-0.14, 0, 0.12 + 0.18 * fl]); pon("pierna_i", [0.14, 0, -0.1 + 0.12 * fl]);
        pon("espinilla_d", [0, 0, -0.1 - 0.3 * fl]); pon("espinilla_i", [0, 0, -0.08 - 0.22 * fl]);
        const dy = -0.06 * fl;
        pon("cuerpo", [0, 0, 0, 0, dy, 0]);
      } else if (nom === "empujar") {
        // m418: inclinada hacia adelante, las dos manos al frente a la altura `alto` (1.1 m) contra lo que empuja; si avanza,
        // pasos cortos y cargados; quieta, hace fuerza (el torso tiembla apenas y las piernas se afirman atrás)
        const alto = O.alto || 1.1, f = vel === null ? 0 : Math.min(1, Math.max(0, vel) / 0.8);
        const fuerza = 0.5 + 0.5 * Math.sin(TAU * (t / (1.7 + 0.4 * h(i, 171)) + h(i, 172)));
        const th = -0.5 - 0.06 * fuerza;
        pon("torso", [0, 0, th]);
        const s = paso(f, 0.7);
        G.pierna_d[2] += 0.22; G.pierna_i[2] -= 0.4; G.espinilla_d[2] -= 0.35; G.espinilla_i[2] -= 0.05;
        const sx = -LT * Math.sin(th), hx = sx + 0.48 + 0.02 * fuerza;
        brazo("d", hx + 0.03 * s, alto, th, -0.04, 0.08); brazo("i", hx - 0.03 * s, alto, th, -0.04, -0.08);
        pon("cuerpo", [0, 0, 0, 0, -0.04, 0]);
        pon("cabeza", [0, 0, 0.42]);
      } else if (nom === "hablar" || nom === "gesticular") {
        // m418: de pie, la mano derecha marca lo que dice (va de un punto a otro frente al pecho, un golpe por frase corta);
        // gesticular: más amplio, más seguido y con las dos manos; la cabeza asiente y mira a quien escucha
        const g = nom === "gesticular", per = O.periodo || (g ? 0.9 : 1.3) + 0.4 * h(i, 181), q = t / per + h(i, 182), n = Math.floor(q), w = s3(fr(q) / 0.45);
        const pt = (m, k) => [0.2 + (g ? 0.2 : 0.12) * ctx.hash(i * 97 + m, 183 + k), 0.98 + (g ? 0.42 : 0.22) * ctx.hash(i * 97 + m, 185 + k)];
        const A = pt(n, 0), Bp = pt(n + 1, 0), th = -0.03 + 0.012 * respira;
        pon("torso", [0, 0.06 * Math.sin(TAU * q / 3), th]);
        brazo("d", A[0] + (Bp[0] - A[0]) * w, A[1] + (Bp[1] - A[1]) * w, th, 0, 0.1 + 0.15 * ctx.hash(i * 97 + n, 187));
        if (g) { const C = pt(n + 3, 1), D = pt(n + 4, 1); brazo("i", C[0] + (D[0] - C[0]) * w, C[1] + (D[1] - C[1]) * w, th, 0, -0.1 - 0.15 * ctx.hash(i * 97 + n, 188)); }
        else { pon("brazo_i", [0.06, 0, 0.03 + 0.015 * respira]); pon("antebrazo_i", [0, 0, 0.1]); }
        pon("cabeza", [0, 0.25 * mira, -0.05 + 0.06 * Math.sin(TAU * q * 2)]);
        pon("pierna_d", [-0.04, 0, 0]); pon("pierna_i", [0.04, 0, 0]);
      } else if (nom === "sentado_escribir") {
        // m418: sentada (con su banco salvo `banco: false`) frente a una mesa de altura `mesa` (0.74 m); la hoja en la mesa,
        // la mano derecha escribe un renglón (va y viene corto) y salta al siguiente; la izquierda sostiene la hoja
        if (O.banco !== false) ve("banco");
        if (O.papel !== false) ve("papel");
        ve("lapiz");
        const mesa = O.mesa || 0.74, per = O.periodo || 2.6 + 0.8 * h(i, 191), q = t / per + h(i, 192), u = fr(q);
        const dy = 0.47 - CADERA, th = -0.26 + 0.01 * respira;
        pon("cuerpo", [0, 0, 0, 0, dy, 0]);
        pon("torso", [0, 0, th]);
        pon("pierna_d", [-0.04, 0, Math.PI / 2]); pon("pierna_i", [0.04, 0, Math.PI / 2]);
        pon("espinilla_d", [0, 0, -Math.PI / 2 + 0.06]); pon("espinilla_i", [0, 0, -Math.PI / 2 - 0.04]);
        G.papel = [0, 0.18, 0, 0.5, mesa + 0.002, 0.04, O.papel !== false ? 1 : 0];
        const renglon = u < 0.85 ? u / 0.85 : 1 - s3((u - 0.85) / 0.15), garabato = 0.012 * Math.sin(TAU * t * 3.1 + i) * (u < 0.85 ? 1 : 0);
        const levanta = u >= 0.85 ? 0.03 * Math.sin(Math.PI * (u - 0.85) / 0.15) : 0;
        brazo("d", 0.46 + 0.1 * renglon + garabato, mesa + 0.1 + levanta, th, dy, 0.22);
        brazo("i", 0.5, mesa + 0.08, th, dy, -0.28);
        pon("cabeza", [0, 0.08 * Math.sin(TAU * renglon * 0.5), -0.42]);
      }
      else if (nom === "acostado") {
        // m481: boca arriba. El cuerpo gira 90° sobre z (la cabeza queda hacia −x, el pecho hacia arriba), se centra en su
        // lugar (los pies en +0.86 m, la cabeza en −0.87 m) y la espalda descansa en el suelo o en lo que la sostiene (`sobre`)
        const sobre = typeof O.sobre === "number" ? O.sobre : 0, r = 0.008 * respira;
        pon("cuerpo", [0, 0, Math.PI / 2, 0.86, 0.145 + sobre, 0]);
        pon("torso", [0, 0, r]);
        pon("cabeza", [0, 0.18 * mira, 0.1]);
        pon("brazo_d", [-0.16, 0, 0.05 + r]); pon("brazo_i", [0.16, 0, 0.05 + r]);
        pon("antebrazo_d", [0, 0, 0.14]); pon("antebrazo_i", [0, 0, 0.1]);
        pon("pierna_d", [-0.06, 0, 0.1]); pon("pierna_i", [0.07, 0, 0.03]);
        pon("espinilla_d", [0, 0, -0.2]); pon("espinilla_i", [0, 0, -0.06]);
      } else if (nom === "cuclillas") {
        // m481: en cuclillas. La cadera baja a 0.25 m, los pies quedan en el suelo un poco adelante (IK de la pierna: las
        // rodillas suben por encima de la cadera y se abren), el torso se va hacia adelante y las manos trabajan al frente
        const dy = 0.25 - CADERA, th = -0.42 + 0.012 * respira, quieto = +O.quieto > 0;
        const alto = typeof O.alto === "number" && O.alto > 0 ? O.alto : 0.4;
        const per = O.periodo || 1.7 + 0.5 * h(i, 201), w = TAU * (t / per + (O.fase || h(i, 202)));
        pon("cuerpo", [0, 0, 0, 0, dy, 0]);
        pon("torso", [0, 0, th]);
        const pd = ikPierna(0.13, 0, 0, dy), pi = ikPierna(0.1, 0, 0, dy);
        pon("pierna_d", [-0.3, 0, pd[0]]); pon("espinilla_d", [0.28, 0, pd[1]]);
        pon("pierna_i", [0.3, 0, pi[0]]); pon("espinilla_i", [-0.28, 0, pi[1]]);
        if (quieto) { brazo("d", 0.4, 0.44, th, dy, -0.12); brazo("i", 0.38, 0.44, th, dy, 0.12); }
        else {
          // las manos van y vienen cortas, alternadas (soban, acomodan, atizan): ilustra, no afirma un oficio
          brazo("d", 0.5 + 0.045 * Math.sin(w), alto + 0.03 * Math.cos(w), th, dy, 0.1);
          brazo("i", 0.48 - 0.04 * Math.sin(w + 0.9), alto + 0.02 + 0.025 * Math.cos(w + 0.9), th, dy, -0.1);
        }
        pon("cabeza", [0, 0.14 * mira, quieto ? -0.05 : -0.3]);
      }
      else if (nom === "agarrado") {
        // m849: en la escalerilla. Los pies en el peldaño (el origen), un poco hacia ella; la cadera baja y se aparta (las
        // rodillas doblan hacia la escalerilla), el torso casi derecho y apenas echado atrás, colgado de las manos; las dos
        // manos en los rieles (la derecha más alta, o la izquierda según la instancia). El traqueteo: un vaivén corto (0.6–0.9 s)
        // y otro lento (2.6–3.6 s) que mueven al cuerpo de lado y lo despegan apenas; desfasados por instancia.
        const AL = typeof O.alcance === "number" && O.alcance > 0 ? O.alcance : 0.32, alto = typeof O.alto === "number" && O.alto > 0 ? O.alto : 1.8;
        const tq = Math.sin(TAU * (t / (0.6 + 0.3 * h(i, 211)) + h(i, 212))), lento = Math.sin(TAU * (t / (2.6 + h(i, 213)) + h(i, 214)));
        const dx = -0.02 - 0.02 * (0.5 + 0.5 * lento), dy = -0.025 + 0.008 * tq, th = 0.03 + 0.025 * lento + 0.008 * tq;
        pon("cuerpo", [0.025 * lento + 0.008 * tq, 0, 0, dx, dy, 0]);
        pon("torso", [0, 0.04 * lento, th]);
        const fx = AL - 0.24;
        const pd = ikPierna(fx, 0, dx, dy), pi = ikPierna(fx - 0.02, 0, dx, dy);
        pon("pierna_d", [-0.03, 0, pd[0]]); pon("espinilla_d", [0, 0, pd[1]]);
        pon("pierna_i", [0.03, 0, pi[0]]); pon("espinilla_i", [0, 0, pi[1]]);
        const arriba = h(i, 215) < 0.5 ? "d" : "i", abajo = arriba === "d" ? "i" : "d";
        brazo(arriba, AL - 0.02, alto, th, dy, arriba === "d" ? 0.12 : -0.12);
        brazo(abajo, AL - 0.02, alto - 0.3, th, dy, abajo === "d" ? 0.1 : -0.1);
        pon("cabeza", [0, 0.45 * mira, -0.08 + 0.04 * lento]);
      }
      if (O.mochila && !(nom === "sentado" && O.sobre_mochila)) G.mochila[6] = 1;   // m404: la mochila, en cualquier pose (m849: menos si es el asiento)
      if (of2(ctx)) oficio2(G, i, ctx, nom);   // m601: silueta y estatura
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
