// Objeto «pinoaltura» (ficha: pinoaltura.json): UN pino de las alturas (Pinus hartwegii) suelto, grande y abierto, para el
// primer plano del pinar alto; el mismo árbol que siembra la pieza `pinaraltura`, pero de cerca. Lo verificado (USAC,
// Dávila 2006): árbol grande de 20–30 m, tronco de más de 1 m de diámetro, corteza de los viejos marrón rojiza dividida en
// placas por fisuras angostas, verticales y horizontales, y las hojas en GRUPOS EN LOS ÁPICES de las ramas (la copa en
// penachos). El fuste NO es recto por obligación (ninguna fuente lo dice): cada forma se inclina y se tuerce a su modo.
// Lo demás (las raíces que asoman, los muñones de ramas secas abajo) es genérico. Sin colores escritos, sin texto.
//
// METROS (x adelante, y arriba, z a su derecha; el origen en el suelo, al pie del tronco). Lo dibuja `actor` (quieto en
// un `lugar`) o cualquier pieza con ctx.flota("pinoaltura", n, {pose}).
// TRES FORMAS por instancia (por semilla, o `pose_param.tronco` 0|1|2), cada una un grupo `t<k>` (el fuste bajo, las
// placas, las raíces, los muñones) con su COPA `c<k>` encima (el fuste alto y la punta) y cada RAMA `r<k>_<j>` (el brazo,
// sus ramillas y sus penachos) colgada de la copa: 0 = alto y casi derecho, la copa en el tercio alto; 1 = inclinado y
// torcido, la copa cargada a un lado; 2 = viejo y ancho, brazos largos y la punta aplanada. La pose apaga (escala 0) las
// otras dos. Cada penacho: un núcleo de agujas, cerdas en abanico hacia afuera y arriba y su cara de abajo en sombra.
// POSES (`est.pose`: nombre u objeto {nombre, tronco, alto, carga, periodo, fase}; los nombres del pose_param del actor):
// `mecer` (por defecto: la copa cabecea despacio con las rachas y cada rama sube y baja a su ritmo, los penachos de la
// punta más que la base; `carga` = la fuerza del viento 0–1, defecto 0.6; `periodo` = la racha, 3–20 s, defecto 7.3;
// `fase` 0–1 la desfasa) y `quieto` (nada se mueve). `tronco` = la forma 0|1|2; `alto` = la altura (20–30 m, defecto
// 25). Puro de t; desfase por instancia.
// Variantes (la del actor): el verde de las agujas: 0 verde pino hondo, 1 algo amarillento (luz alta), 2 gris verdoso.
// Sin luces: de noche, la silueta (verdes aclarados en el estilo oscuro para que se lean sobre el fondo).
(function (MAQ) {
  const H0 = 25, NR = 12, TAU = 2 * Math.PI, S_COPA = 0.34;
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + 0.5) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  const FORMAS = [
    { incl: 0.5, tuerce: 0.25, az: 0.6, s0: 0.5, s1: 0.93, largo: 0.85, sube: 1.0, R: 0.55, punta: 0.98 },    // alto y casi derecho
    { incl: 2.3, tuerce: 0.55, az: 2.2, s0: 0.44, s1: 0.92, largo: 1.0, sube: 0.9, R: 0.6, punta: 0.97 },    // inclinado y torcido
    { incl: 1.1, tuerce: 0.4, az: 4.4, s0: 0.38, s1: 0.86, largo: 1.3, sube: 0.55, R: 0.68, punta: 0.9 },    // viejo y ancho
  ];
  // el eje del fuste de la forma k en la fracción s de su alto (0 = el pie, 1 = la punta)
  const eje = (k, s) => {
    const F = FORMAS[k], Ht = H0 * 0.94, ca = Math.cos(F.az), sa = Math.sin(F.az);
    const off = F.incl * Math.pow(s, 1.5) + F.tuerce * Math.sin(3.1 * s + k), lat = F.tuerce * 0.7 * Math.sin(5.3 * s + 1.7 * k) * s;
    return [ca * off - sa * lat, s * Ht, sa * off + ca * lat];
  };
  const radio = (k, s) => { const F = FORMAS[k]; return F.R * (1 - 0.72 * s) * (1 + 0.55 * Math.exp(-s * 22)); };
  const bez = (p0, p1, p2, u) => [0, 1, 2].map((c) => (1 - u) * (1 - u) * p0[c] + 2 * (1 - u) * u * p1[c] + u * u * p2[c]);
  // LA FORMA k en números (sin THREE: los pivotes de los grupos salen de aquí al cargar)
  const PLAN = FORMAS.map((F, k) => {
    const ramas = [];
    for (let j = 0; j < NR; j++) {
      const f = j / (NR - 1), s = F.s0 + (F.s1 - F.s0) * Math.pow(f, 0.9) + (h01(k * 50 + j, 1) - 0.5) * 0.03;
      const az = j * 2.39996 + (h01(k * 50 + j, 2) - 0.5) * 0.7 + k, d = [Math.cos(az), 0, Math.sin(az)];
      const o = eje(k, s), L = H0 * (0.2 + 0.1 * h01(k * 50 + j, 3)) * (1 - 0.5 * f) * F.largo;
      // la forma 1 carga la copa hacia donde se inclina: las ramas de ese lado, más largas
      const lado = k === 1 ? 1 + 0.35 * Math.cos(az - F.az) : 1, Lb = L * lado;
      const up = (0.12 + 0.3 * f + 0.12 * h01(k * 50 + j, 4)) * F.sube, cae = (0.06 + 0.06 * h01(k * 50 + j, 5)) * (1 - f);
      const p1 = [o[0] + d[0] * Lb * 0.55, o[1] - cae * Lb, o[2] + d[2] * Lb * 0.55];
      const p2 = [o[0] + d[0] * Lb, o[1] + up * Lb, o[2] + d[2] * Lb];
      const r0 = Math.max(0.07, radio(k, s) * (0.42 - 0.1 * f)), sub = [];
      const ns = 2 + (h01(k * 50 + j, 6) < 0.55 ? 1 : 0) + (Lb > 5 ? 1 : 0);
      for (let m = 0; m < ns; m++) {
        const u = 0.4 + 0.45 * (m + 0.5) / ns + (h01(k * 50 + j, 10 + m) - 0.5) * 0.08, a = bez(o, p1, p2, u);
        const az2 = az + (m % 2 ? 1 : -1) * (0.55 + 0.45 * h01(k * 50 + j, 20 + m)), l2 = Lb * (0.3 + 0.15 * h01(k * 50 + j, 30 + m));
        sub.push({ a, b: [a[0] + Math.cos(az2) * l2, a[1] + l2 * (0.25 + 0.35 * h01(k * 50 + j, 40 + m)), a[2] + Math.sin(az2) * l2], u, az: az2 });
      }
      ramas.push({ s, az, o, p1, p2, r0, Lb, f, sub });
    }
    return { ramas, copa: eje(k, S_COPA) };
  });
  const GR = {};
  for (let k = 0; k < 3; k++) {
    GR["t" + k] = { pivote: [0, 0, 0] };
    GR["c" + k] = { pivote: PLAN[k].copa, padre: "t" + k };
    for (let j = 0; j < NR; j++) GR["r" + k + "_" + j] = { pivote: PLAN[k].ramas[j].o, padre: "c" + k };
  }
  const CERO = [0, 0, 0, 0, 0, 0, 0];
  const leer = (est) => {
    const q = est && est.pose, o = q && typeof q === "object" ? q : {}, n = typeof q === "string" ? q : o.nombre;
    const c = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
    // los nombres de pose_param son los que el actor acepta (m404): `tronco` = la forma, `carga` = el viento
    return { quieto: n === "quieto", forma: typeof o.tronco === "number" ? Math.round(c(o.tronco, 0, 2, 0)) : -1, alto: c(o.alto, 20, 30, H0),
      viento: c(o.carga, 0, 1, 0.6), fase: c(o.fase, 0, 1, -1), periodo: c(o.periodo, 3, 20, 7.3) };
  };

  MAQ.OBJETOS.pinoaltura = {
    medidas: { largo_m: 17, ancho_m: 17, alto_m: 26 },
    variantes(ctx) {
      const { tonos, lin, COL, ES } = ctx, s = ES.modo === 1 ? 1.7 : 0.82;
      const v = tonos.verde.clone().lerp(tonos.asfalto, 0.22).lerp(tonos.bien, 0.08).multiplyScalar(s);
      return [v.clone(), v.clone().lerp(tonos.campo2, 0.3).lerp(lin(COL.tierra_alta), 0.08).multiplyScalar(1.06),
        v.clone().lerp(lin(COL.costa), 0.22).multiplyScalar(0.95)];
    },
    grupos: GR,
    poses: ["mecer", "quieto"],
    pose(t, i, ctx, est) {
      const p = leer(est), G = {}, kf = p.forma >= 0 ? p.forma : Math.floor(ctx.hash(i, 401) * 3) % 3;
      const giro = TAU * ctx.hash(i, 402), e = (p.alto / H0) * (0.95 + 0.08 * ctx.hash(i, 403));
      const ph = TAU * (p.fase >= 0 ? p.fase : ctx.hash(i, 404)), v = p.quieto ? 0 : p.viento;
      // el viento sopla siempre del mismo lado del mundo: en los ejes del árbol (girado `giro`), su dirección local
      const wa = 0.9 - giro, wx = Math.cos(wa), wz = Math.sin(wa);
      for (let k = 0; k < 3; k++) {
        if (k !== kf) { G["t" + k] = CERO; G["c" + k] = CERO; for (let j = 0; j < NR; j++) G["r" + k + "_" + j] = CERO; continue; }
        G["t" + k] = [0, giro, 0, 0, 0, 0, e];
        // la copa: se recarga con la racha (lenta) y oscila (corta), alrededor del eje que cruza el viento
        const racha = 0.5 + 0.5 * Math.sin(TAU * t / p.periodo + ph) * Math.sin(TAU * t / (p.periodo * 0.51) + 0.6 * ph);
        const a = v * (0.004 + 0.012 * racha + 0.004 * Math.sin(TAU * t / 2.6 + ph));
        const lat = v * 0.003 * Math.sin(TAU * t / 3.3 + 1.3 * ph);
        G["c" + k] = [a * wz - lat * wx, 0, -a * wx - lat * wz];
        // cada rama: sube y baja (alrededor del eje horizontal que la cruza), cede hacia el viento y se tuerce apenas;
        // las de arriba y las largas, más; cada una a su ritmo
        PLAN[k].ramas.forEach((R, j) => {
          const hj = ctx.hash(i * 37 + j, 405), per = 1.6 + 0.9 * hj, ff = TAU * t / per + TAU * ctx.hash(i * 37 + j, 406);
          const amp = v * (0.022 + 0.02 * R.f) * Math.min(1.4, R.Lb / 5) * (0.7 + 0.6 * racha);
          const bob = amp * (Math.sin(ff) + 0.35 * Math.sin(2.3 * ff + 1.1)), cx = -Math.sin(R.az), cz = Math.cos(R.az);
          const cede = v * 0.03 * racha * (wx * cz - wz * cx), tor = amp * 0.4 * Math.sin(0.7 * ff + 2.0);
          G["r" + k + "_" + j] = [bob * cx + tor * Math.cos(R.az), cede, bob * cz + tor * Math.sin(R.az)];
        });
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscuro = ES.modo === 1, P = [];
      const kO = (o, d) => (oscuro ? o : d), blanco = new T.Color(1, 1, 1), hoja = (f) => blanco.clone().multiplyScalar(f);
      // la corteza parda rojiza (la misma cuenta que pinaraltura), sus fisuras oscuras y las placas, más claras y rojizas
      const corteza = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.25).lerp(tonos.linea, 0.25).multiplyScalar(kO(1.15, 0.95));
      const fisura = corteza.clone().lerp(tonos.linea, 0.35).multiplyScalar(0.72);
      const placa = corteza.clone().lerp(lin(COL.tierra_alta), 0.12).multiplyScalar(0.98);
      const alta = corteza.clone().lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(1.18);       // la corteza joven de arriba, más clara
      const seca = tonos.linea.clone().lerp(tonos.muro, 0.5).multiplyScalar(kO(1.3, 0.85));      // los muñones de ramas muertas
      const CYL = (a, b, ra, rb, seg) => {
        const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = Math.max(0.01, d.length());
        return new T.CylinderGeometry(rb, ra, l, seg || 8, 1, false)
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
          .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      };
      const CONO = (a, dir, L, r, seg) => {               // un cono que nace en a y apunta a dir (las cerdas de agujas)
        const d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
        return new T.ConeGeometry(r, L, seg || 5).translate(0, L / 2, 0)
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)).translate(a[0], a[1], a[2]);
      };
      // UN PENACHO: hojas en grupo en el ápice de una rama. Un núcleo de agujas, 9–11 cerdas en abanico (afuera y arriba)
      // y la cara de abajo en sombra; todo con el tinte de la instancia
      const penacho = (q, p, az, R, sem) => {
        const ca = Math.cos(az), sa = Math.sin(az);
        q.push({ geo: new T.IcosahedronGeometry(R * 0.66, 1).scale(1.05, 0.95, 1.05).rotateY(h01(sem, 1) * 3).translate(p[0] + ca * R * 0.15, p[1] + R * 0.12, p[2] + sa * R * 0.15),
          color: hoja(0.95 + 0.15 * h01(sem, 2)), tinte: true });
        q.push({ geo: new T.IcosahedronGeometry(R * 0.55, 1).scale(1.0, 0.5, 1.0).translate(p[0] + ca * R * 0.05, p[1] - R * 0.2, p[2] + sa * R * 0.05),
          color: hoja(0.5), tinte: true });
        const n = 12 + Math.floor(h01(sem, 3) * 4);
        for (let m = 0; m < n; m++) {
          const b = TAU * (m + 0.4 * h01(sem, 10 + m)) / n, el = 0.1 + 1.25 * h01(sem, 30 + m) - (m % 4 === 0 ? 0.55 : 0);
          const dir = [Math.cos(b) * Math.cos(el) + ca * 0.35, Math.sin(el) + 0.2, Math.sin(b) * Math.cos(el) + sa * 0.35];
          q.push({ geo: CONO([p[0], p[1] + R * 0.1, p[2]], dir, R * (0.95 + 0.4 * h01(sem, 50 + m)), R * 0.17, 5),
            color: hoja(1.02 + 0.22 * h01(sem, 70 + m)), tinte: true });
        }
      };
      const g = (grupo, q) => q.forEach((x) => { x.grupo = grupo; P.push(x); });
      for (let k = 0; k < 3; k++) {
        const F = FORMAS[k], baja = [], copa = [], NS = 10;
        // el fuste: diez tramos de 14 lados, del pie ancho (con su ensanche) a la punta; el bajo en t<k>, el alto en la copa
        for (let m = 0; m < NS; m++) {
          const s0 = m / NS * F.punta, s1 = (m + 1) / NS * F.punta;
          const c0 = eje(k, s0), c1 = eje(k, s1), col = s0 < 0.45 ? fisura : alta;
          (s0 < S_COPA - 1e-6 ? baja : copa).push({ geo: CYL(c0, c1, radio(k, s0), radio(k, s1) * 1.02, 14), color: col });
        }
        // las placas de la corteza: tablillas pardo rojizas sobre la fisura oscura, en la mitad baja del fuste
        for (let m = 0; m < 64; m++) {
          const s = 0.006 + 0.4 * Math.pow(h01(k * 300 + m, 1), 1.25), a = TAU * h01(k * 300 + m, 2), c = eje(k, s), r = radio(k, s) * 0.99;
          const alto = 0.55 + 0.6 * h01(k * 300 + m, 3), ancho = r * (0.42 + 0.3 * h01(k * 300 + m, 4)), grueso = 0.05 + 0.04 * h01(k * 300 + m, 5);
          const geo = new T.BoxGeometry(grueso, alto, ancho).rotateY(-a).translate(c[0] + Math.cos(a) * r, c[1] + alto * 0.5, c[2] + Math.sin(a) * r);
          (s < S_COPA ? baja : copa).push({ geo, color: placa.clone().multiplyScalar(0.9 + 0.16 * h01(k * 300 + m, 6)) });
        }
        // las raíces que asoman al pie: cinco o seis contrafuertes que bajan al suelo
        const nr = 5 + (k % 2);
        for (let m = 0; m < nr; m++) {
          const a = TAU * (m + 0.3 * h01(k * 40 + m, 1)) / nr, R = F.R * (2.2 + 0.9 * h01(k * 40 + m, 2));
          baja.push({ geo: CYL([Math.cos(a) * F.R * 0.5, 1.1 + 0.4 * h01(k * 40 + m, 3), Math.sin(a) * F.R * 0.5], [Math.cos(a) * R, -0.15, Math.sin(a) * R], 0.24, 0.07, 8), color: fisura.clone().multiplyScalar(1.25) });
        }
        // los muñones de ramas secas bajo la copa (el pino se poda solo): cortos, caídos, grises
        for (let m = 0; m < 5; m++) {
          const s = 0.16 + (F.s0 - 0.2) * (m + h01(k * 60 + m, 1)) / 5, a = TAU * h01(k * 60 + m, 2), c = eje(k, s), l = 0.8 + 1.4 * h01(k * 60 + m, 3);
          (s < S_COPA ? baja : copa).push({ geo: CYL(c, [c[0] + Math.cos(a) * l, c[1] - 0.25 * l, c[2] + Math.sin(a) * l], 0.07, 0.025, 6), color: seca });
        }
        // la punta: el líder con su penacho grande, derecho hacia arriba (aplanado en la forma vieja)
        const top = eje(k, F.punta);
        penacho(copa, [top[0], top[1] + 0.3, top[2]], F.az, 1.9 * (k === 2 ? 1.25 : 1), k * 999 + 7);
        g("t" + k, baja); g("c" + k, copa);
        // las ramas: el brazo en cuatro tramos que sale casi horizontal y se levanta, sus ramillas y un penacho en cada ápice
        PLAN[k].ramas.forEach((R, j) => {
          const q = [], sem = k * 1000 + j * 31;
          for (let m = 0; m < 4; m++) {
            const a = bez(R.o, R.p1, R.p2, m / 4), b = bez(R.o, R.p1, R.p2, (m + 1) / 4);
            q.push({ geo: CYL(a, b, R.r0 * (1 - 0.7 * m / 4), R.r0 * (1 - 0.7 * (m + 1) / 4), 8), color: m ? alta : corteza });
          }
          const Rp = 1.15 + 0.5 * h01(sem, 1) + 0.15 * Math.min(4, R.Lb / 3);
          penacho(q, R.p2, R.az, Rp, sem + 1);
          if (R.Lb > 4) { const mm = bez(R.o, R.p1, R.p2, 0.62); penacho(q, [mm[0], mm[1] + 0.5, mm[2]], R.az + 0.4, Rp * 0.7, sem + 9); }
          R.sub.forEach((S, m) => {
            q.push({ geo: CYL(S.a, S.b, R.r0 * 0.38, R.r0 * 0.14, 6), color: alta });
            penacho(q, S.b, S.az, Rp * (0.72 + 0.18 * h01(sem, 10 + m)), sem + 20 + m);
          });
          g("r" + k + "_" + j, q);
        });
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
