// Evento «abatir» (ficha: abatir.json; reglas: scripts/maqueta_tipos/abatir.py): los pozos de una `acuiferocorte`
// bombean y el nivel del agua se hunde. PRIMERO en un CONO alrededor de cada pozo que bombea (el embudo se ahonda; con
// `conos`), LUEGO ENTERO (el nivel de la capa porosa baja de `de` a `a`). Con `alargar`, el TUBO de ese pozo baja
// persiguiendo el agua: el tramo nuevo (en el acento), la bomba que baja al fondo, el cable que la sigue y el agua que
// vuelve a subir en pulsos. Ilustrativo: sin metros, radios ni profundidades.
// - El nivel ENTERO lo dibuja la pieza: este evento le escribe su fase «bajar» (ctx.fase), invertida para que la pieza
//   quede en el nivel del evento. El cono que se ahonda va sobre la CARA DEL FRENTE: una franja de capa ya escurrida
//   (más clara) entre el nivel de la pieza y el del evento, y la línea del agua encima, en el nivel nuevo.
// - La geometría es la de video/maqueta/piezas/acuiferocorte.js (MAQ.ACUIFEROCORTE y la misma cuenta de los pozos).
// Seek puro: el nivel, el cono y el tubo son funciones de t (la cadena de eventos se fija al armar). Sin colores escritos.
(function (MAQ) {
  const A_CONO = 22, R_CONO = 30, AX = 26, P1 = 0.45, DU = 1.5, NGOTAS = 22, TAU = 2 * Math.PI;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const faseP = (s) => ((s * 0.6180339887) % 1) * TAU;
  const sello0 = (u, ph) => -126 + 4 * Math.sin(u / 70 + ph) + 2 * Math.sin(u / 23 + 2 * ph);

  MAQ.EVENTOS.abatir = {
    orden: 46,
    armar(ctx, lista) {
      const { THREE, malla, tonos, sombra, hash, ES, lin, COL, metros, clamp, suave } = ctx;
      const AC = MAQ.ACUIFEROCORTE;
      if (!AC) return { piezas: [] };
      const oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const cPoroso = C("tierra_alta").lerp(tonos.arena, 0.45).multiplyScalar(oscuro ? 1.0 : 0.96);
      const cEscurrido = cPoroso.clone().lerp(tonos.arena, 0.22).lerp(tonos.muro, 0.08);
      const cFranja = cPoroso.clone().lerp(tonos.agua, 0.25).multiplyScalar(0.92);
      const cNivel = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 2.0 : 1.2);
      const cAguaV = tonos.agua.clone().lerp(C("costa"), 0.5).multiplyScalar(oscuro ? 2.2 : 1.25);
      const cTubo = tonos.asfalto.clone().lerp(tonos.pavimento, 0.55).multiplyScalar(oscuro ? 1.25 : 1.05);
      const cNuevo = cTubo.clone().lerp(C("acento"), 0.55).multiplyScalar(oscuro ? 1.15 : 1.0);
      const cBomba = tonos.secundario.clone().lerp(tonos.linea, 0.25), cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.6).multiplyScalar(0.6);
      const OCT = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;

      const porPieza = new Map();
      for (const e of [...lista].sort((a, b) => a.t - b.t)) {
        if (!porPieza.has(e.pieza)) porPieza.set(e.pieza, []);
        porPieza.get(e.pieza).push(e);
      }
      const piezas = [];
      for (const [pid, evs] of porPieza) {
        const e0 = evs[0], K = e0.tamano || 1, M = metros(1) * K, ph = faseP(e0.semilla), CERRO = !!e0.cerro;
        const r = e0.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = e0.semilla * 7919 + (e0.np || 0) * 104729, hz = (i, k) => hash(i + sem, k);
        const y0 = ctx.suelo(e0.x, e0.y);
        const W2 = (u, v) => [e0.x + (u * ux - v * uy) * M, e0.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (AC.D + z) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const loma = (u) => (CERRO ? 12 * liso(60, 200, u) : 0);
        const PZ = AC.pozosU(clamp(e0.pozos | 0, 1, 6), clamp(e0.hondos | 0, 0, 3), CERRO);
        const POZOS = PZ.u.map((u, i) => ({ u, hondo: PZ.hondo[i], zf: PZ.hondo[i] ? -200 - 8 * hz(i, 1) : -92 - 12 * hz(i, 2) }));
        // ---- la cadena: el nivel (0–1) y lo que se ahonda el cono en cada segundo
        const segs = evs.map((e) => {
          const t0 = e.t, t1 = e.t + Math.max(0.1, e.dur || 0), tm = e.conos ? t0 + P1 * (t1 - t0) : t0;
          return { t0, t1, tm, de: e.de, a: e.a, conos: !!e.conos, queda: e.queda !== false };
        });
        const nivel = (t) => {
          let n = segs[0].de;
          for (const s of segs) { if (t < s.t0) break; n = t >= s.t1 ? s.a : t < s.tm ? s.de : s.de + (s.a - s.de) * suave(s.tm, s.t1, t); }
          return n;
        };
        const extra = (t) => {
          let x = 0;
          for (const s of segs) {
            if (!s.conos || t < s.t0) continue;
            const v = t < s.tm ? suave(s.t0, s.tm, t) : t < s.t1 ? 1 - 0.6 * suave(s.tm, s.t1, t) : s.queda ? 0.4 : 0.4 * (1 - suave(s.t1, s.t1 + 1.2, t));
            x = Math.max(x, AX * v);
          }
          return x;
        };
        const n0 = e0.nivel, nf = e0.nivel_final === null || e0.nivel_final === undefined ? null : e0.nivel_final;
        const aFase = (n) => (nf === null ? (n0 > 0 ? (1 - n / n0) / 0.7 : 0) : Math.abs(nf - n0) > 1e-6 ? (n - n0) / (nf - n0) : 0);
        const zbDe = (n) => -22 - (1 - n) * 96;
        const zb0 = zbDe(segs[0].de);
        const ia = evs.find((e) => e.alargar !== null && e.alargar !== undefined);
        const iA = ia ? clamp(ia.alargar | 0, 0, POZOS.length - 1) : -1;
        const tA = ia ? ia.t : Infinity;

        // ================= la cara del frente: la franja escurrida y la línea del agua (columnas a lo largo de u)
        const US = [];
        for (let u = -AC.L + 0.6; u <= AC.L - 0.6; u += DU) US.push(u);
        const NU = US.length, lS = sombra(uy, 0, ux);
        const franja = malla.nueva(), linea = malla.nueva();
        for (let j = 0; j < NU; j++) {
          const g = 0.9 + 0.16 * hz(j, 41);
          // tres filas: el nivel nuevo (con su franja húmeda), un poco arriba, y el nivel de la pieza
          for (const [c, k] of [[cFranja, 1.0], [cEscurrido, g], [cEscurrido, g * 1.03]]) { franja.pos.push(0, 0, 0); franja.col.push(c.r * k * lS, c.g * k * lS, c.b * k * lS); }
          for (let q = 0; q < 2; q++) { linea.pos.push(0, 0, 0); linea.col.push(cNivel.r, cNivel.g, cNivel.b); }
        }
        for (let j = 0; j < NU - 1; j++) {
          const a = 3 * j, b = a + 3;
          franja.idx.push(a, b, b + 1, a, b + 1, a + 1, a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
          const c = 2 * j, d = c + 2;
          linea.idx.push(c, d, d + 1, c, d + 1, c + 1);
        }
        const mFr = malla.poner(franja, malla.material({ desfase: 3 }), 4);
        const matL = malla.material({ desfase: 4 });
        if (matL.uniforms && matL.uniforms.uBrillo) matL.uniforms.uBrillo.value = oscuro ? 1.6 : 1.25;
        const mLi = malla.poner(linea, matL, 5);

        // ================= el tubo que se alarga (con alargar): tramo nuevo, bomba, cable, manguito y gotas
        let tubo = null;
        if (iA >= 0) {
          const q = POZOS[iA], u = q.u, v0 = -AC.WV;
          const din = malla.nueva(), VD = [];   // VD: [u, v, ancla (0 = el fondo de antes, 1 = el fondo nuevo), dz]
          const cil = (acc, R, n, col, a, b, du, dv, tapa) => {
            for (let s = 0; s < n; s++) {
              const a0 = TAU * s / n, a1 = TAU * (s + 1) / n, am = (a0 + a1) / 2, w = wd(Math.cos(am), Math.sin(am), 0);
              const k = sombra(w[0], w[1], w[2]), c = col.clone().multiplyScalar(k), base = acc.pos.length / 3;
              for (const [ang, z] of [[a0, a], [a1, a], [a1, b], [a0, b]]) {
                acc.pos.push(0, 0, 0); acc.col.push(c.r, c.g, c.b);
                VD.push([u + du + R * Math.cos(ang), v0 + dv + R * Math.sin(ang), z[0], z[1]]);
              }
              acc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
              if (tapa) {
                const ct = col.clone().multiplyScalar(sombra(0, 1, 0) * 0.85), bt = acc.pos.length / 3;
                for (const [ang, z] of [[a0, tapa], [a1, tapa], [null, tapa]]) {
                  acc.pos.push(0, 0, 0); acc.col.push(ct.r, ct.g, ct.b);
                  VD.push(ang === null ? [u + du, v0 + dv, z[0], z[1]] : [u + du + R * Math.cos(ang), v0 + dv + R * Math.sin(ang), z[0], z[1]]);
                }
                acc.idx.push(bt, bt + 1, bt + 2);
              }
            }
          };
          // el tramo nuevo (del fondo nuevo al de antes), con dos coples
          cil(din, 2.1, 16, cNuevo, [1, 0], [0, 0.2], 0, 0, null);
          cil(din, 2.45, 16, cNuevo.clone().multiplyScalar(0.85), [0, -0.8], [0, 0.8], 0, 0, null);
          // la bomba sumergible en el fondo nuevo, con su tapa y el cable que sube hasta el de antes
          cil(din, 2.9, 16, cBomba, [1, -1.5], [1, 10], 0, 0, [1, -1.5]);
          cil(din, 0.35, 6, cCable, [1, 9], [0, 9], 2.6, -1.3, null);
          const mDin = malla.poner(din, malla.material({ desfase: 2 }), 5);
          // el manguito que tapa la bomba de antes (ya no está ahí: subió el tubo, bajó la bomba)
          const man = malla.nueva(), VM = VD.length;
          cil(man, 3.15, 16, cTubo, [0, -1.9], [0, 10.4], 0, 0, [0, -1.9]);
          const VMAN = VD.splice(VM);
          for (let i = 0; i < VMAN.length; i++) { const P = E(VMAN[i][0], VMAN[i][1], q.zf + VMAN[i][3]); man.pos[i * 3] = P[0]; man.pos[i * 3 + 1] = P[1]; man.pos[i * 3 + 2] = P[2]; }
          const mMan = malla.poner(man, malla.material({ desfase: 2 }), 5);
          // las gotas que suben por el tubo (cuando la pieza ya lo da por seco)
          const gotas = malla.nueva();
          for (let i = 0; i < NGOTAS; i++) {
            const base = gotas.pos.length / 3;
            for (let q2 = 0; q2 < OCT.length; q2 += 3) { gotas.pos.push(0, 0, 0); gotas.col.push(cAguaV.r, cAguaV.g, cAguaV.b); }
            for (let q2 = 0; q2 < OCT.length / 3; q2++) gotas.idx.push(base + q2);
          }
          const mGot = malla.poner(gotas, malla.material({ desfase: 3 }), 6);
          tubo = { q, u, v0, VD, mDin, mMan, mGot };
        }
        piezas.push({ pid, E, M, ph, loma, POZOS, US, NU, nivel, extra, aFase, zbDe, zb0, iA, tA, mFr, mLi, tubo, segs });
      }
      return { piezas, OCT };
    },
    aplicar(t, e, ctx, st) {
      // el nivel entero lo mueve la pieza: su fase «bajar», invertida para que quede en el nivel de la cadena
      if (!st) return;
      for (const P of st.piezas) {
        if (P.pid !== e.pieza) continue;
        const f = ctx.clamp(P.aFase(P.nivel(t)), 0, 1);
        if (f > 0 && typeof ctx.fase === "function") ctx.fase(P.pid, "bajar", f);
      }
    },
    en(t, st, ctx) {
      if (!st) return;
      for (const P of st.piezas) {
        const n = P.nivel(t), zb = P.zbDe(n), X = P.extra(t), E = P.E;
        // el fondo del tubo que se alarga: baja tanto como bajó el nivel entero (sin cruzar la capa sellante)
        let zt = null;
        if (P.iA >= 0) { const q = P.POZOS[P.iA]; zt = t < P.tA ? q.zf : Math.max(sello0(q.u, P.ph) + 3, q.zf - Math.max(0, P.zb0 - zb)); }
        const kP = P.POZOS.map((q) => (q.hondo ? 0 : liso(q.zf + 2, q.zf + 10, zb + P.loma(q.u) - A_CONO)));
        const kM = P.POZOS.map((q, i) => { const zf = i === P.iA ? zt : q.zf; return q.hondo ? 0 : liso(zf + 2, zf + 10, zb + P.loma(q.u) - A_CONO); });
        const AM = P.POZOS.map((q, i) => { const zf = i === P.iA ? zt : q.zf; return Math.max(A_CONO, Math.min(A_CONO + X, zb + P.loma(q.u) - zf - 6)); });
        const pF = P.mFr.geometry.attributes.position.array, pL = P.mLi.geometry.attributes.position.array;
        const v1 = -AC_WV() - 0.85, v2 = -AC_WV() - 1.0;
        for (let j = 0; j < P.NU; j++) {
          const u = P.US[j], base = zb + P.loma(u), piso = sello0(u, P.ph) + 1.5;
          let zp = base, zm = base;
          P.POZOS.forEach((q, i) => {
            const d = (u - q.u) / R_CONO, w = 1 / (1 + d * d);
            zp -= A_CONO * kP[i] * w; zm -= AM[i] * kM[i] * w;
          });
          zp = Math.max(zp, piso); zm = Math.min(Math.max(zm, piso), zp);
          const gap = zp - zm, k = liso(0, 1.5, gap), top = zp + 1.3 * k, mid = zm + Math.min(gap, 2.2) * k;
          pF.set(E(u, v1, zm), j * 9); pF.set(E(u, v1, mid), j * 9 + 3); pF.set(E(u, v1, top), j * 9 + 6);
          pL.set(E(u, v2, zm + 1.1), j * 6); pL.set(E(u, v2, zm - 1.1), j * 6 + 3);
        }
        P.mFr.geometry.attributes.position.needsUpdate = true; P.mLi.geometry.attributes.position.needsUpdate = true;
        // ---- el tubo que se alarga
        const T = P.tubo;
        if (T) {
          const largo = T.q.zf - zt, vis = largo > 0.4;
          T.mDin.visible = vis; T.mMan.visible = vis;
          if (vis) {
            const pD = T.mDin.geometry.attributes.position.array;
            for (let i = 0; i < T.VD.length; i++) {
              const [u, v, ancla, dz] = T.VD[i], P3 = E(u, v, (ancla ? zt : T.q.zf) + dz);
              pD[i * 3] = P3[0]; pD[i * 3 + 1] = P3[1]; pD[i * 3 + 2] = P3[2];
            }
            T.mDin.geometry.attributes.position.needsUpdate = true;
          }
          // el agua que sube en pulsos: solo cuando la pieza ya da ese pozo por seco y el tubo nuevo sí la alcanza
          const kG = kM[P.iA] * (1 - kP[P.iA]) * (vis ? 1 : 0), pG = T.mGot.geometry.attributes.position.array, O = st.OCT;
          const z0 = zt + 10, span = 0.4 - z0;
          for (let i = 0; i < NGOTAS; i++) {
            const f = (((i / NGOTAS) + t * 9 / Math.max(1, span)) % 1 + 1) % 1, z = z0 + span * f;
            const a = kG * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (f * 7 - t * 0.9)), 2)) * liso(0, 0.04, f) * (1 - liso(0.96, 1, f));
            const c = E(T.u, T.v0 - 2.6, z), s = 1.3 * P.M * a;
            for (let q2 = 0; q2 < O.length; q2 += 3) { const o = i * O.length + q2; pG[o] = c[0] + O[q2] * s; pG[o + 1] = c[1] + O[q2 + 1] * s; pG[o + 2] = c[2] + O[q2 + 2] * s; }
          }
          T.mGot.geometry.attributes.position.needsUpdate = true;
        }
      }
    },
  };
  function AC_WV() { return MAQ.ACUIFEROCORTE ? MAQ.ACUIFEROCORTE.WV : 150; }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
