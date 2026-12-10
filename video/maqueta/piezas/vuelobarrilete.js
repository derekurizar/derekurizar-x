// Pieza «vuelobarrilete» (ficha: vuelobarrilete.json; reglas: scripts/maqueta_tipos/vuelobarrilete.py): un campo abierto
// (una cancha genérica, sin marcas) donde un grupo eleva un barrilete MEDIANO. Centrada en `lugar` (donde el barrilete
// descansa sostenido) y orientada por `rumbo` (u: hacia donde corren con el lazo; v: a su izquierda). Todo en METROS.
// Genérica: sin grupo real, sin diseño real, sin ropa de ningún pueblo, sin texto ni cifras en el 3D.
// - Lo verificado: lienzo redondo (forma genérica) de papel de china de varios colores sobre caña, con su forro detrás,
//   flecos y una cola larga de retazos trenzados con pita que ondula; más de una docena sostiene la armazón mientras
//   otros corren con un lazo fuerte; frenos de pita que se tensan (sin detalle del amarre); el público mira de lejos; los
//   gigantes no vuelan: quedan de pie sobre parales (sin anclaje ni maquinaria).
// - Lo genérico (sin afirmar): el dibujo del lienzo, la cruz de caña de atrás, cuántos frenos (tres), el largo de la cola,
//   la altura del vuelo, las casas, los árboles y los cerros.
// Las FASES (0–1; evento `fase`, la fase manda; sin evento, su parámetro): «correr» (los que corren tiran del lazo y se
// tensa), «elevar» (sube en arco y se bambolea; la cola ondula), «frenos» (las pitas se tensan y el barrilete se
// endereza) y «caer» (baja al campo y la gente de cerca se aparta). Lo que se mueve solo (puro de t): los flecos y la cola
// con el viento, el grupo que hace fuerza, el público que habla y mira.
// De noche: las ventanas de las casas y los faroles de la orilla del campo se encienden.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la traza (la misma en vuelobarrilete.py)
  const U_R0 = 4, CARRERA = 20, EL1 = 40 * Math.PI / 180, TH1 = 32 * Math.PI / 180, R0 = 125;
  const CU0 = -40, CU1 = 64, CV = 33;           // la cancha: de u −40 a 64, v ±33
  const ATERRIZA = [5, 1.2];                     // donde baja si cae
  const FRENO_V = [-4.2, 0.6, 4.6];              // los tres del grupo que llevan los frenos (u ≈ 0.8)
  const lisa = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };

  MAQ.VUELOBARRILETE = MAQ.VUELOBARRILETE || { piezas: {} };

  MAQ.PIEZAS.vuelobarrilete = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const ico1 = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const c = new THREE.Color();
      // ---- los tonos (todos del estilo)
      const cPasto = tonos.verde.clone().lerp(tonos.campo, 0.3).multiplyScalar(oscuro ? 1.05 : 0.86);
      const cPasto2 = cPasto.clone().multiplyScalar(0.88);
      const cFuera = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 0.95 : 0.76);
      const cTierra = lin(COL.tierra_media).lerp(tonos.calle, 0.3).multiplyScalar(oscuro ? 0.9 : 0.72);
      const cRaya = tonos.raya.clone().lerp(cPasto, 0.35);
      const cCerro = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).lerp(tonos.campo2, 0.2).multiplyScalar(oscuro ? 0.95 : 0.7);
      const cMonte = tonos.verde.clone().lerp(tonos.campo2, 0.25).multiplyScalar(oscuro ? 1.05 : 0.62);
      const cMadera = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.55) : tonos.linea.clone().lerp(tonos.techo, 0.45);
      const cTronco = cMadera.clone().lerp(tonos.muro, 0.25);
      const cCana = tonos.arena.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(0.9);
      const cMuro = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.35);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(tonos.asfalto, 0.2);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.25);
      const cLuz = lin(COL.luces), cMetal = tonos.pavimento.clone().lerp(tonos.muro, 0.5);
      const cForro = tonos.arena.clone().lerp(lin(COL.luz), 0.25).multiplyScalar(0.82);
      const cPita = tonos.arena.clone().lerp(tonos.linea, 0.25);
      const cLazo = lin(COL.tierra_media).lerp(tonos.arena, 0.4).multiplyScalar(0.8);
      // el papel de china: los colores de la paleta (el acento manda en el que vuela; los gigantes, apagados)
      const PAPEL = [lin(COL.acento), lin(COL.mal), lin(COL.bien), lin(COL.medio), lin(COL.secundario), lin(COL.luces), lin(COL.mar), lin(COL.luz)];
      const UP = [0, 1, 0];

      const cara = (acc, P, col, ref) => {
        const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
        let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
        for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
      };
      const tubo = (acc, A, B, r, seg, col, r2) => {
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
        let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
        const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
        const o = (t, rr) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
        const rb = r2 === undefined ? r : r2;
        for (let i = 0; i < seg; i++) {
          const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg;
          cara(acc, [S(A, o(t0, r)), S(A, o(t1, r)), S(B, o(t1, rb)), S(B, o(t0, rb))], col, o((t0 + t1) / 2, 1));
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

      // ---- un LIENZO redondo en ejes propios (x: a lo ancho, y: arriba, z: el frente), en unidades de la escena:
      // anillos de papel con su dibujo, el forro detrás, el borde (forro de pita), la cruz de caña y los flecos fijos (si `flecosFijos`)
      const lienzo = (acc, R, hzz, apagado, flecosFijos) => {
        const NS = 48, NR = 6, l0 = 0.97, l1 = 0.86;
        const pal = PAPEL.map((q, i) => q.clone().lerp(cForro, apagado ? 0.35 : 0.04).multiplyScalar(apagado ? 0.85 : 1));
        // el dibujo: cada anillo con su periodo de colores (generico, por semilla)
        const anillos = [];
        for (let k = 0; k < NR; k++) {
          const per = [1, 2, 3, 4, 6, 8][Math.floor(hzz(k, 1) * 6)], cols = [];
          for (let j = 0; j < per; j++) cols.push(pal[k === NR - 1 && j === 0 ? 0 : Math.floor(hzz(k * 9 + j, 2) * pal.length)]);
          anillos.push({ per, cols });
        }
        anillos[0].cols[0] = pal[0];
        const push = (x, y, z, col, l) => { acc.pos.push(x, y, z); acc.col.push(col.r * l, col.g * l, col.b * l); };
        for (let k = 0; k < NR; k++) {
          const r0 = R * Math.pow(k / NR, 0.85), r1 = R * Math.pow((k + 1) / NR, 0.85), A = anillos[k];
          for (let j = 0; j < NS; j++) {
            const a0 = TAU * j / NS + 0.0001, a1 = TAU * (j + 1) / NS, cc = A.cols[Math.floor(j / (NS / (A.per * 4))) % A.per] || pal[0];
            const q = acc.pos.length / 3, sh = 0.94 + 0.1 * hzz(k * 61 + j, 3);
            push(r0 * Math.cos(a0), r0 * Math.sin(a0), 0.004, cc, l0 * sh); push(r1 * Math.cos(a0), r1 * Math.sin(a0), 0.004, cc, l0 * sh);
            push(r1 * Math.cos(a1), r1 * Math.sin(a1), 0.004, cc, l0 * sh); push(r0 * Math.cos(a1), r0 * Math.sin(a1), 0.004, cc, l0 * sh);
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            // el forro, detrás
            const b = acc.pos.length / 3, cf = cForro.clone().lerp(cc, 0.25);
            push(r0 * Math.cos(a0), r0 * Math.sin(a0), -0.012 * R, cf, l1); push(r1 * Math.cos(a0), r1 * Math.sin(a0), -0.012 * R, cf, l1);
            push(r1 * Math.cos(a1), r1 * Math.sin(a1), -0.012 * R, cf, l1); push(r0 * Math.cos(a1), r0 * Math.sin(a1), -0.012 * R, cf, l1);
            acc.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
          }
          // la orilla entre anillos (un hilo más oscuro: las uniones de los pliegos)
          if (k > 0) for (let j = 0; j < NS; j++) {
            const a0 = TAU * j / NS, a1 = TAU * (j + 1) / NS, w = 0.012 * R, q = acc.pos.length / 3, cl = tonos.linea.clone().lerp(cForro, 0.5);
            push((r0 - w) * Math.cos(a0), (r0 - w) * Math.sin(a0), 0.008, cl, 1); push((r0 + w) * Math.cos(a0), (r0 + w) * Math.sin(a0), 0.008, cl, 1);
            push((r0 + w) * Math.cos(a1), (r0 + w) * Math.sin(a1), 0.008, cl, 1); push((r0 - w) * Math.cos(a1), (r0 - w) * Math.sin(a1), 0.008, cl, 1);
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        }
        // el borde (forro de pita) y la cruz de caña de atrás
        for (let j = 0; j < NS; j++) {
          const a0 = TAU * j / NS, a1 = TAU * (j + 1) / NS;
          tubo(acc, [R * Math.cos(a0), R * Math.sin(a0), -0.01 * R], [R * Math.cos(a1), R * Math.sin(a1), -0.01 * R], 0.018 * R, 6, cPita);
        }
        tubo(acc, [-R * 0.98, 0, -0.035 * R], [R * 0.98, 0, -0.035 * R], 0.016 * R, 7, cCana);
        tubo(acc, [0, -R * 0.98, -0.045 * R], [0, R * 0.98, -0.045 * R], 0.016 * R, 7, cCana);
        if (flecosFijos) {
          const NF = 80, LF = 0.11 * R;
          for (let i = 0; i < NF; i++) {
            const a = TAU * (i + 0.5) / NF, da = TAU / NF * 0.45, cc = pal[i % 3 === 0 ? 0 : Math.floor(hzz(i, 7) * pal.length)];
            const caida = 0.6 * (1 - Math.sin(a));     // los de abajo cuelgan más
            const P = (aa, rr, z) => [rr * Math.cos(aa), rr * Math.sin(aa) - caida * (rr - R) * 0.6, z];
            cara(acc, [P(a - da, R, 0.002), P(a + da, R, 0.002), P(a + da * 0.7, R + LF, 0.02 * R), P(a - da * 0.7, R + LF, 0.02 * R)], cc, null);
          }
        }
      };

      return piezas.map((p, np) => {
        const M = metros(1);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const D2 = (du, dv) => [du * ux - dv * uy, du * uy + dv * ux];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.altura(x, y) + h * M, -y]; };
        const ES0 = (u, v, h) => { const [x, y] = W2(u, v); return [x, ctx.suelo(x, y) + h * M, -y]; };
        const dirL = (du, dv) => { const [dx, dy] = D2(du, dv); return [dx, 0, -dy]; };
        const Y0 = ctx.altura(p.x, p.y);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); malla.poner(acc, mat, orden); return mat; };
        const suelo = malla.nueva(), rayas = malla.nueva(), cerros = malla.nueva(), monte = malla.nueva(), solido = malla.nueva(), luces = malla.nueva();
        const R = p.diametro_m / 2, H0 = R + 0.5;
        const uFin = U_R0 + CARRERA, LZ = Math.hypot(uFin, H0 - 1), EL0 = Math.atan2(H0 - 1, uFin);

        // ================= el suelo: la cancha de tierra pisada (o de pasto gastado), con su textura, sus huellas y la orilla
        // pisada del público; afuera, el pasto. El recorte de la pieza abre el suelo del mundo (`hueco`): no lo tapa nada.
        const TIERRA = p.suelo !== "pasto", RS = clamp(+p.radio_suelo_m || R0, 80, R0);
        const cSeco = cPasto.clone().lerp(tonos.arena, 0.42).multiplyScalar(0.92);           // el pasto seco y ralo
        const cPisado = cTierra.clone().lerp(tonos.calle, 0.12).multiplyScalar(0.8);          // la tierra apretada por los pies
        const cPolvo = cTierra.clone().lerp(tonos.arena, 0.4).multiplyScalar(1.08);           // el polvo suelto, más claro
        const cBaseC = TIERRA ? cTierra : cPasto;
        const huellas = malla.nueva();
        // dónde se pisa (0–1): donde se para el grupo, por donde corren, la orilla del público y los senderos que cruzan
        const pisado = (u, v) => {
          const grupo = 1 - lisa(3, 10, Math.hypot(u + 1, v * 1.3));
          const carrera = (1 - lisa(1.2, 4.5, Math.abs(v))) * lisa(0, 3, u) * (1 - lisa(uFin + 4, uFin + 9, u));
          const orilla = (1 - lisa(2.5, 7, Math.abs(Math.abs(v) - (CV + 6)))) * lisa(CU0 - 4, CU0, u) * (1 - lisa(CU1, CU1 + 4, u));
          const fondo = (1 - lisa(2, 6, Math.abs(u - (CU1 + 7)))) * (1 - lisa(18, 22, Math.abs(v)));
          const sendero = (1 - lisa(0.6, 2.2, Math.abs(v - 0.55 * (u - 10) - 4))) * (Math.abs(v) > CV - 2 ? 1 : 0.35);
          return clamp(Math.max(grupo, carrera * 0.85, orilla, fondo * 0.8, sendero * 0.7), 0, 1);
        };
        {
          const G = 2.5, RG = RS + 6, Nn = Math.round(2 * RG / G), q0 = suelo.pos.length / 3;
          for (let i = 0; i <= Nn; i++) for (let j = 0; j <= Nn; j++) {
            const u = -RG + i * G, v = -RG + j * G, n1 = ruido(u, v, 11, 3), n2 = ruido(u, v, 3, 4), n3 = ruido(u, v, 1.3, 6), n4 = ruido(u, v, 7, 7);
            const cancha = (1 - lisa(-2, 4, Math.max(CU0 - u, u - CU1, Math.abs(v) - CV))) ;          // 1 dentro, 0 afuera
            const campo = 1 - lisa(-2, 9, Math.max(CU0 - 6 - u, u - CU1 - 10, Math.abs(v) - CV - 12));  // la cancha y su orilla
            const pz = pisado(u, v);
            if (TIERRA) {
              // tierra con manchas de pasto seco que sobrevive en las esquinas y lejos de donde se pisa
              c.copy(cTierra).multiplyScalar(0.86 + 0.2 * n1 + 0.1 * n2);
              c.lerp(cSeco, clamp(lisa(0.5, 0.78, n4) * (1 - pz) * (0.45 + 0.4 * (1 - cancha)), 0, 0.85));
              c.lerp(cPolvo, clamp((n3 - 0.55) * 1.6 * (1 - pz), 0, 0.45));
            } else {
              // pasto cortado en franjas, gastado y amarillento, con calvas de tierra
              c.copy(Math.floor((u - CU0) / 8) % 2 ? cPasto : cPasto2).multiplyScalar(0.9 + 0.12 * n1 + 0.06 * n2);
              c.lerp(cSeco, clamp(0.25 + 0.5 * (n4 - 0.4), 0, 0.6));
              c.lerp(cTierra, clamp(lisa(0.62, 0.85, n4 * 0.7 + n3 * 0.3) * 0.75, 0, 0.75));
            }
            // afuera de la cancha y su orilla, el pasto de siempre
            const fuera = c.clone(); c.copy(cFuera).multiplyScalar(0.84 + 0.22 * n1 + 0.08 * n2); c.lerp(fuera, campo);
            // lo pisado: tierra apretada, más oscura, con el grano de los pies (n3)
            c.lerp(cPisado.clone().multiplyScalar(0.88 + 0.22 * n3), clamp(pz * (0.65 + 0.35 * n1), 0, 0.92));
            const P = E(u, v, 0.03); suelo.pos.push(...P); suelo.col.push(c.r, c.g, c.b);
          }
          for (let i = 0; i < Nn; i++) for (let j = 0; j < Nn; j++) {
            const a = q0 + i * (Nn + 1) + j, b = a + 1, d = a + Nn + 1, e = d + 1;
            suelo.idx.push(a, d, b, b, d, e);
          }
          // las huellas: pares de pisadas donde más se pisa y unas pocas sueltas en toda la cancha; y los raspones (manchas
          // alargadas donde se arrastran los pies), oscuros o de polvo claro
          const pisada = (u, v, ang, k, col) => {
            const ca = Math.cos(ang), sa = Math.sin(ang), L = 0.15 * k, A = 0.055 * k;
            const Q = (a, b) => E(u + a * ca - b * sa, v + a * sa + b * ca, 0.05);
            cara(huellas, [Q(-L, -A), Q(L, -A * 1.2), Q(L, A * 1.2), Q(-L, A)], col, UP);
          };
          const NH = 900;
          for (let i = 0; i < NH; i++) {
            const z = hz(i, 120);
            let u, v;
            if (z < 0.3) { u = -9 + 18 * hz(i, 121); v = -7 + 14 * hz(i, 122); }                            // el grupo
            else if (z < 0.52) { u = 2 + (uFin + 6) * hz(i, 121); v = (hz(i, 122) - 0.5) * 5; }               // la carrera
            else if (z < 0.82) { u = CU0 + (CU1 - CU0) * hz(i, 121); v = (hz(i, 123) < 0.62 ? 1 : -1) * (CV + 2 + 9 * hz(i, 122)); } // el público
            else { u = CU0 + (CU1 - CU0) * hz(i, 121); v = (hz(i, 122) - 0.5) * 2 * CV; }                    // sueltas
            if (pisado(u, v) < 0.25 && z < 0.82) continue;
            const ang = (z < 0.52 && z >= 0.3 ? 0 : hz(i, 124) * TAU) + (hz(i, 125) - 0.5) * 0.6, k = 1 + 0.3 * hz(i, 126);
            const col = cPisado.clone().multiplyScalar(0.72 + 0.1 * hz(i, 127));
            const lx = -Math.sin(ang) * 0.11, ly = Math.cos(ang) * 0.11, ax = Math.cos(ang) * 0.34, ay = Math.sin(ang) * 0.34;
            pisada(u + lx, v + ly, ang, k, col); pisada(u - lx + ax, v - ly + ay, ang, k, col);
          }
          for (let i = 0; i < 140; i++) {
            const z = hz(i, 130), u = z < 0.5 ? -10 + (uFin + 16) * hz(i, 131) : CU0 + (CU1 - CU0) * hz(i, 131);
            const v = z < 0.5 ? (hz(i, 132) - 0.5) * 12 : (hz(i, 133) < 0.6 ? 1 : -1) * (CV + 1 + 10 * hz(i, 132));
            const ang = hz(i, 134) * TAU, L = 0.35 + 0.6 * hz(i, 135), A = 0.12 + 0.14 * hz(i, 136), ca = Math.cos(ang), sa = Math.sin(ang);
            const col = (hz(i, 137) < 0.7 ? cPisado.clone().multiplyScalar(0.8) : cPisado.clone().lerp(cPolvo, 0.5)).multiplyScalar(0.94 + 0.08 * hz(i, 138));
            const Q = (a, b) => E(u + a * ca - b * sa, v + a * sa + b * ca, 0.045);
            cara(huellas, [Q(-L, -A * 0.4), Q(-L * 0.2, -A), Q(L, -A * 0.3), Q(L * 0.4, A)], col, UP);
          }
          // las rayas de la cancha (borradas por el uso) y el círculo del centro
          const w = 0.12, raya = (u0, v0, u1, v1) => {
            const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L, nS = Math.ceil(L / 4);
            for (let k = 0; k < nS; k++) {
              const a = k / nS, b = (k + 1) / nS, f = 0.55 + 0.45 * hz(Math.round(u0 * 7 + v0 * 13) + k, 5); c.copy(cRaya).lerp(cBaseC, (1 - f) * (TIERRA ? 1.25 : 1));
              const A = [u0 + (u1 - u0) * a, v0 + (v1 - v0) * a], B = [u0 + (u1 - u0) * b, v0 + (v1 - v0) * b];
              cara(rayas, [E(A[0] - dv * w, A[1] + du * w, 0.045), E(B[0] - dv * w, B[1] + du * w, 0.045), E(B[0] + dv * w, B[1] - du * w, 0.045), E(A[0] + dv * w, A[1] - du * w, 0.045)], c.clone(), UP);
            }
          };
          raya(CU0, -CV, CU1, -CV); raya(CU0, CV, CU1, CV); raya(CU0, -CV, CU0, CV); raya(CU1, -CV, CU1, CV);
          const UM = (CU0 + CU1) / 2; raya(UM, -CV, UM, CV);
          for (let k = 0; k < 28; k++) { const a0 = TAU * k / 28, a1 = TAU * (k + 1) / 28; raya(UM + 9 * Math.cos(a0), 9 * Math.sin(a0), UM + 9 * Math.cos(a1), 9 * Math.sin(a1)); }
          for (const [ua, sg] of [[CU0, 1], [CU1, -1]]) { raya(ua, -10, ua + 16 * sg, -10); raya(ua + 16 * sg, -10, ua + 16 * sg, 10); raya(ua + 16 * sg, 10, ua, 10); }
          // las porterías (dos postes y el travesaño)
          for (const ua of [CU0, CU1]) {
            for (const v of [-3.66, 3.66]) tubo(solido, E(ua, v, 0), E(ua, v, 2.44), 0.06 * M, 10, cMetal.clone().lerp(lin(COL.luz), 0.4));
            tubo(solido, E(ua, -3.7, 2.44), E(ua, 3.7, 2.44), 0.06 * M, 10, cMetal.clone().lerp(lin(COL.luz), 0.4));
          }
        }

        // ================= los gigantes del fondo: de pie sobre parales (sin anclaje ni maquinaria), no vuelan
        const gigM = [], NG = clamp(p.gigantes | 0, 0, 3), GU = [-12, 20, 46];
        for (let g = 0; g < NG; g++) {
          const Dg = 9 + 3 * hz(g, 30), Rg = Dg / 2 * M, ug = GU[g] + (hz(g, 31) - 0.5) * 4, vg = CV + 24 + 3 * hz(g, 32), base = 1.6;
          const acc = malla.nueva();
          lienzo(acc, Rg, (i, k) => hz(i + 500 * (g + 1), k + 40), true, true);
          const mat = malla.material({}); mats.push(mat);
          const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = 3;
          const C = E(ug, vg, base + Dg / 2); m.position.set(C[0], C[1], C[2]);
          const n = dirL(0, -1); m.rotation.set(0, Math.atan2(n[0], n[2]), 0);
          scene.add(m); gigM.push(m);
          // los parales detrás y la caña de amarre (sin detalle de anclaje)
          for (const o of [-0.32, 0.32]) tubo(solido, E(ug + o * Dg, vg + 0.6, 0), E(ug + o * Dg * 0.6, vg + 0.6, base + Dg * 0.92), 0.16 * M, 10, cTronco.clone().multiplyScalar(0.9 + 0.2 * hz(g, 33)), 0.11 * M);
          tubo(solido, E(ug - Dg * 0.42, vg + 0.45, base + Dg * 0.5), E(ug + Dg * 0.42, vg + 0.45, base + Dg * 0.5), 0.08 * M, 8, cCana);
        }

        // ================= afuera: árboles, las casas (ventanas que se encienden de noche), los faroles y los cerros
        const arbol = (B, Ht, k) => {
          const top = [B[0], B[1] + Ht * M, B[2]];
          tubo(solido, B, top, 0.2 * M, 8, cTronco, 0.11 * M);
          for (let b = 0; b < 5; b++) {
            const a = hz(k * 5 + b, 64) * TAU, hb = Ht * (0.6 + 0.08 * b), rr = 1.2 + 0.9 * hz(k * 5 + b, 65);
            gema(monte, ico1, [B[0] + Math.cos(a) * rr * M, B[1] + (hb + 0.5) * M, B[2] + Math.sin(a) * rr * M], (1.6 + 0.5 * hz(k, 66)) * M, (1.1 + 0.3 * hz(k, 67)) * M, (1.5 + 0.5 * hz(k, 68)) * M, hz(k * 5 + b, 69) * 3, cMonte.clone().multiplyScalar(0.85 + 0.3 * hz(k * 5 + b, 70)), 0.2);
          }
          gema(monte, ico1, [top[0], top[1] + 0.4 * M, top[2]], 1.8 * M, 1.3 * M, 1.8 * M, hz(k, 71), cMonte.clone().multiplyScalar(1.05), 0.2);
        };
        for (let i = 0; i < 34; i++) {
          const a = hz(i, 72) * TAU, rr = 62 + 50 * hz(i, 73), u = 12 + Math.cos(a) * rr * 1.15, v = Math.sin(a) * rr;
          if (u > CU0 - 8 && u < CU1 + 8 && Math.abs(v) < CV + 26) continue;
          arbol(E(u, v, -0.1), 6 + 4 * hz(i, 74), i);
        }
        for (let i = 0; i < 16; i++) {
          const u0 = -50 + i * 9.5 + (hz(i, 75) - 0.5) * 3, v0 = (i % 2 ? 78 : 92) + 4 * hz(i, 76), a = (hz(i, 77) - 0.5) * 0.4;
          const fx = Math.cos(a), fy = Math.sin(a), cu = 2.6 + 0.8 * hz(i, 78), cv = 3.2 + 0.8 * hz(i, 79), hw = 2.6 + 0.4 * hz(i, 80);
          const Q = (du, dv, h) => E(u0 + du * fx - dv * fy, v0 + du * fy + dv * fx, h);
          const cM = cMuro.clone().multiplyScalar(0.85 + 0.25 * hz(i, 81));
          const lados = [[[-cu, -cv], [cu, -cv], [0, -1]], [[cu, -cv], [cu, cv], [1, 0]], [[cu, cv], [-cu, cv], [0, 1]], [[-cu, cv], [-cu, -cv], [-1, 0]]];
          for (const [A, B, n] of lados) {
            const ref = dirL(n[0] * fx - n[1] * fy, n[0] * fy + n[1] * fx);
            cara(solido, [Q(A[0], A[1], 0), Q(B[0], B[1], 0), Q(B[0], B[1], hw), Q(A[0], A[1], hw)], cM, ref);
            cara(solido, [Q(A[0] + n[0] * 0.03, A[1] + n[1] * 0.03, 0), Q(B[0] + n[0] * 0.03, B[1] + n[1] * 0.03, 0), Q(B[0] + n[0] * 0.03, B[1] + n[1] * 0.03, 0.4), Q(A[0] + n[0] * 0.03, A[1] + n[1] * 0.03, 0.4)], cM.clone().lerp(tonos.linea, 0.3), ref);
          }
          // el techo de dos aguas, de lámina
          for (const sg of [-1, 1]) cara(solido, [Q(-cu - 0.4, sg * (cv + 0.4), hw - 0.1), Q(cu + 0.4, sg * (cv + 0.4), hw - 0.1), Q(cu + 0.4, 0, hw + 1.1), Q(-cu - 0.4, 0, hw + 1.1)], cLamina.clone().multiplyScalar(0.85 + 0.25 * hz(i, 82) + (sg > 0 ? 0.08 : 0)), null);
          for (const sg of [-1, 1]) cara(solido, [Q(sg * cu, -cv, hw), Q(sg * cu, cv, hw), Q(sg * cu, 0, hw + 1.0), Q(sg * cu, 0, hw + 1.0)], cM, dirL(sg * fx, sg * fy));
          // la puerta y la ventana, hacia la cancha (−v); de noche, encendidas
          const enc = noche && hz(i, 83) < 0.8, dn = dirL(fy, -fx);
          for (const [d0, d1, h0, h1, k] of [[-0.5, 0.5, 0.02, 2.0, 0.45], [1.2, 2.0, 1.0, 1.6, 0.6]]) {
            const acc = enc ? luces : solido, q = acc.pos.length / 3;
            cara(acc, [Q(d0, -cv - 0.03, h0), Q(d1, -cv - 0.03, h0), Q(d1, -cv - 0.03, h1), Q(d0, -cv - 0.03, h1)], enc ? cLuz.clone().multiplyScalar(k) : cHueco, dn);
            if (enc) malla.marcarLuz(luces, q, 1);
          }
        }
        // los faroles de la orilla, del lado de las casas (de noche, encendidos)
        for (let i = 0; i < 6; i++) {
          const u = -30 + i * 17, v = CV + 12, B = E(u, v, 0), T = E(u, v, 6.5);
          tubo(solido, B, T, 0.07 * M, 8, cMetal);
          tubo(solido, T, E(u, v - 0.9, 6.6), 0.05 * M, 6, cMetal);
          const L = E(u, v - 0.9, 6.45), acc = noche ? luces : solido, q = acc.pos.length / 3;
          gema(acc, ico1, L, 0.22 * M, 0.12 * M, 0.22 * M, 0, noche ? cLuz.clone() : cMetal.clone().lerp(lin(COL.luz), 0.4), noche ? 0.9 : 0.2);
          if (noche) malla.marcarLuz(luces, q, 1);
        }
        // los cerros alrededor
        const cerroH = (a, rr) => {
          const x = (rr - R0) / 170; if (x <= 0 || x >= 1) return 0;
          let hm = 0; for (let o = 1; o <= 3; o++) { const ph = hz(o, 90) * TAU; hm += (Math.sin(a * (o * 2 + 1) + ph) * 0.5 + 0.5) / o; }
          return (16 + 40 * hm / 1.83) * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.35)), 1.3) * (x < 0.74 ? 1 : 1 - lisa(0.74, 1, x));
        };
        {
          const NA = 120, NRr = 16, q0 = cerros.pos.length / 3;
          for (let i = 0; i <= NA; i++) for (let j = 0; j <= NRr; j++) {
            const a = TAU * i / NA, rr = R0 + 170 * j / NRr, u = 12 + Math.cos(a) * rr, v = Math.sin(a) * rr;
            const h = cerroH(a, rr), dh = cerroH(a, rr + 4) - cerroH(a, rr - 4);
            c.copy(cCerro).lerp(cMonte, 0.45 * lisa(0.45, 0.85, ruido(u, v, 25, 91))).multiplyScalar(0.88 + 0.18 * ruido(u, v, 8, 92));
            if (j === 0) c.lerp(cFuera, 0.6);
            const l = sombra(-Math.cos(a) * dh / 8, 1, Math.sin(a) * dh / 8);
            const P = ES0(u, v, 0.02 + h); cerros.pos.push(...P); cerros.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < NA; i++) for (let j = 0; j < NRr; j++) {
            const a = q0 + i * (NRr + 1) + j, b = a + 1, d = a + NRr + 1, e = d + 1;
            cerros.idx.push(a, b, d, b, e, d);
          }
          for (let i = 0; i < 160; i++) {
            const a = hz(i, 93) * TAU, rr = R0 + 6 + 110 * Math.sqrt(hz(i, 94)), h = cerroH(a, rr);
            const B = ES0(12 + Math.cos(a) * rr, Math.sin(a) * rr, h), s = 1.8 + 2.4 * hz(i, 95);
            gema(monte, ico, [B[0], B[1] + 0.6 * s * M, B[2]], 1.2 * s * M, 0.9 * s * M, 1.1 * s * M, hz(i, 96) * 3, cMonte.clone().multiplyScalar(0.75 + 0.35 * hz(i, 97)), 0.2);
          }
        }
        // en el suelo junto al grupo: un rollo de pita y unas cañas de repuesto (genérico)
        for (let i = 0; i < 5; i++) tubo(solido, E(-6.5, -5 + 0.12 * i, 0.04 + 0.02 * (i % 2)), E(-1.0, -5.4 + 0.12 * i, 0.04), 0.025 * M, 6, cCana.clone().multiplyScalar(0.9 + 0.2 * hz(i, 98)));
        { const B = E(-5.2, -6.4, 0); tubo(solido, B, [B[0], B[1] + 0.18 * M, B[2]], 0.16 * M, 14, cPita); }

        poner(suelo, { desfase: 2, textura: 1 }, 2);
        poner(huellas, { desfase: 4 }, 2);
        poner(rayas, { desfase: 3 }, 2);
        poner(cerros, { desfase: 1, lejos: 0.4 }, 2);
        poner(solido, {}, 3); poner(monte, {}, 3);
        if (luces.idx.length) { const ml = malla.material({ luz: true, desfase: 3 }); mats.push(ml); malla.poner(luces, ml, 4); }

        // ================= el BARRILETE que vuela: el lienzo (malla que se mueve entera) y los flecos que aletean
        const matB = malla.material({});
        const mB = new THREE.Mesh(malla.geometria((() => { const a = malla.nueva(); lienzo(a, R * M, (i, k) => hz(i + 77, k + 10), false, false); return a; })()), matB);
        mB.frustumCulled = false; mB.renderOrder = 5; scene.add(mB);
        const NF = 96, LF = Math.min(0.6, 0.12 * R + 0.15);
        const accF = malla.nueva();
        const pal0 = PAPEL.map((q) => q.clone());
        for (let i = 0; i < NF; i++) {
          const cc = pal0[i % 4 === 0 ? 0 : Math.floor(hz(i, 7) * pal0.length)], q = accF.pos.length / 3, l = 0.95 + 0.08 * hz(i, 8);
          for (let k = 0; k < 4; k++) { accF.pos.push(0, 0, 0); accF.col.push(cc.r * l, cc.g * l, cc.b * l); }
          accF.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
        const geoF = malla.geometria(accF), mF = new THREE.Mesh(geoF, matB); mF.frustumCulled = false; mF.renderOrder = 5; scene.add(mF);

        // ---- cuerdas y cola: mallas cuyo trazo se recalcula en cada cuadro (de t y de las fases, nunca acumulado)
        const cuerda = (N, lados, col) => {
          const acc = malla.nueva(), l = [0.78, 1.0, 1.08, 0.95, 0.82, 0.7];
          for (let i = 0; i < N; i++) for (let k = 0; k < lados; k++) {
            const cc = col.clone().multiplyScalar(l[k % l.length] * (i % 6 < 3 ? 1 : 0.92)); acc.pos.push(0, 0, 0); acc.col.push(cc.r, cc.g, cc.b);
          }
          for (let i = 0; i < N - 1; i++) for (let k = 0; k < lados; k++) {
            const a = i * lados + k, b = i * lados + (k + 1) % lados; acc.idx.push(a, b, b + lados, a, b + lados, a + lados);
          }
          const geo = malla.geometria(acc), m = new THREE.Mesh(geo, matB); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
          return { geo, N, lados, m };
        };
        const NL = 46, lazo = cuerda(NL, 5, cLazo), pitas = [0, 1, 2].map(() => cuerda(22, 4, cPita));
        // la cola: una tira de retazos (colores por tramo) trenzada con pita (tramos oscuros); dos vértices por nodo
        const NC = 72, accC = malla.nueva();
        for (let i = 0; i < NC; i++) {
          const tramo = Math.floor(i / 3), pita = i % 6 === 0;
          const cc = pita ? cPita.clone().lerp(tonos.linea, 0.3) : pal0[Math.floor(hz(tramo, 12) * pal0.length)].clone().lerp(cForro, 0.12);
          for (let k = 0; k < 2; k++) { accC.pos.push(0, 0, 0); const l = k ? 0.84 : 1.0; accC.col.push(cc.r * l, cc.g * l, cc.b * l); }
          if (i) { const q = 2 * i; accC.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
        }
        const geoC = malla.geometria(accC), mC = new THREE.Mesh(geoC, matB); mC.frustumCulled = false; mC.renderOrder = 5; scene.add(mC);

        // ================= la gente: el grupo que sostiene (tres llevan los frenos), los que corren con el lazo y el público
        const nS = clamp(p.sostienen | 0, 8, 16), nCo = clamp(p.corren | 0, 2, 6);
        const frenoIdx = [0, Math.floor(nS / 2), nS - 1];
        const sost = [];
        for (let i = 0; i < nS; i++) {
          const f = nS > 1 ? i / (nS - 1) : 0.5, v = -(R + 0.5) + (2 * R + 1.0) * f, borde = Math.abs(v) / (R + 0.5);
          sost.push({ u: -0.55 - 0.75 * (i % 2) - 0.35 * (1 - borde) + 0.1 * hz(i, 20), v: v + (hz(i, 21) - 0.5) * 0.25,
            alto: 1.25 + 0.35 * (1 - borde) + 0.1 * hz(i, 22), atras: 1.6 + 1.6 * hz(i, 23), lado: (hz(i, 24) - 0.5) * 1.6 });
        }
        const cur = { fc: 0, fe: 0, ff: 0, fk: 0, t: 0 };
        const fSost = ctx.flota("persona", nS, { orden: 6, semilla: (p.semilla * 11 + np * 5) % 997, pose: (i) => {
          const e = s3(cur.fe), fr = frenoIdx.indexOf(i) >= 0;
          if (cur.fk > 0.05 && cur.fk < 0.97) return "caminar";
          if (e < 0.12) return { nombre: "empujar", alto: sost[i].alto };
          if (fr && cur.ff > 0.02) return "atender";
          return i % 5 === 2 ? "gesticular" : "de_pie";
        } });
        const fCorre = ctx.flota("persona", nCo, { orden: 6, semilla: (p.semilla * 13 + np * 7) % 991, pose: () => (cur.fc > 0.01 && cur.fc < 0.985 ? "caminar" : "atender") });
        // el público: grupos a la orilla de la cancha (mira de lejos), de pie, hablando; niños más chicos
        const nPub = clamp(p.publico | 0, 0, 200), pub = [];
        for (let i = 0; i < nPub; i++) {
          const zona = hz(i, 40), lado = zona < 0.62 ? 1 : zona < 0.86 ? -1 : 0;
          let u, v;
          if (lado) { u = (lado > 0 ? -26 : 28) + (lado > 0 ? 74 : 28) * hz(i, 41); v = lado * (CV + 4 + 6 * Math.pow(hz(i, 42), 0.7)); }
          else { u = CU1 + 5 + 5 * hz(i, 41); v = -18 + 36 * hz(i, 42); }
          const nino = hz(i, 43) < 0.18, mujer = hz(i, 44) < 0.45;
          pub.push({ u, v, k: nino ? 0.62 + 0.08 * hz(i, 45) : 0.96 + 0.08 * hz(i, 45), mujer, pose: nino ? "de_pie" : ["de_pie", "de_pie", "de_pie", "hablar", "gesticular", "de_pie"][Math.floor(hz(i, 46) * 6)] });
        }
        const pubH = pub.filter((q) => !q.mujer), pubM = pub.filter((q) => q.mujer);
        const fPubH = pubH.length ? ctx.flota("persona", pubH.length, { orden: 6, semilla: (p.semilla * 17 + np) % 983, pose: (i) => pubH[i].pose }) : null;
        const fPubM = pubM.length ? ctx.flota("mujer", pubM.length, { orden: 6, semilla: (p.semilla * 19 + np) % 977, pose: (i) => pubM[i].pose }) : null;

        // los eventos `fase` que mueven esta pieza: antes de que empiecen, su `de`
        const pend = (nombre) => ((ctx.M && ctx.M.eventos) || []).filter((e) => e.tipo === "fase" && e.pieza === p.id && e.nombre === nombre).sort((a, b) => a.t - b.t)[0] || null;
        const s = { id: p.id, p, M, R, H0, LZ, EL0, uFin, mats, matB, mB, mF, geoF, NF, LF, lazo, pitas, geoC, NC, W2, D2, dirL, Y0, hz, cur, sost, frenoIdx,
          fSost, fCorre, pub, pubH, pubM, fPubH, fPubM, nS, nCo, ev: { correr: pend("correr"), elevar: pend("elevar"), frenos: pend("frenos"), caer: pend("caer") },
          ultimo: null };
        MAQ.VUELOBARRILETE.piezas[p.id] = { estado: () => s.ultimo, R, H0 };
        return s;
      });
    },
    en(t, lista, ctx) {
      const { clamp, THREE } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.1 * kb;
        s.matB.uniforms.uBrillo.value = 1 + 0.4 * kb;
        // ---- la fase manda: lo escrito en este cuadro; si su evento aún no empieza, su `de`; si no hay evento, el parámetro
        const lee = (nombre) => {
          if (ctx.faseEscrita && ctx.faseEscrita(s.id, nombre)) return clamp(ctx.fase(s.id, nombre), 0, 1);
          const ev = s.ev[nombre];
          if (ev && t < ev.t) return clamp(+ev.de || 0, 0, 1);
          return clamp(+s.p[nombre] || 0, 0, 1);
        };
        const fc = lee("correr"), fe0 = lee("elevar"), ff = lee("frenos"), fk = lee("caer");
        const fe = ff > 0 || fk > 0 ? Math.max(fe0, 1) : fe0;     // con frenos o cayendo, ya está arriba
        const fcc = fe > 0 ? 1 : fc;     // ya elevándose, la carrera terminó
        Object.assign(s.cur, { fc: fcc, fe, ff, fk, t });
        const M = s.M, R = s.R, e = s3(fe), k = s3(fk), Fr = s3(ff);
        const V = (u, v, h) => { const [x, y] = s.W2(u, v); return new THREE.Vector3(x, s.Y0 + h * M, -y); };
        const Vu = (() => { const [dx, dy] = s.D2(1, 0); return new THREE.Vector3(dx, 0, -dy); })();
        const Vv = (() => { const [dx, dy] = s.D2(0, 1); return new THREE.Vector3(dx, 0, -dy); })();
        const UPv = new THREE.Vector3(0, 1, 0);

        // ---- dónde va el barrilete (u, v, h en metros) y cómo se inclina
        const uR = U_R0 + CARRERA * s3(fcc);              // el último de los que corren (el que ancla el lazo)
        const el = s.EL0 + (EL1 - s.EL0) * e;
        let ku = s.uFin - s.LZ * Math.cos(el), kh = 1 + s.LZ * Math.sin(el), kv = 0;
        if (e <= 0) { ku = 0; kh = s.H0 + 0.25 * s3(fcc); }
        const W = 0.34 * e * (1 - 0.85 * Fr) * (1 - k);
        kv = 1.6 * W * Math.sin(0.8 * t + 0.6) * (1 + 0.3 * Math.sin(2.1 * t));
        let th = TH1 * e, roll = W * (Math.sin(1.3 * t) + 0.5 * Math.sin(2.9 * t + 1)), yaw = 0.5 * W * Math.sin(0.7 * t + 2);
        if (k > 0) {     // cae: baja hasta el campo y queda casi tendido
          const hL = R * Math.sin(10 * Math.PI / 180) + 0.18, kk = k * k * (3 - 2 * k);
          ku = ku + (ATERRIZA[0] - ku) * kk; kv = kv * (1 - kk) + ATERRIZA[1] * kk; kh = kh + (hL - kh) * k * k;
          th = th + (80 * Math.PI / 180 - th) * kk; roll *= 1 - kk; yaw = yaw * (1 - kk) + 0.3 * kk;
        }
        const K = V(ku, kv, kh);
        const N0 = Vu.clone().multiplyScalar(Math.cos(th)).addScaledVector(UPv, Math.sin(th));
        const F0 = Vu.clone().multiplyScalar(-Math.sin(th)).addScaledVector(UPv, Math.cos(th));
        const X0 = new THREE.Vector3().crossVectors(F0, N0);
        const X1 = X0.clone().multiplyScalar(Math.cos(roll)).addScaledVector(F0, Math.sin(roll));
        const Y1 = X0.clone().multiplyScalar(-Math.sin(roll)).addScaledVector(F0, Math.cos(roll));
        const qY = new THREE.Quaternion().setFromAxisAngle(UPv, yaw);
        X1.applyQuaternion(qY); Y1.applyQuaternion(qY); const Z1 = N0.clone().applyQuaternion(qY);
        const m4 = new THREE.Matrix4().makeBasis(X1, Y1, Z1);
        s.mB.position.copy(K); s.mB.quaternion.setFromRotationMatrix(m4);
        s.mF.position.copy(K); s.mF.quaternion.copy(s.mB.quaternion);
        const KL = (lx, ly, lz) => K.clone().addScaledVector(X1, lx * M).addScaledVector(Y1, ly * M).addScaledVector(Z1, lz * M);

        // ---- los flecos: aletean con el viento (más en el aire), los de abajo cuelgan
        {
          const pa = s.geoF.attributes.position.array, aire = 0.35 + 0.65 * e * (1 - k);
          for (let i = 0; i < s.NF; i++) {
            const a = TAU * (i + 0.5) / s.NF, da = TAU / s.NF * 0.42, Rm = R * M, L = s.LF * M;
            const fl = aire * (0.55 * Math.sin(7.3 * t + i * 1.7) + 0.3 * Math.sin(12.1 * t + i * 0.9)) - 0.35 * aire;
            const cuelga = (1 - e) * 0.5 * (1 - Math.sin(a));
            const tip = (aa) => [(Rm + L * Math.cos(fl)) * Math.cos(aa), (Rm + L * Math.cos(fl)) * Math.sin(aa) - cuelga * L, L * Math.sin(fl)];
            const P = [[Rm * Math.cos(a - da), Rm * Math.sin(a - da), 0.003 * Rm], [Rm * Math.cos(a + da), Rm * Math.sin(a + da), 0.003 * Rm], tip(a + da * 0.6), tip(a - da * 0.6)];
            for (let j = 0; j < 4; j++) pa.set(P[j], (i * 4 + j) * 3);
          }
          s.geoF.attributes.position.needsUpdate = true;
        }

        // ---- la gente: dónde está cada uno (puro de las fases)
        const corre = [];
        for (let j = 0; j < s.nCo; j++) corre.push([uR + j * 1.6, (j % 2 ? 0.38 : -0.38)]);
        const lejos = (u, v) => {   // si cae: los de cerca se apartan del lugar donde baja
          if (k <= 0) return [u, v];
          const du = u - ATERRIZA[0], dv = v - ATERRIZA[1], d = Math.hypot(du, dv) || 1, emp = Math.max(0, 8 - d) * 0.9 * s3(fk * 1.4);
          return [u + du / d * emp, v + dv / d * emp];
        };
        const posS = s.sost.map((q, i) => {
          let u = q.u - q.atras * e, v = q.v + q.lado * e;
          const fi = s.frenoIdx.indexOf(i);
          if (fi >= 0) { const tu = 0.4 + 0.6 * (fi % 2), tv = FRENO_V[fi]; u = q.u + (tu - q.u) * e; v = q.v + (tv - q.v) * e; }
          return lejos(u, v);
        });
        s.sost.forEach((q, i) => {
          const [u, v] = posS[i], [x, y] = s.W2(u, v);
          let du = 1, dv = 0;
          if (e > 0.12) { du = ku - u; dv = kv - v; }
          if (k > 0.05 && k < 0.97) { du = u - ATERRIZA[0]; dv = v - ATERRIZA[1]; }
          const n = Math.hypot(du, dv) || 1, [dx, dy] = s.D2(du / n, dv / n);
          s.fSost.poner(i, x, y, dx, dy, 1, 0, k > 0.05 && k < 0.97 ? 1.6 : 0);
        });
        s.fSost.listo();
        corre.forEach(([u, v], j) => {
          const [x, y] = s.W2(u, v), run = fcc > 0.01 && fcc < 0.985, [dx, dy] = s.D2(run ? 1 : -1, 0);
          s.fCorre.poner(j, x, y, dx, dy, 1, 0, run ? 3 : 0);
        });
        s.fCorre.listo();
        const ponPub = (fl, L) => {
          if (!fl) return;
          L.forEach((q, i) => {
            const [x, y] = s.W2(q.u, q.v), du = ku - q.u, dv = kv - q.v, n = Math.hypot(du, dv) || 1, [dx, dy] = s.D2(du / n, dv / n);
            fl.poner(i, x, y, dx, dy, q.k, 0, 0);
          });
          fl.listo();
        };
        ponPub(s.fPubH, s.pubH); ponPub(s.fPubM, s.pubM);

        // ---- las cuerdas: un trazo con comba (floja) o recto (tensa), nunca bajo el suelo; un tubo de `lados` caras
        const suelo = (P) => { const hmin = s.Y0 + 0.03 * M; if (P.y < hmin) P.y = hmin; return P; };
        const tender = (cu, pts, radio) => {
          const pa = cu.geo.attributes.position.array, n = pts.length;
          for (let i = 0; i < n; i++) {
            const A = pts[Math.max(0, i - 1)], B = pts[Math.min(n - 1, i + 1)], T = B.clone().sub(A);
            if (T.lengthSq() < 1e-12) T.set(1, 0, 0); T.normalize();
            let S = new THREE.Vector3().crossVectors(T, UPv); if (S.lengthSq() < 1e-6) S.set(1, 0, 0); S.normalize();
            const Uu = new THREE.Vector3().crossVectors(S, T).normalize();
            for (let kq = 0; kq < cu.lados; kq++) {
              const a = TAU * kq / cu.lados, P = pts[i].clone().addScaledVector(S, Math.cos(a) * radio).addScaledVector(Uu, Math.sin(a) * radio);
              pa.set([P.x, P.y, P.z], (i * cu.lados + kq) * 3);
            }
          }
          cu.geo.attributes.position.needsUpdate = true;
        };
        const comba = (A, B, n, flojo, ondas, fase) => {
          const L = A.distanceTo(B), out = [];
          const lat = new THREE.Vector3().crossVectors(B.clone().sub(A), UPv); if (lat.lengthSq() < 1e-9) lat.set(1, 0, 0); lat.normalize();
          for (let i = 0; i < n; i++) {
            const f = i / (n - 1), P = A.clone().lerp(B, f);
            P.y -= 4 * f * (1 - f) * flojo * L * 0.5;
            P.addScaledVector(lat, Math.sin(Math.PI * f) * Math.sin(TAU * ondas * f + fase) * flojo * L * 0.06);
            out.push(suelo(P));
          }
          return out;
        };
        // el lazo: del frente del barrilete a la mano del último que corre y por las manos de todos
        {
          const tens = clamp(Math.max(fcc * 1.25, e), 0, 1) * (1 - k);
          const A = KL(0, -0.25 * R, 0.06 * R), manos = corre.map(([u, v]) => V(u - 0.35 * (fcc > 0.01 && fcc < 0.985 ? -1 : 1), v, 1.0));
          const nA = s.lazo.N - (manos.length + 2), pts = comba(A, manos[0], nA, 0.55 * (1 - tens) + 0.012, 1.5, 0.4);
          for (let j = 1; j < manos.length; j++) pts.push(manos[j]);
          const ult = corre[corre.length - 1];
          pts.push(suelo(V(ult[0] + 1.2, ult[1] + 0.3, 0.3))); pts.push(suelo(V(ult[0] + 2.4, ult[1] + 0.8, 0)));
          while (pts.length < s.lazo.N) pts.push(pts[pts.length - 1].clone());
          tender(s.lazo, pts.slice(0, s.lazo.N), 0.035 * M);
        }
        // los frenos: de tres puntos de la orilla a las manos de los tres del grupo; se tensan con «frenos»
        const anclas = [[-0.85 * R, -0.5 * R], [0, -R], [0.85 * R, -0.5 * R]];
        s.frenoIdx.forEach((i, fi) => {
          const [u, v] = posS[i], [lu, lv] = [ku - u, kv - v], n = Math.hypot(lu, lv) || 1;
          const H = V(u + 0.42 * lu / n, v + 0.42 * lv / n, Fr > 0.02 && k < 0.05 ? 1.15 : 0.9);
          const A = KL(anclas[fi][0], anclas[fi][1], -0.02 * R);
          const flojo = (0.5 * (1 - Fr) + 0.01) * (k > 0 ? 1 : 1) + 0.4 * k;
          tender(s.pitas[fi], comba(A, H, s.pitas[fi].N, flojo, 1, fi * 1.3 + 0.3 * Math.sin(1.1 * t + fi)), 0.016 * M);
        });
        // la cola: cuelga de abajo y se va con el viento (hacia −u); ondula de lado y de arriba abajo; en el suelo se tiende
        {
          const pa = s.geoC.attributes.position.array, LC = s.p.largo_cola_m, n = s.NC;
          const aire = e * (1 - k), beta = (80 - 45 * aire) * Math.PI / 180;
          const B = KL(0, -R, -0.03 * R), d = UPv.clone().multiplyScalar(-Math.cos(beta)).addScaledVector(Vu, -Math.sin(beta));
          const A = 0.15 + 0.9 * aire, pts = [];
          for (let i = 0; i < n; i++) {
            const sl = LC * i / (n - 1), f = sl / LC, w = TAU * (sl / 4.2) - 3.1 * t;
            const P = B.clone().addScaledVector(d, sl * M).addScaledVector(Vv, A * Math.pow(f, 0.8) * Math.sin(w) * M).addScaledVector(UPv, 0.35 * aire * f * Math.sin(w * 0.7 + 1) * M);
            pts.push(suelo(P));
          }
          const ancho = 0.16 * M;
          for (let i = 0; i < n; i++) {
            const Pa = pts[Math.max(0, i - 1)], Pb = pts[Math.min(n - 1, i + 1)], T = Pb.clone().sub(Pa); if (T.lengthSq() < 1e-12) T.copy(d); T.normalize();
            let S = new THREE.Vector3().crossVectors(T, UPv); if (S.lengthSq() < 1e-6) S.copy(Vv); S.normalize();
            const tw = TAU * (LC * i / (n - 1)) / 1.4, Tn = new THREE.Vector3().crossVectors(T, S);
            const enS = pts[i].y <= s.Y0 + 0.031 * M ? 0.25 : 1;    // tendida en el suelo, casi plana
            const Sx = S.clone().multiplyScalar(Math.cos(tw * enS)).addScaledVector(Tn, Math.sin(tw * enS) * enS);
            const L1 = pts[i].clone().addScaledVector(Sx, ancho), L2 = pts[i].clone().addScaledVector(Sx, -ancho);
            pa.set([L1.x, Math.max(L1.y, s.Y0 + 0.035 * M), L1.z, L2.x, Math.max(L2.y, s.Y0 + 0.035 * M), L2.z], i * 6);
          }
          s.geoC.attributes.position.needsUpdate = true;
        }
        s.ultimo = { t, fases: { correr: fcc, elevar: fe, frenos: ff, caer: fk }, barrilete: [K.x, -K.z, K.y], inclinacion: th, balanceo: roll };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
