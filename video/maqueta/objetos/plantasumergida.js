// Objeto «plantasumergida» (ficha: plantasumergida.json): una PRADERA de plantas acuáticas sumergidas genéricas en un fondo
// somero: matas de CINTAS (hojas largas y planas que salen de una roseta) y de TALLOS largos con hojitas alternas, sobre su
// montículo de lodo con unas piedritas. Ninguna especie: lo verificado (visual-lago-h03, una fuente) es que hay vegetación
// acuática sumergida en el biotopo y en el delta; la forma es genérica (cintas y tallos), sin flores ni frutos.
// En METROS (x adelante = HACIA DONDE CORRE EL AGUA, y arriba, z a su derecha; el origen en el FONDO, al centro de la pradera).
// Lo dibuja `actor` (quieto en un `lugar`, `rumbo` = hacia dónde corre la corriente) con ctx.flota.
//
// Parámetros en `pose_param` del actor (números, con las claves que el actor admite; sin ellos, 16 × 4 m, 64 matas, 1.6 m de alto):
//   trecho = el largo de la pradera a lo largo de la corriente (2–200 m), alcance = el ancho (0.5–80 m), alto = el alto de
//   las cintas más altas (0.3–8 m), pila = cuántas matas (6–80; densidad), dobla = la corriente (0–1: 0 = casi quietas, como
//   bajo la cuña; 1 = tendidas con el agua), periodo = el vaivén (s, 2–12; 5.5), fase = desfase del oleaje (0–1).
// Como un objeto no se rehace por instancia, cada MATA es una cadena de tres GRUPOS (base → medio → punta, con `padre`): la
//   pose pone la base en su sitio de la pradera (dx, dz), la escala al alto pedido y dobla cada tramo río abajo (giro en z
//   alrededor de su junta). Las matas que sobran van a escala 0. Cada mata es distinta (su geometría sale de su número) y la
//   SEMILLA del actor (de su id) reparte el sitio, el alto y el desfase de cada una.
// Con vida: una ola de corriente cruza la pradera río abajo (la punta se dobla más que la base) y las cintas tiemblan; con
//   `dobla` ≈ 0 apenas se mecen. Todo puro de t (ctx.hash). Sin luces de noche, sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI, NG = 80, J1 = 0.28, J2 = 0.6;          // matas; juntas (alto de referencia 1 m)
  const DEF = { largo: 16, ancho: 4, alto: 1.6, matas: 64, dobla: 0.6, periodo: 5.5 };
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  const SEG = [[0, J1, "b"], [J1, J2, "m"], [J2, 9, "p"]];
  // una cinta: hoja plana de dos caras a lo largo de y (de y0 a y1, cortada por la junta del tramo), centro c(y) y ancho w(y)
  function cinta(T, C, y0, y1, w0, top, gira) {
    const n = Math.max(2, Math.ceil((y1 - y0) / 0.05)), pos = [], idx = [];
    for (let j = 0; j <= n; j++) {
      const y = y0 + ((y1 - y0) * j) / n, u = y / top, c = C(y);
      const w = w0 * (u < 0.08 ? 0.55 + 0.45 * u / 0.08 : 1 - 0.88 * Math.pow(Math.max(0, (u - 0.55) / 0.45), 1.6));
      const ps = gira(y), dx = Math.cos(ps) * w / 2, dz = Math.sin(ps) * w / 2;
      pos.push(c[0] - dx, y, c[2] - dz, c[0] + dx, y, c[2] + dz);
    }
    for (let j = 0; j < n; j++) { const a = 2 * j; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g1 = new T.BufferGeometry(); g1.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g1.setIndex(idx); g1.computeVertexNormals();
    // la otra cara: los mismos vértices con el giro al revés y la normal opuesta
    const g2 = new T.BufferGeometry(), idx2 = [];
    for (let j = 0; j < idx.length; j += 3) idx2.push(idx[j], idx[j + 2], idx[j + 1]);
    g2.setAttribute("position", new T.Float32BufferAttribute(pos.slice(), 3)); g2.setIndex(idx2); g2.computeVertexNormals();
    return [g1, g2];
  }
  // una hojita lanceolada de dos caras (rombo alargado) que sale del tallo en p, hacia el azimut a, subiendo `ang`
  function hojita(T, p, a, ang, L, W) {
    const d = [Math.cos(a) * Math.cos(ang), Math.sin(ang), Math.sin(a) * Math.cos(ang)], s = [-Math.sin(a), 0, Math.cos(a)];
    const q = (f, l) => [p[0] + d[0] * L * f + s[0] * W * l, p[1] + d[1] * L * f, p[2] + d[2] * L * f + s[2] * W * l];
    const V = [q(0, 0), q(0.4, 0.5), q(1, 0), q(0.4, -0.5)].flat();
    const g1 = new T.BufferGeometry(); g1.setAttribute("position", new T.Float32BufferAttribute(V, 3)); g1.setIndex([0, 1, 2, 0, 2, 3]); g1.computeVertexNormals();
    const g2 = new T.BufferGeometry(); g2.setAttribute("position", new T.Float32BufferAttribute(V.slice(), 3)); g2.setIndex([0, 2, 1, 0, 3, 2]); g2.computeVertexNormals();
    return [g1, g2];
  }
  // un tramo de tallo entre dos puntos (cilindro fino)
  function tallo(T, a, b, r) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return new T.CylinderGeometry(r * 0.8, r, l, 6, 1, true).applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  // en qué tramo cae una altura (los tres grupos de la mata)
  const tramo = (y) => (y < J1 ? "b" : y < J2 ? "m" : "p");
  // UNA MATA (número g): una o dos rosetas de cintas, o dos a cuatro tallos con hojitas (y una roseta chica a su pie),
  // repartidas a lo largo de z (así el giro en z de cada junta no las despega), sobre su montículo de lodo
  function mata(T, g, col) {
    const P = [], push = (geo, c, gr, tinte = true) => P.push({ geo, color: c, tinte, grupo: gr + g, suave: true });
    const r = (k) => h01(g * 13 + 7, k);
    const esTallo = r(1) > 0.66;
    const nRos = esTallo ? 1 + (r(2) > 0.5 ? 1 : 0) : 2 + Math.floor(r(2) * 3), nTal = esTallo ? 3 + Math.floor(r(3) * 3) : 0;
    // el montículo de lodo y unas piedritas (en la base: casi no se mueven)
    const rad = 0.11 + 0.05 * r(4);
    P.push({ geo: new T.IcosahedronGeometry(1, 2).scale(rad * 1.2, 0.035, rad * 2.4).translate(0, -0.012, 0), color: col.lodo.clone().multiplyScalar(0.92 + 0.16 * r(5)), grupo: "b" + g });
    for (let k = 0; k < 4; k++) {
      const pr = 0.018 + 0.02 * r(10 + k);
      P.push({ geo: new T.IcosahedronGeometry(pr, 0).scale(1.3, 0.7, 1).translate((r(20 + k) - 0.5) * rad * 2.2, 0.004, (r(30 + k) - 0.5) * rad * 4), color: col.piedra.clone().multiplyScalar(0.85 + 0.3 * r(40 + k)), grupo: "b" + g });
    }
    // las rosetas de cintas
    for (let q = 0; q < nRos; q++) {
      const zc = (q - (nRos - 1) / 2) * (0.17 + 0.06 * r(51)) + (r(60 + q) - 0.5) * 0.05, xc = (r(52 + q) - 0.5) * 0.07;
      const chica = esTallo, nh = chica ? 5 + Math.floor(r(53 + q) * 3) : 8 + Math.floor(r(54 + q) * 6);
      for (let k = 0; k < nh; k++) {
        const hk = (a) => h01(g * 131 + q * 17 + k, a);
        const top = chica ? 0.22 + 0.2 * hk(1) : (k < 2 ? 0.25 + 0.15 * hk(1) : 0.55 + 0.45 * hk(1));
        const az = TAU * hk(2), sale = 0.04 + 0.1 * hk(3), ax = Math.cos(az) * sale * 0.45, az2 = Math.sin(az) * sale;
        const bx = (hk(4) - 0.5) * 0.18, bz = (hk(5) - 0.5) * 0.5;     // la curva de la hoja: de lado (z) más que río abajo (x)
        const C = (y) => [xc + ax * y + bx * y * y * (y > J1 ? 1 : 0.3), y, zc + az2 * y + bz * y * y];
        const w0 = 0.045 + 0.025 * hk(6), ps0 = az + Math.PI / 2 + (hk(7) - 0.5) * 0.8, tw = (hk(8) - 0.5) * 3.2;
        const gira = (y) => ps0 + tw * y;
        const tono = 0.82 + 0.3 * hk(9);
        for (const [a, b, gr] of SEG) {
          if (a >= top) break;
          const [g1, g2] = cinta(T, C, Math.max(0.005, a), Math.min(top, b), w0, top, gira);
          const c = (gr === "b" ? col.base : gr === "m" ? col.medio : col.punta).clone().multiplyScalar(tono);
          push(g1, c, gr); push(g2, c.clone().multiplyScalar(0.88), gr);
        }
      }
    }
    // los tallos largos con hojitas alternas (la punta llega más alto)
    for (let q = 0; q < nTal; q++) {
      const hq = (a) => h01(g * 211 + q * 29, a);
      const zc = (q - (nTal - 1) / 2) * 0.11 + (hq(1) - 0.5) * 0.04, xc = (hq(2) - 0.5) * 0.04;
      const top = 0.7 + 0.35 * hq(3), lz = (hq(4) - 0.5) * 0.25, lx = (hq(5) - 0.5) * 0.06;
      const C = (y) => [xc + lx * y * y + 0.012 * Math.sin(y * 19 + q), y, zc + lz * y + 0.01 * Math.sin(y * 23 + q * 2)];
      const corte = [0.004, J1, J2, top], nn = 4;
      for (let s = 0; s + 1 < corte.length; s++) {
        const a = corte[s], b = corte[s + 1], gr = SEG[s][2];
        for (let j = 0; j < nn; j++) {
          const y0 = a + ((b - a) * j) / nn, y1 = a + ((b - a) * (j + 1)) / nn;
          push(tallo(T, C(y0), C(y1), 0.007 * (1 - 0.4 * y0 / top)), col.tallo, gr);
        }
      }
      // las hojitas: una cada ≈ 7 cm, alternas (ángulo de oro), más grandes arriba
      const az0 = TAU * hq(6);
      for (let k = 0, y = 0.1 + 0.03 * hq(7); y < top - 0.02; k++, y += 0.065 + 0.02 * h01(q * 31 + k, g)) {
        const u = y / top, L = 0.08 + 0.07 * u, W = 0.028 + 0.016 * u, ang = 0.75 - 0.35 * u;
        const [g1, g2] = hojita(T, C(y), az0 + k * 2.4, ang, L, W);
        const c = (u < 0.4 ? col.base : u < 0.75 ? col.medio : col.punta).clone().multiplyScalar(0.9 + 0.22 * h01(k, g * 3 + q));
        push(g1, c, tramo(y)); push(g2, c.clone().multiplyScalar(0.88), tramo(y));
      }
    }
    return P;
  }
  const leer = (est) => {
    const q = est && est.pose && typeof est.pose === "object" ? est.pose : {}, c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    return { L: c(q.trecho, 2, 200, DEF.largo), A: c(q.alcance, 0.5, 80, DEF.ancho), H: c(q.alto, 0.3, 8, DEF.alto),
      N: Math.round(c(q.pila, 6, NG, DEF.matas)), D: c(q.dobla, 0, 1, DEF.dobla), per: c(q.periodo, 2, 12, DEF.periodo), fase: c(q.fase, 0, 1, 0) };
  };
  const GR = {};
  for (let g = 0; g < NG; g++) {
    GR["b" + g] = { pivote: [0, 0, 0] };
    GR["m" + g] = { pivote: [0, J1, 0], padre: "b" + g };
    GR["p" + g] = { pivote: [0, J2, 0], padre: "m" + g };
  }
  MAQ.OBJETOS.plantasumergida = {
    medidas: { largo_m: DEF.largo, ancho_m: DEF.ancho, alto_m: DEF.alto },
    poses: ["pradera"],
    grupos: GR,
    // el verde de la pradera por instancia: 0 verde de agua, 1 verde oliva, 2 verde claro (brotes), 3 pardo verdoso (vieja)
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, noche = !!ES.noche;
      let verde = tonos.verde.clone().lerp(tonos.agua, 0.22).multiplyScalar(noche ? 1.3 : 1.0);
      // en un estilo de un solo color (plano) el verde casi no se separa del fondo: se aclara hacia la línea del estilo
      const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, fondo = lin(COL.fondo || COL.exterior || COL.linea);
      if (Math.abs(lum(verde) - lum(fondo)) < 0.06) verde = verde.lerp(lin(COL.secundario || COL.linea), 0.3);
      const tierra = lin(COL.tierra_media);
      return [verde, verde.clone().lerp(tierra, 0.28), verde.clone().lerp(tonos.campo2 || tonos.verde, 0.4).multiplyScalar(1.12),
        verde.clone().lerp(tierra, 0.5).multiplyScalar(0.92)];
    },
    pose(t, i, ctx, est) {
      const { L, A, H, N, D, per, fase } = leer(est), G = {}, h = ctx.hash;
      // la rejilla: tantas filas a lo ancho como pide la proporción, cada mata corrida dentro de su celda
      const filas = Math.max(1, Math.min(N, Math.round(Math.sqrt((N * A) / L)))), cols = Math.ceil(N / filas);
      const ph0 = TAU * (h(i, 501) + fase), w = TAU / per;
      for (let g = 0; g < NG; g++) {
        if (g >= N) { G["b" + g] = [0, 0, 0, 0, 0, 0, 0]; continue; }
        const f = g % filas, c = Math.floor(g / filas);
        const x = -L / 2 + ((c + 0.5 + (h(i * 97 + g, 502) - 0.5) * 0.8) * L) / cols;
        const z = -A / 2 + ((f + 0.5 + (h(i * 97 + g, 503) - 0.5) * 0.7) * A) / filas;
        const s = H * (0.72 + 0.38 * h(i * 97 + g, 504));
        // la corriente: una ola que cruza la pradera río abajo (x) y un temblor propio de cada mata
        const ola = Math.sin(w * t - (x / Math.max(4, H * 6)) * 1.3 + ph0), tiembla = Math.sin(TAU * (0.55 + 0.25 * h(g, 505)) * t + TAU * h(i + g, 506));
        const base = D * (0.25 + 0.85 * D) * (0.78 + 0.22 * ola);           // lo que se tienden (radianes en total)
        const vaiven = (0.05 + 0.16 * D) * ola + (0.025 + 0.06 * D) * tiembla;
        const th = base + vaiven, lado = (0.03 + 0.05 * D) * Math.sin(w * 0.7 * t + TAU * h(g, 507));
        G["b" + g] = [lado * 0.3, 0, -th * 0.16, x, 0, z, s];
        G["m" + g] = [lado * 0.6, 0, -th * 0.38];
        G["p" + g] = [lado, 0, -(th * 0.46 + (0.03 + 0.05 * D) * tiembla)];
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, noche = !!ES.noche, P = [];
      const gris = (v) => new T.Color(v, v, v);
      const col = {
        base: gris(0.72), medio: gris(0.95), punta: gris(1.14), tallo: gris(1.02),
        lodo: tonos.suelo.clone().lerp(tonos.arena, 0.2).lerp(lin(COL.tierra_media), 0.3).multiplyScalar(noche ? 1.0 : 0.8),
        piedra: lin(COL.tierra_media).lerp(tonos.linea || lin(COL.linea), 0.35).multiplyScalar(noche ? 1.0 : 0.8),
      };
      for (let g = 0; g < NG; g++) mata(T, g, col).forEach((p) => P.push(p));
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
