// Evento «oscilar» (ficha: oscilar.json; reglas: scripts/maqueta_tipos/oscilar.py): sobre una pieza `edificiosperiodo`,
// cuatro acciones que siguen la voz:
// - «peso»: las losas de cada edificio (o de uno) bajan como pesos en el acento, de la azotea a la planta baja, y en su
//   base crece una flecha horizontal de largo proporcional a sus pisos (fuerza = coeficiente × peso; sin número).
// - «sumar»: a UN edificio le caen `losas` pisos nuevos (losa en acento, columnas de concreto) y su flecha se alarga.
// - «periodo»: los tres se mecen en primer modo (el vaivén lo dibuja la pieza: este evento le escribe su fase «vaiven»
//   con la `amplitud`); en cada azotea una marca destella en cada extremo: el bajo rápido, el alto lento.
// - «resonancia»: bandas a trazos en la cara del corte y en la plaza vibran al ritmo de UN edificio (adelantadas un cuarto
//   de vuelta, como en la resonancia) y ese edificio crece hasta su vaivén máximo con el canto de sus losas en acento.
// Las fases que le escribe a la pieza (ctx.fase; m515): «periodo» sin `edificio` → «vaiven» (los tres); con `edificio` →
// «vaiven-<edificio>» (solo ese se mece); «resonancia» → «vaiven» (el suelo mueve a los tres) y «resuena-<edificio>» (ese
// crece y se tiñe aunque la pieza no lo traiga en `resuena`).
// Lo que el evento agrega va pegado a los pisos de la pieza SIN copiar su cuenta (m515): las constantes (TS, HZ, LU, CB…)
// y el corrimiento de cada piso en t los lee de MAQ.EDIFICIOSPERIODO (`piezas[id].desp` y `.vaiven`).
// Seek puro: todo sale de t. Sin colores escritos; sin texto ni números: ilustrativo.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const PRE = 1.2;
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  const G = () => MAQ.EDIFICIOSPERIODO;                 // lo que publica piezas/edificiosperiodo.js (el evento la `usa`)
  const clave = (e) => [e.pieza, e.t, e.accion, e.edificio].join("|");

  MAQ.EVENTOS.oscilar = {
    orden: 47,
    armar(ctx, lista) {
      const { THREE, malla, tonos, sombra, ES, lin, COL, metros, scene } = ctx;
      const oscuro = ES.modo === 1, noche = !!ES.noche;
      const P0 = G();
      if (!P0) return [];
      const { TS, HZ, LU } = P0;                         // losa, zócalo y m de flecha por piso: los de la pieza
      const cAc = lin(COL.acento).multiplyScalar(oscuro ? 1 : 0.95);
      const cAcL = cAc.clone().lerp(tonos.muro, 0.25);
      const cConc = tonos.muro.clone().lerp(tonos.pavimento, 0.5).multiplyScalar(oscuro ? 1.1 : 0.98);
      const cConcO = cConc.clone().multiplyScalar(0.82);
      const est = [];
      for (const e of lista) {
        const K = e.tamano || 1, M = metros(1) * K;
        const r = (e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const y0 = ctx.suelo(e.x, e.y);
        const W2 = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W2(u, v); return [x, y0 + (P0.D + h) * M, -y]; };
        const VD = [-uy, 0, -ux], UD = [ux, 0, -uy];
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
          new THREE.Vector3(VD[0], 0, VD[2]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(UD[0], 0, UD[2])));
        // caras en ejes locales (x a lo largo de v, y arriba, z hacia la acera) con la luz horneada del estilo
        const cara = (acc, P, col, n) => {
          const sn = [n[0] * VD[0] + n[2] * UD[0], n[1], n[0] * VD[2] + n[2] * UD[2]];
          const l = 0.55 + 0.45 * sombra(sn[0], sn[1], sn[2]), b = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0] * M, v[1] * M, v[2] * M); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        };
        const caja = (acc, x0, x1, ya, yb, za, zb, col, tope) => {
          cara(acc, [[x0, yb, za], [x1, yb, za], [x1, yb, zb], [x0, yb, zb]], tope || col, [0, 1, 0]);
          cara(acc, [[x0, ya, za], [x1, ya, za], [x1, ya, zb], [x0, ya, zb]], col, [0, -1, 0]);
          cara(acc, [[x0, ya, zb], [x1, ya, zb], [x1, yb, zb], [x0, yb, zb]], col, [0, 0, 1]);
          cara(acc, [[x0, ya, za], [x1, ya, za], [x1, yb, za], [x0, yb, za]], col, [0, 0, -1]);
          cara(acc, [[x0, ya, za], [x0, yb, za], [x0, yb, zb], [x0, ya, zb]], col, [-1, 0, 0]);
          cara(acc, [[x1, ya, za], [x1, yb, za], [x1, yb, zb], [x1, ya, zb]], col, [1, 0, 0]);
        };
        const pon = (acc, mat, orden) => {
          const m = new THREE.Mesh(malla.geometria(acc), mat);
          m.frustumCulled = false; m.renderOrder = orden; m.quaternion.copy(q); m.visible = false; scene.add(m); return m;
        };
        const brillo = (m, v) => { if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = v; return m; };
        const BU0 = P0.BU0, BU1 = P0.BU1, WV = P0.WV, uc = (BU0 + BU1) / 2, hu = (BU1 - BU0) / 2;
        const t0 = e.t - (e.t <= 0.1 ? PRE : 0), dur = Math.max(0.8, e.dur || 4);
        const S = { clave: clave(e), e, pid: e.pieza, accion: e.accion, t0, t1: t0 + dur, dur, M, E, VD, edif: [] };
        const todos = e.edificio >= 0 ? [e.edificio] : [0, 1, 2];
        S.env = (t) => s3((t - t0) / 1.0) * (e.queda ? 1 : 1 - s3((t - S.t1) / 1.5));
        for (let b = 0; b < 3; b++) {
          const H = e.alturas[b], n = e.pisos[b], fh = H / n, cb = P0.CB[b];
          const B = { b, H, n, fh, cb, activo: todos.includes(b) };
          S.edif.push(B);
          if (!B.activo) continue;
          const k = todos.indexOf(b), nb = todos.length;
          if (e.accion === "peso" || e.accion === "sumar") {
            // la flecha de la base: cuerpo (x de 0 a 1, se estira) y punta aparte, con el canto más claro
            const cu = malla.nueva(), pu = malla.nueva(), a = 0.9, g = 0.35, LP = 3.0, AP = 1.9;
            caja(cu, 0, 1 / M, -a, a, -g, g, cAc, cAcL);
            for (const z of [g, -g]) cara(pu, [[0, -AP, z], [LP, 0, z], [LP, 0, z], [0, AP, z]], cAc, [0, 0, Math.sign(z)]);
            cara(pu, [[0, AP, -g], [LP, 0, -g], [LP, 0, g], [0, AP, g]], cAcL, [0.5, 1, 0]);
            cara(pu, [[0, -AP, -g], [LP, 0, -g], [LP, 0, g], [0, -AP, g]], cAc, [0.5, -1, 0]);
            cara(pu, [[0, -AP, -g], [0, AP, -g], [0, AP, g], [0, -AP, g]], cAc, [-1, 0, 0]);
            const mF = brillo(malla.material({ desfase: 3 }), noche ? 1.5 : 1.15);
            B.flecha = { cu: pon(cu, mF, 7), pu: pon(pu, mF, 7), LP: LP * M, u: BU1 + 2.2, h: HZ + 1.6 };
          }
          if (e.accion === "peso") {
            // cada losa como un peso: una placa en acento un poco mayor que la losa, que baja desde 2.2 m a su lugar
            const W = dur * (nb > 1 ? 0.34 : 0.5), tb = t0 + k * dur * (nb > 1 ? 0.2 : 0), mL = brillo(malla.material({ desfase: 2 }), noche ? 1.35 : 1.05);
            B.placas = [];
            for (let f = 0; f < n; f++) {
              const acc = malla.nueva(), hv = WV / 2 + 0.45;
              caja(acc, -hv, hv, -0.05, TS + 0.05, -hu - 0.45, hu + 0.45, cAc.clone().multiplyScalar(0.9 + 0.1 * ((f % 2))), cAcL);
              const z1 = (f + 1) * fh - TS, ta = tb + W * (n - 1 - f) / Math.max(1, n - 1);
              B.placas.push({ m: pon(acc, mL, 5), z: z1, fr: (f + 1) * fh / H, ta });
            }
            B.tF = [tb + W + 0.35, tb + W + 0.35 + dur * (nb > 1 ? 0.22 : 0.3)];
            B.Lf = (t) => LU * n * s3((t - B.tF[0]) / (B.tF[1] - B.tF[0]));
          }
          if (e.accion === "sumar") {
            // pisos nuevos: losa en acento sobre columnas de concreto; el primero libra el cuarto de máquinas de la azotea
            const NX = e.losas, zt = n * fh, mP = brillo(malla.material({ desfase: 2 }), noche ? 1.3 : 1.0);
            B.pisosX = [];
            const W = dur * 0.55;
            for (let j = 0; j < NX; j++) {
              const acc = malla.nueva(), hv = WV / 2 + 0.3, hc = j === 0 ? 3.6 : 3.0 - TS;
              caja(acc, -hv, hv, 0, TS, -hu - 0.3, hu + 0.3, cAc, cAcL);
              for (const cv of [-WV / 2 + 0.4, 0, WV / 2 - 0.4]) for (const cu2 of [-hu + 0.4, hu - 0.4])
                caja(acc, cv - 0.3, cv + 0.3, -hc, 0, cu2 - 0.3, cu2 + 0.3, j % 2 ? cConcO : cConc);
              const z = zt + 3.6 + 3.0 * j, ta = t0 + 0.6 + W * j / Math.max(1, NX);
              B.pisosX.push({ m: pon(acc, mP, 5), z, ta });
            }
            B.Lf = (t) => {
              let x = n * s3((t - t0) / 0.6);
              for (const p of B.pisosX) x += s3((t - p.ta - 0.45) / 0.45);
              return LU * x;
            };
          }
          if (e.accion === "periodo") {
            // la marca de la azotea: una franja en el pretil que destella en cada extremo del vaivén
            const acc = malla.nueva(), hv = WV / 2 + 0.35;
            caja(acc, -hv, hv, 0, 1.15, hu + 0.3, hu + 0.42, cAc, cAc);
            caja(acc, -hv, -hv + 0.12, 0, 1.15, -hu - 0.3, hu + 0.42, cAc, cAc);
            caja(acc, hv - 0.12, hv, 0, 1.15, -hu - 0.3, hu + 0.42, cAc, cAc);
            const mM = brillo(malla.material({ alfa: 0.95, desfase: 4 }), noche ? 1.9 : 1.4);
            B.marca = { m: pon(acc, mM, 8), mat: mM, z: n * fh };
          }
          if (e.accion === "resonancia") {
            // el canto de cada losa en acento (sigue a su piso) y el suelo a trazos que vibra a su ritmo
            const mC = brillo(malla.material({ alfa: 0.95, desfase: 4 }), noche ? 1.7 : 1.25);
            B.cantos = [];
            for (let f = 0; f < n; f++) {
              const acc = malla.nueva(), hv = WV / 2 + 0.34;
              caja(acc, -hv, hv, 0.02, TS - 0.02, hu + 0.3, hu + 0.4, cAc, cAc);
              caja(acc, -hv, -hv + 0.1, 0.02, TS - 0.02, -hu - 0.34, hu + 0.4, cAc, cAc);
              caja(acc, hv - 0.1, hv, 0.02, TS - 0.02, -hu - 0.34, hu + 0.4, cAc, cAc);
              B.cantos.push({ m: pon(acc, mC, 6), z: (f + 1) * fh - TS, fr: (f + 1) * fh / H });
            }
            B.mC = mC;
            // trazos: en la cara del corte (tres filas) y en la plaza, delante del edificio
            const tr = malla.nueva(), filas = [], LT = 2.2, GAP = 1.0, NT = 10;
            const fz = [[-1.6, 0], [-4.3, 0.45], [-7.0, 0.9]];
            for (const [z, off] of fz) for (let i = 0; i < NT; i++) filas.push({ cara: true, z, v: cb + (i - (NT - 1) / 2) * (LT + GAP) + off });
            for (let i = 0; i < NT; i++) filas.push({ cara: false, z: 0.03, v: cb + (i - (NT - 1) / 2) * (LT + GAP) + 0.5 });
            for (const fl of filas) {
              const c = fl.cara ? cAc : cAc.clone().lerp(tonos.pavimento, 0.15);
              for (let qq = 0; qq < 4; qq++) { tr.pos.push(0, 0, 0); tr.col.push(c.r, c.g, c.b); }
              const b0 = tr.pos.length / 3 - 4; tr.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
            }
            const mT = brillo(malla.material({ alfa: 0.92, desfase: 6 }), noche ? 1.8 : 1.3);
            const mt = malla.poner(tr, mT, 7); mt.visible = false;
            B.trazos = { m: mt, mat: mT, filas, LT };
          }
        }
        // la envolvente de la resonancia: arranca chica y crece hasta el máximo (el vaivén se acumula con cada vuelta)
        S.envR = (t) => s3((t - t0) / 0.5) * (0.25 + 0.75 * s3((t - t0 - 0.2 * dur) / (0.5 * dur))) * (e.queda ? 1 : 1 - s3((t - S.t1) / 1.5));
        est.push(S);
      }
      return est;
    },
    aplicar(t, e, ctx, est) {
      if (!est || typeof ctx.fase !== "function") return;
      const c = clave(e);
      for (const S of est) {
        if (S.clave !== c) continue;
        const nb = S.e.edificio >= 0 ? G().NOMBRES[S.e.edificio] : null;
        if (S.accion === "periodo") { const k = S.e.amplitud * S.env(t); if (k > 1e-4) ctx.fase(S.pid, nb ? "vaiven-" + nb : "vaiven", k); }
        if (S.accion === "resonancia") { const k = S.envR(t); if (k > 1e-4) { ctx.fase(S.pid, "vaiven", k); if (nb) ctx.fase(S.pid, "resuena-" + nb, k); } }
      }
    },
    en(t, est, ctx) {
      if (!est) return;
      for (const S of est) {
        const e = S.e, M = S.M, E = S.E, VD = S.VD, vivo = t >= S.t0;
        // el vaivén de la pieza en este cuadro: se lo pide a ella (su envolvente propia o las fases de cualquier evento)
        const PZ = G().piezas[S.pid];
        if (!PZ) continue;
        const LU = G().LU;
        const at = (m, P, d, dz) => { m.position.set(P[0] + VD[0] * d, P[1] + (dz || 0) * M, P[2] + VD[2] * d); };
        for (const B of S.edif) {
          if (!B.activo) continue;
          const w = PZ.vaiven(t, ctx, B.b), env = w.env, ph = w.ph, T = PZ.edif[B.b].T;
          const dEn = (fr) => PZ.desp(t, ctx, B.b, fr);
          const BU0 = G().BU0, BU1 = G().BU1, uc = (BU0 + BU1) / 2;
          if (B.flecha) {
            const L = (vivo ? B.Lf(t) : 0) * M, F = B.flecha, hl = Math.min(F.LP, L), sh = Math.max(1e-4, L - hl);
            const vis = L > 0.05 * M && (e.queda || t < S.t1 + 1);
            F.cu.visible = vis && sh > 0.01 * M; F.pu.visible = vis;
            if (vis) {
              const v0 = B.cb - LU * B.n / 2, P = E(F.u, v0, F.h);
              F.cu.position.set(P[0], P[1], P[2]); F.cu.scale.set(sh, 1, 1);
              const kk = hl / F.LP;
              F.pu.position.set(P[0] + VD[0] * sh, P[1], P[2] + VD[2] * sh); F.pu.scale.set(kk, Math.max(0.35, kk), 1);
            }
          }
          if (B.placas) for (const p of B.placas) {
            const f = Math.min(1, Math.max(0, (t - p.ta) / 0.35)), vis = vivo && t >= p.ta && (e.queda || t < S.t1 + 1);
            p.m.visible = vis;
            if (vis) at(p.m, E(uc, B.cb, p.z), dEn(p.fr), 2.2 * (1 - f * f));
          }
          if (B.pisosX) for (const p of B.pisosX) {
            const f = Math.min(1, Math.max(0, (t - p.ta) / 0.45)), vis = vivo && t >= p.ta && (e.queda || t < S.t1 + 1);
            p.m.visible = vis;
            if (vis) at(p.m, E(uc, B.cb, p.z), dEn(1), 6 * (1 - f * f));
          }
          if (B.marca) {
            const k = S.env(t) * Math.pow(Math.abs(ph), 10);
            B.marca.m.visible = vivo && env > 0.02 && k > 0.03;
            if (B.marca.m.visible) { B.marca.mat.uniforms.uAlfa.value = Math.min(0.95, 0.2 + 0.8 * k); at(B.marca.m, E(uc, B.cb, B.marca.z), dEn(1)); }
          }
          if (B.cantos) {
            const k = vivo ? S.envR(t) : 0;
            B.mC.uniforms.uAlfa.value = Math.min(0.95, 1.1 * k);
            for (const c of B.cantos) { c.m.visible = k > 0.03; if (c.m.visible) at(c.m, E(uc, B.cb, c.z), dEn(c.fr)); }
            // el suelo: adelantado un cuarto de vuelta, más fuerte al centro, con el mismo ritmo del edificio
            const Tz = B.trazos, g = 0.9 * k * Math.cos(TAU * (t - (e.vd !== null && e.vd !== undefined ? e.vd : 0)) / T), Pa = Tz.m.geometry.attributes.position.array;
            Tz.m.visible = k > 0.03; Tz.mat.uniforms.uAlfa.value = Math.min(0.92, 1.2 * k);
            if (Tz.m.visible) {
              const U1 = G().U1 + 0.06;
              Tz.filas.forEach((fl, i) => {
                const caida = 1 - 0.45 * Math.min(1, Math.abs(fl.v - B.cb) / 16), v = fl.v + g * caida, a = v - Tz.LT / 2, b = v + Tz.LT / 2;
                const o = i * 12;
                if (fl.cara) {
                  Pa.set(E(U1, a, fl.z - 0.28), o); Pa.set(E(U1, b, fl.z - 0.28), o + 3); Pa.set(E(U1, b, fl.z + 0.28), o + 6); Pa.set(E(U1, a, fl.z + 0.28), o + 9);
                } else {
                  const u0 = BU1 + 0.9, u1 = BU1 + 1.35;
                  Pa.set(E(u0, a, fl.z), o); Pa.set(E(u0, b, fl.z), o + 3); Pa.set(E(u1, b, fl.z), o + 6); Pa.set(E(u1, a, fl.z), o + 9);
                }
              });
              Tz.m.geometry.attributes.position.needsUpdate = true;
            }
          }
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
