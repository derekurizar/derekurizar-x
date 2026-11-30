// Pieza «barrancopuente» (ficha: barrancopuente.json; reglas: scripts/maqueta_tipos/barrancopuente.py): el corte de un
// barranco urbano genérico bajo un puente de vigas de acero. Sin lugar real: el trazo es ilustrativo y nada lleva nombre.
// Centrada en `lugar` (el centro del puente) y orientada por `rumbo` (u: a lo largo del puente, de la ladera habitada —
// oeste, u < 0— a la de relleno —este—; v: a su izquierda, río abajo). Todo en METROS × `tamano`.
// - EL TERRENO (la misma cuenta que barrancopuente.py → Geo): la ciudad arriba en los dos bordes (meseta a 42 m), la
//   ladera oeste en terrazas, el fondo con el río angosto y turbio, la ladera este de relleno de tierra con basura y, si
//   se pide, la calzada pegada al borde este, con baranda metálica y faroles, que baja junto al puente. En `corte`, el
//   bloque termina en paredes con sus capas de tierra (bloque-diagrama).
// - EL PUENTE: tablero con banqueta y baranda, cuatro vigas de acero (gris de pintura gastada, sin afirmar color) más
//   hondas sobre las dos pilas genéricas (voladizo), arriostres en cruz, dos estribos y postes de luz.
// - EL BARRIO: decenas de casas de block, madera y lámina apiñadas en terrazas, techos de lámina (algunos con maderas y
//   sillas viejas encima), alguna con tinaco o ropa tendida; la vereda en zigzag con gradas y una escalera empinada; la
//   calle pavimentada de arriba con puestos de comida (humo) y una iglesia pequeña. LA CASA BAJO LA VIGA: dos plantas
//   (lámina gris abajo, madera arriba) con el techo de lámina corrugada gris 3 m bajo la viga; va en el acento al resaltar la pieza (o ella sola, con `elemento`: m501) y vibra cuando pasa
//   un vehículo pesado por el tablero (los suyos o los de un `flujo` por sus caminos).
// - CON VIDA (seek puro): vecinos que suben y bajan la vereda y la escalera, vendedores, vehículos en el tablero, el río
//   que corre, el humo de los puestos; de noche, ventanas, faroles, postes del puente y faros.
// La pieza PUBLICA su relieve, sus lugares y sus caminos (barrancopuente.py). Sin colores escritos: tonos y COL.
(function (MAQ) {
  const Z0 = 42, ZF = 2, FW = 9, RW = 3.5, UCW = 9, UA = 240, VA = 200, FD = 60, UP = 40, NT = 10, HC = 5.8, ZD = Z0 + 0.9;
  const TAU = 2 * Math.PI;
  const VEH = ["carro", "camion", "carro", "bus", "carro", "camion", "carro", "carro", "bus", "carro"];
  const PESADO = { camion: 1, bus: 1, trailer: 1, furgon: 0.5, camionsacos: 1, buspasajeros: 1 };
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  // la cuenta del terreno y del puente (espejo de barrancopuente.py → Geo)
  const geo = (ph, calz, corte) => {
    const UW = (v) => -105 + 6 * Math.sin(v / 80 + ph);
    const UE = (v) => 95 + 5 * Math.sin(v / 70 + 2 * ph);
    const UR = (v) => 26 + 6 * Math.sin(v / 95 + ph);
    const zc = (v) => (calz ? Z0 - 14 * liso(20, VA, v) : Z0);
    const sO = (u, v) => { const a = UR(v) - FW; return Math.min(1, Math.max(0, (a - u) / (a - UW(v)))); };
    const sE = (u, v) => { const a = UR(v) + FW; return Math.min(1, Math.max(0, (u - a) / (UE(v) - a))); };
    const oeste = (u, v) => {
      const s = sO(u, v), x = s * NT, i = Math.min(NT, Math.floor(x)), f = x - i, zt = (i + liso(0.7, 1, f)) / NT;
      return ZF + (Z0 - ZF) * (0.35 * Math.pow(s, 0.85) + 0.65 * zt);
    };
    const este = (u, v) => {
      const s = sE(u, v), top = zc(v), bump = 1.5 * Math.sin(u / 11 + ph) * Math.sin(v / 15 + 2 * ph) * 4 * s * (1 - s);
      return ZF + (top - ZF) * Math.pow(s, 1.25) + bump;
    };
    const base = (u, v) => {
      const uw = UW(v), ue = UE(v), ur = UR(v);
      if (u <= uw) return Z0;
      if (u >= ue) return calz && u < ue + UCW ? zc(v) : Z0;
      const du = u - ur;
      if (Math.abs(du) < FW) return ZF - 1.6 * (1 - liso(RW - 1, RW + 1.5, Math.abs(du)));
      return du < 0 ? oeste(u, v) : este(u, v);
    };
    const fade = (u, v) => (corte ? 1 : liso(-UA - FD, -UA, u) * liso(UA + FD, UA, u) * liso(-VA - FD, -VA, v) * liso(VA + FD, VA, v));
    const alto = (u, v) => base(u, v) * fade(u, v);
    const dG = (u) => 3.0 + 3.2 * Math.exp(-Math.pow((Math.abs(u) - UP) / 26, 2));
    const gb = (u) => ZD - 0.6 - dG(u);
    const U0 = UW(0) - 3, U1 = UE(0) + 3;
    let uh;
    { let a = UW(0) + 10, b = -UP - 8; const g = (u) => base(u, 0) + HC + 3 - gb(u);
      if (g(a) * g(b) > 0) uh = -62; else { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (g(a) * g(m) <= 0) b = m; else a = m; } uh = (a + b) / 2; } }
    const zb = gb(uh) - 3 - HC;
    const zcamino = (u, v) => (u >= U0 && u <= U1 ? ZD : alto(u, v) + 0.05);
    const vereda = () => {
      const pts = [[UW(14) - 4, 14]], a = UW(30) + 2, b = UR(30) - FW - 2, K = 6;
      for (let i = 1; i <= K; i++) pts.push([a + (b - a) * i / K, i % 2 ? 46 : 14]);
      pts.push([UR(30) - FW + 1.5, 30]);
      return pts;
    };
    return { UW, UE, UR, zc, sO, sE, base, fade, alto, dG, gb, U0, U1, uh, zb, zcamino, vereda };
  };
  MAQ.BARRANCO = { geo, Z0, ZF, FW, RW, UCW, UA, VA, UP, HC, ZD, piezas: {} };

  MAQ.PIEZAS.barrancopuente = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const neg = (d) => [-d[0], -d[1], -d[2]], UP3 = [0, 1, 0];
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.82);
      const cTierra2 = lin(COL.tierra_alta).lerp(cTierra, 0.5).multiplyScalar(oscuro ? 0.95 : 0.88);
      const cRelleno = cTierra.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.92);
      const cLodo = cTierra.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(0.7);
      const cAgua = tonos.agua.clone().lerp(lin(COL.tierra_media), 0.55).lerp(tonos.bien, 0.12).multiplyScalar(oscuro ? 0.9 : 0.72);
      const cEspuma = cAgua.clone().lerp(tonos.arena, 0.5).multiplyScalar(1.25);
      const cPasto = tonos.campo.clone().lerp(tonos.campo2, 0.4), cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.4 : dia ? 0.85 : 0.95);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cAcero = tonos.muro.clone().lerp(tonos.asfalto, 0.5).lerp(tonos.arena, 0.12).multiplyScalar(oscuro ? 1.1 : 0.9);
      const cAcero2 = cAcero.clone().multiplyScalar(0.72);
      const cConc = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(oscuro ? 1.1 : 1.0);
      const cAsf = tonos.asfalto.clone().lerp(tonos.pavimento, oscuro ? 0.22 : 0.1);
      const cRaya = lin(ES.modo === 4 ? COL.linea : COL.costa);
      const cCiudadSuelo = tonos.pavimento.clone().lerp(tonos.calle, 0.4);
      const cBlock = tonos.pavimento.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 1.05 : 0.95);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.25).lerp(lin(COL.costa), 0.12).multiplyScalar(oscuro ? 1.15 : 1.02);
      const cOxido = tonos.mal.clone().lerp(lin(COL.tierra_media), 0.6).lerp(tonos.medio, 0.15).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cPintura = [tonos.secundario.clone().lerp(tonos.muro, 0.55), tonos.medio.clone().lerp(tonos.muro, 0.6), tonos.bien.clone().lerp(tonos.muro, 0.6), lin(COL.costa).lerp(tonos.muro, 0.4)];
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.22);
      const cEdif = [tonos.muro.clone(), tonos.muro.clone().lerp(tonos.pavimento, 0.5), tonos.muro.clone().lerp(lin(COL.tierra_alta), 0.3), tonos.techo.clone().lerp(tonos.muro, 0.6)];
      const cLuz = lin(COL.luces), cHumo = tonos.muro.clone().lerp(lin(COL.costa), 0.5);
      const cTinaco = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 2.2 : 1.0);
      const cRopa = [tonos.medio.clone(), tonos.bien.clone().lerp(tonos.muro, 0.3), lin(COL.costa).lerp(tonos.muro, 0.3), tonos.secundario.clone().lerp(tonos.muro, 0.3)];
      const cBasura = [tonos.muro.clone().multiplyScalar(0.9), lin(COL.costa).lerp(cTierra, 0.5), tonos.secundario.clone().lerp(cTierra, 0.6), tonos.medio.clone().lerp(cTierra, 0.6), tonos.asfalto.clone(), tonos.bien.clone().lerp(cTierra, 0.6)];
      const cLona = tonos.secundario.clone().lerp(tonos.muro, 0.35);
      // la lámina galvanizada gris de la casa bajo la viga: el gris neutro de cLamina (sin tinte cálido), apenas frío
      const gris = (c, k) => { const g = (c.r + c.g + c.b) / 3; return new THREE.Color(g, g, g).lerp(lin(COL.costa), 0.06).multiplyScalar(k); };
      const cGalv = gris(cLamina, oscuro ? 1.05 : 0.98), cGalvP = gris(cLamina.clone().lerp(tonos.asfalto, 0.25), oscuro ? 0.95 : 0.86);
      const cMaderaVieja = cMadera.clone().lerp(gris(cMadera, 1.1), 0.6);   // tabla gastada por el sol: que no se lea como ladrillo
      const cAcento = tonos.acento.clone();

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
      const tubo = (acc, A, B, r, seg, col) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * r), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
          cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
        }
      };
      const disco = (acc, P, r, seg, col) => {
        for (let i = 0; i < seg; i++) { const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
          cara(acc, [P, [P[0] + r * Math.cos(a0), P[1], P[2] + r * Math.sin(a0)], [P[0] + r * Math.cos(a1), P[1], P[2] + r * Math.sin(a1)], P], col, UP3); }
      };
      const gema = (acc, P, rx, ry, rz, rot, col) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
        for (let i = 0; i < oct.length; i += 9) {
          const v = [];
          for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
          const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
          const q = acc.pos.length / 3;
          for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
          acc.idx.push(q, q + 1, q + 2);
        }
      };
      const lamina = (acc, P, C) => {
        const R = P.length, Cn = P[0].length, q0 = acc.pos.length / 3;
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) {
          const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = P[i][Math.max(0, j - 1)], d = P[i][Math.min(Cn - 1, j + 1)];
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx / n, ny / n, nz / n), col = C[i][j];
          acc.pos.push(...P[i][j]); acc.col.push(col.r * l, col.g * l, col.b * l);
        }
        for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < Cn; j++) {
          const a = q0 + i * Cn + j, b = a + 1, c = a + Cn, d = c + 1;
          acc.idx.push(a, c, b, b, c, d);
        }
      };
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla), CALZ = p.calzada !== false, CORTE = (p.encuadre || "corte") === "corte";
        const BARANDA = p.baranda !== false, DESP = p.despejar !== false, TIEMBLA = p.tiembla !== false;
        const G = geo(ph, CALZ, CORTE);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const Eg = (u, v, lev) => E(u, v, G.alto(u, v) + lev);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const MALLA_DE = new Map();                             // acumulador → su malla (m502: las casas publican sus vértices)
        const poner = (acc, op, orden) => { const mat = malla.material(op || {}); mats.push(mat); const m = malla.poner(acc, mat, orden); MALLA_DE.set(acc, m); return { mat, m }; };
        const nueva = () => malla.nueva();
        const tierra = nueva(), suelos = nueva(), solido = nueva(), muros = nueva(), techos = nueva(), huecos = nueva(), focos = nueva(), veg = nueva(), acero = nueva(), asf = nueva(), agua = nueva(), casaP = nueva();
        const brillos = [], humos = [];
        const m = CORTE ? 0 : FD, E0 = -UA - m, E1 = UA + m, F0 = -VA - m, F1 = VA + m;

        // ================= el terreno: filas en v, columnas por zonas (densas en la ladera habitada)
        const cols = [];
        const zona = (n, a, b) => { for (let j = 0; j <= n; j++) cols.push([a, b, j / n]); };
        // cada columna: [zona, , f]; zonas: 0 meseta oeste, 1 ladera oeste, 2 fondo, 3 ladera este, 4 calzada, 5 meseta este
        zona(14, 0, 0); zona(80, 1, 0); zona(12, 2, 0); zona(30, 3, 0); if (CALZ) zona(3, 4, 0); zona(14, 5, 0);
        const uCol = (z, f, v) => {
          const uw = G.UW(v), ue = G.UE(v), ur = G.UR(v), e5 = ue + (CALZ ? UCW + 0.12 : 0.01);
          if (z === 0) return E0 + (uw - 0.01 - E0) * f;
          if (z === 1) return uw + (ur - FW - uw) * f;
          if (z === 2) return ur - FW + 2 * FW * f;
          if (z === 3) return ur + FW + (ue - 0.02 - ur - FW) * f;
          if (z === 4) return ue + (UCW - 0.12) * f;
          return e5 + (E1 - e5) * f;
        };
        const tonoSuelo = (u, v, h) => {
          const uw = G.UW(v), ue = G.UE(v), ur = G.UR(v), n1 = ruido(u, v, 30, 11), n2 = ruido(u, v, 6, 12);
          let c;
          if (u <= uw || (u >= ue + (CALZ ? UCW : 0))) c = cCiudadSuelo.clone().lerp(cPasto, 0.12 * n1);
          else if (CALZ && u >= ue) c = cConc.clone().multiplyScalar(0.8);
          else if (Math.abs(u - ur) < FW) c = cLodo.clone().lerp(cPasto, 0.25 * n1 * liso(RW, FW, Math.abs(u - ur)));
          else if (u < ur) {
            // la ladera habitada: las terrazas de tierra apisonada, los taludes más oscuros y matorral suelto
            const s = G.sO(u, v), f = (s * NT) % 1, talud = liso(0.62, 0.8, f) * (1 - liso(0.97, 1, f));
            c = cTierra.clone().lerp(cTierra2, 0.4 * n1).lerp(cRelleno, 0.6 * talud).lerp(cPasto, 0.22 * n2 * (1 - talud));
          } else c = cRelleno.clone().lerp(cTierra2, 0.3 * n1).lerp(cBasura[Math.floor(n2 * 5.99)], 0.12).lerp(cPasto, 0.18 * liso(0.6, 0.9, n1));
          return c.multiplyScalar(0.92 + 0.1 * n2);
        };
        const Pt = [], Ct = [];
        for (let v = F0; v <= F1 + 0.01; v += 3) {
          const fila = [], filc = [];
          for (const [z, , f] of cols) {
            const u = uCol(z, f, v), h = G.alto(u, v), lad = z === 1 || z === 3 ? 0.25 * (ruido(u, v, 5, 3) - 0.5) : 0;
            fila.push(E(u, v, h + lad)); filc.push(tonoSuelo(u, v, h));
          }
          Pt.push(fila); Ct.push(filc);
        }
        lamina(tierra, Pt, Ct);
        // en corte: las paredes del bloque con sus capas de tierra
        if (CORTE) {
          const capa = (y) => { const k = Math.floor(y / 5.5); return (k % 2 ? cTierra : cTierra2).clone().lerp(cLodo, k % 3 === 0 ? 0.35 : 0).multiplyScalar(0.62 + 0.06 * (k % 3)); };
          const pared = (pts) => {               // pts: [[u, v], …] a lo largo del borde
            const P = [], C = [], NR = 8;
            for (let i = 0; i <= NR; i++) { const f = [], fc = [];
              for (const [u, v] of pts) { const h = G.alto(u, v), y = h * (1 - i / NR) - 0.4 * (i / NR); f.push(E(u, v, y)); fc.push(capa(Math.max(0, y))); }
              P.push(f); C.push(fc); }
            lamina(solido, P, C);
          };
          const borde = (a, b, n) => { const out = []; for (let i = 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return out; };
          const filaV = (v) => cols.map(([z, , f]) => [uCol(z, f, v), v]);
          pared(filaV(F0)); pared(filaV(F1));
          pared(borde([E0, F0], [E0, F1], 30)); pared(borde([E1, F0], [E1, F1], 30));
        }

        // ================= el río: la lámina turbia y la orilla mojada
        {
          const P = [], C = [];
          for (let v = F0 + (CORTE ? 0 : 20); v <= F1 - (CORTE ? 0 : 20) + 0.01; v += 4) {
            const ur = G.UR(v), hW = (ZF - 1.05) * G.fade(ur, v), f = [], fc = [];
            for (const d of [-1, -0.5, 0, 0.5, 1]) { f.push(E(ur + d * (RW + 0.4), v, hW)); fc.push(cAgua.clone().multiplyScalar(0.92 + 0.1 * ruido(ur + d, v, 8, 13))); }
            P.push(f); C.push(fc);
          }
          lamina(agua, P, C);
        }

        // ================= piedras, basura y matorral
        for (let k = 0; k < 520; k++) {              // basura del relleno (ladera este y los bajos de la oeste)
          const lado = hz(k, 20) < 0.72, v = F0 + 20 + (F1 - F0 - 40) * hz(k, 21);
          const u = lado ? G.UR(v) + FW + (G.UE(v) - G.UR(v) - FW) * Math.pow(hz(k, 22), 0.9) : G.UR(v) - FW - (G.UR(v) - FW - G.UW(v)) * 0.3 * hz(k, 22);
          if (Math.abs(v) < 9 && u > G.U0 && u < G.U1 && hz(k, 23) < 0.5) continue;
          const rr = 0.25 + 0.6 * hz(k, 24);
          gema(solido, Eg(u, v, rr * 0.25), rr * 1.3 * M, rr * 0.5 * M, rr * M, TAU * hz(k, 25), cBasura[k % cBasura.length].clone().multiplyScalar(0.7 + 0.4 * hz(k, 26)));
        }
        for (let k = 0; k < 140; k++) {              // piedras en el cauce
          const v = F0 + (F1 - F0) * hz(k, 27), u = G.UR(v) + (hz(k, 28) - 0.5) * 2 * (FW - 1), rr = 0.4 + 1.0 * hz(k, 29);
          gema(solido, Eg(u, v, rr * 0.2), rr * 1.2 * M, rr * 0.6 * M, rr * M, TAU * hz(k, 30), tonos.muro.clone().lerp(cLodo, 0.5).multiplyScalar(0.7 + 0.35 * hz(k, 31)));
        }
        const frondoso = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.3 * M, P[2]], [P[0], P[1] + al * 0.6 * M, P[2]], 0.04 * al * M, 6, cTronco);
          for (let j = 0; j < 3; j++) { const a = TAU * hz(k, 50 + j), rr = j ? al * 0.2 : 0;
            gema(veg, [P[0] + Math.cos(a) * rr * M, P[1] + al * (0.74 - 0.08 * j) * M, P[2] + Math.sin(a) * rr * M], al * 0.32 * M, al * 0.24 * M, al * 0.3 * M, a,
              cCopa.clone().multiplyScalar(0.82 + 0.28 * hz(k, 53 + j))); }
        };
        const banano = (P, al, k) => {
          tubo(veg, [P[0], P[1] - 0.2 * M, P[2]], [P[0], P[1] + al * M, P[2]], 0.12 * M, 6, cPasto.clone().multiplyScalar(0.8));
          for (let j = 0; j < 5; j++) { const a = TAU * (j / 5 + hz(k, 60));
            gema(veg, [P[0] + Math.cos(a) * 0.9 * M, P[1] + (al + 0.1) * M, P[2] + Math.sin(a) * 0.9 * M], 1.1 * M, 0.12 * M, 0.35 * M, -a, cCopa.clone().lerp(tonos.bien, 0.2).multiplyScalar(0.9 + 0.2 * hz(k, 61 + j))); }
        };
        for (let k = 0; k < 110; k++) {              // matorral y árboles en la ladera este y en las orillas
          const v = F0 + 15 + (F1 - F0 - 30) * hz(k, 32), lado = hz(k, 33) < 0.65;
          const u = lado ? G.UR(v) + FW + 2 + (G.UE(v) - G.UR(v) - FW - 6) * hz(k, 34) : G.UR(v) + (hz(k, 34) < 0.5 ? -1 : 1) * (FW - 1.5);
          if (Math.abs(v) < 12 && u > G.U0 && u < G.U1) continue;
          if (CALZ && Math.abs(v - 60) < 8 && u > G.UR(v)) continue;           // el sitio de la caída queda libre
          if (hz(k, 35) < 0.55) gema(veg, Eg(u, v, 0.6), (1.2 + hz(k, 36)) * M, 0.9 * M, (1.1 + hz(k, 37)) * M, TAU * hz(k, 38), cCopa.clone().lerp(cPasto, 0.4).multiplyScalar(0.8 + 0.3 * hz(k, 39)));
          else frondoso(Eg(u, v, 0), 5 + 5 * hz(k, 40), k + 700);
        }

        // ================= el puente: tablero, banquetas, baranda, vigas de acero, arriostres, pilas y estribos
        const tW = [-uy, 0, -ux], sW = [ux, 0, -uy];                       // los ejes del puente en three: +v y +u
        {
          const N = 60, us = []; for (let i = 0; i <= N; i++) us.push(G.U0 + (G.U1 - G.U0) * i / N);
          for (let i = 0; i < N; i++) {
            const a = us[i], b = us[i + 1];
            cara(asf, [E(a, -6, ZD), E(b, -6, ZD), E(b, 6, ZD), E(a, 6, ZD)], cAsf, null);              // la carpeta
            for (const sg of [1, -1]) {
              cara(muros, [E(a, sg * 6, ZD + 0.22), E(b, sg * 6, ZD + 0.22), E(b, sg * 7.6, ZD + 0.22), E(a, sg * 7.6, ZD + 0.22)], cConc, null);   // banqueta
              cara(muros, [E(a, sg * 6, ZD), E(b, sg * 6, ZD), E(b, sg * 6, ZD + 0.22), E(a, sg * 6, ZD + 0.22)], cConc.clone().multiplyScalar(0.85), sg > 0 ? neg(tW) : tW);
              cara(muros, [E(a, sg * 7.6, ZD - 0.6), E(b, sg * 7.6, ZD - 0.6), E(b, sg * 7.6, ZD + 0.22), E(a, sg * 7.6, ZD + 0.22)], cConc.clone().multiplyScalar(0.8), sg > 0 ? tW : neg(tW));
              // la baranda: pasamanos y riel de acero
              for (const y of [0.55, 1.1]) cara(acero, [E(a, sg * 7.45, ZD + 0.22 + y), E(b, sg * 7.45, ZD + 0.22 + y), E(b, sg * 7.45, ZD + 0.3 + y), E(a, sg * 7.45, ZD + 0.3 + y)], cAcero, sg > 0 ? tW : neg(tW));
              if (i % 2 === 0) tubo(acero, E(a, sg * 7.45, ZD + 0.22), E(a, sg * 7.45, ZD + 1.38), 0.05 * M, 6, cAcero2);
            }
            cara(muros, [E(a, -7.6, ZD - 0.6), E(b, -7.6, ZD - 0.6), E(b, 7.6, ZD - 0.6), E(a, 7.6, ZD - 0.6)], cConc.clone().multiplyScalar(0.5), [0, -1, 0]);
            // rayas: la central doble y las de carril
            if (i % 2 === 0) for (const t of [-3, 3]) cara(asf, [E(a, t - 0.08, ZD + 0.02), E(a + (b - a) * 0.8, t - 0.08, ZD + 0.02), E(a + (b - a) * 0.8, t + 0.08, ZD + 0.02), E(a, t + 0.08, ZD + 0.02)], cRaya.clone().multiplyScalar(0.85), null);
            for (const t of [-0.12, 0.12]) cara(asf, [E(a, t - 0.05, ZD + 0.02), E(b, t - 0.05, ZD + 0.02), E(b, t + 0.05, ZD + 0.02), E(a, t + 0.05, ZD + 0.02)], cRaya, null);
            // las cuatro vigas: alma y patines, de canto variable (más hondas sobre las pilas)
            for (const tg of [-5.4, -1.8, 1.8, 5.4]) {
              const ya = G.gb(a), yb = G.gb(b), yt = ZD - 0.6;
              for (const sg of [1, -1]) cara(acero, [E(a, tg + sg * 0.06, ya + 0.1), E(b, tg + sg * 0.06, yb + 0.1), E(b, tg + sg * 0.06, yt), E(a, tg + sg * 0.06, yt)], cAcero.clone().multiplyScalar(sg > 0 ? 1 : 0.92), sg > 0 ? tW : neg(tW));
              cara(acero, [E(a, tg - 0.45, ya), E(b, tg - 0.45, yb), E(b, tg + 0.45, yb), E(a, tg + 0.45, ya)], cAcero2, [0, -1, 0]);
              for (const sg of [1, -1]) cara(acero, [E(a, tg + sg * 0.45, ya), E(b, tg + sg * 0.45, yb), E(b, tg + sg * 0.45, yb + 0.12), E(a, tg + sg * 0.45, ya + 0.12)], cAcero2, sg > 0 ? tW : neg(tW));
              if (i % 3 === 0) for (const sg of [1, -1]) cara(acero, [E(a, tg + sg * 0.08, ya + 0.1), E(a + 0.12, tg + sg * 0.08, ya + 0.1), E(a + 0.12, tg + sg * 0.32, yt), E(a, tg + sg * 0.32, yt)], cAcero2, sW);   // atiesadores
            }
            // arriostres en cruz entre vigas, cada tres tramos
            if (i % 3 === 1) for (const [t0, t1] of [[-5.4, -1.8], [-1.8, 1.8], [1.8, 5.4]]) {
              const yl = G.gb(a) + 0.3, yt = ZD - 0.9;
              tubo(acero, E(a, t0, yl), E(a, t1, yt), 0.07 * M, 5, cAcero2); tubo(acero, E(a, t0, yt), E(a, t1, yl), 0.07 * M, 5, cAcero2);
              tubo(acero, E(a, t0, yl), E(a, t1, yl), 0.06 * M, 5, cAcero2);
            }
          }
          // las dos pilas genéricas: dos columnas de concreto con su cabezal bajo las vigas
          for (const uP of [-UP, UP]) {
            const yT = G.gb(uP);
            for (const tc of [-4.2, 4.2]) { const yb = G.base(uP, tc) - 0.6; tubo(muros, E(uP, tc, yb), E(uP, tc, yT - 1.1), 0.9 * M, 16, cConc.clone().multiplyScalar(0.86)); }
            const B = [[-1.2, -7], [1.2, -7], [1.2, 7], [-1.2, 7]];
            cara(muros, B.map(([s, t]) => E(uP + s, t, yT)), cConc, null);
            for (const s of [-1.2, 1.2]) cara(muros, [E(uP + s, -7, yT - 1.2), E(uP + s, 7, yT - 1.2), E(uP + s, 7, yT), E(uP + s, -7, yT)], cConc.clone().multiplyScalar(0.8), s > 0 ? sW : neg(sW));
            for (const t of [-7, 7]) cara(muros, [E(uP - 1.2, t, yT - 1.2), E(uP + 1.2, t, yT - 1.2), E(uP + 1.2, t, yT), E(uP - 1.2, t, yT)], cConc.clone().multiplyScalar(0.7), t > 0 ? tW : neg(tW));
          }
          // los estribos: un bloque de concreto en cada borde, con aleros
          for (const [uE, sg] of [[G.U0, 1], [G.U1, -1]]) {
            const ua = uE - sg * 6, ub = uE + sg * 3, yb = Math.min(G.base(ub, 0), G.base(uE, 0)) - 6, yt = ZD - 0.6;
            for (const [u0, u1] of [[ua, ub]]) {
              cara(muros, [E(ub, -8.4, yb), E(ub, 8.4, yb), E(ub, 8.4, yt), E(ub, -8.4, yt)], cConc.clone().multiplyScalar(0.82), sg > 0 ? sW : neg(sW));
              for (const t of [-8.4, 8.4]) cara(muros, [E(u0, t, yb), E(u1, t, yb), E(u1, t, yt), E(u0, t, yt)], cConc.clone().multiplyScalar(0.72), t > 0 ? tW : neg(tW));
              for (let y = yb + 1.6; y < yt; y += 1.6) cara(muros, [E(ub + sg * 0.03, -8.4, y), E(ub + sg * 0.03, 8.4, y), E(ub + sg * 0.03, 8.4, y + 0.06), E(ub + sg * 0.03, -8.4, y + 0.06)], cConc.clone().multiplyScalar(0.6), sg > 0 ? sW : neg(sW));
            }
          }
          // postes de luz del puente
          for (let i = 0; i <= 8; i++) {
            const u = G.U0 + 8 + (G.U1 - G.U0 - 16) * i / 8, sg = i % 2 ? 1 : -1, B = E(u, sg * 7.2, ZD + 0.2), T = E(u, sg * 7.2, ZD + 8.5), A = E(u, sg * 5.6, ZD + 8.6);
            tubo(acero, B, T, 0.1 * M, 8, cAcero2); tubo(acero, T, A, 0.06 * M, 5, cAcero2);
            const L = E(u, sg * 5.4, ZD + 8.45);
            gema(noche ? focos : acero, L, 0.4 * M, 0.14 * M, 0.25 * M, r, noche ? cLuz : cAcero);
            if (noche) brillos.push([L[0], L[1] - 0.3 * M, L[2], 1.8]);
          }
        }
        // las vías de acceso sobre la meseta (la avenida que sigue del puente) y su raya
        const tiraU = (acc, ua, ub, t0, t1, col, lev) => {
          for (let u = ua; u < ub - 0.01; u += 6) { const u2 = Math.min(ub, u + 6);
            cara(acc, [E(u, t0, G.alto(u, t0) + lev), E(u2, t0, G.alto(u2, t0) + lev), E(u2, t1, G.alto(u2, t1) + lev), E(u, t1, G.alto(u, t1) + lev)], col, null); }
        };
        for (const [ua, ub] of [[E0, G.U0 - 5], [G.U1 + 5, E1]]) {
          tiraU(asf, ua, ub, -7.5, 7.5, cAsf, 0.06);
          tiraU(asf, ua, ub, -0.12, 0.12, cRaya, 0.09);
          tiraU(muros, ua, ub, 7.5, 9.6, cConc, 0.22); tiraU(muros, ua, ub, -9.6, -7.5, cConc, 0.22);
        }
        // tramo entre el estribo y la meseta (sobre el estribo)
        for (const [ua, ub] of [[G.U0 - 5, G.U0], [G.U1, G.U1 + 5]]) cara(asf, [E(ua, -7.5, ZD), E(ub, -7.5, ZD), E(ub, 7.5, ZD), E(ua, 7.5, ZD)], cAsf, null);

        // ================= la calzada del borde este: asfalto que baja, baranda metálica, muro y faroles
        if (CALZ) {
          for (let v = F0 + 1; v < F1 - 1; v += 4) {
            const v2 = v + 4, a0 = G.UE(v), a1 = G.UE(v2), z0 = G.zc(v) * G.fade(a0, v), z1 = G.zc(v2) * G.fade(a1, v2);
            if (Math.abs(v) < 9.6 || Math.abs(v2) < 9.6) continue;
            cara(asf, [E(a0 + 0.6, v, z0 + 0.06), E(a1 + 0.6, v2, z1 + 0.06), E(a1 + UCW - 0.6, v2, z1 + 0.06), E(a0 + UCW - 0.6, v, z0 + 0.06)], cAsf, null);
            if (Math.floor(v / 4) % 2 === 0) cara(asf, [E(a0 + UCW / 2 - 0.08, v, z0 + 0.09), E(a1 + UCW / 2 - 0.08, v2, z1 + 0.09), E(a1 + UCW / 2 + 0.08, v2, z1 + 0.09), E(a0 + UCW / 2 + 0.08, v, z0 + 0.09)], cRaya, null);
            // el muro de contención del lado de la ciudad (donde la calzada va bajo la meseta)
            const zt0 = Z0 * G.fade(a0 + UCW, v), zt1 = Z0 * G.fade(a1 + UCW, v2);
            if (zt0 - z0 > 0.3 || zt1 - z1 > 0.3) cara(muros, [E(a0 + UCW, v, z0), E(a1 + UCW, v2, z1), E(a1 + UCW, v2, zt1 + 0.5), E(a0 + UCW, v, zt0 + 0.5)], cConc.clone().multiplyScalar(0.78 + 0.06 * (Math.floor(v / 4) % 2)), neg(sW));
            if (BARANDA) {
              for (const y of [0.5, 0.95]) cara(acero, [E(a0 + 0.35, v, z0 + y), E(a1 + 0.35, v2, z1 + y), E(a1 + 0.35, v2, z1 + y + 0.14), E(a0 + 0.35, v, z0 + y + 0.14)], cAcero, neg(sW));
              tubo(acero, E(a0 + 0.35, v, z0), E(a0 + 0.35, v, z0 + 1.1), 0.06 * M, 6, cAcero2);
            }
            if (Math.round(v + 400) % 32 === 1) {          // faroles del lado de la ciudad
              const uF = a0 + UCW - 0.8, B = E(uF, v, z0), T = E(uF, v, z0 + 7.5), A = E(uF - 2, v, z0 + 7.6), L = E(uF - 2.1, v, z0 + 7.45);
              tubo(acero, B, T, 0.1 * M, 8, cAcero2); tubo(acero, T, A, 0.06 * M, 5, cAcero2);
              gema(noche ? focos : acero, L, 0.35 * M, 0.14 * M, 0.25 * M, r, noche ? cLuz : cAcero);
              if (noche) brillos.push([L[0], L[1] - 0.3 * M, L[2], 1.6]);
            }
          }
        }

        // ================= marcos y cajas para lo construido (s a lo largo de `ang` en el plano local; y sobre y0 local)
        const marco = (cu, cv, ang, y0) => {
          const a = ang + r, ax = Math.cos(a), ay = Math.sin(a), [cx, cy] = W2(cu, cv), Y0 = ctx.suelo(cx, cy) + y0 * M;
          const F = (s, t, y) => [cx + (ax * s - ay * t) * M, Y0 + y * M, -(cy + (ay * s + ax * t) * M)];
          const L2 = (s, t) => [cu + Math.cos(ang) * s - Math.sin(ang) * t, cv + Math.sin(ang) * s + Math.cos(ang) * t];
          return { F, L2, S: [ax, 0, -ay], T: [-ay, 0, -ax] };
        };
        const caja = (acc, B, s0, s1, t0, t1, y0, y1, col, sinTapa) => {
          const F = B.F;
          if (!sinTapa) cara(acc, [F(s0, t0, y1), F(s1, t0, y1), F(s1, t1, y1), F(s0, t1, y1)], col, UP3);
          cara(acc, [F(s1, t0, y0), F(s1, t1, y0), F(s1, t1, y1), F(s1, t0, y1)], col.clone().multiplyScalar(0.97), B.S);
          cara(acc, [F(s0, t0, y0), F(s0, t1, y0), F(s0, t1, y1), F(s0, t0, y1)], col.clone().multiplyScalar(0.97), neg(B.S));
          cara(acc, [F(s0, t1, y0), F(s1, t1, y0), F(s1, t1, y1), F(s0, t1, y1)], col, B.T);
          cara(acc, [F(s0, t0, y0), F(s1, t0, y0), F(s1, t0, y1), F(s0, t0, y1)], col, neg(B.T));
        };
        const vano = (acc, B, tf, lado, s0, s1, y0, y1, prendido, reja) => {
          const F = B.F, t = tf + lado * 0.04, ref = lado > 0 ? B.T : neg(B.T);
          cara(prendido ? focos : (acc || huecos), [F(s0, t, y0), F(s1, t, y0), F(s1, t, y1), F(s0, t, y1)], prendido ? cLuz : cHueco, ref);
          if (reja) for (let q = 1; q < 3; q++) { const ss = s0 + (s1 - s0) * q / 3; cara(acc || muros, [F(ss - 0.03, t + lado * 0.02, y0), F(ss + 0.03, t + lado * 0.02, y0), F(ss + 0.03, t + lado * 0.02, y1), F(ss - 0.03, t + lado * 0.02, y1)], cMadera, ref); }
          if (prendido) brillos.push([...F((s0 + s1) / 2, tf + lado * 0.5, (y0 + y1) / 2), 1]);
        };
        // techo de lámina acanalada a un agua (baja de t1 a t0), con alero y franjas
        const lamTecho = (acc, B, s0, s1, t0, t1, yA, yB, col) => {
          const F = B.F, n = Math.max(4, Math.min(14, Math.round((s1 - s0) / 0.6))), th = 0.06;
          for (let i = 0; i < n; i++) {
            const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, cc = col.clone().multiplyScalar(i % 2 ? 0.86 : 1.02);
            cara(acc, [F(a, t0, yB + th), F(b, t0, yB + th), F(b, t1, yA + th), F(a, t1, yA + th)], cc, null);
          }
          cara(acc, [F(s0, t0, yB), F(s1, t0, yB), F(s1, t1, yA), F(s0, t1, yA)], col.clone().multiplyScalar(0.42), [0, -1, 0]);
          cara(acc, [F(s0, t0, yB), F(s1, t0, yB), F(s1, t0, yB + th), F(s0, t0, yB + th)], col.clone().multiplyScalar(0.7), neg(B.T));
        };
        // techo de lámina CORRUGADA de cerca (la casa bajo la viga): ondas de 7.6 cm, hojas de ≈ 0.9 m con su traslape, tornillos
        const lamCorr = (acc, B, s0, s1, t0, t1, yA, yB, col) => {
          const F = B.F, paso = 0.076, n = Math.round((s1 - s0) / paso), th = 0.06, hO = 0.035, nh = Math.max(1, Math.round((s1 - s0) / 0.9));
          const yAt = (t) => yB + (yA - yB) * (t - t0) / (t1 - t0);
          for (let i = 0; i < n; i++) {
            const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, ha = i % 2 ? hO : 0, hb = i % 2 ? 0 : hO;
            const hoja = Math.min(nh - 1, Math.floor((a - s0) / (s1 - s0) * nh)), kh = 0.9 + 0.14 * hz(hoja, 400);
            const cc = col.clone().multiplyScalar(kh * (i % 2 ? 0.8 : 1.06));
            cara(acc, [F(a, t0, yB + th + ha), F(b, t0, yB + th + hb), F(b, t1, yA + th + hb), F(a, t1, yA + th + ha)], cc, null);
          }
          // el traslape entre hojas (una costura que corre en la pendiente) y las filas de tornillos sobre las correas
          for (let h = 1; h < nh; h++) { const sh = s0 + (s1 - s0) * h / nh;
            cara(acc, [F(sh - 0.02, t0, yB + th + hO + 0.006), F(sh + 0.02, t0, yB + th + hO + 0.006), F(sh + 0.02, t1, yA + th + hO + 0.006), F(sh - 0.02, t1, yA + th + hO + 0.006)], col.clone().multiplyScalar(0.62), null); }
          for (const f of [0.08, 0.5, 0.92]) { const t = t0 + (t1 - t0) * f, y = yAt(t) + th + hO + 0.008;
            for (let s = s0 + 0.15; s < s1 - 0.1; s += 0.3) cara(acc, [F(s - 0.025, t - 0.025, y), F(s + 0.025, t - 0.025, y), F(s + 0.025, t + 0.025, y), F(s - 0.025, t + 0.025, y)], col.clone().multiplyScalar(0.55), null); }
          cara(acc, [F(s0, t0, yB), F(s1, t0, yB), F(s1, t1, yA), F(s0, t1, yA)], col.clone().multiplyScalar(0.4), [0, -1, 0]);
          cara(acc, [F(s0, t0, yB), F(s1, t0, yB), F(s1, t0, yB + th + hO), F(s0, t0, yB + th + hO)], col.clone().multiplyScalar(0.66), neg(B.T));
          // las correas de madera que asoman bajo el alero
          for (const f of [0.08, 0.5, 0.92]) { const t = t0 + (t1 - t0) * f, y = yAt(t);
            caja(acc, B, s0 - 0.12, s1 + 0.12, t - 0.05, t + 0.05, y - 0.1, y, cMadera.clone().multiplyScalar(0.8)); }
        };
        // lo que la gente pone sobre la lámina para que no se la lleve el viento: maderas, piedras, una silla vieja
        const sobreTecho = (acc, B, L, Wd, yA, yB, k, n) => {
          const yAt = (t) => yA + (yB - yA) * (t + Wd) / (2 * Wd) + 0.1;
          for (let q = 0; q < n; q++) {
            const s = (hz(k + q, 70) - 0.5) * 1.6 * L, t = (hz(k + q, 71) - 0.5) * 1.6 * Wd, y = yAt(t), tipo = hz(k + q, 72);
            if (tipo < 0.5) caja(acc, B, s - 1.1, s + 1.1, t - 0.09, t + 0.09, y, y + 0.12, cMadera.clone().multiplyScalar(0.85 + 0.3 * hz(k + q, 73)));
            else if (tipo < 0.78) gema(acc, B.F(s, t, y + 0.12), 0.22 * M, 0.14 * M, 0.2 * M, TAU * hz(k + q, 74), tonos.muro.clone().multiplyScalar(0.7));
            else {                                   // la silla quebrada, caída de lado
              const cS = cPintura[(k + q) % cPintura.length].clone().multiplyScalar(0.8);
              caja(acc, B, s - 0.22, s + 0.22, t - 0.22, t + 0.22, y + 0.02, y + 0.07, cS);
              caja(acc, B, s - 0.22, s + 0.22, t + 0.18, t + 0.22, y + 0.07, y + 0.5, cS);
              caja(acc, B, s + 0.18, s + 0.6, t - 0.2, t - 0.16, y + 0.03, y + 0.07, cS);
            }
          }
        };
        const tinaco = (B, s, t, y) => {
          const P = B.F(s, t, y);
          tubo(solido, P, B.F(s, t, y + 1.0), 0.55 * M, 14, cTinaco);
          disco(solido, B.F(s, t, y + 1.0), 0.55 * M, 14, cTinaco.clone().multiplyScalar(1.15));
        };
        const tendedero = (B, t, s0, s1, y, k) => {
          for (const s of [s0, s1]) caja(solido, B, s - 0.04, s + 0.04, t - 0.04, t + 0.04, y, y + 1.9, cMadera);
          cara(solido, [B.F(s0, t, y + 1.8), B.F(s1, t, y + 1.8), B.F(s1, t, y + 1.83), B.F(s0, t, y + 1.83)], cConc.clone().multiplyScalar(0.5), B.T);
          const nr = 2 + Math.floor(3 * hz(k, 160));
          for (let q = 0; q < nr; q++) { const s = s0 + (s1 - s0) * (q + 0.5) / nr, w = 0.28 + 0.1 * hz(k + q, 161);
            cara(solido, [B.F(s - w, t, y + 1.15), B.F(s + w, t, y + 1.15), B.F(s + w, t, y + 1.8), B.F(s - w, t, y + 1.8)], cRopa[(k + q) % cRopa.length].clone().multiplyScalar(0.8), B.T); }
        };
        // una casa del barrio: block, madera o lámina; una o dos plantas; techo de lámina a un agua hacia el barranco
        const casa = (acc, accT, c, prot) => {
          const k = c.k, B = marco(c.u, c.v, c.ang, c.y0), F = B.F, L = c.L, Wd = c.Wd, H1 = c.H1, H2 = c.H2;
          const dz = c.y0 - c.ymin + 0.3;                     // el zócalo baja hasta el punto más bajo del terreno
          caja(acc, B, -L - 0.1, L + 0.1, -Wd - 0.1, Wd + 0.1, -dz, 0.25, (c.galv ? cConc.clone().lerp(cTierra, 0.45) : cBlock).clone().multiplyScalar(0.78));
          const mat1 = c.kind === 0 ? cBlock : c.kind === 1 ? cMadera : (c.galv ? cGalvP : cLamina).clone().multiplyScalar(0.9);
          const cm1 = (c.pint >= 0 && c.kind === 0 ? cPintura[c.pint] : mat1).clone().multiplyScalar(0.9 + 0.16 * hz(k, 142));
          const pared = (y0, y1, cm, kind) => {
            caja(acc, B, -L, L, -Wd, Wd, y0, y1, cm, true);
            if (kind === 0) for (let y = y0 + 0.4; y < y1 - 0.05; y += 0.4) for (const sg of [1, -1]) cara(acc, [F(-L, sg * (Wd + 0.012), y), F(L, sg * (Wd + 0.012), y), F(L, sg * (Wd + 0.012), y + 0.03), F(-L, sg * (Wd + 0.012), y + 0.03)], cm.clone().multiplyScalar(0.74), sg > 0 ? B.T : neg(B.T));
            if (kind === 1) for (let y = y0 + 0.28; y < y1 - 0.05; y += 0.28) for (const sg of [1, -1]) cara(acc, [F(-L, sg * (Wd + 0.012), y), F(L, sg * (Wd + 0.012), y), F(L, sg * (Wd + 0.012), y + 0.04), F(-L, sg * (Wd + 0.012), y + 0.04)], cm.clone().multiplyScalar(0.7), sg > 0 ? B.T : neg(B.T));
            if (kind === 2) { const n = Math.round(2 * L / 0.45); for (let q = 0; q < n; q += 2) for (const sg of [1, -1]) { const a = -L + 2 * L * q / n, b = -L + 2 * L * (q + 1) / n; cara(acc, [F(a, sg * (Wd + 0.012), y0), F(b, sg * (Wd + 0.012), y0), F(b, sg * (Wd + 0.012), y1), F(a, sg * (Wd + 0.012), y1)], cm.clone().multiplyScalar(0.84), sg > 0 ? B.T : neg(B.T)); } }
          };
          pared(0.25, H1, cm1, c.kind);
          let yTop = H1;
          if (H2 > 0) {                                        // la segunda planta: de madera (o de lámina)
            const k2 = c.k2 || (prot ? 1 : hz(k, 143) < 0.6 ? 1 : 2), cm2 = (k2 === 1 ? (c.galv ? cMaderaVieja : cMadera) : c.galv ? cGalvP : cLamina).clone().multiplyScalar(0.9 + 0.15 * hz(k, 144));
            cara(acc, [F(-L - 0.25, -Wd - 0.25, H1), F(L + 0.25, -Wd - 0.25, H1), F(L + 0.25, Wd + 0.25, H1), F(-L - 0.25, Wd + 0.25, H1)], cConc.clone().multiplyScalar(0.85), UP3);
            caja(acc, B, -L - 0.25, L + 0.25, -Wd - 0.25, Wd + 0.25, H1 - 0.18, H1, cConc.clone().multiplyScalar(0.8), true);
            pared(H1, H1 + H2, cm2, k2);
            yTop = H1 + H2;
          }
          // remate de los costados bajo el techo inclinado
          for (const ss of [-L, L]) cara(acc, [F(ss, -Wd, yTop), F(ss, Wd, yTop), F(ss, Wd, yTop + 0.45), F(ss, -Wd, yTop)], (H2 > 0 ? (c.galv ? cMaderaVieja : cMadera) : cm1).clone().multiplyScalar(0.92), ss > 0 ? B.S : neg(B.S));
          // puerta y ventanas (al frente: t = +Wd, hacia el barranco)
          const sD = (hz(k, 148) - 0.5) * (L - 0.9), on = noche && hz(k, 149) < 0.62;
          vano(acc, B, Wd, 1, sD - 0.42, sD + 0.42, 0.25, 2.0, false);
          const sV = sD > 0 ? sD - 1.3 : sD + 1.3;
          if (Math.abs(sV) < L - 0.45) vano(acc, B, Wd, 1, sV - 0.45, sV + 0.45, 1.0, 1.8, on, true);
          if (H2 > 0) for (const s2 of [-L * 0.45, L * 0.45]) vano(acc, B, Wd, 1, s2 - 0.4, s2 + 0.4, H1 + 0.8, H1 + 1.7, noche && hz(k + Math.round(s2 * 10), 150) < 0.5, true);
          const cT = (c.galv ? cGalv : c.oxid ? cOxido : cLamina).clone().multiplyScalar(c.galv ? 1 : 0.9 + 0.15 * hz(k, 151));
          const yA = yTop + 0.5, yB = yTop - 0.05;
          (c.galv ? lamCorr : lamTecho)(accT, B, -L - 0.4, L + 0.4, Wd + 0.55, -Wd - 0.4, yA, yB, cT);
          if (c.encima) sobreTecho(accT, B, L, Wd, yA, yB, k, prot ? 6 : 2 + Math.floor(3 * hz(k, 152)));
          if (c.tinaco) tinaco(B, -L * 0.5, -Wd * 0.5, yA - (yA - yB) * 0.25 + 0.1);
          if (c.ropa) tendedero(B, Wd + 1.4, -L + 0.3, L - 0.3, 0, k);
          return yA;
        };

        // ================= la CASA BAJO LA VIGA: dos plantas (lámina gris abajo, madera arriba), techo de lámina corrugada gris
        // 3 m bajo la viga (puente-c11: «a 3 metros de un techo de lámina»)
        const uh = G.uh;
        const casaPr = { k: 4242, u: uh, v: 0.6, ang: 0, y0: G.zb, ymin: Math.min(G.base(uh - 3.4, 0.6 - 3), G.base(uh + 3.4, 0.6 - 3), G.base(uh - 3.4, 3.6), G.base(uh + 3.4, 3.6)),
          L: 3.4, Wd: 3.0, H1: 2.8, H2: HC - 2.8 - 0.45, kind: 2, k2: 1, galv: true, pint: -1, oxid: false, encima: true, tinaco: false, ropa: false };
        // el marco gira: s a lo largo de u (ang 0), t = +v; el frente mira a +v (río abajo). Lo queremos mirando al río (+u):
        casaPr.ang = -Math.PI / 2;
        casa(casaP, casaP, casaPr, true);
        // una terracita de tierra apisonada delante, y la escalerita que baja a la terraza de abajo
        {
          const B = marco(uh, 0.6, -Math.PI / 2, G.zb);
          for (let q = 0; q < 6; q++) caja(solido, B, -1.6 - q * 0.3, -1.3 - q * 0.3, 3.7 + q * 0.35, 4.05 + q * 0.35, -0.3 - q * 0.3 - 0.4, -q * 0.3, cConc.clone().multiplyScalar(0.8));
        }

        // ================= las casas del barrio en las terrazas
        const NC = clamp(p.casas | 0, 0, 120);
        const vered = G.vereda(), dSeg = (pu, pv, a, b) => { const du = b[0] - a[0], dv = b[1] - a[1], h = clamp(((pu - a[0]) * du + (pv - a[1]) * dv) / ((du * du + dv * dv) || 1), 0, 1);
          return Math.hypot(pu - a[0] - du * h, pv - a[1] - dv * h); };
        const dPol = (pu, pv, pts) => { let mm = Infinity; for (let i = 0; i + 1 < pts.length; i++) mm = Math.min(mm, dSeg(pu, pv, pts[i], pts[i + 1])); return mm; };
        const VE = -46, escal = [[G.UW(VE) - 3, VE], [G.UR(VE) - FW - 0.5, VE]];
        const iglesia = { u: G.UW(-78) + 9, v: -78 };
        const puestas = [{ u: uh, v: 0.6, rad: 5.4 }, { u: iglesia.u, v: iglesia.v, rad: 9.5 }];
        const casas = [];
        for (let k = 0; k < 6000 && casas.length < NC; k++) {
          const lado = hz(k, 100) < 0.94;                          // casi todas en la ladera oeste; unas pocas abajo en la este
          const vr = 2 * hz(k, 101) - 1, v = (VA - 30) * vr * Math.pow(Math.abs(vr), 0.6);      // apiñadas: más cerca del puente
          let u, s;
          if (lado) { s = 0.05 + 0.93 * hz(k, 102); u = G.UR(v) - FW - s * (G.UR(v) - FW - G.UW(v)); }
          else { s = 0.04 + 0.3 * hz(k, 102); u = G.UR(v) + FW + s * (G.UE(v) - G.UR(v) - FW); }
          // la terraza: la casa se sienta en el plano de su terraza (mitad de la huella)
          const L = 1.9 + 1.5 * hz(k, 103), Wd = 1.7 + 1.1 * hz(k, 104), rad = Math.hypot(L, Wd) + 0.25;
          if (puestas.some((q) => Math.hypot(q.u - u, q.v - v) < q.rad + rad)) continue;
          if (dPol(u, v, vered) < rad + 1.4 || dPol(u, v, escal) < rad + 1.2) continue;
          if (Math.abs(u + UP) < 6 + rad && Math.abs(v) < 9 + rad) continue;              // la pila
          if (Math.abs(u - UP) < 6 + rad && Math.abs(v) < 9 + rad) continue;
          if (DESP && u > uh + 3 && u < uh + 20 && Math.abs(v) < 11) continue;          // frente despejado de la casa bajo la viga
          if (!lado && CALZ && Math.abs(v - 60) < 12) continue;                         // el sitio de la caída
          const ang = lado ? Math.atan2(0, 1) - Math.PI / 2 + 0.18 * (hz(k, 105) - 0.5) : Math.PI / 2 + 0.18 * (hz(k, 105) - 0.5);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const esq = [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]].map(([s1, t1]) => G.base(u + ca * s1 - sa * t1, v + sa * s1 + ca * t1));
          const ymax = Math.max(...esq), ymin = Math.min(...esq);
          if (ymax - ymin > 6.5) continue;
          const dos = hz(k, 106) < (lado ? 0.28 : 0.1);
          let H1 = 2.4 + 0.4 * hz(k, 107), H2 = dos ? 2.4 + 0.3 * hz(k, 108) : 0;
          const bajoPuente = u > G.U0 - 4 && u < G.U1 + 4 && Math.abs(v) < 10.5;
          if (bajoPuente) {
            const lim = Math.min(G.gb(u - L), G.gb(u + L)) - 2.6 - ymax;
            if (lim < 3.0) continue;
            if (H1 + H2 + 0.6 > lim) { H2 = lim - H1 - 0.6 >= 2.2 ? lim - H1 - 0.6 : 0; if (H1 + H2 + 0.6 > lim) H1 = lim - 0.6; }
          }
          const kind = hz(k, 109) < 0.42 ? 0 : hz(k, 109) < 0.7 ? 1 : 2;
          puestas.push({ u, v, rad });
          casas.push({ k: k * 17 + 1, u, v, ang, y0: ymax, ymin, L, Wd, H1, H2, kind, pint: hz(k, 110) < 0.35 ? Math.floor(4 * hz(k, 111)) : -1,
            oxid: hz(k, 112) < 0.4, encima: hz(k, 113) < 0.32, tinaco: hz(k, 114) < 0.14, ropa: hz(k, 115) < 0.14 && !bajoPuente });
        }
        // m502: de cada casa se anota qué vértices son suyos en cada acumulador (para publicarla: ctx.publicarCasas)
        const ACCS = [muros, techos, solido, huecos, focos, acero];
        for (const c of casas) { const d0 = ACCS.map((a) => a.pos.length / 3); casa(muros, techos, c, false);
          c.rangos = ACCS.map((a, i) => [a, d0[i], a.pos.length / 3]).filter((q) => q[2] > q[1]); }
        // matas de banano y árboles chicos entre las casas (no delante de la casa bajo la viga)
        for (let k = 0; k < 46; k++) {
          const v = F0 + 10 + (F1 - F0 - 20) * hz(k, 116), s = 0.08 + 0.85 * hz(k, 117), u = G.UR(v) - FW - s * (G.UR(v) - FW - G.UW(v));
          if (puestas.some((q) => Math.hypot(q.u - u, q.v - v) < q.rad + 1.2) || dPol(u, v, vered) < 2.2 || Math.abs(v) < 12) continue;
          if (hz(k, 118) < 0.6) banano(Eg(u, v, 0), 2.6 + 1.4 * hz(k, 119), k + 1300); else frondoso(Eg(u, v, 0), 4 + 4 * hz(k, 120), k + 1500);
        }

        // ================= la vereda con gradas y la escalera empinada
        {
          const step = 1.1;
          for (let i = 0; i + 1 < vered.length; i++) {
            const a = vered[i], b = vered[i + 1], Lg = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(Lg / step));
            const du = (b[0] - a[0]) / Lg, dv = (b[1] - a[1]) / Lg, nu = -dv, nv = du;
            for (let q = 0; q < n; q++) {
              const f0 = q / n, f1 = (q + 1) / n, u0 = a[0] + (b[0] - a[0]) * f0, v0 = a[1] + (b[1] - a[1]) * f0, u1 = a[0] + (b[0] - a[0]) * f1, v1 = a[1] + (b[1] - a[1]) * f1;
              const h0 = G.alto(u0, v0), h1 = G.alto(u1, v1), hh = Math.max(h0, h1) + 0.12;
              const P = (u, v, w, y) => E(u + nu * w, v + nv * w, y);
              cara(suelos, [P(u0, v0, -0.9, hh), P(u1, v1, -0.9, hh), P(u1, v1, 0.9, hh), P(u0, v0, 0.9, hh)], cConc.clone().multiplyScalar(0.86 + 0.08 * (q % 2)), null);
              const hb = Math.min(h0, h1) - 0.2;
              for (const w of [-0.9, 0.9]) cara(suelos, [P(u0, v0, w, hb), P(u1, v1, w, hb), P(u1, v1, w, hh), P(u0, v0, w, hh)], cConc.clone().multiplyScalar(0.66), [nu * w, 0, 0]);
              cara(suelos, [P(u1, v1, -0.9, hb), P(u1, v1, 0.9, hb), P(u1, v1, 0.9, hh), P(u1, v1, -0.9, hh)], cConc.clone().multiplyScalar(0.72), null);
            }
          }
          // la escalera empinada: peldaños de concreto con pasamanos de tubo
          const [a, b] = escal, Lg = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(Lg / 0.8);
          let prev = null;
          for (let q = 0; q <= n; q++) {
            const u = a[0] + (b[0] - a[0]) * q / n, v = a[1], h = G.alto(u, v) + 0.18;
            const B = marco(u, v, 0, h);
            caja(suelos, B, -0.42, 0.42, -0.85, 0.85, -0.7, 0, cConc.clone().multiplyScalar(0.9 - 0.08 * (q % 2)));
            const T = E(u, v + 1.0, h + 0.95);
            if (q % 3 === 0) tubo(acero, E(u, v + 1.0, h), T, 0.04 * M, 5, cAcero2);
            if (prev) tubo(acero, prev, T, 0.035 * M, 5, cAcero2);
            prev = T;
          }
        }

        // ================= la calle pavimentada de arriba, los puestos de comida y la iglesia pequeña
        {
          for (let v = F0; v < F1 - 0.01; v += 6) {
            const v2 = Math.min(F1, v + 6);
            if (v2 > -9.6 && v < 9.6) continue;
            const a0 = G.UW(v) - 13, a1 = G.UW(v2) - 13;
            cara(asf, [E(a0, v, Z0 * G.fade(a0, v) + 0.06), E(a1, v2, Z0 * G.fade(a1, v2) + 0.06), E(a1 + 7, v2, Z0 * G.fade(a1 + 7, v2) + 0.06), E(a0 + 7, v, Z0 * G.fade(a0 + 7, v) + 0.06)], cAsf.clone().lerp(cConc, 0.2), null);
            cara(muros, [E(a0 + 7.2, v, Z0 + 0.2), E(a1 + 7.2, v2, Z0 + 0.2), E(a1 + 9.6, v2, Z0 + 0.2), E(a0 + 9.6, v, Z0 + 0.2)], cConc, null);
            // el muro bajo del borde
            if (Math.abs(v) > 12) cara(muros, [E(G.UW(v) - 0.6, v, Z0), E(G.UW(v2) - 0.6, v2, Z0), E(G.UW(v2) - 0.6, v2, Z0 + 0.9), E(G.UW(v) - 0.6, v, Z0 + 0.9)], cBlock.clone().multiplyScalar(0.9), sW);
          }
          // los puestos: mesa, lona y comal o parrilla con humo
          const puestos = [[-30, 0], [-21, 1], [16, 0], [24, 1]];
          puestos.forEach(([vp, tipo], i) => {
            const B = marco(G.UW(vp) - 4.0, vp, Math.PI / 2, Z0 + 0.2);
            caja(solido, B, -1.2, 1.2, -0.5, 0.5, 0.75, 0.85, cMadera);
            for (const [s, t] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]]) caja(solido, B, s - 0.04, s + 0.04, t - 0.04, t + 0.04, 0, 0.75, cMadera.clone().multiplyScalar(0.8));
            for (const [s, t] of [[-1.4, -1.0], [1.4, -1.0], [-1.4, 1.0], [1.4, 1.0]]) caja(solido, B, s - 0.04, s + 0.04, t - 0.04, t + 0.04, 0, 2.3 - (t > 0 ? 0.25 : 0), cMadera.clone().multiplyScalar(0.7));
            lamTecho(techos, B, -1.6, 1.6, 1.2, -1.2, 2.35, 2.05, cLona.clone().multiplyScalar(0.9 + 0.1 * i));
            if (tipo === 0) { disco(solido, B.F(0.3, 0, 0.9), 0.45 * M, 14, tonos.linea.clone().multiplyScalar(oscuro ? 2 : 0.6)); humos.push({ P: B.F(0.3, 0, 1.0), f: hz(i, 140) }); }
            else { caja(solido, B, -0.6, 0.6, -0.35, 0.35, 0.85, 0.95, tonos.linea.clone().multiplyScalar(oscuro ? 2 : 0.55)); humos.push({ P: B.F(0, 0, 1.0), f: hz(i, 141) }); humos.push({ P: B.F(0.4, 0.1, 1.0), f: hz(i, 142) }); }
            if (noche) { const L = B.F(0, 0, 2.0); gema(focos, L, 0.12 * M, 0.12 * M, 0.12 * M, 0, cLuz); brillos.push([L[0], L[1], L[2], 1.2]); }
          });
          // la iglesia pequeña en la terraza de arriba: nave de block, techo a dos aguas, campanario, puerta al barranco
          {
            const uI = iglesia.u, vI = iglesia.v, ang = Math.PI / 2, L = 6.5, Wd = 3.6, H = 4.6;
            const esq = [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]].map(([s, t]) => G.base(uI - t, vI + s));
            const y0 = Math.max(...esq), ymin = Math.min(...esq), B = marco(uI, vI, ang, y0), F = B.F;
            caja(muros, B, -L - 0.3, L + 0.3, -Wd - 0.3, Wd + 0.3, ymin - y0 - 0.3, 0.35, cConc.clone().multiplyScalar(0.8));
            caja(muros, B, -L, L, -Wd, Wd, 0.35, H, cBlock.clone().lerp(cConc, 0.4), true);
            for (let y = 0.75; y < H; y += 0.4) for (const sg of [1, -1]) cara(muros, [F(-L, sg * (Wd + 0.012), y), F(L, sg * (Wd + 0.012), y), F(L, sg * (Wd + 0.012), y + 0.03), F(-L, sg * (Wd + 0.012), y + 0.03)], cBlock.clone().multiplyScalar(0.72), sg > 0 ? B.T : neg(B.T));
            const rise = 2.0;
            lamTecho(techos, B, -L - 0.5, L + 0.5, Wd + 0.6, 0, H + rise, H - 0.2, cLamina);
            lamTecho(techos, B, -L - 0.5, L + 0.5, -Wd - 0.6, 0, H + rise, H - 0.2, cLamina.clone().multiplyScalar(0.94));
            for (const ss of [-L, L]) cara(muros, [F(ss, -Wd, H), F(ss, Wd, H), F(ss, 0, H + rise), F(ss, 0, H + rise)], cBlock.clone().lerp(cConc, 0.4), ss > 0 ? B.S : neg(B.S));
            // la fachada (s = -L, hacia el sur del barrio): puerta y óculo; el campanario de block al lado
            const fr = (s, t, y) => F(s, t, y);
            cara(noche ? focos : huecos, [fr(-L - 0.04, -0.8, 0.35), fr(-L - 0.04, 0.8, 0.35), fr(-L - 0.04, 0.8, 2.8), fr(-L - 0.04, -0.8, 2.8)], noche ? cLuz : cHueco, neg(B.S));
            if (noche) brillos.push([...fr(-L - 0.8, 0, 1.6), 1.4]);
            for (const s of [-3, 0, 3]) for (const sg of [1, -1]) vano(muros, B, sg * Wd, sg, s - 0.4, s + 0.4, 1.8, 3.4, noche && s === 0, false);
            caja(muros, B, -L - 0.2, -L + 1.8, Wd - 0.2, Wd + 1.8, 0.35, H + 4.2, cBlock.clone().lerp(cConc, 0.55));
            caja(huecos, B, -L - 0.25, -L + 1.85, Wd + 0.2, Wd + 1.4, H + 2.6, H + 3.6, cHueco, true);
            lamTecho(techos, B, -L - 0.5, -L + 2.1, Wd + 2.1, Wd - 0.5, H + 4.9, H + 4.2, cLamina.clone().multiplyScalar(0.9));
          }
        }

        // ================= la ciudad de horizonte: manzanas de edificios bajos en las dos mesetas
        {
          const edif = (u, v, L, Wd, H, k) => {
            const B = marco(u, v, 0, Z0 * G.fade(u, v)), cE = cEdif[k % cEdif.length].clone().multiplyScalar(0.9 + 0.18 * hz(k, 200));
            caja(muros, B, -L, L, -Wd, Wd, -0.5, H, cE);
            caja(muros, B, -L, L, -Wd, Wd, H, H + 0.5, cE.clone().multiplyScalar(0.85), true);       // pretil
            const pisos = Math.max(1, Math.floor(H / 3));
            for (let f = 0; f < pisos; f++) {
              const y0 = 1.0 + f * 3, y1 = y0 + 1.4;
              for (const [ax, sg] of [["t", 1], ["t", -1], ["s", 1], ["s", -1]]) {
                const lar = ax === "t" ? L : Wd, n = Math.max(1, Math.floor(lar / 2.2));
                for (let q = 0; q < n; q++) {
                  const a = -lar + lar * 2 * (q + 0.2) / n, b = -lar + lar * 2 * (q + 0.8) / n, on = noche && hz(k * 31 + f * 7 + q, 201 + (sg > 0 ? 0 : 1) + (ax === "t" ? 0 : 2)) < 0.42;
                  const acc = on ? focos : huecos, col = on ? cLuz : cHueco;
                  if (ax === "t") cara(acc, [B.F(a, sg * (Wd + 0.03), y0), B.F(b, sg * (Wd + 0.03), y0), B.F(b, sg * (Wd + 0.03), y1), B.F(a, sg * (Wd + 0.03), y1)], col, sg > 0 ? B.T : neg(B.T));
                  else cara(acc, [B.F(sg * (L + 0.03), a, y0), B.F(sg * (L + 0.03), b, y0), B.F(sg * (L + 0.03), b, y1), B.F(sg * (L + 0.03), a, y1)], col, sg > 0 ? B.S : neg(B.S));
                }
              }
            }
            if (hz(k, 205) < 0.4) { const P = B.F(-L * 0.4, -Wd * 0.3, H + 0.5); tubo(solido, P, B.F(-L * 0.4, -Wd * 0.3, H + 1.6), 0.6 * M, 12, cTinaco); disco(solido, B.F(-L * 0.4, -Wd * 0.3, H + 1.6), 0.6 * M, 12, cTinaco); }
          };
          let ke = 0;
          for (const lado of [-1, 1]) {
            for (let v = F0 + 8; v < F1 - 8; v += 26) {
              for (let d = 0; d < 6; d++) {
                const k = ke++, vv = v + 6 * (hz(k, 210) - 0.5);
                const borde = lado < 0 ? G.UW(vv) - 24 : G.UE(vv) + (CALZ ? UCW + 10 : 14);
                const u = borde + lado * (d * 20 + 6 + 3 * hz(k, 211));
                if (u < E0 + 8 || u > E1 - 8 || (Math.abs(vv) < 22 && d < 6)) continue;
                if (!CORTE && (u < -UA || u > UA || vv < -VA || vv > VA)) continue;
                const L = 6 + 3 * hz(k, 212), Wd = 7 + 4 * hz(k, 213), H = 3 * (1 + Math.floor(5 * Math.pow(hz(k, 214), 1.6)));
                edif(u, vv, L, Wd, H, k);
              }
            }
          }
          // árboles de banqueta en la meseta
          for (let k = 0; k < 40; k++) {
            const lado = k % 2 ? -1 : 1, v = F0 + 10 + (F1 - F0 - 20) * hz(k, 220), u = lado < 0 ? G.UW(v) - 17 : G.UE(v) + (CALZ ? UCW + 3 : 6);
            if (Math.abs(v) < 14) continue;
            frondoso(E(u, v, Z0 * G.fade(u, v)), 6 + 4 * hz(k, 221), k + 2000);
          }
        }

        // ================= las mallas fijas
        poner(tierra, { desfase: 0, textura: 0.6 }, 2);
        poner(agua, { desfase: 2 }, 2);
        poner(suelos, { desfase: 3 }, 2);
        poner(asf, { desfase: 4, textura: 0.4 }, 3);
        poner(muros, {}, 3);
        poner(techos, {}, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(veg, {}, 3);
        poner(acero, {}, 3);
        poner(huecos, { desfase: 2 }, 3);
        const PP = poner(casaP, {}, 3), matP = PP.mat, meshP = PP.m;
        matP.uniforms.cTinte.value.copy(cAcento);
        const matFoc = malla.material({ desfase: 3 }); MALLA_DE.set(focos, malla.poner(focos, matFoc, 4)); matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;
        // m502: las casas del barrio, publicadas para los eventos que las tocan (una grieta que las esquiva y las vacía): su
        // centro, su caja (la × lb a lo largo de `rumbo`), su alto sobre el suelo y sus vértices en cada malla
        ctx.publicarCasas(p.id, casas.map((c) => { const [x, y] = W2(c.u, c.v), g = ctx.altura(x, y); let top = g;
          for (const [a, d, h] of c.rangos) if (a === muros || a === techos) for (let q = d; q < h; q++) top = Math.max(top, a.pos[q * 3 + 1]);
          return { x, y, la: 2 * c.L * M, lb: 2 * c.Wd * M, rumbo: Math.atan2(uy, ux) + c.ang, alto: top - g, grupo: 0,
            partes: c.rangos.filter(([a]) => MALLA_DE.has(a)).map(([a, d, h]) => ({ malla: MALLA_DE.get(a), desde: d, hasta: h })) }; }));

        // ================= lo que se mueve en shaders: el río, el humo y los brillos de noche (con uT)
        const uPx = { value: 1 }, uT = { value: 0 };
        {
          const NR = 320, g = new THREE.BufferGeometry(), pos = new Float32Array(NR * 3), fa = new Float32Array(NR * 2);
          for (let i = 0; i < NR; i++) { fa[i * 2] = hz(i, 230); fa[i * 2 + 1] = (hz(i, 231) - 0.5) * 2; }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const v0 = F0 + (CORTE ? 0 : 20), v1 = F1 - (CORTE ? 0 : 20), [ox, oy] = W2(0, 0);
          const matR = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uO: { value: new THREE.Vector3(ox, ctx.suelo(ox, oy), oy) }, uAx: { value: new THREE.Vector2(ux, uy) },
            uPh: { value: ph }, uV: { value: new THREE.Vector2(v0, v1) }, uY: { value: ZF - 1.0 }, cA: { value: cEspuma.clone() }, uK: { value: noche ? 0.35 : 0.6 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM, uPh, uY; uniform vec3 uO; uniform vec2 uAx, uV; attribute vec2 aF; varying float vA;" +
              " void main(){ float L = uV.y - uV.x; float f = fract(aF.x + uT * 1.3 / L); float v = uV.x + f * L; float u = 26.0 + 6.0 * sin(v / 95.0 + uPh) + aF.y * " + (RW - 0.6).toFixed(2) + ";" +
              " vec3 p = vec3(uO.x + (u * uAx.x - v * uAx.y) * uM, uO.y + uY * uM, -(uO.z + (u * uAx.y + v * uAx.x) * uM));" +
              " vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(1.4 * uM * uPx / max(1e-3, -mv.z), 1.0, 14.0);" +
              " vA = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.95, 1.0, f)) * (0.6 + 0.4 * sin(uT * 2.0 + aF.x * 50.0)); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * (1.0 - r * r); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const mR = new THREE.Points(g, matR); mR.frustumCulled = false; mR.renderOrder = 7; scene.add(mR);
        }
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length * 2);
          brillos.forEach((b, i) => { pos.set(b.slice(0, 3), i * 3); fa[i * 2] = hz(i, 170); fa[i * 2 + 1] = b[3] || 1; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const matB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 3.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute vec2 aF; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aF.y * uTam * uPx / max(1e-3, -mv.z), 1.5, 30.0); vA = 0.85 + 0.1 * sin(uT * 6.1 + aF.x * 40.0) * step(aF.y, 1.2); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mB = new THREE.Points(g, matB); mB.frustumCulled = false; mB.renderOrder = 9; scene.add(mB);
        }
        if (humos.length) {
          const NPh = 7, g = new THREE.BufferGeometry(), pos = new Float32Array(humos.length * NPh * 3), fa = new Float32Array(humos.length * NPh * 2);
          humos.forEach((h, i) => { for (let j = 0; j < NPh; j++) { pos.set(h.P, (i * NPh + j) * 3); fa[(i * NPh + j) * 2] = h.f; fa[(i * NPh + j) * 2 + 1] = j / NPh; } });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 2));
          const vi = [Math.cos(r + 2.2), -Math.sin(r + 2.2)];
          const matH = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uV: { value: new THREE.Vector2(vi[0], vi[1]) }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.16 : 0.45 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM; uniform vec2 uV; attribute vec2 aF; varying float vA; void main(){ float a = fract(uT / 6.0 + aF.x + aF.y); vec3 p = position + vec3(uV.x * a * a * 4.0, a * 6.0, uV.y * a * a * 4.0) * uM; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.6 + 2.2 * a) * uM * uPx / max(1e-3, -mv.z), 1.0, 60.0); vA = (1.0 - a) * smoothstep(0.0, 0.15, a); }",
            fragmentShader: sRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const mH = new THREE.Points(g, matH); mH.frustumCulled = false; mH.renderOrder = 8; scene.add(mH);
        }

        // ================= la gente: suben y bajan la vereda y la escalera, venden en los puestos, platican en las terrazas
        const NP = clamp(p.personas | 0, 0, 16), npv = noche ? Math.ceil(NP / 2) : NP;
        const ruta = (pts) => { const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, L: S[S.length - 1] }; };
        const rV = ruta(vered), rE = ruta(escal), rCalle = ruta([[G.UW(-90) - 10, -90], [G.UW(-14) - 10, -14]]);
        const quietos = [[G.UW(-30) - 2.6, -30, Math.PI], [G.UW(16) - 2.6, 16, Math.PI], [G.UW(-24) - 6, -22.5, 0], [uh + 5.2, 1.5, Math.PI], [G.UW(-74) + 16, -74, 0.5], [uh + 5.8, 2.3, -2.6]];
        const gente = [];
        for (let i = 0; i < npv; i++) {
          const j = i % 8;
          if (j === 0 || j === 1 || j === 5) gente.push({ ru: rV, s0: hz(i, 181), v: 0.55 + 0.25 * hz(i, 182), sg: j === 1 ? -1 : 1, lado: (hz(i, 184) - 0.5) * 0.8 });
          else if (j === 2) gente.push({ ru: rE, s0: hz(i, 181), v: 0.35 + 0.15 * hz(i, 182), sg: 1, lado: 0.2 });
          else if (j === 6) gente.push({ ru: rCalle, s0: hz(i, 181), v: 1.0 + 0.3 * hz(i, 182), sg: -1, lado: 0 });
          else { const q = quietos[(Math.floor(i / 8) * 3 + (j === 3 ? 0 : j === 4 ? 1 : 3 + Math.floor(i / 8))) % quietos.length]; gente.push({ quieto: true, qu: q[0], qv: q[1], ang: q[2], habla: j === 7 }); }
        }
        const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pieza: p.id,
          pose: (i) => (gente[i] && gente[i].quieto ? (gente[i].habla ? "hablar" : "de_pie") : "caminar") }) : null;

        // ================= los vehículos propios del tablero (van y vienen); los pesados hacen vibrar la casa bajo la viga
        const NV = clamp(p.vehiculos | 0, 0, 10), LC = 2 * UA + 40, veh = [];
        for (let i = 0; i < NV; i++) {
          const tipo = VEH[i];
          const fl = ctx.flota(tipo, 1, { tamano: K, orden: 5, luces: true, semilla: (p.semilla + i * 7) % 991, pieza: p.id, color: (j, vs) => vs[(i * 3 + p.semilla) % vs.length] });
          const sg = i % 2 ? -1 : 1, carril = (Math.floor(i / 2) % 2) ? 4.5 : 1.6;
          veh.push({ fl, tipo, s0: LC * ((i * 0.37 + 0.11 + 0.05 * hz(i, 190)) % 1), v: tipo === "carro" ? 13 : 9.5, sg, t: -sg * carril, pesado: PESADO[tipo] || 0 });
        }
        // (m502: los vehículos pesados AJENOS que cruzan el tablero se leen en cada cuadro de ctx.moviles, por su `tipo`)
        MAQ.BARRANCO.piezas[p.id] = { G, W2, ux, uy, M, tamano: K, flotas: [flP].concat(veh.map((v) => v.fl)).filter(Boolean) };
        return { id: p.id, M, ux, uy, W2, G, mats, matP, meshP, uPx, uT, gente, flP, veh, LC, TIEMBLA, x: p.x, y: p.y };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        // m501: `resaltar` con `elemento` (el lugar «techo-bajo-viga») aviva SOLO la casa bajo la viga: ctx.cuadro.elementos[id]
        // = [{i, k}] (i = 0: la casa); lo demás del barranco se queda como está. Sin `elemento`, la pieza entera (como antes).
        let kc = kb;
        for (const e of ctx.cuadro.elementos[s.id] || []) if (e.i === 0) kc = Math.max(kc, 1.2 * clamp(e.k, 0, 1));
        s.matP.uniforms.uTinte.value = clamp(0.8 * kc, 0, 0.8);          // la casa bajo la viga, en el acento
        s.matP.uniforms.uBrillo.value = 1 + 0.2 * kc;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const dW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        const loc = (x, y) => { const dx = (x - s.x) / s.M, dy = (y - s.y) / s.M; return [dx * s.ux + dy * s.uy, -dx * s.uy + dy * s.ux]; };
        // los vehículos del tablero (posición = función de t) y cuánto pesa lo que pasa sobre la casa
        let A = 0;
        const uh = s.G.uh;
        for (const c of s.veh) {
          const q = ((((c.s0 + c.v * t) % s.LC) + s.LC) % s.LC) - 20, u = c.sg > 0 ? -UA + q : UA - q;
          const k = clamp(Math.min(q + 4, s.LC - 40 + 4 - q) / 8, 0, 1);
          const [x, y] = s.W2(u, c.t), [dx, dy] = dW(c.sg, 0), z = ctx.suelo(x, y) + s.G.zcamino(u, c.t) * s.M;
          c.fl.poner(0, x, y, dx, dy, k, 0, c.v * s.M / ctx.metros(1), { z, sub: 0 });
          c.fl.listo();
          if (c.pesado) A += c.pesado * Math.exp(-Math.pow((u - uh) / 12, 2)) * k;
        }
        // los pesados ajenos (un `flujo`, un `actor`) que pasan por el tablero: los móviles dicen qué objeto son (m502: `tipo`)
        for (const id in ctx.moviles) {
          const f = ctx.moviles[id], nm = f.n || 1;
          for (let n = 0; n < nm; n++) {
            const q = f(t, n); if (!q || !q.vis || !PESADO[q.tipo] || q.z === null || q.z === undefined) continue;   // con altura propia: va por un tablero
            const [u, v] = loc(q.x, q.y);
            if (Math.abs(v) < 9) A += PESADO[q.tipo] * Math.exp(-Math.pow((u - uh) / 12, 2));
          }
        }
        // la casa bajo la viga vibra (un temblor fino, puro de t)
        if (s.TIEMBLA && A > 0.02) {
          const a = Math.min(1, A) * 0.045 * s.M;
          s.meshP.position.set(a * Math.sin(t * 61.3), a * 0.5 * Math.sin(t * 47.9 + 1.3), a * Math.sin(t * 53.7 + 0.7));
        } else s.meshP.position.set(0, 0, 0);
        if (s.flP) {
          s.gente.forEach((g, i) => {
            if (g.quieto) {
              const [x, y] = s.W2(g.qu, g.qv), [dx, dy] = dW(Math.cos(g.ang), Math.sin(g.ang));
              s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z: ctx.suelo(x, y) + (s.G.alto(g.qu, g.qv) + (g.qu < s.G.UW(g.qv) ? 0.2 : 0)) * s.M }); return;
            }
            const ru = g.ru, L = ru.L || 1;
            const q0 = g.s0 * L + g.v * t * g.sg, m = ((q0 % (2 * L)) + 2 * L) % (2 * L), q = m > L ? 2 * L - m : m, sg = g.sg * (m > L ? -1 : 1);
            let k = 1; while (k < ru.S.length - 1 && ru.S[k] < q) k++;
            const a = ru.pts[k - 1], bb = ru.pts[k], f = (q - ru.S[k - 1]) / Math.max(1e-6, ru.S[k] - ru.S[k - 1]);
            const Lk = Math.hypot(bb[0] - a[0], bb[1] - a[1]) || 1, tu = (bb[0] - a[0]) / Lk, tv = (bb[1] - a[1]) / Lk;
            const u = a[0] + (bb[0] - a[0]) * f - tv * g.lado * sg, v = a[1] + (bb[1] - a[1]) * f + tu * g.lado * sg;
            const [x, y] = s.W2(u, v), [dx, dy] = dW(tu * sg, tv * sg);
            const h = ru === undefined ? 0 : Math.max(s.G.alto(u, v), s.G.alto(u + 0.6, v), s.G.alto(u - 0.6, v)) + 0.2;
            s.flP.poner(i, x, y, dx, dy, 1, 0, g.v * s.M / ctx.metros(1), { z: ctx.suelo(x, y) + h * s.M });
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
