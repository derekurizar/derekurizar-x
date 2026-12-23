// Pieza «plataformapirodrones» (ficha: plataformapirodrones.json; reglas: scripts/maqueta_tipos/plataformapirodrones.py):
// el sitio de lanzamiento GENÉRICO de un show de pirodrones, como escenario. Centrada en `lugar` (el centro de la
// plataforma) y orientada por `rumbo` (u: de la mesa de control hacia la plataforma; v: a su izquierda). Metros × `tamano`.
// - Lo verificado (referencia visual del brief): un pirodron es un dron ligero, resistente al fuego, coordinado por software,
//   que además de iluminar lleva un módulo de fuegos que se enciende a distancia; dos operadores frente a una computadora;
//   una cuadrilla dedicada al lanzamiento y al manejo de los drones; los drones parten del suelo desde un orden previo y
//   suben; de noche.
// - Lo genérico (ESQUEMA, sin afirmar): la plataforma, las filas, cuántos por fila, la carpa, la mesa, la forma del dron, el
//   lugar y la forma del módulo de fuegos (aquí, un cartucho bajo el cuerpo), las cajas de transporte, el generador y el
//   pasto con sus líneas de cancha. La cuadrilla REVISA los drones (se agacha junto a cada uno y su luz se enciende): no se
//   muestra que los coloque a mano. Al despegar, cada dron sale a su tiempo (nunca en bloque).
// Lo que se mueve (puro de t, «la fase manda»): «colocar» (0–1: la cuadrilla llega por los pasillos, revisa dron por dron y
// vuelve a su línea), «despegar» (0–1: las hélices arrancan y cada dron sube, escalonado, hasta `alto_m`), «ceder» (> 0: los
// drones en el aire se dejan de dibujar aquí, para que un evento los lleve), «fuegos» (0–1: chispas del módulo de los drones
// en el aire). Siempre: los operadores teclean, la gente en reposo habla, los drones en el aire se mecen.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const MESA_DU = 8.0, U_DESCANSO = 2.4, TARIMA = 0.025;
  // la mesa, hacia afuera del centro de la carpa; los operadores, del lado de la plataforma (la misma traza en el .py)
  const MESA_OFF = -0.75, OP_DU = 0.07;
  // operadores_lado «camara» (defecto): la mesa hacia el centro de la carpa y los operadores del lado de afuera, de espaldas a
  // la cámara típica (azimut = rumbo − 90), cada uno frente a SU monitor encendido, que la cámara ve por encima de sus hombros
  const MESA_OFF_C = -0.1, OP_DU_C = -0.92, VOP_C = 0.6, VMON_C = 0.33;
  const ladoOp = (p) => (p.operadores_lado === "plataforma" ? "plataforma" : "camara");
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const c01 = (x) => Math.min(1, Math.max(0, x));
  const fr = (x) => x - Math.floor(x);
  const entraSale = (u) => { u = c01(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  // la traza (la misma en plataformapirodrones.py)
  const medidas = (p) => {
    const paso = (p.paso_m || 2) * Math.max(1, (p.tamano_dron || 1.4) / 1.4);
    const LU = (p.filas - 1) / 2 * paso + 1.4, LV = (p.por_fila - 1) / 2 * paso + 1.4;
    const R = Math.max(LU + MESA_DU + 9, LV + 10, Math.hypot(LU, LV) + 5, 30);
    return { paso, LU, LV, R };
  };
  // cuándo sale el dron de la fila f (0 = la más cercana a la mesa), columna c: escalonado por fila con un poco de azar
  const SALIDA = 0.42;
  const retardo = (f, c, F, P, h) => SALIDA * (0.55 * (F > 1 ? f / (F - 1) : 0) + 0.45 * h);

  MAQ.PLATAFORMAPIRODRONES = MAQ.PLATAFORMAPIRODRONES || { piezas: {} };
  MAQ.PLATAFORMAPIRODRONES.medidas = medidas;
  MAQ.PLATAFORMAPIRODRONES.SALIDA = SALIDA;

  MAQ.PIEZAS.plataformapirodrones = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.0 : 0.82);
      const cPasto2 = cPasto.clone().multiplyScalar(0.9).lerp(tonos.campo2, 0.15);
      const cTierra = lin(COL.tierra_media).lerp(cPasto, 0.4).multiplyScalar(oscuro ? 1 : 0.8);
      const cRaya = lin(COL.luz).lerp(cPasto, 0.35);
      const cTarima = tonos.asfalto.clone().lerp(tonos.linea, 0.35).multiplyScalar(oscuro ? 1.1 : 0.7);
      const cPad = cTarima.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(1.15);
      const cPadBorde = cTarima.clone().lerp(tonos.muro, 0.4);
      const cCuerpo = tonos.linea.clone().lerp(tonos.pavimento, 0.32).multiplyScalar(oscuro ? 1.25 : 0.9);
      const cTapa = cCuerpo.clone().lerp(tonos.muro, 0.35);
      const cBrazo = tonos.linea.clone().lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.2 : 0.8);
      const cMotor = tonos.linea.clone().multiplyScalar(oscuro ? 1.3 : 0.7);
      const cGuarda = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cAspa = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.75);
      const cModulo = tonos.mal.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cBoquilla = tonos.pavimento.clone().lerp(tonos.linea, 0.3);
      const cLedOff = tonos.linea.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.8);
      const cLed = lin(COL.luces);
      const cTela = tonos.muro.clone().lerp(tonos.secundario, 0.25).multiplyScalar(oscuro ? 0.95 : 1.0);
      const cTela2 = cTela.clone().multiplyScalar(0.86);
      const cMetal = tonos.pavimento.clone().lerp(tonos.linea, 0.35);
      const cMesa = tonos.muro.clone().lerp(tonos.pavimento, 0.25).multiplyScalar(1.05);
      const cSilla = tonos.linea.clone().lerp(tonos.pavimento, 0.25).multiplyScalar(0.9);
      const cCaso = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 1.15 : 0.6);
      const cCasoB = cCaso.clone().lerp(tonos.pavimento, 0.3);
      const cGen = tonos.secundario.clone().lerp(tonos.linea, 0.45).multiplyScalar(0.9);
      const cCable = tonos.linea.clone().multiplyScalar(0.5);
      const cLaptop = tonos.linea.clone().lerp(tonos.pavimento, 0.2).multiplyScalar(0.85);
      const cPantalla = lin(COL.luces).lerp(tonos.agua, 0.55);
      const cTronco = tonos.linea.clone().lerp(lin(COL.tierra_media), 0.4).lerp(tonos.muro, 0.15);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.05 : 0.68);
      const UP = [0, 1, 0], DOWN = [0, -1, 0];

      // ---- caras con la luz horneada (4 puntos; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      // un polígono convexo en abanico (tapas)
      const poli = (acc, P, col, ref) => { for (let i = 1; i + 1 < P.length; i++) cara(acc, [P[0], P[i], P[i + 1], P[i + 1]], col, ref); };
      const tubo = (acc, A, B, r, seg, col, r2, tapas) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        const rb = r2 === undefined ? r : r2;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
        }
        if (tapas) {
          const ca = [], cb = [];
          for (let i = 0; i < seg; i++) { ca.push(S(A, o(TAU * i / seg, r))); cb.push(S(B, o(TAU * i / seg, rb))); }
          poli(acc, ca, col.clone().multiplyScalar(0.9), a.map((x) => -x));
          poli(acc, cb, col.clone().multiplyScalar(1.08), a);
        }
      };
      const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), cc = new THREE.Color();
        for (let i = 0; i < tri.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = tri[i + j] * rx, y = tri[i + j + 1] * ry, z = tri[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1;
          cc.copy(col).multiplyScalar(plana + (1 - plana) * sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(cc.r, cc.g, cc.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      // una barra de sección rectangular entre A y B (coordenadas three), ancho w y alto h; con sus seis caras
      const barra = (acc, A, B, w, h, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let n = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const nl = Math.hypot(...n) || 1; n = n.map((x) => x / nl);
        const b = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]];
        const Q = (P, s, t) => [P[0] + n[0] * s * w / 2 + b[0] * t * h / 2, P[1] + n[1] * s * w / 2 + b[1] * t * h / 2, P[2] + n[2] * s * w / 2 + b[2] * t * h / 2];
        cara(acc, [Q(A, 1, -1), Q(B, 1, -1), Q(B, 1, 1), Q(A, 1, 1)], col, n);
        cara(acc, [Q(A, -1, -1), Q(B, -1, -1), Q(B, -1, 1), Q(A, -1, 1)], col, n.map((x) => -x));
        cara(acc, [Q(A, -1, 1), Q(B, -1, 1), Q(B, 1, 1), Q(A, 1, 1)], col.clone().multiplyScalar(1.05), b);
        cara(acc, [Q(A, -1, -1), Q(B, -1, -1), Q(B, 1, -1), Q(A, 1, -1)], col.clone().multiplyScalar(0.9), b.map((x) => -x));
        cara(acc, [Q(A, -1, -1), Q(A, 1, -1), Q(A, 1, 1), Q(A, -1, 1)], col, a.map((x) => -x));
        cara(acc, [Q(B, -1, -1), Q(B, 1, -1), Q(B, 1, 1), Q(B, -1, 1)], col, a);
      };

      // ================= EL DRON (plantilla en metros, ejes del dron: x adelante, y arriba, z a un lado)
      // genérico: cuerpo octagonal, cuatro brazos en X, motores, hélices con su guarda, patas, la luz de abajo y la de arriba,
      // y el módulo de fuegos (un cartucho bajo el cuerpo con su boquilla: lugar y forma genéricos)
      const tpl = { pos: [], col: [], idx: [] }, tHub = [], tLed = [];
      const HUBS = [];
      const marca = (desde, hub, led) => { const n = tpl.pos.length / 3; for (let i = desde; i < n; i++) { tHub[i] = hub; tLed[i] = led; } };
      {
        const T = tpl, V = (x, y, z) => [x, y, z];
        let d0 = 0;
        // el cuerpo: prisma octagonal con su tapa en pendiente y su fondo
        const N8 = 8, R0 = 0.085, Y0c = 0.09, Y1c = 0.135, R1 = 0.06, Y2c = 0.155;
        const oc = (r, y, k) => { const a = TAU * (k + 0.5) / N8; return V(Math.cos(a) * r, y, Math.sin(a) * r); };
        for (let k = 0; k < N8; k++) {
          const am = TAU * (k + 1) / N8, ref = [Math.cos(am), 0, Math.sin(am)];
          cara(T, [oc(R0, Y0c, k), oc(R0, Y0c, k + 1), oc(R0, Y1c, k + 1), oc(R0, Y1c, k)], cCuerpo.clone().multiplyScalar(k % 2 ? 0.94 : 1), ref);
          cara(T, [oc(R0, Y1c, k), oc(R0, Y1c, k + 1), oc(R1, Y2c, k + 1), oc(R1, Y2c, k)], cTapa, [ref[0], 0.8, ref[2]]);
          // la junta entre el cuerpo y la tapa
          cara(T, [oc(R0 + 0.003, Y1c - 0.004, k), oc(R0 + 0.003, Y1c - 0.004, k + 1), oc(R0 + 0.003, Y1c + 0.001, k + 1), oc(R0 + 0.003, Y1c + 0.001, k)], cMotor, ref);
        }
        const top = [], bot = [];
        for (let k = 0; k < N8; k++) { top.push(oc(R1, Y2c, k)); bot.push(oc(R0, Y0c, k)); }
        poli(T, top, cTapa.clone().multiplyScalar(1.05), UP);
        poli(T, bot, cCuerpo.clone().multiplyScalar(0.8), DOWN);
        // los brazos en X y los motores con su guarda; las hélices (cada una con su eje: tHub)
        const RB = 0.2, RG = 0.135;
        for (let k = 0; k < 4; k++) {
          const a = TAU * (k + 0.5) / 4, cx = Math.cos(a), cz = Math.sin(a), H = [cx * RB, 0, cz * RB];
          HUBS.push([H[0], H[2], k % 2 ? 1 : -1]);
          barra(T, V(cx * 0.05, 0.12, cz * 0.05), V(cx * (RB - 0.01), 0.12, cz * (RB - 0.01)), 0.026, 0.018, cBrazo);
          tubo(T, V(H[0], 0.104, H[2]), V(H[0], 0.152, H[2]), 0.027, 12, cMotor, 0.024, true);
          // la guarda: un aro (cara de afuera, de adentro y canto) y dos puntales
          const NG = 18, gy0 = 0.13, gy1 = 0.147;
          for (let j = 0; j < NG; j++) {
            const b0 = TAU * j / NG, b1 = TAU * (j + 1) / NG;
            const P = (b, r, y) => V(H[0] + Math.cos(b) * r, y, H[2] + Math.sin(b) * r), bm = (b0 + b1) / 2, ref = [Math.cos(bm), 0, Math.sin(bm)];
            cara(T, [P(b0, RG, gy0), P(b1, RG, gy0), P(b1, RG, gy1), P(b0, RG, gy1)], cGuarda, ref);
            cara(T, [P(b0, RG - 0.008, gy0), P(b1, RG - 0.008, gy0), P(b1, RG - 0.008, gy1), P(b0, RG - 0.008, gy1)], cGuarda.clone().multiplyScalar(0.85), ref.map((x) => -x));
            cara(T, [P(b0, RG - 0.008, gy1), P(b1, RG - 0.008, gy1), P(b1, RG, gy1), P(b0, RG, gy1)], cGuarda.clone().multiplyScalar(1.1), UP);
            cara(T, [P(b0, RG - 0.008, gy0), P(b1, RG - 0.008, gy0), P(b1, RG, gy0), P(b0, RG, gy0)], cGuarda.clone().multiplyScalar(0.75), DOWN);
          }
          for (const db of [0, Math.PI / 2, -Math.PI / 2]) {
            const b = a + db, E = V(H[0] + Math.cos(b) * (RG - 0.006), 0.138, H[2] + Math.sin(b) * (RG - 0.006));
            barra(T, V(H[0] + Math.cos(b) * 0.026, 0.135, H[2] + Math.sin(b) * 0.026), E, 0.01, 0.008, cGuarda.clone().multiplyScalar(0.9));
          }
          // la hélice (gira con tHub = k + 1): dos palas con su ángulo y el buje
          d0 = T.pos.length / 3;
          for (const s of [1, -1]) {
            const pa = (f, w, y) => V(H[0] + s * f, y, H[2] + s * w);
            cara(T, [pa(0.012, -0.011, 0.157), pa(0.118, -0.008, 0.159), pa(0.118, 0.008, 0.155), pa(0.012, 0.011, 0.153)], cAspa, UP);
            cara(T, [pa(0.012, -0.011, 0.153), pa(0.118, -0.008, 0.155), pa(0.118, 0.008, 0.151), pa(0.012, 0.011, 0.149)], cAspa.clone().multiplyScalar(0.8), DOWN);
          }
          tubo(T, V(H[0], 0.15, H[2]), V(H[0], 0.163, H[2]), 0.012, 10, cMotor.clone().multiplyScalar(1.2), 0.009, true);
          marca(d0, k + 1, 0);
        }
        // las patas
        for (let k = 0; k < 4; k++) {
          const a = TAU * k / 4 + 0.2, cx = Math.cos(a), cz = Math.sin(a);
          tubo(T, V(cx * 0.055, Y0c + 0.004, cz * 0.055), V(cx * 0.075, 0.006, cz * 0.075), 0.006, 6, cBrazo);
          gema(T, ico, V(cx * 0.075, 0.006, cz * 0.075), 0.011, 0.006, 0.011, 0, cMotor, 0.4);
        }
        // el módulo de fuegos (genérico): soporte, cartucho con su anillo y boquilla hacia abajo
        barra(T, V(-0.035, Y0c, 0), V(-0.035, 0.074, 0), 0.03, 0.012, cBrazo);
        tubo(T, V(-0.035, 0.074, 0), V(-0.035, 0.022, 0), 0.025, 12, cModulo, 0.025, true);
        tubo(T, V(-0.035, 0.058, 0), V(-0.035, 0.052, 0), 0.0275, 12, cBoquilla);
        tubo(T, V(-0.035, 0.022, 0), V(-0.035, 0.008, 0), 0.014, 10, cBoquilla, 0.019, true);
        // las luces: abajo (la grande) y arriba (chica)
        d0 = T.pos.length / 3;
        gema(T, ico1, V(0.04, 0.07, 0), noche ? 0.042 : 0.032, noche ? 0.032 : 0.025, noche ? 0.042 : 0.032, 0, cLed, 0.85);
        gema(T, ico1, V(0, Y2c + 0.006, 0), noche ? 0.03 : 0.02, noche ? 0.016 : 0.011, noche ? 0.03 : 0.02, 0, cLed, 0.85);
        marca(d0, 0, 1);
      }
      const NVT = tpl.pos.length / 3;
      for (let i = 0; i < NVT; i++) { if (tHub[i] === undefined) tHub[i] = 0; if (tLed[i] === undefined) tLed[i] = 0; }
      const ledIdx = []; for (let i = 0; i < NVT; i++) if (tLed[i]) ledIdx.push(i);

      return piezas.map((p, np) => {
        const K = p.tamano || 1, M = metros(1) * K;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const Y0 = ctx.altura(p.x, p.y);
        const P3 = (u, v, h) => { const [x, y] = W2(u, v); return [x, Y0 + h * M, -y]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const F = clamp(p.filas | 0, 2, 20), P = clamp(p.por_fila | 0, 2, 30), N = F * P;
        const TD = clamp(+p.tamano_dron || 1.4, 1, 3);
        const { paso, LU, LV, R } = medidas({ paso_m: p.paso_m, tamano_dron: TD, filas: F, por_fila: P });
        const uF = (f) => (f - (F - 1) / 2) * paso, vC = (c) => (c - (P - 1) / 2) * paso;
        const UC = -LU - MESA_DU, UR = -LU - U_DESCANSO;
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), piso = malla.nueva(), solido = malla.nueva(), veg = malla.nueva(), focos = malla.nueva(), tela = malla.nueva();
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, abajo) => {
          const C = [(u0 + u1) / 2, (v0 + v1) / 2];
          const fz = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
          for (const [[pa, pb], [qa, qb]] of fz) cara(acc, [P3(pa, pb, h0), P3(qa, qb, h0), P3(qa, qb, h1), P3(pa, pb, h1)], col, dirL((pa + qa) / 2 - C[0], (pb + qb) / 2 - C[1]));
          cara(acc, [P3(u0, v0, h1), P3(u1, v0, h1), P3(u1, v1, h1), P3(u0, v1, h1)], col.clone().multiplyScalar(1.06), UP);
          if (abajo) cara(acc, [P3(u0, v0, h0), P3(u1, v0, h0), P3(u1, v1, h0), P3(u0, v1, h0)], col.clone().multiplyScalar(0.7), DOWN);
        };

        // ================= el suelo propio: pasto cortado en franjas (cuadrícula de 2 m), tierra pisada junto a la carpa
        {
          const PS = 2;
          for (let u = -R; u < R; u += PS) for (let v = -R; v < R; v += PS) {
            const uc = u + PS / 2, vc = v + PS / 2;
            if (Math.hypot(uc, vc) > R) continue;
            const franja = Math.floor((v + 400) / 6) % 2;
            const pis = lisa(4.5, 2.5, Math.hypot(uc - UC, vc)) * 0.55 + lisa(1.2, 0, Math.abs(uc - UR)) * 0.25 * lisa(LV + 2, LV, Math.abs(vc));
            const col = (franja ? cPasto : cPasto2).clone().lerp(cTierra, pis).multiplyScalar(0.92 + 0.14 * ruido(uc, vc, 7, 40));
            cara(suelo, [P3(u, v, 0), P3(u + PS, v, 0), P3(u + PS, v + PS, 0), P3(u, v + PS, 0)], col, UP);
          }
          // líneas de cancha (genéricas) más allá de la plataforma
          if (p.entorno !== false) {
            const ul = LU + 5, w = 0.07, lv = Math.min(R * 0.85, Math.sqrt(Math.max(0, R * R - ul * ul)) - 1);
            if (lv > 4) cara(suelo, [P3(ul - w, -lv, 0.012), P3(ul + w, -lv, 0.012), P3(ul + w, lv, 0.012), P3(ul - w, lv, 0.012)], cRaya, UP);
            const vl = LV + 6, uu = Math.min(R * 0.85, Math.sqrt(Math.max(0, R * R - vl * vl)) - 1);
            if (uu > 4) for (const s of [1, -1]) cara(suelo, [P3(-uu, s * vl - w, 0.012), P3(uu, s * vl - w, 0.012), P3(uu, s * vl + w, 0.012), P3(-uu, s * vl + w, 0.012)], cRaya, UP);
            // un arco de área (genérico)
            const ca = [ul, 0], rr = 7;
            for (let k = 0; k < 16; k++) {
              const a0 = Math.PI / 2 + Math.PI * k / 16, a1 = Math.PI / 2 + Math.PI * (k + 1) / 16;
              const Q = (a, d) => P3(ca[0] + Math.cos(a) * d, ca[1] + Math.sin(a) * d, 0.012);
              if (ca[0] + Math.cos(a0) * rr > LU + 0.5) cara(suelo, [Q(a0, rr - w), Q(a1, rr - w), Q(a1, rr + w), Q(a0, rr + w)], cRaya, UP);
            }
          }
          // árboles genéricos en la orilla (ni su número ni su lugar son del campo real)
          if (p.entorno !== false) {
            for (let i = 0; i < 14; i++) {
              const a = TAU * (i + 0.5 * hz(i, 50)) / 14, d = R - 3 - 4 * hz(i, 51), u = Math.cos(a) * d, v = Math.sin(a) * d;
              if (hz(i, 52) < 0.35) continue;
              if (Math.abs(v) < LV + 3 && u > -LU - 2) continue;
              if (Math.hypot(u - UC, v) < 7) continue;
              const s = 0.8 + 0.5 * hz(i, 53), B = P3(u, v, 0), h = 4.2 * s;
              tubo(solido, B, [B[0], B[1] + h * 0.7 * M, B[2]], 0.16 * s * M, 8, cTronco, 0.1 * s * M);
              for (let j = 0; j < 4; j++) {
                const aa = hz(i * 7 + j, 54) * TAU, dd = 0.8 * s * (j ? 1 : 0);
                gema(veg, ico1, [B[0] + Math.cos(aa) * dd * M, B[1] + (h * 0.78 + 0.45 * j) * M, B[2] + Math.sin(aa) * dd * M], 1.7 * s * M, 1.1 * s * M, 1.6 * s * M, hz(i, 55 + j) * 3,
                  cCopa.clone().multiplyScalar(0.82 + 0.3 * hz(i * 3 + j, 59)), 0.25);
              }
            }
          }
        }

        // ================= la plataforma: tarima baja con un cuadro de despegue por dron y su borde
        {
          caja(piso, -LU, LU, -LV, LV, 0, TARIMA, cTarima);
          const bw = 0.12;
          for (const [u0, u1, v0, v1] of [[-LU, LU, -LV, -LV + bw], [-LU, LU, LV - bw, LV], [-LU, -LU + bw, -LV, LV], [LU - bw, LU, -LV, LV]]) caja(piso, u0, u1, v0, v1, TARIMA, TARIMA + 0.012, cPadBorde);
          const hp = Math.min(paso * 0.36, 0.55 * TD / 1.4);
          for (let f = 0; f < F; f++) for (let c = 0; c < P; c++) {
            const u = uF(f), v = vC(c), h = TARIMA + 0.004;
            cara(piso, [P3(u - hp, v - hp, h), P3(u + hp, v - hp, h), P3(u + hp, v + hp, h), P3(u - hp, v + hp, h)], cPad.clone().multiplyScalar(0.94 + 0.1 * hz(f * 31 + c, 60)), UP);
            const w = 0.018;   // la cruz de centrado
            cara(piso, [P3(u - hp * 0.5, v - w, h + 0.002), P3(u + hp * 0.5, v - w, h + 0.002), P3(u + hp * 0.5, v + w, h + 0.002), P3(u - hp * 0.5, v + w, h + 0.002)], cPadBorde, UP);
            cara(piso, [P3(u - w, v - hp * 0.5, h + 0.002), P3(u + w, v - hp * 0.5, h + 0.002), P3(u + w, v + hp * 0.5, h + 0.002), P3(u - w, v + hp * 0.5, h + 0.002)], cPadBorde, UP);
          }
        }

        // ================= la mesa de control bajo su carpa (esquema): piso de hule, carpa de 3.2 m, mesa, computadora, sillas
        // La mesa va en la mitad de la carpa que da AFUERA (u < UC) y los operadores, sentados del lado de la plataforma, miran
        // hacia afuera: de frente a una cámara detrás de la carpa (azimut = rumbo − 90). Ese lado de la carpa va sin faldón y el
        // alero alto (HL), para que los operadores se lean bajo el techo a 10–25 m con elevación ≤ 35°.
        const LADO = ladoOp(p), CAM = LADO === "camara";
        const CH = 1.6, HL = 2.4, HP = 3.05, MC = UC + (CAM ? MESA_OFF_C : MESA_OFF), UO = UC + (CAM ? OP_DU_C : OP_DU);
        const Pm = (du, v, h) => P3(MC - du, v, h);   // coordenadas de la mesa: du > 0 = hacia afuera (lejos de los operadores)
        const pantallaOn = p.pantalla_encendida !== false;
        const BRILLO = clamp(p.brillo_pantalla === undefined || p.brillo_pantalla === null ? 1 : +p.brillo_pantalla, 0, 1);
        {
          cara(piso, [P3(UC - CH, -CH, 0.008), P3(UC + CH, -CH, 0.008), P3(UC + CH, CH, 0.008), P3(UC - CH, CH, 0.008)], cTarima.clone().multiplyScalar(1.1), UP);
          // las patas de la carpa con su placa, y las tijeras bajo el techo (el frente, u = UC − CH, sin tijera: queda abierto)
          for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            caja(solido, UC + su * CH - 0.03, UC + su * CH + 0.03, sv * CH - 0.03, sv * CH + 0.03, 0, HL, cMetal);
            caja(solido, UC + su * CH - 0.09, UC + su * CH + 0.09, sv * CH - 0.09, sv * CH + 0.09, 0, 0.012, cMetal.clone().multiplyScalar(0.8));
          }
          const lados = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
          lados.forEach(([[a0, b0], [a1, b1]], k) => {
            const A = P3(UC + a0 * CH, b0 * CH, HL - 0.02), B = P3(UC + a1 * CH, b1 * CH, HL - 0.02);
            const A2 = P3(UC + a0 * CH, b0 * CH, HL - 0.45), B2 = P3(UC + a1 * CH, b1 * CH, HL - 0.45);
            if (k !== 3) { tubo(solido, A, B2, 0.014 * M, 6, cMetal); tubo(solido, A2, B, 0.014 * M, 6, cMetal); }
            tubo(solido, A, B, 0.018 * M, 6, cMetal);
          });
          for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tubo(solido, P3(UC + su * CH, sv * CH, HL), P3(UC, 0, HP - 0.05), 0.016 * M, 6, cMetal);
          // la lona: el techo a cuatro aguas y su faldón (en tres lados; el frente queda abierto con un ribete)
          const ap = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [UC + a * (CH + 0.08), b * (CH + 0.08)]);
          for (let k = 0; k < 4; k++) {
            const a = ap[k], b = ap[(k + 1) % 4], cima = P3(UC, 0, HP);
            const o = dirL((a[0] + b[0]) / 2 - UC, (a[1] + b[1]) / 2);
            for (let j = 0; j < 3; j++) {
              const f0 = j / 3, f1 = (j + 1) / 3, A = P3(a[0], a[1], HL), B = P3(b[0], b[1], HL);
              const L = (Q, f) => [Q[0] + (cima[0] - Q[0]) * f, Q[1] + (cima[1] - Q[1]) * f, Q[2] + (cima[2] - Q[2]) * f];
              cara(tela, [L(A, f0), L(B, f0), L(B, f1), L(A, f1)], (k % 2 ? cTela2 : cTela).clone().multiplyScalar(0.96 + 0.05 * j), [o[0], 0.9, o[2]]);
            }
            const NS = 8, frente = k === 3;
            for (let s = 0; s < NS; s++) {
              const fa = s / NS, fb = (s + 1) / NS, Q = (f, h) => P3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, h);
              const caida = frente ? () => HL - 0.05 : (f) => HL - 0.2 - 0.03 * Math.sin(Math.PI * fr(f * NS));
              cara(tela, [Q(fa, caida(fa)), Q(fb, caida(fb)), Q(fb, HL + 0.01), Q(fa, HL + 0.01)], (k % 2 ? cTela : cTela2).clone().multiplyScalar(frente ? 0.8 : 0.9), o);
            }
          }
          // la mesa plegable (a lo largo de v), sus patas en A
          const MV = 0.95, HM = 0.74;
          caja(solido, MC - 0.38, MC + 0.38, -MV, MV, HM - 0.035, HM, cMesa, true);
          for (const sv of [-1, 1]) {
            tubo(solido, P3(MC - 0.32, sv * (MV - 0.12), HM - 0.035), P3(MC, sv * (MV - 0.12), 0.0), 0.016 * M, 6, cMetal);
            tubo(solido, P3(MC + 0.32, sv * (MV - 0.12), HM - 0.035), P3(MC, sv * (MV - 0.12), 0.0), 0.016 * M, 6, cMetal);
            tubo(solido, P3(MC - 0.05, sv * (MV - 0.12), 0.35), P3(MC + 0.05, sv * (MV - 0.12), 0.35), 0.012 * M, 6, cMetal);
          }
          if (CAM) {
            // cada operador con SU monitor sobre pie (de cara a él, del lado de la plataforma de la mesa) y su teclado; la
            // pantalla en el acento: desde la cámara de afuera se ve de frente, por encima de los hombros
            const cAcento = lin(COL.acento), cLuzP = lin(COL.luz);
            const cPant = cAcento.clone().lerp(cLuzP, 0.22), cBloq = cAcento.clone().lerp(cLuzP, 0.6), cMarco = cLaptop.clone().multiplyScalar(0.55);
            const nOpM = clamp(p.operadores | 0, 1, 2), VM = nOpM === 2 ? [-1, 1] : [0];
            // una caja orientada: centro (uc, vc), «s» hacia (du, dv) y «w» a su izquierda
            const cajaO = (acc, uc, vc, du, dv, s0, s1, w0, w1, h0, h1, col) => {
              const tu = -dv, tv = du, Q = (a, b, h) => P3(uc + du * a + tu * b, vc + dv * a + tv * b, h);
              cara(acc, [Q(s1, w0, h0), Q(s1, w1, h0), Q(s1, w1, h1), Q(s1, w0, h1)], col, dirL(du, dv));
              cara(acc, [Q(s0, w0, h0), Q(s0, w1, h0), Q(s0, w1, h1), Q(s0, w0, h1)], col.clone().multiplyScalar(0.85), dirL(-du, -dv));
              cara(acc, [Q(s0, w0, h0), Q(s1, w0, h0), Q(s1, w0, h1), Q(s0, w0, h1)], col.clone().multiplyScalar(0.92), dirL(-tu, -tv));
              cara(acc, [Q(s0, w1, h0), Q(s1, w1, h0), Q(s1, w1, h1), Q(s0, w1, h1)], col.clone().multiplyScalar(0.92), dirL(tu, tv));
              cara(acc, [Q(s0, w0, h1), Q(s1, w0, h1), Q(s1, w1, h1), Q(s0, w1, h1)], col.clone().multiplyScalar(1.06), UP);
              return Q;
            };
            for (const sg of VM) {
              const vo = sg * VOP_C, vm = sg * VMON_C, um = MC + 0.17;
              let du = UO - um, dv = vo - vm; const l = Math.hypot(du, dv) || 1; du /= l; dv /= l;
              // el pie: placa y cuello
              cajaO(solido, um, vm, du, dv, -0.1, 0.06, -0.11, 0.11, HM, HM + 0.012, cMarco);
              cajaO(solido, um, vm, du, dv, -0.06, -0.035, -0.025, 0.025, HM, HM + 0.2, cMarco);
              // el monitor: carcasa (0.58 × 0.36 m) y su pantalla, de frente al operador
              const W = 0.29, H0 = HM + 0.12, H1 = H0 + 0.36;
              const Q = cajaO(solido, um, vm, du, dv, -0.05, 0, -W, W, H0, H1, cLaptop);
              cajaO(solido, um, vm, du, dv, -0.075, -0.05, -W * 0.55, W * 0.55, H0 + 0.05, H1 - 0.06, cLaptop.clone().multiplyScalar(0.8));
              if (pantallaOn) {
                const d0 = focos.pos.length / 3, mg = 0.018;
                cara(focos, [Q(0.004, -W + mg, H0 + mg), Q(0.004, W - mg, H0 + mg), Q(0.004, W - mg, H1 - mg), Q(0.004, -W + mg, H1 - mg)], cPant, dirL(du, dv));
                // las ventanas de la pantalla (bloques sin texto): más claras
                const BL = [[-0.24, -0.02, 0.2, 0.31], [0.02, 0.24, 0.2, 0.31], [-0.24, 0.24, 0.05, 0.16]];
                for (const [w0, w1, h0, h1] of BL) cara(focos, [Q(0.007, w0, H0 + h0), Q(0.007, w1, H0 + h0), Q(0.007, w1, H0 + h1), Q(0.007, w0, H0 + h1)], cBloq, dirL(du, dv));
                malla.marcarLuz(focos, d0, BRILLO);
                // el charco de luz en la mesa, delante del monitor
                const d1 = focos.pos.length / 3;
                cara(focos, [Q(0.06, -W * 0.9, HM + 0.003), Q(0.4, -W * 1.2, HM + 0.003), Q(0.4, W * 1.2, HM + 0.003), Q(0.06, W * 0.9, HM + 0.003)], cAcento.clone().lerp(cMesa, 0.55), UP);
                malla.marcarLuz(focos, d1, 0.5 * BRILLO);
              } else {
                cara(solido, [Q(0.004, -W + 0.018, H0 + 0.018), Q(0.004, W - 0.018, H0 + 0.018), Q(0.004, W - 0.018, H1 - 0.018), Q(0.004, -W + 0.018, H1 - 0.018)], cLaptop.clone().multiplyScalar(0.35), dirL(du, dv));
              }
              // el teclado y el ratón, delante del operador
              caja(solido, MC - 0.3, MC - 0.16, vo - 0.22, vo + 0.22, HM, HM + 0.018, cLaptop);
              for (let k = 0; k < 4; k++) cara(solido, [P3(MC - 0.29, vo - 0.2 + k * 0.105, HM + 0.019), P3(MC - 0.17, vo - 0.2 + k * 0.105, HM + 0.019), P3(MC - 0.17, vo - 0.11 + k * 0.105, HM + 0.019), P3(MC - 0.29, vo - 0.11 + k * 0.105, HM + 0.019)], cLaptop.clone().multiplyScalar(0.7), UP);
              caja(solido, MC - 0.27, MC - 0.19, vo + sg * 0.3 - 0.03, vo + sg * 0.3 + 0.03, HM, HM + 0.025, cLaptop.clone().multiplyScalar(0.9));
            }
            // la caja de radio genérica, en la esquina de la mesa
            caja(solido, MC + 0.08, MC + 0.3, 0.7, 0.9, HM, HM + 0.07, cCaso);
            for (const dv of [0.74, 0.86]) tubo(solido, P3(MC + 0.25, dv, HM + 0.07), P3(MC + 0.27, dv, HM + 0.3), 0.006 * M, 6, cMotor);
            {
              const d0 = focos.pos.length / 3;
              for (let k = 0; k < 3; k++) gema(focos, ico, P3(MC + 0.07, 0.74 + 0.06 * k, HM + 0.045), 0.008 * M, 0.008 * M, 0.008 * M, 0, cLed, 0.9);
              malla.marcarLuz(focos, d0, 1);
            }
          } else {
            // la computadora (una portátil: teclado hacia los operadores, la pantalla de cara a ellos) y una caja de radio genérica
            const LW = 0.19;
            caja(solido, MC - 0.06, MC + 0.2, -LW, LW, HM, HM + 0.022, cLaptop);
            for (let k = 0; k < 5; k++) cara(solido, [Pm(-0.16, -LW + 0.03 + k * 0.066, HM + 0.023), Pm(-0.04, -LW + 0.03 + k * 0.066, HM + 0.023), Pm(-0.04, -LW + 0.08 + k * 0.066, HM + 0.023), Pm(-0.16, -LW + 0.08 + k * 0.066, HM + 0.023)], cLaptop.clone().multiplyScalar(0.7), UP);
            const inc = 0.28, alto = 0.27, SB = (s, w, h) => Pm(0.06 + Math.sin(inc) * h + s, w, HM + 0.022 + Math.cos(inc) * h);
            // la tapa (de cara a la cámara de afuera) y la pantalla (de cara a los operadores)
            cara(solido, [SB(0.012, -LW, 0), SB(0.012, LW, 0), SB(0.012, LW, alto), SB(0.012, -LW, alto)], cLaptop.clone().multiplyScalar(0.95), dirL(-1, 0));
            cara(solido, [SB(-0.002, -LW, 0), SB(-0.002, LW, 0), SB(-0.002, LW, alto), SB(-0.002, -LW, alto)], cLaptop.clone().multiplyScalar(0.6), dirL(1, 0));
            if (pantallaOn) {
              const d0 = focos.pos.length / 3, m = 0.018;
              cara(focos, [SB(-0.006, -LW + m, m), SB(-0.006, LW - m, m), SB(-0.006, LW - m, alto - m), SB(-0.006, -LW + m, alto - m)], cPantalla, dirL(1, 0.0));
              // las ventanas de la pantalla (bloques sin texto): un poco más claras
              for (let k = 0; k < 3; k++) {
                const w0 = -LW + 0.03 + k * 0.12, h0 = 0.05 + (k % 2) * 0.08;
                cara(focos, [SB(-0.008, w0, h0), SB(-0.008, w0 + 0.1, h0), SB(-0.008, w0 + 0.1, h0 + 0.09), SB(-0.008, w0, h0 + 0.09)], cPantalla.clone().lerp(lin(COL.luz), 0.4), dirL(1, 0));
              }
              // el resplandor que se ve desde afuera: la orilla de la tapa encendida y el charco de luz en la mesa, hacia los operadores
              const r = 0.012, ex = 0.016;
              for (const [w0, w1, h0, h1] of [[-LW - ex, LW + ex, alto, alto + r * 1.6], [-LW - ex, -LW, -0.005, alto + r], [LW, LW + ex, -0.005, alto + r]])
                cara(focos, [SB(0.006, w0, h0), SB(0.006, w1, h0), SB(0.006, w1, h1), SB(0.006, w0, h1)], cPantalla.clone().lerp(lin(COL.luz), 0.25), dirL(-1, 0.3));
              malla.marcarLuz(focos, d0, 1);
              const d1 = focos.pos.length / 3;
              cara(focos, [Pm(-0.2, -0.42, HM + 0.003), Pm(-0.37, -0.5, HM + 0.003), Pm(-0.37, 0.5, HM + 0.003), Pm(-0.2, 0.42, HM + 0.003)], cPantalla.clone().lerp(cMesa, 0.45), UP);
              malla.marcarLuz(focos, d1, 0.55);
            } else {
              cara(solido, [SB(-0.006, -LW + 0.018, 0.018), SB(-0.006, LW - 0.018, 0.018), SB(-0.006, LW - 0.018, alto - 0.018), SB(-0.006, -LW + 0.018, alto - 0.018)], cLaptop.clone().multiplyScalar(0.35), dirL(1, 0));
            }
            caja(solido, MC - 0.17, MC + 0.05, 0.48, 0.72, HM, HM + 0.07, cCaso);
            for (const dv of [0.52, 0.68]) tubo(solido, P3(MC - 0.12, dv, HM + 0.07), P3(MC - 0.14, dv, HM + 0.3), 0.006 * M, 6, cMotor);
            {
              const d0 = focos.pos.length / 3;
              for (let k = 0; k < 3; k++) gema(focos, ico, P3(MC + 0.052, 0.53 + 0.06 * k, HM + 0.045), 0.008 * M, 0.008 * M, 0.008 * M, 0, cLed, 0.9);
              malla.marcarLuz(focos, d0, 1);
            }
          }
          // el cable de la mesa a la plataforma, por el suelo (rodea a los operadores por un lado)
          {
            const pts = [[MC, MV - 0.1], [MC + 0.6, MV + 0.45], [UC + 1.5, 0.9], [UC + 3.5, 0.2], [UR, 0.6], [-LU - 0.2, 0.5]];
            for (let k = 0; k + 1 < pts.length; k++) {
              const [a0, b0] = pts[k], [a1, b1] = pts[k + 1], w = 0.018;
              cara(suelo, [P3(a0, b0 - w, 0.015), P3(a1, b1 - w, 0.015), P3(a1, b1 + w, 0.015), P3(a0, b0 + w, 0.015)], cCable, UP);
            }
          }
          // las sillas plegables de los operadores (el respaldo lejos de la mesa: del lado de la plataforma o, con «camara», de afuera)
          const nOp = clamp(p.operadores | 0, 1, 2), VOP = nOp === 2 ? (CAM ? [-VOP_C, VOP_C] : [-0.45, 0.45]) : [0];
          const sr = CAM ? -1 : 1;
          for (const v of VOP) {
            const u = UO;
            caja(solido, u - 0.2, u + 0.2, v - 0.2, v + 0.2, 0.43, 0.46, cSilla);
            caja(solido, u + sr * 0.21 - (CAM ? 0.03 : 0), u + sr * 0.21 + (CAM ? 0 : 0.03), v - 0.19, v + 0.19, 0.6, 0.88, cSilla);
            for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) tubo(solido, P3(u + a, v + b, 0.43), P3(u + a * 1.15, v + b * 1.1, 0), 0.011 * M, 6, cMetal);
            for (const b of [-0.18, 0.18]) tubo(solido, P3(u + sr * 0.22, v + b, 0.43), P3(u + sr * 0.22, v + b, 0.88), 0.011 * M, 6, cMetal);
          }
          // de noche: una lámpara colgada bajo la carpa (genérica), sobre la mesa, y su charco
          const UL = (MC + UO) / 2;
          if (noche) {
            const d0 = focos.pos.length / 3, L0 = P3(UL, 0, HL + 0.18);
            gema(focos, ico1, L0, 0.05 * M, 0.035 * M, 0.05 * M, 0, cLed.clone(), 0.9);
            malla.marcarLuz(focos, d0, 1);
            const d1 = focos.pos.length / 3;
            cara(focos, [P3(UC - CH + 0.1, -CH + 0.1, 0.012), P3(UC + CH - 0.1, -CH + 0.1, 0.012), P3(UC + CH - 0.1, CH - 0.1, 0.012), P3(UC - CH + 0.1, CH - 0.1, 0.012)], cLed.clone().lerp(cTarima, 0.7).multiplyScalar(0.6), UP);
            malla.marcarLuz(focos, d1, 0.45);
          }
          tubo(solido, P3(UL, 0, HP - 0.1), P3(UL, 0, HL + 0.2), 0.006 * M, 5, cCable);
        }
        // ================= las cajas de transporte (genéricas) y el generador, a los lados de la carpa
        {
          const pila = (u, v, n, g, k) => {
            for (let j = 0; j < n; j++) {
              const la = 0.92, an = 0.62, al = 0.34, h0 = j * al, du = Math.cos(g), dv = Math.sin(g);
              const Q = (s, w, h) => P3(u + du * s - dv * w, v + dv * s + du * w, h);
              const cc = cCaso.clone().multiplyScalar(0.92 + 0.14 * hz(k * 7 + j, 70));
              const C = (s0, s1, w0, w1, a, b, col) => {
                const f = [[[s0, w0], [s1, w0]], [[s1, w0], [s1, w1]], [[s1, w1], [s0, w1]], [[s0, w1], [s0, w0]]];
                for (const [[pa, pb], [qa, qb]] of f) { const o = [(pa + qa) / 2, (pb + qb) / 2]; cara(solido, [Q(pa, pb, a), Q(qa, qb, a), Q(qa, qb, b), Q(pa, pb, b)], col, dirL(du * o[0] - dv * o[1], dv * o[0] + du * o[1])); }
                cara(solido, [Q(s0, w0, b), Q(s1, w0, b), Q(s1, w1, b), Q(s0, w1, b)], col.clone().multiplyScalar(1.07), UP);
              };
              C(-la / 2, la / 2, -an / 2, an / 2, h0 + 0.01, h0 + al - 0.01, cc);
              C(-la / 2 - 0.012, la / 2 + 0.012, -an / 2 - 0.012, an / 2 + 0.012, h0 + al * 0.62, h0 + al * 0.68, cCasoB);    // la junta de la tapa
              for (const s of [-0.3, 0.3]) C(s - 0.04, s + 0.04, -an / 2 - 0.02, -an / 2, h0 + al * 0.52, h0 + al * 0.72, cCasoB.clone().multiplyScalar(1.2));  // los broches
              C(-0.12, 0.12, an / 2, an / 2 + 0.03, h0 + al * 0.4, h0 + al * 0.5, cCasoB);   // el asa
            }
          };
          pila(UC + 0.4, 2.9, 3, 0.1, 1); pila(UC - 0.7, 3.2, 2, -0.15, 2); pila(UC + 0.5, -2.9, 2, -0.08, 3); pila(UC + 1.6, 3.6, 1, 0.4, 4);
          pila(UR - 0.6, LV + 1.2, 2, 0.05, 5); pila(UR - 0.6, -LV - 1.2, 2, -0.05, 6);
          // el generador: cuerpo, jaula de tubo y el escape
          const GU = UC - 0.8, GV = -4.4;
          caja(solido, GU - 0.5, GU + 0.5, GV - 0.32, GV + 0.32, 0.05, 0.62, cGen);
          caja(solido, GU - 0.42, GU - 0.1, GV - 0.33, GV - 0.31, 0.2, 0.5, cGen.clone().multiplyScalar(0.7));
          for (const [a, b] of [[-0.55, -0.37], [0.55, -0.37], [0.55, 0.37], [-0.55, 0.37]]) tubo(solido, P3(GU + a, GV + b, 0), P3(GU + a, GV + b, 0.7), 0.018 * M, 6, cMetal);
          for (const b of [-0.37, 0.37]) tubo(solido, P3(GU - 0.55, GV + b, 0.7), P3(GU + 0.55, GV + b, 0.7), 0.018 * M, 6, cMetal);
          tubo(solido, P3(GU + 0.35, GV, 0.62), P3(GU + 0.35, GV, 0.82), 0.025 * M, 8, cMotor);
          const pts = [[GU + 0.5, GV + 0.1], [GU + 1.2, GV + 1.5], [MC - 0.1, -1.2], [MC, -0.9]];
          for (let k = 0; k + 1 < pts.length; k++) {
            const [a0, b0] = pts[k], [a1, b1] = pts[k + 1], w = 0.02;
            cara(suelo, [P3(a0, b0 - w, 0.016), P3(a1, b1 - w, 0.016), P3(a1, b1 + w, 0.016), P3(a0, b0 + w, 0.016)], cCable, UP);
          }
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 0.7 }, 2);
        poner(piso, { desfase: 3, textura: 0.3 }, 3);
        poner(solido, {}, 3); poner(veg, {}, 3); poner(tela, {}, 4);
        if (focos.idx.length) { const m = malla.material({ luz: true, desfase: 2 }); mats.push(m); malla.poner(focos, m, 4); malla.encender(m, 1); }

        // ================= los drones: UNA malla que se reescribe en cada cuadro (puro de t)
        const NI = tpl.idx.length;
        const posA = new Float32Array(N * NVT * 3), colA = new Float32Array(N * NVT * 3), luzA = new Float32Array(N * NVT);
        const idxA = new Uint32Array(N * NI);
        const drones = [];
        for (let f = 0; f < F; f++) for (let c = 0; c < P; c++) {
          const i = f * P + c, o = i * NVT, tono = 0.93 + 0.12 * hz(i, 80);
          for (let k = 0; k < NVT; k++) { colA[(o + k) * 3] = tpl.col[k * 3] * tono; colA[(o + k) * 3 + 1] = tpl.col[k * 3 + 1] * tono; colA[(o + k) * 3 + 2] = tpl.col[k * 3 + 2] * tono; }
          for (let k = 0; k < NI; k++) idxA[i * NI + k] = tpl.idx[k] + o;
          const [x, y] = W2(uF(f), vC(c));
          drones.push({ f, c, x, y, s: retardo(f, c, F, P, hz(i, 81)), giro: (hz(i, 82) - 0.5) * 0.08, fase: hz(i, 83) * TAU, chispa: hz(i, 84) });
        }
        const gD = new THREE.BufferGeometry();
        gD.setAttribute("position", new THREE.BufferAttribute(posA, 3));
        gD.setAttribute("color", new THREE.BufferAttribute(colA, 3));
        gD.setAttribute("aLuz", new THREE.BufferAttribute(luzA, 1));
        gD.setIndex(new THREE.BufferAttribute(idxA, 1));
        const matD = malla.material({ luz: true }); mats.push(matD); malla.encender(matD, 1);
        const mD = new THREE.Mesh(gD, matD); mD.frustumCulled = false; mD.renderOrder = 5; scene.add(mD);
        const SD = TD * M;   // metros de la plantilla → unidades
        const tplS = Float32Array.from(tpl.pos, (x) => x * SD);
        const hubS = HUBS.map(([hx, hzz, dir]) => [hx * SD, hzz * SD, dir]);

        // ================= las chispas (kit particulas) y el polvo al despegar
        const PT = MAQ.PARTICULAS;
        const chispas = PT ? PT.nube(ctx, Math.min(4000, N * 8), "chispas") : null;
        const polvo = PT ? PT.nube(ctx, Math.min(3000, N * 6), "polvo") : null;

        // ================= la gente: la cuadrilla (revisa los drones por los pasillos) y los operadores (de la biblioteca)
        const NC = clamp(p.cuadrilla | 0, 0, 30), nOp = clamp(p.operadores | 0, 1, 2);
        const PJ = p.personajes !== false && !!MAQ.GENTE;
        const TIPOS_C = ["joven_urbano", "vecino_urbano", "vecina_urbana", "universitario"];
        const estC = []; for (let j = 0; j < NC; j++) estC.push({ pose: "de_pie", vel: 0 });
        const opC = { tamano: K, orden: 6, semilla: ((p.semilla || 1) * 11 + np * 5) % 997, pose: (j) => estC[j].pose };
        const flC = NC ? (PJ ? MAQ.GENTE.flota(ctx, (j) => TIPOS_C[(j + Math.floor(hz(j, 90) * 2)) % TIPOS_C.length], NC, opC) : ctx.flota("persona", NC, opC)) : null;
        const POSE_OP = (j) => ({ nombre: "sentado_escribir", mesa: 0.74, banco: false, papel: false, periodo: 1.3 + 0.5 * j });
        const opO = { tamano: K, orden: 6, semilla: ((p.semilla || 1) * 13 + np * 7) % 991, pose: POSE_OP };
        const flO = PJ ? MAQ.GENTE.flota(ctx, (j) => (j % 2 ? "vecina_urbana" : "vecino_urbano"), nOp, opO) : ctx.flota("persona", nOp, opO);
        // el reparto de la revisión: los drones en serpentina por columna; cada quien un tramo seguido
        const orden = [];
        for (let c = 0; c < P; c++) for (let k = 0; k < F; k++) { const f = c % 2 ? F - 1 - k : k; orden.push(f * P + c); }
        const tramos = [], deQuien = new Array(N).fill(-1), enTramo = new Array(N).fill(0);
        for (let j = 0; j < NC; j++) {
          const a = Math.floor(j * N / NC), b = Math.floor((j + 1) * N / NC), L = orden.slice(a, b);
          L.forEach((i, k) => { deQuien[i] = j; enTramo[i] = k; });
          tramos.push(L);
        }
        const Tw = Math.max(1, ...tramos.map((l) => l.length));
        const CAMop = ladoOp(p) === "camara";
        const s = { id: p.id, p, M, K, CAMop, mats, W2, D2, P3, Y0, ux, uy, F, P, N, TD, paso, LU, LV, R, UC, UR, uF, vC, drones, posA, colA, luzA, gD, tplS, hubS,
          NVT, ledIdx, tHub: Uint8Array.from(tHub), chispas, polvo, NC, nOp, flC, flO, estC, tramos, deQuien, enTramo, Tw, hz, est: {} };
        MAQ.PLATAFORMAPIRODRONES.piezas[p.id] = {
          n: N, filas: F, por_fila: P, alto_m: +p.alto_m || 24,
          // dónde está en el suelo el dron i (fila i / por_fila, columna i % por_fila), en unidades de la escena
          base: (i) => { const d = drones[clamp(i | 0, 0, N - 1)]; return [d.x, d.y]; },
          // su avance de subida (0–1) con la fase «despegar» = g, y su altura en metros sobre la plataforma
          subida: (i, g) => { const d = drones[clamp(i | 0, 0, N - 1)]; return c01((g - d.s) / (1 - SALIDA)); },
          altura_m: (i, g) => { const d = drones[clamp(i | 0, 0, N - 1)]; return (+p.alto_m || 24) * entraSale(c01((g - d.s) / (1 - SALIDA))); },
          retardo: (i) => drones[clamp(i | 0, 0, N - 1)].s,
          estado: () => Object.assign({}, s.est),
        };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        // ---- la fase manda: lo escrito en este cuadro; si nadie la escribe, el parámetro
        const lee = (nombre, par, def) => (ctx.faseEscrita && ctx.faseEscrita(s.id, nombre) ? clamp(ctx.fase(s.id, nombre), 0, 1) : clamp(par === undefined ? def : +par, 0, 1));
        const g = lee("colocar", s.p.colocar, 1), dsp = lee("despegar", s.p.despegar, 0), ced = lee("ceder", s.p.ceder, 0), fue = lee("fuegos", s.p.fuegos, 0);
        const A0 = 0.12, A1 = 0.88, w = c01((g - A0) / (A1 - A0)) * s.Tw;
        const alto = (+s.p.alto_m || 24) * s.M;
        let enAire = 0;
        // ---- los drones
        const { posA, colA, luzA, tplS, hubS, NVT, ledIdx, tHub } = s;
        const cLed = ctx.lin(ctx.COL.luces);
        if (s.chispas) s.chispas.limpiar();
        if (s.polvo) s.polvo.limpiar();
        const mUnid = ctx.metros(1);
        for (let i = 0; i < s.N; i++) {
          const d = s.drones[i], o = i * NVT;
          const q = c01((dsp - d.s) / (1 - SALIDA)), h = alto * entraSale(q);
          // revisado: la cuadrilla ya pasó por él (o la fase ya terminó)
          const j = s.deQuien[i];
          const revisado = dsp > 0 || g >= A1 || (j >= 0 ? w > s.enTramo[i] + 0.35 : g > A0 + (A1 - A0) * i / s.N);
          const giraK = lisa(d.s - 0.05, d.s, dsp);
          const oculto = ced > 0 && q > 0.02;
          if (q > 0.02) enAire++;
          const by = s.Y0 + TARIMA * s.M + h;
          const aire = lisa(0, 0.05, q);
          // se mece en el aire (centímetros) y se inclina apenas
          const mx = 0.03 * s.M * aire * Math.sin(t * 1.3 + d.fase), mz = 0.03 * s.M * aire * Math.cos(t * 1.1 + d.fase * 1.7);
          const tx = 0.04 * aire * Math.sin(t * 1.7 + d.fase), tz = 0.04 * aire * Math.cos(t * 1.4 + d.fase);
          const yaw = (s.p.rumbo || 0) * Math.PI / 180 + d.giro + Math.PI / 4;
          const ex = [Math.cos(yaw), -Math.sin(yaw)], ez = [Math.sin(yaw), Math.cos(yaw)];   // ejes del dron en (three x, three z)
          const X = d.x + mx, Z = -d.y + mz;
          const th = (6 + 64 * giraK) * t * giraK + d.fase;
          const cs = hubS.map(([, , dir]) => [Math.cos(th * dir), Math.sin(th * dir)]);
          for (let k = 0; k < NVT; k++) {
            const a = (o + k) * 3;
            if (oculto) { posA[a] = X; posA[a + 1] = s.Y0 - 50 * s.M; posA[a + 2] = Z; continue; }
            let lx = tplS[k * 3], ly = tplS[k * 3 + 1], lz = tplS[k * 3 + 2];
            const hb = tHub[k];
            if (hb) { const [hx, hzz] = hubS[hb - 1], [cc, ss] = cs[hb - 1], rx = lx - hx, rz = lz - hzz; lx = hx + rx * cc - rz * ss; lz = hzz + rx * ss + rz * cc; }
            posA[a] = X + lx * ex[0] + lz * ez[0];
            posA[a + 1] = by + ly + lx * tx + lz * tz;
            posA[a + 2] = Z + lx * ex[1] + lz * ez[1];
          }
          // la luz: apagada hasta que lo revisan; encendida (y más viva en el aire)
          const kl = revisado ? 0.75 + 0.25 * aire : 0;
          for (const k of ledIdx) {
            const a = (o + k) * 3;
            const cc = kl > 0 ? cLed : null;
            if (cc) { colA[a] = cc.r * (0.7 + 0.3 * kl); colA[a + 1] = cc.g * (0.7 + 0.3 * kl); colA[a + 2] = cc.b * (0.7 + 0.3 * kl); }
            else { colA[a] = colA[a + 1] = colA[a + 2] = 0.05; }
            luzA[o + k] = kl;
          }
          // el polvo de la plataforma cuando arranca; las chispas del módulo en el aire
          if (s.polvo && q > 0 && q < 0.1 && !oculto) s.polvo.rafaga(q * 14, { x: d.x, y: d.y, lev: 0.05, radio_m: 0.7 * s.TD, alto_m: 0.4, dur: 1.4, cuantas: 4, semilla: i, k: 0.5 });
          if (s.chispas && fue > 0 && h > 3 * s.M && !oculto && d.chispa < 0.5) {
            const per = 1.3 + 0.6 * d.chispa, tr = fr(t / per + d.fase) * per;
            s.chispas.rafaga(tr, { x: d.x, y: d.y, lev: h / mUnid - 0.1 * s.TD, radio_m: 0.9, alto_m: 1.6, dur: per, cuantas: 6, semilla: i * 3 + Math.floor(t / per + d.fase), k: fue });
          }
        }
        s.gD.attributes.position.needsUpdate = true; s.gD.attributes.color.needsUpdate = true; s.gD.attributes.aLuz.needsUpdate = true;
        if (s.chispas) s.chispas.listo();
        if (s.polvo) s.polvo.listo();
        s.est = { colocar: g, despegar: dsp, ceder: ced, fuegos: fue, en_aire: enAire };

        // ---- los operadores: sentados frente a la computadora, teclean
        const VOP = s.nOp === 2 ? (s.CAMop ? [-VOP_C, VOP_C] : [-0.45, 0.45]) : [0];
        VOP.forEach((v, j) => { const [x, y] = s.W2(s.UC + (s.CAMop ? OP_DU_C : OP_DU), v), dd = s.D2(s.CAMop ? 1 : -1, 0); s.flO.poner(j, x, y, dd[0], dd[1], 1, 0, 0); });
        s.flO.listo();

        // ---- la cuadrilla
        if (!s.flC) continue;
        const lane = (c) => s.vC(c) + s.paso / 2;
        const spot = (i) => { const d = s.drones[i]; return [s.uF(d.f), lane(d.c)]; };
        const restV = (j) => (s.NC > 1 ? -s.LV + 1 + (2 * s.LV - 2) * j / (s.NC - 1) : 0);
        const uNear = s.uF(0) - s.paso / 2, uFar = s.uF(s.F - 1) + s.paso / 2;
        const sobre = (pts, f) => {
          const segs = []; let Lt = 0;
          for (let k = 0; k + 1 < pts.length; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); segs.push(l); Lt += l; }
          let dd = c01(f) * Lt, k = 0;
          while (k < segs.length - 1 && dd > segs[k]) { dd -= segs[k]; k++; }
          const ff = segs[k] ? Math.min(1, dd / segs[k]) : 1;
          return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * ff, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * ff, pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]];
        };
        for (let j = 0; j < s.NC; j++) {
          const e = s.estC[j], L = s.tramos[j];
          const R0 = [s.UR + 0.3 * Math.sin(j * 1.7), restV(j)];
          let u = R0[0], v = R0[1], du = 1, dv = 0;
          const reposo = () => {
            const k = (j + Math.floor(t / 5)) % 5;
            e.pose = k === 1 ? "hablar" : k === 3 && j % 3 === 0 ? "gesticular" : "de_pie"; e.vel = 0;
            du = 1; dv = 0.15 * Math.sin(j * 2.3);
          };
          const quedarse = s.p.volver === false && g >= A1 && L.length;
          if (quedarse && dsp <= 0) {
            // sin volver: se queda junto al último dron que revisó, de pie y de cara a él
            const A = spot(L[L.length - 1]); u = A[0]; v = A[1]; du = 0; dv = -1;
            const k = (j + Math.floor(t / 4)) % 4;
            e.pose = k === 2 ? "hablar" : "de_pie"; e.vel = 0;
          } else if (!L.length || dsp > 0 || g <= 0 || g >= 1) reposo();
          else if (g < A0) {
            const [a, bb] = spot(L[0]), path = [R0, [s.UR, lane(s.drones[L[0]].c)], [a, bb]];
            const pj = c01(g / A0 * 1.15 - 0.15 * (j % 3) / 3);
            [u, v, du, dv] = sobre(path, pj); e.pose = pj > 0 && pj < 1 ? "caminar" : pj >= 1 ? { nombre: "cuclillas", alto: 0.25 } : "de_pie"; e.vel = pj > 0 && pj < 1 ? 1.1 : 0;
            if (pj >= 1) { du = 0; dv = -1; }
          } else if (g > A1) {
            const last = L[L.length - 1], [a, bb] = spot(last), path = [[a, bb], [s.UR, bb], R0];
            const pj = c01((g - A1) / (1 - A1) * 1.15 - 0.15 * (j % 3) / 3);
            [u, v, du, dv] = sobre(path, pj); e.pose = pj > 0 && pj < 1 ? "caminar" : "de_pie"; e.vel = pj > 0 && pj < 1 ? 1.1 : 0;
            if (pj >= 1) { du = 1; dv = 0; }
          } else {
            const kk = clamp(Math.floor(w), 0, L.length - 1), l = w - kk;
            const A = spot(L[kk]);
            if (w >= L.length) { u = A[0]; v = A[1]; e.pose = "de_pie"; e.vel = 0; du = 0; dv = -1; }
            else if (l < 0.7 || kk + 1 >= L.length) { u = A[0]; v = A[1]; e.pose = { nombre: "cuclillas", alto: 0.25 }; e.vel = 0; du = 0; dv = -1; }
            else {
              const B = spot(L[kk + 1]), dA = s.drones[L[kk]], dB = s.drones[L[kk + 1]];
              let path = [A, B];
              if (dA.c !== dB.c) { const ue = A[0] > 0 ? uFar : uNear; path = [A, [ue, A[1]], [ue, B[1]], B]; }
              [u, v, du, dv] = sobre(path, lisa(0.7, 1, l)); e.pose = "caminar"; e.vel = 1.1;
            }
          }
          const [x, y] = s.W2(u, v), dd = s.D2(du || 1, dv || 0);
          s.flC.poner(j, x, y, dd[0], dd[1], 1, 0, e.vel);
        }
        s.flC.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
