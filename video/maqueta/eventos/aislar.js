// Evento «aislar» (ficha: aislar.json; reglas: scripts/maqueta_tipos/aislar.py): la sacudida sobre una `aisladorbase`.
// - LA PIEZA dibuja el suelo que va y viene rápido, los aisladores en cortante y el edificio que se mueve lento como
//   bloque: este evento le escribe su fase «sacudir» con la intensidad (k = sen(π·fase) en la pieza → fase = asen(k)/π).
// - LAS FLECHAS (acento): una de ida y vuelta, ancha, delante del corte del suelo, que va con el suelo; otra corta sobre
//   la azotea, que va con el edificio. Ilustrativas: su largo no mide nada.
// - EL GEMELO (`comparar`): al lado, su propio bloque de tierra cortado de frente, zapatas sobre el suelo (sin aisladores
//   ni foso) y los mismos pisos; el suelo lo mueve igual que al aislado, pero el edificio se mece piso por piso (primer y
//   tercer modo: arriba más que abajo, y los pisos no quedan en línea), con su flecha ancha sobre la azotea. Al terminar
//   se calma en ≈ 2.4 s y queda quieto. No es un edificio real.
// La geometría (S, ME, GAP, MW, BU0, U0, D, MARGEN) es la de piezas/aisladorbase.js (MAQ.AISLADORBASE); el suelo del
// gemelo repite la sacudida de la pieza (mismas constantes y fase) para que los dos suelos vayan juntos.
// Seek puro: cada cuadro reescribe los vértices desde la copia del armado. Sin colores escritos; sin texto ni números.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la sacudida de la pieza (las mismas constantes que aisladorbase.js)
  const A_G = 0.42, F_G = 1.1, F_G2 = 2.3, A_B = 0.09, F_B = 0.3;
  // el gemelo (metros, exagerado): primer modo amplio y lento, tercer modo chico y rápido
  const A_T1 = 1.15, F_T1 = 0.62, A_T3 = 0.26, F_T3 = 1.9, PISO = 3.2, Z_LOSA = 0.3;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };

  MAQ.EVENTOS.aislar = {
    orden: 47,
    armar(ctx, lista) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const G0 = MAQ.AISLADORBASE || { S: 4.6, ME: 1.4, GAP: 0.9, MW: 0.4, BU0: -14.2, U0: -32, D: 8, MARGEN: 9 };
      const { S, ME, GAP, MW, BU0, U0, D, MARGEN } = G0;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cAc = C("acento");
      const cConc = tonos.muro.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1.1 : 0.98);
      const cLosa = tonos.muro.clone().lerp(C("costa"), 0.25).multiplyScalar(oscuro ? 1.15 : 1.04);
      const cViga = cLosa.clone().multiplyScalar(0.84), cCol = cConc.clone().multiplyScalar(0.94);
      const cMuro = cConc.clone().lerp(tonos.secundario, 0.08).multiplyScalar(0.9), cNucleo = cConc.clone().multiplyScalar(0.78);
      const cZap = cConc.clone().lerp(tonos.asfalto, 0.2).multiplyScalar(0.82);
      const cPiso = tonos.pavimento.clone().lerp(tonos.arena, 0.2).multiplyScalar(oscuro ? 1.1 : 0.96);
      const cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cTierra1 = C("tierra_media").lerp(tonos.arena, 0.35).multiplyScalar(oscuro ? 0.9 : 0.85);
      const cTierra2 = C("tierra_alta").lerp(C("tierra_media"), 0.4).multiplyScalar(oscuro ? 0.8 : 0.72);
      const cRoca = tonos.muro.clone().lerp(tonos.asfalto, 0.45).lerp(C("tierra_alta"), 0.2).multiplyScalar(oscuro ? 0.9 : 0.66);
      const cPasto = tonos.verde.clone().lerp(tonos.campo2, 0.35).multiplyScalar(oscuro ? 1.2 : 0.9);
      const cVidrio = tonos.agua.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(oscuro ? 1.3 : 1.0);
      const cMesa = tonos.techo.clone().lerp(tonos.muro, 0.5), cMampara = tonos.secundario.clone().lerp(tonos.muro, 0.55);
      const cTecho = tonos.techo.clone().lerp(tonos.asfalto, 0.3), cTinaco = tonos.asfalto.clone().lerp(tonos.pavimento, 0.35);
      const cLuz = C("luces", "acento");

      return lista.map((e, ne) => {
        const K = e.tamano || 1, M = metros(1) * K;
        const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const y0 = ctx.suelo(e.x, e.y);
        const semP = (e.semilla || 1) * 7919 + (e.np || 0) * 104729, ph = hash(1 + semP, 41) * TAU;
        const hz = (i, k) => hash(i + semP + 31 * ne + 977, k);
        const N = clamp(e.aisladores | 0, 4, 12), NP = clamp(e.pisos | 0, 3, 10);
        const WB = (N - 1) * S + 2 * ME, VB = WB / 2, VP = VB + GAP + MW, VH = VP + MARGEN;
        const sL = e.lado === "izquierda" ? -1 : 1, BH = VB + 6, VC = sL * (VH + 2 + BH);
        const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, y0 + (D + h) * M, -y]; };
        const VD = [-uy * M, 0, -ux * M];
        const t0 = e.t, dur = Math.max(1, e.dur || 8), t1 = t0 + dur, I = e.intensidad === undefined ? 0.8 : e.intensidad;
        const tg = e.sismo_desde === null || e.sismo_desde === undefined ? 0 : +e.sismo_desde;
        const est = { pid: e.pieza, clave: e.pieza + "|" + e.t, t0, t1, dur, I, tg, ph, VD, M };
        est.env = (t) => I * liso(t0, t0 + 0.8, t) * (1 - liso(t1 - 1.4, t1, t));
        est.g = (t, k) => k * A_G * (Math.sin(TAU * F_G * (t - tg) + ph) + 0.35 * Math.sin(TAU * F_G2 * (t - tg) + 1.3 + ph));
        est.b = (t, k) => k * A_B * Math.sin(TAU * F_B * (t - tg) + 0.5 * ph);
        const H = Z_LOSA + NP * PISO, HT = H;

        // ---- caras con la luz horneada
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const cj = (acc, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const Cc = E((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b1, c0], [a0, b1, c0]],
          ];
          caras.forEach((q, k) => {
            if ((k === 0 && op.sinTope) || (k === 5 && !op.base)) return;
            const V = q.map((a) => E(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - Cc[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : k === 4 && op.frente ? op.frente : col, m);
          });
        };
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => {
          const Cc = E(u, v, (h0 + h1) / 2);
          for (let i = 0; i < seg; i++) {
            const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg;
            const P = [E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h0), E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h0),
              E(u + rr * Math.cos(a1), v + rr * Math.sin(a1), h1), E(u + rr * Math.cos(a0), v + rr * Math.sin(a0), h1)];
            cara(acc, P, col, [0, 1, 2].map((j) => (P[0][j] + P[1][j]) / 2 - Cc[j]));
            if (tapa) { const Tp = E(u, v, h1); cara(acc, [P[3], P[2], Tp, Tp], tapa, [0, 1, 0]); }
          }
        };
        // cada malla deformable guarda su copia y la altura (h, m) de cada vértice: 0 = va con el suelo
        const DEF = [];
        const poner = (acc, op, orden, conH) => {
          if (!acc.idx.length) return null;
          const m = malla.material(op || {});
          const me = new THREE.Mesh(malla.geometria(acc), m); me.frustumCulled = false; me.renderOrder = orden; me.userData.aislar = true;
          scene.add(me);
          if (conH) {
            const P = me.geometry.attributes.position.array, n = P.length / 3, hh = new Float32Array(n);
            for (let i = 0; i < n; i++) hh[i] = (P[i * 3 + 1] - y0) / M - D;
            DEF.push({ me, base: Float32Array.from(P), hh });
          }
          return { me, m };
        };

        // ================= EL GEMELO (sin aisladores) =================
        if (e.comparar) {
          const tierra = malla.nueva(), obra = malla.nueva(), vid = malla.nueva(), luz = malla.nueva(), mueb = malla.nueva();
          const v0 = VC - BH, v1 = VC + BH, UF = -0.6;
          // el bloque de tierra: capas genéricas de borde ondulado en la cara del corte (u = 0), tapa con pasto y acera
          const NV = 24, capa = (j, f) => -D * f + 0.55 * Math.sin(j * 0.9 + 2.1 * f + ph) + 0.25 * Math.sin(j * 2.3 + ph);
          const prof = [0, 0.32, 0.68, 1];
          const cols = [cTierra1, cTierra2, cRoca];
          for (let c2 = 0; c2 < 3; c2++) for (let j = 0; j < NV; j++) {
            const va = v0 + (v1 - v0) * j / NV, vb = v0 + (v1 - v0) * (j + 1) / NV;
            const za0 = c2 === 0 ? -0.35 : capa(j, prof[c2]), zb0 = c2 === 0 ? -0.35 : capa(j + 1, prof[c2]);
            const za1 = c2 === 2 ? -D : capa(j, prof[c2 + 1]), zb1 = c2 === 2 ? -D : capa(j + 1, prof[c2 + 1]);
            const g = 0.92 + 0.12 * hz(j * 7 + c2, 3), cc = cols[c2].clone().multiplyScalar(g);
            cara(tierra, [E(0, va, za1), E(0, vb, zb1), E(0, vb, zb0), E(0, va, za0)], cc, [ux, 0, -uy]);
          }
          // costados y fondo del bloque
          cara(tierra, [E(U0, v0, -D), E(0, v0, -D), E(0, v0, 0), E(U0, v0, 0)], cTierra2.clone().multiplyScalar(0.9), [uy, 0, ux]);
          cara(tierra, [E(U0, v1, -D), E(0, v1, -D), E(0, v1, 0), E(U0, v1, 0)], cTierra2.clone().multiplyScalar(0.9), [-uy, 0, -ux]);
          cara(tierra, [E(U0, v0, -D), E(U0, v1, -D), E(U0, v1, 0), E(U0, v0, 0)], cTierra2.clone().multiplyScalar(0.85), [-ux, 0, uy]);
          // la franja de tierra vegetal arriba de la cara
          cara(tierra, [E(0, v0, -0.35), E(0, v1, -0.35), E(0, v1, 0), E(0, v0, 0)], cPasto.clone().multiplyScalar(0.8), [ux, 0, -uy]);
          // piedras del corte (cajitas al azar en la cara)
          for (let q = 0; q < 26; q++) {
            const vv = v0 + 1 + (v1 - v0 - 2) * hz(q, 11), zz = -1.2 - (D - 1.8) * hz(q, 12), s2 = 0.18 + 0.32 * hz(q, 13);
            cj(tierra, -s2, 0.12, vv - s2, vv + s2 * (0.7 + 0.6 * hz(q, 14)), zz - s2 * 0.7, zz + s2 * 0.6, cRoca.clone().multiplyScalar(0.85 + 0.3 * hz(q, 15)));
          }
          // la tapa: acera alrededor del edificio, pasto atrás, bordillo
          cj(tierra, U0, 0, v0, v1, -0.05, 0, cPasto, { sinTope: false });
          cj(tierra, BU0 - 3.2, 0, VC - VB - 3.2, VC + VB + 3.2, 0, 0.12, cAcera);
          for (const vb2 of [VC - VB - 3.2, VC + VB + 3.2]) cj(tierra, BU0 - 3.2, 0, vb2 - 0.18, vb2 + 0.18, 0, 0.22, cAcera.clone().multiplyScalar(0.86));
          // EL EDIFICIO: zapatas en el suelo, columnas, losas con vigas de borde, núcleo, muros de costado, azotea
          const RU = [-0.9, -6.5, -12.6], VI = []; for (let i = 0; i < N; i++) VI.push(VC - VB + ME + i * S);
          for (const u of RU) for (const v of VI) {
            cj(obra, u - 0.9, u + 0.9, v - 0.9, v + 0.9, -1.25, -0.6, cZap, { tope: cZap.clone().multiplyScalar(1.08) });
            cj(obra, u - 0.55, u + 0.55, v - 0.55, v + 0.55, -0.6, 0.12, cZap.clone().multiplyScalar(0.94));
          }
          for (let pz = 0; pz <= NP; pz++) {
            const h = Z_LOSA + pz * PISO;
            cj(obra, BU0, UF, VC - VB, VC + VB, h - 0.3, h, cLosa, { tope: pz === NP ? cTecho : cLosa, frente: cViga, base: true });
            cj(obra, UF - 0.25, UF, VC - VB, VC + VB, h - 0.62, h - 0.3, cViga, { base: true });
            cj(obra, BU0, BU0 + 0.25, VC - VB, VC + VB, h - 0.62, h - 0.3, cViga, { base: true });
            if (pz === NP) break;
            for (const u of RU) for (const v of VI) cj(obra, u - 0.3, u + 0.3, v - 0.3, v + 0.3, h, h + PISO - 0.3, cCol);
            // muros de los costados (cortina de concreto) y el núcleo de escaleras
            for (const vs of [VC - VB, VC + VB - 0.25]) cj(obra, BU0, -7.0, vs, vs + 0.25, h, h + PISO - 0.3, cMuro);
            cj(obra, -12.2, -8.4, VC - 2.0, VC + 2.0, h, h + PISO - 0.3, cNucleo, { frente: cNucleo.clone().multiplyScalar(0.92) });
            // fachada de vidrio atrás, con montantes; ventanas encendidas de noche
            const NB = Math.max(3, Math.round(WB / 2.3));
            for (let b2 = 0; b2 < NB; b2++) {
              const va = VC - VB + WB * b2 / NB + 0.06, vb = VC - VB + WB * (b2 + 1) / NB - 0.06;
              const enc = noche && hz(pz * 31 + b2, 21) < 0.42;
              cara(enc ? luz : vid, [E(BU0 + 0.05, va, h + 0.1), E(BU0 + 0.05, vb, h + 0.1), E(BU0 + 0.05, vb, h + PISO - 0.4), E(BU0 + 0.05, va, h + PISO - 0.4)],
                enc ? cLuz : cVidrio, [-ux, 0, uy]);
            }
            // interior: escritorios, mamparas y una lámpara por crujía
            for (let q = 0; q < N - 1; q++) {
              if (hz(pz * 17 + q, 22) < 0.25) continue;
              const vm = VI[q] + S / 2, uu = -3.8 - 4.5 * hz(pz * 17 + q, 23);
              cj(mueb, uu - 0.6, uu + 0.6, vm - 0.9, vm + 0.9, h + 0.72, h + 0.78, cMesa);
              for (const dv of [-0.75, 0.75]) cj(mueb, uu - 0.05, uu + 0.05, vm + dv - 0.05, vm + dv + 0.05, h, h + 0.72, cMesa.clone().multiplyScalar(0.7));
              cj(mueb, uu - 0.9, uu - 0.85, vm - 1.0, vm + 1.0, h, h + 1.4, cMampara);
              if (noche) cj(luz, uu - 0.4, uu + 0.4, vm - 0.12, vm + 0.12, h + PISO - 0.42, h + PISO - 0.36, cLuz);
            }
          }
          // azotea: pretil, cuarto de máquinas y tinaco
          for (const [a0, a1, b0, b1] of [[BU0, UF, VC - VB, VC - VB + 0.2], [BU0, UF, VC + VB - 0.2, VC + VB], [UF - 0.2, UF, VC - VB, VC + VB], [BU0, BU0 + 0.2, VC - VB, VC + VB]])
            cj(obra, a0, a1, b0, b1, H, H + 0.9, cMuro);
          cj(obra, -12.0, -8.6, VC - 2.2, VC + 2.2, H, H + 2.6, cNucleo, { tope: cTecho });
          cil(obra, -5.0, VC + VB - 3.2, H, H + 1.6, 0.8, 16, cTinaco, cTinaco.clone().multiplyScalar(1.1));
          poner(tierra, { textura: 0.3, sombra: 0.85, desfase: 1 }, 2, true);
          poner(obra, { desfase: 1 }, 3, true);
          poner(mueb, { desfase: 1 }, 4, true);
          poner(vid, { alfa: noche ? 0.3 : 0.38, desfase: 1 }, 7, true);
          const L = poner(luz, { desfase: 2 }, 4, true);
          if (L && L.m.uniforms && L.m.uniforms.uBrillo) L.m.uniforms.uBrillo.value = 1.7;
          est.gem = { VC, H: HT, ph2: TAU * hz(5, 31), ph3: TAU * hz(6, 32) };
        }

        // ================= LAS FLECHAS DE IDA Y VUELTA =================
        if (e.flechas !== false) {
          const fl = malla.nueva();
          const def = [];   // {v0, h, L, cual: "g" | "b" | "t"}
          def.push({ u: 0.45, vc: 0, h: -D * 0.52, L: 6.0, cual: "g" });
          def.push({ u: -1.0, vc: 0, h: H + 2.6, L: 1.6, cual: "b" });
          if (e.comparar) def.push({ u: -1.0, vc: VC, h: H + 2.6, L: 6.0, cual: "t" });
          for (let q = 0; q < def.length; q++) for (let i = 0; i < 10; i++) { fl.pos.push(0, 0, 0); fl.col.push(cAc.r, cAc.g, cAc.b); }
          for (let q = 0; q < def.length; q++) {
            const o = q * 10;
            fl.idx.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 4, o + 5, o + 6, o + 7, o + 8, o + 9);
          }
          const m = malla.material({ alfa: 0.95, desfase: 8 });
          if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = oscuro || noche ? 1.8 : 1.3;
          const me = malla.poner(fl, m, 8);
          est.fl = { me, m, def };
        }
        est.DEF = DEF; est.E = E;
        return est;
      });
    },
    aplicar(t, e, ctx, est) {
      if (!est || typeof ctx.fase !== "function") return;
      const clave = e.pieza + "|" + e.t;
      for (const S of est) {
        if (S.clave !== clave) continue;
        const k = Math.min(1, S.env(t));
        if (k > 1e-4) ctx.fase(S.pid, "sacudir", Math.asin(k) / Math.PI);
      }
    },
    en(t, est, ctx) {
      if (!est) return;
      for (const S of est) {
        const k = Math.min(1, S.env(t));
        const g = S.g(t, k);
        // el gemelo: se enciende con un retraso y se calma más despacio (≈ 2.4 s) hasta quedar quieto
        const kT = S.I * liso(S.t0 + 0.3, S.t0 + 2.0, t) * (1 - liso(S.t1 - 0.8, S.t1 + 2.4, t));
        const gm = S.gem;
        const dT = (h) => {
          if (h <= 0.25 || !gm) return g;
          const f = Math.min(1, h / gm.H);
          return g + kT * (A_T1 * Math.sin(Math.PI / 2 * f) * Math.sin(TAU * F_T1 * t + gm.ph2)
            + A_T3 * Math.sin(1.5 * Math.PI * f) * Math.sin(TAU * F_T3 * t + gm.ph3));
        };
        const quieto = k <= 0 && kT <= 0;
        for (const q of S.DEF) {
          if (quieto && q.reposo) continue;
          const P = q.me.geometry.attributes.position.array, n = P.length / 3;
          for (let i = 0; i < n; i++) {
            const d = dT(q.hh[i]);
            P[i * 3] = q.base[i * 3] + S.VD[0] * d; P[i * 3 + 1] = q.base[i * 3 + 1]; P[i * 3 + 2] = q.base[i * 3 + 2] + S.VD[2] * d;
          }
          q.me.geometry.attributes.position.needsUpdate = true;
          q.reposo = quieto;
        }
        // las flechas: aparecen con la sacudida, van con lo que señalan y se apagan al calmarse
        if (S.fl) {
          const F = S.fl, P = F.me.geometry.attributes.position.array;
          const a = Math.max(liso(0.02, 0.25, k / Math.max(S.I, 1e-3)), gm ? liso(0.02, 0.25, kT / Math.max(S.I, 1e-3)) : 0);
          F.me.visible = a > 0.01;
          if (F.m.uniforms && F.m.uniforms.uAlfa) F.m.uniforms.uAlfa.value = 0.95 * a;
          if (F.me.visible) {
            const b = S.b(t, k);
            F.def.forEach((f, q) => {
              const d = f.cual === "g" ? g : f.cual === "b" ? b : dT(gm.H);
              const ga = f.cual === "t" ? a * liso(0.02, 0.3, kT / Math.max(S.I, 1e-3)) : a;
              const L = f.L * (0.35 + 0.65 * ga), c = f.vc + d, w = 0.22, hd = Math.min(1.3, 0.45 * L), hw = 0.75;
              const o = q * 30, pt = (j, v, z) => P.set(S.E(f.u, v, z), o + j * 3);
              pt(0, c - L + hd, f.h - w); pt(1, c + L - hd, f.h - w); pt(2, c + L - hd, f.h + w); pt(3, c - L + hd, f.h + w);
              pt(4, c + L - hd, f.h - hw); pt(5, c + L, f.h); pt(6, c + L - hd, f.h + hw);
              pt(7, c - L + hd, f.h - hw); pt(8, c - L + hd, f.h + hw); pt(9, c - L, f.h);
            });
            F.me.geometry.attributes.position.needsUpdate = true;
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
