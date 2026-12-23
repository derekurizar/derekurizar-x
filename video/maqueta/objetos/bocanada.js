// Objeto «bocanada» (ficha: bocanada.json): la BOCANADA DE CENIZA de una explosión de cráter, como actor aparte que se pone
// sobre el cráter de cualquier pieza (corte.activo-crater, fuego.crater): sale con un destello naranja en la base, sube en
// columna, se abre en hongo arriba, el viento la inclina y la deshace (primero se suelta el pie, luego el sombrero). Se
// repite a ritmo IRREGULAR (ilustrativo, no un conteo): la n-ésima sale en T_n = P·(n + jitter(n)) + 0.4 s, con P el
// periodo y un jitter fijo por hash; cada una con su propia fuerza (alto) y su propio empuje del viento.
// OBJETO ARTICULADO (referencias/diseno/maqueta3d.md, «Objetos articulados»): cada borla de ceniza es un grupo cuya pose
// (traslado + escala desde su pivote, en el origen) se calcula de t; seek puro (nada se acumula entre cuadros).
// Parámetros (pose_param del actor, números): `periodo` (s, 3–20: cada cuánto sale una), `alto` (m, 100–1100: el techo de
// la bocanada; 1.1 km es el máximo verificado), `fase` (0–1: la semilla del ritmo). El VIENTO va hacia +x del objeto: el
// `rumbo` del actor (0 = este, 90 = norte) dice hacia dónde la lleva. `tamano` del actor la agranda toda.
// En METROS (x adelante = a favor del viento, y arriba, z a su derecha; el origen en la boca, en el suelo). Sin colores
// escritos (ctx.tonos, ctx.COL, ctx.lin). La ceniza no brilla sola; solo el destello y el pie recién salido (luz).
(function (MAQ) {
  const TAU = Math.PI * 2;
  const NS = 3;          // ranuras: bocanadas vivas a la vez como mucho (vida ≤ 1.55 periodos; dos de la misma ranura no se pisan)
  const NT = 8;          // borlas del tallo (la columna)
  const NC = 11;         // borlas del sombrero (el hongo)
  const NF = 3;          // borlas del pie teñido por el fuego (los primeros segundos)
  const NP = NT + NC;
  const s3 = (a, b, x) => { const v = Math.max(0, Math.min(1, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  // el diseño de una bocanada en unidades de su alto (1 = el techo): [h, ángulo, radio, tamaño, aplastado]
  const BORLAS = [];
  for (let j = 0; j < NT; j++) BORLAS.push({ h: 0.04 + 0.72 * (j / (NT - 1)), tallo: true });
  for (let j = 0; j < NC; j++) BORLAS.push({ h: 0.8, tallo: false, k: j });
  const grupos = {};
  for (let s = 0; s < NS; s++) {
    for (let j = 0; j < NP; j++) grupos["c" + s + "_" + j] = { pivote: [0, 0, 0] };
    for (let j = 0; j < NF; j++) grupos["f" + s + "_" + j] = { pivote: [0, 0, 0] };
    grupos["d" + s] = { pivote: [0, 0, 0] };
  }

  MAQ.OBJETOS.bocanada = {
    // la huella de la boca y el techo típico (la bocanada real mide lo que diga `alto`)
    medidas: { largo_m: 140, ancho_m: 140, alto_m: 400 },
    grupos,
    variantes(ctx) { return [ctx.tonos.asfalto.clone()]; },
    pose(t, i, ctx, est) {
      const pp = (est && est.pose && typeof est.pose === "object") ? est.pose : {};
      const P = Math.max(3, Math.min(20, +pp.periodo || 7));
      const A = Math.max(100, Math.min(1100, +pp.alto || 700));
      const fase = Math.max(0, Math.min(1, +pp.fase || 0));
      const L = Math.max(5.5, Math.min(14, 1.55 * P));          // vida de una bocanada (s)
      const sem = (i | 0) % 997 + Math.round(fase * 1000);
      const h = (n, k) => ctx.hash(n + 5000 + 131 * sem, k);
      const T = (n) => n === 0 ? 0.4 : P * (n + 0.3 * (h(n, 1) - 0.5)) + 0.4;   // cuándo sale la n-ésima (la 0, al empezar)
      const out = {};
      const cero = [0, 0, 0, 0, 0, 0, 0];
      // por ranura: la bocanada más reciente que ya salió (n ≡ s mod NS)
      const nE = Math.floor((t - 0.4) / P) + 1, viva = new Array(NS).fill(null);
      for (let n = nE + 1; n >= nE - 2 * NS - 2; n--) {
        const s = ((n % NS) + NS) % NS;
        if (viva[s] !== null) continue;
        if (T(n) <= t) viva[s] = n;
      }
      for (let s = 0; s < NS; s++) {
        const n = viva[s], a = n === null ? -1 : t - T(n);
        if (n === null || a < 0 || a > L) {
          for (let j = 0; j < NP; j++) out["c" + s + "_" + j] = cero;
          for (let j = 0; j < NF; j++) out["f" + s + "_" + j] = cero;
          out["d" + s] = cero; continue;
        }
        const u = a / L;
        const Ab = A * (0.72 + 0.28 * h(n, 2));              // la fuerza de esta (su techo)
        const W = 0.6 + 0.45 * h(n, 3);                      // cuánto la empuja el viento
        const lat = (h(n, 4) - 0.5) * 0.25;                  // un desvío lateral propio
        const F = 1 - Math.exp(-a / (0.14 * L));             // el frente que sube (0 → 1)
        const capa = s3(0.45, 0.95, F);                      // el hongo se abre cuando el frente llega arriba
        const arrastre = Math.pow(s3(0, 1, u), 1.15);        // el viento se la lleva con la edad
        for (let j = 0; j < NP; j++) {
          const B = BORLAS[j], hj = h(n * 31 + j, 5), hk = h(n * 31 + j, 6);
          let hh, rr, ang, tam;
          if (B.tallo) {
            hh = B.h * (0.92 + 0.12 * hj); rr = 0.035 * (hk - 0.5) * 2; ang = TAU * hk;
            tam = 0.04 + 0.05 * B.h + 0.015 * hj;
          } else {
            hh = (B.k === 0 ? 0.96 : 0.82 + 0.1 * hj); ang = TAU * (B.k / NC + 0.08 * hk); rr = B.k === 0 ? 0 : 0.12 + 0.1 * hj;
            tam = (B.k === 0 ? 0.1 : 0.065 + 0.035 * hk);
          }
          const z = hh * F;                                  // altura (en techos)
          const r = rr * (0.35 + 1.1 * capa) * (1 + 0.6 * u) * (B.tallo ? 1 + 0.8 * u : 1);
          const deriva = W * arrastre * Math.pow(z, 1.25) * 0.9 + 0.05 * u;   // lo de arriba se inclina más
          const x = (r * Math.cos(ang) + deriva) * Ab;
          const zz = (r * Math.sin(ang) * 0.9 + lat * arrastre * z) * Ab;
          const y = z * Ab * (1 - 0.06 * arrastre * z);       // el viento la aplana un poco arriba
          const nace = s3(0, 0.04 + 0.12 * hh, u);
          const muere = 1 - s3(0.42 + 0.32 * hh, 0.84 + 0.16 * hh, u);   // primero se suelta el pie, luego el sombrero
          const hierve = 1 + 0.07 * Math.sin(TAU * (a * 0.35 + hj));
          const k = tam * Ab * (0.45 + 0.55 * F) * (1 + 0.9 * u) * hierve * nace * muere * (1 - 0.35 * s3(0.6, 1, u));
          out["c" + s + "_" + j] = [0, TAU * hk + 0.2 * a, 0, x, y, zz, Math.max(0, k)];
        }
        // el pie teñido por el fuego: borlas bajas que salen, suben un poco y se apagan en ≈ 2.5 s
        for (let j = 0; j < NF; j++) {
          const hj = h(n * 17 + j, 7), ang = TAU * (j / NF + 0.2 * hj);
          const sube = 1 - Math.exp(-a / 0.9);
          const k = A * (0.045 + 0.025 * hj) * s3(0, 0.25, a) * (1 - s3(1.2, 2.6, a)) * (0.7 + 0.5 * sube);
          out["f" + s + "_" + j] = [0, TAU * hj, 0, A * 0.04 * Math.cos(ang), A * (0.03 + 0.12 * sube * (0.6 + 0.4 * hj)), A * 0.04 * Math.sin(ang), k, 1 - s3(0.3, 2.4, a)];
        }
        // el destello: un fogonazo naranja en la boca que se apaga en ≈ 1 s
        const fl = s3(0, 0.06, a) * Math.exp(-a / 0.6);
        out["d" + s] = [0, 0, 0, 0, A * 0.025, 0, A * 0.11 * fl, 0.5 + 0.8 * fl];
      }
      return out;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, noche = !!ES.noche, oscuro = ES.modo === 1;
      const P = [];
      // los tonos: ceniza gris parda (más clara arriba), el pie teñido de fuego, el destello
      const cCeniza = tonos.asfalto.clone().lerp(lin(COL.tierra_media), 0.3).lerp(tonos.muro, 0.22).multiplyScalar(oscuro ? 1.25 : noche ? 0.9 : 0.8);
      const cCeniza2 = cCeniza.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.1 : 1.08);
      const cOscura = cCeniza.clone().lerp(tonos.linea, 0.25).multiplyScalar(0.82);
      const cFuego = lin(COL.luces).lerp(tonos.mal, 0.5);
      const cPie = cFuego.clone().lerp(cOscura, 0.45);
      // una borla: icosaedro un poco irregular (por semilla), de radio 1 m alrededor del origen; la pose la escala
      const borla = (k, ap) => {
        const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position;
        for (let v = 0; v < p.count; v++) {
          const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
          const d = 1 + 0.1 * Math.sin(3.1 * x + 7 * ctx.hash(k, 41)) * Math.sin(2.7 * z + 5 * ctx.hash(k, 42)) + 0.06 * Math.sin(4.3 * y + k);
          p.setXYZ(v, x * d, y * d * ap, z * d);
        }
        g.computeVertexNormals();
        return g;
      };
      for (let s = 0; s < NS; s++) {
        for (let j = 0; j < NP; j++) {
          const B = BORLAS[j];
          const col = B.tallo ? (B.h < 0.3 ? cOscura : cCeniza) : (B.k % 3 === 0 ? cCeniza2 : cCeniza);
          P.push({ geo: borla(s * 100 + j, B.tallo ? 0.95 : 0.72), color: col.clone(), grupo: "c" + s + "_" + j });
        }
        for (let j = 0; j < NF; j++) P.push({ geo: borla(s * 100 + 60 + j, 0.85), color: cPie.clone(), grupo: "f" + s + "_" + j, luz: noche ? 0.75 : 0.45 });
        P.push({ geo: new T.SphereGeometry(1, 16, 10).scale(1, 0.55, 1), color: cFuego.clone(), grupo: "d" + s, luz: 1 });
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
