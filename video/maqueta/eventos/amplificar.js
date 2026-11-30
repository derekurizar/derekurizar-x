// Evento «amplificar» (ficha: amplificar.json; reglas: scripts/maqueta_tipos/amplificar.py): sobre una `suelocorte`, la
// MISMA sacudida sube desde el fondo del corte. En la roca, frentes de onda cortos y chicos que llegan rápido arriba; en
// el suelo blando, los frentes se frenan al entrar a las capas y se ondulan cada vez más hacia arriba (ondas más largas y
// más grandes, × `contraste`), y ese lado del corte pasa a acento. El vaivén de los gemelos (el de la roca apenas tiembla;
// el del blando se mece más y más lento) lo dibuja la pieza: este evento le escribe su fase «sacudir» con la intensidad.
// Fase «estudio»: el sondeo de la perforadora se recorre de arriba abajo (una luz que baja y deja su estela); no sacude.
// - La geometría es la de video/maqueta/piezas/suelocorte.js (u: de la roca al blando; la cara es v = −WV; z sobre el
//   piso del terreno); el techo de la roca llega resuelto de suelocorte.py (`techo`). Lo que la pieza corre en cada
//   vértice (su sacudida) se repite aquí con las mismas constantes para que los frentes vayan pegados a las capas.
// Seek puro: cada frente nace en un segundo fijo (t0 + j·paso) y su altura es función de su edad. Sin colores escritos;
// sin texto ni números: ilustrativo (sin cifras de amplificación, periodos ni espesores).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  // la sacudida de la pieza (las mismas constantes que suelocorte.js: metros de maqueta, exagerados)
  const A_R = 0.14, F_R = 2.4, A_S = 1.0, F_S = 0.85;
  const V_R = 40, V_S = 13, PASO = 0.62, VIDA = 4.2, DU = 1.0, NZ = 9, EV = 0.55;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };

  MAQ.EVENTOS.amplificar = {
    orden: 46,
    armar(ctx, lista) {
      const { malla, tonos, hash, ES, lin, COL, metros, clamp } = ctx;
      const oscuro = ES.modo === 1, noche = !!ES.noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cAc = C("acento"), cOnda = tonos.muro.clone().lerp(tonos.linea, 0.35).multiplyScalar(oscuro || noche ? 1.25 : 1.0);
      const cOndaB = cOnda.clone().lerp(cAc, 0.85);
      const cHuella = cAc.clone().lerp(tonos.muro, 0.25);
      const est = [];
      for (const e of lista) {
        const K = e.tamano || 1, M = metros(1) * K, L = e.L || 60, WV = e.WV || 30, D = e.D || 40;
        const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const y0 = ctx.suelo(e.x, e.y), sem = (e.semilla || 1) * 7919 + (e.np || 0) * 104729, hz = (i, k) => hash(i + sem, k);
        const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const T = e.techo || [[-L, -1.5], [L, -1.5]];
        const techo = (u) => {
          if (u <= T[0][0]) return T[0][1];
          for (let i = 1; i < T.length; i++) if (u <= T[i][0]) { const a = T[i - 1], b = T[i], f = (u - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * f; }
          return T[T.length - 1][1];
        };
        const wB = (u) => liso(-18, 14, u);
        const cS = (u, z) => { const hs = -techo(u); return wB(u) * Math.pow(clamp((Math.min(z, 0) + hs) / Math.max(hs, 1), 0, 1), 1.3); };
        const t0 = e.t, dur = Math.max(0.5, e.dur || 6), t1 = t0 + dur, I = e.intensidad === undefined ? 0.8 : e.intensidad;
        const CON = e.contraste || 2.5, ph = e.ph || 0, v1 = -WV - 0.55, v2 = -WV - 0.75;
        const S = { D, clave: e.pieza + "|" + e.t + "|" + e.fase, pid: e.pieza, fase: e.fase, t0, t1, dur, I, CON, ph, queda: e.queda !== false, E, techo, wB, cS, v1, v2 };
        S.env = (t) => I * liso(t0, t0 + 0.8, t) * (1 - liso(t1 - 1.4, t1, t));
        if (e.fase === "estudio") {
          // ---- el sondeo que se recorre: estela (columna en la cara) y la luz que baja
          const u = e.u_perf === undefined ? 3.6 : e.u_perf, zs = e.z_sondeo === undefined ? -20 : e.z_sondeo;
          const est1 = malla.nueva(), luz = malla.nueva();
          for (const [acc, c, n] of [[est1, cHuella, 4], [luz, cAc, 4]]) {
            for (let q = 0; q < n; q++) { acc.pos.push(0, 0, 0); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(0, 1, 2, 0, 2, 3);
          }
          // la corona de la luz: un anillo de 16 lados alrededor del punto que baja
          const NA = 16, b0 = luz.pos.length / 3;
          for (let q = 0; q < NA * 2; q++) { luz.pos.push(0, 0, 0); luz.col.push(cAc.r, cAc.g, cAc.b); }
          for (let q = 0; q < NA; q++) { const a = b0 + 2 * q, b = b0 + 2 * ((q + 1) % NA); luz.idx.push(a, b, b + 1, a, b + 1, a + 1); }
          const mE = malla.material({ alfa: 0.6, desfase: 6 }), mL = malla.material({ desfase: 7 });
          if (mL.uniforms && mL.uniforms.uBrillo) mL.uniforms.uBrillo.value = oscuro || noche ? 1.9 : 1.45;
          S.est = { u, zs, NA, mE: malla.poner(est1, mE, 6), mL: malla.poner(luz, mL, 7) };
          est.push(S);
          continue;
        }
        // ---- el lado blando en acento: una lámina sobre la cara, de la roca al piso, que se mece con las capas
        const US = []; for (let u = -16; u <= L - 0.5; u += DU) US.push(u);
        const tinte = malla.nueva(), NUt = US.length;
        for (let j = 0; j < NUt; j++) {
          const w = wB(US[j]);
          for (let i = 0; i <= NZ; i++) { const g = (0.55 + 0.45 * w) * (0.92 + 0.12 * hz(j * 13 + i, 5)); tinte.pos.push(0, 0, 0); tinte.col.push(cAc.r * g, cAc.g * g, cAc.b * g); }
        }
        for (let j = 0; j < NUt - 1; j++) for (let i = 0; i < NZ; i++) {
          const a = j * (NZ + 1) + i, b = a + NZ + 1; tinte.idx.push(a, b, b + 1, a, b + 1, a + 1);
        }
        const mT = malla.material({ alfa: 0.4, desfase: 5 });
        S.tinte = { US, NU: NUt, m: malla.poner(tinte, mT, 5), mat: mT };
        // ---- los frentes de onda: cintas sobre la cara (dos filas por columna), color de la roca al acento
        const UF = []; for (let u = -L + 0.5; u <= L - 0.5; u += DU) UF.push(u);
        const NF = Math.ceil(VIDA / PASO) + 1, NU = UF.length, fr = malla.nueva();
        for (let f = 0; f < NF; f++) for (let j = 0; j < NU; j++) {
          const w = wB(UF[j]), c = cOnda.clone().lerp(cOndaB, w);
          for (let q = 0; q < 2; q++) { fr.pos.push(0, 0, 0); fr.col.push(c.r, c.g, c.b); }
        }
        for (let f = 0; f < NF; f++) for (let j = 0; j < NU - 1; j++) {
          const a = (f * NU + j) * 2, b = a + 2; fr.idx.push(a, b, b + 1, a, b + 1, a + 1);
        }
        const mF = malla.material({ desfase: 7 });
        if (mF.uniforms && mF.uniforms.uBrillo) mF.uniforms.uBrillo.value = oscuro || noche ? 1.7 : 1.3;
        S.fr = { UF, NU, NF, m: malla.poner(fr, mF, 7), fz: Array.from({ length: 64 }, (_, j) => TAU * hz(j, 7)) };
        est.push(S);
      }
      return est;
    },
    aplicar(t, e, ctx, est) {
      // la sacudida de los gemelos la dibuja la pieza: su fase «sacudir» (k = sen(π·fase) en la pieza → fase = asen(k)/π)
      if (!est || typeof ctx.fase !== "function") return;
      const clave = e.pieza + "|" + e.t + "|" + e.fase;
      for (const S of est) {
        if (S.clave !== clave || S.fase === "estudio") continue;
        const k = Math.min(1, S.env(t));
        if (k > 1e-4) ctx.fase(S.pid, "sacudir", Math.asin(k) / Math.PI);
      }
    },
    en(t, est, ctx) {
      if (!est) return;
      const clamp = ctx.clamp;
      const dX = (S, u, z, k) => (k > 0 ? k * A_R * Math.sin(TAU * F_R * t + S.ph) + S.cS(u, z) * k * A_S * Math.sin(TAU * F_S * t + 0.4 * S.ph) : 0);
      for (const S of est) {
        const E = S.E;
        if (S.est) {
          // ---- estudio: la luz baja por el sondeo (80 % del evento) y la estela se queda
          const Q = S.est, f = liso(S.t0, S.t0 + 0.8 * S.dur, t), vis = t >= S.t0 && (S.queda || t < S.t1 + 1);
          Q.mE.visible = vis && f > 0.01; Q.mL.visible = vis && t < S.t1 + 0.4;
          if (!vis) continue;
          const z = Q.zs * f, u = Q.u, pE = Q.mE.geometry.attributes.position.array;
          pE.set(E(u - 0.32, S.v1, z), 0); pE.set(E(u + 0.32, S.v1, z), 3); pE.set(E(u + 0.32, S.v1, 0), 6); pE.set(E(u - 0.32, S.v1, 0), 9);
          Q.mE.geometry.attributes.position.needsUpdate = true;
          const pL = Q.mL.geometry.attributes.position.array, pul = 0.75 + 0.25 * Math.sin(TAU * 1.6 * t);
          pL.set(E(u - 0.55, S.v2, z - 0.6), 0); pL.set(E(u + 0.55, S.v2, z - 0.6), 3); pL.set(E(u + 0.55, S.v2, z + 0.6), 6); pL.set(E(u - 0.55, S.v2, z + 0.6), 9);
          for (let q = 0; q < Q.NA; q++) {
            const a = TAU * q / Q.NA, ca = Math.cos(a), sa = Math.sin(a), r0 = 1.0 * pul, r1 = 1.35 * pul;
            pL.set(E(u + r0 * ca, S.v2, z + r0 * sa), 12 + q * 6); pL.set(E(u + r1 * ca, S.v2, z + r1 * sa), 12 + q * 6 + 3);
          }
          Q.mL.geometry.attributes.position.needsUpdate = true;
          continue;
        }
        const k = Math.min(1, S.env(t));
        // ---- el lado blando pasa a acento (y se mece con sus capas)
        const Tn = S.tinte, aA = 0.42 * liso(S.t0 + 0.2 * S.dur, S.t0 + 0.5 * S.dur, t) * (S.queda ? 1 : 1 - liso(S.t1, S.t1 + 1.0, t));
        Tn.m.visible = aA > 0.004;
        if (Tn.m.visible) {
          if (Tn.mat.uniforms && Tn.mat.uniforms.uAlfa) Tn.mat.uniforms.uAlfa.value = aA;
          const P = Tn.m.geometry.attributes.position.array;
          for (let j = 0; j < Tn.NU; j++) {
            const u = Tn.US[j], zb = S.techo(u), zt = -0.25;
            for (let i = 0; i <= NZ; i++) { const z = zb + (zt - zb) * i / NZ; P.set(E(u + dX(S, u, z, k), S.v1, z), (j * (NZ + 1) + i) * 3); }
          }
          Tn.m.geometry.attributes.position.needsUpdate = true;
        }
        // ---- los frentes: nacen abajo cada PASO segundos mientras dura la sacudida y suben; en el blando se frenan y crecen
        const F = S.fr, P = F.m.geometry.attributes.position.array;
        const jMax = Math.floor((S.t1 - 1.0 - S.t0) / PASO);
        let algo = false;
        for (let f = 0; f < F.NF; f++) {
          // la ranura f lleva el frente j ≡ f (mod NF) más reciente ya nacido
          const jAct = Math.floor((t - S.t0) / PASO);
          let j = jAct - (((jAct - f) % F.NF) + F.NF) % F.NF;
          const te = S.t0 + j * PASO, edad = t - te;
          const vivo = j >= 0 && j <= jMax && edad >= 0 && edad < VIDA;
          const kE = vivo ? Math.min(1, S.env(te + 0.3) + 0.15 * S.I * liso(S.t0, S.t0 + 0.3, te + 0.3)) : 0;
          const fph = F.fz[(j % 64 + 64) % 64];
          for (let q = 0; q < F.NU; q++) {
            const u = F.UF[q], w = S.wB(u), zt = S.techo(u), o = (f * F.NU + q) * 6;
            let z = -1e3, th = 0;
            if (kE > 0.01) {
              // sube rápido por la roca y, al entrar a la capa blanda, se frena (más cuanto más blando es el lado)
              const zR = -S.D + V_R * edad, vB = V_R + (V_S - V_R) * w;
              z = zR <= zt ? zR : zt + (edad - (zt + S.D) / V_R) * vB;
              const hs = Math.max(1, -zt), sube = w > 0.05 && z > zt ? clamp((z - zt) / hs, 0, 1) : 0;
              const lam = 4.5 + 13.5 * w, fr = F_R + (F_S - F_R) * w;
              const amp = kE * (0.22 * (1 - 0.4 * w) + w * 0.5 * S.CON * Math.pow(sube, 1.1));
              z += amp * Math.sin(TAU * (u / lam - fr * t) + fph);
              th = (0.32 + 0.3 * w + 0.25 * sube) * liso(0, 0.12, edad) * (1 - liso(-2.6, -0.35, z)) * Math.min(1, 0.4 + kE) * (1 - liso(S.t1 - 0.3, S.t1 + 0.7, t));
              z = Math.min(z, -0.35);
            }
            if (th < 0.01) { const Pz = E(u, S.v2, -0.5); P.set(Pz, o); P.set(Pz, o + 3); continue; }
            algo = true;
            const du = u + dX(S, u, z, k);
            P.set(E(du, S.v2, z - th), o); P.set(E(du, S.v2, z + th), o + 3);
          }
        }
        F.m.visible = algo;
        F.m.geometry.attributes.position.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
