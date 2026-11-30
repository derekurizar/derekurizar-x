// Evento «abrircapa» (ficha: abrircapa.json; reglas: scripts/maqueta_tipos/abrircapa.py): el CORTE de una `callecorte` se
// abre con la voz por CAPAS. Delante de la cara del corte van dos LÁMINAS de tierra (la de AGUA, bajo el asfalto: base de
// grava y relleno; la del COLECTOR, más honda: tierra); al abrir, la lámina de la capa se despega de la cara (se adelanta y
// su borde se curva) y se corre a lo largo de la calle hasta salir por el extremo del bloque: detrás queda la capa, que se
// enciende en el acento un momento (el `elemento` de la pieza: 0 cables · 1 agua · 2 colector). Los CABLES van arriba, sin
// tierra encima: se abren solo en el acento. `todo` abre las dos láminas, una tras otra, y aviva las tres capas. Con modo
// cerrar la lámina vuelve a su sitio y se asienta contra la cara.
// - La pieza tiene su propia tapa (`abierto` y la fase «abrir»): desde que una callecorte lleva un abrircapa, este evento
//   le escribe las fases POR CAPA «abrir_agua» y «abrir_colector» (m510: la fracción del corte que cada lámina lleva
//   destapada desde −L, 0–1, como «abrir»): la pieza quita su tapa y las láminas toman su lugar; la que un abrircapa abre
//   empieza cerrada, la que solo se cierra empieza abierta y la que nadie toca queda cerrada (solo se ve la capa pedida).
//   Quien dibuja sobre una capa (`fugar`, la fuga de la pieza) lee esa fase para no pintar bajo una lámina cerrada.
// - Esquema: el orden de las capas y su hondura son convención del dibujo de la pieza, no dato; sin texto ni números.
// La geometría es la de video/maqueta/piezas/callecorte.js (MAQ.CALLECORTE: VC, D y geo). Seek puro: la cadena de
// aperturas de cada pieza se fija al armar y lo que se ve sale de t. Sin colores escritos (ctx.tonos, ctx.COL).
(function (MAQ) {
  const TC = 0.75, ZCORTE = -4.4, DESPEGA = 1.0, CURVA = 1.6, R_CURVA = 4.5;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const CAPAS_B = { cables: [], agua: [0], colector: [1], todo: [0, 1] };
  const CAPAS_E = { cables: [0, 3], agua: [1], colector: [2], todo: [0, 1, 2, 3] };

  MAQ.EVENTOS.abrircapa = {
    orden: 6,
    armar(ctx, lista) {
      const { malla, tonos, sombra, hash, ES, lin, COL, metros, clamp } = ctx;
      const CC = MAQ.CALLECORTE;
      if (!CC) return { piezas: [] };
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // los tonos de la tierra: los mismos que la pieza da a su corte (grava, relleno, tierra)
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.82);
      const cTierra = C("tierra_alta").lerp(C("tierra_media"), 0.5).multiplyScalar(0.78);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.muro, 0.25).multiplyScalar(0.75);
      const cBordeL = tonos.linea.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(oscuro ? 0.7 : 0.5);
      const cAcento = C("acento").multiplyScalar(noche || oscuro ? 1.25 : 1.0);

      const porPieza = new Map();
      for (const e of [...lista].sort((a, b) => a.t - b.t)) {
        if (!porPieza.has(e.pieza)) porPieza.set(e.pieza, []);
        porPieza.get(e.pieza).push(e);
      }
      const piezas = [];
      let np = 0;
      for (const [pid, evs] of porPieza) {
        const e0 = evs[0], K = e0.tamano || 1, M = metros(1) * K;
        const r = e0.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = (e0.semilla | 0) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const G = CC.geo(e0.largo_m, e0.postes, e0.casas), L = G.L, VC = CC.VC, D = CC.D;
        const y0 = ctx.suelo(e0.x, e0.y);
        const W2 = (u, v) => [e0.x + (u * ux - v * uy) * M, e0.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const uA0 = -L;
        const ruido = (a, b, cel, k) => {
          const fx = a / cel, fy = b / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (m, n) => hz((m & 4095) * 4099 + (n & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const tono = (a, z) => {
          const b = 0.25 * (ruido(a, z, 3, 21) - 0.5), g = 0.86 + 0.14 * ruido(a, z, 0.6, 22);
          let c;
          if (z > -1.1 + b) c = cGrava.clone().multiplyScalar(0.9 + 0.2 * ruido(a, z, 0.25, 23));
          else if (z > ZCORTE + 0.4) c = cRelleno.clone().lerp(cTierra, liso(-3.4, ZCORTE, z));
          else c = cTierra.clone().multiplyScalar(0.9 + 0.1 * Math.sin(z * 2.1 + a * 0.05));
          return c.multiplyScalar(g);
        };
        // ---- la cadena de cada lámina (0 agua · 1 colector): de dónde sale cada tramo, a dónde va, cuándo
        // cómo empieza cada lámina: la que abre un abrircapa empieza cerrada; la que solo cierra, abierta; la que ninguno
        // toca, cerrada (deja ver solo la capa pedida), salvo que solo haya cables y la pieza empiece abierta
        const toca = [null, null];
        for (const e of evs) for (const b of CAPAS_B[e.capa] || []) if (toca[b] === null) toca[b] = e.modo === "cerrar" ? 1 : 0;
        const libre = toca[0] === null && toca[1] === null && clamp(e0.abierto || 0, 0, 1) >= 0.999 ? 1 : 0;
        const INI = toca.map((v) => (v === null ? libre : v));
        const segs = [[], []], acentos = [];
        const fin = INI.slice();
        for (const e of evs) {
          const dur = Math.max(0.4, e.dur || 0), tA = clamp(0.6 * dur, 0.8, 3.0), abre = e.modo !== "cerrar";
          const bandas = CAPAS_B[e.capa] || [];
          bandas.forEach((b, j) => {
            // con `todo` la lámina del agua sale primero y la del colector la sigue
            const d0 = bandas.length > 1 ? j * 0.35 * tA : 0, t0 = e.t + d0, t1 = t0 + tA * (bandas.length > 1 ? 0.75 : 1);
            const de = fin[b], a = abre ? 1 : 0;
            segs[b].push({ t0, t1, de, a, vuelve: e.queda === false, tf: e.t + dur });
            fin[b] = e.queda === false ? de : a;
          });
          if (abre && e.acento !== false) acentos.push({ els: CAPAS_E[e.capa] || [], t0: e.t + 0.45 * tA, t1: e.t + dur });
        }
        const abierta = (b, t) => {
          let n = INI[b];
          for (const s of segs[b]) {
            if (t < s.t0) break;
            n = s.de + (s.a - s.de) * liso(s.t0, s.t1, t);
            if (s.vuelve && t > s.tf) n = s.a + (s.de - s.a) * liso(s.tf, s.tf + 1.2, t);
          }
          return n;
        };

        // ================= las dos láminas: cara del frente (rejilla u × z), cara de atrás, borde que encabeza, tapa
        const pasos = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
        const US = pasos(-L, L, 1.0), NU = US.length;
        const lams = [[-0.25, ZCORTE], [ZCORTE, -D]].map(([zt, zb], b) => {
          const ZS = pasos(zb, zt, b === 0 ? 0.3 : 0.38), NZ = ZS.length;
          const acc = malla.nueva(), VD = [];   // VD: [u de la rejilla, z, cara (0 frente · 1 atrás · 2 borde · 3 tapa · 4 piso), lado]
          const nf = sombra(...wd(0, -1, 0)), nb = sombra(...wd(0, 1, 0)), nc = sombra(...wd(-1, 0, 0)), nt = sombra(0, 1, 0);
          const push = (u, z, cara, lado, c, k) => { acc.pos.push(0, 0, 0); acc.col.push(c.r * k, c.g * k, c.b * k); VD.push([u, z, cara, lado]); };
          // la cara del frente: la rejilla, con su veta (tono por u y z) y piedras (celdas más claras)
          const q0 = acc.pos.length / 3;
          for (let i = 0; i < NU; i++) for (let j = 0; j < NZ; j++) {
            const u = US[i], z = ZS[j], piedra = hz(i * 131 + j, 30 + b) > 0.965;
            const c = piedra ? cPiedra.clone().multiplyScalar(0.9 + 0.25 * hz(i * 7 + j, 31)) : tono(u, z);
            push(u, z, 0, 0, c, nf);
          }
          for (let i = 0; i < NU - 1; i++) for (let j = 0; j < NZ - 1; j++) {
            const a = q0 + i * NZ + j, c = a + NZ;
            acc.idx.push(a, c, c + 1, a, c + 1, a + 1);
          }
          // la cara de atrás (la que se ve cuando la lámina se despega): pareja y más oscura
          const q1 = acc.pos.length / 3;
          for (let i = 0; i < NU; i++) for (const z of [zb, zt]) push(US[i], z, 1, 0, tono(US[i], z).multiplyScalar(0.7), nb);
          for (let i = 0; i < NU - 1; i++) { const a = q1 + 2 * i; acc.idx.push(a, a + 3, a + 2, a, a + 1, a + 3); }
          // el borde que encabeza (grueso TC): filas en z, frente y atrás
          const q2 = acc.pos.length / 3;
          for (let j = 0; j < NZ; j++) { const c = tono(-L - 7, ZS[j]).multiplyScalar(0.9); push(0, ZS[j], 2, 0, c, nc); push(0, ZS[j], 2, 1, c, nc); }
          for (let j = 0; j < NZ - 1; j++) { const a = q2 + 2 * j; acc.idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
          // la tapa y el piso de la lámina (franjas a lo largo de u)
          const q3 = acc.pos.length / 3;
          for (let i = 0; i < NU; i++) for (let l = 0; l < 2; l++) push(US[i], zt, 3, l, tono(US[i], zt).lerp(cBordeL, 0.15), nt);
          for (let i = 0; i < NU - 1; i++) { const a = q3 + 2 * i; acc.idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
          const q4 = acc.pos.length / 3;
          for (let i = 0; i < NU; i++) for (let l = 0; l < 2; l++) push(US[i], zb, 4, l, tono(US[i], zb).multiplyScalar(0.55), nt * 0.6);
          for (let i = 0; i < NU - 1; i++) { const a = q4 + 2 * i; acc.idx.push(a, a + 3, a + 2, a, a + 1, a + 3); }
          const malha = malla.poner(acc, malla.material({ desfase: 0 }), 5);
          // el filo del borde en el acento mientras la lámina se mueve (lo protagonista)
          const filo = malla.nueva(), VF = [];
          for (let j = 0; j < NZ; j++) for (let l = 0; l < 2; l++) { filo.pos.push(0, 0, 0); filo.col.push(cAcento.r, cAcento.g, cAcento.b); VF.push([ZS[j], l]); }
          for (let j = 0; j < NZ - 1; j++) { const a = 2 * j; filo.idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
          const matF = malla.material({ desfase: 1 });
          if (matF.uniforms && matF.uniforms.uBrillo) matF.uniforms.uBrillo.value = noche || oscuro ? 1.6 : 1.2;
          const mFilo = malla.poner(filo, matF, 6);
          return { zt, zb, ZS, NZ, VD, m: malha, VF, mFilo };
        });
        // hasta dónde va el borde que encabeza una lámina (0 cerrada · 1 fuera) y la fracción del corte que deja destapada
        const uLeadDe = (o) => uA0 + (L - uA0 + 0.5) * liso(0.2, 1, o);
        const destapado = (b, t) => Math.min(1, Math.max(0, (uLeadDe(abierta(b, t)) + L) / (2 * L)));
        piezas.push({ pid, E, L, VC, uA0, abierta, uLeadDe, destapado, acentos, lams, hz });
        np++;
      }
      return { piezas };
    },
    aplicar(t, e, ctx, st) {
      if (!st) return;
      for (const P of st.piezas) {
        if (P.pid !== e.pieza) continue;
        // la tapa propia de la pieza se va y las láminas toman su lugar: a la pieza, cuánto destapa cada una (fases por capa)
        if (typeof ctx.fase === "function") { ctx.fase(P.pid, "abrir_agua", P.destapado(0, t)); ctx.fase(P.pid, "abrir_colector", P.destapado(1, t)); }
        // la capa abierta en el acento un momento (el `elemento` de la pieza)
        for (const a of P.acentos) {
          if (t < a.t0 || t > a.t1 + 0.8) continue;
          const k = liso(a.t0, a.t0 + 0.5, t) * (1 - liso(a.t1, a.t1 + 0.8, t)) * (0.85 + 0.15 * Math.cos((t - a.t0) * Math.PI * 1.6));
          const L = (ctx.cuadro.elementos[P.pid] = ctx.cuadro.elementos[P.pid] || []);
          for (const i of a.els) L.push({ i, k });
        }
      }
    },
    en(t, st, ctx) {
      if (!st) return;
      for (const P of st.piezas) {
        const E = P.E, L = P.L, VC = P.VC;
        P.lams.forEach((lm, b) => {
          const o = P.abierta(b, t);
          // dos fases: se despega (0–0.25) y se corre a lo largo de la calle hasta salir (0.25–1)
          const det = liso(0, 0.25, o), sl = liso(0.2, 1, o), uLead = P.uLeadDe(o);
          const vis = uLead < L - 0.05;
          lm.m.visible = vis; lm.mFilo.visible = vis && o > 0.002 && o < 0.998;
          if (!vis) return;
          const off = (u) => { const d = u - uLead; return DESPEGA * det + CURVA * det * (1 - 0.4 * sl) * Math.exp(-Math.max(0, d) / R_CURVA); };
          const uDe = (ug) => Math.min(L, Math.max(uLead, ug + (uLead - P.uA0)));
          const vF = (u) => VC - TC - off(u), vB = (u) => VC + 0.02 - off(u);
          const pA = lm.m.geometry.attributes.position.array;
          for (let i = 0; i < lm.VD.length; i++) {
            const [ug, z, cara, lado] = lm.VD[i];
            let Q;
            if (cara === 0) { const u = uDe(ug); Q = E(u, vF(u), z); }
            else if (cara === 1) { const u = uDe(ug); Q = E(u, vB(u), z); }
            else if (cara === 2) Q = E(uLead, lado ? vB(uLead) : vF(uLead), z);
            else { const u = uDe(ug); Q = E(u, lado ? vB(u) : vF(u), z); }
            pA[i * 3] = Q[0]; pA[i * 3 + 1] = Q[1]; pA[i * 3 + 2] = Q[2];
          }
          lm.m.geometry.attributes.position.needsUpdate = true;
          if (lm.mFilo.visible) {
            const pF = lm.mFilo.geometry.attributes.position.array, w = 0.18;
            for (let i = 0; i < lm.VF.length; i++) {
              const [z, l] = lm.VF[i], Q = E(uLead - 0.03, vF(uLead) + (l ? w : -0.02), z);
              pF[i * 3] = Q[0]; pF[i * 3 + 1] = Q[1]; pF[i * 3 + 2] = Q[2];
            }
            lm.mFilo.geometry.attributes.position.needsUpdate = true;
          }
        });
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
