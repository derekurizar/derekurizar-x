// Pieza «congresopleno» (ficha: congresopleno.json; reglas: scripts/maqueta_tipos/congresopleno.py): un palacio legislativo
// GENÉRICO de ciudad, por fuera y por dentro, que la cámara recorre sin corte. Es un ESQUEMA: no es el plano real de ningún
// hemiciclo. Centrado en `lugar` (el centro de la sala del pleno) y orientado por `rumbo` (u: de la sala hacia la avenida;
// v: a su izquierda). Todo en METROS locales (u, v) × `tamano`.
//  · POR FUERA: el bloque de la fachada sobre una avenida del centro, con su frontispicio (tres vanos altos entre machones,
//    entablamento y frontón liso, sin escudo), las alas con ventanas, la terraza arriba con su balaustrada, las gradas de
//    entrada, la plaza con arriates, la banqueta con farolas, una bandera genérica que ondea, la avenida con carros y gente
//    que pasa.
//  · POR DENTRO, con el techo (`abierto`) y un muro lateral abiertos como maqueta de juguete: el hemiciclo de `curules` en
//    gradas en semicírculo (la primera fila, baja), cada curul con su escritorio y su diputado sentado (hombres y mujeres
//    genéricos, instanciados), la mesa de la Junta Directiva en su estrado (9 puestos, el del centro más alto), la tribuna y
//    las taquígrafas en el pozo, una pantalla grande en el muro del fondo con TRES barras sin texto, el palco superior con
//    público, un palco lateral chico y los ujieres junto a las puertas.
// Lo que se mueve (función pura de t): los diputados giran, escriben y alguno se pone de pie (más con la fase «sesionar»;
// quietos mientras se vota); un ujier camina entre la puerta lateral y la Junta (se detiene durante la votación: lo lee de
// los eventos votarpleno del maqueta); la gente pasa por las banquetas, los carros por la avenida y la bandera ondea.
// PUBLICA para su evento (votarpleno) MAQ.CONGRESOPLENO.piezas[id]: N, las curules ({fila, R, th, w, h}), y lo que el
// evento escribe en cada cuadro (se limpia en `inicio`): voto[i] (0 neutra · 1 a favor · 2 en contra · 3 ausente), kv[i],
// vacia[i], bar[3] (fracciones), um (fracción del umbral), kum, destello, mazo, latido y envio (−1 = en la mesa).
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni cifras en el 3D.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const FL = 1.2;                                        // el piso del palacio sobre la banqueta
  const UB = -11, UF = 15.5, VH = 21, WT = 0.4, HM = 10; // la sala: muro del fondo, muro del frente, media anchura, alto
  const UFA = 21.5, UCB = 23.5, VFA = 25, VCB = 8;       // el bloque de la fachada y el cuerpo central (frontispicio)
  const HB = 12.5, HCB = 14.2, HFR = 17.4;               // la terraza, el cuerpo central, la punta del frontón
  const UG = 27, UBQ = 31, UAV = 43, UFB = 46.5, VX = 27;// gradas, banqueta, avenida, banqueta de enfrente
  const U0 = -12;
  const UC = -5.5, R0 = 6.5, DR = 1.7, H0 = 0.2, DH = 0.4;   // el hemiciclo: centro, primer radio, paso, alturas
  const TH = 86 * Math.PI / 180, TS = 82 * Math.PI / 180;    // hasta dónde llegan las gradas y las curules
  const AS = 42 * Math.PI / 180, AW = 1.1;                   // los pasillos (0 y ±42°) y su ancho
  const filas = (n) => Math.max(3, Math.min(8, Math.floor(n / 24 + 0.5)));
  const hFila = (r) => H0 + DH * r;

  // las curules: filas proporcionales a su arco, cuatro sectores entre pasillos; orden: fila por fila, de −v a +v
  function curules(N) {
    const nf = filas(N), F = [];
    let tot = 0;
    for (let r = 0; r < nf; r++) { const R = R0 + DR * r, L = R * 2 * TS - 3 * AW; F.push({ r, R, L }); tot += L; }
    let asig = 0;
    F.forEach((f, i) => { f.n = i === F.length - 1 ? N - asig : Math.round(N * f.L / tot); asig += f.n; });
    const out = [];
    for (const f of F) {
      const g = (AW / 2) / f.R, S = [[-TS, -AS - g], [-AS + g, -g], [g, AS - g], [AS + g, TS]];
      const lt = S.reduce((a, s) => a + s[1] - s[0], 0);
      let acum = 0, puestos = 0;
      S.forEach(([a, b], k) => {
        acum += (b - a) / lt * f.n;
        const ns = k === S.length - 1 ? f.n - puestos : Math.round(acum) - puestos;
        puestos += ns;
        for (let j = 0; j < ns; j++) out.push({ fila: f.r, R: f.R, th: a + (j + 0.5) * (b - a) / ns, w: f.R * (b - a) / ns, h: hFila(f.r) });
      });
    }
    return out;
  }
  MAQ.CONGRESOPLENO = MAQ.CONGRESOPLENO || { piezas: {} };
  Object.assign(MAQ.CONGRESOPLENO, { curules, filas, FL, ESTADOS: { neutra: 0, a_favor: 1, en_contra: 2, ausente: 3 } });

  MAQ.PIEZAS.congresopleno = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1, dia = !!ES.dia;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo; nada afirma el color ni el material real de nada)
      const cPatio = tonos.pavimento.clone().lerp(tonos.arena, 0.25);
      const cBanq = tonos.pavimento.clone().multiplyScalar(oscuro ? 1.15 : 1.04);
      const cBord = cBanq.clone().multiplyScalar(0.82);
      const cAsf = tonos.asfalto.clone().multiplyScalar(oscuro ? 1 : 0.95);
      const cRaya = lin(COL.costa).multiplyScalar(oscuro ? 0.75 : 0.95);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.3 : dia ? 0.95 : 1);
      const cHoja = tonos.verde.clone().lerp(tonos.campo2, 0.1).multiplyScalar(oscuro ? 1.5 : dia ? 0.8 : 0.9);
      const cTronco = lin(COL.tierra_media).lerp(tonos.linea, 0.35).multiplyScalar(0.8);
      const cFach = tonos.muro.clone().lerp(lin(COL.costa), 0.4).multiplyScalar(oscuro ? 1.1 : 1);
      const cFachC = cFach.clone().multiplyScalar(1.08), cFachO = cFach.clone().multiplyScalar(0.86);
      const cZoc = cFach.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(0.82);
      const cVano = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(oscuro ? 1.2 : 0.55);
      const cVidrio = dia ? tonos.agua.clone().lerp(tonos.linea, 0.45) : tonos.agua.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(oscuro ? 0.7 : 0.9);
      const cLuz = lin(COL.luces);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.3);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.05 : 0.96);
      const cGrada = tonos.muro.clone().lerp(tonos.pavimento, 0.45).multiplyScalar(oscuro ? 1.05 : 0.97);
      const cCanto = cGrada.clone().multiplyScalar(0.74);
      const cPasillo = cGrada.clone().lerp(tonos.linea, 0.18);
      const cMuroI = tonos.muro.clone().lerp(tonos.arena, 0.15);
      const cMuroIO = cMuroI.clone().multiplyScalar(0.84), cMuroIC = cMuroI.clone().multiplyScalar(1.08);
      const cMueble = tonos.muro.clone().lerp(tonos.linea, 0.32).multiplyScalar(oscuro ? 1.2 : 1);
      const cMuebleO = cMueble.clone().multiplyScalar(0.78);
      const cSilla = tonos.asfalto.clone().lerp(tonos.linea, 0.3).multiplyScalar(oscuro ? 1.5 : 1.05);
      const cEstrado = tonos.muro.clone().lerp(tonos.linea, 0.22).multiplyScalar(0.9);
      const cPapel = lin(COL.costa).lerp(tonos.arena, 0.1);
      const cPant = tonos.linea.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(oscuro ? 0.55 : 0.4);
      const cPista = cPant.clone().lerp(lin(COL.costa), 0.12);
      const cFav = tonos.acento.clone().multiplyScalar(noche ? 1.2 : 1.08);
      const cCon = tonos.secundario.clone().multiplyScalar(0.55);
      const cAus = lin(COL.costa).lerp(tonos.asfalto, 0.55).multiplyScalar(0.55);
      const cBand1 = tonos.agua.clone().lerp(lin(COL.costa), 0.4), cBand2 = lin(COL.costa).multiplyScalar(0.97);
      const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
      const traje = [tonos.linea.clone().lerp(tonos.muro, 0.3), tonos.asfalto.clone().lerp(tonos.linea, 0.3), tonos.medio.clone().lerp(tonos.linea, 0.55),
        lin(COL.costa).lerp(tonos.linea, 0.55), tonos.mal.clone().lerp(tonos.linea, 0.6)].map((x) => x.multiplyScalar(oscuro ? 1.5 : 1));

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const T0 = (a, b, h) => [(a * ux - b * uy) * M, h * M, -(a * uy + b * ux) * M];
        const N = clamp(p.curules | 0, 60, 200), NF = filas(N), HT = hFila(NF - 1);
        // ---- caras con la luz horneada (4 puntos de escena; ref = hacia dónde es «afuera»; sin ref, hacia arriba)
        const cara = (acc, P, col, ref, L) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); if (L) L.push(l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const caja = (acc, T, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = T((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            if (k === 0 && op.sinTope) return;
            const V = q.map((a) => T(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m);
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), h0, h1, col, op);
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const gema = (acc, tri, P, rx, ry, rz, rot, col, plana = 0) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0; i < tri.length; i += 3) {
            const x = tri[i] * rx * M, y = tri[i + 1] * ry * M, z = tri[i + 2] * rz * M;
            v.push(P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr);
          }
          for (let i = 0; i < v.length; i += 9) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, Math.abs(ny / n), nz / n);
            c.copy(col).multiplyScalar(plana + (1 - plana) * sb);
            const q = acc.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { acc.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const cil = (acc, u, v, h0, h1, r0, seg, col, tapa, r1) => {
          const C = E(u, v, (h0 + h1) / 2), rt = r1 === undefined ? r0 : r1;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0),
              E(u + rt * Math.cos(a1), v + rt * Math.sin(a1), h1), E(u + rt * Math.cos(a0), v + rt * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const Tp = E(u, v, h1); cara(acc, [P[3], P[2], Tp, Tp], tapa, [0, 1, 0]); }
          }
        };
        const barra = (acc, A, B, rr, col) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < 4; i++) {
            const t0 = TAU * i / 4, t1 = TAU * (i + 1) / 4, o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr);
            const va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            cara(acc, [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]], col, nm);
          }
        };
        // ---- lo polar del hemiciclo: (R, th) desde su centro (UC, 0); th = 0 hacia la avenida
        const PU = (R, th) => [UC + R * Math.cos(th), R * Math.sin(th)];
        const PE = (R, th, h) => { const [u, v] = PU(R, th); return E(u, v, h); };
        const TP = (R, th) => (a, b, h) => { const ct = Math.cos(th), st = Math.sin(th); return E(UC + (R + a) * ct - b * st, (R + a) * st + b * ct, h); };
        const radial = (th, sg) => { const [dx, dy] = D2(Math.cos(th) * sg, Math.sin(th) * sg); return [dx, 0, -dy]; };
        const NSEG = 96;
        const rOut = (th) => { let R = 40; const ct = Math.cos(th), st = Math.abs(Math.sin(th));
          if (ct > 1e-3) R = Math.min(R, (UF - 0.02 - UC) / ct); if (st > 1e-3) R = Math.min(R, (VH - 0.02) / st); return R; };
        const anillo = (acc, Ra, Rb, th0, th1, h, col, n = NSEG) => {     // Ra, Rb: número o función de th
          for (let i = 0; i < n; i++) {
            const a = th0 + (th1 - th0) * i / n, b = th0 + (th1 - th0) * (i + 1) / n;
            const ra = (x) => typeof Ra === "function" ? Ra(x) : Ra, rb = (x) => typeof Rb === "function" ? Rb(x) : Rb;
            cara(acc, [PE(ra(a), a, h), PE(rb(a), a, h), PE(rb(b), b, h), PE(ra(b), b, h)], col);
          }
        };
        const frente = (acc, R, th0, th1, h0, h1, col, sg, n = NSEG) => {
          for (let i = 0; i < n; i++) {
            const a = th0 + (th1 - th0) * i / n, b = th0 + (th1 - th0) * (i + 1) / n;
            cara(acc, [PE(R, a, h0), PE(R, b, h0), PE(R, b, h1), PE(R, a, h1)], col, radial((a + b) / 2, sg));
          }
        };

        const mats = [], vivos = [], brillos = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), rayas = malla.nueva(), muros = malla.nueva(), solido = malla.nueva(), gradas = malla.nueva();
        const muebles = malla.nueva(), veg = malla.nueva(), vent = malla.nueva(), focos = malla.nueva(), papeles = malla.nueva(), junta = malla.nueva();
        const luzV = (desde, on) => malla.marcarLuz(vent, desde, on ? 1 : 0);

        // ================= EL SUELO: patio, pasto a los lados de la sala, plaza, banquetas con bordillo y la avenida
        losa(suelo, U0, UFA, -VX, VX, 0.02, 3, 3, (u, v, k) => c.copy(Math.abs(v) > VH + 1.6 && Math.abs(v) < VX - 1.2 && u < UF ? cPasto : cPatio)
          .multiplyScalar(0.94 + 0.08 * hz(k, 1)).clone());
        cj(suelo, UFA, UBQ, -VX, VX, 0, 0.15, cBanq, { tope: cBanq });
        cj(suelo, UBQ - 0.28, UBQ, -VX, VX, 0, 0.17, cBord);
        losa(suelo, UBQ, UAV, -VX, VX, 0.03, 3, 6, (u, v, k) => c.copy(cAsf).multiplyScalar(0.95 + 0.06 * hz(k, 2)).clone());
        cj(suelo, UAV, UFB, -VX, VX, 0, 0.15, cBanq, { tope: cBanq });
        cj(suelo, UAV, UAV + 0.28, -VX, VX, 0, 0.17, cBord);
        // las juntas de la banqueta y de la plaza
        for (let u = UFA + 1.5; u < UBQ - 0.3; u += 1.5) losa(rayas, u - 0.02, u + 0.02, -VX, VX, 0.155, 0.04, 54, () => cBord);
        for (let v = -VX + 1.5; v < VX; v += 1.5) losa(rayas, UG, UBQ - 0.3, v - 0.02, v + 0.02, 0.155, 4, 0.04, () => cBord);
        // la avenida: dos carriles por lado, rayas discontinuas, doble línea central y un paso de cebra
        for (const uu of [UBQ + 3, UAV - 3]) for (let v = -VX; v < VX - 1; v += 6) losa(rayas, uu - 0.07, uu + 0.07, v, v + 3, 0.04, 0.14, 3, () => cRaya);
        for (const uu of [(UBQ + UAV) / 2 - 0.15, (UBQ + UAV) / 2 + 0.15]) losa(rayas, uu - 0.06, uu + 0.06, -VX, VX, 0.04, 0.12, 54, () => lin(COL.luces).multiplyScalar(0.8));
        for (let u = UBQ + 0.6; u < UAV - 0.5; u += 1.1) losa(rayas, u, u + 0.55, 15.5, 19.0, 0.04, 0.55, 3.5, () => cRaya);

        // ================= EL PALACIO: zócalo, piso, el bloque de la fachada y su frontispicio
        cj(solido, UB - WT, UFA, -VH - WT, VH + WT, 0, FL, cZoc, { tope: cPiso });
        cj(solido, UF, UFA, -VFA, VFA, 0, FL, cZoc, { tope: cPiso });
        losa(suelo, UB, UF, -VH, VH, FL + 0.005, 1.2, 1.2, (u, v, k) => c.copy(cPiso).multiplyScalar(0.93 + 0.07 * ((Math.floor(u / 1.2) + Math.floor(v / 1.2)) & 1)).clone());
        // el bloque (alas y vestíbulo) con su terraza arriba
        cj(muros, UF, UFA, -VFA, VFA, FL, HB, cFach, { tope: cPatio.clone().multiplyScalar(0.95) });
        losa(rayas, UF + 0.4, UFA - 0.4, -VFA + 0.4, VFA - 0.4, HB + 0.01, 1.5, 1.5, (u, v, k) => c.copy(cPatio).multiplyScalar(0.9 + 0.1 * hz(k, 3)).clone());
        // cornisa, impostas y zócalo de las alas (los cuatro lados del bloque)
        cj(muros, UF - 0.05, UFA + 0.35, -VFA - 0.35, VFA + 0.35, HB - 1.0, HB - 0.65, cFachC);
        cj(muros, UF - 0.02, UFA + 0.15, -VFA - 0.15, VFA + 0.15, FL + 4.5, FL + 4.75, cFachC);
        cj(muros, UFA, UFA + 0.12, -VFA - 0.12, VFA + 0.12, 0, FL + 0.35, cZoc);
        // la balaustrada de la terraza: base, balaustres y pasamanos
        const balaus = (ua, va, ub, vb) => {
          const L = Math.hypot(ub - ua, vb - va), n = Math.floor(L / 0.42);
          for (let i = 0; i <= n; i++) { const f = i / n, u = ua + (ub - ua) * f, v = va + (vb - va) * f; cj(muros, u - 0.07, u + 0.07, v - 0.07, v + 0.07, HB, HB + 0.8, cFachO); }
          cj(muros, Math.min(ua, ub) - 0.18, Math.max(ua, ub) + 0.18, Math.min(va, vb) - 0.18, Math.max(va, vb) + 0.18, HB + 0.8, HB + 0.98, cFachC);
          cj(muros, Math.min(ua, ub) - 0.15, Math.max(ua, ub) + 0.15, Math.min(va, vb) - 0.15, Math.max(va, vb) + 0.15, HB, HB + 0.14, cFachC);
        };
        balaus(UFA, -VFA, UFA, -VCB - 0.2); balaus(UFA, VCB + 0.2, UFA, VFA);
        balaus(UF + 0.1, -VFA, UFA, -VFA); balaus(UF + 0.1, VFA, UFA, VFA); balaus(UF + 0.1, -VFA, UF + 0.1, VFA);
        for (const s of [-1, 1]) for (const v of [s * 12, s * 20]) {              // macetones en la terraza
          cj(solido, UF + 1.5, UF + 2.5, v - 0.5, v + 0.5, HB, HB + 0.6, cZoc);
          gema(veg, ico1, E(UF + 2.0, v, HB + 1.0), 0.6, 0.55, 0.6, hz(v, 4) * 3, cHoja, 0.25);
        }
        // las ventanas de las alas (dos niveles; de noche, la mayoría encendidas) en la fachada y en los costados
        const ventU = (uf, vc, w, h0, h1, sg, k) => {
          const d = vent.pos.length / 3, on = noche && hz(k, 5) < 0.72;
          cj(vent, uf, uf + sg * 0.03, vc - w / 2, vc + w / 2, h0, h1, on ? cLuz.clone().multiplyScalar(0.85 + 0.15 * hz(k, 6)) : cVidrio.clone().multiplyScalar(0.92 + 0.12 * hz(k, 7)));
          luzV(d, on);
          for (const e of [-1, 1]) cj(solido, uf, uf + sg * 0.12, vc + e * (w / 2 + 0.06) - 0.06, vc + e * (w / 2 + 0.06) + 0.06, h0 - 0.08, h1 + 0.08, cFachC);
          cj(solido, uf, uf + sg * 0.14, vc - w / 2 - 0.12, vc + w / 2 + 0.12, h1 + 0.08, h1 + 0.3, cFachC);
          cj(solido, uf, uf + sg * 0.2, vc - w / 2 - 0.15, vc + w / 2 + 0.15, h0 - 0.18, h0 - 0.06, cFachC);
          cj(solido, uf, uf + sg * 0.04, vc - 0.03, vc + 0.03, h0, h1, cFachO);
        };
        let kv = 0;
        for (const s of [-1, 1]) for (let j = 0; j < 5; j++) {
          const vc = s * (10.2 + j * 3.3);
          ventU(UFA, vc, 1.5, FL + 1.1, FL + 3.7, 1, kv++);
          ventU(UFA, vc, 1.5, FL + 5.6, FL + 8.9, 1, kv++);
        }
        const ventV = (vf, uc, w, h0, h1, sg, k) => {
          const d = vent.pos.length / 3, on = noche && hz(k, 5) < 0.72;
          cj(vent, uc - w / 2, uc + w / 2, vf, vf + sg * 0.03, h0, h1, on ? cLuz.clone().multiplyScalar(0.85 + 0.15 * hz(k, 6)) : cVidrio.clone().multiplyScalar(0.92 + 0.12 * hz(k, 7)));
          luzV(d, on);
          for (const e of [-1, 1]) cj(solido, uc + e * (w / 2 + 0.06) - 0.06, uc + e * (w / 2 + 0.06) + 0.06, vf, vf + sg * 0.12, h0 - 0.08, h1 + 0.08, cFachC);
          cj(solido, uc - w / 2 - 0.12, uc + w / 2 + 0.12, vf, vf + sg * 0.14, h1 + 0.08, h1 + 0.3, cFachC);
          cj(solido, uc - w / 2 - 0.15, uc + w / 2 + 0.15, vf, vf + sg * 0.2, h0 - 0.18, h0 - 0.06, cFachC);
        };
        for (const s of [-1, 1]) for (const uc of [17.4, 19.8]) { ventV(s * VFA, uc, 1.4, FL + 1.1, FL + 3.7, s, kv++); ventV(s * VFA, uc, 1.4, FL + 5.6, FL + 8.9, s, kv++); }

        // ---- el FRONTISPICIO: cuerpo central saliente con tres vanos altos entre machones, entablamento, cornisa y frontón liso
        const UR = UCB - 0.9;                                     // el plano del fondo de los vanos
        cj(muros, UFA, UR, -VCB, VCB, FL, HCB, cFach);
        const VANOS = [-4.4, 0, 4.4], WV = 2.5, HV = FL + 7.6;
        const mach = [[-VCB, -4.4 - WV / 2], [-4.4 + WV / 2, -WV / 2], [WV / 2, 4.4 - WV / 2], [4.4 + WV / 2, VCB]];
        for (const [a, b] of mach) {
          cj(muros, UR, UCB, a, b, FL, HV, cFachC);
          cj(muros, UCB, UCB + 0.1, a + 0.12, b - 0.12, FL + 0.4, HV - 0.4, cFach);         // el resalte de cada machón
          cj(muros, UR, UCB + 0.18, a - 0.05, b + 0.05, FL, FL + 0.55, cZoc);               // su basa
          cj(muros, UR, UCB + 0.18, a - 0.08, b + 0.08, HV - 0.45, HV, cFachC);             // su capitel liso
        }
        cj(muros, UR, UCB, -VCB, VCB, HV, HCB, cFach);
        cj(muros, UCB, UCB + 0.3, -VCB - 0.2, VCB + 0.2, HV + 0.3, HV + 0.95, cFachC);      // el entablamento
        cj(muros, UCB, UCB + 0.12, -VCB, VCB, HV + 1.4, HCB - 0.6, cFachO);                 // el friso liso
        cj(muros, UFA, UCB + 0.5, -VCB - 0.45, VCB + 0.45, HCB - 0.55, HCB, cFachC);         // la cornisa
        // el fondo de los vanos: puertas altas con su marco (de noche, el vestíbulo encendido)
        for (const vc of VANOS) {
          const d = vent.pos.length / 3, on = noche;
          cj(vent, UR, UR + 0.04, vc - WV / 2, vc + WV / 2, FL, HV, on ? cLuz.clone().multiplyScalar(0.7) : cVano);
          luzV(d, on);
          cj(solido, UR, UR + 0.14, vc - 0.95, vc + 0.95, FL, FL + 3.6, cOscuro.clone().lerp(cFach, 0.25));
          cj(solido, UR + 0.14, UR + 0.18, vc - 0.04, vc + 0.04, FL, FL + 3.6, cFachO);
          cj(solido, UR, UR + 0.2, vc - 1.05, vc + 1.05, FL + 3.6, FL + 3.8, cFachC);
          cj(solido, UR, UR + 0.12, vc - 0.95, vc + 0.95, FL + 4.2, FL + 6.9, cVidrio);
          for (const h of [FL + 5.1, FL + 6.0]) cj(solido, UR, UR + 0.14, vc - 0.95, vc + 0.95, h - 0.03, h + 0.03, cFachO);
          if (noche) brillos.push([E(UR + 0.6, vc, FL + 3.9), 1.1]);
        }
        // el frontón: tímpano liso (sin escudo), cornisas inclinadas y su remate
        {
          const v0 = -VCB - 0.45, v1 = VCB + 0.45, ua = UFA, ub = UCB + 0.25, h0 = HCB, h1 = HFR;
          cara(muros, [E(ub, v0, h0), E(ub, v1, h0), E(ub, 0, h1), E(ub, 0, h1)], cFach, T0(1, 0, 0));
          cara(muros, [E(ua, v0, h0), E(ua, v1, h0), E(ua, 0, h1), E(ua, 0, h1)], cFach, T0(-1, 0, 0));
          for (const s of [-1, 1]) {
            const ve = s > 0 ? v1 + 0.35 : v0 - 0.35;
            cara(muros, [E(ua, ve, h0 - 0.12), E(ub + 0.35, ve, h0 - 0.12), E(ub + 0.35, 0, h1 + 0.3), E(ua, 0, h1 + 0.3)], cFachC.clone().multiplyScalar(0.95), T0(0, s, 2));
            cara(muros, [E(ub + 0.35, ve, h0 - 0.12), E(ub + 0.35, 0, h1 + 0.3), E(ub + 0.35, 0, h1 - 0.05), E(ub + 0.35, s > 0 ? v1 : v0, h0 + 0.15)], cFachC, T0(1, 0, 0));
          }
          cara(muros, [E(ub + 0.02, -VCB + 0.6, h0 + 0.35), E(ub + 0.02, VCB - 0.6, h0 + 0.35), E(ub + 0.02, 0, h1 - 0.55), E(ub + 0.02, 0, h1 - 0.55)], cFachO, T0(1, 0, 0));
          cj(muros, UCB - 0.4, UCB + 0.1, -0.35, 0.35, h1 + 0.2, h1 + 0.75, cFachC);         // la acrótera de la punta
        }
        // las gradas de entrada (de la banqueta al piso del palacio) con sus muretes
        const NG = 7;
        for (let i = 0; i < NG; i++) { const h = FL - i * (FL - 0.15) / NG, u0 = UCB + i * (UG - UCB) / NG;
          cj(solido, u0, UG, -VCB - 1.4, VCB + 1.4, 0, h, cZoc.clone().multiplyScalar(i % 2 ? 0.96 : 1.04), { tope: cPiso.clone().multiplyScalar(i % 2 ? 0.95 : 1.02) }); }
        for (const s of [-1, 1]) {
          cj(solido, UCB, UG, s * (VCB + 1.4), s * (VCB + 2.0), 0, 0.55, cZoc, { tope: cFachC });
          cj(solido, UCB, UCB + 0.6, s * (VCB + 1.4), s * (VCB + 2.0), 0, FL + 0.6, cZoc, { tope: cFachC });
        }
        // la plaza: arriates con arbustos frente a las alas y bancas
        for (const s of [-1, 1]) {
          cj(solido, UFA + 1.6, UFA + 3.6, s * 10.6, s * 23.6, 0.15, 0.6, cZoc, { tope: cPasto });
          for (let j = 0; j < 9; j++) gema(veg, ico1, E(UFA + 2.6 + 0.4 * (hz(j + s * 20, 8) - 0.5), s * (11.4 + j * 1.5), 1.0), 0.75, 0.6, 0.75, hz(j, 9) * 3, cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(j + s * 3, 10)), 0.2);
          for (const v of [s * 14, s * 20]) {
            cj(solido, UG + 1.2, UG + 1.65, v - 1.0, v + 1.0, 0.15, 0.6, cMetal, { tope: cTronco.clone().lerp(cPatio, 0.4) });
            cj(solido, UG + 1.6, UG + 1.7, v - 1.0, v + 1.0, 0.6, 1.0, cTronco.clone().lerp(cPatio, 0.4));
          }
        }
        // la bandera genérica: asta con su base y remate (el paño ondea en `en`)
        const UBA = UFA + 4.6, VBA = 12.6, HBA = 11.5;
        cil(solido, UBA, VBA, 0.15, 0.7, 0.55, 16, cZoc, cFachC, 0.45);
        cil(solido, UBA, VBA, 0.7, HBA, 0.09, 12, cMetal, null, 0.06);
        gema(solido, ico1, E(UBA, VBA, HBA + 0.1), 0.14, 0.14, 0.14, 0, cMetal, 0.3);

        // ================= LA SALA DEL PLENO: muros (el del fondo con la pantalla; uno lateral entero con ventanales y el otro
        // en corte, bajo), el frente (la cara del bloque, con la puerta de arriba y el palco) y el techo si no va abierto
        cj(muros, UB - WT, UB, -VH - WT, VH + WT, FL, FL + HM, cMuroI);
        for (let v = -VH + 1.5; v < VH; v += 4.2) cj(muros, UB, UB + 0.22, v - 0.35, v + 0.35, FL, FL + HM - 0.4, cMuroIC);
        cj(muros, UB, UB + 0.35, -VH, VH, FL + HM - 0.6, FL + HM, cMuroIC);
        cj(muros, UB, UB + 0.08, -VH, VH, FL, FL + 1.1, cMuroIO);
        // el muro lateral +v, entero: ventanales altos (de noche, encendidos), pilastras y su puerta lateral
        cj(muros, UB - WT, UF, VH, VH + WT, FL, FL + HM, cMuroI);
        cj(muros, UB, UF, VH - 0.08, VH, FL, FL + 1.1, cMuroIO);
        cj(muros, UB, UF, VH - 0.3, VH, FL + HM - 0.6, FL + HM, cMuroIC);
        for (const uc of [-1.0, 4.2, 9.4]) { ventV(VH - 0.01, uc, 2.2, FL + 4.6, FL + 8.8, -1, kv++); ventV(VH + WT + 0.01, uc, 2.2, FL + 4.6, FL + 8.8, 1, kv++); }
        for (const uc of [-3.6, 1.6, 6.8, 12.0]) cj(muros, uc - 0.3, uc + 0.3, VH - 0.2, VH, FL, FL + HM - 0.6, cMuroIC);
        // el muro −v en corte: bajo, con su remate y el hueco de la puerta lateral
        const HC = FL + HT + 1.2;
        for (const [a, b] of [[UB - WT, -9.3], [-7.3, UF]]) {
          cj(muros, a, b, -VH - WT, -VH, FL, HC, cMuroI, { tope: cCanto });
          cj(muros, a, b, -VH - WT - 0.08, -VH + 0.08, HC, HC + 0.12, cMuroIC);
        }
        for (const s of [-1, 1]) {                                // las puertas laterales: marco y hoja oscura
          const vf = s * VH;
          cj(solido, -9.4, -7.2, vf, vf - s * 0.06, FL + 2.8, FL + 3.05, cMuroIC);
          for (const u of [-9.4, -7.3]) cj(solido, u, u + 0.12, vf, vf - s * 0.08, FL, FL + 3.05, cMuroIC);
          if (s > 0) cj(solido, -9.3, -7.3, vf + 0.01, vf - 0.02, FL, FL + 2.8, cVano);
        }
        // el frente de la sala (la cara del bloque): la puerta arriba, al nivel del pasillo alto, y pilastras
        cj(solido, UF - 0.05, UF, -1.25, 1.25, FL + HT, FL + HT + 2.7, cVano);
        cj(solido, UF - 0.16, UF, -1.45, 1.45, FL + HT + 2.7, FL + HT + 2.95, cMuroIC);
        for (const e of [-1, 1]) cj(solido, UF - 0.16, UF, e * 1.35 - 0.1, e * 1.35 + 0.1, FL + HT, FL + HT + 2.7, cMuroIC);
        for (let v = -VH + 1.5; v < VH; v += 4.2) if (Math.abs(v) > 2) cj(muros, UF - 0.2, UF, v - 0.35, v + 0.35, FL + HT, FL + HM - 0.4, cMuroIC);
        cj(muros, UF - 0.35, UF, -VH, VH, FL + HM - 0.6, FL + HM, cMuroIC);
        // el techo, si no va abierto: losa con una linternilla al centro
        if (!p.abierto) {
          cj(muros, UB - WT, UF, -VH - WT, VH + WT, FL + HM, FL + HM + 0.45, cMuroIC, { tope: cPatio });
          cj(muros, -4, 6, -6, 6, FL + HM + 0.45, FL + HM + 1.6, cMuroI, { tope: cVidrio });
        }
        // los apliques de los muros (de noche, encendidos)
        for (const v of [-14.1, -9.9, 9.9, 14.1]) {
          cj(solido, UB, UB + 0.06, v - 0.1, v + 0.1, FL + 3.3, FL + 3.8, cMetal);
          cil(noche ? focos : solido, UB + 0.3, v, FL + 3.55, FL + 3.85, 0.14, 12, noche ? cLuz : cMuroIC.clone().lerp(cLuz, 0.3), null, 0.08);
          if (noche) brillos.push([E(UB + 0.35, v, FL + 3.75), 1.2]);
        }
        for (const uc of [-1.0, 4.2, 9.4]) if (noche) brillos.push([E(uc, VH - 0.6, FL + 4.0), 1.0]);

        // ================= EL HEMICICLO: gradas en semicírculo (la primera fila, baja), pasillos con escalones, curules
        for (let rr = 0; rr < NF; rr++) {
          const Ra = R0 + DR * rr - 0.9, Rb = rr < NF - 1 ? R0 + DR * (rr + 1) - 0.9 : rOut, h = FL + hFila(rr), hp = rr ? FL + hFila(rr - 1) : FL;
          anillo(gradas, Ra, Rb, -TH, TH, h, cGrada.clone().multiplyScalar(rr % 2 ? 0.97 : 1.02));
          frente(gradas, Ra, -TH, TH, hp, h, cCanto, -1);
          frente(gradas, Ra + 0.03, -TH, TH, h - 0.05, h + 0.002, cCanto.clone().multiplyScalar(0.85), -1);
          for (const s of [-1, 1]) {                       // los costados de cada grada (el corte escalonado)
            const th = s * TH, rb = typeof Rb === "function" ? Rb(th) : Rb;
            cara(gradas, [PE(Ra, th, FL), PE(rb, th, FL), PE(rb, th, h), PE(Ra, th, h)], cCanto.clone().multiplyScalar(1.08), radial(th + s * Math.PI / 2, 1));
          }
          // los pasillos: franja más oscura y medio escalón en cada grada
          for (const a of [-AS, 0, AS]) {
            const g = (AW / 2) / (R0 + DR * rr);
            anillo(gradas, Ra + 0.02, typeof Rb === "function" ? Math.min(Rb(a) - 0.02, Ra + DR) : Rb - 0.02, a - g, a + g, h + 0.004, cPasillo, 2);
            if (rr) caja(gradas, TP(Ra, a), -0.45, 0.0, -AW / 2 + 0.05, AW / 2 - 0.05, hp, (h + hp) / 2, cGrada.clone().multiplyScalar(0.94), { tope: cPasillo });
          }
        }
        // la baranda del pasillo alto, al borde de la última fila
        { const Rb = R0 + DR * (NF - 1) + 0.85, hb = FL + HT;
          for (let i = 0; i <= 64; i++) { const th = -TH + 2 * TH * i / 64; if (Math.abs(th) < 0.04 || Math.abs(Math.abs(th) - AS) < 0.04) continue;
            const [u, v] = PU(Rb + 0.25, th); if (u > UF - 0.3 || Math.abs(v) > VH - 0.3) continue; cil(solido, u, v, hb, hb + 0.95, 0.025, 6, cMetal); }
          for (let i = 0; i < 64; i++) { const a = -TH + 2 * TH * i / 64, b = -TH + 2 * TH * (i + 1) / 64, [ua, va] = PU(Rb + 0.25, a), [ub, vb] = PU(Rb + 0.25, b);
            if (ua > UF - 0.3 || ub > UF - 0.3 || Math.abs(va) > VH - 0.3 || Math.abs(vb) > VH - 0.3) continue;
            barra(solido, E(ua, va, hb + 0.95), E(ub, vb, hb + 0.95), 0.035 * M, cMetal); } }

        // ---- las curules: escritorio (tapa y frente, que el evento enciende), consola, micrófono y silla
        const CUR = curules(N);
        const dyn = malla.nueva(), dynL = [];
        CUR.forEach((q, i) => {
          const T = TP(q.R, q.th), h = FL + q.h, wd = Math.min(0.92, q.w - 0.14) / 2;
          // la tapa (dinámica) y el frente (dinámico): 8 vértices por curul
          const t1 = h + 0.75;
          cara(dyn, [T(-0.8, -wd, t1), T(-0.36, -wd, t1), T(-0.36, wd, t1), T(-0.8, wd, t1)], cMueble, null, dynL);
          cara(dyn, [T(-0.81, -wd, h + 0.12), T(-0.81, wd, h + 0.12), T(-0.81, wd, t1), T(-0.81, -wd, t1)], cMueble, radial(q.th, -1), dynL);
          // el cuerpo fijo: canto de la tapa, costados, faldón y la consola de votación con su micrófono
          caja(muebles, T, -0.8, -0.36, -wd, wd, h + 0.7, h + 0.745, cMuebleO, { sinTope: true });
          for (const e of [-1, 1]) caja(muebles, T, -0.8, -0.4, e * wd - 0.025, e * wd + 0.025, h, h + 0.7, cMuebleO);
          caja(muebles, T, -0.8, -0.77, -wd, wd, h, h + 0.12, cMuebleO);
          caja(muebles, T, -0.74, -0.6, -0.12, 0.12, h + 0.75, h + 0.8, cOscuro, { tope: cOscuro.clone().lerp(cLuz, 0.15) });
          barra(muebles, T(-0.66, 0.2, h + 0.76), T(-0.42, 0.14, h + 1.02), 0.006 * M, cOscuro);
          if (hz(i, 11) < 0.55) cara(papeles, [T(-0.58, -wd + 0.06, h + 0.752), T(-0.4, -wd + 0.06, h + 0.752), T(-0.4, -wd + 0.32, h + 0.752), T(-0.58, -wd + 0.32, h + 0.752)], cPapel.clone().multiplyScalar(0.93 + 0.07 * hz(i, 12)));
          // la silla: asiento, respaldo, columna y base
          caja(solido, T, -0.12, 0.34, -0.24, 0.24, h + 0.4, h + 0.47, cSilla, { tope: cSilla.clone().multiplyScalar(1.12) });
          caja(solido, T, 0.34, 0.43, -0.25, 0.25, h + 0.47, h + 1.08, cSilla.clone().multiplyScalar(0.9));
          caja(solido, T, 0.06, 0.16, -0.04, 0.04, h, h + 0.4, cMetal);
          caja(solido, T, -0.06, 0.28, -0.2, 0.2, h, h + 0.04, cMetal);
        });
        malla.marcarLuz(dyn, 0, 0);
        const gDyn = malla.geometria(dyn), matDyn = malla.material({ luz: true, desfase: 1 }); mats.push(matDyn);
        { const mD = new THREE.Mesh(gDyn, matDyn); mD.frustumCulled = false; mD.renderOrder = 3; scene.add(mD); }
        // el resplandor sobre cada curul encendida (puntos aditivos: se leen a tamaño de teléfono)
        const uPx = { value: 1 }, uT = { value: 0 };
        const gG = new THREE.BufferGeometry(), posG = new Float32Array(N * 3), kG = new Float32Array(N), cG = new Float32Array(N * 3);
        CUR.forEach((q, i) => posG.set(TP(q.R, q.th)(-0.58, 0, FL + q.h + 0.95), i * 3));
        gG.setAttribute("position", new THREE.BufferAttribute(posG, 3)); gG.setAttribute("aK", new THREE.BufferAttribute(kG, 1)); gG.setAttribute("aC", new THREE.BufferAttribute(cG, 3));
        const matG = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: 2.0 * M } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "uniform float uPx, uTam; attribute float aK; attribute vec3 aC; varying float vK; varying vec3 vC; void main(){ vK = aK; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aK > 0.0 ? clamp(uTam * uPx / max(1e-3, -mv.z), 2.5, 40.0) : 0.0; }",
          fragmentShader: sRGB + "varying float vK; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vK * (0.55 * exp(-r * r * 5.0) + 0.45 * exp(-r * r * 30.0)); gl_FragColor = vec4(srgb(vC) * a, a); }" });
        { const pG = new THREE.Points(gG, matG); pG.frustumCulled = false; pG.renderOrder = 9; scene.add(pG); }

        // ================= LA JUNTA DIRECTIVA: estrado, mesa corrida con el puesto del centro más alto, sillas, lámparas
        const UJ0 = -10.7, UJ1 = -6.3, VJ = 7.4, HJ = FL + 0.9, HP = FL + 1.4;
        cj(junta, UJ0, UJ1, -VJ, VJ, FL, HJ, cEstrado, { tope: cEstrado.clone().multiplyScalar(1.15) });
        for (let v = -VJ; v < VJ - 0.1; v += 1.48) cj(junta, UJ1, UJ1 + 0.04, v + 0.1, Math.min(VJ, v + 1.48) - 0.1, FL + 0.12, HJ - 0.12, cEstrado.clone().multiplyScalar(0.88));
        cj(junta, UJ0, -7.15, -1.35, 1.35, HJ, HP, cEstrado, { tope: cEstrado.clone().multiplyScalar(1.15) });
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) cj(junta, UJ1 - 1.6, UJ1 - 0.2, s * (VJ + k * 0.35), s * (VJ + (k + 1) * 0.35), FL, HJ - k * 0.3, cEstrado, { tope: cEstrado.clone().multiplyScalar(1.1) });
        cj(junta, UJ1, UJ1 + 0.55, -1.6, 1.6, FL, FL + 0.45, cEstrado, { tope: cEstrado.clone().multiplyScalar(1.1) });     // el escalón al centro
        // la mesa corrida (frente alto) y la del centro, más alta
        const HM1 = HJ + 0.76, HM2 = HP + 0.76;
        for (const [a, b] of [[-VJ + 0.4, -1.35], [1.35, VJ - 0.4]]) {
          cj(junta, -6.95, -6.82, a, b, HJ, HM1 + 0.18, cMueble, { tope: cMueble.clone().multiplyScalar(1.1) });
          cj(junta, -7.7, -6.95, a, b, HM1 - 0.05, HM1, cMueble.clone().multiplyScalar(1.05));
          for (let v = a; v < b - 0.2; v += 1.3) cj(junta, -6.82, -6.79, v + 0.1, Math.min(b, v + 1.3) - 0.1, HJ + 0.15, HM1 + 0.05, cMuebleO);
        }
        cj(junta, -7.3, -7.12, -1.35, 1.35, HJ, HM2 + 0.15, cMueble, { tope: cMueble.clone().multiplyScalar(1.12) });
        cj(junta, -7.95, -7.3, -1.25, 1.25, HM2 - 0.05, HM2, cMueble.clone().multiplyScalar(1.05));
        const PJ = [[-8.35, 0, HP]];
        for (const v of [1.85, 3.15, 4.45, 5.75]) for (const s of [-1, 1]) PJ.push([-8.0, s * v, HJ]);
        PJ.forEach(([u, v, hb], i) => {
          const alto = i === 0 ? 1.45 : 1.15, top = hb === HP ? HM2 : HM1;
          cj(solido, u - 0.25, u + 0.22, v - 0.26, v + 0.26, hb + 0.4, hb + 0.47, cSilla, { tope: cSilla.clone().multiplyScalar(1.1) });
          cj(solido, u - 0.38, u - 0.27, v - 0.28, v + 0.28, hb + 0.45, hb + alto, cSilla.clone().multiplyScalar(0.9));
          cj(solido, u - 0.05, u + 0.05, v - 0.04, v + 0.04, hb, hb + 0.4, cMetal);
          // en la mesa: papeles, carpeta, micrófono
          cara(papeles, [E(u + 0.45, v - 0.2, top + 0.006), E(u + 0.75, v - 0.2, top + 0.006), E(u + 0.75, v + 0.12, top + 0.006), E(u + 0.45, v + 0.12, top + 0.006)], cPapel);
          barra(junta, E(u + 0.95, v + 0.22, top), E(u + 0.62, v + 0.12, top + 0.32), 0.007 * M, cOscuro);
          gema(junta, ico1, E(u + 0.6, v + 0.11, top + 0.33), 0.022, 0.03, 0.022, 0, cOscuro, 0.3);
          if (i % 2 === 0) {                                     // las lámparas de la mesa (de noche, encendidas)
            cil(junta, u + 0.95, v - 0.35, top, top + 0.02, 0.07, 12, cMetal, cMetal);
            barra(junta, E(u + 0.95, v - 0.35, top + 0.02), E(u + 0.85, v - 0.35, top + 0.34), 0.008 * M, cMetal);
            cj(noche ? focos : junta, u + 0.72, u + 0.98, v - 0.45, v - 0.25, top + 0.32, top + 0.38, noche ? cLuz : cMetal.clone().lerp(cLuz, 0.4));
            if (noche) brillos.push([E(u + 0.85, v - 0.35, top + 0.25), 0.7]);
          }
        });
        // el cartapacio en la mesa de quien preside (sale con «enviar»)
        const CARTA0 = [-7.55, 0.45, HM2 + 0.04];
        // la tribuna en el pozo y las mesas de las taquígrafas
        { const ua = -4.9;
          cj(junta, ua - 0.35, ua + 0.35, -0.5, 0.5, FL, FL + 0.08, cEstrado);
          cj(junta, ua - 0.28, ua + 0.28, -0.42, 0.42, FL + 0.08, FL + 1.05, cMueble);
          cj(junta, ua - 0.36, ua + 0.36, -0.5, 0.5, FL + 1.05, FL + 1.15, cMueble.clone().multiplyScalar(1.1));
          for (const e of [-1, 1]) barra(junta, E(ua + 0.25, e * 0.2, FL + 1.15), E(ua + 0.5, e * 0.12, FL + 1.45), 0.007 * M, cOscuro);
          for (const s of [-1, 1]) {
            cj(junta, -4.55, -4.0, s * 2.1, s * 3.3, FL + 0.7, FL + 0.75, cMueble, { tope: cMueble.clone().multiplyScalar(1.1) });
            for (const v of [s * 2.15, s * 3.25]) cj(junta, -4.55, -4.0, v - 0.03, v + 0.03, FL, FL + 0.7, cMuebleO);
            cara(papeles, [E(-4.45, s * 2.4, FL + 0.756), E(-4.15, s * 2.4, FL + 0.756), E(-4.15, s * 2.8, FL + 0.756), E(-4.45, s * 2.8, FL + 0.756)], cPapel);
            cj(solido, -5.1, -4.7, s * 2.5, s * 2.9, FL + 0.4, FL + 0.46, cSilla);
          }
        }

        // ================= LA PANTALLA del muro del fondo: marco, cara oscura, tres pistas con su seña de color (sin texto)
        const PV = 5.5, PH0 = FL + 4.2, PH1 = FL + 8.7, BV0 = -4.6, BW = 9.6, BHS = [FL + 7.55, FL + 6.45, FL + 5.35], BH = 0.72;
        cj(junta, UB, UB + 0.3, -PV - 0.35, PV + 0.35, PH0 - 0.3, PH1 + 0.3, cOscuro.clone().lerp(cMuroI, 0.2));
        const pant = malla.nueva();
        cj(pant, UB + 0.3, UB + 0.32, -PV, PV, PH0, PH1, cPant);
        BHS.forEach((hc, b) => {
          cj(pant, UB + 0.32, UB + 0.34, BV0, BV0 + BW, hc - BH / 2, hc + BH / 2, cPista);
          cj(pant, UB + 0.32, UB + 0.36, -PV + 0.25, -PV + 0.65, hc - 0.2, hc + 0.2, [cFav, cCon, cAus][b]);   // la seña: un cuadro del color de su barra
        });
        malla.marcarLuz(pant, 0, 1);
        const matPant = poner(pant, { luz: true, desfase: 1 }, 3); if (matPant) vivos.push(matPant);
        // las tres barras y la marca del umbral: mallas que se estiran a lo largo de v (girada su x al rumbo + 90°)
        const barraMalla = (col, alto, prof, orden) => {
          const g = new THREE.BoxGeometry(1, alto, prof); g.translate(0.5, 0, 0);
          const n = g.attributes.position.count, cc = new Float32Array(n * 3), la = new Float32Array(n).fill(1);
          for (let i = 0; i < n; i++) cc.set([col.r, col.g, col.b], i * 3);
          g.setAttribute("color", new THREE.BufferAttribute(cc, 3)); g.setAttribute("aLuz", new THREE.BufferAttribute(la, 1));
          const mat = malla.material({ luz: true, desfase: 2 }); mats.push(mat);
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; m.rotation.set(0, r + Math.PI / 2, 0); scene.add(m);
          return { m, mat };
        };
        const BARRAS = [cFav, cCon, cAus].map((col, b) => { const o = barraMalla(col, BH * 0.86, 0.06, 4); o.hc = BHS[b]; return o; });
        const MARCA = barraMalla(lin(COL.costa), BH * 1.6, 0.1, 5);

        // ================= EL PALCO superior (sobre el pasillo alto, contra el frente) y el palco lateral
        const HPA = FL + 6.2, UPA = 12.9;
        cj(solido, UPA, UF, -13.5, 13.5, HPA - 0.4, HPA, cMuroIC, { tope: cPiso });
        cj(solido, UPA - 0.12, UPA + 0.12, -13.5, 13.5, HPA, HPA + 0.95, cMuroI, { tope: cMuroIC });
        for (let v = -12; v <= 12; v += 4) cj(solido, UPA - 0.16, UPA - 0.1, v - 1.6, v + 1.6, HPA + 0.15, HPA + 0.8, cMuroIO);
        for (const s of [-1, 1]) cj(solido, UPA, UF, s * 13.5, s * 13.75, HPA - 0.4, HPA + 0.95, cMuroI);
        for (let v = -12; v <= 12; v += 6) for (const d of [0, 1]) cj(solido, UF - 0.35, UF, v - 0.25, v + 0.25, HPA - 0.4 - 0.9 + d * 0.45, HPA - 0.4 - 0.45 + d * 0.45, cMuroIC);   // ménsulas
        for (const [ub, hb] of [[13.8, 0], [14.75, 0.3]]) {
          if (hb) cj(solido, 14.35, UF, -13.4, 13.4, HPA, HPA + hb, cMuroIO, { tope: cPiso });
          cj(solido, ub - 0.22, ub + 0.22, -13.2, 13.2, HPA + hb + 0.4, HPA + hb + 0.46, cSilla, { tope: cSilla.clone().multiplyScalar(1.1) });
          cj(solido, ub + 0.2, ub + 0.27, -13.2, 13.2, HPA + hb + 0.46, HPA + hb + 0.95, cSilla.clone().multiplyScalar(0.9));
          for (let v = -13; v <= 13; v += 3.25) cj(solido, ub - 0.2, ub + 0.25, v - 0.04, v + 0.04, HPA + hb, HPA + hb + 0.4, cMetal);
        }
        if (noche) for (let v = -10; v <= 10; v += 5) { cj(focos, UPA + 0.3, UPA + 0.6, v - 0.15, v + 0.15, HPA - 0.44, HPA - 0.4, cLuz); brillos.push([E(UPA + 0.45, v, HPA - 0.7), 0.9]); }
        const UPD0 = -9.0, UPD1 = -4.2, VPD = 19.4, HPD = FL + 4.4;
        cj(solido, UPD0, UPD1, VPD, VH, HPD - 0.3, HPD, cMuroIC, { tope: cPiso });
        cj(solido, UPD0, UPD1, VPD - 0.1, VPD + 0.1, HPD, HPD + 0.95, cMuroI, { tope: cMuroIC });
        for (const u of [UPD0, UPD1]) cj(solido, u - 0.1, u + 0.1, VPD, VH, HPD, HPD + 0.95, cMuroI, { tope: cMuroIC });
        for (const u of [UPD0 + 0.6, UPD1 - 0.6]) cj(solido, u - 0.2, u + 0.2, VH - 0.4, VH, HPD - 1.3, HPD - 0.3, cMuroIC);
        cj(solido, UPD0 + 0.3, UPD1 - 0.3, VPD + 0.85, VPD + 1.3, HPD + 0.4, HPD + 0.46, cSilla);

        // ================= LAS FAROLAS y los árboles de la banqueta de enfrente
        const farola = (u, v, sg) => {
          cil(solido, u, v, 0.15, 0.5, 0.16, 12, cMetal, null, 0.12);
          cil(solido, u, v, 0.5, 5.2, 0.07, 10, cMetal, null, 0.05);
          barra(solido, E(u, v, 5.1), E(u + sg * 0.9, v, 5.35), 0.035 * M, cMetal);
          cj(noche ? focos : solido, u + sg * 0.65, u + sg * 1.15, v - 0.18, v + 0.18, 5.22, 5.38, noche ? cLuz : cMetal.clone().lerp(cLuz, 0.4));
          if (noche) brillos.push([E(u + sg * 0.9, v, 5.0), 2.4]);
        };
        for (const v of [-24, -16, 16, 24, -VCB - 2.6, VCB + 2.6]) farola(UBQ - 0.6, v, 1);
        for (const v of [-21, -7, 7, 21]) farola(UAV + 0.6, v, -1);
        const arboles = [];
        for (const v of [-25, -14, 0, 14, 25]) {
          cil(solido, UAV + 1.9, v, 0.15, 2.6, 0.16, 10, cTronco, null, 0.12);
          const accA = malla.nueva(), base = E(UAV + 1.9, v, 2.4);
          for (let i = 0; i < 6; i++) gema(accA, ico1, [base[0] - base[0], base[1] - base[1] + (0.6 + 1.3 * hz(i + v, 13)) * M, base[2] - base[2]].map((x, j) => x + [(hz(i + v, 14) - 0.5) * 2.4 * M, 0, (hz(i + v, 15) - 0.5) * 2.4 * M][j]),
            1.3 + 0.5 * hz(i + v, 16), 1.1, 1.3 + 0.5 * hz(i + v, 17), hz(i, 18) * 3, cHoja.clone().multiplyScalar(0.85 + 0.3 * hz(i + v, 19)), 0.25);
          const gA = malla.geometria(accA), mA = malla.material({}); mats.push(mA);
          const mm = new THREE.Mesh(gA, mA); mm.position.set(base[0], base[1], base[2]); mm.frustumCulled = false; mm.renderOrder = 3; scene.add(mm);
          arboles.push({ m: mm, f: hz(v, 20) * 6 });
        }

        // ================= las mallas fijas
        poner(suelo, { desfase: 1, textura: 0.6 }, 1);
        poner(rayas, { desfase: 3 }, 2);
        poner(muros, { lejos: 0.4 }, 3);
        poner(solido, { desfase: 1 }, 3);
        poner(gradas, {}, 3);
        poner(veg, {}, 3);
        poner(papeles, { desfase: 4 }, 4);
        if (vent.idx.length) { malla.marcarLuz(vent, vent.pos.length / 3, 0); const mV = malla.material({ luz: true, desfase: 2 }); mats.push(mV); malla.poner(vent, mV, 3); }
        for (const acc of [muebles, junta]) { const m = poner(acc, { desfase: 1 }, 3); if (m) vivos.push(m); }
        const matFoc = poner(focos, { desfase: 3 }, 4); if (matFoc) matFoc.uniforms.uBrillo.value = noche ? 1.7 : 1;

        // ---- el paño de la bandera (se rehace en cada cuadro: puro de t)
        const BNX = 14, BNY = 6, BL = 2.7, BA = 1.7;
        const gB = new THREE.BufferGeometry(), posB = new Float32Array((BNX + 1) * (BNY + 1) * 3), colB = new Float32Array((BNX + 1) * (BNY + 1) * 3), idxB = [];
        for (let i = 0; i < BNX; i++) for (let j = 0; j < BNY; j++) { const a = i * (BNY + 1) + j; idxB.push(a, a + BNY + 1, a + BNY + 2, a, a + BNY + 2, a + 1); }
        gB.setAttribute("position", new THREE.BufferAttribute(posB, 3)); gB.setAttribute("color", new THREE.BufferAttribute(colB, 3)); gB.setIndex(idxB);
        const matB = malla.material({}); mats.push(matB);
        { const mB = new THREE.Mesh(gB, matB); mB.frustumCulled = false; mB.renderOrder = 3; scene.add(mB); }

        // ---- el mazo de quien preside (se gira en cada cuadro alrededor del extremo del mango) y el cartapacio
        const mazoL = [];   // puntos locales (a hacia el frente, b, h) de sus caras
        const mazoAcc = malla.nueva(), Tm = (a, b, h) => [a, b, h];
        { const tmp = { pos: [], col: [], idx: [] };
          caja(tmp, Tm, 0, 0.3, -0.018, 0.018, 0.0, 0.036, cTronco.clone().multiplyScalar(1.1));
          caja(tmp, Tm, 0.27, 0.37, -0.09, 0.09, -0.03, 0.07, cTronco.clone().multiplyScalar(0.9));
          for (let i = 0; i < tmp.pos.length; i += 3) mazoL.push([tmp.pos[i], tmp.pos[i + 1], tmp.pos[i + 2]]);
          mazoAcc.pos = tmp.pos.slice(); mazoAcc.col = tmp.col.slice(); mazoAcc.idx = tmp.idx.slice(); }
        const gMz = malla.geometria(mazoAcc), matMz = malla.material({}); mats.push(matMz);
        { const mMz = new THREE.Mesh(gMz, matMz); mMz.frustumCulled = false; mMz.renderOrder = 4; scene.add(mMz); }
        const PIV = [-7.85, -0.6, HM2 + 0.01];
        // el cartapacio: tapas, lomo y la hoja; brilla en el acento cuando viaja
        const accC = malla.nueva();
        caja(accC, T0, -0.42, 0.42, -0.3, 0.3, 0, 0.1, cFav.clone().multiplyScalar(0.8), { tope: cFav });
        caja(accC, T0, -0.38, 0.38, -0.27, 0.27, 0.1, 0.115, cPapel);
        const gC = malla.geometria(accC), matC = malla.material({}); mats.push(matC); vivos.push(matC);
        const mC = new THREE.Mesh(gC, matC); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);
        // su camino: de la mesa, sobre el hemiciclo por el pasillo central, la puerta alta, el vestíbulo, las gradas, la banqueta
        const CAM = [[CARTA0[0], CARTA0[1], CARTA0[2]], [-6.6, 0.2, HM2 + 1.2], [-2.0, 0, FL + 5.0], [6.0, 0, FL + 5.6], [12.2, 0, FL + HT + 2.6],
          [UF - 0.4, 0, FL + HT + 1.4], [UF + 1.2, 0, FL + 1.5], [UR + 0.4, 0, FL + 1.5], [UCB + 0.8, 0, FL + 1.1], [UG + 0.6, 0, 1.25], [UBQ - 1.4, 0, 1.15]];
        const CS = [0]; for (let i = 1; i < CAM.length; i++) CS.push(CS[i - 1] + Math.hypot(CAM[i][0] - CAM[i - 1][0], CAM[i][1] - CAM[i - 1][1], CAM[i][2] - CAM[i - 1][2]));
        const enCam = (s) => { s = clamp(s, 0, CS[CS.length - 1]); let i = 1; while (i < CS.length - 1 && CS[i] < s) i++;
          const f = (s - CS[i - 1]) / ((CS[i] - CS[i - 1]) || 1), a = CAM[i - 1], b = CAM[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
        // el resplandor del cartapacio, su estela y el destello del mazo (puntos aditivos)
        const NE = 8, gE = new THREE.BufferGeometry(), posE = new Float32Array(NE * 3), kE = new Float32Array(NE), cE = new Float32Array(NE * 3);
        gE.setAttribute("position", new THREE.BufferAttribute(posE, 3)); gE.setAttribute("aK", new THREE.BufferAttribute(kE, 1)); gE.setAttribute("aC", new THREE.BufferAttribute(cE, 3));
        const matE = matG.clone(); matE.uniforms = { uPx, uTam: { value: 3.2 * M } };
        { const pE = new THREE.Points(gE, matE); pE.frustumCulled = false; pE.renderOrder = 9; scene.add(pE); }

        // ---- las luces de noche (puntos que tiemblan apenas)
        if (brillos.length) {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(brillos.length * 3), fa = new Float32Array(brillos.length), ta = new Float32Array(brillos.length);
          brillos.forEach(([b, k], i) => { pos.set(b, i * 3); fa[i] = hz(i, 23); ta[i] = k; });
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 1)); g.setAttribute("aS", new THREE.BufferAttribute(ta, 1));
          const mB = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uTam: { value: 2.4 * M }, cA: { value: cLuz.clone() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: "uniform float uPx, uTam, uT; attribute float aF, aS; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * aS * uPx / max(1e-3, -mv.z), 1.5, 40.0); vA = 0.9 + 0.06 * sin(uT * 2.3 + aF * 40.0); }",
            fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.5 * vA * exp(-r * r * 4.5); gl_FragColor = vec4(srgb(cA) * a, a); }" });
          const mb = new THREE.Points(g, mB); mb.frustumCulled = false; mb.renderOrder = 9; scene.add(mb);
        }

        // ================= LA GENTE (instanciada): diputados, Junta, taquígrafas, ujieres, público y transeúntes
        const PG = 1.12;
        const gente = (items, base, op = {}) => {          // reparte una lista en dos flotas: persona y mujer
          const H = items.filter((x) => !x.mujer), Mj = items.filter((x) => x.mujer);
          const mk = (tipo, L, k) => L.length ? ctx.flota(tipo, L.length, Object.assign({ tamano: K * PG, orden: 6, semilla: (p.semilla * 13 + np * 7 + base + k) % 991,
            pose: (i) => L[i].pose || "de_pie", color: (i) => L[i].color || traje[Math.floor(hz(base + i + k * 500, 24) * traje.length) % traje.length] }, op)) : null;
          return { H, Mj, fH: mk("persona", H, 0), fM: mk("mujer", Mj, 1) };
        };
        const poner2 = (g, t, fn) => {
          for (const [L, f] of [[g.H, g.fH], [g.Mj, g.fM]]) { if (!f) continue; L.forEach((it, i) => fn(it, i, f)); f.listo(); }
        };
        const SENT = { nombre: "sentado", banco: false }, ESCR = { nombre: "sentado_escribir", mesa: 0.75, banco: false, papel: false };
        const dip = gente(CUR.map((q, i) => ({ i, q, mujer: hz(i, 30) < 0.27, pose: SENT, P: 11 + 14 * hz(i, 31), F: hz(i, 32), giro: hz(i, 33), esc: hz(i, 34), pie: hz(i, 35) })), 0);
        const jun = gente(PJ.map(([u, v, hb], i) => ({ u, v, hb, mujer: hz(i, 36) < 0.3, pose: i > 4 && i % 2 ? ESCR : SENT, F: hz(i, 37) })), 1000);
        const taq = gente([{ u: -4.9, v: -2.7, mujer: hz(1, 38) < 0.6, pose: ESCR }, { u: -4.9, v: 2.7, mujer: hz(2, 38) < 0.6, pose: ESCR }], 1200);
        const NU = clamp(p.ujieres | 0, 0, 6);
        const PU6 = [[UF - 0.9, -1.9, FL + HT, -1, 0], [UF - 0.9, 1.9, FL + HT, -1, 0], [-8.3, VH - 1.3, FL, 0, -1], [-8.3, -VH + 1.3, FL, 0, 1], [-5.7, 8.3, FL, 0, -1], [-5.7, -8.3, FL, 0, 1]];
        const uji = gente(PU6.slice(0, NU).map(([u, v, h, du, dv], i) => ({ u, v, h, du, dv, mujer: hz(i, 39) < 0.25, pose: "de_pie", anda: i === 2 })), 1300);
        const NPU = clamp(p.publico | 0, 0, 20), npd = NPU >= 4 ? Math.min(3, Math.round(NPU * 0.2)) : 0, sitios = [];
        for (const [ub, hb] of [[13.8, 0], [14.75, 0.3]]) for (let v = -12.6; v <= 12.6; v += 0.84) sitios.push([ub - 0.05, v, HPA + hb]);
        const elegidos = sitios.map((s, i) => [hz(i, 40) + (s[2] > HPA ? 0.25 : 0) + Math.abs(s[1]) / 40, s]).sort((a, b) => a[0] - b[0]).slice(0, NPU - npd).map((x) => x[1]);
        const pub = gente(elegidos.map(([u, v, h], i) => ({ u, v, h, du: -1, dv: 0, mujer: hz(i, 41) < 0.45, pose: i === 0 && NPU > 5 ? "de_pie" : SENT, rail: i === 0 && NPU > 5 }))
          .concat(Array.from({ length: npd }, (_, i) => ({ u: UPD0 + 1.2 + i * 1.3, v: VPD + 1.0, h: HPD, du: 0, dv: -1, mujer: hz(i, 42) < 0.4, pose: SENT }))), 1400);
        const NT = clamp(p.transeuntes | 0, 0, 12);
        const tra = gente(Array.from({ length: NT }, (_, i) => ({ i, mujer: hz(i, 43) < 0.5, pose: "caminar", lado: i % 3 === 2 ? 1 : 0, dir: i % 2 ? -1 : 1, vel: 1.1 + 0.4 * hz(i, 44), off: hz(i, 45),
          color: null })), 1500);
        // los carros y un bus por la avenida
        const CARR = [{ u: UBQ + 1.5, dir: -1, vel: 8.5, o: 0.1 }, { u: UBQ + 4.5, dir: -1, vel: 6.5, o: 0.55 }, { u: UAV - 4.5, dir: 1, vel: 7.5, o: 0.3 },
          { u: UAV - 1.5, dir: 1, vel: 9.0, o: 0.8 }, { u: UBQ + 1.5, dir: -1, vel: 8.5, o: 0.62 }, { u: UAV - 1.5, dir: 1, vel: 9.0, o: 0.28 }];
        const BUS = { u: UBQ + 4.5, dir: -1, vel: 6.5, o: 0.05 };
        const flCar = ctx.flota("carro", CARR.length, { tamano: K, orden: 5, semilla: (p.semilla * 5 + np) % 97 });
        const flBus = ctx.flota("bus", 1, { tamano: K, orden: 5, semilla: (p.semilla * 7 + np) % 97 });

        // las ventanas de tiempo en que se vota (de los eventos votarpleno sobre esta pieza): nadie entra ni sale
        const bloqueos = ((ctx.M && ctx.M.eventos) || []).filter((e) => e.tipo === "votarpleno" && e.pieza === p.id && (e.fase === "votar" || e.fase === "umbral"))
          .map((e) => [+e.t || 0, (+e.t || 0) + (+e.dur || 0) + (e.fase === "votar" ? 1.0 : 0.3)]);

        const st = { id: p.id, N, CUR, NF, HT, voto: new Uint8Array(N), kv: new Float32Array(N), vacia: new Uint8Array(N), bar: [0, 0, 0], um: 0, kum: 0, destello: 0, mazo: 0, latido: 0, envio: -1 };
        MAQ.CONGRESOPLENO.piezas[p.id] = st;
        return { id: p.id, st, M, K, W2, D2, E, T0, TP, mats, vivos, uPx, uT, gDyn, dynL, CUR, gG, posB, colB, gB, BNX, BNY, BL, BA, UBA, VBA, HBA, cBand1, cBand2,
          mazoL, gMz, PIV, mC, enCam, CS, CARTA0, gE, BARRAS, MARCA, BV0, BW, BHS, matPant, cMueble, cFav, cCon, cAus, cLuz, arboles,
          dip, jun, taq, uji, pub, tra, poner2, CARR, BUS, flCar, flBus, bloqueos, hz, PJ, HM2, noche, ESCR, SENT };
      });
    },
    inicio(t, lista) {
      for (const s of lista) {
        const st = s.st;
        st.voto.fill(0); st.kv.fill(0); st.vacia.fill(0); st.bar[0] = st.bar[1] = st.bar[2] = 0;
        st.um = 0; st.kum = 0; st.destello = 0; st.mazo = 0; st.latido = 0; st.envio = -1;
      }
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const s3 = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
      const fr = (x) => x - Math.floor(x);
      for (const s of lista) {
        const st = s.st, M = s.M;
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo && !(m.uniforms.uBrillo.value > 1.5)) m.uniforms.uBrillo.value = 1 + 0.2 * kb;
        for (const m of s.vivos) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.5 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        const kSes = ctx.fase(s.id, "sesionar"), kVot = ctx.fase(s.id, "votar"), kApr = ctx.fase(s.id, "aprobar");
        const votando = kVot > 0 && kVot < 1;
        if (s.matPant) s.matPant.uniforms.uBrillo.value = (1 + 0.5 * kb) * (0.8 + 0.35 * kSes + 0.15 * (kVot > 0 ? 1 : 0));

        // ---- las curules: el color de cada una según lo que escribió el evento
        const col = s.gDyn.attributes.color.array, lz = s.gDyn.attributes.aLuz.array, L = s.dynL;
        const kG = s.gG.attributes.aK.array, cG = s.gG.attributes.aC.array;
        const lat = st.latido;
        for (let i = 0; i < st.N; i++) {
          const e = st.voto[i], k = st.kv[i];
          const C = e === 1 ? s.cFav : e === 2 ? s.cCon : e === 3 ? s.cAus : s.cMueble;
          const f = e === 1 ? 1 + 0.75 * lat : 1, kk = e ? k : 0;
          const rr = s.cMueble.r + (C.r * f - s.cMueble.r) * kk, gg = s.cMueble.g + (C.g * f - s.cMueble.g) * kk, bb = s.cMueble.b + (C.b * f - s.cMueble.b) * kk;
          const luz = e === 1 ? kk : e === 2 ? 0.55 * kk : 0;
          for (let j = 0; j < 8; j++) { const q = i * 8 + j, l = L[q] * (j < 4 ? 1.05 : 0.92); col[q * 3] = rr * l; col[q * 3 + 1] = gg * l; col[q * 3 + 2] = bb * l; lz[q] = luz; }
          kG[i] = e === 1 ? kk * (0.75 + 0.6 * lat) : e === 2 ? kk * 0.28 : 0;
          const CG = e === 1 ? s.cFav : s.cCon; cG[i * 3] = CG.r; cG[i * 3 + 1] = CG.g; cG[i * 3 + 2] = CG.b;
        }
        s.gDyn.attributes.color.needsUpdate = true; s.gDyn.attributes.aLuz.needsUpdate = true;
        s.gG.attributes.aK.needsUpdate = true; s.gG.attributes.aC.needsUpdate = true;

        // ---- la pantalla: tres barras y la marca del umbral
        s.BARRAS.forEach((o, bi) => {
          const f = clamp(st.bar[bi], 0, 1), P = s.E(-11 + 0.36, s.BV0, o.hc);
          o.m.position.set(P[0], P[1], P[2]); o.m.scale.set(Math.max(1e-4, f * s.BW * M), M, M); o.m.visible = f > 1e-3;
          o.mat.uniforms.uBrillo.value = 1 + (bi === 0 ? 0.9 * st.destello : 0) + 0.4 * kb;
        });
        { const P = s.E(-11 + 0.37, s.BV0 + clamp(st.um, 0, 1) * s.BW - 0.06, s.BHS[0]);
          s.MARCA.m.position.set(P[0], P[1], P[2]); s.MARCA.m.scale.set(0.12 * M, M * Math.max(1e-3, st.kum), M); s.MARCA.m.visible = st.kum > 1e-3;
          s.MARCA.mat.uniforms.uBrillo.value = 1 + 0.6 * st.destello; }

        // ---- el mazo: se levanta y golpea (st.mazo 0–1 lo da el evento «aprobar»)
        { const m = st.mazo, ang = m <= 0 ? 0 : m < 0.32 ? 1.15 * s3(m / 0.32) : m < 0.4 ? 1.15 * (1 - s3((m - 0.32) / 0.08)) : m < 0.5 ? 0.2 * Math.sin(Math.PI * (m - 0.4) / 0.1) : 0;
          const ca = Math.cos(ang), sa = Math.sin(ang), pos = s.gMz.attributes.position.array;
          s.mazoL.forEach(([a, bb, h], i) => { const a2 = a * ca - h * sa, h2 = a * sa + h * ca; const P = s.E(s.PIV[0] + a2, s.PIV[1] + bb, s.PIV[2] + h2); pos[i * 3] = P[0]; pos[i * 3 + 1] = P[1]; pos[i * 3 + 2] = P[2]; });
          s.gMz.attributes.position.needsUpdate = true; }

        // ---- el cartapacio: en la mesa hasta que el evento lo envía; viaja con su estela y se queda en la banqueta
        const kE = s.gE.attributes.aK.array, pE = s.gE.attributes.position.array, cE = s.gE.attributes.aC.array;
        kE.fill(0);
        { const env = st.envio, Ltot = s.CS[s.CS.length - 1], sv = env < 0 ? 0 : s3(env) * Ltot;
          const P = s.enCam(sv), E3 = s.E(P[0], P[1], P[2]);
          s.mC.position.set(E3[0], E3[1], E3[2]);
          s.mC.rotation.set(0, (env > 0 && env < 1 ? 0.25 * Math.sin(t * 3.1) : 0), 0);
          s.mC.material.uniforms.uBrillo.value = env > 0 ? 1.35 : 1 + 0.5 * kb;
          if (env > 0) for (let j = 0; j < 6; j++) {
            const Q = s.enCam(sv - j * 0.9), EQ = s.E(Q[0], Q[1], Q[2] + 0.1);
            pE.set(EQ, j * 3); kE[j] = (env < 1 ? 1 : 0.55) * (j === 0 ? 1 : 0.5 * (1 - j / 6)) * (j && env >= 1 ? 0 : 1);
            cE.set([s.cFav.r, s.cFav.g, s.cFav.b], j * 3);
          }
          // el destello del golpe del mazo, sobre la mesa de quien preside
          const m = st.mazo, fl = m > 0.38 && m < 0.6 ? Math.exp(-Math.pow((m - 0.41) / 0.05, 2)) : 0;
          const EM = s.E(s.PIV[0] + 0.33, s.PIV[1], s.PIV[2] + 0.1); pE.set(EM, 6 * 3); kE[6] = 1.6 * fl; cE.set([s.cLuz.r, s.cLuz.g, s.cLuz.b], 6 * 3);
        }
        s.gE.attributes.position.needsUpdate = true; s.gE.attributes.aK.needsUpdate = true; s.gE.attributes.aC.needsUpdate = true;

        // ---- la bandera: el paño ondea (puro de t)
        { const pos = s.posB, cl = s.colB;
          for (let i = 0; i <= s.BNX; i++) for (let j = 0; j <= s.BNY; j++) {
            const x = i / s.BNX, y = j / s.BNY, ph = TAU * (t / 1.7 - x * 1.3);
            const du = 0.22 * x * Math.sin(ph) + 0.05 * x * Math.sin(2.3 * ph + y * 3);
            const P = s.E(s.UBA + du, s.VBA + 0.1 + x * s.BL, s.HBA - 0.1 - (1 - y) * s.BA - 0.08 * x * x);
            const q = (i * (s.BNY + 1) + j) * 3; pos[q] = P[0]; pos[q + 1] = P[1]; pos[q + 2] = P[2];
            const C = x < 1 / 3 || x > 2 / 3 ? s.cBand1 : s.cBand2, l = 0.86 + 0.16 * Math.cos(ph);
            cl[q] = C.r * l; cl[q + 1] = C.g * l; cl[q + 2] = C.b * l;
          }
          s.gB.attributes.position.needsUpdate = true; s.gB.attributes.color.needsUpdate = true; }
        for (const a of s.arboles) { const w = 0.02 * Math.sin(TAU * t / 5.3 + a.f); a.m.rotation.set(w, 0, 0.7 * w); }

        // ---- los diputados: sentados; giran, escriben y alguno se pone de pie (más con «sesionar»; quietos al votar)
        const act = 0.3 + 0.7 * kSes;
        s.poner2(s.dip, t, (it, i, f) => {
          const q = it.q, ci = it.i;
          if (st.vacia[ci]) { f.poner(i, 0, 0, 1, 0, 0); return; }
          const ciclo = fr(t / it.P + it.F), dePie = !votando && it.pie < 0.06 * act && ciclo > 0.55 && ciclo < 0.78;
          const escribe = votando ? it.esc < 0.5 : it.esc < 0.18 + 0.3 * act;
          it.pose = dePie ? (it.pie < 0.03 * act ? "hablar" : "de_pie") : escribe ? s.ESCR : s.SENT;
          const g = (votando ? 0.08 : 0.38 * act) * (it.giro < 0.6 ? Math.sin(TAU * t / (it.P * 0.6) + it.F * 9) : 0.3 * Math.sin(TAU * t / 7 + it.F * 5));
          const th = q.th, [x, y] = s.W2(UC + (q.R + 0.12) * Math.cos(th), (q.R + 0.12) * Math.sin(th));
          const [dx, dy] = s.D2(-Math.cos(th + g), -Math.sin(th + g));
          f.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.E(UC + q.R * Math.cos(th), q.R * Math.sin(th), FL + q.h)[1] });
        });
        // la Junta: de frente a la sala; quien preside gira apenas
        s.poner2(s.jun, t, (it, i, f) => {
          const g = 0.18 * Math.sin(TAU * t / 9 + it.F * 7) * (0.4 + 0.6 * act), [x, y] = s.W2(it.u, it.v), [dx, dy] = s.D2(Math.cos(g), Math.sin(g));
          f.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.E(it.u, it.v, it.hb)[1] });
        });
        s.poner2(s.taq, t, (it, i, f) => { const [x, y] = s.W2(it.u, it.v), [dx, dy] = s.D2(1, 0); f.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.E(it.u, it.v, FL)[1] }); });
        // los ujieres: de pie junto a las puertas; uno camina de la puerta lateral a la Junta y vuelve (no durante la votación)
        let tu = t; for (const [a, bq] of s.bloqueos) tu -= clamp(Math.min(t, bq) - a, 0, 1e9);
        s.poner2(s.uji, t, (it, i, f) => {
          let u = it.u, v = it.v, du = it.du, dv = it.dv, vel = 0;
          if (it.anda) {
            const PER = 22, c = fr((tu + 4) / PER), ida = s3(c / 0.33), vu = s3((c - 0.5) / 0.33), w = ida - vu;
            const A = [-8.3, VH - 1.3], B = [-5.4, 8.6];
            u = A[0] + (B[0] - A[0]) * w; v = A[1] + (B[1] - A[1]) * w;
            const mov = (c < 0.33 || (c > 0.5 && c < 0.83)) && !s.bloqueos.some(([a, bq]) => t >= a && t <= bq);
            if (mov) { const sg = c < 0.5 ? 1 : -1; du = sg * (B[0] - A[0]); dv = sg * (B[1] - A[1]); vel = 1.3; } else { du = c < 0.5 && c >= 0.33 ? 1 : 0; dv = c < 0.5 && c >= 0.33 ? 0 : -1; }
            it.pose = mov ? "caminar" : "de_pie";
          }
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(du, dv);
          f.poner(i, x, y, dx, dy, 1, 0, vel, { z: s.E(u, v, it.h)[1] });
        });
        // el público del palco: mira hacia abajo, al hemiciclo; alguno gira la cabeza
        s.poner2(s.pub, t, (it, i, f) => {
          const g = 0.25 * Math.sin(TAU * t / (8 + 5 * s.hz(i, 46)) + s.hz(i, 47) * 6), [x, y] = s.W2(it.rail ? 13.15 : it.u, it.v), [dx, dy] = s.D2(it.du * Math.cos(g) - it.dv * Math.sin(g), it.du * Math.sin(g) + it.dv * Math.cos(g));
          f.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.E(it.u, it.v, it.h)[1] });
        });
        // los transeúntes: van y vienen por las dos banquetas; aparecen y se van en los extremos
        const LV = 2 * VX - 1;
        s.poner2(s.tra, t, (it, i, f) => {
          const d = ((t * it.vel + it.off * LV) % LV + LV) % LV, v = it.dir > 0 ? -VX + 0.5 + d : VX - 0.5 - d, kk = s3(d / 1.2) * s3((LV - d) / 1.2);
          const u = it.lado ? UAV + 0.9 + 0.5 * s.hz(i, 48) : UBQ - 2.1 + 0.8 * s.hz(i, 48) + (it.dir > 0 ? 0 : 0.7);
          const [x, y] = s.W2(u, v), [dx, dy] = s.D2(0, it.dir);
          f.poner(i, x, y, dx, dy, kk, 0, it.vel, { z: s.E(u, v, 0.15)[1] });
        });
        // los carros y el bus: corren por sus carriles y entran y salen en los extremos
        const LC = 2 * VX + 8;
        s.CARR.forEach((c, i) => {
          const d = ((t * c.vel + c.o * LC) % LC + LC) % LC, v = c.dir > 0 ? -VX - 4 + d : VX + 4 - d, kk = s3((VX - Math.abs(v)) / 1.5 + 0.0);
          const [x, y] = s.W2(c.u, v), [dx, dy] = s.D2(0, c.dir);
          s.flCar.poner(i, x, y, dx, dy, kk, 0, c.vel);
        });
        s.flCar.listo();
        { const c = s.BUS, d = ((t * c.vel + c.o * LC) % LC + LC) % LC, v = VX + 4 - d, kk = s3((VX - Math.abs(v)) / 2);
          const [x, y] = s.W2(c.u, v), [dx, dy] = s.D2(0, c.dir); s.flBus.poner(0, x, y, dx, dy, kk, 0, c.vel); s.flBus.listo(); }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
