// Pieza «asfaltado» (ficha: asfaltado.json; reglas: scripts/maqueta_tipos/asfaltado.py): una CARRETERA DE DOS CARRILES EN
// OBRA, genérica (esquema, sin lugar, nombre ni empresa): la base de grava sobre su terraplén con cunetas, y el tren de
// pavimentación que avanza hacia +u (u: a lo largo de la vía, en el sentido de la obra; v: a su izquierda). En orden, de
// adelante hacia atrás (lo verificado: visual-asfalto-h01…h04):
// - LA PIPA DISTRIBUIDORA (objeto `pipa`, con `pipa`) que riega la LIGA delante: su barra de riego echa un abanico y deja la
//   grava oscura y brillante entre ella y la pavimentadora.
// - EL CAMIÓN DE VOLTEO con la caja de lona (enrollada al frente) que, de reversa contra la tolva, sube la caja y vacía la
//   mezcla caliente en ella.
// - LA PAVIMENTADORA autopropulsada: tolva con alas y rodillos de empuje, cuerpo sobre orugas, puesto de mando con toldo,
//   tornillos sin fin que giran y la plancha (enrasadora) caliente que tiende la capa; el asfalto nuevo humea detrás.
// - LA APLANADORA de dos rodillos metálicos lisos que va y viene sobre lo recién tendido.
// - FIGURAS GENÉRICAS sin conteo ni oficio afirmado (con `rastrillos`, las dos de la plancha rastrillan); conos en la orilla,
//   montones de grava y matorral pasado las cunetas.
// LA FASE (ctx.fase(id, "asfaltar"), 0–1; «la fase manda»; antes de su evento, su `de`; sin evento, el parámetro `avance`):
// la plancha va de u = −largo/2 a +largo/2 y el tramo negro crece detrás de ella. Las máquinas trabajan siempre (vida).
// De noche: reflectores del toldo, balizas, faros y cabina del volteo, y un charco de luz bajo la plancha.
// PUBLICA en MAQ.ASFALTADO: piezas[id] = {frente: () → u de la plancha (m), W(u, v) → [x, y]}.
// Seek puro (todo de t; el azar fijo es ctx.hash). Sin colores escritos; sin texto.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const HT = 0.5, HG = 0.64, HA = 0.74;          // tope del terraplén, de la grava y del asfalto (m)
  const WC = 3.7, WH = 5.6, WCU = 8.6;           // media calzada, medio ancho con hombros, eje de la cuneta
  const EXT = 45, WV = 44;                        // cuánto sigue la vía fuera del tramo y medio ancho del suelo propio
  const perfil = (v) => {                         // el terraplén y la cuneta, por v (m sobre el suelo del mundo)
    const a = Math.abs(v);
    if (a <= WH) return HT;
    if (a <= WCU) { const k = (a - WH) / (WCU - WH); return HT + (-0.38 - HT) * k * k * (3 - 2 * k); }
    if (a <= 10.6) { const k = (a - WCU) / 2; return -0.38 + 0.38 * k * k * (3 - 2 * k); }
    return 0;
  };
  MAQ.ASFALTADO = { HG, HA, WC, perfil, piezas: {} };

  MAQ.PIEZAS.asfaltado = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cPasto = tonos.campo.clone(), cPasto2 = tonos.campo2.clone().lerp(tonos.verde, 0.3);
      const cTierra = C("tierra_media").lerp(tonos.arena, 0.4).multiplyScalar(0.85), cCuneta = cTierra.clone().multiplyScalar(0.72);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.92), cGrava2 = cGrava.clone().lerp(tonos.muro, 0.3);
      const cLiga = cGrava.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(0.55);
      const cNuevo = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.45 : 0.14), cHecho = tonos.asfalto.clone().multiplyScalar(oscuro ? 0.62 : 0.24);
      const cMezcla = cNuevo.clone().lerp(C("tierra_media"), 0.08);
      const cMaq = C("acento"), cMaqO = cMaq.clone().multiplyScalar(0.68);
      const cAcero = tonos.linea.clone().lerp(tonos.pavimento, 0.45), cAceroO = cAcero.clone().multiplyScalar(0.7);
      const cOscuro = tonos.asfalto.clone().multiplyScalar(0.4), cLlanta = tonos.asfalto.clone().multiplyScalar(0.5);
      const cRodBody = tonos.secundario.clone().lerp(tonos.muro, 0.25), cRodBodyO = cRodBody.clone().multiplyScalar(0.72);
      const cCab = tonos.vehiculos[1 % tonos.vehiculos.length].clone(), cCaja = tonos.pavimento.clone().lerp(tonos.linea, 0.3);
      const cLona = tonos.verde.clone().lerp(tonos.linea, 0.25).multiplyScalar(0.85);
      const cCono = tonos.mal.clone().lerp(C("acento"), 0.3), cBlanco = tonos.muro.clone().lerp(C("costa"), 0.3);
      const cMata = tonos.verde.clone().multiplyScalar(0.8), cMata2 = tonos.verde.clone().lerp(tonos.campo, 0.4).multiplyScalar(0.7);
      const cTronco = C("tierra_alta").lerp(tonos.asfalto, 0.4).multiplyScalar(0.7);
      const cLuz = C("luces", "acento");
      const cVidrio = noche ? cLuz.clone().multiplyScalar(1.1) : tonos.agua.clone().lerp(tonos.linea, 0.4).multiplyScalar(0.55);
      const cHumo = tonos.muro.clone().lerp(C("costa"), 0.4).multiplyScalar(oscuro ? 0.7 : 1.0);
      const cLigaSpray = cLiga.clone().lerp(tonos.mal, 0.15).multiplyScalar(1.4);
      const OCT1 = new THREE.OctahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
      const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }\n";

      return piezas.map((p, np) => {
        const K = 1, M = metros(1) * K, LH = (p.largo_m || 160) / 2;
        const r = (p.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), cr = ux, sr = uy;
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.suelo ? ctx.suelo(p.x, p.y) : ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const Lp = (u, v, h) => [u, h, -v];                           // metros, en los ejes de la pieza (three)
        const mats = [];
        // ---- las caras: la normal se gira al mundo para la luz
        const cara = (acc, P, col, ref) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx * cr + nz * sr, ny, -nx * sr + nz * cr), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const quad = (acc, P4, col, ref) => cara(acc, P4.map(([u, v, h]) => Lp(u, v, h)), col, ref);
        const caja = (acc, u0, u1, v0, v1, h0, h1, col, tope, sinPiso) => {
          quad(acc, [[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], tope || col, [0, 1, 0]);
          quad(acc, [[u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1]], col, [0, 0, 1]);
          quad(acc, [[u0, v1, h0], [u1, v1, h0], [u1, v1, h1], [u0, v1, h1]], col, [0, 0, -1]);
          quad(acc, [[u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1]], col, [-1, 0, 0]);
          quad(acc, [[u1, v0, h0], [u1, v1, h0], [u1, v1, h1], [u1, v0, h1]], col, [1, 0, 0]);
          if (!sinPiso) quad(acc, [[u0, v0, h0], [u1, v0, h0], [u1, v1, h0], [u0, v1, h0]], col, [0, -1, 0]);
        };
        const tubo = (acc, A, B, rr, seg, col, tapa) => {      // A, B: [u, v, h]
          A = Lp(...A); B = Lp(...B);
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = d.map((x) => x / l);
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < seg; i++) {
            const t0 = TAU * i / seg, t1 = TAU * (i + 1) / seg, va = o(t0), vb = o(t1);
            cara(acc, [S(A, va), S(A, vb), S(B, vb), S(B, va)], col, o((t0 + t1) / 2));
            if (tapa) { cara(acc, [S(B, va), S(B, vb), B, B], tapa, a); cara(acc, [S(A, va), S(A, vb), A, A], tapa, a.map((x) => -x)); }
          }
        };
        const gema = (acc, u, v, h, rx, ry, rz, rot, col) => {
          const c = new THREE.Color(), co = Math.cos(rot), so = Math.sin(rot), P0 = Lp(u, v, h);
          for (let i = 0; i < OCT1.length; i += 9) {
            const V = [];
            for (let j = 0; j < 9; j += 3) { const x = OCT1[i + j] * rx, y = OCT1[i + j + 1] * ry, z = OCT1[i + j + 2] * rz; V.push([P0[0] + x * co - z * so, P0[1] + y, P0[2] + x * so + z * co]); }
            const e1 = [V[1][0] - V[0][0], V[1][1] - V[0][1], V[1][2] - V[0][2]], e2 = [V[2][0] - V[0][0], V[2][1] - V[0][1], V[2][2] - V[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
            c.copy(col).multiplyScalar(sombra(nx * cr + nz * sr, Math.abs(ny), -nx * sr + nz * cr));
            const q = acc.pos.length / 3;
            for (const w of V) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- la raíz: todo en metros, girado por rumbo y puesto en el lugar
        const G = new THREE.Group(); G.position.set(p.x, base0, -p.y); G.rotation.y = r; G.scale.setScalar(M); scene.add(G);
        const poner = (acc, padre, op, orden) => {
          if (!acc.idx.length) return null;
          const m = new THREE.Mesh(malla.geometria(acc), malla.material(op || {})); m.frustumCulled = false; m.renderOrder = orden || 4;
          (padre || G).add(m); mats.push(m.material); return m;
        };
        const nueva = () => malla.nueva();
        const grupo = (padre) => { const g = new THREE.Group(); (padre || G).add(g); return g; };

        // ================= el suelo propio: pasto y tierra, el terraplén, las cunetas
        const suelo = nueva();
        {
          const us = []; for (let u = -LH - EXT - 10; u <= LH + EXT + 10 + 0.01; u += 4) us.push(u);
          const vs = [-WV, -30, -20, -14, -12, -10.6, -9.6, -WCU, -7.6, -6.6, -WH, WH, 6.6, 7.6, WCU, 9.6, 10.6, 12, 14, 20, 30, WV];
          const nu = us.length, nv = vs.length, q0 = suelo.pos.length / 3;
          const hf = (u, v) => perfil(v) + (Math.abs(v) > 11 ? 0.35 * (ruido(u, v, 17, 2) - 0.5) * Math.min(1, (Math.abs(v) - 11) / 8) : 0);
          for (const u of us) for (const v of vs) {
            const h = hf(u, v), hu = (hf(u + 1, v) - hf(u - 1, v)) / 2, hv = (hf(u, v + 0.5) - hf(u, v - 0.5));
            const nn = Math.hypot(hu, hv, 1), nx = -hu / nn, nzl = hv / nn, l = sombra(nx * cr + nzl * sr, 1 / nn, -nx * sr + nzl * cr);
            const a = Math.abs(v);
            let c = a <= WH ? cGrava.clone().multiplyScalar(0.85) : a < 10.6 ? (a > 7.6 && a < 9.6 ? cCuneta.clone() : cTierra.clone()) : cPasto.clone().lerp(cPasto2, ruido(u, v, 11, 3));
            c.multiplyScalar(0.88 + 0.16 * ruido(u, v, 5, 4));
            const P = Lp(u, v, h - 0.02); suelo.pos.push(P[0], P[1], P[2]); suelo.col.push(c.r * l, c.g * l, c.b * l);
          }
          for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = q0 + i * nv + j, b = a + nv; suelo.idx.push(a, b, b + 1, a, b + 1, a + 1); }
        }
        poner(suelo, null, { desfase: 2 }, 2);

        // ================= la base de grava (calzada y hombros), con su grano
        const grava = nueva();
        {
          const u0 = -LH - EXT, u1 = LH + EXT, nu = Math.ceil((u1 - u0) / 1.5), vs = []; for (let v = -WH; v <= WH + 0.01; v += 0.7) vs.push(v);
          const q0 = grava.pos.length / 3, l = sombra(0, 1, 0);
          for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu;
            for (const v of vs) { const g = ruido(u, v, 0.9, 6), c = cGrava.clone().lerp(cGrava2, g).multiplyScalar(0.86 + 0.2 * ruido(u, v, 0.45, 7));
              const P = Lp(u, v, HG); grava.pos.push(P[0], P[1], P[2]); grava.col.push(c.r * l, c.g * l, c.b * l); } }
          const nv = vs.length;
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv - 1; j++) { const a = q0 + i * nv + j, b = a + nv; grava.idx.push(a, b, b + 1, a, b + 1, a + 1); }
          for (const s of [-1, 1]) quad(grava, [[u0, s * WH, HT - 0.02], [u1, s * WH, HT - 0.02], [u1, s * (WH - 0.12), HG], [u0, s * (WH - 0.12), HG]], cGrava.clone().multiplyScalar(0.8), [0, 0.3, -s]);
        }
        poner(grava, null, { desfase: 1 }, 3);

        // ================= el entorno: conos en las orillas, montones de grava, matorral y árboles pasado las cunetas
        const ent = nueva();
        for (let u = -LH - 30, i = 0; u <= LH + 30; u += 14, i++) for (const s of [-1, 1]) {
          const v = s * (WH - 0.35), du = (hz(i * 2 + (s > 0), 30) - 0.5) * 2;
          tubo(ent, [u + du, v, HG], [u + du, v, HG + 0.72], 0.17, 12, cCono, null);
          tubo(ent, [u + du, v, HG + 0.38], [u + du, v, HG + 0.52], 0.125, 12, cBlanco, null);
          caja(ent, u + du - 0.24, u + du + 0.24, v - 0.24, v + 0.24, HG, HG + 0.05, cCono.clone().multiplyScalar(0.8));
        }
        for (let i = 0; i < 4; i++) {                    // montones de grava de reserva en la orilla
          const s = i % 2 ? 1 : -1, u = -LH * 0.7 + i * LH * 0.48 + (hz(i, 31) - 0.5) * 12, v = s * (13.5 + 3 * hz(i, 32));
          gema(ent, u, v, 0.1, 3.2 + hz(i, 33), 1.6 + 0.4 * hz(i, 34), 2.6, hz(i, 35) * TAU, cGrava2.clone().multiplyScalar(0.9));
          gema(ent, u + 1.6, v + 0.8 * s, 0.1, 2.2, 1.1, 1.9, hz(i, 36) * TAU, cGrava.clone().multiplyScalar(0.85));
        }
        for (let i = 0; i < 70; i++) {                   // matorral y árboles genéricos
          const s = hz(i, 40) < 0.5 ? -1 : 1, u = -LH - EXT + (2 * LH + 2 * EXT) * hz(i, 41), v = s * (15 + 27 * hz(i, 42));
          if (Math.abs(v) < 18 && hz(i, 43) < 0.5) continue;
          const h0 = 0.0, arbol = hz(i, 44) < 0.35;
          if (arbol) {
            const ht = 3.5 + 4 * hz(i, 45);
            tubo(ent, [u, v, h0], [u, v, h0 + ht * 0.55], 0.18, 8, cTronco, null);
            gema(ent, u, v, h0 + ht * 0.7, 1.6 + hz(i, 46), 1.4 + 0.5 * hz(i, 47), 1.5 + hz(i, 48), hz(i, 49) * TAU, cMata);
            gema(ent, u + 0.6, v - 0.4, h0 + ht * 0.85, 1.1, 1.0, 1.0, hz(i, 50) * TAU, cMata2);
          } else gema(ent, u, v, h0 + 0.35, 0.9 + 0.7 * hz(i, 51), 0.55 + 0.3 * hz(i, 52), 0.8 + 0.6 * hz(i, 53), hz(i, 54) * TAU, hz(i, 55) < 0.5 ? cMata : cMata2);
        }
        poner(ent, null, {}, 3);

        // ================= las tiras que crecen: el asfalto compactado, el nuevo (va con la plancha) y la liga regada
        const tira = (col0, col1, h, ladoCol, grano) => {        // de u = 0 a 1 (se estira con scale.x), |v| ≤ WC
          const a = nueva(), n = 1, vs = []; for (let v = -WC; v <= WC + 0.01; v += WC / 4) vs.push(v);
          const l = sombra(0, 1, 0), q0 = a.pos.length / 3;
          for (let i = 0; i <= n; i++) for (const v of vs) { const c = col0.clone().lerp(col1, i / n).multiplyScalar(grano ? 0.94 + 0.1 * hz(Math.round(v * 10), 60 + i) : 1);
            const P = Lp(i / n, v, h); a.pos.push(P[0], P[1], P[2]); a.col.push(c.r * l, c.g * l, c.b * l); }
          for (let j = 0; j < vs.length - 1; j++) { const b = q0 + j, d = b + vs.length; a.idx.push(b, d, d + 1, b, d + 1, b + 1); }
          if (ladoCol) for (const s of [-1, 1]) quad(a, [[0, s * WC, HG], [1, s * WC, HG], [1, s * (WC + 0.05), h], [0, s * (WC + 0.05), h]], ladoCol, [0, 0.2, -s]);
          return a;
        };
        const gTiras = grupo();
        const mHecho = poner(tira(cHecho, cHecho, HA, cHecho.clone().multiplyScalar(0.8), true), gTiras, { desfase: 3 }, 4);
        const mNuevo = poner(tira(cHecho, cNuevo, HA + 0.01, cNuevo.clone().multiplyScalar(0.8), true), gTiras, { desfase: 3 }, 4);
        const mLiga = poner(tira(cLiga, cLiga.clone().multiplyScalar(1.15), HG + 0.015, null, false), gTiras, { desfase: 3 }, 4);

        // ================= LA PAVIMENTADORA (origen: el borde trasero de la plancha, en el eje)
        const gPav = grupo(), pav = nueva();
        {
          // la plancha (enrasadora) con sus placas laterales y su pasarela
          caja(pav, -1.25, 0, -WC, WC, HA + 0.02, HA + 0.55, cMaqO, cMaq);
          caja(pav, -1.3, -1.18, -WC, WC, HA + 0.55, HA + 0.62, cAceroO);
          for (const s of [-1, 1]) {
            caja(pav, -1.4, 1.6, s * WC - 0.06, s * WC + 0.06, HA - 0.05, HA + 0.9, cMaq, cMaqO);          // placa lateral (compuerta)
            for (let k = 0; k < 3; k++) tubo(pav, [-1.25 + k * 0.6, s * (WC - 0.1), HA + 0.62], [-1.25 + k * 0.6, s * (WC - 0.1), HA + 1.6], 0.035, 8, cAcero, null);
          }
          tubo(pav, [-1.25, -WC + 0.1, HA + 1.6], [-1.25, WC - 0.1, HA + 1.6], 0.035, 8, cAcero, null);
          for (let i = 0; i < 9; i++) { const v = -WC + 0.4 + i * (2 * WC - 0.8) / 8; caja(pav, -1.24, -1.0, v - 0.12, v + 0.12, HA + 0.2, HA + 0.42, cAceroO); }   // los quemadores
          // la cámara de los tornillos: la mezcla que se reparte delante de la plancha
          for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const v = s * (0.6 + i * 0.5); gema(pav, 0.55, v, HA + 0.12, 0.6, 0.28 + 0.06 * hz(i + (s > 0) * 7, 70), 0.42, 0.3 * i, cMezcla); }
          // el tractor sobre orugas
          for (const s of [-1, 1]) {
            const v0 = s * 1.2, v1 = s * 1.72;
            caja(pav, 1.3, 4.5, Math.min(v0, v1), Math.max(v0, v1), HA + 0.05, HA + 0.78, cOscuro);
            for (const u of [1.3, 4.5]) tubo(pav, [u, v0, HA + 0.42], [u, v1, HA + 0.42], 0.38, 14, cOscuro, cAceroO);
            for (let k = 0; k <= 16; k++) { const u = 1.3 + k * 0.2; caja(pav, u - 0.05, u + 0.05, Math.min(v0, v1) - 0.02, Math.max(v0, v1) + 0.02, HA + 0.78, HA + 0.83, cLlanta); }
            for (const u of [2.0, 2.9, 3.8]) tubo(pav, [u, v1 + s * 0.01, HA + 0.42], [u, v1 + s * 0.04, HA + 0.42], 0.22, 12, cAceroO, cAcero);
          }
          caja(pav, 1.0, 5.2, -1.55, 1.55, HA + 0.8, HA + 1.5, cMaq, cMaq);                 // el chasís
          caja(pav, 1.6, 4.0, -1.45, 1.45, HA + 1.5, HA + 2.35, cMaq, cMaqO);              // el motor
          for (let k = 0; k < 7; k++) { const u = 1.9 + k * 0.28; for (const s of [-1, 1]) caja(pav, u, u + 0.12, s * 1.46 - 0.01, s * 1.46 + 0.01, HA + 1.7, HA + 2.15, cOscuro); }   // rejillas
          tubo(pav, [3.4, 0.9, HA + 2.35], [3.4, 0.9, HA + 3.7], 0.11, 12, cOscuro, cOscuro);   // el escape
          // el puesto de mando con sus dos asientos, consolas y toldo sobre cuatro postes
          caja(pav, -0.15, 1.6, -1.65, 1.65, HA + 1.5, HA + 1.62, cAceroO, cAcero);
          for (const s of [-1, 1]) {
            caja(pav, 0.3, 0.85, s * 0.9 - 0.28, s * 0.9 + 0.28, HA + 1.62, HA + 2.05, cOscuro);
            caja(pav, 0.25, 0.38, s * 0.9 - 0.28, s * 0.9 + 0.28, HA + 2.05, HA + 2.6, cOscuro);
            caja(pav, 1.05, 1.45, s * 0.9 - 0.35, s * 0.9 + 0.35, HA + 1.62, HA + 2.4, cMaqO, cOscuro);
            tubo(pav, [-0.12, s * 1.6, HA + 1.62], [-0.12, s * 1.6, HA + 2.7], 0.035, 8, cAcero, null);          // barandal
            tubo(pav, [-0.12, s * 1.6, HA + 2.7], [1.6, s * 1.6, HA + 2.7], 0.035, 8, cAcero, null);
          }
          for (const [u, s] of [[-0.05, -1], [-0.05, 1], [1.55, -1], [1.55, 1]]) tubo(pav, [u, s * 1.45, HA + 1.62], [u, s * 1.45, HA + 3.85], 0.06, 8, cOscuro, null);
          caja(pav, -0.35, 1.85, -1.75, 1.75, HA + 3.85, HA + 4.0, cMaq, cMaq);
          caja(pav, 0.75, 0.95, -0.15, 0.15, HA + 4.0, HA + 4.22, cLuz.clone().multiplyScalar(oscuro ? 1.2 : 0.9));   // la baliza
          // la tolva con sus alas abiertas, la mezcla dentro y los rodillos de empuje
          caja(pav, 5.2, 7.6, -1.6, 1.6, HA + 0.5, HA + 0.7, cMaqO, cOscuro);
          for (const s of [-1, 1]) {
            quad(pav, [[5.2, s * 1.0, HA + 0.7], [7.6, s * 1.0, HA + 0.7], [7.6, s * 1.75, HA + 1.95], [5.2, s * 1.75, HA + 1.95]], cMaq, [0, 0.6, -s * 0.8]);
            quad(pav, [[5.2, s * 1.75, HA + 1.95], [7.6, s * 1.75, HA + 1.95], [7.6, s * 1.8, HA + 1.85], [5.2, s * 1.8, HA + 1.85]], cMaqO, [0, 1, 0]);
            quad(pav, [[7.6, s * 1.0, HA + 0.7], [7.6, s * 1.75, HA + 1.95], [7.6, s * 1.75, HA + 0.5], [7.6, s * 1.0, HA + 0.5]], cMaqO, [1, 0, 0]);
            tubo(pav, [7.75, s * 0.45, HA + 0.55], [7.75, s * 1.1, HA + 0.55], 0.2, 12, cOscuro, cAcero);
          }
          caja(pav, 5.15, 5.3, -1.75, 1.75, HA + 0.6, HA + 2.0, cMaqO);                  // el frente del cuerpo
          for (let i = 0; i < 7; i++) gema(pav, 5.6 + i * 0.3, (hz(i, 71) - 0.5) * 1.2, HA + 0.95, 0.7, 0.32 + 0.12 * hz(i, 72), 0.85, i, cMezcla);
        }
        poner(pav, gPav, {}, 4);
        // los tornillos sin fin: un eje por lado con aletas; giran
        const tornillos = [];
        for (const s of [-1, 1]) {
          const a = nueva();
          tubo(a, [0, s * 0.2, 0], [0, s * (WC - 0.2), 0], 0.07, 10, cAcero, cAceroO);
          for (let k = 0; k < 14; k++) { const v = s * (0.3 + k * (WC - 0.6) / 13), an = k * 1.1;
            const du = 0.2 * Math.cos(an), dh = 0.2 * Math.sin(an); tubo(a, [-du, v, -dh], [du, v + s * 0.12, dh], 0.03, 6, cAceroO, null); }
          const g = grupo(gPav); g.position.set(0.25, HA + 0.36, 0); poner(a, g, {}, 5); tornillos.push(g);
        }

        // ================= EL VOLTEO (origen: la defensa trasera en el eje; mira hacia +u, de reversa contra la tolva)
        const gVol = grupo(), vol = nueva(), gCaja = grupo(gVol), cajaM = nueva();
        {
          caja(vol, 0.3, 8.4, -0.5, 0.5, 0.85, 1.12, cOscuro);                                      // largueros
          for (const [u, dobles] of [[1.5, true], [2.9, true], [7.2, false]]) for (const s of [-1, 1]) {
            tubo(vol, [u, s * 0.82, 0.52], [u, s * 1.22, 0.52], 0.52, 16, cLlanta, cAceroO);
            if (dobles) tubo(vol, [u, s * 0.5, 0.52], [u, s * 0.82, 0.52], 0.52, 16, cLlanta.clone().multiplyScalar(0.9), cAceroO);
            caja(vol, u - 0.7, u + 0.7, s * 0.85, s * 1.27, 1.05, 1.15, cOscuro);                   // guardafangos
          }
          caja(vol, 6.3, 8.0, -1.2, 1.2, 1.1, 3.25, cCab, cCab);                                    // la cabina
          caja(vol, 8.0, 8.9, -1.05, 1.05, 1.1, 2.15, cCab, cCab.clone().multiplyScalar(0.85));     // el cofre
          caja(vol, 8.9, 9.05, -1.1, 1.1, 0.7, 1.25, cAceroO);                                       // defensa
          caja(vol, 8.88, 8.92, -0.7, 0.7, 1.3, 1.95, cOscuro);                                     // parrilla
          quad(vol, [[8.02, -1.0, 2.3], [8.02, 1.0, 2.3], [8.02, 1.0, 3.05], [8.02, -1.0, 3.05]], cVidrio, [1, 0, 0]);
          for (const s of [-1, 1]) {
            quad(vol, [[6.5, s * 1.21, 2.25], [7.8, s * 1.21, 2.25], [7.8, s * 1.21, 3.0], [6.5, s * 1.21, 3.0]], cVidrio, [0, 0, -s]);
            tubo(vol, [7.9, s * 1.2, 2.6], [7.9, s * 1.55, 2.6], 0.03, 6, cOscuro, null);
            caja(vol, 7.85, 7.95, s * 1.5, s * 1.65, 2.25, 2.75, cOscuro);                           // espejos
            caja(vol, 6.4, 6.9, s * 1.2, s * 1.4, 0.75, 0.82, cAceroO);                              // estribo
          }
          tubo(vol, [6.2, 0.95, 1.2], [6.2, 0.95, 3.6], 0.08, 10, cOscuro, cOscuro);                  // escape
          caja(vol, 0.0, 0.3, -1.1, 1.1, 0.75, 1.05, cAceroO);                                        // defensa trasera
          caja(vol, 5.6, 6.2, -0.9, 0.9, 1.1, 2.0, cAceroO);                                          // la base del pistón
        }
        poner(vol, gVol, {}, 4);
        {
          // la caja (palangana) con costillas, la mezcla negra dentro y la lona enrollada al frente; pivota en su borde trasero
          const L0 = 0.0, L1 = 5.9, B = 1.22, h0 = 0.0, h1 = 1.35;
          caja(cajaM, L0, L1, -B, B, h0, h0 + 0.12, cCaja.clone().multiplyScalar(0.8));
          for (const s of [-1, 1]) {
            quad(cajaM, [[L0, s * B, h0], [L1, s * B, h0], [L1, s * B, h1], [L0, s * B, h1]], cCaja, [0, 0, -s]);
            for (let k = 0; k <= 5; k++) { const u = L0 + 0.3 + k * (L1 - L0 - 0.6) / 5; caja(cajaM, u - 0.06, u + 0.06, s * B - 0.01, s * B + s * 0.08, h0, h1, cCaja.clone().multiplyScalar(0.75)); }
            caja(cajaM, L0, L1, s * B - 0.01, s * B + s * 0.1, h1 - 0.1, h1 + 0.02, cCaja.clone().multiplyScalar(0.7));
          }
          caja(cajaM, L1 - 0.1, L1, -B, B, h0, h1 + 0.55, cCaja.clone().multiplyScalar(0.85));        // frente alto
          caja(cajaM, L1 - 0.1, L1 + 0.6, -B, B, h1 + 0.45, h1 + 0.55, cCaja.clone().multiplyScalar(0.8));   // visera sobre la cabina
          for (let i = 0; i < 9; i++) gema(cajaM, 0.7 + i * 0.6, (hz(i, 80) - 0.5) * 1.2, h1 - 0.35, 0.65, 0.32 + 0.15 * hz(i, 81), 0.95, i * 0.7, cMezcla);
          tubo(cajaM, [L1 - 0.35, -B - 0.05, h1 + 0.18], [L1 - 0.35, B + 0.05, h1 + 0.18], 0.24, 14, cLona, cLona.clone().multiplyScalar(0.8));   // la lona enrollada
          quad(cajaM, [[L1 - 1.2, -B - 0.04, h1 + 0.03], [L1 - 0.35, -B - 0.04, h1 + 0.03], [L1 - 0.35, B + 0.04, h1 + 0.03], [L1 - 1.2, B + 0.04, h1 + 0.03]], cLona.clone().multiplyScalar(0.9), [0, 1, 0]);
          for (const s of [-1, 1]) tubo(cajaM, [L1 - 0.8, s * (B + 0.06), h1 - 0.1], [L1 - 0.35, s * (B + 0.06), h1 + 0.18], 0.04, 6, cAceroO, null);   // brazos de la lona
        }
        poner(cajaM, gCaja, {}, 4);
        gCaja.position.set(0.25, 1.15, 0);
        const gComp = grupo(gCaja), comp = nueva();                    // la compuerta trasera: cuelga de arriba y se abre
        caja(comp, -0.08, 0.0, -1.22, 1.22, -1.35, 0.0, cCaja.clone().multiplyScalar(0.7));
        poner(comp, gComp, {}, 4); gComp.position.set(0.0, 1.35, 0);
        // el chorro de mezcla que cae en la tolva (se ve con la caja arriba)
        const chorro = nueva();
        for (let i = 0; i < 10; i++) gema(chorro, -0.25 - 0.08 * i, (hz(i, 82) - 0.5) * 1.4, -0.15 * i, 0.28, 0.22, 0.5, i, cMezcla);
        const gChorro = grupo(gVol); poner(chorro, gChorro, {}, 5);

        // ================= LA APLANADORA (rodillos metálicos lisos; origen: su centro)
        const gRod = grupo(), rod = nueva(), RR = 0.62, BU = 1.55;
        {
          for (const s of [-1, 1]) {
            caja(rod, s * BU - 0.8, s * BU + 0.8, -1.12, -1.0, RR - 0.1, RR + 0.95, cRodBody, cRodBodyO);   // los marcos de los rodillos
            caja(rod, s * BU - 0.8, s * BU + 0.8, 1.0, 1.12, RR - 0.1, RR + 0.95, cRodBody, cRodBodyO);
            caja(rod, s * BU - 0.8, s * BU + 0.8, -1.12, 1.12, RR + 0.82, RR + 0.95, cRodBody);
            tubo(rod, [s * (BU + 0.55), -1.0, RR + 0.75], [s * (BU + 0.55), 1.0, RR + 0.75], 0.05, 8, cAceroO, null);   // barra de agua
          }
          caja(rod, -0.75, 0.75, -0.95, 0.95, RR + 0.2, RR + 1.35, cRodBody, cRodBody);              // el cuerpo con el motor
          for (let k = 0; k < 4; k++) caja(rod, -0.6 + k * 0.3, -0.48 + k * 0.3, -0.96, -0.94, RR + 0.6, RR + 1.1, cOscuro);
          caja(rod, -0.45, 0.45, -0.4, 0.4, RR + 1.35, RR + 1.8, cOscuro);                           // el asiento y el volante
          tubo(rod, [0.35, 0, RR + 1.4], [0.45, 0, RR + 1.95], 0.05, 6, cOscuro, null);
          for (const [u, v] of [[-0.7, -0.9], [-0.7, 0.9], [0.7, -0.9], [0.7, 0.9]]) tubo(rod, [u, v, RR + 1.35], [u, v, RR + 3.1], 0.05, 8, cOscuro, null);   // ROPS
          caja(rod, -0.85, 0.85, -1.0, 1.0, RR + 3.1, RR + 3.2, cRodBody, cRodBody);
          caja(rod, -0.1, 0.1, -0.1, 0.1, RR + 3.2, RR + 3.38, cLuz.clone().multiplyScalar(oscuro ? 1.2 : 0.9));
          tubo(rod, [-0.6, 0.6, RR + 1.35], [-0.6, 0.6, RR + 2.4], 0.06, 8, cOscuro, cOscuro);
        }
        poner(rod, gRod, {}, 4);
        const tambores = [];
        for (const s of [-1, 1]) {
          const a = nueva();
          tubo(a, [0, -0.98, 0], [0, 0.98, 0], RR, 24, cAcero, cAceroO);
          for (let k = 0; k < 6; k++) { const an = k * TAU / 6; caja(a, -0.03 + 0.45 * Math.cos(an), 0.03 + 0.45 * Math.cos(an), -1.0, 1.0, 0.45 * Math.sin(an) - 0.03, 0.45 * Math.sin(an) + 0.03, cAceroO); }
          const g = grupo(gRod); g.position.set(s * BU, RR, 0); poner(a, g, {}, 5); tambores.push(g);
        }

        // ================= la pipa distribuidora (objeto) y su barra de riego
        const PIPA = p.pipa !== false;
        const flPipa = PIPA ? ctx.flota("pipa", 1, { tamano: 1, orden: 5, semilla: p.semilla % 97 }) : null;
        let gBarra = null, gAbanico = null;
        if (PIPA) {
          const a = nueva();
          tubo(a, [0, -WC + 0.1, 0], [0, WC - 0.1, 0], 0.06, 10, cAceroO, cAceroO);
          for (const s of [-1, 1]) tubo(a, [0, s * 0.6, 0], [0.4, s * 0.6, 0.4], 0.04, 6, cAceroO, null);
          for (let k = 0; k < 15; k++) { const v = -WC + 0.25 + k * (2 * WC - 0.5) / 14; caja(a, -0.04, 0.04, v - 0.03, v + 0.03, -0.12, 0, cOscuro); }
          gBarra = grupo(); poner(a, gBarra, {}, 5);
          const f = nueva();                                         // el abanico de liga: velos finos bajo cada boquilla
          for (let k = 0; k < 15; k++) { const v = -WC + 0.25 + k * (2 * WC - 0.5) / 14;
            quad(f, [[-0.02, v - 0.02, -0.12], [-0.02, v + 0.02, -0.12], [-0.25, v + 0.3, -0.5], [-0.25, v - 0.3, -0.5]], cLigaSpray, [0, 1, 0]); }
          gAbanico = grupo(gBarra); poner(f, gAbanico, { alfa: 0.55 }, 6);
        }

        // ================= la gente genérica (sin conteo ni oficio afirmado)
        const NP = clamp(p.personas | 0, 2, 8), RAS = !!p.rastrillos;
        const roles = [
          { du: -0.9, v: WC + 0.55, mira: [0, -1], pose: RAS ? { nombre: "rastrillar", periodo: 2.6 } : "de_pie", vaiv: 0.6 },
          { du: -0.9, v: -WC - 0.55, mira: [0, 1], pose: RAS ? { nombre: "rastrillar", periodo: 2.8, fase: 0.4 } : "de_pie", vaiv: 0.6 },
          { du: 8.6, v: WC + 0.9, mira: [0.3, -1], pose: "gesticular" },
          { du: -24, v: -WH + 0.6, camina: 22, pose: "caminar" },
          { du: -32, v: WH - 0.6, mira: [0, -1], pose: "de_pie" },
          { du: 20, v: -WH + 0.5, mira: [0, 1], pose: "hablar" },
          { du: 21.2, v: -WH + 0.7, mira: [-1, 0.2], pose: "hablar" },
          { du: 44, v: WH - 0.7, camina: 18, pose: "caminar" },
        ].slice(0, NP);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), C("costa").multiplyScalar(0.85), C("tierra_alta").multiplyScalar(0.8)];
        const flP = ctx.flota("persona", roles.length, { tamano: 1, orden: 6, semilla: (p.semilla * 13 + np) % 991,
          color: (i) => camisas[(i + p.semilla) % camisas.length], pose: (i) => roles[i].pose });

        // ================= humo: el vapor del asfalto nuevo y el escape de las máquinas (partículas, puras de t)
        const uPx = { value: 1 }, uT = { value: 0 };
        const vapor = (n, caja3, sube, tam, k, padre, uCorte) => {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), fa = new Float32Array(n * 4);
          for (let i = 0; i < n; i++) {
            const [u0, u1, v0, v1, h] = caja3, a = hz(i, 90 + k), uu = u0 + (u1 - u0) * Math.pow(a, 1.6), vv = v0 + (v1 - v0) * hz(i, 91 + k);
            pos.set(Lp(uu, vv, h), i * 3); fa.set([hz(i, 92 + k), sube * (0.7 + 0.6 * hz(i, 93 + k)), tam * (0.7 + 0.6 * hz(i, 94 + k)), 1 - 0.7 * a], i * 4);
          }
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aF", new THREE.BufferAttribute(fa, 4));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, uT, uM: { value: M }, uCorte: uCorte || { value: -1e9 }, cA: { value: cHumo.clone() }, uK: { value: noche ? 0.2 : 0.5 } },
            transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uT, uM, uCorte; attribute vec4 aF; varying float vA; void main(){ float a = fract(uT / 5.0 + aF.x); vec3 p = position + vec3(-0.6 * a * a, a * aF.y, 0.25 * sin(uT * 0.8 + aF.x * 20.0) * a); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;" +
              " gl_PointSize = clamp((0.4 + 1.6 * a) * aF.z * uM * uPx / max(1e-3, -mv.z), 1.0, 80.0); vA = aF.w * (1.0 - a) * smoothstep(0.0, 0.15, a) * step(uCorte, position.x); }",
            fragmentShader: SRGB + "uniform vec3 cA; uniform float uK; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = uK * vA * exp(-r * r * 2.6); if (a < 0.004) discard; gl_FragColor = vec4(srgb(cA), a); }" });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 8; padre.add(m); return mat;
        };
        const uCorte = { value: -1e9 };
        vapor(110, [-22, -0.3, -WC + 0.3, WC - 0.3, HA + 0.1], 3.0, 2.2, 0, gPav, uCorte);
        vapor(12, [3.4, 3.4, 0.9, 0.9, HA + 3.75], 2.2, 0.8, 10, gPav);
        vapor(8, [-0.6, -0.6, 0.6, 0.6, RR + 2.45], 1.6, 0.6, 20, gRod);
        vapor(8, [6.2, 6.2, 0.95, 0.95, 3.65], 1.8, 0.6, 30, gVol);

        // ================= las luces (de noche): reflectores, balizas, faros; y el charco bajo la plancha
        const LUCES = 9, gL = new THREE.BufferGeometry(), posL = new Float32Array(LUCES * 3), aL = new Float32Array(LUCES * 2);
        gL.setAttribute("position", new THREE.BufferAttribute(posL, 3)); gL.setAttribute("aK", new THREE.BufferAttribute(aL, 2));
        const matL = new THREE.ShaderMaterial({ uniforms: { uPx, uTam: { value: M }, cA: { value: cLuz } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "attribute vec2 aK; uniform float uPx, uTam; varying vec2 vK; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;" +
            " gl_PointSize = aK.x > 0.0 ? clamp(aK.y * uTam * uPx / max(1e-3, -mv.z), 2.0, 44.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 cA; varying vec2 vK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vK.x * (exp(-r * r * 6.0) + 0.6 * exp(-r * r * 40.0)); gl_FragColor = vec4(srgb(cA) * a, a); }" });
        const mL = new THREE.Points(gL, matL); mL.frustumCulled = false; mL.renderOrder = 9; G.add(mL);
        if (noche) {
          const ch = nueva(), n = 24, q = 0, c0 = cLuz.clone().multiplyScalar(0.16);
          const Cc = Lp(-2, 0, HA + 0.06); ch.pos.push(Cc[0], Cc[1], Cc[2]); ch.col.push(c0.r, c0.g, c0.b);
          for (let i = 0; i < n; i++) { const P = Lp(-2 + 9 * Math.cos(TAU * i / n), 6 * Math.sin(TAU * i / n), HA + 0.06); ch.pos.push(P[0], P[1], P[2]); ch.col.push(0, 0, 0); }
          for (let i = 0; i < n; i++) ch.idx.push(q, q + 1 + i, q + 1 + ((i + 1) % n));
          const m = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; gPav.add(m);
        }

        // los eventos `fase` de esta pieza: antes de que empiecen, su `de`
        const pend = ((ctx.M && ctx.M.eventos) || []).filter((e) => e.tipo === "fase" && e.pieza === p.id && e.nombre === "asfaltar").sort((a, b) => a.t - b.t)[0] || null;
        const pub = MAQ.ASFALTADO.piezas[p.id] = { frente: () => -LH, W };
        return { id: p.id, p, M, LH, W, ux, uy, base0, mats, gPav, gVol, gCaja, gComp, gChorro, gRod, tambores, tornillos, gTiras, mHecho, mNuevo, mLiga,
          flPipa, gBarra, gAbanico, flP, roles, uPx, uT, uCorte, posL, aL, gL, noche, pend, pub, hz };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.25 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        s.uT.value = t;
        // ---- la fase manda: lo escrito en este cuadro; si su evento aún no empieza, su `de`; si no hay evento, `avance`
        let f;
        if (ctx.faseEscrita && ctx.faseEscrita(s.id, "asfaltar")) f = clamp(ctx.fase(s.id, "asfaltar"), 0, 1);
        else if (s.pend && t < s.pend.t) f = clamp(s.pend.de === undefined ? 0 : s.pend.de, 0, 1);
        else if (s.pend) f = clamp(s.pend.a === undefined ? 1 : s.pend.a, 0, 1);
        else f = clamp(s.p.avance === undefined ? 0.4 : s.p.avance, 0, 1);
        const LH = s.LH, u0 = -LH, uP = u0 + 2 * LH * f;
        s.pub.frente = () => uP;
        // ---- las tiras: el asfalto compactado (de u0 a uP − 24), el nuevo (24 m tras la plancha) y la liga (de la plancha a la barra)
        const LN = 24, lHecho = Math.max(0, uP - LN - u0), lNuevo = Math.min(LN, uP - u0);
        s.mHecho.visible = lHecho > 0.01; s.mHecho.position.x = u0; s.mHecho.scale.x = Math.max(lHecho, 1e-3);
        s.mNuevo.visible = lNuevo > 0.01; s.mNuevo.position.x = uP - lNuevo; s.mNuevo.scale.x = Math.max(lNuevo, 1e-3);
        // la pavimentadora (paso lento del vaivén de su motor) y sus tornillos
        s.gPav.position.set(uP, 0, 0);
        s.gPav.position.y = 0.015 * Math.sin(t * 9.0);
        for (const [j, g] of s.tornillos.entries()) g.rotation.z = (j ? -1 : 1) * t * 2.4;
        s.uCorte.value = u0 - uP;
        // el volteo, de reversa contra la tolva: ciclo de 16 s (sube la caja, vacía, baja)
        const cic = ((t + 3) % 16 + 16) % 16;
        const sube = clamp(ctx.suave(0.5, 4.0, cic) - ctx.suave(11.5, 15.0, cic), 0, 1), ang = 0.48 * sube;
        s.gVol.position.set(uP + 8.0, HG, 0);
        s.gVol.position.y = HG;
        s.gCaja.rotation.z = ang;
        s.gComp.rotation.z = -ang - 0.3 * sube;
        const kCh = clamp((sube - 0.6) / 0.3, 0, 1) * (1 - ctx.suave(10.5, 11.5, cic));
        s.gChorro.visible = kCh > 0.02; s.gChorro.position.set(0.15, 1.1, 0); s.gChorro.scale.set(1, 0.4 + 0.6 * kCh, 1);
        // la aplanadora: va y viene detrás de la plancha (los tambores ruedan con lo recorrido)
        const cR = uP - 16, A = 8.5, w = 0.32, x = cR + A * Math.sin(w * t + 0.8), sobre = x > u0 + 1 ? HA : HG;
        s.gRod.position.set(x, sobre, 0);
        for (const g of s.tambores) g.rotation.z = -(x - cR) / 0.62;
        // la pipa distribuidora: va delante y riega la liga hasta la plancha
        let uBarra = uP + 0.2;
        if (s.flPipa) {
          const lead = 30 + 5 * Math.sin(0.09 * t + 0.4), uc = uP + lead;
          const [px, py] = s.W(uc, 0);
          s.flPipa.poner(0, px, py, s.ux, s.uy, 1, 0, 0.6, { z: s.base0 + HG * s.M });
          s.flPipa.listo();
          uBarra = uc - 5.3;
          s.gBarra.position.set(uBarra, HG + 0.62, 0);
          s.gAbanico.visible = true; s.gAbanico.scale.set(1, 0.85 + 0.15 * Math.sin(t * 11), 1);
        }
        const lLiga = Math.max(0, uBarra - (uP + 0.2));
        s.mLiga.visible = lLiga > 0.01; s.mLiga.position.x = uP + 0.2; s.mLiga.scale.x = Math.max(lLiga, 1e-3);
        // la gente: a su sitio respecto de la plancha; las que caminan van y vienen
        s.roles.forEach((rl, i) => {
          let du = rl.du, dir = rl.mira || [1, 0], vel = 0;
          if (rl.vaiv) du += rl.vaiv * Math.sin(0.4 * t + i);
          if (rl.camina) {
            const Lc = rl.camina, sp = 1.1 + 0.2 * s.hz(i, 95), P = 2 * Lc / sp, ph = ((t / P + s.hz(i, 96)) % 1 + 1) % 1;
            const k = ph < 0.5 ? ph * 2 : 2 - ph * 2; du += Lc * k - Lc / 2; dir = [ph < 0.5 ? 1 : -1, 0]; vel = sp;
          }
          const u = uP + du, enAsf = Math.abs(rl.v) <= 3.7 && u < uP && u > u0, h = enAsf ? HA : HG;
          const [px, py] = s.W(u, rl.v), dx = dir[0] * s.ux - dir[1] * s.uy, dy = dir[0] * s.uy + dir[1] * s.ux;
          s.flP.poner(i, px, py, dx, dy, 1, 0, vel, { z: s.base0 + h * s.M });
        });
        s.flP.listo();
        // las luces de la noche (en metros de la pieza): reflectores y baliza de la pavimentadora, baliza y faros de la
        // aplanadora, faros y cabina del volteo
        const on = s.noche ? 1 : 0, bal = 0.5 + 0.5 * Math.sin(t * 6.0), bal2 = 0.5 + 0.5 * Math.sin(t * 6.0 + 2.1);
        const L = [[uP + 0.85, 0, HA + 4.25, 0.9 * on * (0.3 + 0.7 * bal), 2.2], [uP - 0.3, -1.6, HA + 3.8, on, 2.6], [uP - 0.3, 1.6, HA + 3.8, on, 2.6],
          [uP + 1.8, -1.6, HA + 3.8, 0.8 * on, 2.2], [uP + 1.8, 1.6, HA + 3.8, 0.8 * on, 2.2], [x, 0, sobre + 0.62 + 3.4, 0.9 * on * (0.3 + 0.7 * bal2), 2.0],
          [x - 0.95, 0, sobre + 0.62 + 2.6, 0.7 * on, 1.8], [uP + 8 + 9.0, -0.8, HG + 1.5, 0.9 * on, 1.6], [uP + 8 + 9.0, 0.8, HG + 1.5, 0.9 * on, 1.6]];
        L.forEach(([u, v, h, a, tam], j) => { s.posL[j * 3] = u; s.posL[j * 3 + 1] = h; s.posL[j * 3 + 2] = -v; s.aL[j * 2] = a; s.aL[j * 2 + 1] = tam; });
        s.gL.attributes.position.needsUpdate = true; s.gL.attributes.aK.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
