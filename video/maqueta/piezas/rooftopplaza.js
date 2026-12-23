// Pieza «rooftopplaza» (ficha: rooftopplaza.json; reglas: scripts/maqueta_tipos/rooftopplaza.py): el ESCENARIO de una plaza
// GENÉRICA al aire libre en lo alto de un edificio, en METROS × `tamano`, centrada en `lugar` y orientada por `rumbo`
// (u: a lo largo del frente sur, hacia el rumbo; v: a su izquierda, hacia los restaurantes). La losa queda `alto_m` sobre el
// suelo del mundo; todo lo de arriba se mide desde ella (h).
// - La PLAZA abierta (56 × 44 m, más de 2,000 m2) con su piso de losas, cuatro ARRIATES de césped con árboles y arbustos,
//   bancas, faroles y un andador en cruz; un MIRADOR al sur con jardineras y baranda de vidrio.
// - Los RESTAURANTES (sin marcas ni rótulos) en L al norte y al oeste: planta con vidrieras, puertas y toldos; un SEGUNDO
//   NIVEL de ventanales con su balcón de baranda de vidrio. Delante, las TERRAZAS de duela con `mesas` (sillas, platos,
//   algunas sombrillas), comensales sentados que sorben y MESEROS que van y vienen de la puerta a una mesa.
// - El TECHO RETRÁCTIL (forma y mecanismo genéricos): columnas y vigas carril a los lados y 8 paneles en arco de VIDRIO
//   claro (`opacidad_techo`, 0.15) con montantes y reflejos tenues, que corren telescópicos; abiertos se apilan al este; la fase «cerrar» (0–1) los extiende sobre toda la plaza.
// - Al este, los ACCESOS: 4 elevadores de vidrio con su cabina que sube y baja, unas GRADAS ELÉCTRICAS que suben desde abajo
//   por un hueco en la losa y otras hacia el segundo nivel; la gente que LLEGA sale de ahí y camina a la plaza y a los locales.
// - Con `entorno`, edificios vecinos genéricos alrededor y la fachada del edificio hacia abajo, en franjas (sin materiales
//   afirmados): se lee que la plaza está arriba.
// - De noche (ES.noche): vidrieras y ventanales con luz cálida genérica, faroles, guirnaldas sobre las terrazas, cabinas
//   encendidas y ventanas de los vecinos.
// Publica MAQ.ROOFTOPPLAZA (constantes y piezas[id].estado(t) → {cerrado}). Seek puro: todo lo que se mueve es función de t.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni marcas.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const s3 = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
  const md = (a, n) => ((a % n) + n) % n;
  // ---- las medidas del lugar (metros, h desde la losa)
  const PU = 28, PV = 22;                                   // medio largo y medio ancho de la plaza abierta
  const D = { u0: -44, u1: 44, v0: -36, v1: 38 };           // la losa completa
  const H1 = 5.2, H2 = 5.6, H3 = 10.6, HP = 11.4;           // planta, entrepiso, segundo nivel, pretil
  const RH = 15.2, NPAN = 8, PANW = 7, RV = 23.4;           // techo: altura del carril, paneles, a qué v corren
  const ESC = { u0: 41, u1: 31.3, h0: -5.6, vs: [16.3, 18.7] };       // gradas desde abajo (suben hacia u1)
  const ESC2 = { u0: 31.3, u1: 41, h1: H2, vs: [-15.3, -17.7] };      // gradas al segundo nivel
  const ELE = { u: 34.6, vs: [-7.5, -2.5, 2.5, 7.5], T: 24 };          // los 4 elevadores y su ciclo
  const GN = (k) => -24 + 4.75 * k, GW = (k) => -18.2 + 4.6 * k;            // columnas de mesas: norte (u) y oeste (v)
  const PASO = 0.4;                                                    // el paso de los peldaños
  const HUECO = { u0: 29.6, u1: 43.2, v0: 14.8, v1: 20.2 };            // el hueco de las gradas que suben desde abajo
  // la cabina: altura (m sobre la losa) en su ciclo de 24 s; llega a la losa a los 22.5 s
  const cabina = (te) => te < 5 ? 0 : te < 8 ? H2 * s3((te - 5) / 3) : te < 11 ? H2 : te < 14 ? H2 * (1 - s3((te - 11) / 3)) :
    te < 15 ? 0 : te < 18 ? -9 * s3((te - 15) / 3) : te < 19.5 ? -9 : te < 22.5 ? -9 * (1 - s3((te - 19.5) / 3)) : 0;
  const panelU = (i, c) => { const cerr = -PU + PANW * (i + 0.5), abie = 32.5 - 0.55 * (NPAN - 1 - i); return abie + (cerr - abie) * c; };
  const panelH = (i) => RH + 0.32 * i;
  MAQ.ROOFTOPPLAZA = { PU, PV, D, H1, H2, H3, RH, NPAN, ESC, ESC2, ELE, cabina, panelU, piezas: {} };

  // un recorrido: tramos [{a:[u,v,h], b:[u,v,h], d, pose, z}] → dónde va en τ (null si ya terminó)
  const recorrer = (R, tau) => {
    if (tau < 0) return null;
    let acc = 0;
    for (let i = 0; i < R.length; i++) {
      const s = R[i];
      if (tau <= acc + s.d) {
        const q = s.d > 0 ? (tau - acc) / s.d : 1;
        return { u: s.a[0] + (s.b[0] - s.a[0]) * q, v: s.a[1] + (s.b[1] - s.a[1]) * q, h: s.a[2] + (s.b[2] - s.a[2]) * q,
          du: s.du, dv: s.dv, pose: s.pose, vel: s.vel, fin: acc + s.d >= R.tot - 1e-6 ? R.tot - tau : 99 };
      }
      acc += s.d;
    }
    return null;
  };
  const armarRecorrido = (pts, vel = 1.25) => {   // pts: [[u, v, h, pose?, espera?]]; un punto con espera se queda ahí
    const R = []; let du = 1, dv = 0;
    for (let i = 0; i < pts.length; i++) {
      const P = pts[i];
      if (i > 0) {
        const A = pts[i - 1], L = Math.hypot(P[0] - A[0], P[1] - A[1]), sub = P[5] || null;
        if (L > 1e-3) { du = (P[0] - A[0]) / L; dv = (P[1] - A[1]) / L; }
        const v = sub ? sub : vel;
        R.push({ a: [A[0], A[1], A[2]], b: [P[0], P[1], P[2]], d: Math.max(0.05, L / v), du, dv, pose: sub ? "de_pie" : "caminar", vel: sub ? 0 : vel });
      }
      if (P[4]) R.push({ a: [P[0], P[1], P[2]], b: [P[0], P[1], P[2]], d: P[4], du: P[6] !== undefined ? P[6] : du, dv: P[7] !== undefined ? P[7] : dv, pose: P[3] || "de_pie", vel: 0 });
    }
    R.tot = R.reduce((s, x) => s + x.d, 0);
    return R;
  };

  MAQ.PIEZAS.rooftopplaza = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const suelo = ctx.suelo || ctx.altura;
      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, A = clamp(+p.alto_m || 26, 8, 80);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const Z0 = suelo(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, Z0 + (A + h) * M, -y]; };
        const Es = (u, v, h) => { const [x, y] = W(u, v); return [x, suelo(x, y) + h * M, -y]; };   // sobre el suelo del mundo
        const XW = (x, y, z) => E(x, z, y);
        const XS = (x, y, z) => Es(x, z, y);
        const XL = (x, y, z) => [x, y, -z];                     // local de lo que se mueve: (u, h, v) → (x, y, z = −v)
        const refW = (du, dv, dh = 0) => [du * ux - dv * uy, dh, -(du * uy + dv * ux)];

        // ---- los tonos (todos del estilo)
        const cPiso = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscuro ? 1.15 : 1.0);
        const cPiso2 = cPiso.clone().lerp(tonos.arena, 0.3).multiplyScalar(0.92);
        const cMadera = tonos.techo.clone().lerp(tonos.arena, 0.55).multiplyScalar(oscuro ? 1.2 : 0.92);
        const cCesped = tonos.verde.clone().lerp(tonos.campo, 0.35).multiplyScalar(oscuro ? 1.5 : 1.05);
        const cHoja = tonos.verde.clone().multiplyScalar(oscuro ? 1.6 : 0.82);
        const cHoja2 = tonos.verde.clone().lerp(tonos.arena, 0.25).multiplyScalar(oscuro ? 1.5 : 0.95);
        const cTronco = lin(COL.tierra_media).lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 1.3 : 0.75);
        const cBorde = tonos.muro.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.1 : 0.95);
        const cFach = tonos.muro.clone().lerp(lin(COL.costa), 0.2).multiplyScalar(oscuro ? 1.15 : 1.0);
        const cFach2 = cFach.clone().lerp(tonos.asfalto, 0.25);
        const cPodio = tonos.muro.clone().lerp(tonos.asfalto, 0.22).multiplyScalar(oscuro ? 1.1 : 0.95);
        const cAcero = tonos.asfalto.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.25 : 0.7);
        const cAceroC = cAcero.clone().lerp(tonos.muro, 0.4);
        const cVidrio = tonos.agua.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 0.75 : 0.55);
        const cLuz = lin(COL.luces);
        const cVitrina = noche ? cLuz.clone().multiplyScalar(0.75).lerp(tonos.muro, 0.15) : cVidrio.clone();
        const cVentanal = noche ? cLuz.clone().multiplyScalar(0.45).lerp(lin(COL.costa), 0.35) : cVidrio.clone().lerp(lin(COL.costa), 0.18);
        // el techo es de VIDRIO claro (m: crítica 1 de oakland-mall): poco opaco, con reflejos tenues; nunca un velo blanco
        const cMembrana = tonos.agua.clone().lerp(lin(COL.costa), 0.45).lerp(tonos.muro, 0.12).multiplyScalar(oscuro ? 1.1 : 0.95);
        const opTecho = clamp(p.opacidad_techo === undefined || p.opacidad_techo === null ? 0.15 : +p.opacidad_techo, 0, 1);
        const cReflejo = (noche ? cLuz.clone().lerp(lin(COL.costa), 0.5).multiplyScalar(0.07) : lin(COL.costa).lerp(tonos.muro, 0.5).multiplyScalar(0.09));
        const cMesa = tonos.muro.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(oscuro ? 1.3 : 1.1);
        const cSilla = cAcero.clone().lerp(cMadera, 0.45);
        const cOscuro = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.5 : 0.3);
        const TOLDOS = [tonos.secundario.clone().multiplyScalar(0.9), tonos.techo.clone(), tonos.verde.clone().lerp(tonos.muro, 0.35),
          tonos.arena.clone().lerp(tonos.techo, 0.5), tonos.asfalto.clone().lerp(tonos.muro, 0.3)];
        const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

        // ---- caras con la luz horneada
        const cara = (acc, P, col, ref) => {
          const [Q0, Q1, , Q3] = P, e1 = [Q1[0] - Q0[0], Q1[1] - Q0[1], Q1[2] - Q0[2]], e2 = [Q3[0] - Q0[0], Q3[1] - Q0[1], Q3[2] - Q0[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const bx = (acc, X, x0, x1, y0, y1, z0, z1, col, op = {}) => {
          const C = X((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          const F = [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
            [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
            [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]];
          F.forEach((q, k) => {
            if ((k === 0 && op.sinTope) || (k === 5 && !op.fondo)) return;
            const V = q.map((a) => X(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const tubo = (acc, P0, P1, rr, seg, col, tapa) => {
          const d = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (q) => [0, 1, 2].map((j) => (Math.cos(q) * p1[j] + Math.sin(q) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(P0, va), S(P0, vb), S(P1, vb), S(P1, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(P1, va), S(P1, vb), P1, P1], tapa, a); cara(acc, [S(P0, va), S(P0, vb), P0, P0], tapa, a.map((x) => -x)); }
          }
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
        const cw = (acc, u0, u1, v0, v1, h0, h1, col, op) => bx(acc, XW, u0, u1, h0, h1, v0, v1, col, op);
        const twu = (acc, u0, v0, h0, u1, v1, h1, rr, seg, col, tapa) => tubo(acc, E(u0, v0, h0), E(u1, v1, h1), rr * M, seg, col, tapa);
        const gmu = (acc, u, v, h, rx, ry, rz, rot, col) => gema(acc, E(u, v, h), rx * M, ry * M, rz * M, rot, col);
        const losa = (acc, u0, u1, v0, v1, h, cel, colf) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cel)), nv = Math.max(1, Math.round((v1 - v0) / cel)), l = sombra(0, 1, 0);
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h), c = colf(uu, vv); acc.pos.push(P[0], P[1], P[2]); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        // un panel vertical de vidrio (u0,v0)→(u1,v1) de h0 a h1, mirando hacia `ref` (du, dv)
        const panel = (acc, u0, v0, u1, v1, h0, h1, col, du, dv) => cara(acc, [E(u0, v0, h0), E(u1, v1, h0), E(u1, v1, h1), E(u0, v0, h1)], col, refW(du, dv));
        const mats = [];
        const nueva = () => malla.nueva();
        const poner = (acc, op) => { const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = (op && op.alfa < 1) ? 6 : 3; scene.add(m); mats.push(m.material); return m; };
        const piso = nueva(), solido = nueva(), veg = nueva(), acero = nueva(), vid = nueva(), cristal = nueva(), deck = nueva(), lejos = nueva(), vidL = nueva();
        const vidN = noche ? vidL : vid;   // lo que de noche emite luz (vidrieras y ventanales encendidos)
        const LUCES = [];   // [u, v, h, clase (0 farol, 1 foco chico), alfa, enMundo?]

        // ================= el edificio hacia abajo (franjas genéricas) y la losa
        const bandas = (u0, u1, v0, v1) => {
          cw(solido, u0, u1, v0, v1, -A - 1.5, -0.35, cPodio);
          for (let h = -3.2; h > -A + 1; h -= 3.2) {
            cw(solido, u0 - 0.15, u1 + 0.15, v0 - 0.15, v1 + 0.15, h - 0.35, h + 0.12, cPodio.clone().multiplyScalar(1.08), { fondo: true });
            { const lit = noche && hz(Math.round(h * 10), 3) < 0.5; cw(lit ? vidL : vid, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, h - 2.6, h - 0.6, lit ? cVentanal : cVidrio.clone().multiplyScalar(0.85), { sinTope: true }); }
          }
        };
        bandas(D.u0, D.u1, D.v0, D.v1);
        cw(solido, D.u0 - 0.3, D.u1 + 0.3, D.v0 - 0.3, D.v1 + 0.3, -0.6, -0.05, cBorde, { fondo: true, sinTope: true });
        // el piso de la losa, sin el hueco de las gradas
        const tonoPiso = (u, v) => (Math.abs(u) < 1.6 || Math.abs(v + 2) < 1.6 ? cPiso2 : cPiso).clone().multiplyScalar(0.95 + 0.08 * hz(Math.floor(u / 1.2) * 977 + Math.floor(v / 1.2), 5));
        losa(piso, D.u0, D.u1, D.v0, HUECO.v0, 0, 2.4, tonoPiso);
        losa(piso, D.u0, HUECO.u0, HUECO.v0, D.v1, 0, 2.4, tonoPiso);
        losa(piso, HUECO.u1, D.u1, HUECO.v0, D.v1, 0, 1.2, tonoPiso);
        losa(piso, HUECO.u0, HUECO.u1, HUECO.v1, D.v1, 0, 1.2, tonoPiso);
        // el pretil y la baranda de vidrio del borde (sur, este y oeste del mirador)
        const baranda = (u0, v0, u1, v1, du, dv, h = 0) => {
          panel(cristal, u0, v0, u1, v1, h + 0.15, h + 1.1, cVidrio.clone().lerp(lin(COL.costa), 0.4), du, dv);
          twu(acero, u0, v0, h + 1.12, u1, v1, h + 1.12, 0.045, 6, cAceroC, null);
          const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 1.6));
          for (let k = 0; k <= n; k++) { const q = k / n, u = u0 + (u1 - u0) * q, v = v0 + (v1 - v0) * q; cw(acero, u - 0.03, u + 0.03, v - 0.03, v + 0.03, h, h + 1.12, cAcero); }
        };
        cw(solido, D.u0, D.u1, D.v0, D.v0 + 0.3, 0, 0.18, cBorde);
        baranda(D.u0 + 0.2, D.v0 + 0.15, D.u1 - 0.2, D.v0 + 0.15, 0, -1);
        baranda(D.u1 - 0.15, D.v0 + 0.2, D.u1 - 0.15, -12, 1, 0);
        baranda(D.u0 + 0.15, D.v0 + 0.2, D.u0 + 0.15, -22.5, -1, 0);
        // el hueco: paredes hacia abajo, el piso de abajo con su luz y la baranda alrededor
        {
          const { u0, u1, v0, v1 } = HUECO;
          cw(solido, u0, u1, v0 - 0.3, v0, -6.2, 0, cPodio); cw(solido, u0, u1, v1, v1 + 0.3, -6.2, 0, cPodio);
          cw(solido, u1, u1 + 0.3, v0, v1, -6.2, 0, cPodio); cw(solido, u0 - 0.3, u0, v0, v1, -6.2, -0.4, cPodio);
          losa(piso, u0, u1 + 3, v0, v1, ESC.h0, 1.5, () => (noche ? cLuz.clone().multiplyScalar(0.35).lerp(cPiso, 0.5) : cPiso.clone().multiplyScalar(0.7)));
          baranda(u0, v0 - 0.15, u1, v0 - 0.15, 0, -1); baranda(u0, v1 + 0.15, u1, v1 + 0.15, 0, 1); baranda(u1 + 0.15, v0, u1 + 0.15, v1, 1, 0);
        }

        // ================= la plaza: arriates de césped con árboles, andador, bancas, faroles
        const ARR = [[-16, -3, -17, -5], [3, 22, -17, -5], [-16, -3, 1, 10], [3, 22, 1, 10]];
        ARR.forEach(([u0, u1, v0, v1], ia) => {
          cw(solido, u0, u1, v0, v1, 0, 0.45, cBorde, { tope: cCesped });
          losa(veg, u0 + 0.3, u1 - 0.3, v0 + 0.3, v1 - 0.3, 0.52, 2, (u, v) => cCesped.clone().multiplyScalar(0.9 + 0.16 * hz(Math.floor(u) * 131 + Math.floor(v), 7 + ia)));
          // los árboles: tronco de 12 lados y copa de varias gemas
          const nA = Math.max(2, Math.round((u1 - u0) / 6));
          for (let k = 0; k < nA; k++) {
            const u = u0 + (u1 - u0) * (k + 0.5) / nA + (hz(ia * 10 + k, 11) - 0.5) * 1.5, v = (v0 + v1) / 2 + (hz(ia * 10 + k, 12) - 0.5) * 3;
            const ht = 3.4 + 1.6 * hz(ia * 10 + k, 13), rc = 1.7 + 0.8 * hz(ia * 10 + k, 14);
            twu(veg, u, v, 0.45, u, v, ht, 0.16, 12, cTronco, null);
            for (let j = 0; j < 5; j++) {
              const a = TAU * (j / 5 + hz(ia * 10 + k, 15)), rr = j === 0 ? 0 : rc * 0.55;
              gmu(veg, u + Math.cos(a) * rr, v + Math.sin(a) * rr, ht + (j === 0 ? 0.6 : 0.1), rc * 0.85, rc * 0.7, rc * 0.85, a, (j % 2 ? cHoja2 : cHoja).clone().multiplyScalar(0.88 + 0.2 * hz(k * 7 + j, 16)));
            }
          }
          // arbustos al borde
          for (let k = 0; k < 14; k++) {
            const side = k % 4, q = hz(ia * 40 + k, 17);
            const u = side < 2 ? u0 + 0.9 + (u1 - u0 - 1.8) * q : (side === 2 ? u0 + 0.9 : u1 - 0.9);
            const v = side < 2 ? (side === 0 ? v0 + 0.9 : v1 - 0.9) : v0 + 0.9 + (v1 - v0 - 1.8) * q;
            gmu(veg, u, v, 0.8, 0.6, 0.45, 0.6, q * 3, cHoja2.clone().multiplyScalar(0.85 + 0.2 * hz(k, 18)));
          }
          // dos bancas de madera por arriate, del lado del andador
          for (const fu of [0.3, 0.7]) {
            const u = u0 + (u1 - u0) * fu, vb = v1 < 0 ? v1 + 1.0 : v0 - 1.0, s = v1 < 0 ? 1 : -1;
            cw(deck, u - 1.0, u + 1.0, vb - 0.22, vb + 0.22, 0.42, 0.48, cMadera);
            cw(deck, u - 1.0, u + 1.0, vb + s * 0.24, vb + s * 0.3, 0.5, 0.9, cMadera);
            for (const e of [-0.85, 0.85]) cw(acero, u + e - 0.04, u + e + 0.04, vb - 0.2, vb + 0.25, 0, 0.44, cAcero);
          }
        });
        // un andador en cruz con borde marcado
        cw(solido, -PU + 9, PU - 4, -2.0, -1.88, 0, 0.03, cBorde); cw(solido, -PU + 9, PU - 4, -0.12, 0, 0, 0.03, cBorde);
        // los faroles
        const FAR = [[-15.4, -11], [-2, -11], [2, -11], [24, -11], [-15.4, 5], [24, 5], [-17.6, -19.6], [24, -19.6], [-6, -20], [8, -20]];
        for (const [u, v] of FAR) {
          cw(solido, u - 0.2, u + 0.2, v - 0.2, v + 0.2, 0, 0.25, cAcero);
          twu(acero, u, v, 0.25, u, v, 4.2, 0.07, 8, cAcero, cAcero);
          cw(acero, u - 0.22, u + 0.22, v - 0.22, v + 0.22, 4.2, 4.62, noche ? cLuz : cAceroC.clone().lerp(cVidrio, 0.4), { fondo: true });
          cw(acero, u - 0.28, u + 0.28, v - 0.28, v + 0.28, 4.62, 4.7, cAcero);
          LUCES.push([u, v, 4.4, 0, 1]);
        }
        // el mirador sur: jardineras con arbustos y tumbonas mirando a la ciudad
        for (let u = -40; u <= 40; u += 10) {
          if (Math.abs(u) < 3) continue;
          cw(solido, u - 2.2, u + 2.2, -33.2, -32.0, 0, 0.7, cBorde, { tope: cCesped });
          for (let k = 0; k < 4; k++) gmu(veg, u - 1.6 + k * 1.05, -32.6, 0.95, 0.55, 0.45, 0.5, k, cHoja2.clone().multiplyScalar(0.85 + 0.2 * hz(u * 7 + k, 21)));
        }
        for (let u = -36; u <= 36; u += 10) {
          cw(deck, u - 0.9, u + 0.9, -29.6, -27.6, 0.3, 0.38, cMadera);
          cw(deck, u - 0.9, u + 0.9, -29.9, -29.6, 0.38, 0.9, cMadera);
          for (const e of [-0.75, 0.75]) cw(acero, u + e - 0.05, u + e + 0.05, -29.8, -27.7, 0, 0.3, cAcero);
        }

        // ================= los restaurantes: planta con vidrieras y toldos, segundo nivel de ventanales con balcón
        const DOORS = [];   // [u, v, du, dv] puertas, y hacia dónde se sale
        const fachada = (lado) => {
          // lado "N": frente en v = 24 de u −30 a 44; "W": frente en u = −30 de v −22 a 24
          const N = lado === "N", a0 = N ? -30 : -22, a1 = N ? D.u1 : 24, nU = N ? 6 : 4, w = (a1 - a0) / nU;
          const fr = N ? 24 : -30, fondo = N ? D.v1 : D.u0, sg = N ? 1 : -1;     // sg: hacia dónde queda el fondo
          const caja = (s0, s1, q0, q1, h0, h1, col, op) => N ? cw(solido, s0, s1, q0, q1, h0, h1, col, op) : cw(solido, q0, q1, s0, s1, h0, h1, col, op);
          const vidr = (accX, s0, s1, q, h0, h1, col) => N ? panel(accX, s0, q, s1, q, h0, h1, col, 0, -1) : panel(accX, q, s0, q, s1, h0, h1, col, 1, 0);
          const pto = (s, q) => (N ? [s, q] : [q, s]);
          // el volumen: muro de fondo, losas y pretil
          const qF = fr + sg * 0.0, qB = fondo;
          caja(a0, a1, Math.min(qF, qB) + (N ? 1.2 : 0), Math.max(qF, qB) - (N ? 0 : 1.2), 0, H1, cFach2, {});
          caja(a0 - (N ? 0 : 0), a1, Math.min(qF - sg * 1.6, qB), Math.max(qF - sg * 1.6, qB), H1, H2, cFach, { fondo: true });
          caja(a0, a1, Math.min(qF + sg * 1.0, qB), Math.max(qF + sg * 1.0, qB), H2, H3, cFach2, {});
          caja(a0, a1, Math.min(qF + sg * 0.6, qB), Math.max(qF + sg * 0.6, qB), H3, H3 + 0.3, cFach, { tope: cFach.clone().multiplyScalar(1.05) });
          { const qe = qF + sg * 0.6; caja(a0, a1, Math.min(qe, qe + sg * 0.3), Math.max(qe, qe + sg * 0.3), H3 + 0.3, HP, cFach); }
          // equipos sobre la azotea (cajas genéricas)
          for (let k = 0; k < nU; k++) { const s = a0 + w * (k + 0.5), q = (qF + qB) / 2 + sg * 2; const [uu, vv] = pto(s, q); cw(solido, uu - 1.2, uu + 1.2, vv - 0.9, vv + 0.9, H3 + 0.3, H3 + 1.5, cAceroC); }
          // el balcón del segundo nivel con su baranda
          const qb = fr - sg * 1.6;
          if (N) baranda(a0 + 0.2, qb + 0.1, a1 - 0.2, qb + 0.1, 0, -1, H2); else baranda(qb - 0.1, a0 + 0.2, qb - 0.1, a1 - 0.2, 1, 0, H2);
          for (let k = 0; k < nU; k++) {
            const s0 = a0 + w * k, s1 = s0 + w, sc = (s0 + s1) / 2;
            // pilastras entre locales
            caja(s0 - 0.3, s0 + 0.3, Math.min(fr - sg * 0.25, fr + sg * 1.2), Math.max(fr - sg * 0.25, fr + sg * 1.2), 0, H1, cFach, {});
            // vidriera de la planta (con montantes cada 2 m) y la puerta
            const q = fr + sg * 0.05;
            vidr(vidN, s0 + 0.3, s1 - 0.3, q - sg * 0.02, 0.15, 3.4, cVitrina);
            cw(solido, ...(N ? [s0 + 0.3, s1 - 0.3, q - 0.12, q + 0.02] : [q - 0.02, q + 0.12, s0 + 0.3, s1 - 0.3]), 0, 0.15, cAcero);
            cw(solido, ...(N ? [s0 + 0.3, s1 - 0.3, q - 0.12, q + 0.02] : [q - 0.02, q + 0.12, s0 + 0.3, s1 - 0.3]), 3.4, 3.55, cAcero);
            for (let s = s0 + 2.3; s < s1 - 0.8; s += 2.0) { const [uu, vv] = pto(s, q - sg * 0.08); cw(acero, uu - 0.05, uu + 0.05, vv - 0.05, vv + 0.05, 0.15, 3.4, cAcero); }
            // la franja ciega sobre la vidriera y el toldo
            caja(s0 + 0.3, s1 - 0.3, Math.min(q, q + sg * 0.3), Math.max(q, q + sg * 0.3), 3.55, H1, cFach.clone().multiplyScalar(0.96 + 0.06 * hz(k, 31 + (N ? 0 : 5))), {});
            const cT = TOLDOS[Math.floor(hz(k + (N ? 0 : 10), 32) * TOLDOS.length)];
            const [ua, va] = pto(s0 + 0.6, q), [ub, vb] = pto(s1 - 0.6, q), [uc, vc] = pto(s1 - 0.6, q - sg * 1.7), [ud, vd] = pto(s0 + 0.6, q - sg * 1.7);
            cara(solido, [E(ua, va, 3.75), E(ub, vb, 3.75), E(uc, vc, 3.3), E(ud, vd, 3.3)], cT, [0, 1, 0]);
            cara(solido, [E(ud, vd, 3.3), E(uc, vc, 3.3), E(uc, vc, 3.05), E(ud, vd, 3.05)], cT.clone().multiplyScalar(0.8), refW(...(N ? [0, -1] : [1, 0])));
            // la puerta
            let sd = sc + 2.3 * (hz(k, 33) < 0.5 ? -1 : 1);
            if (N && sd < PU - 2) { const g = Math.round((sd - GN(0) - 2.375) / 4.75); sd = GN(clamp(g, 0, 10)) + 2.375; }
            if (!N) { const g = Math.round((sd - GW(0) - 2.3) / 4.6); sd = GW(clamp(g, 0, 6)) + 2.3; }
            sd = clamp(sd, s0 + 1.3, s1 - 1.3);
            { const [uu, vv] = pto(sd, q - sg * 0.04); cw(solido, uu - (N ? 0.9 : 0.06), uu + (N ? 0.9 : 0.06), vv - (N ? 0.06 : 0.9), vv + (N ? 0.06 : 0.9), 0.15, 2.6, cOscuro); }
            const [udx, udy] = pto(sd, fr - sg * 0.6);
            DOORS.push([udx, udy, N ? 0 : 1, N ? -1 : 0, lado]);
            // los ventanales del segundo nivel
            const q2 = fr + sg * 1.0 - sg * 0.04;
            vidr(vidN, s0 + 0.3, s1 - 0.3, q2, H2 + 0.2, H3 - 0.25, cVentanal);
            for (let s = s0 + 0.3; s <= s1 - 0.2; s += (s1 - s0 - 0.6) / 4) { const [uu, vv] = pto(s, q2 - sg * 0.05); cw(acero, uu - 0.06, uu + 0.06, vv - 0.06, vv + 0.06, H2 + 0.2, H3 - 0.25, cAcero); }
            { const [uu, vv] = pto(sc, q2 - sg * 0.05); cw(acero, ...(N ? [s0 + 0.3, s1 - 0.3, vv - 0.06, vv + 0.06] : [uu - 0.06, uu + 0.06, s0 + 0.3, s1 - 0.3]), H2 + 2.6, H2 + 2.72, cAcero); }
          }
        };
        fachada("N"); fachada("W");
        cw(solido, D.u0, -30, 24, D.v1, 0, HP, cFach2, { tope: cFach });                       // la esquina
        // las columnas del balcón (lejos de las puertas)
        const libreP = (a, eje) => DOORS.every((d) => Math.abs((eje === "u" ? d[0] : d[1]) - a) > 0.9 || (eje === "u" ? d[4] !== "N" : d[4] !== "W"));
        for (let u = -28; u <= 42; u += 7) if (libreP(u, "u")) cw(solido, u - 0.18, u + 0.18, 22.4, 22.76, 0, H1, cFach);
        for (let v = -20; v <= 22; v += 7) if (libreP(v, "v")) cw(solido, -28.76, -28.4, v - 0.18, v + 0.18, 0, H1, cFach);

        // ================= las terrazas: duela, jardineras bajas, mesas con sillas y sombrillas
        losa(deck, -PU + 0.2, PU - 0.2, 12.8, 22.3, 0.06, 1.0, (u, v) => cMadera.clone().multiplyScalar(0.9 + 0.12 * hz(Math.floor(u * 2), 41)));
        losa(deck, -PU + 0.2, -19.2, -21.8, 12.8, 0.06, 1.0, (u, v) => cMadera.clone().multiplyScalar(0.9 + 0.12 * hz(Math.floor(v * 2), 42)));
        for (let k = 0; k < 11; k++) {   // jardineras bajas que separan la terraza norte de la plaza (los pasos quedan entre ellas)
          const u = GN(k) - 1.6;
          cw(solido, u, u + 3.2, 12.2, 12.8, 0, 0.6, cBorde, { tope: cCesped });
          for (let q = 0; q < 4; q++) gmu(veg, u + 0.4 + q * 0.8, 12.5, 0.8, 0.42, 0.34, 0.32, q, cHoja.clone().multiplyScalar(0.9 + 0.2 * hz(k * 7 + q, 43)));
        }
        for (let k = 0; k < 7; k++) {
          const v = GW(k) - 1.5;
          cw(solido, -19.4, -18.8, v, v + 3.0, 0, 0.6, cBorde, { tope: cCesped });
          for (let q = 0; q < 4; q++) gmu(veg, -19.1, v + 0.4 + q * 0.75, 0.8, 0.32, 0.34, 0.42, q, cHoja.clone().multiplyScalar(0.9 + 0.2 * hz(k * 7 + q, 44)));
        }
        // los sitios de mesa, por orden de llenado: la fila norte de adelante, la columna oeste de adentro, la fila de atrás…
        const SIT = [];
        for (let k = 0; k < 11; k++) SIT.push([GN(k), 15.6]);
        for (let k = 0; k < 7; k++) SIT.push([-22.0, GW(k)]);
        for (let k = 0; k < 11; k++) SIT.push([GN(k), 19.6]);
        for (let k = 0; k < 7; k++) SIT.push([-25.6, GW(k)]);
        const NM = clamp(p.mesas | 0, 0, SIT.length), MESAS = SIT.slice(0, NM);
        const SENT = [];   // [u, v, du, dv, periodo, fase] los comensales
        const HT = 0.74;
        MESAS.forEach(([u, v], i) => {
          const a0 = hz(i, 51) * TAU, cuatro = hz(i, 52) < 0.35;
          // la mesa: pie, base y cubierta redonda (16 lados), con dos platos
          tubo(deck, E(u, v, 0.06), E(u, v, HT - 0.03), 0.045 * M, 8, cAcero, null);
          tubo(deck, E(u, v, 0.06), E(u, v, 0.1), 0.26 * M, 12, cAcero, cAcero);
          tubo(deck, E(u, v, HT - 0.035), E(u, v, HT), 0.46 * M, 16, cMesa, cMesa);
          const nS = cuatro ? 4 : 2, oc = clamp(Math.round(nS * (0.45 + 0.6 * hz(i, 53))), 0, nS);
          for (let s = 0; s < nS; s++) {
            const a = a0 + TAU * s / nS, cu = u + Math.cos(a) * 0.68, cv = v + Math.sin(a) * 0.68, ca = Math.cos(a), sa = Math.sin(a);
            // la silla: asiento, respaldo y patas
            const sx = (du, dv, h) => E(cu + du * ca - dv * sa, cv + du * sa + dv * ca, h);
            cara(deck, [sx(-0.21, -0.21, 0.46), sx(0.21, -0.21, 0.46), sx(0.21, 0.21, 0.46), sx(-0.21, 0.21, 0.46)], cSilla, [0, 1, 0]);
            cara(deck, [sx(0.22, -0.21, 0.46), sx(0.22, 0.21, 0.46), sx(0.26, 0.21, 0.92), sx(0.26, -0.21, 0.92)], cSilla.clone().multiplyScalar(0.9), refW(-ca, -sa));
            for (const [du, dv] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) tubo(deck, sx(du, dv, 0.06), sx(du, dv, 0.46), 0.018 * M, 4, cAcero, null);
            if (s < oc) SENT.push([cu, cv, -ca, -sa, 4 + 2 * hz(i * 5 + s, 54), hz(i * 5 + s, 55)]);
            else tubo(deck, E(u - ca * 0.28, v - sa * 0.28, HT), E(u - ca * 0.28, v - sa * 0.28, HT + 0.015), 0.11 * M, 10, cMesa.clone().multiplyScalar(1.08), cMesa.clone().multiplyScalar(1.12));
          }
          // una sombrilla cada tanto (octágono de tela genérica)
          if (hz(i, 56) < 0.3) {
            const cT = TOLDOS[Math.floor(hz(i, 57) * TOLDOS.length)], R = 1.35, hT = 2.55;
            tubo(deck, E(u, v, HT), E(u, v, hT + 0.35), 0.03 * M, 6, cAcero, null);
            for (let k = 0; k < 8; k++) {
              const a = TAU * k / 8, b = TAU * (k + 1) / 8;
              cara(deck, [E(u, v, hT + 0.35), E(u, v, hT + 0.35), E(u + R * Math.cos(b), v + R * Math.sin(b), hT), E(u + R * Math.cos(a), v + R * Math.sin(a), hT)], cT.clone().multiplyScalar(k % 2 ? 0.92 : 1), [0, 1, 0]);
            }
          }
        });
        // guirnaldas sobre la terraza norte: cable desde el balcón hasta postes en la jardinera (de noche, focos)
        for (let kk = 0; kk <= 10; kk += 2) {
          const u = GN(kk);
          twu(acero, u, 12.5, 0.6, u, 12.5, 4.0, 0.04, 6, cAcero, null);
          const n = 9;
          let prev = null;
          for (let k = 0; k <= n; k++) {
            const q = k / n, v = 12.5 + (22.4 - 12.5) * q, h = 4.0 + (4.6 - 4.0) * q - 0.7 * Math.sin(Math.PI * q);
            if (prev) twu(acero, u, prev[0], prev[1], u, v, h, 0.012, 3, cOscuro, null);
            prev = [v, h];
            if (k > 0 && k < n) LUCES.push([u, v, h - 0.08, 1, 0.8]);
          }
        }

        // ================= los accesos: núcleo de elevadores, cubos de vidrio, puente al segundo nivel
        cw(solido, 37.2, D.u1, -11, 11, 0, HP + 1.4, cFach2, { tope: cFach });
        cw(vidN, 37.12, 37.2, -10.4, 10.4, 0.2, 3.2, cVitrina, {});
        cw(vidN, 37.12, 37.2, -10.4, 10.4, H2 + 0.3, H3 - 0.3, cVentanal, {});
        cw(solido, 33.0, 37.2, -9.8, 9.8, H2 - 0.4, H2, cFach, { fondo: true });                 // el pasillo del segundo nivel
        baranda(33.05, -9.6, 33.05, 9.6, -1, 0, H2);
        for (const v of ELE.vs) {
          const u = ELE.u;
          // el cubo: postes en las esquinas, vidrio, remate arriba
          for (const [du, dv] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) cw(acero, u + du - 0.07, u + du + 0.07, v + dv - 0.07, v + dv + 0.07, -0.5, 13.2, cAcero);
          for (const h of [3.2, H2 + 3.4, 13]) cw(acero, u - 1.3, u + 1.3, v - 1.3, v + 1.3, h, h + 0.15, cAcero, { fondo: true, sinTope: h < 13 });
          const cV = cVidrio.clone().lerp(lin(COL.costa), 0.45);
          panel(cristal, u - 1.25, v - 1.25, u + 1.25, v - 1.25, 0, 13, cV, 0, -1); panel(cristal, u - 1.25, v + 1.25, u + 1.25, v + 1.25, 0, 13, cV, 0, 1);
          panel(cristal, u + 1.25, v - 1.25, u + 1.25, v + 1.25, 0, 13, cV, 1, 0); panel(cristal, u - 1.25, v - 1.25, u - 1.25, v + 1.25, 3.2, 13, cV, -1, 0);
          cw(solido, u - 1.6, u - 1.25, v - 1.3, v + 1.3, 0, 0.04, cAceroC);            // el umbral
        }
        // las gradas eléctricas: armazón inclinado, balaustradas de vidrio, pasamanos
        const gradas = (u0, h0, u1, h1, v) => {
          const S = (q, dv, dh) => E(u0 + (u1 - u0) * q, v + dv, h0 + (h1 - h0) * q + dh);
          const lado = (dv, du) => cara(solido, [S(0, dv, -0.9), S(1, dv, -0.9), S(1, dv, 0.05), S(0, dv, 0.05)], cAceroC, refW(0, du));
          lado(-0.72, -1); lado(0.72, 1);
          cara(solido, [S(0, -0.72, -0.9), S(1, -0.72, -0.9), S(1, 0.72, -0.9), S(0, 0.72, -0.9)], cAcero, [0, -1, 0]);
          for (const dv of [-0.66, 0.66]) {
            cara(cristal, [S(0, dv, 0.08), S(1, dv, 0.08), S(1, dv, 0.95), S(0, dv, 0.95)], cVidrio.clone().lerp(lin(COL.costa), 0.4), refW(0, dv));
            tubo(acero, S(0, dv, 0.98), S(1, dv, 0.98), 0.05 * M, 6, cOscuro, null);
          }
          // los tramos planos de arriba y abajo (peines)
          const ub = u1 + Math.sign(u1 - u0) * 1.8, ua = u0 - Math.sign(u1 - u0) * 1.8;
          cw(solido, Math.min(u1, ub), Math.max(u1, ub), v - 0.72, v + 0.72, h1 - 0.5, h1 + 0.03, cAceroC);
          cw(solido, Math.min(u0, ua), Math.max(u0, ua), v - 0.72, v + 0.72, h0 - 0.5, h0 + 0.03, cAceroC);
        };
        for (const v of ESC.vs) gradas(ESC.u0, ESC.h0, ESC.u1, 0, v);
        for (const v of ESC2.vs) gradas(ESC2.u0, 0, ESC2.u1, ESC2.h1, v);
        cw(solido, 41.0, D.u1, -20.2, -12.6, H2 - 0.45, H2, cFach, { fondo: true });     // el descanso del segundo nivel
        cw(solido, 43.4, D.u1, -20.2, -11, 0, HP, cFach2);
        cw(vidN, 43.32, 43.4, -19.6, -12.8, H2 + 0.1, H2 + 3, cVitrina);                     // la puerta al segundo nivel del edificio
        baranda(41.2, -20.15, 43.3, -20.15, 0, -1, H2);

        // ================= el techo retráctil: columnas, vigas carril (fijas) y paneles en arco (se mueven)
        for (const sv of [-1, 1]) {
          for (const u of [-PU, -PU / 3, PU / 3, PU, 36.5]) {
            twu(acero, u, sv * RV, 0, u, sv * RV, RH, 0.28, 12, cAceroC, cAceroC);
            cw(solido, u - 0.5, u + 0.5, sv * RV - 0.5, sv * RV + 0.5, 0, 0.3, cBorde);
            twu(acero, u, sv * RV, RH - 2.2, u + 2.2, sv * RV, RH - 0.3, 0.09, 8, cAceroC, null);
            twu(acero, u, sv * RV, RH - 2.2, u - 2.2, sv * RV, RH - 0.3, 0.09, 8, cAceroC, null);
          }
          cw(acero, -PU - 1, 37.5, sv * RV - 0.35, sv * RV + 0.35, RH - 0.6, RH, cAcero, { fondo: true, tope: cAceroC });
          cw(acero, -PU - 1, 37.5, sv * RV - 0.12, sv * RV + 0.12, RH, RH + 0.12, cAceroC);
        }

        // ================= los vecinos genéricos alrededor (con `entorno`)
        if (p.entorno !== false) {
          for (let i = 0, n = 0; i < 120 && n < 18; i++) {
            const a = TAU * hz(i, 61), d = 85 + 170 * hz(i, 62), u = Math.cos(a) * d, v = Math.sin(a) * d;
            if (u > D.u0 - 30 && u < D.u1 + 30 && v > D.v0 - 30 && v < D.v1 + 30) continue;
            n++;
            const la = 14 + 18 * hz(i, 63), lb = 14 + 16 * hz(i, 64), ht = 14 + 62 * Math.pow(hz(i, 65), 1.4);
            const c = [tonos.muro, tonos.techo, tonos.arena, tonos.pavimento][Math.floor(hz(i, 66) * 4)].clone().lerp(tonos.asfalto, 0.15 + 0.2 * hz(i, 67));
            bx(lejos, XS, u - la / 2, u + la / 2, 0, ht, v - lb / 2, v + lb / 2, c, { tope: c.clone().multiplyScalar(1.1) });
            for (let h = 3.2; h < ht - 1.5; h += 3.4) {
              const lit = noche && hz(i * 97 + Math.round(h), 68) < 0.45;
              bx(lit ? vidL : lejos, XS, u - la / 2 - 0.06, u + la / 2 + 0.06, h, h + 1.6, v - lb / 2 - 0.06, v + lb / 2 + 0.06, lit ? cLuz.clone().multiplyScalar(0.5).lerp(c, 0.3) : cVidrio.clone().lerp(c, 0.3), { sinTope: true });
            }
          }
        }

        // ================= las mallas fijas
        poner(piso, { desfase: 1, juntas: 1.2 * M, textura: 0.4 });
        poner(deck, { desfase: 2 });
        poner(solido, { desfase: 1 });
        poner(veg);
        poner(acero);
        poner(lejos, { lejos: 0.6 });
        const mVid = poner(vid, { desfase: 2 }); mats.splice(mats.indexOf(mVid.material), 1);
        if (vidL.pos.length) { malla.marcarLuz(vidL, 0, 1); const mL = poner(vidL, { desfase: 2, luz: true }); mats.splice(mats.indexOf(mL.material), 1); }
        const mCri = poner(cristal, { alfa: 0.32 }); mats.splice(mats.indexOf(mCri.material), 1);
        const BV = noche ? 1.7 : 1.0;

        // ================= lo que se mueve: geometrías en metros locales (XL: u, h, v)
        const matMov = malla.material(); mats.push(matMov);
        const matMovV = malla.material({ alfa: 0.35 });
        const matMem = malla.material({ alfa: Math.max(0.001, opTecho) }); mats.push(matMem);
        const matRef = malla.material({ aditivo: true, desfase: 3 });
        const mesh = (acc, mat, orden = 4) => { const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; return m; };
        const grupo = () => { const g = new THREE.Group(); g.rotation.order = "YXZ"; g.rotation.y = r; g.scale.setScalar(M); scene.add(g); return g; };
        const colocar = (g, u, v, h) => { const P = E(u, v, h); g.position.set(P[0], P[1], P[2]); };
        // las cabinas de los elevadores (2.2 × 2.2 × 2.6 m): piso, techo, postes, fondo; vidrio al frente y a los lados
        const gCab = (() => {
          const s = nueva(), v = nueva();
          bx(s, XL, -1.1, 1.1, -0.15, 0.05, -1.1, 1.1, cAceroC, { fondo: true });
          bx(s, XL, -1.1, 1.1, 2.55, 2.75, -1.1, 1.1, cAceroC, { fondo: true });
          cara(s, [XL(-1.05, 2.54, -1.05), XL(1.05, 2.54, -1.05), XL(1.05, 2.54, 1.05), XL(-1.05, 2.54, 1.05)], noche ? cLuz : cMesa, [0, -1, 0]);
          for (const [a, b] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) bx(s, XL, a - 0.05, a + 0.05, 0.05, 2.55, b - 0.05, b + 0.05, cAcero);
          bx(s, XL, 0.98, 1.06, 0.05, 2.55, -1.0, 1.0, cFach2);                         // el fondo
          bx(s, XL, -1.06, 1.0, 1.0, 1.06, -1.04, -0.98, cAcero); bx(s, XL, -1.06, 1.0, 1.0, 1.06, 0.98, 1.04, cAcero);   // pasamanos
          const cV = noche ? cLuz.clone().multiplyScalar(0.3).lerp(lin(COL.costa), 0.5) : cVidrio.clone().lerp(lin(COL.costa), 0.5);
          cara(v, [XL(-1.05, 0.05, -1.05), XL(-1.05, 0.05, 1.05), XL(-1.05, 2.55, 1.05), XL(-1.05, 2.55, -1.05)], cV, [-1, 0, 0]);
          cara(v, [XL(-1.05, 0.05, -1.05), XL(0.98, 0.05, -1.05), XL(0.98, 2.55, -1.05), XL(-1.05, 2.55, -1.05)], cV, [0, 0, 1]);
          cara(v, [XL(-1.05, 0.05, 1.05), XL(0.98, 0.05, 1.05), XL(0.98, 2.55, 1.05), XL(-1.05, 2.55, 1.05)], cV, [0, 0, -1]);
          return [malla.geometria(s), malla.geometria(v)];
        })();
        const CABS = ELE.vs.map((v, k) => {
          const g = grupo(); g.add(new THREE.Mesh(gCab[0], matMov)); const mv = new THREE.Mesh(gCab[1], matMovV); mv.renderOrder = 6; g.add(mv);
          g.children.forEach((m) => { m.frustumCulled = false; if (!m.renderOrder) m.renderOrder = 4; });
          return { g, v, k };
        });
        // los peldaños de cada grada (un tren de peldaños que corre: el desfase sale de t)

        const mkPeld = (u0, h0, u1, h1) => {
          const L = Math.abs(u1 - u0), n = Math.floor(L / PASO), s = nueva(), sg = Math.sign(u1 - u0), dh = (h1 - h0) / L;
          for (let k = 0; k < n; k++) {
            const x = sg * k * PASO, y = dh * k * PASO;
            bx(s, XL, Math.min(x, x + sg * PASO), Math.max(x, x + sg * PASO), y - 0.06, y + 0.02, -0.5, 0.5, k % 2 ? cOscuro : cOscuro.clone().multiplyScalar(1.25));
            bx(s, XL, Math.min(x, x + sg * 0.03), Math.max(x, x + sg * 0.03), y - Math.abs(dh * PASO), y, -0.5, 0.5, cAcero);
          }
          return { geo: malla.geometria(s), sg, dh };
        };
        const PELD = [];
        const peld = (P, v, u0, h0) => { const g = grupo(), m = new THREE.Mesh(P.geo, matMov); m.frustumCulled = false; m.renderOrder = 4; g.add(m); PELD.push({ g, v, u0, h0, ...P }); };
        for (const v of ESC.vs) peld(mkPeld(ESC.u0, ESC.h0, ESC.u1, 0), v, ESC.u0, ESC.h0);
        for (const v of ESC2.vs) peld(mkPeld(ESC2.u0, 0, ESC2.u1, ESC2.h1), v, ESC2.u0, 0);
        // los paneles del techo: arco de membrana entre dos costillas, con su carro en cada carril
        const PAN = [];
        for (let i = 0; i < NPAN; i++) {
          const hh = panelH(i), s = nueva(), m = nueva(), w = PANW / 2 + 0.25, NA = 12, rise = 2.3;
          const arco = (q) => { const v = -RV + 2 * RV * q; return [v, hh + 0.4 + rise * (1 - Math.pow(v / RV, 2))]; };
          const rf = nueva();
          for (let k = 0; k < NA; k++) {
            const [va, ha] = arco(k / NA), [vb, hb] = arco((k + 1) / NA);
            cara(m, [XL(-w, ha, va), XL(w, ha, va), XL(w, hb, vb), XL(-w, hb, vb)], cMembrana.clone().multiplyScalar(0.96 + 0.06 * (k % 2)), [0, 1, 0]);
            for (const uu of [-w, 0, w]) tubo(s, XL(uu, ha + 0.05, va), XL(uu, hb + 0.05, vb), uu === 0 ? 0.06 : 0.1, 6, cAceroC, null);
            if (k % 3 === 0 && k > 0) tubo(s, XL(-w, ha + 0.05, va), XL(w, ha + 0.05, va), 0.05, 6, cAceroC, null);   // el montante entre vidrios
          }
          // los reflejos tenues: dos franjas sesgadas sobre el vidrio (fijas en el panel, se van con él)
          for (const [q0, dq, kk] of [[0.18 + 0.1 * hz(i, 91), 0.05, 1], [0.55 + 0.12 * hz(i, 92), 0.03, 0.7]]) {
            const A0 = arco(q0), A1 = arco(q0 + 0.07), A2 = arco(q0 + 0.07 + dq), A3 = arco(q0 + dq), lf = 0.04;
            cara(rf, [XL(-w, A0[1] + lf, A0[0]), XL(w, A1[1] + lf, A1[0]), XL(w, A2[1] + lf, A2[0]), XL(-w, A3[1] + lf, A3[0])], cReflejo.clone().multiplyScalar(kk), [0, 1, 0]);
          }
          for (const sv of [-1, 1]) {
            bx(s, XL, -w, w, RH + 0.12, hh + 0.45, sv * RV - 0.2, sv * RV + 0.2, cAcero, { fondo: true });   // el carro sobre el carril
            for (const uu of [-w + 0.5, w - 0.5]) tubo(s, XL(uu, RH + 0.24, sv * RV - 0.25), XL(uu, RH + 0.24, sv * RV + 0.25), 0.14, 10, cOscuro, cOscuro);
          }
          const g = grupo(); g.add(mesh(s, matMov, 4)); const mm = mesh(m, matMem, 5); g.add(mm);
          if (opTecho > 0) g.add(mesh(rf, matRef, 6));
          PAN.push({ g, i });
        }

        // ================= la gente: comensales, meseros y quienes llegan
        const usaP = p.personajes !== false && !!MAQ.GENTE;
        const camisas = [tonos.secundario.clone().multiplyScalar(0.85), tonos.muro.clone().multiplyScalar(0.95), tonos.arena.clone(), tonos.techo.clone().multiplyScalar(0.9),
          lin(COL.costa).multiplyScalar(0.85), lin(COL.tierra_media).multiplyScalar(0.8)];
        const fl = (reparto, n, op) => (!n ? null : usaP ? MAQ.GENTE.flota(ctx, reparto, n, op) : ctx.flota("persona", n, op));
        const COM = ["ejecutiva", "ejecutivo", "vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "oficinista", "anciana"];
        const NCm = Math.min(SENT.length, 72);
        const flCom = fl((j) => COM[Math.floor(hz(j, 71) * COM.length)], NCm, { tamano: K, orden: 6, semilla: p.semilla % 991, pieza: p.id,
          color: (j) => camisas[(j + p.semilla) % camisas.length],
          pose: (j) => ({ nombre: "sentado_sorber", banco: false, mesa: HT, tazax: 0.5, periodo: SENT[j][4], fase: SENT[j][5] }) });
        // los meseros: de su puerta a una mesa cercana, atienden y vuelven (ciclo de 20 s)
        const NMe = MESAS.length ? clamp(p.meseros | 0, 0, 4) : 0, MESE = [];
        const doorsN = DOORS.filter((d) => d[4] === "N" && d[0] < PU - 2);
        for (let i = 0; i < NMe; i++) {
          const dr = doorsN[Math.floor((i + 0.5) * doorsN.length / NMe) % doorsN.length];
          let best = 0, bd = 1e9; MESAS.forEach(([u, v], j) => { const d = Math.hypot(u - dr[0], v - dr[1]) + 3 * hz(i * 13 + j, 72); if (d < bd) { bd = d; best = j; } });
          const [tu, tv] = MESAS[best], su = tu + 0.95 * Math.sign(dr[0] - tu || 1), sv = tv + 0.6;
          const R = armarRecorrido([[dr[0], dr[1], 0.06, "atender", 2 + 3 * hz(i, 73), 0, 0, -1], [dr[0], 21.3, 0.06], [su, sv, 0.06, "atender", 4.5, 0, (tu - su) / Math.hypot(tu - su, tv - sv), (tv - sv) / Math.hypot(tu - su, tv - sv)], [dr[0], 21.3, 0.06], [dr[0], dr[1], 0.06]], 1.15);
          MESE.push({ R, f: hz(i, 74) * 20, T: Math.max(20, R.tot + 1) });
        }
        const MES = ["comerciante", "vecino_urbano"];
        const cMes = tonos.asfalto.clone().lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.6 : 0.8);
        const estMes = (i, t) => { const m = MESE[i], tau = md(t + m.f, m.T); return recorrer(m.R, tau) || recorrer(m.R, m.R.tot); };
        const flMes = fl((j) => MES[j % 2], NMe, { tamano: K, orden: 6, semilla: (p.semilla + 17) % 991, pieza: p.id, color: () => cMes,
          pose: (j, tc) => { const e = estMes(j, tc); return e ? e.pose : "atender"; } });
        // quienes llegan: por las gradas desde abajo, o en elevador; caminan a la plaza y entran a un local (ciclo de 48 s)
        const NLl = clamp(p.gente | 0, 0, 30), LLE = [];
        const LLT = ["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "ejecutiva", "ejecutivo", "nina", "anciano", "nino"];
        for (let j = 0; j < NLl; j++) {
          const src = j % 5, dr = DOORS[Math.floor(hz(j, 81) * DOORS.length)], para = hz(j, 82) < 0.35;
          const pts = [];
          let off = 0, T = 48, kE = 0;
          if (src < 3) {    // las gradas desde abajo
            const v = ESC.vs[j % 2], q0 = 0.3 + 0.12 * hz(j, 83), u0 = ESC.u0 + (ESC.u1 - ESC.u0) * q0, h0 = ESC.h0 * (1 - q0);
            const vr = 0.45 * (ESC.u0 - ESC.u1) / Math.hypot(ESC.u0 - ESC.u1, ESC.h0);   // 0.45 m/s sobre la rampa, en planta
            pts.push([u0, v, h0], [ESC.u1, v, 0, null, 0, vr], [ESC.u1 - 1.6, v, 0], [26, 11.5, 0]);
            off = hz(j, 84) * T;
          } else {          // un elevador
            kE = Math.floor(hz(j, 85) * 4); const v = ELE.vs[kE];
            pts.push([ELE.u + 0.2, v, 0.05], [ELE.u - 2.2, v, 0], [26, v * 0.6 - 3, 0], [26, 11.5, 0]);
          }
          if (para) pts.push([0, 11.5, 0], [0.6 + 1.4 * hz(j, 86), -2.4 + 1.2 * hz(j, 87), 0, "hablar", 5 + 3 * hz(j, 88)], [0, 11.5, 0]);
          if (dr[4] === "N") pts.push([dr[0], 11.5, 0], [dr[0], 13.6, 0.06], [dr[0], dr[1] + 0.6, 0.06]);
          else pts.push([-17.7, 11.5, 0], [-17.7, dr[1], 0.06], [dr[0] + 0.6, dr[1], 0.06]);
          const R = armarRecorrido(pts, 1.2 + 0.25 * hz(j, 89));
          if (src < 3) T = Math.max(48, Math.ceil(R.tot + 2));
          else { const n24 = Math.ceil((R.tot + 1) / 24); T = 24 * n24; off = -(23 - 6 * kE) - 24 * (j % n24); }
          LLE.push({ R, off, T });
        }
        const estLl = (j, t) => { const L = LLE[j], tau = md(t + L.off, L.T), e = recorrer(L.R, tau); if (e) e.fin = Math.min(e.fin, L.T - tau); return e; };
        const flLl = fl((j) => LLT[Math.floor(hz(j, 90) * LLT.length)], NLl, { tamano: K, orden: 6, semilla: (p.semilla + 41) % 991, pieza: p.id,
          color: (j) => camisas[(j * 3 + p.semilla) % camisas.length], pose: (j, tc) => { const e = estLl(j, tc); return e ? e.pose : "de_pie"; } });

        // ================= de noche: charcos de luz bajo los faroles y frente a las vidrieras
        if (noche) {
          const ch = nueva();
          const charco = (u, v, R, kk) => {
            const n = 20, q = ch.pos.length / 3, nuc = cLuz.clone().multiplyScalar(kk);
            const C = E(u, v, 0.12); ch.pos.push(C[0], C[1], C[2]); ch.col.push(nuc.r, nuc.g, nuc.b);
            for (let i = 0; i < n; i++) { const a = TAU * i / n, P = E(u + R * Math.cos(a), v + R * Math.sin(a), 0.12); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
            for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          };
          for (const [u, v] of FAR) charco(u, v, 5, 0.18);
          for (const d of DOORS) charco(d[0] + d[2] * 2, d[1] + d[3] * 2, 4.5, 0.12);
          const mC = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        }
        // las luces que brillan (puntos): faroles y focos de las guirnaldas
        const NL = LUCES.length;
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NL * 3), aP = new Float32Array(NL * 2);
        LUCES.forEach(([u, v, h, cl, a], i) => { posP.set(E(u, v, h), i * 3); aP[i * 2] = noche ? a : 0; aP[i * 2 + 1] = cl; });
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aK", new THREE.BufferAttribute(aP, 2));
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 }, uTam: { value: M }, cA: { value: cLuz } },
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " float m = aK.y < 0.5 ? 2.4 : 0.55; gl_PointSize = aK.x > 0.0 ? clamp(m * uTam * uPx / max(1e-3, -mv.z), 1.5, 48.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;" +
            " vec3 c = cA; vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));" +
            " float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(s * a, a); }" });
        const mP = new THREE.Points(gP, matP); mP.frustumCulled = false; mP.renderOrder = 9; scene.add(mP);

        const st = { id: p.id, p, M, r, ux, uy, W, E, noche, mats, vidrios: [mVid.material], BV, CABS, PELD, PAN, SENT, flCom, MESE, flMes, estMes,
          LLE, flLl, estLl, matP, colocar, cerr: clamp(+p.cerrar || 0, 0, 1), cerrado: clamp(+p.cerrar || 0, 0, 1) };
        MAQ.ROOFTOPPLAZA.piezas[p.id] = { estado: () => ({ cerrado: st.cerrado }), lugares: { plaza: [0, 0], elevadores: [ELE.u, 0], gradas: [36, 17.5], terrazas: [0, 17] } };
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.4 * kb;
        for (const m of s.vidrios) m.uniforms.uBrillo.value = s.BV * (1 + 0.2 * kb);
        const { W, ux, uy, E, colocar } = s;
        // ---- el techo: la fase «cerrar» manda (0 si nadie la escribe: entonces el parámetro)
        const f = typeof ctx.fase === "function" ? ctx.fase(s.id, "cerrar") || 0 : 0;
        const c = f > 0 ? clamp(f, 0, 1) : s.cerr;
        s.cerrado = c;
        for (const P of s.PAN) colocar(P.g, panelU(P.i, s3(c)), 0, 0);
        // ---- las cabinas de los elevadores (cada una con su desfase de 6 s)
        for (const C of s.CABS) { const te = md(t + 6 * C.k, ELE.T), h = cabina(te); colocar(C.g, ELE.u, C.v, h); C.g.visible = h > -6; }
        // ---- los peldaños corren a 0.45 m/s
        for (const P of s.PELD) { const d = md(t * 0.45, PASO); colocar(P.g, P.u0 + P.sg * d, P.v, P.h0 + P.dh * d); }
        // ---- los comensales, sentados mirando a su mesa
        if (s.flCom) { s.SENT.forEach((q, j) => { if (j >= s.flCom.n) return; const [x, y] = W(q[0], q[1]), Z = E(q[0], q[1], 0.06)[1]; s.flCom.poner(j, x, y, q[2] * ux - q[3] * uy, q[2] * uy + q[3] * ux, 1, 0, 0, { z: Z }); }); s.flCom.listo(); }
        // ---- los meseros y quienes llegan
        const mover = (fl, est, n, fade) => {
          for (let j = 0; j < n; j++) {
            const e = est(j, t);
            if (!e) { fl.poner(j, 0, 0, 1, 0, 0); continue; }
            const [x, y] = W(e.u, e.v), Z = E(e.u, e.v, e.h)[1];
            const k = fade ? clamp(e.fin / 0.6, 0, 1) : 1;
            fl.poner(j, x, y, e.du * ux - e.dv * uy, e.du * uy + e.dv * ux, k, 0, e.vel, { z: Z });
          }
          fl.listo();
        };
        if (s.flMes) mover(s.flMes, s.estMes, s.MESE.length, false);
        if (s.flLl) mover(s.flLl, s.estLl, s.LLE.length, true);
        s.matP.uniforms.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
