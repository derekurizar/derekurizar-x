// Evento «olamanglar» (ficha: olamanglar.json; reglas: scripts/maqueta_tipos/olamanglar.py): UNA ola chica (≤ 70 cm,
// nunca un tsunami: visual-orilla-h09, mecanismo-h01) sobre una pieza `manglarcosta`, en el orden que la pieza dibuja
// (MAR → barra → ESTERO → borde del MANGLAR → tierra): la cresta cruza el estero (los cayucos y los flotadores se mecen
// con el agua que agita), choca con la primera fila de raíces del borde y, FILA POR FILA, rompe en una línea de espuma y
// salpica mientras pierde altura PAREJA, tramo a tramo (exp(−κ·d), de 13 % a 66 % en 100 m: la de la pieza o `reduccion`);
// dentro del bosque avanza más despacio y se acaba donde se acaba el agua entre las raíces, como una onda chica.
// Repetible: cada evento es una ola completa (gancho y cierre). Con `crestas` 2–3, un tren corto detrás de la primera.
// La geometría y el agua son las de la pieza (MAQ.MANGLARCOSTA: suelo, nivel, kappa, olaEstero): la cresta va ENCIMA de
// su agua y se ve solo donde sube (alfa por altura). Las fases de la pieza que escribe: «oleaje» (mecer) y, si se pide,
// «abrir». Seek puro: todo sale de t; el azar fijo es ctx.hash. Sin colores escritos: ctx.tonos y ctx.COL.
(function (MAQ) {
  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const sv = (x) => { const s = Math.max(0, Math.min(1, x)); return s * s * (3 - 2 * s); };
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sech2 = (x) => { const c = Math.cosh(Math.min(20, Math.abs(x))); return 1 / (c * c); };
  const AE = 0.27;            // la amplitud del oleaje propio de manglarcosta con oleaje 1 (no viene en MAQ.MANGLARCOSTA.constantes)
  const LF = 1.1, LB = 2.8;   // la cresta: el frente (empinado) y la espalda (m)
  const VMAX = 268, DV = 2;   // el frente a lo largo de v (m) y su paso
  const NU = 34;              // filas de la malla de la cresta (más apretadas en la cresta)
  const RB = 0.6;             // dentro del bosque la ola avanza más despacio (fracción de la rapidez en el estero)
  const GAP = 1.1;            // s entre crestas de un tren
  const PRE = 1.2;            // s de adelanto si el evento abre el video (t ≤ 0.1): la cresta ya cruza el estero
  const DVR = 3;              // paso de la espuma de cada fila (m)
  const prof = (x) => (x >= 0 ? sech2(x / LF) : sech2(x / LB) - 0.08 * Math.sin(Math.min(0, x) * 1.1) * sv(-x / 2) * Math.exp(x / 5));

  MAQ.OLAMANGLAR = { piezas: {} };   // por pieza, lo de este cuadro: {u, alto, filas, fin} de la primera cresta

  MAQ.EVENTOS.olamanglar = {
    orden: 6,   // antes que manglarcosta (7): su `en` lee las fases que este escribe en el suyo
    armar(ctx, lista) {
      const { THREE, tonos, lin, COL, ES, scene, hash, metros } = ctx;
      const MC = MAQ.MANGLARCOSTA;
      if (!MC) return [];
      const noche = !!ES.noche;
      const lumi = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const cAgua = tonos.agua.clone().lerp(tonos.verde, 0.28).lerp(tonos.arena, 0.2).multiplyScalar(noche ? 0.62 : 0.8);
      const cEsp = [lin(COL.linea), lin(COL.costa), tonos.muro.clone()].reduce((a, b) => (lumi(b) > lumi(a) ? b : a)).clone().lerp(lin(COL.costa), 0.2).multiplyScalar(noche ? 0.62 : 1);
      const mat = (orden) => {
        const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: "attribute vec3 aC; attribute float aA; varying vec3 vC; varying float vA; void main(){ vC = aC; vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: SRGB + "varying vec3 vC; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(vC), vA); }" });
        return m;
      };
      const malla = (nv, idx, orden) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
        g.setAttribute("aC", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
        g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(nv), 1));
        g.setIndex(idx);
        const m = new THREE.Mesh(g, mat(orden)); m.frustumCulled = false; m.renderOrder = orden; m.visible = false; scene.add(m);
        return { g, m };
      };
      const PART = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 1600 * Math.min(2, lista.length), "salpica") : null;
      const out = lista.map((e, ie) => {
        const K = +e.tamano || 1, M = metros(1) * K;
        const r = (+e.rumbo || 0) * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const base0 = ctx.suelo ? ctx.suelo(e.x, e.y) : ctx.altura(e.x, e.y);
        const W = (u, v) => [e.x + (u * ux - v * uy) * M, e.y + (u * uy + v * ux) * M];
        const U3 = [ux, 0, -uy];
        const v3 = ctx.V3(e.x, e.y, 0), offP = (base0 - (v3.y !== undefined ? v3.y : v3[1])) / metros(1);   // el suelo de la pieza sobre el de las partículas
        const We = +e.We, F = +e.F, boca = e.boca !== false;
        const nC = cl(e.crestas | 0 || 1, 1, 3);
        // ---- la cresta: una malla que viaja con ella (NU × NV), una por cresta
        const NV = Math.round(2 * VMAX / DV), nv = (NU + 1) * (NV + 1), idx = [];
        for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
        const XS = Array.from({ length: NU + 1 }, (_, i) => { const s = -1 + 2 * i / NU; return s < 0 ? -3.4 * LB * s * s : 2.8 * LF * s * s; });
        const NZ = Float32Array.from({ length: NV + 1 }, (_, j) => hash(j + 977 * (ie + 1), 41));
        const crestas = Array.from({ length: nC }, (_, c) => malla(nv, idx, 6));
        // ---- la espuma de cada fila de raíces: una cinta a lo largo de v por fila
        const rowS = 4.6 - 1.2 * cl(+e.dens), filas = [];
        for (let u = 0.8; u < F - 2; u += rowS) filas.push(u);
        const NVR = Math.round(2 * VMAX / DVR), nvr = filas.length * (NVR + 1) * 2, idxR = [];
        for (let k = 0; k < filas.length; k++) for (let j = 0; j < NVR; j++) { const a = (k * (NVR + 1) + j) * 2; idxR.push(a, a + 1, a + 3, a, a + 3, a + 2); }
        const espuma = malla(nvr, idxR, 7);
        const NZR = Float32Array.from({ length: (NVR + 1) * filas.length }, (_, q) => hash(q + 3331 * (ie + 1), 43));
        return { e, K, M, W, U3, base0, offP, We, F, boca, nC, NV, XS, NZ, crestas, filas, NVR, espuma, NZR, cAgua, cEsp, PART, ie };
      });
      return out;
    },

    inicio(t, lista, ctx) { MAQ.OLAMANGLAR.piezas = {}; },

    aplicar(t, e, ctx, estado) { /* todo en `en` (orden 6): la pieza lee sus fases después */ },

    en(t, lista, ctx) {
      const MC = MAQ.MANGLARCOSTA;
      if (!MC || !lista || !lista.length) return;
      const { sombra } = ctx;
      const PART = lista[0].PART;
      if (PART) PART.limpiar();
      for (const s of lista) {
        const e = s.e, D = Math.max(1.5, +e.dur || 6), pid = e.pieza;
        const pre = e.t <= 0.1 ? (e.adelanto !== undefined ? +e.adelanto : PRE) : 0, tr = t - e.t + pre;
        const vivo = tr >= 0 && tr <= D + 0.8;
        for (const C of s.crestas) C.m.visible = false;
        s.espuma.m.visible = false;
        if (!vivo) continue;
        // ---- las fases de la pieza: la marea manda dónde hay agua; el oleaje que ya tiene, más lo que la ola agita (mecer)
        const fz = (n, d) => cl(ctx.faseEscrita && ctx.faseEscrita(pid, n) ? ctx.fase(pid, n) : d);
        const fM = fz("marea", e.marea0), lev = MC.nivel(fM);
        const kapP = MC.kappa(e.dens), kap = e.reduccion !== null && e.reduccion !== undefined ? -Math.log(1 - cl(+e.reduccion, 0, 0.66)) / 100 : kapP;
        // dónde se acaba el agua entre las raíces (o `hasta`)
        let uFin = 0;
        while (uFin < s.F && MC.suelo(uFin, 0, s.We, s.F, s.boca) < lev - 0.03) uFin += 0.5;
        uFin = Math.max(6, uFin);
        if (e.hasta !== null && e.hasta !== undefined) uFin = Math.min(uFin, +e.hasta);
        const uIni = +e.desde, uEnd = uFin + 4, est = Math.max(0, Math.min(0, uEnd) - uIni), Le = est + Math.max(0, uEnd - Math.max(0, uIni)) / RB;
        const T = Math.max(1, 0.82 * D - (s.nC - 1) * GAP);
        const posDe = (tau) => { const d = cl(tau / T) * Le; return d < est ? uIni + d : Math.max(0, uIni) + (d - est) * RB; };
        const tDe = (u) => (u < 0 ? (u - uIni) : est + (u - Math.max(0, uIni)) / RB) / Le * T;
        const g = sv(tr / 0.45) * (1 - sv((tr - 0.9 * D) / (0.1 * D + 0.6)));
        const H0 = cl(+e.alto_inicial_m || 0.5, 0.1, 0.7);
        const Hu = (u, c) => H0 * (1 - 0.28 * c) * (u < 0 ? 1 : Math.exp(-kap * u));
        const uc0 = posDe(tr);
        // mecer: la ola agita el estero (los cayucos y los flotadores suben y bajan) mientras lo cruza; luego se calma
        if (e.mecer !== false && tr <= D) {
          const b = sv(tr / 0.6) * (uc0 < 0 ? 1 : Math.exp(-uc0 / 14)) * g, mx = cl(0.22 + 0.42 * H0 / 0.7);
          ctx.fase(pid, "oleaje", Math.max(fz("oleaje", e.oleaje0), mx * b));
        }
        if (e.abrir > 0) ctx.fase(pid, "abrir", cl(+e.abrir) * sv(tr / 0.8) * (1 - sv((tr - D) / 0.8)));
        const fO = fz("oleaje", e.oleaje0), AO = AE * fO;
        const chop = (u, v, df) => { if (AO <= 0) return 0; const env = (u < 0 ? sv((u + s.We - 1) / 8) : Math.exp(-kapP * u)) * df; return env > 0.002 ? MC.olaEstero(u, v, t, AO, env)[0] : 0; };
        const dfEn = (u, v) => cl((lev - MC.suelo(u, v, s.We, s.F, s.boca)) / 0.12);
        const zona = (u) => (u < 0 ? 0.3 : u < 0.38 * s.F ? 1 : 0.6);   // la espuma: más donde rompe en las zancudas del rojo
        let filasPasadas = 0;
        // ---- las crestas
        for (let c = 0; c < s.nC; c++) {
          const tc = tr - c * GAP;
          if (tc < 0) continue;
          const uc = posDe(tc), Cm = s.crestas[c], P = Cm.g.attributes.position.array, CA = Cm.g.attributes.aC.array, AA = Cm.g.attributes.aA.array;
          let alguna = false;
          for (let i = 0; i <= NU; i++) {
            const x = s.XS[i], u = uc + x, pr = Math.max(0, prof(x)), dp = (prof(x + 0.05) - prof(x - 0.05)) / 0.1;
            const fuera = u > uEnd + 1 || u < uIni - 9 || u < -s.We + 0.5;
            const Hc = Hu(Math.max(u, uIni), c) * g;
            for (let j = 0; j <= s.NV; j++) {
              const q = i * (s.NV + 1) + j, v = -VMAX + j * DV;
              if (fuera || Hc < 0.004) { AA[q] = 0; continue; }
              const df = dfEn(u, v), tv = sv((VMAX - Math.abs(v)) / 34);
              const h = Hc * pr * df, z = lev + chop(u, v, df) + h + 0.012;
              const [wx, wy] = s.W(u, v);
              P[q * 3] = wx; P[q * 3 + 1] = s.base0 + z * s.M; P[q * 3 + 2] = -wy;
              const dh = Hc * dp * df, nx = -dh * s.U3[0], nz = -dh * s.U3[2], nn = Math.hypot(nx, 1, nz), l = sombra(nx / nn, 1 / nn, nz / nn);
              const nzv = s.NZ[j], parche = 0.55 + 0.45 * Math.sin(0.35 * v + 6.2 * nzv) * Math.sin(0.11 * v + 1.3);
              let fo = sv((pr - 0.7) / 0.25) * (x > -0.6 ? 1 : 0.2) * (0.55 + 0.45 * zona(u)) * cl(parche + 0.25) * cl(Hc / 0.18);
              if (x < 0 && x > -2.2 && u >= 0) fo = Math.max(fo, 0.32 * sv((pr - 0.45) / 0.4) * zona(u) * cl(parche) * cl(Hc / 0.25));   // la espuma que deja al romper
              fo = cl(fo);
              const lc = Math.min(l, 1.05), r = s.cAgua.r * lc, gg = s.cAgua.g * lc, bb = s.cAgua.b * lc;
              CA[q * 3] = r + (s.cEsp.r - r) * fo; CA[q * 3 + 1] = gg + (s.cEsp.g - gg) * fo; CA[q * 3 + 2] = bb + (s.cEsp.b - bb) * fo;
              AA[q] = cl(h / 0.035) * tv * (0.82 + 0.18 * fo);
              if (AA[q] > 0.01) alguna = true;
            }
          }
          Cm.g.attributes.position.needsUpdate = Cm.g.attributes.aC.needsUpdate = Cm.g.attributes.aA.needsUpdate = true;
          Cm.m.visible = alguna;
        }
        // ---- fila por fila: la espuma en cada fila de raíces que la ola alcanza (se queda un momento y se apaga) y lo que salpica
        {
          const ES = s.espuma, P = ES.g.attributes.position.array, CA = ES.g.attributes.aC.array, AA = ES.g.attributes.aA.array;
          let alguna = false;
          s.filas.forEach((uk, k) => {
            let a = 0, dtMin = 1e9;
            const seco = uk > uFin + 1 || uk < uIni;
            for (let c = 0; c < s.nC && !seco; c++) {
              const dt = tr - c * GAP - tDe(uk);
              if (dt < 0) continue;
              dtMin = Math.min(dtMin, dt);
              a = Math.max(a, sv(dt / 0.14) * Math.exp(-dt / 1.8) * Math.sqrt(Hu(uk, c) / H0) * g * zona(uk));
            }
            if (dtMin < 1e8) filasPasadas = k + 1;
            const w0 = 0.35 + 0.55 * cl(dtMin / 1.6), Hk = Hu(uk, 0) * g;
            for (let j = 0; j <= s.NVR; j++) {
              const q = (k * (s.NVR + 1) + j) * 2, v = -VMAX + j * DVR;
              if (a < 0.01) { AA[q] = AA[q + 1] = 0; continue; }
              const nz = s.NZR[k * (s.NVR + 1) + j], parche = cl(0.35 + 0.9 * Math.sin(0.29 * v + 5.1 * nz + 0.7 * k) * Math.sin(0.083 * v + 0.4 * k + 1.7) + 0.3 * nz);
              for (let b = 0; b < 2; b++) {
                const u = uk + (b ? w0 * 0.6 : -w0), df = dfEn(u, v), z = lev + chop(u, v, df) + 0.02;
                const [wx, wy] = s.W(u, v);
                P[(q + b) * 3] = wx; P[(q + b) * 3 + 1] = s.base0 + z * s.M; P[(q + b) * 3 + 2] = -wy;
                CA[(q + b) * 3] = s.cEsp.r; CA[(q + b) * 3 + 1] = s.cEsp.g; CA[(q + b) * 3 + 2] = s.cEsp.b;
                AA[q + b] = cl(a * parche * df * sv((VMAX - Math.abs(v)) / 34) * 0.9);
              }
              if (AA[q] > 0.01 || AA[q + 1] > 0.01) alguna = true;
            }
            // lo que salpica al chocar con las raíces de esta fila (más en la primera, menos en cada una)
            if (PART && !seco && dtMin < 1.4 && Hk > 0.01) {
              const I = Hu(uk, 0) / H0 * g * zona(uk), alto = (0.35 + 2.2 * Hk) * (k === 0 ? 1.4 : 1);
              for (let j = 0; j < 22; j++) {
                const v = -100 + j * 9.2 + 5 * (ctx.hash(j + 71 * k, 51 + s.ie) - 0.5);
                if (ctx.hash(j + 71 * k, 53) < 0.3) continue;   // el borde va en tramos con huecos: no salpica pareja
                if (dfEn(uk, v) < 0.3) continue;
                const [x, y] = s.W(uk + 0.2, v);
                PART.rafaga(dtMin - 0.18 * ctx.hash(j + 71 * k, 57), { x, y, lev: s.offP + (lev + 0.05) * s.K, radio_m: 0.75 * s.K, alto_m: alto * s.K,
                  dur: 1.15, cuantas: k === 0 ? 9 : 6, semilla: 1 + k * 131 + j + 977 * s.ie, k: cl(I * 1.2) });
              }
            }
          });
          ES.g.attributes.position.needsUpdate = ES.g.attributes.aC.needsUpdate = ES.g.attributes.aA.needsUpdate = true;
          ES.m.visible = alguna;
        }
        const prev = MAQ.OLAMANGLAR.piezas[pid];
        const yo = { u: uc0, alto: uc0 > uEnd ? 0 : Hu(uc0, 0) * g, filas: filasPasadas, fin: uFin };
        if (!prev || yo.alto > prev.alto) MAQ.OLAMANGLAR.piezas[pid] = yo;
      }
      if (PART) PART.listo();
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
