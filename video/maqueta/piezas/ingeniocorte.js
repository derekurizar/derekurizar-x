// Pieza «ingeniocorte» (ficha: ingeniocorte.json; reglas: scripts/maqueta_tipos/ingeniocorte.py): un ingenio azucarero
// GENÉRICO que se abre como juguete, centrado en `lugar` y orientado por `rumbo` (u: hacia el frente; v: a su izquierda).
// Es un esquema: nada de un ingenio real, ni logos, ni cifras, ni el número real de molinos, evaporadores o centrífugas.
//   CERRADO  dos naves de lámina al frente (molienda, calderas) y una larga al fondo (fábrica), con su franja de ventanas;
//            la chimenea con su humo entre las naves; la torre de enfriamiento al costado; el patio de caña con sus montones
//            y camiones con jaula estacionados; la báscula de camiones con su caseta en el camino «entrada».
//   ABIERTO  (abierto → 1, o abrir_desde/abrir_s, o la fase «abrir» que escriba un evento) los techos se levantan y se
//            esfuman y las paredes bajan a media rodilla: queda la estructura y, dentro, la línea de estaciones:
//            báscula → descarga (volteo lateral y mesa alimentadora) → picado (cuchillas que giran) → molinos (masas que
//            giran, agua sobre los que siguen al primero, bandeja de jugo) → bagazo por banda a las calderas (hogar con
//            fuego, domo) → turbina con su generador → clarificador (rastra que gira) y filtro de tambor (cachaza) →
//            evaporadores en fila → tachos → centrífugas (canastas que giran) → elevador y secadora (tambor que gira) →
//            ensacado (tolva, saco que se llena, máquina de coser, banda de sacos y un montón de sacos lisos).
//            Unidas por tubos (jugo, vapor) y bandas. Operarios sin rostro en sus puestos (objeto persona, con pose).
// Lo que se mueve (función pura de t, nada se acumula): el camión con jaula que entra, se pesa, vuelca la caña y sale; la
// caña por la mesa y el conductor; el bagazo por su banda; el azúcar por sus bandas; las masas, cuchillas, rastra, filtro,
// canastas, secadora, acople de la turbina y ventiladores; el agua sobre los molinos; el humo; el saco que se llena y los
// sacos por la banda; la gente con su pose. De noche (ctx.ES.noche) o con `lamparas`, las lámparas de cada estación se
// encienden en el orden de la línea desde `lamparas_desde`; de noche, además, las ventanas y los reflectores del patio.
// CON UN `procesaringenio` ENCIMA MANDA EL EVENTO (m525; A1: quieta entre pasos): la fase «abrir» que él escribe es la
// carcasa (un `cerrar` la baja aunque la pieza traiga `abierto`); cada máquina es de un TRAMO (descarga: la caña del
// conductor · picado: las cuchillas · molinos: las masas y el agua · bagazo: su banda, el fuego y el humo de la chimenea ·
// vapor: el acople de la turbina, los ventiladores y el vapor de la torre · clarificar: la rastra y el filtro ·
// centrifugar: las canastas y su banda · secar: el tambor y el elevador · ensacar: el saco, su chorro y la banda de sacos) y
// avanza con el RELOJ de ese tramo (ctx.cuadro.ingenio[id].marcha[tramo]: los segundos que lleva en marcha; quieta mientras
// su fase es 0, más lenta en marcha suave); el humo, el vapor, el fuego y lo que cae solo se ven con su tramo en marcha; la
// fase «lamparas» enciende sus lámparas en el orden de la línea. El camión del patio y la gente siguen con t (son el
// ambiente, no una máquina de la línea). Sin evento encima todo corre con t, como siempre.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto. «resaltar» la pieza aviva máquinas, tubos y caña.
(function (MAQ) {
  MAQ.PIEZAS.ingeniocorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche || ES.modo === 1, dia = !!ES.dia, TAU = 2 * Math.PI;
      const c = new THREE.Color();
      const arena = tonos.arena ? tonos.arena.clone() : lin(COL.costa);
      // ---- los tonos (todos del estilo)
      const cPiso = tonos.pavimento.clone().lerp(lin(COL.mar), dia ? 0.08 : 0.03).multiplyScalar(dia ? 0.86 : noche ? 1.12 : 0.9);
      const cJunta = cPiso.clone().multiplyScalar(0.74);
      const cPatio = lin(COL.tierra_media).lerp(tonos.pavimento, 0.45).multiplyScalar(dia ? 0.8 : noche ? 0.85 : 0.75);
      const cCamino = tonos.asfalto.clone().lerp(tonos.calle, 0.4);
      const cBloque = tonos.muro.clone().lerp(tonos.pavimento, 0.35).multiplyScalar(noche ? 1.15 : 0.95);
      const cCorte = tonos.pavimento.clone().multiplyScalar(noche ? 1.25 : 0.95);
      const cLamina = tonos.techo.clone().lerp(tonos.pavimento, 0.5).lerp(lin(COL.mar), dia ? 0.12 : 0.04).multiplyScalar(noche ? 1.12 : 1.0);
      const cTecho = tonos.techo.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(noche ? 1.1 : 0.95);
      const cAcero = tonos.linea.clone().lerp(tonos.asfalto, 0.25).lerp(tonos.pavimento, 0.25);
      const cMetal = tonos.asfalto.clone().lerp(tonos.pavimento, 0.45);
      const cOscuro = tonos.linea.clone().lerp(tonos.asfalto, 0.4);
      const cMaqA = dia ? lin(COL.mar).lerp(tonos.linea, 0.42) : tonos.techo.clone().lerp(tonos.muro, 0.3).multiplyScalar(noche ? 1.2 : 1);
      const cMaqB = tonos.bien.clone().lerp(tonos.linea, 0.5).multiplyScalar(noche ? 1.3 : 0.95);
      const cTubo = tonos.pavimento.clone().lerp(tonos.linea, 0.25).multiplyScalar(noche ? 1.15 : 1.05);
      const cTanque = tonos.pavimento.clone().lerp(lin(COL.mar), 0.18).multiplyScalar(noche ? 1.1 : 1.0);
      const cLadrillo = tonos.mal.clone().lerp(tonos.muro, 0.55).multiplyScalar(noche ? 1.0 : 0.85);
      const cCana = tonos.verde.clone().lerp(lin(COL.tierra_alta), 0.55).multiplyScalar(noche ? 0.7 : 0.95);
      const cBagazo = arena.clone().lerp(lin(COL.tierra_alta), 0.35).multiplyScalar(noche ? 0.75 : 1.0);
      const cJugo = lin(COL.tierra_alta).lerp(tonos.verde, 0.35).multiplyScalar(noche ? 0.7 : 0.9);
      // el hilo del color por etapa (m: 3C11): jugo turbio verde-pardo → meladura ámbar → masa ámbar oscura → cristal blanco
      const cTurbio = lin(COL.bien).lerp(lin(COL.tierra_alta), 0.45).lerp(tonos.linea, 0.12).multiplyScalar(noche ? 0.85 : 0.95);
      const cClaro = lin(COL.medio || COL.tierra_media).lerp(lin(COL.bien), 0.25).multiplyScalar(noche ? 0.9 : 1.0);
      const cMiel = lin(COL.medio || COL.tierra_media).lerp(lin(COL.tierra_alta), 0.15).multiplyScalar(noche ? 0.95 : 1.02);
      const cMasa = lin(COL.medio || COL.tierra_media).lerp(lin(COL.tierra_alta), 0.5).multiplyScalar(noche ? 0.75 : 0.8);
      const cCristal = lin(COL.costa).multiplyScalar(noche ? 0.95 : 1.06);
      const cCachaza = lin(COL.tierra_media).lerp(tonos.linea, 0.4).multiplyScalar(0.8);
      const cAzucar = cCristal.clone();
      const cSaco = lin(COL.costa).lerp(tonos.pavimento, 0.35).multiplyScalar(noche ? 0.8 : 1.04);
      const cAgua = lin(COL.mar).lerp(lin(COL.costa), 0.35);
      const cLuz = lin(COL.luz), cFuego = tonos.mal.clone().lerp(cLuz, 0.45);
      const cVidrio = tonos.linea.clone().lerp(lin(COL.mar), 0.25).multiplyScalar(0.7);
      const cHumo = noche ? tonos.secundario.clone().lerp(tonos.techo, 0.5) : lin(COL.costa).lerp(tonos.secundario, 0.45);
      const cVapor = lin(COL.costa).lerp(tonos.pavimento, 0.2).multiplyScalar(noche ? 0.6 : 1.05);
      const geoArr = (g) => g.toNonIndexed().attributes.position.array;
      const oct = geoArr(new THREE.OctahedronGeometry(1, 0)), ico = geoArr(new THREE.IcosahedronGeometry(1, 1));
      const cubo = geoArr(new THREE.BoxGeometry(2, 2, 2));
      const almohada = (() => {
        const a = geoArr(new THREE.SphereGeometry(1, 10, 6)), o = new Float32Array(a.length);
        const pw = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
        for (let i = 0; i < a.length; i += 3) {
          const x = pw(a[i], 0.42), z = pw(a[i + 2], 0.42), m = Math.max(Math.abs(x), Math.abs(z));
          o[i] = x; o[i + 2] = z; o[i + 1] = pw(a[i + 1], 0.75) * (1 - 0.5 * m * m * m);
        }
        return o;
      })();

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const DU = [ux, 0, -uy], DV = [-uy, 0, -ux];
        const vDU = new THREE.Vector3(...DU), vDV = new THREE.Vector3(...DV), vUP = new THREE.Vector3(0, 1, 0);
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- primitivas con la luz horneada (las de beneficioseco)
        const cara = (acc, P, col, ref, f = 1) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * f, q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const plano = (acc, P, col) => {      // un cuadro sin sombrear (ventana encendida, foco, fuego)
          const q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r, col.g, col.b); }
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
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m, k === 0 ? 1 : (k % 2 ? 0.97 : 1.02));
          });
        };
        const cj = (acc, u0, u1, v0, v1, h0, h1, col, op) => caja(acc, E, u0, u1, v0, v1, h0, h1, col, op);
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
        // cilindro vertical (u, v) de h0 a h1, radio rr; r1 = radio arriba (cono truncado); tapa = color de la tapa de arriba
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa, r1) => {
          const C = E(u, v, (h0 + h1) / 2), rb = r1 === undefined ? rr : r1;
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rb * Math.cos(a1), v + rb * Math.sin(a1), h1), E(u + rb * Math.cos(a0), v + rb * Math.sin(a0), h1)];
            cara(acc, P, typeof col === "function" ? col(i) : col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - C[j]));
            if (tapa) { const T0 = E(u, v, h1); cara(acc, [P[3], P[2], T0, T0], tapa, [0, 1, 0]); }
          }
        };
        // un domo (casquete) sobre un cilindro: anillos que cierran
        const domo = (acc, u, v, h, rr, alto, seg, col) => {
          const n = 4;
          for (let k = 0; k < n; k++) {
            const a0 = (k / n) * Math.PI / 2, a1 = ((k + 1) / n) * Math.PI / 2;
            cil(acc, u, v, h + alto * Math.sin(a0), h + alto * Math.sin(a1), rr * Math.cos(a0), seg, col.clone().multiplyScalar(1 + 0.04 * k), null, rr * Math.cos(a1) + 1e-4);
          }
        };
        const tubo = (acc, A, B, rr, seg, col, tapas) => {
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]], R = rr * M;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * R);
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1), nm = o((t0 + t1) / 2);
            const P = [[A[0] + va[0], A[1] + va[1], A[2] + va[2]], [A[0] + vb[0], A[1] + vb[1], A[2] + vb[2]],
              [B[0] + vb[0], B[1] + vb[1], B[2] + vb[2]], [B[0] + va[0], B[1] + va[1], B[2] + va[2]]];
            cara(acc, P, typeof col === "function" ? col(i) : col, nm);
            if (tapas) { cara(acc, [P[0], P[1], A, A], tapas, a.map((x) => -x)); cara(acc, [P[3], P[2], B, B], tapas, a); }
          }
        };
        const barra = (acc, A, B, rr, col) => tubo(acc, A, B, rr, 4, col);
        // una línea de tubería por puntos (u, v, h) con sus codos y soportes al piso cada tanto
        const linea = (acc, pts, rr, col, soportes) => {
          for (let i = 1; i < pts.length; i++) tubo(acc, E(...pts[i - 1]), E(...pts[i]), rr, 10, col);
          for (let i = 1; i < pts.length - 1; i++) gema(acc, ico, E(...pts[i]), rr * 1.25, rr * 1.25, rr * 1.25, 0, col, 0.2);
          if (soportes) for (let i = 1; i < pts.length; i++) {
            const A = pts[i - 1], B = pts[i], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
            if (Math.abs(B[2] - A[2]) > 0.2 || L < 3) continue;
            for (let s = 2.5; s < L - 1; s += 4) { const u = A[0] + (B[0] - A[0]) * s / L, v = A[1] + (B[1] - A[1]) * s / L; barra(acc, E(u, v, 0.12), E(u, v, A[2] - rr), 0.05, cOscuro); }
          }
        };
        // una banda transportadora inclinada de A a B (u, v, h): la cinta, los costados y las patas
        const banda = (acc, A, B, ancho, col) => {
          const [ua, va, ha] = A, [ub, vb, hb] = B, l = Math.hypot(ub - ua, vb - va) || 1, nu = -(vb - va) / l * ancho / 2, nv = (ub - ua) / l * ancho / 2;
          cara(acc, [E(ua - nu, va - nv, ha), E(ua + nu, va + nv, ha), E(ub + nu, vb + nv, hb), E(ub - nu, vb - nv, hb)], cOscuro, [0, 1, 0]);
          for (const s of [-1, 1]) {
            cara(acc, [E(ua + s * nu * 1.1, va + s * nv * 1.1, ha - 0.15), E(ub + s * nu * 1.1, vb + s * nv * 1.1, hb - 0.15), E(ub + s * nu * 1.1, vb + s * nv * 1.1, hb + 0.12), E(ua + s * nu * 1.1, va + s * nv * 1.1, ha + 0.12)], col, [s * nu, 0, s * nv]);
            const n = Math.max(1, Math.round(l / 2.5));
            for (let k = 0; k <= n; k++) { const f = k / n, u = ua + (ub - ua) * f + s * nu, v = va + (vb - va) * f + s * nv, h = ha + (hb - ha) * f; if (h > 0.4) barra(acc, E(u, v, 0.12), E(u, v, h - 0.15), 0.04, cOscuro); }
          }
        };
        // la capa de lo que lleva una banda (el cristal): una franja encima de la cinta
        const lecho = (acc, A, B, ancho, col) => {
          const [ua, va, ha] = A, [ub, vb, hb] = B, l = Math.hypot(ub - ua, vb - va) || 1, nu = -(vb - va) / l * ancho / 2, nv = (ub - ua) / l * ancho / 2;
          cara(acc, [E(ua - nu, va - nv, ha + 0.05), E(ua + nu, va + nv, ha + 0.05), E(ub + nu, vb + nv, hb + 0.05), E(ub - nu, vb - nv, hb + 0.05)], col, [0, 1, 0]);
        };
        const geoLocal = (acc, P) => { const g = malla.geometria(acc); g.translate(-P[0], -P[1], -P[2]); return g; };
        const enEscena = (geo, mat, orden) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const matGiro = malla.material(), GIROS = [];
        let TR = null;          // el tramo del proceso al que pertenece lo que gira (m525): lo fija cada estación antes de armarlo
        const giro = (P, eje, w, armarlo) => { const acc = malla.nueva(); armarlo(acc); const m = enEscena(geoLocal(acc, P), matGiro, 5); GIROS.push({ m, P, eje, w, tr: TR }); return m; };

        const H0 = 0.12, EP = 0.2, HZ = 1.0;
        const piso = malla.nueva(), juntas = malla.nueva(), solido = malla.nueva(), maq = malla.nueva(), tubos = malla.nueva();
        const cana = malla.nueva(), sacos = malla.nueva(), suelo = malla.nueva();

        // ================= el suelo: el patio de fábrica (concreto con juntas), el patio de caña (tierra), el camino
        losa(piso, -12, 12, -20, 20, H0, 1.5, 1.5, (u, v, k) => c.copy(cPiso).multiplyScalar(0.9 + 0.12 * ruido(u, v, 7, 11) + 0.04 * ruido(u, v, 1.8, 12) + 0.02 * hz(k, 13)).clone());
        cj(solido, -12, 12, -20, 20, 0, H0, cCorte, { sinTope: true });
        for (let u = -9; u < 12; u += 3) losa(juntas, u - 0.025, u + 0.025, -20, 20, H0 + 0.004, 0.05, 40, () => cJunta);
        for (let v = -18; v < 20; v += 3) losa(juntas, -12, 12, v - 0.025, v + 0.025, H0 + 0.004, 24, 0.05, () => cJunta);
        losa(suelo, -12, 12, -37, -20, 0.05, 1.5, 1.5, (u, v, k) => c.copy(cPatio).multiplyScalar(0.85 + 0.22 * ruido(u, v, 5, 14) + 0.06 * hz(k, 15)).clone());
        cj(solido, -12, 12, -37, -20, 0, 0.05, cPatio.clone().multiplyScalar(0.8), { sinTope: true });
        losa(suelo, 12, 31, -30.6, -25.4, 0.04, 1.5, 1.3, (u, v, k) => c.copy(cCamino).multiplyScalar(0.9 + 0.1 * ruido(u, v, 4, 16)).clone());
        cj(solido, 12, 31, -30.6, -25.4, 0, 0.04, cCamino.clone().multiplyScalar(0.8), { sinTope: true });
        for (let u = 13; u < 30.5; u += 2.4) losa(juntas, u, u + 1.2, -28.08, -27.92, 0.046, 1.2, 0.16, () => cLuz.clone().multiplyScalar(0.55).lerp(cCamino, 0.4));

        // ================= las naves: paredes (bajan al abrir) y techos (se levantan al abrir); la estructura se queda
        const NAVES = [
          { u0: 1.5, u1: 10, v0: -17, v1: 1.5, hw: 8.5 },   // molienda
          { u0: 1.5, u1: 10, v0: 4, v1: 18, hw: 8.8 },      // calderas y turbina
          { u0: -10, u1: -1.5, v0: -19, v1: 18, hw: 9.6, fondo: true },   // fábrica
        ];
        const HC = 0.75;
        const naves = NAVES.map((N, kn) => {
          const paredes = malla.nueva(), techo = malla.nueva();
          const uc = (N.u0 + N.u1) / 2, vc = (N.v0 + N.v1) / 2;
          const muro = (acc, ua, va, ub, vb, nu, nv, hTop) => {
            const L = Math.hypot(ub - ua, vb - va), tu = (ub - ua) / L, tv = (vb - va) / L;
            const T = (s, d, h) => E(ua + tu * s - nu * d, va + tv * s - nv * d, h);
            const O = E(ua, va, 0), O2 = E(ua + nu, va + nv, 0), fuera = [O2[0] - O[0], 0, O2[2] - O[2]], dentro = fuera.map((x) => -x);
            caja(acc, T, 0, L, 0, EP, H0, HZ, cBloque, { tope: cCorte });
            for (let h = H0 + 0.2; h < HZ - 0.05; h += 0.2) cara(acc, [T(0, -0.006, h - 0.012), T(L, -0.006, h - 0.012), T(L, -0.006, h + 0.012), T(0, -0.006, h + 0.012)], cBloque.clone().multiplyScalar(0.75), fuera);
            const PASO = 0.32;
            for (let s = 0, k = 0; s < L - 0.01; s += PASO, k++) {
              const b = Math.min(L, s + PASO), cresta = k % 2 === 0, d = cresta ? 0.02 : 0.07;
              const tono = cLamina.clone().multiplyScalar((cresta ? 1.07 : 0.86) * (0.94 + 0.1 * ruido(s + kn * 40, ua + va, 4, 17)));
              cara(acc, [T(s, d, HZ), T(b, d, HZ), T(b, d, hTop), T(s, d, hTop)], tono, fuera);
              cara(acc, [T(s, EP - 0.03, HZ), T(b, EP - 0.03, HZ), T(b, EP - 0.03, hTop), T(s, EP - 0.03, hTop)], tono.clone().multiplyScalar(0.78), dentro);
            }
            caja(acc, T, 0, L, -0.05, EP + 0.05, hTop - 0.12, hTop, cAcero);
            caja(acc, T, 0, L, -0.06, 0.04, HZ - 0.02, HZ + 0.06, cAcero);
            // la franja de ventanas (de noche, encendidas)
            const hv0 = hTop - 2.5, hv1 = hTop - 1.4, cv = noche ? cLuz.clone().multiplyScalar(0.85) : cVidrio;
            for (let s = 1.6; s < L - 2.2; s += 3.0) {
              plano(acc, [T(s, -0.03, hv0), T(s + 1.8, -0.03, hv0), T(s + 1.8, -0.03, hv1), T(s, -0.03, hv1)], cv);
              caja(acc, T, s - 0.06, s + 1.86, -0.08, 0.0, hv0 - 0.08, hv0, cAcero);
            }
          };
          // el frente (u1), los costados (v0, v1) y el fondo (u0): el fondo de la fábrica queda entero (telón)
          muro(paredes, N.u1, N.v0, N.u1, N.v1, 1, 0, N.hw);
          muro(paredes, N.u0, N.v0, N.u1, N.v0, 0, -1, N.hw);
          muro(paredes, N.u1, N.v1, N.u0, N.v1, 0, 1, N.hw);
          muro(N.fondo ? solido : paredes, N.u0, N.v1, N.u0, N.v0, -1, 0, N.hw);
          // la estructura: columnas cada ≈ 4.5 m en los cuatro lados y la viga perimetral arriba
          //   (abierta y con la cámara cerca, la estructura baja con las paredes para que se vean las máquinas; la línea del
          //   fondo de la fábrica, pegada a su muro, se queda: no tapa nada)
          const est = malla.nueva(), nv = Math.max(2, Math.round((N.v1 - N.v0) / 4.5));
          for (let i = 0; i <= nv; i++) {
            const v = N.v0 + (N.v1 - N.v0) * i / nv;
            for (const u of [N.u0 + 0.3, N.u1 - 0.3]) { const a = N.fondo && u < N.u1 - 1 ? solido : est; cj(a, u - 0.13, u + 0.13, v - 0.1, v + 0.1, H0, N.hw, cAcero); cj(solido, u - 0.25, u + 0.25, v - 0.25, v + 0.25, H0, H0 + 0.05, cOscuro); }
          }
          for (const u of [N.u0 + 0.3, N.u1 - 0.3]) cj(N.fondo && u < N.u1 - 1 ? solido : est, u - 0.16, u + 0.16, N.v0, N.v1, N.hw - 0.4, N.hw, cAcero);
          for (const v of [N.v0 + 0.1, N.v1 - 0.1]) cj(est, N.u0, N.u1, v - 0.12, v + 0.12, N.hw - 0.4, N.hw, cAcero);
          // el techo de dos aguas (cumbrera a lo largo de v), lámina acanalada arriba, más oscura abajo, y sus hastiales
          const ua = N.u0 - 0.5, ub = N.u1 + 0.5, hc = N.hw + 0.16 * (ub - ua) / 2, PT = 0.36;
          for (let v = N.v0 - 0.5, k = 0; v < N.v1 + 0.5 - 0.01; v += PT, k++) {
            const b = Math.min(N.v1 + 0.5, v + PT), sube = k % 2 ? 0 : 0.04, tono = cTecho.clone().multiplyScalar((k % 2 ? 0.88 : 1.06) * (0.95 + 0.08 * ruido(v, kn * 9, 5, 18)));
            for (const [x0, x1] of [[ua, uc], [ub, uc]]) {
              cara(techo, [E(x0, v, N.hw + sube), E(x0, b, N.hw + sube), E(x1, b, hc + sube), E(x1, v, hc + sube)], tono, [0, 1, 0]);
              cara(techo, [E(x0, v, N.hw - 0.05), E(x0, b, N.hw - 0.05), E(x1, b, hc - 0.05), E(x1, v, hc - 0.05)], tono.clone().multiplyScalar(0.55), [0, -1, 0]);
            }
          }
          cj(techo, uc - 0.2, uc + 0.2, N.v0 - 0.5, N.v1 + 0.5, hc + 0.02, hc + 0.18, cAcero);    // la cumbrera
          for (const v of [N.v0, N.v1]) {
            const s = v === N.v0 ? -1 : 1, P = [E(N.u0, v, N.hw), E(N.u1, v, N.hw), E(uc, v, hc - 0.02), E(uc, v, hc - 0.02)];
            cara(techo, P, cLamina.clone().multiplyScalar(0.92), [s * DV[0], 0, s * DV[2]]);
          }
          // un lucernario (linternilla) a lo largo de la cumbrera
          cj(techo, uc - 0.9, uc + 0.9, N.v0 + 1.5, N.v1 - 1.5, hc - 0.1, hc + 0.75, cLamina.clone().multiplyScalar(0.9), { tope: cTecho });
          const P0 = E(uc, vc, H0), PR = E(uc, vc, N.hw);
          const mP = enEscena(geoLocal(paredes, P0), malla.material(), 3), mT = enEscena(geoLocal(techo, PR), malla.material(), 4);
          const mE = enEscena(geoLocal(est, P0), malla.material({ desfase: 1 }), 3);
          return { mP, mT, mE, P0, PR, k: HC / N.hw, kE: (HC + 0.35) / N.hw };
        });

        // ================= la chimenea (entre las naves) y la torre de enfriamiento (al costado)
        const CHU = 0, CHV = 10.5, CHH = 28;
        cj(solido, CHU - 1.6, CHU + 1.6, CHV - 1.6, CHV + 1.6, H0, H0 + 1.2, cBloque, { tope: cCorte });
        cil(solido, CHU, CHV, H0 + 1.2, CHH, 1.25, 20, (i) => cLadrillo.clone().multiplyScalar(0.9 + 0.12 * Math.cos(TAU * i / 20 - r)), null, 0.85);
        for (const h of [6, 12, 18, 24]) { const rr = 1.25 + (0.85 - 1.25) * (h - 1.2) / (CHH - 1.2); cil(solido, CHU, CHV, h, h + 0.3, rr + 0.06, 20, cAcero); }
        cil(solido, CHU, CHV, CHH, CHH + 0.5, 0.95, 20, cOscuro, cOscuro.clone().multiplyScalar(0.4));
        linea(tubos, [[3.0, 7.5, 5.6], [1.2, 7.5, 5.6], [CHU + 0.9, CHV - 0.4, 5.6]], 0.55, cTubo);   // el ducto de humos
        const TEU = 5.5, TEV = 21.8;
        cj(solido, TEU - 3.2, TEU + 3.2, TEV - 1.8, TEV + 1.8, 0, 0.5, cCorte);
        cj(maq, TEU - 3, TEU + 3, TEV - 1.6, TEV + 1.6, 0.5, 4.6, cTanque, { tope: cTanque.clone().multiplyScalar(0.8) });
        for (let s = -2.6; s <= 2.61; s += 0.4) cj(maq, TEU + s - 0.04, TEU + s + 0.04, TEV - 1.66, TEV - 1.6, 0.8, 3.8, cTanque.clone().multiplyScalar(0.8));   // las persianas
        for (const s of [-1.5, 1.5]) cil(maq, TEU + s, TEV, 4.6, 5.6, 1.15, 20, cTanque.clone().multiplyScalar(0.95), null, 1.25);
        TR = "vapor";
        const ventil = [-1.5, 1.5].map((s) => giro(E(TEU + s, TEV, 5.3), vUP, 2.2, (acc) => {
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4; cara(acc, [E(TEU + s, TEV, 5.3), E(TEU + s + 1.05 * Math.cos(a - 0.18), TEV + 1.05 * Math.sin(a - 0.18), 5.3), E(TEU + s + 1.05 * Math.cos(a + 0.18), TEV + 1.05 * Math.sin(a + 0.18), 5.32), E(TEU + s, TEV, 5.32)], cOscuro, [0, 1, 0]); }
        }));
        linea(tubos, [[6.5, 17.6, 1.4], [6.5, 20.1, 1.4]], 0.25, cTubo);

        // ================= los lugares (estaciones) y las lámparas de cada una (se encienden en el orden de la línea)
        const LAMPS = [[12.6, -31.5, 0], [8.8, -21.6, 1], [8.6, -12, 2], [8.8, -4, 3], [8.8, 11, 4], [8.8, 16.6, 5],
          [-3.0, 11.8, 6], [-3.0, 5.0, 7], [-3.0, -1.6, 8], [-3.0, -8.6, 9], [-3.0, -13.6, 10], [-3.0, -16.4, 11]];
        const FOCOS = [];
        for (const [u, v, ord] of LAMPS) {
          const h = ord === 0 ? 4.2 : 6.2;
          barra(solido, E(u, v, H0), E(u, v, h), 0.06, cOscuro);
          barra(solido, E(u, v, h), E(u - 0.7, v, h), 0.04, cOscuro);
          cil(maq, u - 0.7, v, h - 0.32, h, 0.36, 14, cMaqA.clone().multiplyScalar(0.8), cMaqA.clone().multiplyScalar(0.7), 0.1);
          const f = malla.nueva(); cil(f, u - 0.7, v, h - 0.34, h - 0.32, 0.32, 14, cLuz, cLuz, 0.32);
          const mf = malla.poner(f, malla.material(), 5);
          let mm = null;
          if (noche) {
            const mn = malla.nueva(), q = 0, nc = cLuz.clone().multiplyScalar(0.24), R = 3.8, S = 20, hp = ord === 0 ? 0.06 : H0 + 0.015;
            mn.pos.push(...E(u - 0.7, v, hp)); mn.col.push(nc.r, nc.g, nc.b);
            for (let i = 0; i <= S; i++) { const a = TAU * i / S; mn.pos.push(...E(u - 0.7 + R * Math.cos(a), v + R * Math.sin(a), hp)); mn.col.push(0, 0, 0); }
            for (let i = 0; i < S; i++) mn.idx.push(q, q + 1 + i, q + 2 + i);
            mm = malla.poner(mn, malla.material({ aditivo: true, desfase: 4 }), 4);
          }
          FOCOS.push({ mf, mm, ord });
        }
        // los reflectores del patio de caña (de noche)
        const REFL = [];
        for (const [u, v] of [[-11, -21], [11, -36]]) {
          barra(solido, E(u, v, 0.05), E(u, v, 9), 0.09, cOscuro);
          cj(maq, u - 0.5, u + 0.5, v - 0.3, v + 0.3, 8.8, 9.4, cOscuro);
          const f = malla.nueva(); plano(f, [E(u - 0.45, v + (v < -30 ? 0.32 : -0.32), 8.85), E(u + 0.45, v + (v < -30 ? 0.32 : -0.32), 8.85), E(u + 0.45, v + (v < -30 ? 0.32 : -0.32), 9.35), E(u - 0.45, v + (v < -30 ? 0.32 : -0.32), 9.35)], cLuz);
          REFL.push(malla.poner(f, malla.material(), 5));
          if (noche) {
            const mn = malla.nueva(), nc = cLuz.clone().multiplyScalar(0.16), R = 9, S = 24, cu = u * 0.55, cv = v + (v < -30 ? 6 : -6);
            mn.pos.push(...E(cu, cv, 0.08)); mn.col.push(nc.r, nc.g, nc.b);
            for (let i = 0; i <= S; i++) { const a = TAU * i / S; mn.pos.push(...E(cu + R * Math.cos(a), cv + R * 0.7 * Math.sin(a), 0.08)); mn.col.push(0, 0, 0); }
            for (let i = 0; i < S; i++) mn.idx.push(0, 1 + i, 2 + i);
            malla.poner(mn, malla.material({ aditivo: true, desfase: 4 }), 4);
          }
        }

        // ================= BÁSCULA: la plataforma en el camino, su caseta con ventana y la barrera
        const BU0 = 14, BU1 = 26;
        cj(solido, BU0, BU1, -29.6, -26.4, 0.04, 0.2, cMetal, { tope: cMetal.clone().multiplyScalar(1.15) });
        for (let u = BU0 + 1; u < BU1; u += 1) cj(juntas, u - 0.03, u + 0.03, -29.5, -26.5, 0.2, 0.215, cOscuro);
        for (const v of [-29.75, -26.25]) cj(solido, BU0, BU1, v - 0.12, v + 0.12, 0.04, 0.3, cMaqB);
        cj(solido, 11.4, 14, -33, -30.2, 0.04, 0.3, cCorte);
        cj(maq, 11.6, 13.8, -32.8, -30.6, 0.3, 2.9, cBloque, { tope: cLamina });
        cj(maq, 11.3, 14.1, -33.1, -30.3, 2.9, 3.05, cAcero);
        plano(maq, [E(12.0, -30.58, 1.3), E(13.4, -30.58, 1.3), E(13.4, -30.58, 2.3), E(12.0, -30.58, 2.3)], noche ? cLuz.clone().multiplyScalar(0.9) : cVidrio);
        plano(maq, [E(13.82, -32.4, 1.3), E(13.82, -31.0, 1.3), E(13.82, -31.0, 2.3), E(13.82, -32.4, 2.3)], noche ? cLuz.clone().multiplyScalar(0.9) : cVidrio);
        barra(solido, E(27.2, -31, 0.04), E(27.2, -31, 1.1), 0.1, cOscuro);
        barra(solido, E(27.2, -31, 1.05), E(27.2, -25.8, 1.05), 0.06, cLuz.clone().lerp(tonos.mal, 0.5));

        // ================= PATIO DE CAÑA: montones de caña (palos), camiones con jaula estacionados
        const NC = Math.round(2 + 3 * clamp(p.patio_cana, 0, 1));
        const palo = (acc, P, largo, rot, k) => gema(acc, cubo, P, largo / 2, 0.035, 0.035, rot, cCana.clone().multiplyScalar(0.8 + 0.35 * hz(k, 41)), 0.3);
        const montones = [[-8.5, -32.5, 3.2], [-3.5, -33.5, 2.8], [-9.5, -26.5, 2.6], [0.8, -34, 2.4], [-5, -28, 2.2]].slice(0, NC);
        montones.forEach(([mu, mv, R], km) => {
          const alto = 1.0 + 0.9 * R / 3, a0 = hz(km, 42) * Math.PI;
          // el cuerpo del montón (un domo bajo, grumoso) y palos encima, casi paralelos
          for (let i = 0; i < 3; i++) gema(cana, ico, E(mu + (hz(km * 5 + i, 43) - 0.5) * R * 0.6, mv + (hz(km * 5 + i, 44) - 0.5) * R * 0.6, 0.05), R * (0.75 + 0.2 * hz(i, 45)), alto * (0.8 + 0.3 * hz(i + km, 46)), R * 0.55, a0, cCana.clone().multiplyScalar(0.72), 0.25);
          for (let i = 0; i < 70; i++) {
            const a = hz(km * 97 + i, 47) * TAU, rr = R * 0.95 * Math.sqrt(hz(km * 97 + i, 48)), hh = 0.05 + alto * Math.sqrt(Math.max(0, 1 - (rr / R) * (rr / R))) * 0.92;
            palo(cana, E(mu + rr * Math.cos(a), mv + rr * Math.sin(a) * 0.6, hh), 1.6 + 0.8 * hz(i, 49), -r + a0 + (hz(i, 50) - 0.5) * 0.5, km * 97 + i);
          }
        });

        // ================= el camión con jaula (cabezal + jaula): se arma en su marco local (x adelante, z a su derecha)
        const mkCamion = (cargado) => {
          const L = (x, z, y) => [x * M, y * M, z * M];
          const cuerpo = malla.nueva(), jaula = malla.nueva();
          const bx = (acc, x0, x1, z0, z1, y0, y1, col, op) => caja(acc, (a, b, cc) => L(a, b, cc), x0, x1, z0, z1, y0, y1, col, op);
          const cCab = tonos.vehiculos && tonos.vehiculos[2] ? tonos.vehiculos[2].clone() : tonos.secundario.clone();
          // el chasis, la cabina (con su parabrisas), las llantas
          bx(cuerpo, -7.5, 5.6, -0.5, 0.5, 0.65, 1.0, cOscuro);
          bx(cuerpo, 3.2, 5.6, -1.2, 1.2, 1.0, 3.1, cCab.clone().multiplyScalar(0.95), { tope: cCab.clone().multiplyScalar(1.1) });
          bx(cuerpo, 4.6, 5.8, -1.15, 1.15, 0.9, 1.9, cCab.clone().multiplyScalar(0.85));
          plano(cuerpo, [L(5.61, -1.0, 2.2), L(5.61, 1.0, 2.2), L(5.61, 1.0, 2.95), L(5.61, -1.0, 2.95)], noche ? cLuz.clone().multiplyScalar(0.6) : cVidrio);
          if (noche) for (const z of [-0.9, 0.9]) plano(cuerpo, [L(5.82, z - 0.18, 1.2), L(5.82, z + 0.18, 1.2), L(5.82, z + 0.18, 1.45), L(5.82, z - 0.18, 1.45)], cLuz);
          barra(cuerpo, L(3.1, -0.9, 1.0), L(3.1, -0.9, 3.6), 0.07, cMetal);       // el escape
          for (const x of [4.6, 1.8, 0.7, -4.6, -5.8]) for (const z of [-1.05, 1.05]) {
            const A = L(x, z - 0.17 * Math.sign(z), 0.5), B = L(x, z + 0.17 * Math.sign(z), 0.5);
            tubo(cuerpo, A, B, 0.5, 12, cOscuro.clone().multiplyScalar(0.7), cMetal);
          }
          // la jaula: plataforma, postes y tablas espaciadas; la caña asoma por arriba
          const J = (acc) => {
            bx(acc, -7.6, 2.9, -1.3, 1.3, 1.0, 1.25, cMadera());
            for (let x = -7.4; x <= 2.81; x += 1.3) for (const z of [-1.25, 1.25]) bx(acc, x - 0.07, x + 0.07, z - 0.07, z + 0.07, 1.25, 3.7, cOscuro);
            for (const y of [1.7, 2.3, 2.9, 3.5]) for (const z of [-1.27, 1.27]) bx(acc, -7.6, 2.9, z - 0.04, z + 0.04, y - 0.09, y + 0.09, cMadera());
            for (const y of [1.7, 2.6, 3.5]) bx(acc, -7.66, -7.54, -1.3, 1.3, y - 0.1, y + 0.1, cMadera());
            if (cargado) {
              bx(acc, -7.5, 2.8, -1.2, 1.2, 1.25, 3.6, cCana.clone().multiplyScalar(0.7), { tope: cCana.clone().multiplyScalar(0.85) });
              for (let i = 0; i < 26; i++) gema(acc, cubo, L(-7.2 + 9.8 * hz(i, 51), -1.0 + 2.0 * hz(i, 52), 3.7), 0.9, 0.04, 0.04, (hz(i, 53) - 0.5) * 0.3, cCana.clone().multiplyScalar(0.8 + 0.3 * hz(i, 54)), 0.3);
            }
          };
          J(jaula);
          return { cuerpo, jaula };
        };
        function cMadera() { return lin(COL.tierra_alta).lerp(lin(COL.tierra_media), 0.55).multiplyScalar(noche ? 0.7 : 0.95); }
        // los estacionados en el patio, cargados, esperando turno
        const NE = Math.round(2 * clamp(p.patio_cana, 0, 1));
        const estacionados = [];
        for (let i = 0; i < NE; i++) {
          const cm = mkCamion(true), g = new THREE.Group();
          g.add(enEscena(malla.geometria(cm.cuerpo), malla.material(), 6)); g.add(enEscena(malla.geometria(cm.jaula), malla.material(), 6));
          g.children.forEach((m) => { scene.remove(m); m.frustumCulled = false; });
          const [x, y] = W(5.5 - i * 0.0, -33.2 + i * 3.4), ang = Math.atan2(-uy, -ux);
          g.position.set(x, base0 + 0.05 * M, -y); g.rotation.y = ang; scene.add(g); estacionados.push(g);
        }
        // el que entra: cuerpo y jaula (la jaula vuelca sobre su lado)
        const cmV = mkCamion(true), camion = new THREE.Group(), piv = new THREE.Group();
        const mCuerpo = new THREE.Mesh(malla.geometria(cmV.cuerpo), malla.material()); mCuerpo.frustumCulled = false; mCuerpo.renderOrder = 6;
        camion.add(mCuerpo); camion.add(piv);
        // la ruta (u, v): de la punta del camino a la báscula, al volteo y fuera por el patio
        const RUTA = [[31, -28], [20, -28], [13, -28], [10.5, -27.2], [8.5, -25.6], [5.5, -25.4], [-4, -25.4], [-11.5, -25.4]];
        const RW = RUTA.map(([u, v]) => W(u, v)), RS = [0];
        for (let i = 1; i < RW.length; i++) RS.push(RS[i - 1] + Math.hypot(RW[i][0] - RW[i - 1][0], RW[i][1] - RW[i - 1][1]));
        const sB = RS[1], sV = RS[5], sF = RS[RS.length - 1];
        // de qué lado vuelca: hacia la mesa (v+)
        const hV = [RW[5][0] - RW[4][0], RW[5][1] - RW[4][1]], hl = Math.hypot(...hV) || 1, ang5 = Math.atan2(hV[1], hV[0]);
        const zW = [Math.sin(ang5), -Math.cos(ang5)], sig = Math.sign(zW[0] * -uy + zW[1] * ux) || 1;
        const mJaula = new THREE.Mesh((() => { const g = malla.geometria(cmV.jaula); g.translate(0, -1.0 * M, -sig * 1.3 * M); return g; })(), malla.material());
        mJaula.frustumCulled = false; mJaula.renderOrder = 6; piv.add(mJaula); piv.position.set(0, 1.0 * M, sig * 1.3 * M);
        scene.add(camion);
        // los brazos del volteo (a la derecha del camión parado, del lado contrario a la mesa)
        for (const u of [3.0, 6.5, 10.0]) {
          cj(solido, u - 0.4, u + 0.4, -27.6, -27.0, 0.05, 0.6, cMaqB);
          barra(maq, E(u, -27.3, 0.6), E(u, -26.8, 3.2), 0.12, cMaqB.clone().multiplyScalar(1.1));
        }
        // ================= DESCARGA: la mesa alimentadora (ancha, inclinada) y el conductor que entra a la nave
        const MU = 6;
        for (let k = 0; k < 4; k++) { const v = -24.0 + k * 1.2; for (const u of [2.6, 9.4]) barra(solido, E(u, v, 0.05), E(u, v, 0.95 + k * 0.17), 0.08, cOscuro); }
        { const P = [E(2.4, -24.2, 0.95), E(9.6, -24.2, 0.95), E(9.6, -20.2, 1.6), E(2.4, -20.2, 1.6)]; cara(maq, P, cMetal, [0, 1, 0]);
          for (const u of [2.4, 9.6]) cara(maq, [E(u, -24.2, 0.95), E(u, -20.2, 1.6), E(u, -20.2, 2.4), E(u, -24.2, 1.75)], cMaqA, [u < 6 ? -DU[0] : DU[0], 0, u < 6 ? -DU[2] : DU[2]]);
          for (let v = -24; v < -20.3; v += 0.5) { const h = 0.95 + (v + 24.2) / 4 * 0.65; cj(maq, 2.5, 9.5, v - 0.04, v + 0.04, h, h + 0.06, cOscuro); } }
        for (let i = 0; i < 60; i++) palo(cana, E(2.8 + 6.4 * hz(i, 55), -23.8 + 3.4 * hz(i, 56), 1.05 + (hz(i, 56) * 3.4) / 4 * 0.65 + 0.05 * hz(i, 57)), 1.4, -r + Math.PI / 2 + (hz(i, 58) - 0.5) * 0.6, 300 + i);
        // el embudo de la mesa al conductor y el conductor (con sus costados y patas) que sube al picado y a los molinos
        cara(maq, [E(2.4, -20.2, 1.6), E(9.6, -20.2, 1.6), E(7.1, -18.4, 2.0), E(4.9, -18.4, 2.0)], cMetal.clone().multiplyScalar(0.92), [0, 1, 0]);
        banda(maq, [MU, -18.4, 2.0], [MU, -13.2, 3.4], 2.1, cMaqA);
        banda(maq, [MU, -10.8, 3.5], [MU, -7.4, 3.5], 2.1, cMaqA);

        TR = "picado";
        // ================= PICADO: la campana de las cuchillas sobre el conductor (abierta al frente) y su rotor que gira
        const PU = MU, PV = -12, PH = 4.0;
        cj(maq, PU - 1.6, PU + 1.2, PV - 1.3, PV + 1.3, 5.0, 5.3, cMaqB, { tope: cMaqB.clone().multiplyScalar(1.1) });
        cj(maq, PU - 1.6, PU - 1.3, PV - 1.3, PV + 1.3, 3.0, 5.0, cMaqB.clone().multiplyScalar(0.9));
        for (const s of [-1, 1]) cj(maq, PU - 1.6, PU + 1.2, PV + s * 1.3 - 0.12, PV + s * 1.3 + 0.12, 3.0, 5.0, cMaqB.clone().multiplyScalar(0.95));
        for (const s of [-1, 1]) cj(solido, PU - 1.7, PU + 1.3, PV + s * 1.3 - 0.15, PV + s * 1.3 + 0.15, H0, 3.0, cOscuro);
        cj(maq, PU + 1.3, PU + 2.6, PV - 0.6, PV + 0.6, H0, 1.1, cOscuro);
        tubo(maq, E(PU + 1.4, PV, 1.6), E(PU + 2.6, PV, 1.6), 0.5, 14, cMaqA, cMaqA.clone().multiplyScalar(0.8));   // el motor
        barra(maq, E(PU + 2.0, PV, 1.6), E(PU + 1.2, PV, PH), 0.06, cOscuro);
        giro(E(PU, PV, PH), vDU, 4.5, (acc) => {
          tubo(acc, E(PU - 1.25, PV, PH), E(PU + 1.15, PV, PH), 0.2, 12, cAcero, cOscuro);
          for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) {
            const a = TAU * k / 6 + j * 0.5, u = PU - 1.0 + j * 0.65, ca = Math.cos(a), sa = Math.sin(a);
            cara(acc, [E(u - 0.18, PV + 0.2 * ca, PH + 0.2 * sa), E(u + 0.18, PV + 0.2 * ca, PH + 0.2 * sa), E(u + 0.18, PV + 0.62 * ca, PH + 0.62 * sa), E(u - 0.18, PV + 0.62 * ca, PH + 0.62 * sa)], cLuz.clone().lerp(cMetal, 0.55), [0, -sa, 0]);
          }
        });

        TR = "molinos";
        // ================= MOLINOS: tándem de bastidores con tres masas que giran, la bandeja de jugo, el agua y el mando
        const MOL = [-6.0, -3.5, -1.0], MR = 0.45, MLU = 1.45;
        cj(maq, MU - 1.5, MU + 1.5, -7.2, 0.2, H0, 0.55, cMaqA.clone().multiplyScalar(0.8), { tope: cTurbio });
        MOL.forEach((mv, km) => {
          for (const s of [-1, 1]) {
            const u = MU + s * (MLU + 0.25);
            cj(maq, u - 0.22, u + 0.22, mv - 0.85, mv + 0.85, 0.55, 3.2, cMaqB, { tope: cMaqB.clone().multiplyScalar(1.12) });
            cj(maq, u - 0.26, u + 0.26, mv - 0.95, mv + 0.95, 0.55, 0.8, cOscuro);
            cj(maq, u - 0.26, u + 0.26, mv - 0.35, mv + 0.35, 3.2, 3.55, cMaqB.clone().multiplyScalar(0.9));      // la tapa (cabezote)
            barra(maq, E(u, mv - 0.6, 3.1), E(u, mv - 0.6, 3.75), 0.08, cOscuro); barra(maq, E(u, mv + 0.6, 3.1), E(u, mv + 0.6, 3.75), 0.08, cOscuro);
          }
          // las tres masas (eje a lo largo de u, ranuradas para que el giro se lea); la de arriba gira al revés
          for (const [dv, hh, w] of [[0, 2.45, -1], [-0.56, 1.5, 1], [0.56, 1.5, 1]]) {
            const P = E(MU, mv + dv, hh);
            giro(P, vDU, 1.4 * w, (acc) => {
              tubo(acc, E(MU - MLU, mv + dv, hh), E(MU + MLU, mv + dv, hh), MR, 16, (i) => (i % 2 ? cAcero.clone().multiplyScalar(0.75) : cAcero.clone().multiplyScalar(1.2)), cOscuro);
              tubo(acc, E(MU + MLU, mv + dv, hh), E(MU + MLU + 0.6, mv + dv, hh), 0.14, 8, cOscuro, cOscuro);
            });
          }
          // el mando: una corona dentada al costado (gira con la masa de arriba)
          giro(E(MU + MLU + 0.75, mv, 2.45), vDU, -1.4, (acc) => {
            tubo(acc, E(MU + MLU + 0.65, mv, 2.45), E(MU + MLU + 0.85, mv, 2.45), 0.75, 20, cMaqA, cMaqA.clone().multiplyScalar(1.15));
            for (let k = 0; k < 6; k++) { const a = TAU * k / 6; barra(acc, E(MU + MLU + 0.88, mv, 2.45), E(MU + MLU + 0.88, mv + 0.65 * Math.cos(a), 2.45 + 0.65 * Math.sin(a)), 0.06, cOscuro); }
          });
          if (km < MOL.length - 1) banda(maq, [MU, mv + 0.75, 1.6], [MU, MOL[km + 1] - 0.75, 2.6], 2.0, cMetal);    // el conductor intermedio
        });
        // el motor de la línea y su caja de engranes al lado (u+)
        cj(maq, MU + 2.6, MU + 3.6, -5.2, -2.0, H0, 1.6, cMaqA, { tope: cMaqA.clone().multiplyScalar(1.1) });
        tubo(maq, E(MU + 3.1, -1.8, 1.0), E(MU + 3.1, 0.8, 1.0), 0.55, 16, cMaqB, cMaqB.clone().multiplyScalar(0.8));
        // el tubo del agua sobre los molinos que siguen al primero (gotas que caen: función de t)
        linea(tubos, [[MU, -4.5, 4.3], [MU, 0.6, 4.3], [9.3, 0.6, 4.3], [9.3, 0.6, H0 + 0.1]], 0.1, cAgua.clone().lerp(cTubo, 0.5));

        // ================= el bagazo por su banda a las calderas; el jugo por su tubo al clarificador
        banda(maq, [MU, 0.0, 1.6], [MU, 6.0, 7.0], 1.4, cMaqA);
        linea(tubos, [[MU - 1.6, -2.5, 0.4], [2.2, -2.5, 0.4], [2.2, -2.5, 7.0], [-3.0, -2.5, 7.0], [-3.0, 14.0, 7.0], [-5.0, 14.0, 7.0], [-5.0, 14.0, 4.6]], 0.28, cTurbio, true);
        cil(maq, 2.6, -2.5, H0, 0.9, 0.38, 12, cMaqB, cMaqB.clone().multiplyScalar(0.8));    // la bomba

        // ================= CALDERAS: el cuerpo con su base de ladrillo, el hogar con fuego, el domo arriba, escalera
        const CU = 6, CV = 8.2;
        cj(maq, CU - 3, CU + 3, CV - 2.0, CV + 2.0, H0, 2.0, cLadrillo, { tope: cLadrillo });
        cj(maq, CU - 2.8, CU + 2.8, CV - 1.85, CV + 1.85, 2.0, 6.6, cMaqA.clone().multiplyScalar(0.95), { tope: cMaqA.clone().multiplyScalar(1.1) });
        for (let h = 2.6; h < 6.5; h += 0.9) cj(maq, CU - 2.86, CU + 2.86, CV - 1.9, CV + 1.9, h, h + 0.08, cOscuro);     // los refuerzos
        tubo(maq, E(CU - 2.4, CV, 7.25), E(CU + 2.4, CV, 7.25), 0.62, 18, cTanque, cTanque.clone().multiplyScalar(0.85));  // el domo
        for (const s of [-1.6, 0, 1.6]) barra(maq, E(CU + s, CV, 6.6), E(CU + s, CV, 6.75), 0.25, cTanque);
        const fuego = malla.nueva();
        for (const dv of [-0.9, 0.9]) {
          plano(fuego, [E(CU + 3.02, CV + dv - 0.45, 0.4), E(CU + 3.02, CV + dv + 0.45, 0.4), E(CU + 3.02, CV + dv + 0.45, 1.3), E(CU + 3.02, CV + dv - 0.45, 1.3)], cFuego);
          cj(maq, CU + 3.0, CU + 3.08, CV + dv - 0.55, CV + dv + 0.55, 1.3, 1.4, cOscuro);
        }
        const mFuego = malla.poner(fuego, malla.material(), 5);
        for (let k = 0; k < 9; k++) cj(maq, CU + 3.0, CU + 3.4, CV + 2.05, CV + 2.45, H0 + k * 0.75, H0 + k * 0.75 + 0.06, cAcero);   // la escalera
        for (const s of [CV + 2.05, CV + 2.45]) barra(maq, E(CU + 3.2, s, H0), E(CU + 3.2, s, 6.9), 0.04, cAcero);
        cj(maq, CU - 3, CU + 3.4, CV + 2.0, CV + 2.6, 6.6, 6.7, cAcero);
        // vapor del domo a la turbina; escape de la turbina a los evaporadores (atraviesa por arriba)
        linea(tubos, [[CU - 2.0, CV, 7.6], [4.2, 12.6, 7.6], [4.2, 14.8, 7.6], [4.2, 14.8, 2.6]], 0.2, cTubo);
        linea(tubos, [[3.6, 15.8, 1.8], [2.6, 16.6, 1.8], [2.6, 16.6, 7.8], [-4.2, 16.6, 7.8], [-4.2, 7.4, 7.8], [-5.6, 7.4, 7.8], [-5.6, 7.4, 6.2]], 0.26, cTubo, true);

        TR = "vapor";
        // ================= TURBINA: pedestal, carcasa cónica, acople que gira y el generador
        const TU = 6, TV = 14.8;
        cj(maq, 3.2, 9.2, TV - 1.2, TV + 1.2, H0, 1.2, cCorte, { tope: cCorte.clone().multiplyScalar(1.08) });
        tubo(maq, E(3.6, TV, 2.1), E(5.6, TV, 2.1), 0.85, 18, (i) => cMaqA.clone().multiplyScalar(0.92 + 0.12 * Math.cos(TAU * i / 18)), cMaqA.clone().multiplyScalar(0.8));
        tubo(maq, E(3.3, TV, 2.1), E(3.6, TV, 2.1), 0.55, 18, cMaqA.clone().multiplyScalar(0.85), cMaqA.clone().multiplyScalar(0.75));
        cj(maq, 6.5, 8.8, TV - 0.95, TV + 0.95, 1.2, 2.4, cMaqB, { tope: cMaqB });
        tubo(maq, E(6.5, TV, 2.4), E(8.8, TV, 2.4), 0.95, 18, cMaqB.clone().multiplyScalar(1.05), cMaqB.clone().multiplyScalar(0.85));
        for (let u = 6.7; u < 8.7; u += 0.3) tubo(maq, E(u, TV, 2.4), E(u + 0.05, TV, 2.4), 1.0, 18, cMaqB.clone().multiplyScalar(0.8));   // las aletas
        giro(E(6.05, TV, 2.1), vDU, 6, (acc) => {
          tubo(acc, E(5.6, TV, 2.1), E(6.5, TV, 2.1), 0.18, 10, cAcero, cOscuro);
          tubo(acc, E(5.95, TV, 2.1), E(6.15, TV, 2.1), 0.5, 16, cOscuro, cLuz.clone().lerp(cMetal, 0.6));
          for (let k = 0; k < 4; k++) { const a = TAU * k / 4; barra(acc, E(6.16, TV, 2.1), E(6.16, TV + 0.45 * Math.cos(a), 2.1 + 0.45 * Math.sin(a)), 0.05, cLuz.clone().lerp(cMetal, 0.4)); }
        });
        cj(maq, 8.6, 9.6, TV + 1.5, TV + 2.6, H0, 2.0, cMaqA, { tope: cMaqA.clone().multiplyScalar(1.1) });   // el tablero

        TR = "clarificar";
        // ================= CLARIFICADOR: el tanque redondo, su puente y la rastra que gira; el FILTRO de tambor con cachaza
        const KU = -6, KV = 14;
        cil(maq, KU, KV, H0, 4.0, 2.6, 28, (i) => cTanque.clone().multiplyScalar(0.9 + 0.12 * Math.cos(TAU * i / 28 - r)), null);
        cil(maq, KU, KV, 4.0, 4.15, 2.7, 28, cAcero);
        cil(maq, KU, KV, 3.7, 3.72, 2.55, 28, cTurbio.clone().lerp(cClaro, 0.5), cTurbio.clone().lerp(cClaro, 0.5));
        for (let k = 0; k < 8; k++) { const a = TAU * k / 8; barra(maq, E(KU + 2.62 * Math.cos(a), KV + 2.62 * Math.sin(a), H0), E(KU + 2.62 * Math.cos(a), KV + 2.62 * Math.sin(a), 4.0), 0.06, cAcero); }
        cj(maq, KU - 0.25, KU + 0.25, KV - 2.8, KV + 2.8, 4.15, 4.3, cAcero);
        cil(maq, KU, KV, 4.3, 5.1, 0.4, 14, cMaqB, cMaqB.clone().multiplyScalar(0.8));   // el mando
        giro(E(KU, KV, 3.8), vUP, 0.25, (acc) => {
          cj(acc, KU - 2.4, KU + 2.4, KV - 0.08, KV + 0.08, 3.74, 3.9, cOscuro);
          for (let s = -2.2; s <= 2.21; s += 0.55) cj(acc, KU + s - 0.03, KU + s + 0.03, KV - 0.2, KV + 0.2, 3.74, 3.86, cMaqA);
        });
        const FU = -6, FV = 9.6;
        cj(maq, FU - 1.9, FU + 1.9, FV - 1.0, FV + 1.0, H0, 1.3, cMaqA, { tope: cTurbio.clone().multiplyScalar(0.9) });
        giro(E(FU, FV, 1.75), vDU, 0.35, (acc) => {
          tubo(acc, E(FU - 1.7, FV, 1.75), E(FU + 1.7, FV, 1.75), 0.9, 20, (i) => (i % 2 ? cCachaza : cCachaza.clone().multiplyScalar(1.25)), cMetal);
        });
        cj(maq, FU + 1.9, FU + 2.2, FV - 1.0, FV + 1.0, H0, 2.8, cMaqB);
        banda(maq, [FU + 0.6, FV - 1.0, 1.0], [FU + 0.6, FV - 2.6, 0.6], 0.8, cMetal);
        gema(maq, ico, E(FU + 0.6, FV - 3.1, H0), 0.6, 0.35, 0.5, 0, cCachaza, 0.3);
        linea(tubos, [[KU + 1.0, KV - 2.0, 0.8], [FU + 1.0, FV + 1.0, 0.8]], 0.14, cTurbio);
        // el jugo claro del clarificador al primer evaporador (por fuera del filtro)
        linea(tubos, [[-7.9, 12.0, 1.0], [-8.5, 11.6, 1.0], [-8.5, 7.5, 1.0], [-6.75, 7.5, 1.0]], 0.2, cClaro);

        // ================= EVAPORADORES: cuerpos verticales en fila con sus domos, patas y las curvas del vapor entre ellos
        const EVA = [7.5, 5.6, 3.7, 1.8];
        EVA.forEach((ev, k) => {
          for (let j = 0; j < 4; j++) { const a = TAU * j / 4 + 0.6; barra(maq, E(-6 + 0.7 * Math.cos(a), ev + 0.7 * Math.sin(a), H0), E(-6 + 0.7 * Math.cos(a), ev + 0.7 * Math.sin(a), 1.2), 0.07, cOscuro); }
          cil(maq, -6, ev, 1.0, 1.4, 0.3, 14, cTanque, null, 0.78);
          cil(maq, -6, ev, 1.4, 5.0, 0.78, 18, (i) => cTanque.clone().multiplyScalar(0.9 + 0.14 * Math.cos(TAU * i / 18 - r) + 0.02 * k), null);
          for (const h of [2.4, 3.8]) cil(maq, -6, ev, h, h + 0.12, 0.82, 18, cAcero);
          domo(maq, -6, ev, 5.0, 0.78, 0.55, 18, cTanque.clone().multiplyScalar(1.02));
          const cK = cClaro.clone().lerp(cMiel, (k + 1) / EVA.length);    // se concentra efecto por efecto
          cil(maq, -6, ev, 1.45, 2.35, 0.81, 18, (i) => cK.clone().multiplyScalar(0.92 + 0.12 * Math.cos(TAU * i / 18 - r)), null);
          cil(maq, -6, ev, 1.0, 1.4, 0.31, 14, cK, null, 0.79);
          if (k < EVA.length - 1) linea(tubos, [[-6, ev, 5.55], [-6, ev, 6.3], [-6.9, ev - 0.95, 6.3], [-6.9, EVA[k + 1], 2.6], [-6.7, EVA[k + 1], 2.6]], 0.16, cTubo);
        });
        cj(maq, -4.6, -4.3, 1.0, 8.4, 3.0, 3.1, cAcero);    // la pasarela
        for (let v = 1.0; v < 8.5; v += 1.5) barra(maq, E(-4.45, v, H0), E(-4.45, v, 3.0), 0.04, cAcero);
        // la meladura a los tachos
        linea(tubos, [[-6.8, 1.8, 1.2], [-8.6, 1.8, 1.2], [-8.6, -0.6, 1.2], [-8.6, -0.6, 4.6], [-7.1, -0.6, 4.6]], 0.2, cMiel);

        // ================= TACHOS: vasos con fondo cónico sobre patas, domo y su condensador; plataforma con baranda
        for (const tv of [-0.6, -3.3]) {
          for (let j = 0; j < 4; j++) { const a = TAU * j / 4 + 0.78; barra(maq, E(-6 + 1.0 * Math.cos(a), tv + 1.0 * Math.sin(a), H0), E(-6 + 1.0 * Math.cos(a), tv + 1.0 * Math.sin(a), 3.0), 0.08, cOscuro); }
          cil(maq, -6, tv, 1.9, 3.0, 0.25, 18, cMaqA.clone().multiplyScalar(0.92), null, 1.15);
          cil(maq, -6, tv, 3.0, 5.9, 1.15, 20, (i) => cMaqA.clone().multiplyScalar(0.9 + 0.14 * Math.cos(TAU * i / 20 - r)), null);
          domo(maq, -6, tv, 5.9, 1.15, 0.7, 20, cMaqA.clone().multiplyScalar(1.05));
          cil(maq, -6, tv, 1.88, 3.0, 0.27, 18, cMasa, null, 1.17);    // el fondo cónico con la masa
          cil(maq, -6, tv, 3.0, 4.3, 1.17, 20, (i) => cMiel.clone().lerp(cMasa, 0.5).multiplyScalar(0.92 + 0.12 * Math.cos(TAU * i / 20 - r)), null);
          linea(tubos, [[-6, tv, 6.6], [-6, tv, 7.4], [-8.7, tv, 7.4]], 0.22, cTubo);
          cil(maq, -8.7, tv, 3.2, 8.2, 0.32, 12, cTanque, cTanque.clone().multiplyScalar(0.85));
          barra(maq, E(-6, tv, 1.9), E(-6, tv, 1.3), 0.12, cOscuro);
        }
        cj(maq, -4.8, -4.2, -4.8, 0.9, 3.0, 3.1, cAcero);
        for (let v = -4.8; v < 1.0; v += 1.9) barra(maq, E(-4.5, v, H0), E(-4.5, v, 3.9), 0.04, cAcero);
        barra(maq, E(-4.2, -4.8, 3.9), E(-4.2, 0.9, 3.9), 0.035, cAcero);
        linea(tubos, [[-6, -3.3, 1.3], [-6, -5.0, 1.3], [-7.6, -5.0, 2.6]], 0.2, cMasa);

        TR = "centrifugar";
        // ================= CENTRÍFUGAS: la plataforma, el malaxador detrás, las carcasas con su canasta perforada que gira
        cj(maq, -8.4, -4.4, -10.1, -5.4, 1.75, 1.9, cAcero, { tope: cMetal.clone().multiplyScalar(1.1) });
        for (const [u, v] of [[-8.3, -10], [-4.5, -10], [-8.3, -5.5], [-4.5, -5.5]]) barra(maq, E(u, v, H0), E(u, v, 1.75), 0.08, cOscuro);
        tubo(maq, E(-8.0, -5.4, 2.6), E(-8.0, -10.1, 2.6), 0.55, 16, cMasa.clone().lerp(cMaqB, 0.25), cMasa.clone().multiplyScalar(0.8));    // el malaxador
        const CEN = [-6.3, -7.75, -9.2];
        CEN.forEach((cv, k) => {
          cil(maq, -6, cv, 1.9, 2.9, 0.62, 20, (i) => cMaqA.clone().multiplyScalar(0.9 + 0.14 * Math.cos(TAU * i / 20 - r)), null);
          cil(maq, -6, cv, 2.9, 2.98, 0.66, 20, cAcero);
          cil(maq, -6, cv, 1.0, 1.9, 0.3, 14, cMetal, null, 0.45);
          cj(maq, -6.75, -5.25, cv - 0.08, cv + 0.08, 3.5, 3.62, cAcero);
          cil(maq, -6, cv, 3.62, 4.3, 0.28, 12, cMaqB, cMaqB.clone().multiplyScalar(0.8));
          barra(maq, E(-6, cv, 3.5), E(-6, cv, 2.5), 0.04, cOscuro);
          barra(maq, E(-7.45, cv, 2.6), E(-6.4, cv, 2.9), 0.07, cMetal);
          giro(E(-6, cv, 2.4), vUP, 3.2 + 0.4 * k, (acc) => {
            cil(acc, -6, cv, 1.95, 2.85, 0.5, 18, (i) => (i % 2 ? cAcero.clone().multiplyScalar(0.7) : cAcero.clone().multiplyScalar(1.15)), null);
            cil(acc, -6, cv, 2.0, 2.02, 0.48, 18, cAzucar, cAzucar);
            for (let j = 0; j < 3; j++) { const a = TAU * j / 3; barra(acc, E(-6, cv, 2.88), E(-6 + 0.5 * Math.cos(a), cv + 0.5 * Math.sin(a), 2.88), 0.03, cOscuro); }
          });
        });
        banda(maq, [-6, -5.6, 1.0], [-6, -10.4, 1.0], 0.8, cMetal);
        lecho(maq, [-6, -5.7, 1.0], [-6, -10.3, 1.0], 0.55, cCristal);

        TR = "secar";
        // ================= ELEVADOR y SECADORA: el elevador de cangilones, el tambor que gira sobre sus rodillos, el aire
        cj(maq, -6.4, -5.6, -11.1, -10.5, H0, 4.6, cMaqB, { tope: cMaqB.clone().multiplyScalar(1.1) });
        cj(maq, -6.5, -5.5, -11.2, -10.4, 4.6, 5.1, cMaqB.clone().multiplyScalar(0.9));
        barra(maq, E(-6, -10.9, 4.9), E(-6, -11.5, 3.1), 0.12, cMetal);
        for (const sv of [-11.8, -14.2]) {
          cj(solido, -7.3, -4.7, sv - 0.3, sv + 0.3, H0, 0.9, cOscuro);
          for (const su of [-6.75, -5.25]) tubo(maq, E(su, sv - 0.2, 0.95), E(su, sv + 0.2, 0.95), 0.25, 12, cAcero, cOscuro);
        }
        giro(E(-6, -13.0, 2.15), vDV, 0.5, (acc) => {
          tubo(acc, E(-6, -11.4, 2.15), E(-6, -14.6, 2.15), 1.0, 20, (i) => cMaqA.clone().multiplyScalar(i % 4 === 0 ? 0.75 : 0.95 + 0.12 * Math.cos(TAU * i / 20)), cMaqA.clone().multiplyScalar(0.8));
          for (const sv of [-11.8, -14.2]) tubo(acc, E(-6, sv - 0.16, 2.15), E(-6, sv + 0.16, 2.15), 1.12, 20, cOscuro, null);
        });
        cj(maq, -8.6, -7.6, -14.6, -12.6, H0, 2.2, cMaqB);   // el calentador de aire
        linea(tubos, [[-8.1, -13.6, 2.2], [-8.1, -13.6, 3.6], [-6, -14.9, 3.6], [-6, -14.9, 2.4]], 0.3, cTubo);
        barra(maq, E(-6, -11.2, 3.6), E(-6, -10.9, 5.8), 0.25, cMetal);    // el escape del aire

        // ================= ENSACADO: la tolva, la boca sobre el saco abierto en su báscula, la máquina de coser, la banda
        const EU = -6.4, EV = -16.6;
        banda(maq, [-6, -14.7, 0.9], [-6.3, -16.0, 3.4], 0.7, cMaqA);
        lecho(maq, [-6, -14.75, 0.9], [-6.3, -15.95, 3.4], 0.45, cCristal);
        for (const sv of [-11.3, -14.7]) tubo(maq, E(-6, sv, 2.15), E(-6, sv + (sv < -13 ? -0.04 : 0.04), 2.15), 0.78, 20, cCristal, cCristal);   // el cristal en las bocas del tambor
        for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) barra(maq, E(EU + a, EV + b, H0), E(EU + a, EV + b, 3.4), 0.05, cOscuro);
        for (let i = 0; i < 4; i++) {
          const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = q[i], b = q[(i + 1) % 4], h0 = 2.2, h1 = 3.4;
          const P = [E(EU + a[0] * 0.15, EV + a[1] * 0.15, h0), E(EU + b[0] * 0.15, EV + b[1] * 0.15, h0), E(EU + b[0] * 0.7, EV + b[1] * 0.7, h1), E(EU + a[0] * 0.7, EV + a[1] * 0.7, h1)];
          const m = E(EU + (a[0] + b[0]) * 0.5, EV + (a[1] + b[1]) * 0.5, h0), C0 = E(EU, EV, h0);
          cara(maq, P, cMaqA.clone().multiplyScalar(0.95 + 0.05 * i), [m[0] - C0[0], 0.2, m[2] - C0[2]]);
        }
        cil(maq, EU, EV, 3.3, 3.32, 0.62, 4, cAzucar, cAzucar);
        tubo(maq, E(EU, EV, 2.2), E(EU, EV, 1.6), 0.12, 12, cMetal, null);
        cj(solido, EU - 0.5, EU + 0.5, EV - 0.5, EV + 0.5, H0, H0 + 0.18, cMetal, { tope: cMetal.clone().multiplyScalar(1.12) });
        cj(maq, EU - 1.3, EU - 0.9, EV - 0.9, EV - 0.5, 1.2, 1.7, cMaqB);    // el indicador de la báscula
        // el saco abierto y su nivel que sube
        cil(sacos, EU, EV, H0 + 0.18, H0 + 0.95, 0.3, 14, cSaco, null, 0.31);
        const nivelM = malla.nueva(); cil(nivelM, 0, 0, 0, 0.02, 0.29, 14, cAzucar, cAzucar);
        const g0 = E(0, 0, 0), gNivel = malla.geometria(nivelM); gNivel.translate(-g0[0], -g0[1], -g0[2]);
        const matMov = malla.material(), mNivel = enEscena(gNivel, matMov, 6);
        // la máquina de coser en su poste y la banda de sacos cosidos
        barra(maq, E(-5.4, -17.3, H0), E(-5.4, -17.3, 1.4), 0.06, cOscuro);
        cj(maq, -5.6, -5.2, -17.6, -17.0, 1.4, 1.75, cMaqA, { tope: cMaqA.clone().multiplyScalar(1.15) });
        banda(maq, [-5.6, -17.4, 0.55], [-2.4, -17.4, 0.55], 0.7, cMaqB);
        // el montón de sacos lisos (sin tarima, sin marca)
        const sacoAcostado = (acc, P, rot, k) => gema(acc, almohada, P, 0.48, 0.13, 0.28, rot, cSaco.clone().multiplyScalar(0.9 + 0.14 * hz(k, 33)), 0.28);
        for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - (l > 1 ? 1 : 0); i++) for (let j = 0; j < 2; j++) {
          const u = -9.0 + j * 0.62 + (l % 2) * 0.1, v = -18.4 + i * 1.0 + (l % 2) * 0.25;
          sacoAcostado(sacos, E(u, v, H0 + 0.13 + l * 0.24), -r + Math.PI / 2 + (hz(l * 9 + i * 3 + j, 34) - 0.5) * 0.12, l * 20 + i * 3 + j);
        }
        // los sacos que viajan por la banda (geometría de un saco, la posición se calcula de t)
        const gSaco = (() => { const a = malla.nueva(); gema(a, almohada, [0, 0, 0], 0.46, 0.14, 0.27, 0, cSaco, 0.28); return malla.geometria(a); })();
        const sacosBanda = [0, 1, 2].map(() => enEscena(gSaco, matMov, 6));

        // ================= lo que corre: caña, bagazo, azúcar y agua (piezas con su fase fija; la posición, de t)
        const mkGota = (tri, rx, ry, rz, col) => { const a = malla.nueva(); gema(a, tri, [0, 0, 0], rx, ry, rz, 0, col, 0.4); return malla.geometria(a); };
        const gCana = mkGota(cubo, 0.7, 0.07, 0.07, cCana), gBag = mkGota(ico, 0.22, 0.12, 0.2, cBagazo);
        const gAz = mkGota(oct, 0.09, 0.06, 0.09, cAzucar), gAgua = mkGota(oct, 0.05, 0.08, 0.05, cAgua);
        const CORRE = [];
        const corre = (pts, n, per, geo, op = {}) => {
          const W3 = pts.map((q) => q), Ls = [0];
          for (let i = 1; i < W3.length; i++) Ls.push(Ls[i - 1] + Math.hypot(W3[i][0] - W3[i - 1][0], W3[i][1] - W3[i - 1][1], W3[i][2] - W3[i - 1][2]));
          const g = [];
          for (let j = 0; j < n; j++) g.push({ m: enEscena(geo, matMov, 6), f0: j / n + 0.4 * hz(j + CORRE.length * 31, 61) / n, du: (hz(j, 62 + CORRE.length) - 0.5) * (op.ancho || 0.3), rot: hz(j, 64 + CORRE.length) * TAU });
          CORRE.push({ W3, Ls, per, g, cae: !!op.cae, gira: op.gira || 0, tr: op.tr || null });
        };
        corre([[MU, -23.6, 1.15], [MU, -20.2, 1.7], [MU, -18.4, 2.1], [MU, -13.2, 3.5], [MU, -10.8, 3.6], [MU, -7.0, 3.6], [MU, -6.4, 2.9]], 22, 9, gCana, { ancho: 1.2, tr: "descarga" });
        corre([[MU, 0.2, 1.75], [MU, 6.0, 7.15], [MU, 6.6, 6.7]], 14, 5, gBag, { ancho: 0.6, gira: 3, tr: "bagazo" });
        corre([[-6, -5.7, 1.12], [-6, -10.3, 1.12]], 10, 4.5, gAz, { ancho: 0.3, tr: "centrifugar" });
        corre([[-6, -14.8, 1.0], [-6.3, -16.0, 3.5]], 8, 3.5, gAz, { ancho: 0.2, tr: "secar" });
        for (const mv of [MOL[1], MOL[2]]) for (const du of [-0.8, 0, 0.8]) corre([[MU + du, mv, 4.2], [MU + du, mv, 2.95]], 3, 0.7, gAgua, { ancho: 0.15, cae: true, tr: "molinos" });
        corre([[EU, EV, 1.55], [EU, EV, 0.9]], 6, 0.5, gAz, { ancho: 0.06, cae: true, tr: "ensacar" });

        // ================= el humo de la chimenea y el vapor de la torre (bocanadas: suben, crecen y se apagan)
        const gHumo = mkGota(ico, 1, 1, 1, cHumo), gVap = mkGota(ico, 1, 1, 1, cVapor);
        const HUMO = clamp(p.humo, 0, 1), matHumo = malla.material();
        const viento = hz(1, 70) * 0.8 - 0.4;
        const humos = [];
        for (let i = 0; i < 12; i++) humos.push({ m: enEscena(gHumo, matHumo, 7), f: i / 12 + 0.3 * hz(i, 71) / 12, P: E(CHU, CHV, CHH + 0.5), sube: 11, crece: 3.6, r0: 0.9, per: 6.5, dz: hz(i, 72) - 0.5, tr: "bagazo" });
        for (const s of [-1.5, 1.5]) for (let i = 0; i < 5; i++) humos.push({ m: enEscena(gVap, matHumo, 7), f: i / 5 + 0.3 * hz(i + 20, 71) / 5, P: E(TEU + s, TEV, 5.7), sube: 4.5, crece: 1.6, r0: 0.6, per: 4.0, dz: hz(i + 20, 72) - 0.5, tr: "vapor" });

        // ================= la sombra de contacto (rectángulos suaves bajo lo que se asienta)
        const KS = ctx.CFG.sombra_contacto || (dia ? 0.4 : 0.22);
        const so = { pos: [], a: [], idx: [] };
        const sombraRect = (u0, u1, v0, v1, pad, h = H0) => {
          const anillo = (d, al) => [[u0 - d, v0 - d], [u1 + d, v0 - d], [u1 + d, v1 + d], [u0 - d, v1 + d]].map(([u, v]) => ({ P: E(u, v, h + 0.012), a: al }));
          const I = anillo(0, 1), O = anillo(pad, 0), q = so.pos.length / 3;
          for (const x of I.concat(O)) { so.pos.push(...x.P); so.a.push(x.a); }
          so.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; so.idx.push(q + i, q + 4 + i, q + 4 + j, q + i, q + 4 + j, q + j); }
        };
        sombraRect(CU - 3, CU + 3, CV - 2, CV + 2, 0.8); sombraRect(3.2, 9.2, TV - 1.2, TV + 1.2, 0.6);
        sombraRect(MU - 1.5, MU + 1.5, -7.2, 0.2, 0.6); sombraRect(KU - 2.6, KU + 2.6, KV - 2.6, KV + 2.6, 0.8);
        sombraRect(-6.8, -5.2, 1.0, 8.3, 0.6); sombraRect(-7.2, -4.8, -4.5, 0.6, 0.6); sombraRect(-8.4, -4.4, -10.1, -5.4, 0.6);
        sombraRect(-7.1, -4.9, -14.6, -11.4, 0.6); sombraRect(-9.3, -7.9, -18.6, -15.4, 0.4);
        sombraRect(CHU - 1.6, CHU + 1.6, CHV - 1.6, CHV + 1.6, 1.0); sombraRect(TEU - 3.2, TEU + 3.2, TEV - 1.8, TEV + 1.8, 0.9, 0);
        sombraRect(2.4, 9.6, -24.2, -20.2, 0.6, 0.05);
        for (const [mu, mv, R] of montones) sombraRect(mu - R, mu + R, mv - R * 0.6, mv + R * 0.6, 1.0, 0.05);
        const gS = new THREE.BufferGeometry();
        gS.setAttribute("position", new THREE.BufferAttribute(new Float32Array(so.pos), 3));
        gS.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(so.a), 1));
        gS.setIndex(so.idx);
        const mS = new THREE.Mesh(gS, new THREE.ShaderMaterial({ uniforms: { uK: { value: KS * 0.75 } }, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "uniform float uK; varying float vA; void main(){ float a = uK * vA * vA; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }" }));
        mS.frustumCulled = false; mS.renderOrder = 4; scene.add(mS);

        // ================= las mallas fijas
        malla.poner(piso, malla.material({ desfase: 2 }), 2);
        malla.poner(suelo, malla.material({ desfase: 1 }), 2);
        malla.poner(juntas, malla.material({ desfase: 3 }), 3);
        malla.poner(solido, malla.material({ desfase: 1 }), 3);
        const matMaq = malla.material(); malla.poner(maq, matMaq, 5);
        const matTubos = malla.material(); malla.poner(tubos, matTubos, 5);
        const matCana = malla.material(); malla.poner(cana, matCana, 5);
        const matSacos = malla.material(); malla.poner(sacos, matSacos, 5);

        // ================= la gente: sus puestos (u, v, hacia u, hacia v, pose, piso)
        const NP = clamp(p.personas | 0, 0, 10), PG = 1.3;
        const camisas = dia ? [lin(COL.mar).multiplyScalar(0.72), tonos.mal.clone(), tonos.bien.clone(), tonos.secundario.clone()]
          : noche ? [lin(COL.costa), tonos.mal.clone(), tonos.secundario.clone().multiplyScalar(0.85), tonos.bien.clone()]
            : [lin(COL.mar), tonos.mal.clone(), tonos.bien.clone(), tonos.secundario.clone()];
        const c0 = Math.floor(hz(2, 65) * 4);
        const SLOTS = [
          [12.7, -29.9, 0, 1, { nombre: "atender" }, 0.04],                                   // báscula
          [-3.0, -18.4, -1, 0.3, { nombre: "cargar", periodo: 6.5, fase: hz(3, 66) }, H0],    // ensacado: lleva sacos
          [-3.9, -7.75, -1, 0, { nombre: "atender" }, H0],                                    // centrífugas
          [9.6, -4.6, -1, 0, { nombre: "atender" }, H0],                                      // molinos
          [9.8, 7.4, -1, 0, { nombre: "atender" }, H0],                                       // calderas
          [1.5, -27.6, 1, 0.4, { nombre: "de_pie" }, 0.05],                                   // patio de caña
          [-4.6, -16.6, -1, 0, { nombre: "atender" }, H0],                                    // ensacado: cose
          [-3.6, -2.0, -1, 0, { nombre: "atender" }, H0],                                     // tachos
          [9.8, 13.2, -1, 0.3, { nombre: "hablar" }, H0],                                     // turbina
          [-3.4, 12.0, -1, 0, { nombre: "atender" }, H0],                                     // clarificador
        ].slice(0, NP);
        // y, con gente, uno fijo arriba en la plataforma de los tachos (mira el vaso: se lee en los planos de adentro)
        if (NP) SLOTS.push([-4.5, -0.05, -1, 0, { nombre: "atender" }, 3.1]);
        const flP = NP ? ctx.flota("persona", SLOTS.length, { tamano: K * PG, lev: 0, orden: 6, semilla: (p.semilla * 11 + np * 5) % 997,
          color: (i) => camisas[(i + c0) % 4], pose: (i) => SLOTS[i][4] }) : null;
        // los puntos de adentro: a menos de ≈ 30 m de alguno, la cámara está «adentro» (la estructura baja)
        const ADENTRO = [[6, -12], [6, -3.5], [6, 8.2], [6, 14.8], [-6, 14], [-6, 4.6], [-6, -2], [-6, -7.75], [-6, -13], [-6.4, -16.8]].map(([u, v]) => E(u, v, 2.5));

        const lucesOn = noche || !!p.lamparas;
        return { id: p.id, K, M, E, W, ADENTRO, ux, uy, naves, GIROS, CORRE, humos, HUMO, viento, FOCOS, REFL, lucesOn, LD: p.lamparas_desde || 0,
          noche, mFuego, mNivel, sacosBanda, EU, EV, flP, SLOTS, camion, piv, RW, RS, sB, sV, sF, sig, base0, estacionados,
          abierto: clamp(p.abierto || 0, 0, 1), abrirDesde: p.abrir_desde, abrirS: Math.max(0.5, p.abrir_s || 4), hz, ventil,
          mats: [matMaq, matTubos, matCana, matSacos, matGiro, matMov] };
      });
    },
    en(t, lista, ctx) {
      const { clamp, suave } = ctx, TAU = 2 * Math.PI;
      const fr = (x) => ((x % 1) + 1) % 1;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], k = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) m.uniforms.uBrillo.value = 1 + 0.45 * k;
        // ---- ¿hay un procesaringenio sobre la pieza? Entonces manda él (m525): su reloj por tramo y sus fases
        const F = ctx.cuadro.fases && ctx.cuadro.fases[s.id], ING = ctx.cuadro.ingenio && ctx.cuadro.ingenio[s.id];
        const reloj = (tr) => (ING && tr ? ING.marcha[tr] || 0 : t);              // los segundos que lleva en marcha lo de ese tramo
        const kTr = (tr) => (ING && tr ? clamp(ctx.fase(s.id, tr) || 0, 0, 1) : 1);    // su intensidad (0 quieto · 0.4 suave · 1)
        // ---- cuánto está abierto: la fase «abrir» si un evento la escribió (la fase manda: un `cerrar` la baja); si no, el
        // parámetro y la animación propia (el mayor)
        let A = s.abierto;
        if (s.abrirDesde !== null && s.abrirDesde !== undefined) A = Math.max(A, suave(s.abrirDesde, s.abrirDesde + s.abrirS, t));
        if (F && "abrir" in F) A = F.abrir;
        A = clamp(A, 0, 1);
        const eP = suave(0.0, 0.75, A), eT = suave(0.0, 0.8, A), sc = 1 - suave(0.5, 1.0, A);
        // ¿la cámara está adentro? (de su posición en este cuadro, que el núcleo pone antes de `en`)
        const cp = ctx.camera.position;
        let dmin = Infinity;
        for (const P of s.ADENTRO) dmin = Math.min(dmin, Math.hypot(cp.x - P[0], cp.y - P[1], cp.z - P[2]) / s.M);
        const eE = suave(0.4, 1.0, A) * (1 - suave(30, 42, dmin));
        for (const n of s.naves) {
          n.mE.position.set(n.P0[0], n.P0[1], n.P0[2]); n.mE.scale.set(1, 1 - (1 - n.kE) * eE, 1);
          n.mP.position.set(n.P0[0], n.P0[1], n.P0[2]); n.mP.scale.set(1, 1 - (1 - n.k) * eP, 1);
          n.mT.visible = sc > 0.01;
          n.mT.position.set(n.PR[0], n.PR[1] + 14 * s.M * eT, n.PR[2]);
          n.mT.rotation.set(0, 0, 0); n.mT.scale.setScalar(Math.max(0.01, sc));
        }
        // ---- lo que gira
        for (const g of s.GIROS) { g.m.position.set(g.P[0], g.P[1], g.P[2]); g.m.quaternion.setFromAxisAngle(g.eje, g.w * reloj(g.tr)); }
        // ---- lo que corre por bandas y tubos
        s.CORRE.forEach((c, ic) => {
          const L = c.Ls[c.Ls.length - 1] || 1, tc = reloj(c.tr), kc = c.cae ? suave(0, 0.3, kTr(c.tr)) : 1;   // lo que cae no queda colgado
          c.g.forEach((g) => {
            const q = fr(tc / c.per + g.f0), d = (c.cae ? q * q : q) * L;
            let i = 1; while (i < c.Ls.length - 1 && c.Ls[i] < d) i++;
            const a = c.W3[i - 1], bb = c.W3[i], f = clamp((d - c.Ls[i - 1]) / ((c.Ls[i] - c.Ls[i - 1]) || 1), 0, 1);
            const P = s.E(a[0] + (bb[0] - a[0]) * f + g.du, a[1] + (bb[1] - a[1]) * f, a[2] + (bb[2] - a[2]) * f + 0.08);
            g.m.position.set(P[0], P[1], P[2]); g.m.rotation.set(0, g.rot + (c.gira ? tc * c.gira : 0), 0);
            const vis = c.cae ? kc : suave(0, 0.05, q) * (1 - suave(0.95, 1, q));
            g.m.scale.setScalar(Math.max(0.001, vis));
          });
        });
        // ---- el humo y el vapor
        for (const h of s.humos) {
          const q = fr(t / h.per + h.f), vive = Math.pow(Math.sin(Math.PI * q), 0.7) * s.HUMO * suave(0, 0.3, kTr(h.tr));   // sin su tramo, no hay humo
          h.m.visible = vive > 0.01;
          h.m.position.set(h.P[0] + (s.viento * 4 + h.dz) * q * s.M * 1.5, h.P[1] + h.sube * q * s.M, h.P[2] - (2.5 + h.dz) * q * s.M);
          h.m.scale.setScalar(Math.max(0.01, (h.r0 + h.crece * q) * vive * s.M));
        }
        // ---- las lámparas: se encienden por estación en el orden de la línea
        const lamp = ING ? ctx.fase(s.id, "lamparas") || 0 : 0;      // la fase «lamparas» del evento: en el orden de la línea
        for (const f of s.FOCOS) {
          const on = Math.max(s.lucesOn ? suave(s.LD + 0.35 * f.ord, s.LD + 0.35 * f.ord + 0.3, t) : 0, lamp > 0 ? suave(0, 1, lamp * (s.FOCOS.length + 1) - 0.9 * f.ord) : 0);
          f.mf.material.uniforms.uBrillo.value = 0.35 + (s.noche ? 1.6 : 1.1) * on;
          if (f.mm) f.mm.visible = on > 0.5;
        }
        for (const m of s.REFL) m.material.uniforms.uBrillo.value = s.noche ? 1.8 : 0.4;
        { const kf = suave(0, 0.3, kTr("bagazo"));        // el hogar: brasa quieta sin bagazo, fuego que late con él
          s.mFuego.material.uniforms.uBrillo.value = ING ? 0.55 + kf * (0.65 + 0.25 * Math.sin(t * 7.3) + 0.15 * Math.sin(t * 13.1 + 1))
            : 1.2 + 0.25 * Math.sin(t * 7.3) + 0.15 * Math.sin(t * 13.1 + 1); }
        // ---- el saco que se llena (9 s) y los sacos por la banda
        const te = reloj("ensacar"), fl = fr(te / 9), Pn = s.E(s.EU, s.EV, 0.3 + 0.6 * fl);
        s.mNivel.position.set(Pn[0], Pn[1], Pn[2]);
        s.sacosBanda.forEach((m, i) => {
          const q = fr(te / 9 + i / 3), P = s.E(-5.4 + 3.0 * q, -17.4, 0.72);
          m.position.set(P[0], P[1], P[2]); m.rotation.set(0, Math.atan2(s.uy, s.ux), 0);
          m.scale.setScalar(Math.max(0.001, suave(0, 0.06, q) * (1 - suave(0.94, 1, q))));
        });
        // ---- el camión con jaula: aparece, se pesa, vuelca la caña y sale por el patio (ciclo de 30 s)
        const PER = 30, q = fr(t / PER + s.hz(5, 80)), T = q * PER;
        const tramo = (t0, t1, s0, s1) => s0 + (s1 - s0) * suave(t0, t1, T);
        let ss, tilt = 0, vis = 1;
        if (T < 7) ss = tramo(0, 7, 0, s.sB);
        else if (T < 10) ss = s.sB;
        else if (T < 15) ss = tramo(10, 15, s.sB, s.sV);
        else if (T < 23) { ss = s.sV; tilt = suave(15.5, 18, T) * (1 - suave(20.5, 22.8, T)); }
        else ss = tramo(23, 29, s.sV, s.sF);
        vis = suave(0, 0.8, T) * (1 - suave(28.6, 29.6, T));
        let i = 1; while (i < s.RS.length - 1 && s.RS[i] < ss) i++;
        const a = s.RW[i - 1], bb = s.RW[i], f = clamp((ss - s.RS[i - 1]) / ((s.RS[i] - s.RS[i - 1]) || 1), 0, 1);
        const x = a[0] + (bb[0] - a[0]) * f, y = a[1] + (bb[1] - a[1]) * f;
        // el rumbo, suavizado: mira hacia un punto 3 m adelante
        const ss2 = Math.min(s.sF, ss + 3 * s.M); let j = 1; while (j < s.RS.length - 1 && s.RS[j] < ss2) j++;
        const a2 = s.RW[j - 1], b2 = s.RW[j], f2 = clamp((ss2 - s.RS[j - 1]) / ((s.RS[j] - s.RS[j - 1]) || 1), 0, 1);
        const dx = a2[0] + (b2[0] - a2[0]) * f2 - x, dy = a2[1] + (b2[1] - a2[1]) * f2 - y;
        s.camion.position.set(x, s.base0 + 0.05 * s.M, -y);
        if (Math.hypot(dx, dy) > 1e-6) s.camion.rotation.set(0, Math.atan2(dy, dx), 0);
        s.camion.scale.setScalar(Math.max(0.001, vis));
        s.piv.rotation.set(s.sig * 0.7 * tilt, 0, 0);
        // ---- la gente
        if (s.flP) {
          s.SLOTS.forEach((sl, n) => {
            const [px, py] = s.W(sl[0], sl[1]), ddx = sl[2] * s.ux - sl[3] * s.uy, ddy = sl[2] * s.uy + sl[3] * s.ux, l = Math.hypot(ddx, ddy) || 1;
            s.flP.poner(n, px, py, ddx / l, ddy / l, 1, 0, 0, { lev: sl[5] * s.K });
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
