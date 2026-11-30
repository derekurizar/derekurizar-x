// Evento «cargar» (ficha: cargar.json; reglas: scripts/maqueta_tipos/cargar.py): sobre una `estructuraobra`, la
// TRAYECTORIA DE CARGA de cada estructura. Una flecha horizontal entra en cada losa (más grande arriba), la viga de esa
// losa se enciende de lado a lado y de cada losa sale un pulso de luz que baja piso por piso: por las cuatro columnas
// del frente (marcos) o por los tres machones del muro del frente (muros), dejando su rastro (más intenso abajo, donde
// se suma lo de las losas de arriba). Al llegar abajo se enciende el cimiento (zapatas, pedestales y viga de amarre; o
// la placa con sus vigas de borde) y se queda. Mientras la fuerza actúa, un contorno fantasma de la estructura se
// inclina apenas (y el rastro con él); al terminar vuelve a plomo.
// - La geometría es la de video/maqueta/piezas/estructuraobra.js (u: de los marcos a los muros; la cara del corte es
//   v = −WV; z sobre el piso de la obra); el centro de cada estructura y sus constantes llegan de cargar.py.
// - Todo se dibuja en un plano justo delante de la cara del corte (v = −WV − 0.32): se lee de frente (azimut = rumbo).
// - Escribe la fase «inclinar» de la pieza (0–1) por si la pieza la lee; hoy la pieza no se inclina (va en `nucleo`).
// Seek puro: cada pulso nace en un segundo fijo y su altura es función de su edad. Sin colores escritos; sin texto ni
// números: ilustrativo (sin coeficientes, cifras de fuerza ni porcentajes de reparto).
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const CU = [-6.6, -2.2, 2.2, 6.6];                 // las columnas del frente (u respecto al centro; las de la pieza)
  const FB = 0.24, FL = 0.8;                         // fracción de la ventana: nacen los pulsos · el de arriba llega abajo

  MAQ.EVENTOS.cargar = {
    orden: 47,
    armar(ctx, lista) {
      const { malla, tonos, ES, lin, COL, metros } = ctx;
      const oscuro = ES.modo === 1, noche = !!ES.noche, vivo = oscuro || noche;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cAc = C("acento"), cPulso = cAc.clone().multiplyScalar(vivo ? 1.25 : 1.1);
      const cFant = tonos.linea.clone().lerp(cAc, 0.45);
      const cCim = cAc.clone().lerp(tonos.muro, 0.12);
      const est = [];
      // un cuadrilátero que se mueve: 4 vértices de un color; su posición se escribe cada cuadro
      const reservar = (acc, c, g = 1) => {
        const q = acc.pos.length / 3;
        for (let i = 0; i < 4; i++) { acc.pos.push(0, 0, 0); acc.col.push(c.r * g, c.g * g, c.b * g); }
        acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        return q;
      };
      const mat = (op, brillo) => { const m = malla.material(op); if (brillo && m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = brillo; return m; };
      for (const e of lista) {
        const K = e.tamano || 1, M = metros(1) * K, WV = e.WV || 26, VB0 = e.VB0 || -25.4, PISO = e.PISO || 3.2, HU = e.HU || 7;
        const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), y0 = ctx.suelo(e.x, e.y), D = 8;
        const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const vO = -WV - 0.32;
        const E = (u, z) => { const [x, y] = W2(u, vO); return [x, y0 + (D + z) * M, -y]; };
        const N = Math.max(3, Math.min(10, e.pisos | 0)), I = e.intensidad === undefined ? 0.6 : e.intensidad;
        const sis = e.sistemas && e.sistemas.length ? e.sistemas : ["marcos", "muros"];
        const t0 = e.t, dur = Math.max(0.5, e.dur || 8), t1 = t0 + dur, dos = sis.length === 2 && e.orden !== "simultaneo";
        sis.forEach((s, js) => {
          const uc = e.centros && e.centros[s] !== undefined ? e.centros[s] : (s === "marcos" ? -21 : 21);
          const a = dos ? t0 + js * dur / 2 : t0, w = dos ? dur / 2 : dur;
          const marcos = s === "marcos", H = marcos ? N * PISO + 0.25 : N * PISO;
          const zf = marcos ? -2.15 : -1.25;
          // por dónde baja: las 4 columnas del frente o los 3 machones del muro del frente (entre los vanos)
          const vias = marcos ? CU.map((du) => [uc + du - 0.26, uc + du + 0.26])
            : [[uc - HU, uc - 4.6], [uc - 2.4, uc + 2.4], [uc + 4.6, uc + HU]];
          const ZL = []; for (let i = 1; i <= N; i++) ZL.push(i * PISO + (marcos ? 0.12 : 0.1));
          const vel = (ZL[N - 1] - zf) / ((FL - FB) * w);
          const sN = a + FB * w, sp = (i) => sN + (N - 1 - i) * 0.5 * PISO / vel;   // nace el pulso de la losa i (0 = la de abajo)
          // segmentos del rastro: 0 = del cimiento al piso, k = entre la losa k−1 y la k
          const SEG = [[zf, 0]]; for (let k = 1; k <= N; k++) SEG.push([(k - 1) * PISO + (k === 1 ? 0 : 0.12), k * PISO + 0.12]);
          const fl = malla.nueva(), ra = malla.nueva(), pu = malla.nueva(), fa = malla.nueva(), ci = malla.nueva(), vi = malla.nueva();
          const S = { a, w, t1: a + w, fin: t1, I, H, zf, vias, ZL, vel, sp, SEG, N, uc, HU, marcos, E, PISO, pid: e.pieza, clave: e.pieza + "|" + e.t + "|" + s, queda: e.queda !== false };
          // flechas: cuerpo + punta por losa
          S.fl = ZL.map((z, i) => ({ c: reservar(fl, cAc, 0.9 + 0.1 * i / N), p: reservar(fl, cAc) }));
          // vigas que se encienden de izquierda a derecha
          S.vi = ZL.map(() => reservar(vi, cAc, 0.95));
          // rastro: por vía y segmento, más intenso abajo (lleva lo de las losas de arriba)
          S.ra = vias.map(() => SEG.map((_, k) => reservar(ra, cAc, 0.55 + 0.45 * (k === 0 ? 1 : (N - k + 1) / N))));
          // pulsos: por losa y vía
          S.pu = ZL.map(() => vias.map(() => reservar(pu, cPulso)));
          // el contorno fantasma: líneas verticales (columnas o bordes del cajón) y una por losa
          const VER = marcos ? CU.map((du) => uc + du) : [uc - HU, uc + HU];
          S.VER = VER; S.fv = VER.map(() => reservar(fa, cFant)); S.fh = [0, ...ZL].map(() => reservar(fa, cFant));
          // el cimiento: lo que se enciende (cajas en la cara del corte)
          const CB = marcos
            ? [...CU.map((du) => [uc + du - 1.2, uc + du + 1.2, -2.45, -1.85]), ...CU.map((du) => [uc + du - 0.32, uc + du + 0.32, -1.85, 0]), [uc - HU, uc + HU, -0.95, -0.4]]
            : [[uc - HU - 0.4, uc + HU + 0.4, -0.9, 0], [uc - HU - 0.4, uc - HU + 0.7, -1.6, -0.9], [uc - 0.5, uc + 0.5, -1.6, -0.9], [uc + HU - 0.7, uc + HU + 0.4, -1.6, -0.9], [uc - HU - 0.4, uc + HU + 0.4, -1.6, -1.4]];
          S.CB = CB; S.ci = CB.map(() => reservar(ci, cCim));
          const mF = mat({ desfase: 8 }, vivo ? 1.6 : 1.25), mV = mat({ alfa: 0.85, desfase: 7 }, vivo ? 1.5 : 1.2);
          const mR = mat({ alfa: 0.5, desfase: 6 }, vivo ? 1.4 : 1.1), mP = mat({ desfase: 9 }, vivo ? 2.0 : 1.55);
          const mA = mat({ alfa: 0.55, desfase: 5 }), mC = mat({ alfa: 0.7, desfase: 7 }, vivo ? 1.7 : 1.3);
          S.m = { fl: malla.poner(fl, mF, 8), vi: malla.poner(vi, mV, 7), ra: malla.poner(ra, mR, 6), pu: malla.poner(pu, mP, 9), fa: malla.poner(fa, mA, 5), ci: malla.poner(ci, mC, 7) };
          S.mat = { ra: mR, ci: mC, fa: mA, vi: mV, fl: mF };
          est.push(S);
        });
      }
      return est;
    },
    aplicar(t, e, ctx, est) {
      // la pieza se inclinaría por su fase «inclinar» (si la lee): la escribimos con la envolvente de la carga
      if (!est || typeof ctx.fase !== "function") return;
      const pre = e.pieza + "|" + e.t + "|";
      for (const S of est) {
        if (S.clave.indexOf(pre) !== 0) continue;
        const k = S.I * liso(S.a + 0.1 * S.w, S.a + 0.3 * S.w, t) * (1 - liso(S.a + 0.82 * S.w, S.t1, t));
        if (k > 1e-4) ctx.fase(S.pid, "inclinar", k);
      }
    },
    en(t, est, ctx) {
      if (!est) return;
      for (const S of est) {
        const { E, a, w, N, H } = S;
        const f = (t - a) / w;
        const visto = t >= a && (S.queda || t < S.t1 + 1.0);
        for (const k of Object.keys(S.m)) S.m[k].visible = visto;
        if (!visto) continue;
        const sale = S.queda ? 0 : liso(S.t1, S.t1 + 1.0, t);
        // la inclinación: apenas, del lado al que empuja la flecha, con un vaivén leve mientras actúa
        const envI = liso(0.1, 0.3, f) * (1 - liso(0.82, 1.0, f));
        const lean = S.I * 1.1 * envI * (1 + 0.12 * Math.sin(TAU * 0.9 * (t - a)));
        const sh = (z) => (z > 0 ? lean * Math.pow(Math.min(1, z / H), 1.2) : 0);
        const P = {}; for (const k of Object.keys(S.m)) P[k] = S.m[k].geometry.attributes.position.array;
        const nada = (arr, q) => { const o = E(S.uc, -50); for (let i = 0; i < 4; i++) arr.set(o, (q + i) * 3); };
        // cuadrilátero inclinado (u0..u1 × z0..z1), cada esquina con su corrimiento
        const quad = (arr, q, u0, u1, z0, z1, conSh = true) => {
          const d0 = conSh ? sh(z0) : 0, d1 = conSh ? sh(z1) : 0;
          arr.set(E(u0 + d0, z0), q * 3); arr.set(E(u1 + d0, z0), (q + 1) * 3); arr.set(E(u1 + d1, z1), (q + 2) * 3); arr.set(E(u0 + d1, z1), (q + 3) * 3);
        };
        // ---- las flechas: crecen hacia la losa (más grandes arriba); al final se van
        const gF = liso(0.0, 0.18, f) * (1 - liso(0.86, 1.0, f));
        const uL = S.uc - S.HU - 0.25;
        S.ZL.forEach((z, i) => {
          const F = S.fl[i], h = 0.5 + 0.5 * (i + 1) / N, len = (2.0 + 6.5 * S.I * (i + 1) / N) * gF;
          if (len < 0.15) { nada(P.fl, F.c); nada(P.fl, F.p); return; }
          const tip = uL + sh(z), hp = Math.min(len, 1.1 * h);
          quad(P.fl, F.c, tip - len, tip - hp + 0.05, z - 0.17 * h, z + 0.17 * h, false);
          P.fl.set(E(tip - hp, z - 0.55 * h), F.p * 3); P.fl.set(E(tip, z), (F.p + 1) * 3); P.fl.set(E(tip, z), (F.p + 2) * 3); P.fl.set(E(tip - hp, z + 0.55 * h), (F.p + 3) * 3);
        });
        // ---- la viga de cada losa se enciende de lado a lado al llegar la flecha
        S.ZL.forEach((z, i) => {
          const g = liso(0.14 + 0.02 * (N - 1 - i) / N, 0.26, f);
          const a0 = S.uc - S.HU, a1 = a0 + 2 * S.HU * g;
          if (g < 0.01) { nada(P.vi, S.vi[i]); return; }
          quad(P.vi, S.vi[i], a0, a1, z - (S.marcos ? 0.55 : 0.3), z + 0.15);
        });
        if (S.mat.vi.uniforms && S.mat.vi.uniforms.uAlfa) S.mat.vi.uniforms.uAlfa.value = 0.85 * (1 - 0.55 * liso(0.86, 1.0, f)) * (1 - sale);
        // ---- los pulsos y el rastro que dejan
        const zp = S.ZL.map((z, i) => { const ed = t - S.sp(i); return ed < 0 ? null : z - S.vel * ed; });
        S.vias.forEach(([u0, u1], jv) => {
          S.SEG.forEach(([zlo, zhi], k) => {
            let zmin = Infinity;
            S.ZL.forEach((z, i) => { if (zp[i] !== null && z >= zhi - 0.2) zmin = Math.min(zmin, Math.max(S.zf, zp[i])); });
            if (!(zmin < zhi)) { nada(P.ra, S.ra[jv][k]); return; }
            quad(P.ra, S.ra[jv][k], u0, u1, Math.max(zlo, zmin), zhi);
          });
          S.ZL.forEach((z, i) => {
            const q = S.pu[i][jv], zz = zp[i];
            if (zz === null || zz <= S.zf + 0.05 || t > S.t1) { nada(P.pu, q); return; }
            const hb = S.marcos ? 1.3 : 0.7, ex = S.marcos ? 0.14 : 0.0;
            quad(P.pu, q, u0 - ex, u1 + ex, Math.max(S.zf, zz - hb / 2), zz + hb / 2);
          });
        });
        if (S.mat.ra.uniforms && S.mat.ra.uniforms.uAlfa) S.mat.ra.uniforms.uAlfa.value = 0.5 * (1 - 0.45 * liso(0.86, 1.0, f)) * (1 - sale);
        // ---- el contorno fantasma (solo mientras se inclina)
        const aF = 0.55 * liso(0.08, 0.2, f) * (1 - liso(0.85, 1.0, f));
        S.m.fa.visible = aF > 0.01;
        if (S.mat.fa.uniforms && S.mat.fa.uniforms.uAlfa) S.mat.fa.uniforms.uAlfa.value = aF;
        if (S.m.fa.visible) {
          S.VER.forEach((u, i) => quad(P.fa, S.fv[i], u - 0.07, u + 0.07, 0, H));
          [0, ...S.ZL].forEach((z, i) => quad(P.fa, S.fh[i], S.uc - S.HU, S.uc + S.HU, z - 0.06, z + 0.06));
        }
        // ---- el cimiento: se enciende con cada pulso que llega y se queda
        let lleg = 0, dest = 0;
        S.ZL.forEach((z, i) => {
          const ta = S.sp(i) + (z - S.zf) / S.vel;     // cuándo llega el pulso de la losa i
          lleg += liso(ta - 0.15, ta + 0.25, t);
          dest = Math.max(dest, Math.exp(-Math.pow((t - ta) / 0.18, 2)));
        });
        const gC = lleg / N;
        S.m.ci.visible = gC > 0.01;
        if (S.mat.ci.uniforms && S.mat.ci.uniforms.uAlfa) S.mat.ci.uniforms.uAlfa.value = Math.min(0.92, 0.25 + 0.5 * gC + 0.2 * dest * (t <= S.t1 ? 1 : 0)) * (1 - sale);
        if (S.mat.ci.uniforms && S.mat.ci.uniforms.uBrillo) S.mat.ci.uniforms.uBrillo.value = (ctx.ES.modo === 1 || ctx.ES.noche ? 1.5 : 1.15) + 0.5 * dest;
        S.CB.forEach(([u0, u1, z0, z1], i) => quad(P.ci, S.ci[i], u0 - 0.05, u1 + 0.05, z0 - 0.04, z1 + 0.04, false));
        for (const k of Object.keys(S.m)) S.m[k].geometry.attributes.position.needsUpdate = true;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
