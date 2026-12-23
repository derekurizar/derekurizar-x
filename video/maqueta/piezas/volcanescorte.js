// Pieza «volcanescorte» (ficha: volcanescorte.json; reglas: scripts/maqueta_tipos/volcanescorte.py): dos estratovolcanes
// genéricos vecinos cortados por la mitad en un mismo bloque-diagrama (esquema, no a escala), sin lugar real. Centrado en
// `lugar` y orientado por `rumbo` (u: del ACTIVO al DORMIDO; v: hacia el fondo; la cara del corte, v = 0, pasa por los dos
// cráteres). METROS de maqueta × `tamano`; z = altura sobre el llano del bloque (negativa hacia abajo).
// - EL ACTIVO: cono empinado con barrancos y material suelto arriba; en el corte, sus capas, la roca de abajo, una cámara
//   somera (una lente inclinada, encendida) y un conducto casi vertical con un leve desvío que llega al cráter, encendido.
//   Burbujas de gas suben por el conducto a tandas y salen por el cráter en bocanadas chicas (ceniza gris parda inclinada
//   por el `viento`, proyectiles incandescentes que caen en las laderas y ruedan), con un hilo de gas claro entre una y otra.
//   El ritmo de las bocanadas es irregular (no es un dato).
// - EL DORMIDO: roca de otro tono, más oscura y simétrica, sin humo ni brillo; en el corte, varios conductos viejos rellenos
//   de bloques con cavidades, sin cámara. Con la fase «retumbo» vibra y salen anillos de sus cavidades sin que suba nada.
// - FASES (las mueve el evento `fase`; la fase manda): abrir (solo con `abrir: true`: la mitad del frente se retira), gas,
//   magma (sin fase: lo que dicen `gas` y `magma`), tapar (se forma un tapón arriba del conducto: el gas se junta debajo y
//   cesan las bocanadas; al bajar, vuelven) y retumbo. Publica MAQ.VOLCANESCORTE.piezas[id].estado(t).
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto ni números.
(function (MAQ) {
  const L = 1050, WV = 650, D = 720;
  const UA = -470, RA = 450, HA = 560, RCA = 0.085;
  const UD = 500, RD = 470, HD = 520, RCD = 0.07;
  const UCAM = UA + 70, ZCAM = -430, LCAM = 210, TCAM = 62, INC = 0.17;
  const US = 15, TAU = 2 * Math.PI;
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const perfilA = (x) => x >= 1 ? 0 : x < RCA ? Math.pow(1 - RCA, 1.5) - 0.10 * (1 - (x / RCA) * (x / RCA)) : Math.pow(1 - x, 1.5);
  const perfilD = (x) => x >= 1 ? 0 : x < RCD ? Math.pow(1 - RCD, 1.35) - 0.05 * (1 - (x / RCD) * (x / RCD)) : Math.pow(1 - x, 1.35);
  const fase = (s) => ((s * 0.6180339887) % 1) * TAU;
  const llano = (u, v, ph) => 10 * Math.sin(u / 170 + ph) * Math.sin(v / 130 + 1.3 * ph);
  // el conducto del activo: de la cámara al cráter, casi vertical con un leve desvío (s: 0 abajo, 1 arriba)
  const ZB = ZCAM + TCAM * 0.55, ZT = HA * perfilA(0) - 6;
  const conU = (s, ph) => UCAM - 25 + (UA + 4 - (UCAM - 25)) * Math.pow(s, 0.8) + 9 * Math.sin(s * 5.5 + ph) * Math.sin(Math.PI * s);
  const conZ = (s) => ZB + (ZT - ZB) * s;
  const conW = (s) => 14 + 8 * (1 - s);
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  // los pueblos de la falda norte del dormido (x: fracción del radio, th: ángulo desde +u hacia +v, f: tamaño); la misma tabla
  // vive en scripts/maqueta_tipos/volcanescorte.py (sus lugares)
  const PUEBLOS = [[0.70, 1.20, 1.0], [0.80, 0.55, 0.8], [0.78, 1.95, 0.85], [0.90, 2.45, 0.7]];
  MAQ.VOLCANESCORTE = { L, WV, D, UA, RA, HA, UD, RD, HD, UCAM, ZCAM, perfilA, perfilD, PUEBLOS, piezas: {} };

  MAQ.PIEZAS.volcanescorte = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      MAQ.VOLCANESCORTE.piezas = {};
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, ph = fase(p.semilla);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        // ---- los tonos (todos del estilo)
        const cCenizaA = C("tierra_alta", "secundario").lerp(tonos.asfalto, 0.45).lerp(tonos.muro, 0.15).multiplyScalar(oscuro ? 1.15 : 0.92);
        const cLavaA = tonos.muro.clone().lerp(tonos.asfalto, 0.62).lerp(C("tierra_media", "secundario"), 0.2).multiplyScalar(0.72);
        const cSueltoA = cCenizaA.clone().lerp(tonos.pavimento, 0.25).multiplyScalar(1.05);
        const cBarranco = cCenizaA.clone().multiplyScalar(0.62);
        const cRocaD = tonos.asfalto.clone().lerp(C("mar_hondo", "mar"), 0.22).lerp(tonos.linea, 0.12).multiplyScalar(oscuro ? 1.2 : 0.62);
        const cRocaD2 = cRocaD.clone().lerp(tonos.muro, 0.14).multiplyScalar(0.9);
        const cBloque = cRocaD.clone().lerp(tonos.muro, 0.3).multiplyScalar(1.15), cBloque2 = cRocaD.clone().lerp(C("tierra_media", "secundario"), 0.25);
        const cJunta = cRocaD.clone().multiplyScalar(0.45), cHueco = tonos.asfalto.clone().multiplyScalar(0.18);
        const cBase = C("tierra_media", "secundario").lerp(tonos.muro, 0.25).lerp(tonos.asfalto, 0.3).multiplyScalar(oscuro ? 1.0 : 0.8);
        const cBase2 = cBase.clone().lerp(C("tierra_alta", "secundario"), 0.3).multiplyScalar(0.9);
        const cVerde = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.0 : 0.85), cCampo = tonos.campo.clone().lerp(tonos.campo2, 0.4);
        const cVerdeD = cVerde.clone().lerp(cRocaD, 0.45).multiplyScalar(0.85);
        const cSuelo = C("tierra_media", "secundario").lerp(tonos.campo, 0.35).multiplyScalar(0.8);
        const cMagma = tonos.mal.clone().lerp(C("luces", "acento"), 0.3), cLuz = C("luces", "acento"), cCaliente = tonos.mal.clone().lerp(cLavaA, 0.55);
        const cGas = tonos.muro.clone().lerp(C("costa", "secundario"), 0.25).multiplyScalar(oscuro ? 1.4 : 1.12);
        const cCeniza = C("tierra_alta", "secundario").lerp(tonos.asfalto, 0.55).lerp(tonos.muro, 0.2).multiplyScalar(noche ? 0.5 : 0.95);
        const cHilo = tonos.muro.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(noche ? 0.55 : 1.15);
        const cTapon = cLavaA.clone().multiplyScalar(0.75);
        // las faldas vivas: casas de block y lámina, iglesia, calles de tierra, milpas y bosque (genéricos)
        const cTierraV = C("tierra_media", "secundario").lerp(tonos.arena || tonos.pavimento, 0.35).multiplyScalar(oscuro ? 0.95 : 0.85);
        const cCalleT = (tonos.calle || tonos.pavimento).clone().lerp(cTierraV, 0.55).multiplyScalar(oscuro ? 1.05 : 1.0);
        const cPlazaT = (tonos.calle || tonos.pavimento).clone().lerp(cTierraV, 0.35).lerp(tonos.muro, 0.15);
        const cBlock = tonos.muro.clone().lerp(tonos.pavimento, 0.45).lerp(tonos.asfalto, 0.08);
        const cRepello = tonos.muro.clone().lerp(tonos.arena || tonos.pavimento, 0.35);
        const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.35).lerp(C("costa", "secundario"), 0.12).multiplyScalar(oscuro ? 1.05 : 0.95);
        const cOxido = cLamina.clone().lerp(tonos.mal, 0.3).lerp(cTierraV, 0.3).multiplyScalar(0.85);
        const cIglesia = tonos.muro.clone().lerp(tonos.arena || tonos.pavimento, 0.12).multiplyScalar(oscuro ? 1.0 : 1.08);
        const cTechoI = tonos.mal.clone().lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscuro ? 0.9 : 0.8);
        const cVano = tonos.asfalto.clone().multiplyScalar(0.3);
        const cMilpa = tonos.bien.clone().lerp(tonos.campo, 0.5).multiplyScalar(oscuro ? 0.8 : 0.75);
        const cSeca = C("tierra_alta", "secundario").lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.9 : 0.9);
        const cArado = cTierraV.clone().multiplyScalar(0.72);
        const cPino = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscuro ? 1.0 : 0.62);
        const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(oscuro ? 1.4 : 0.82);
        const cTronco = tonos.linea.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.7);
        const cResalta = tonos.acento.clone();
        // ---- `contraste` (0 = como era): en los estilos de caras oscuras (plano, noche) todo cae en el mismo tono; con él, los
        // estratos del dormido van en bandas con trazo claro, los conductos viejos en relleno claro y frío con su borde, las
        // cavidades en hueco negro con su ceja clara, y las faldas en los colores del estilo (casas claras con techo de otro tono,
        // parcelas en franjas, copas más oscuras). Todo de los colores del estilo.
        const KC = clamp(+p.contraste || 0, 0, 1);
        const cClaro = C("secundario", "linea"), cTierraE = C("tierra", "tierra_media"), cHondo = C("mar_hondo", "exterior");
        if (KC > 0) {
          cRocaD.lerp(cHondo, 0.25 * KC).lerp(cClaro, 0.10 * KC); cRocaD2.lerp(cClaro, 0.24 * KC);
          cBase.lerp(cTierraE, 0.10 * KC).lerp(cClaro, 0.04 * KC); cBase2.lerp(cTierraE, 0.2 * KC).lerp(cClaro, 0.06 * KC);
          cBloque.lerp(cClaro, 0.85 * KC).multiplyScalar(1 + 0.25 * KC); cBloque2.lerp(C("costa", "secundario"), 0.72 * KC).multiplyScalar(1 + 0.15 * KC);
          cJunta.lerp(cHondo, 0.6 * KC).multiplyScalar(1 - 0.4 * KC); cHueco.lerp(cHondo, 0.5 * KC).multiplyScalar(1 - 0.6 * KC);
          cVerdeD.lerp(cClaro, 0.14 * KC);
          cBlock.lerp(cClaro, 0.72 * KC); cRepello.lerp(cClaro, 0.8 * KC).lerp(cTierraE, 0.06 * KC); cIglesia.lerp(cClaro, 0.88 * KC);
          cLamina.lerp(cTierraE, 0.62 * KC).lerp(tonos.mal, 0.12 * KC); cOxido.lerp(cTierraE.clone().lerp(tonos.mal, 0.35), 0.62 * KC); cTechoI.lerp(tonos.mal.clone().lerp(cTierraE, 0.4), 0.7 * KC);
          cVano.lerp(cHondo, 0.5 * KC); cCalleT.lerp(cTierraE, 0.3 * KC).lerp(cClaro, 0.12 * KC); cPlazaT.lerp(cClaro, 0.35 * KC);
          cMilpa.lerp(tonos.bien.clone().multiplyScalar(0.62), 0.7 * KC); cSeca.lerp(tonos.medio.clone().multiplyScalar(0.7), 0.7 * KC); cArado.lerp(cTierraE.clone().multiplyScalar(0.72), 0.7 * KC);
          cPino.lerp(tonos.bien.clone().lerp(cHondo, 0.55).multiplyScalar(0.55), 0.75 * KC); cCopa.lerp(tonos.bien.clone().lerp(cHondo, 0.45).multiplyScalar(0.62), 0.75 * KC);
          cTronco.lerp(cTierraE.clone().multiplyScalar(0.5), 0.6 * KC);
        }
        const cTrazo = cClaro.clone().multiplyScalar(0.9), cTrazoA = cTierraE.clone().lerp(cClaro, 0.45).multiplyScalar(0.85);
        const y0 = ctx.suelo(p.x, p.y) - 0.6 * M;
        const W2 = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const wd = (du, dv, dz) => [du * ux - dv * uy, dz, -(du * uy + dv * ux)];
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        // la tapa: el llano y los dos conos (el activo con barrancos, el dormido liso y simétrico)
        const ribA = (u, v, x) => { const th = Math.atan2(v, u - UA); return 1 - 0.09 * Math.pow(0.5 + 0.5 * Math.sin(13 * th + ph + 2 * Math.sin(5 * th)), 6) * liso(0.08, 0.3, x) * (1 - liso(0.7, 1, x)); };
        const T = (u, v) => {
          const h = llano(u, v, ph), xa = Math.hypot(u - UA, v) / RA, xd = Math.hypot(u - UD, v) / RD;
          return Math.max(h, h + HA * perfilA(xa) * (xa < 1 ? ribA(u, v, xa) : 1), h + HD * perfilD(xd));
        };
        const mats = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return { m: malla.poner(acc, mat, orden), mat }; };
        const quad = (acc, P, col, n) => { const l = sombra(n[0], n[1], n[2]), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
        const nF = wd(0, -1, 0), nB = wd(0, 1, 0);

        // ================= la tapa (v de va a vb), en dos mitades: la del activo (u < US) y la del dormido
        const colTapa = (u, v, z) => {
          const xa = Math.hypot(u - UA, v) / RA, xd = Math.hypot(u - UD, v) / RD, n1 = ruido(u, v, 140, 3), n2 = ruido(u, v, 35, 4);
          let c = cVerde.clone().lerp(cCampo, 0.5 * n1).multiplyScalar(0.9 + 0.14 * n2);
          if (xa < 1) {
            const rib = ribA(u, v, xa);
            if (xa < RCA) c = cBarranco.clone().multiplyScalar(0.75);
            else if (xa < 0.45) c = cSueltoA.clone().lerp(cCenizaA, 0.5 * n2);
            else if (xa < 0.72) c = cCenizaA.clone().lerp(cVerde, liso(0.5, 0.72, xa) * 0.55 * n1 + 0.15);
            else c = c.lerp(cCenizaA, 0.25 * (1 - liso(0.72, 1, xa)));
            if (rib < 0.985) c.lerp(cBarranco, 0.7 * liso(0.985, 0.93, rib));
          } else if (xd < 1) {
            if (xd < RCD) c = cRocaD.clone().multiplyScalar(0.7);
            else if (xd < 0.4) c = cRocaD2.clone().multiplyScalar(0.95 + 0.1 * n2);
            else c = cVerdeD.clone().lerp(cRocaD2, 0.4 * (1 - liso(0.4, 0.9, xd))).multiplyScalar(0.9 + 0.14 * n2);
          } else c.lerp(cSuelo, 0.25 * n2);
          return c;
        };
        const tapa = (acc, ua, ub, va, vb) => {
          const nu = Math.ceil((ub - ua) / 9), nv = Math.ceil((vb - va) / 11), q0 = acc.pos.length / 3;
          for (let j = 0; j <= nv; j++) { const v = va + (vb - va) * j / nv;
            for (let i = 0; i <= nu; i++) { const u = ua + (ub - ua) * i / nu, z = T(u, v);
              const gx = (T(u - 4, v) - T(u + 4, v)) / 8, gy = (T(u, v - 4) - T(u, v + 4)) / 8, n = wd(gx, gy, 1), ln = Math.hypot(...n), l = sombra(n[0] / ln, n[1] / ln, n[2] / ln);
              const c = colTapa(u, Math.abs(v), z); acc.pos.push(...E(u, v, z)); acc.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = q0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; acc.idx.push(a, c, b, b, c, d); }
        };

        // ================= la cara del corte (v = vc), en bandas de color nítidas
        // arriba del llano: las capas del cono (paralelas a la ladera); abajo: la roca en estratos, con otro tono bajo el dormido
        const colRoca = (u, z) => {
          const kd = liso(US - 60, US + 60, u), n = ruido(u, z, 70, 7);
          const banda = Math.floor((z + 8 * Math.sin(u / 90 + ph)) / 38), alt = banda % 2 ? 1 : 0;
          const base = (alt ? cBase2 : cBase).clone().multiplyScalar(0.9 + 0.12 * n - 0.12 * clamp(-z / D, 0, 1));
          const dor = (alt ? cRocaD2 : cRocaD).clone().multiplyScalar(0.9 + 0.1 * n);
          let c = base.lerp(dor, kd * (1 - liso(RD * 1.05, RD * 1.35, Math.abs(u - UD))) + kd * 0.35);
          // el halo caliente alrededor del conducto y de la cámara del activo
          const dc = Math.abs(u - conU(clamp((z - ZB) / (ZT - ZB), 0, 1), ph)), dcam = Math.hypot((u - UCAM) / (LCAM * 1.25), (z - ZCAM) / (TCAM * 2.2));
          const h = (z > ZB - 20 ? Math.exp(-dc / 30) : 0) + Math.exp(-dcam * dcam * 1.6);
          return c.lerp(cCaliente, 0.45 * clamp(h, 0, 1));
        };
        const cara = (acc, ua, ub, vc, n) => {
          const nc = Math.ceil((ub - ua) / 6), l = sombra(n[0], n[1], n[2]);
          // abajo: filas de 30 m entre −D y el pie (el llano o el pie del cono)
          const NR = 26;
          for (let k = 0; k < NR; k++) for (let i = 0; i < nc; i++) {
            const u0 = ua + (ub - ua) * i / nc, u1 = ua + (ub - ua) * (i + 1) / nc;
            const za0 = -D + (llano(u0, vc, ph) + D) * k / NR, za1 = -D + (llano(u0, vc, ph) + D) * (k + 1) / NR;
            const zb0 = -D + (llano(u1, vc, ph) + D) * k / NR, zb1 = -D + (llano(u1, vc, ph) + D) * (k + 1) / NR;
            const um = (u0 + u1) / 2, zm = (za0 + za1) / 2, c = colRoca(um, zm), q = acc.pos.length / 3;
            for (const P of [E(u0, vc, za0), E(u1, vc, zb0), E(u1, vc, zb1), E(u0, vc, za1)]) { acc.pos.push(...P); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          // arriba: las capas del cono, entre el llano y la ladera (bandas paralelas a la ladera)
          const NL = 11;
          for (let k = 0; k < NL; k++) for (let i = 0; i < nc; i++) {
            const u0 = ua + (ub - ua) * i / nc, u1 = ua + (ub - ua) * (i + 1) / nc;
            const t0 = T(u0, vc), t1 = T(u1, vc), b0 = llano(u0, vc, ph), b1 = llano(u1, vc, ph);
            if (t0 - b0 < 0.5 && t1 - b1 < 0.5) continue;
            const f0 = k / NL, f1 = (k + 1) / NL, um = (u0 + u1) / 2, act = um < US;
            let c = act ? ((k % 2) ? cLavaA : cCenizaA).clone() : ((k % 2) ? cRocaD2 : cRocaD).clone().multiplyScalar(1.05);
            if (k === 0) c = act ? cSueltoA.clone() : cVerdeD.clone().lerp(cRocaD, 0.5);
            c.multiplyScalar(0.9 + 0.14 * ruido(um, k * 40, 22, 8));
            if (act) { const zm = b0 + (t0 - b0) * (f0 + f1) / 2; c.lerp(cCaliente, 0.45 * Math.exp(-Math.abs(um - conU(clamp((zm - ZB) / (ZT - ZB), 0, 1), ph)) / 26)); }
            const q = acc.pos.length / 3;
            for (const P of [E(u0, vc, t0 + (b0 - t0) * f0), E(u1, vc, t1 + (b1 - t1) * f0), E(u1, vc, t1 + (b1 - t1) * f1), E(u0, vc, t0 + (b0 - t0) * f1)]) { acc.pos.push(...P); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        // los cantos: a u fijo (izquierda y derecha) y la cara de atrás, en roca de bandas
        const canto = (acc, u, va, vb, n) => {
          const nv = Math.ceil((vb - va) / 12), NR = 18, l = sombra(n[0], n[1], n[2]);
          for (let k = 0; k < NR; k++) for (let j = 0; j < nv; j++) {
            const v0 = va + (vb - va) * j / nv, v1 = va + (vb - va) * (j + 1) / nv, t0 = T(u, v0), t1 = T(u, v1);
            const z00 = -D + (t0 + D) * k / NR, z01 = -D + (t0 + D) * (k + 1) / NR, z10 = -D + (t1 + D) * k / NR, z11 = -D + (t1 + D) * (k + 1) / NR;
            const c = k === NR - 1 ? cSuelo.clone() : colRoca(u, (z00 + z01) / 2), q = acc.pos.length / 3;
            for (const P of [E(u, v0, z00), E(u, v1, z10), E(u, v1, z11), E(u, v0, z01)]) { acc.pos.push(...P); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const atras = (acc, ua, ub, vb) => {
          const nc = Math.ceil((ub - ua) / 14), NR = 18, l = sombra(...nB);
          for (let k = 0; k < NR; k++) for (let i = 0; i < nc; i++) {
            const u0 = ua + (ub - ua) * i / nc, u1 = ua + (ub - ua) * (i + 1) / nc, t0 = T(u0, vb), t1 = T(u1, vb);
            const c = colRoca((u0 + u1) / 2, -D + (t0 + D) * (k + 0.5) / NR), q = acc.pos.length / 3;
            for (const P of [E(u0, vb, -D + (t0 + D) * k / NR), E(u1, vb, -D + (t1 + D) * k / NR), E(u1, vb, -D + (t1 + D) * (k + 1) / NR), E(u0, vb, -D + (t0 + D) * (k + 1) / NR)]) { acc.pos.push(...P); acc.col.push(c.r * l, c.g * l, c.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };

        // el lado del activo y el del dormido (el dormido vibra con «retumbo»: va en sus propias mallas)
        const topA = malla.nueva(), carA = malla.nueva(), topD = malla.nueva(), carD = malla.nueva();
        tapa(topA, -L, US, 0, WV); tapa(topD, US, L, 0, WV);
        cara(carA, -L, US, 0, nF); cara(carD, US, L, 0, nF);
        canto(carA, -L, 0, WV, wd(-1, 0, 0)); canto(carD, L, 0, WV, wd(1, 0, 0));
        atras(carA, -L, US, WV); atras(carD, US, L, WV);
        const mA = [poner(topA, { desfase: 0, textura: 0.3 }, 2), poner(carA, { desfase: 0 }, 3)];
        const mD = [poner(topD, { desfase: 0, textura: 0.3 }, 2), poner(carD, { desfase: 0 }, 3)];

        // ================= la mitad del frente (solo con `abrir`: la fase «abrir» la retira hacia el frente y abajo)
        let frente = null;
        if (p.abrir) {
          const ft = malla.nueva(), fc = malla.nueva();
          tapa(ft, -L, L, -WV, 0);
          atras(fc, -L, L, -WV); // la cara de enfrente (v = −WV)
          canto(fc, -L, -WV, 0, wd(-1, 0, 0)); canto(fc, L, -WV, 0, wd(1, 0, 0));
          frente = [poner(ft, { desfase: 0, textura: 0.3 }, 2), poner(fc, { desfase: 0 }, 3)].filter(Boolean);
        }

        // ================= el activo en el corte: la cámara (lente inclinada) y el conducto, encendidos; el tapón
        const VC = -1.4, fuego = malla.nueva();
        { // la cámara: una lente con su borde más oscuro y el centro más vivo
          const n = 48, q0 = fuego.pos.length / 3, l = sombra(...nF);
          const pt = (a, k) => { const x = LCAM * k * Math.cos(a), z = TCAM * k * Math.sin(a) * (1 + 0.25 * Math.cos(a)) * (1 + 0.08 * Math.sin(3 * a + ph));
            return [UCAM + x * Math.cos(INC) - z * Math.sin(INC), ZCAM + x * Math.sin(INC) + z * Math.cos(INC)]; };
          const [uc, zc] = pt(0, 0); fuego.pos.push(...E(uc, VC, zc)); fuego.col.push(cLuz.r * l, cLuz.g * l, cLuz.b * l);
          for (const k of [0.55, 1]) for (let j = 0; j < n; j++) { const [u, z] = pt(TAU * j / n, k), c = k < 1 ? cMagma.clone().lerp(cLuz, 0.3) : cMagma.clone().multiplyScalar(0.62);
            fuego.pos.push(...E(u, VC, z)); fuego.col.push(c.r * l, c.g * l, c.b * l); }
          for (let j = 0; j < n; j++) { const a = q0 + 1 + j, b = q0 + 1 + (j + 1) % n; fuego.idx.push(q0, a, b); fuego.idx.push(a, a + n, b, b, a + n, b + n); }
          // el conducto: una cinta de bordes oscuros y alma viva
          const NS = 60, q1 = fuego.pos.length / 3;
          for (let i = 0; i <= NS; i++) { const s = i / NS, u = conU(s, ph), z = conZ(s), w = conW(s);
            for (const [d, c] of [[-1, cMagma.clone().multiplyScalar(0.6)], [0, cMagma.clone().lerp(cLuz, 0.35)], [1, cMagma.clone().multiplyScalar(0.6)]]) { fuego.pos.push(...E(u + d * w, VC, z)); fuego.col.push(c.r * l, c.g * l, c.b * l); } }
          for (let i = 0; i < NS; i++) for (let j = 0; j < 2; j++) { const a = q1 + i * 3 + j, b = a + 1, c = a + 3, d = c + 1; fuego.idx.push(a, b, c, b, d, c); }
          malla.marcarLuz(fuego, 0, 1);
        }
        const matF = malla.material({ desfase: 3, luz: true }); mats.push(matF); const mFuego = malla.poner(fuego, matF, 4);
        // el resplandor del cráter (un disco encendido en el fondo del cráter, de la mitad de atrás)
        const glow = malla.nueva();
        { const n = 24, zc = HA * perfilA(0) + 1, q0 = 0, c = cMagma.clone().lerp(cLuz, 0.4); glow.pos.push(...E(UA, 2, zc)); glow.col.push(c.r, c.g, c.b);
          for (let j = 0; j <= n; j++) { const a = Math.PI * j / n, rr = RA * RCA * 0.9; glow.pos.push(...E(UA + rr * Math.cos(a), Math.max(0.5, rr * Math.sin(a)), zc + 2)); glow.col.push(c.r * 0.7, c.g * 0.7, c.b * 0.7); if (j) glow.idx.push(q0, q0 + j, q0 + j + 1); }
          malla.marcarLuz(glow, 0, 1); }
        const matG = malla.material({ desfase: 4, luz: true }); mats.push(matG); const mGlow = malla.poner(glow, matG, 5);
        // el tapón quebradizo: bloques oscuros que llenan lo alto del conducto (escala con la fase «tapar»)
        const tapon = malla.nueva(), sTap = 0.86;
        { const l = sombra(...nF);
          for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
            const s0 = sTap + (1 - sTap) * i / 5, s1 = sTap + (1 - sTap) * (i + 1) / 5, w = conW(s0), u = conU((s0 + s1) / 2, ph);
            const ua = u - w + 2 * w * j / 3 + 0.8, ub = u - w + 2 * w * (j + 1) / 3 - 0.8, za = conZ(s0) + 0.8, zb = conZ(s1) - 0.8;
            const c = cTapon.clone().multiplyScalar(0.8 + 0.4 * hz(i * 3 + j, 60));
            quad(tapon, [E(ua, VC - 0.8, za), E(ub, VC - 0.8, za), E(ub, VC - 0.8, zb), E(ua, VC - 0.8, zb)], c, nF);
          } }
        const tapM = poner(tapon, { desfase: 5 }, 5);

        // ================= el dormido en el corte: los conductos viejos, rellenos de bloques, con cavidades
        const nCon = clamp(p.conductos | 0, 2, 6), vieja = malla.nueva(), CAV = [];
        const zTopD = (u) => T(u, 0);
        for (let c = 0; c < nCon; c++) {
          const f = nCon === 1 ? 0.5 : c / (nCon - 1), u0 = UD + (f - 0.5) * RD * 0.95 + (hz(c, 70) - 0.5) * 40;
          const zb = -D * (0.55 + 0.35 * hz(c, 71)), llega = c === Math.floor(nCon / 2) ? 1 : 0.55 + 0.4 * hz(c, 72);
          const zt = zb + (zTopD(u0) - 25 - zb) * llega, w0 = (9 + 8 * hz(c, 73)) * (1 + 0.3 * KC), des = (hz(c, 74) - 0.5) * 70;
          const cu = (s) => u0 + des * s + 10 * Math.sin(s * 4 + c + ph);
          const NS = Math.max(8, Math.ceil((zt - zb) / (w0 * 1.6)));
          // el fondo oscuro del conducto y los bloques encima (cada uno con su tono y su junta)
          for (let i = 0; i < NS; i++) {
            const s0 = i / NS, s1 = (i + 1) / NS, z0 = zb + (zt - zb) * s0, z1 = zb + (zt - zb) * s1, w = w0 * (0.85 + 0.3 * hz(c * 97 + i, 75));
            const ua = cu(s0), ub = cu(s1);
            quad(vieja, [E(ua - w, VC, z0), E(ua + w, VC, z0), E(ub + w, VC, z1), E(ub - w, VC, z1)], cJunta, nF);
            const nb = hz(c * 97 + i, 76) < 0.5 ? 1 : 2;
            for (let b = 0; b < nb; b++) {
              const um = (ua + ub) / 2 - w + 2 * w * (b + 0.5) / nb, bw = w / nb * (0.72 + 0.2 * hz(c * 97 + i * 3 + b, 77)), zm = (z0 + z1) / 2, bh = (z1 - z0) * (0.38 + 0.08 * hz(c * 97 + i * 3 + b, 78));
              const rot = (hz(c * 97 + i * 3 + b, 79) - 0.5) * 0.5, cs = Math.cos(rot), sn = Math.sin(rot);
              const pt = (a, b2) => E(um + a * cs - b2 * sn, VC - 0.6, zm + a * sn + b2 * cs);
              quad(vieja, [pt(-bw, -bh), pt(bw, -bh), pt(bw, bh), pt(-bw, bh)], (hz(c * 31 + i * 7 + b, 80) < 0.5 ? cBloque : cBloque2).clone().multiplyScalar(0.85 + 0.3 * hz(c * 13 + i + b, 81)), nF);
            }
            // con contraste: el borde claro del conducto (las dos paredes), para que se lea contra la roca
            if (KC > 0) { const bw2 = 1.2 + 1.6 * KC, cb = cTrazo.clone().multiplyScalar(0.55 + 0.45 * KC);
              for (const sg of [-1, 1]) quad(vieja, [E(ua + sg * w - bw2, VC - 0.9, z0), E(ua + sg * w + bw2, VC - 0.9, z0), E(ub + sg * w + bw2, VC - 0.9, z1), E(ub + sg * w - bw2, VC - 0.9, z1)], cb, nF); }
          }
          // las cavidades (huecos oscuros a lo largo del conducto)
          const nCav = 1 + Math.floor(2.2 * hz(c, 82));
          for (let k = 0; k < nCav; k++) {
            const s = 0.15 + 0.7 * hz(c * 11 + k, 83), u = cu(s), z = zb + (zt - zb) * s, rc = w0 * (1.1 + 0.7 * hz(c * 11 + k, 84)) * (1 + 0.45 * KC), rz = rc * (0.6 + 0.3 * hz(c * 11 + k, 85));
            const n = 18, q0 = vieja.pos.length / 3, l = sombra(...nF);
            vieja.pos.push(...E(u, VC - 1.2, z)); vieja.col.push(cHueco.r * l, cHueco.g * l, cHueco.b * l);
            for (let j = 0; j < n; j++) { const a = TAU * j / n, rr = 1 + 0.18 * Math.sin(3 * a + k + c); vieja.pos.push(...E(u + rc * rr * Math.cos(a), VC - 1.2, z + rz * rr * Math.sin(a))); vieja.col.push(cHueco.r * l * 1.4, cHueco.g * l * 1.4, cHueco.b * l * 1.4); }
            for (let j = 0; j < n; j++) vieja.idx.push(q0, q0 + 1 + j, q0 + 1 + (j + 1) % n);
            // con contraste: la ceja clara alrededor del hueco
            if (KC > 0) { const q1 = vieja.pos.length / 3, dd = 2.0 + 2.2 * KC, cr = cTrazo.clone().multiplyScalar(0.6 + 0.4 * KC);
              for (let j = 0; j < n; j++) { const a = TAU * j / n, rr = 1 + 0.18 * Math.sin(3 * a + k + c);
                for (const e of [0, dd]) { vieja.pos.push(...E(u + (rc * rr + e) * Math.cos(a), VC - 1.3, z + (rz * rr + e) * Math.sin(a))); vieja.col.push(cr.r * l, cr.g * l, cr.b * l); } }
              for (let j = 0; j < n; j++) { const a0 = q1 + j * 2, b0 = q1 + ((j + 1) % n) * 2; vieja.idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); } }
            CAV.push([u, z, rc]);
          }
        }
        const mVieja = poner(vieja, { desfase: 3 }, 4); if (mVieja) mD.push(mVieja);

        // ================= con contraste: el trazo claro del bloque (el perfil de la cara, sus cantos y su base) y las juntas de
        // los estratos en la cara del corte (claras bajo el dormido, más tenues bajo el activo); van con su mitad
        if (KC > 0) {
          const trzA = malla.nueva(), trzD = malla.nueva(), wT = 2.2 + 2.6 * KC, VT = -0.7;
          const raya = (acc, pts, w, col) => {   // pts [[u, z]] en la cara (v = VT): una cinta de ancho w perpendicular al trazo
            for (let i = 0; i + 1 < pts.length; i++) { const [u0, z0] = pts[i], [u1, z1] = pts[i + 1], du = u1 - u0, dz = z1 - z0, ln = Math.hypot(du, dz) || 1, nu = -dz / ln * w / 2, nz = du / ln * w / 2;
              quad(acc, [E(u0 - nu, VT, z0 - nz), E(u1 - nu, VT, z1 - nz), E(u1 + nu, VT, z1 + nz), E(u0 + nu, VT, z0 + nz)], col, nF); } };
          const lado = (u) => (u < US ? trzA : trzD);
          // el perfil de la cara (la tapa en v = 0) y la base, en tramos por mitad
          for (const [ua, ub] of [[-L, US], [US, L]]) {
            const pts = [], base = []; for (let u = ua; u <= ub + 0.01; u += 6) { pts.push([u, T(u, 0) + 0.5]); base.push([u, -D + wT / 2]); }
            raya(lado(ua + 1), pts, wT * 1.15, cTrazo); raya(lado(ua + 1), base, wT, cTrazo.clone().multiplyScalar(0.8));
          }
          // los cantos de la cara (verticales) y el lindero del bloque arriba en los cantos y atrás
          for (const [u, sg] of [[-L, 1], [L, -1]]) raya(lado(u), [[u + sg * wT / 2, -D], [u + sg * wT / 2, T(u, 0)]], wT, cTrazo.clone().multiplyScalar(0.85));
          { const borde = (acc, P, ref) => { for (let i = 0; i + 1 < P.length; i++) { const [u0, v0] = P[i], [u1, v1] = P[i + 1];
              quad(acc, [E(u0, v0, T(u0, v0) + 0.6), E(u1, v1, T(u1, v1) + 0.6), E(u1, v1, T(u1, v1) - wT * 1.2), E(u0, v0, T(u0, v0) - wT * 1.2)], cTrazo.clone().multiplyScalar(0.7), ref); } };
            for (const [u, n] of [[-L - 0.4, wd(-1, 0, 0)], [L + 0.4, wd(1, 0, 0)]]) { const P = []; for (let v = 0; v <= WV + 0.01; v += 12) P.push([u, v]); borde(lado(u), P, n); }
            for (const [ua, ub] of [[-L, US], [US, L]]) { const P = []; for (let u = ua; u <= ub + 0.01; u += 14) P.push([u, WV + 0.4]); borde(lado(ua + 1), P, nB); } }
          // las juntas de los estratos (las fronteras de las bandas de 38 m de colRoca), bajo el llano
          for (const [ua, ub, acc, k0] of [[-L + wT, US, trzA, 0.45], [US, L - wT, trzD, 1]]) {
            for (let nb = Math.ceil(-D / 38); nb * 38 < 30; nb++) {
              let seg = [];
              for (let u = ua; u <= ub + 0.01; u += 8) { const z = nb * 38 - 8 * Math.sin(u / 90 + ph);
                if (z > -D + 6 && z < llano(u, 0, ph) - 4) seg.push([u, z]); else { if (seg.length > 1) raya(acc, seg, (1.0 + 1.4 * KC) * (k0 < 1 ? 0.8 : 1), (k0 < 1 ? cTrazoA : cTrazo).clone().multiplyScalar(0.42 + 0.3 * k0)); seg = []; } }
              if (seg.length > 1) raya(acc, seg, (1.0 + 1.4 * KC) * (k0 < 1 ? 0.8 : 1), (k0 < 1 ? cTrazoA : cTrazo).clone().multiplyScalar(0.42 + 0.3 * k0));
            }
          }
          const rA = poner(trzA, { desfase: 3 }, 4); if (rA) mA.push(rA);
          const rD = poner(trzD, { desfase: 3 }, 4); if (rD) mD.push(rD);
        }

        // ================= las faldas vivas (pueblos, milpas, bosque; con los tres en 0 la pieza queda como era)
        // En la falda norte del dormido (la mitad de atrás, v > 0): pueblos de casas de block y lámina con su iglesia, su plaza y
        // sus calles de tierra; milpas en parcelas con surcos; bosque genérico en la falda media. En el activo, solo vegetación
        // genérica en la falda baja y nada cerca de la cumbre. Medidas de esquema (casas de 13–16 m: legibles a 1.5–2.5 km).
        const NPU = clamp(p.pueblos | 0, 0, 4), KMI = clamp(+p.milpas || 0, 0, 1), KBO = clamp(+p.bosque || 0, 0, 1);
        const pD = (x, th) => [UD + x * RD * Math.cos(th), x * RD * Math.sin(th)], pA = (x, th) => [UA + x * RA * Math.cos(th), x * RA * Math.sin(th)];
        const PUE = [], brV = [], casasPub = [], matsPue = [], ocup = [];
        let gAnillo = null, mAnillo = null;
        if (NPU || KMI > 0 || KBO > 0) {
          // caras con la normal calculada (ref: hacia dónde es «afuera» en el mundo; sin ref, hacia arriba)
          const caraN = (acc, P, col, ref) => {
            const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
            if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
            for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          };
          const conoN = (acc, P, rr, h, seg, col) => {
            const Tp = [P[0], P[1] + h, P[2]];
            for (let i = 0; i < seg; i++) { const a0 = TAU * i / seg, a1 = TAU * (i + 1) / seg, am = (a0 + a1) / 2;
              caraN(acc, [[P[0] + rr * Math.cos(a0), P[1], P[2] + rr * Math.sin(a0)], [P[0] + rr * Math.cos(a1), P[1], P[2] + rr * Math.sin(a1)], Tp, Tp], col, [Math.cos(am), rr / h, Math.sin(am)]); }
          };
          const gema = (acc, P, rx, ry, rz, rot, col) => {
            const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
            for (let i = 0; i < oct.length; i += 9) {
              const v = [];
              for (let j = 0; j < 9; j += 3) { const x = oct[i + j] * rx, y = oct[i + j + 1] * ry, z = oct[i + j + 2] * rz; v.push([P[0] + x * cr - z * sr, P[1] + y, P[2] + x * sr + z * cr]); }
              const e1 = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]];
              let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
              const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
              const q = acc.pos.length / 3;
              for (const w of v) { acc.pos.push(w[0], w[1], w[2]); acc.col.push(c.r, c.g, c.b); }
              acc.idx.push(q, q + 1, q + 2);
            }
          };
          // una cinta sobre la tapa (pts [[u, v]], ancho en m) y una lámina (rejilla de [u, v]) sobre la tapa
          const cinta = (acc, pts, ancho, lev, col) => {
            for (let i = 0; i + 1 < pts.length; i++) {
              const [u0, v0] = pts[i], [u1, v1] = pts[i + 1], du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv) || 1, nu = -dv / l * ancho / 2, nv = du / l * ancho / 2;
              const c = col.clone().multiplyScalar(0.94 + 0.1 * hz(i + Math.round(u0), 140));
              caraN(acc, [E(u0 - nu, v0 - nv, T(u0 - nu, v0 - nv) + lev), E(u0 + nu, v0 + nv, T(u0 + nu, v0 + nv) + lev), E(u1 + nu, v1 + nv, T(u1 + nu, v1 + nv) + lev), E(u1 - nu, v1 - nv, T(u1 - nu, v1 - nv) + lev)], c, null);
            }
          };
          const lamina = (acc, G, col, lev) => {      // G: filas de [u, v]
            for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < G[i].length; j++) {
              const P = [G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]].map(([u, v]) => E(u, v, T(u, v) + lev));
              caraN(acc, P, col, null);
            }
          };
          const libre = (u, v, rad) => ocup.every((o) => Math.hypot(u - o[0], v - o[1]) > rad + o[2]);
          const muros = malla.nueva(), techos = malla.nueva(), vanos = malla.nueva(), luzV = malla.nueva(), calles = malla.nueva();
          const LN = noche;
          // ---- una casa de block con techo de lámina de un agua (frente hacia ey, más bajo adelante)
          const casa = (hu, hv, ex, ey, A, B, H, k) => {
            const F = (a, b, z) => E(hu + a * ex[0] + b * ey[0], hv + a * ex[1] + b * ey[1], z), UV = (a, b) => [hu + a * ex[0] + b * ey[0], hv + a * ex[1] + b * ey[1]];
            const zz = [[-A, -B], [A, -B], [A, B], [-A, B]].map(([a, b]) => T(...UV(a, b))), z0 = Math.min(...zz) - 1.5, zg = Math.max(...zz), zf = zg + H, zb = zf + 2.6;
            const nE = wd(ex[0], ex[1], 0), nY = wd(ey[0], ey[1], 0), neg = (n) => n.map((x) => -x);
            const cm = (hz(k, 141) < 0.62 ? cBlock : cRepello).clone().multiplyScalar(0.88 + 0.2 * hz(k, 142));
            caraN(muros, [F(-A, B, z0), F(A, B, z0), F(A, B, zf), F(-A, B, zf)], cm, nY);
            caraN(muros, [F(-A, -B, z0), F(A, -B, z0), F(A, -B, zb), F(-A, -B, zb)], cm.clone().multiplyScalar(0.95), neg(nY));
            for (const sg of [-1, 1]) caraN(muros, [F(sg * A, -B, z0), F(sg * A, B, z0), F(sg * A, B, zf), F(sg * A, -B, zb)], cm, sg > 0 ? nE : neg(nE));
            // la lámina con su alero, y su canto (se lee el grosor)
            const o = 1.1, zo = (b) => zf + (zb - zf) * (B - b) / (2 * B), cl = (hz(k, 143) < 0.3 ? cOxido : cLamina).clone().multiplyScalar(0.9 + 0.16 * hz(k, 144));
            caraN(techos, [F(-A - o, B + o, zo(B + o)), F(A + o, B + o, zo(B + o)), F(A + o, -B - o, zo(-B - o)), F(-A - o, -B - o, zo(-B - o))], cl, null);
            caraN(techos, [F(-A - o, B + o, zo(B + o) - 0.5), F(A + o, B + o, zo(B + o) - 0.5), F(A + o, B + o, zo(B + o)), F(-A - o, B + o, zo(B + o))], cl.clone().multiplyScalar(0.6), nY);
            // la puerta y una o dos ventanas al frente; de noche, casi todas encendidas
            const sd = (hz(k, 145) - 0.5) * (A - 2.5), zp = zz[2] * 0.5 + zz[3] * 0.5, bF = B + 0.06;
            caraN(vanos, [F(sd - 1.0, bF, zp), F(sd + 1.0, bF, zp), F(sd + 1.0, bF, zp + 3.4), F(sd - 1.0, bF, zp + 3.4)], cVano, nY);
            for (const sv of [sd > 0 ? sd - 4.2 : sd + 4.2, sd > 0 ? -A + 2.4 : A - 2.4]) {
              if (Math.abs(sv - sd) < 2.6 || Math.abs(sv) > A - 1.4) continue;
              const on = LN && hz(k * 7 + Math.round(sv), 146) < 0.75, Pw = [F(sv - 1.2, bF, zp + 1.6), F(sv + 1.2, bF, zp + 1.6), F(sv + 1.2, bF, zp + 3.4), F(sv - 1.2, bF, zp + 3.4)];
              if (on) { caraN(luzV, Pw, cLuz, nY); brV.push(F(sv, B + 1.5, zp + 2.5)); } else caraN(vanos, Pw, cVano, nY);
            }
            const [x, y] = W2(hu, hv), wx = ex[0] * ux - ex[1] * uy, wy = ex[0] * uy + ex[1] * ux;
            casasPub.push({ x, y, la: 2 * A * M, lb: 2 * B * M, rumbo: Math.atan2(wy, wx), alto: (H + 2.6) * M, grupo: 0, pueblo: PUE.length + 1 });
          };
          // ---- la iglesia (genérica): nave encalada con techo de dos aguas, torre al frente con su remate; mira a la plaza
          const iglesia = (hu, hv, ex, ey, k) => {
            const A = 8, B = 17, F = (a, b, z) => E(hu + a * ex[0] + b * ey[0], hv + a * ex[1] + b * ey[1], z), UV = (a, b) => [hu + a * ex[0] + b * ey[0], hv + a * ex[1] + b * ey[1]];
            const zz = [[-A, -B], [A, -B], [A, B + 7], [-A, B + 7]].map(([a, b]) => T(...UV(a, b))), z0 = Math.min(...zz) - 2, zg = Math.max(...zz), zw = zg + 13, zr = zw + 7.5;
            const nE = wd(ex[0], ex[1], 0), nY = wd(ey[0], ey[1], 0), neg = (n) => n.map((x) => -x);
            // el atrio: un zócalo plano alrededor
            caraN(muros, [F(-A - 3, B + 9, zg + 0.4), F(A + 3, B + 9, zg + 0.4), F(A + 3, -B - 2, zg + 0.4), F(-A - 3, -B - 2, zg + 0.4)], cPlazaT.clone().multiplyScalar(1.08), null);
            for (const sg of [-1, 1]) caraN(muros, [F(sg * A, -B, z0), F(sg * A, B, z0), F(sg * A, B, zw), F(sg * A, -B, zw)], cIglesia, sg > 0 ? nE : neg(nE));
            for (const sg of [-1, 1]) { const b = sg * B;
              caraN(muros, [F(-A, b, z0), F(A, b, z0), F(A, b, zw), F(-A, b, zw)], cIglesia.clone().multiplyScalar(sg > 0 ? 1.04 : 0.96), sg > 0 ? nY : neg(nY));
              caraN(muros, [F(-A, b, zw), F(A, b, zw), F(0, b, zr), F(0, b, zr)], cIglesia, sg > 0 ? nY : neg(nY)); }
            // contrafuertes a los lados
            for (const sg of [-1, 1]) for (const b of [-11, -3.5, 4]) {
              const a0 = sg * A, a1 = sg * (A + 1.6);
              caraN(muros, [F(a1, b - 1, z0), F(a1, b + 1, z0), F(a1, b + 1, zw - 3), F(a1, b - 1, zw - 3)], cIglesia.clone().multiplyScalar(0.92), sg > 0 ? nE : neg(nE));
              caraN(muros, [F(a0, b + 1, z0), F(a1, b + 1, z0), F(a1, b + 1, zw - 3), F(a0, b + 1, zw - 3)], cIglesia.clone().multiplyScalar(0.85), nY);
              caraN(muros, [F(a0, b - 1, z0), F(a1, b - 1, z0), F(a1, b - 1, zw - 3), F(a0, b - 1, zw - 3)], cIglesia.clone().multiplyScalar(0.85), neg(nY));
              caraN(techos, [F(a0, b - 1, zw - 1), F(a1, b - 1, zw - 3), F(a1, b + 1, zw - 3), F(a0, b + 1, zw - 1)], cIglesia.clone().multiplyScalar(0.8), null);
            }
            // el techo de dos aguas
            for (const sg of [-1, 1]) caraN(techos, [F(sg * (A + 1), -B - 1, zw - 0.6), F(sg * (A + 1), B + 1, zw - 0.6), F(0, B + 1, zr + 0.4), F(0, -B - 1, zr + 0.4)], cTechoI.clone().multiplyScalar(sg > 0 ? 1 : 0.92), null);
            // las ventanas altas de la nave (de noche, encendidas)
            for (const sg of [-1, 1]) for (const b of [-7.3, 0.2, 7.5]) {
              const Pw = [F(sg * (A + 0.06), b - 1.1, zw - 7), F(sg * (A + 0.06), b + 1.1, zw - 7), F(sg * (A + 0.06), b + 1.1, zw - 2.6), F(sg * (A + 0.06), b - 1.1, zw - 2.6)];
              if (LN) { caraN(luzV, Pw, cLuz.clone().multiplyScalar(0.85), sg > 0 ? nE : neg(nE)); brV.push(F(sg * (A + 1.5), b, zw - 4.8)); } else caraN(vanos, Pw, cVano, sg > 0 ? nE : neg(nE));
            }
            // la torre al frente con su campanario y su remate
            const ta = 3.8, tb0 = B - 1, tb1 = B + 6.6, zt = zw + 13, zc = zt + 7;
            for (const sg of [-1, 1]) caraN(muros, [F(sg * ta, tb0, z0), F(sg * ta, tb1, z0), F(sg * ta, tb1, zt), F(sg * ta, tb0, zt)], cIglesia.clone().multiplyScalar(1.02), sg > 0 ? nE : neg(nE));
            caraN(muros, [F(-ta, tb1, z0), F(ta, tb1, z0), F(ta, tb1, zt), F(-ta, tb1, zt)], cIglesia.clone().multiplyScalar(1.08), nY);
            caraN(muros, [F(-ta - 0.4, tb1 + 0.4, zw + 1), F(ta + 0.4, tb1 + 0.4, zw + 1), F(ta + 0.4, tb1 + 0.4, zw + 2), F(-ta - 0.4, tb1 + 0.4, zw + 2)], cIglesia.clone().multiplyScalar(0.8), nY);
            const tm = (tb0 + tb1) / 2, Tp = F(0, tm, zc);
            for (const [a0, b0, a1, b1, n] of [[-ta, tb1, ta, tb1, nY], [ta, tb1, ta, tb0, nE], [ta, tb0, -ta, tb0, neg(nY)], [-ta, tb0, -ta, tb1, neg(nE)]]) caraN(techos, [F(a0, b0, zt), F(a1, b1, zt), Tp, Tp], cTechoI, [n[0], 0.7, n[2]]);
            for (const [b, n, a] of [[tb1 + 0.06, nY, 0], [tb0 - 0.06, neg(nY), 0]]) caraN(vanos, [F(a - 1.3, b, zt - 6), F(a + 1.3, b, zt - 6), F(a + 1.3, b, zt - 1.5), F(a - 1.3, b, zt - 1.5)], cVano, n);
            for (const sg of [-1, 1]) caraN(vanos, [F(sg * (ta + 0.06), tm - 1.3, zt - 6), F(sg * (ta + 0.06), tm + 1.3, zt - 6), F(sg * (ta + 0.06), tm + 1.3, zt - 1.5), F(sg * (ta + 0.06), tm - 1.3, zt - 1.5)], cVano, sg > 0 ? nE : neg(nE));
            // la puerta (de noche, encendida)
            const Pp = [F(-1.7, tb1 + 0.08, zz[2] - 0.2), F(1.7, tb1 + 0.08, zz[2] - 0.2), F(1.7, tb1 + 0.08, zz[2] + 5), F(-1.7, tb1 + 0.08, zz[2] + 5)];
            if (LN) { caraN(luzV, Pp, cLuz, nY); brV.push(F(0, tb1 + 2, zz[2] + 2.5)); } else caraN(vanos, Pp, cVano, nY);
            const [x, y] = W2(hu, hv), wx = ex[0] * ux - ex[1] * uy, wy = ex[0] * uy + ex[1] * ux;
            casasPub.push({ x, y, la: 2 * A * M, lb: (2 * B + 7) * M, rumbo: Math.atan2(wy, wx), alto: (zc - zg) * M, grupo: 0, pueblo: PUE.length + 1, iglesia: true });
          };
          // ---- los pueblos: plaza, iglesia arriba de la plaza mirándola, calles de tierra y casas a los lados
          for (let ip = 0; ip < NPU; ip++) {
            const [px, pth, pf] = PUEBLOS[ip], [cu, cv] = pD(px, pth), au = Math.cos(pth), av = Math.sin(pth), tu = -av, tv = au;
            const Rp = 92 * pf, Ra = 56 * pf, S2 = (s, r) => [cu + s * tu + r * au, cv + s * tv + r * av], kp = 5000 + ip * 997;
            const filas = [-24, 24].concat(pf >= 0.85 ? [64 * pf] : []), cols = [-28, 28].concat(pf >= 0.95 ? [-74, 74] : []);
            for (const r of filas) { const pts = []; for (let s = -Rp * 1.08; s <= Rp * 1.08 + 0.1; s += 8) pts.push(S2(s + 3 * Math.sin(s / 31 + ip), r + 2.5 * Math.sin(s / 23 + ip))); cinta(calles, pts, 7.5, 0.9, cCalleT); }
            for (const s of cols) { if (Math.abs(s) > Rp) continue; const pts = []; for (let r = -Ra - 18; r <= Ra + 26 + 0.1; r += 8) pts.push(S2(s + 2 * Math.sin(r / 19 + ip), r)); cinta(calles, pts, 6.5, 0.95, cCalleT); }
            // el camino que baja del pueblo hacia el llano (por la falda, siguiendo la pendiente)
            { const pts = []; for (let r = Ra + 26; r <= Ra + 150; r += 9) pts.push(S2(6 * Math.sin(r / 27 + ip * 2), r)); cinta(calles, pts, 6, 0.9, cCalleT.clone().multiplyScalar(0.95)); }
            // la plaza (con su borde)
            { const G = []; for (let i = 0; i <= 6; i++) { const f = []; for (let j = 0; j <= 6; j++) f.push(S2(-19 + 38 * j / 6, -19 + 38 * i / 6)); G.push(f); } lamina(calles, G, cPlazaT, 1.15); }
            for (const [s0, r0, s1, r1] of [[-19, -19, 19, -19], [19, -19, 19, 19], [19, 19, -19, 19], [-19, 19, -19, -19]]) { const pts = []; for (let q = 0; q <= 5; q++) pts.push(S2(s0 + (s1 - s0) * q / 5, r0 + (r1 - r0) * q / 5)); cinta(calles, pts, 1.6, 1.35, cBlock.clone().multiplyScalar(0.8)); }
            // la iglesia arriba de la plaza, mirándola
            const [iu, iv] = S2(0, -54); iglesia(iu, iv, [tu, tv], [au, av], kp); ocup.push([iu, iv, 22], [...S2(0, 0), 22]);
            // las casas a los lados de las calles (las que caben, sin encimarse)
            const cand = [];
            for (const r of filas) for (const sg of [-1, 1]) for (let s = -Rp; s <= Rp; s += 17) cand.push({ s: s + 3 * (hz(kp + cand.length, 150) - 0.5), r: r + sg * 12.5, ex: [tu, tv], ey: [-sg * au, -sg * av] });
            for (const s of cols) for (const sg of [-1, 1]) for (let r = -Ra - 10; r <= Ra + 18; r += 17) cand.push({ s: s + sg * 12, r: r + 3 * (hz(kp + cand.length, 150) - 0.5), ex: [au, av], ey: [-sg * tu, -sg * tv] });
            const pueblo = { id: ip + 1, u: cu, v: cv, Rp, Ra, casas: 0 };
            cand.forEach((c, ic) => {
              const k = kp + ic * 13, e = (c.s / (Rp * (0.92 + 0.2 * hz(k, 151)))) ** 2 + (c.r / (Ra + 22)) ** 2;
              if (e > 1 || hz(k, 152) < 0.12) return;
              const [hu, hv] = S2(c.s, c.r);
              if (Math.abs(c.r) < 21 && Math.abs(c.s) < 21) return;
              if (filas.some((r) => Math.abs(c.r - r) < 8) || cols.some((s) => Math.abs(c.s - s) < 7.5)) return;
              if (hv < 25 || Math.abs(hu) > L - 20 || hv > WV - 20 || !libre(hu, hv, 7.5)) return;
              const A = 6.2 + 1.8 * hz(k, 153), B = 4.6 + 1.0 * hz(k, 154), H = hz(k, 155) < 0.16 ? 9.5 : 5.6 + 1.2 * hz(k, 156);
              casa(hu, hv, c.ex, c.ey, A, B, H, k); ocup.push([hu, hv, 7.5]); pueblo.casas++;
            });
            PUE.push(pueblo); ocup.push([cu, cv, 0]);
          }
          // ---- las milpas: parcelas en franjas por la falda norte baja del dormido y el llano de su pie
          const milpa = malla.nueva(), parcelas = [];
          if (KMI > 0) {
            const BANDAS = [0.58, 0.645, 0.71, 0.775, 0.84, 0.905, 0.97, 1.035, 1.1, 1.165];
            for (let b = 0; b + 1 < BANDAS.length; b++) {
              const xm = (BANDAS[b] + BANDAS[b + 1]) / 2, dth = 46 / (xm * RD);
              for (let th = 0.1; th + dth < Math.PI - 0.08; th += dth) {
                const k = 9000 + b * 131 + Math.round(th * 100), [mu, mv] = pD(xm, th + dth / 2);
                if (hz(k, 160) > 0.25 + 0.6 * KMI) continue;
                if (mv < 30 || mu < -L + 25 || mu > L - 25 || mv > WV - 25 || Math.hypot(mu - UA, mv) < RA * 1.08) continue;
                if (PUE.some((q) => Math.hypot(mu - q.u, mv - q.v) < Math.max(q.Rp, q.Ra) + 48)) continue;
                const ins = 3 + 2 * hz(k, 161);
                const m = { x0: BANDAS[b] + ins / RD, x1: BANDAS[b + 1] - ins / RD, t0: th + ins / (xm * RD), t1: th + dth - ins / (xm * RD), tipo: hz(k, 162) < 0.6 ? 0 : hz(k, 162) < 0.82 ? 1 : 2, k, u: mu, v: mv };
                parcelas.push(m); ocup.push([mu, mv, 22]);
              }
            }
            for (const m of parcelas) {
              const col = [cMilpa, cSeca, cArado][m.tipo].clone().multiplyScalar(0.9 + 0.16 * hz(m.k, 163)), fondo = (m.tipo === 2 ? cArado.clone().multiplyScalar(0.85) : cArado.clone());
              const prof = (m.x1 - m.x0) * RD, nS = Math.max(4, Math.round(prof / 4.2)), NA = 4;
              for (const [w, cc, lev] of [[1, fondo, 0.9], [0.5, col, 1.3]]) for (let s = 0; s < nS; s++) {
                const xa = m.x0 + (m.x1 - m.x0) * s / nS, xb = xa + (m.x1 - m.x0) / nS * w, G = [];
                for (const xx of [xa, xb]) { const f = []; for (let a = 0; a <= NA; a++) f.push(pD(xx, m.t0 + (m.t1 - m.t0) * a / NA)); G.push(f); }
                lamina(milpa, G, cc, lev);
              }
            }
          }
          // ---- el bosque: en la falda media del dormido y en linderos; en el activo, solo en la falda baja (nunca arriba)
          const vegD = malla.nueva(), vegA = malla.nueva();
          const arbol = (acc, u, v, k, esc) => {
            const z = T(u, v), h = (14 + 9 * hz(k, 170)) * esc, P = E(u, v, z - 1.2);
            caraN(acc, [[P[0] - 0.9 * M, P[1], P[2]], [P[0] + 0.9 * M, P[1], P[2]], [P[0] + 0.9 * M, P[1] + h * 0.35 * M, P[2]], [P[0] - 0.9 * M, P[1] + h * 0.35 * M, P[2]]], cTronco, [0, 0, 1]);
            if (hz(k, 171) < 0.55) for (let j = 0; j < 2; j++) conoN(acc, [P[0], P[1] + h * (0.2 + 0.3 * j) * M, P[2]], h * (0.3 - 0.08 * j) * M, h * (0.52 - 0.08 * j) * M, 7, cPino.clone().multiplyScalar(0.86 + 0.24 * hz(k, 172 + j)));
            else gema(acc, [P[0], P[1] + h * 0.62 * M, P[2]], h * 0.36 * M, h * 0.32 * M, h * 0.34 * M, TAU * hz(k, 174), cCopa.clone().multiplyScalar(0.82 + 0.28 * hz(k, 175)));
          };
          if (KBO > 0) {
            let n = 0; const ND = Math.round(560 * KBO), NA_ = Math.round(260 * KBO);
            for (let k = 0; k < 9000 && n < ND; k++) {
              const x = 0.3 + 0.75 * hz(k, 176), th = 0.06 + (Math.PI - 0.12) * hz(k, 177), [u, v] = pD(x, th);
              if (v < 12 || u < -L + 12 || u > L - 12 || v > WV - 12 || Math.hypot(u - UA, v) < RA * 1.02) continue;
              const nz = ruido(u, v, 90, 178), dens = x < 0.62 ? 0.32 : 0.6;
              if (nz < dens || !libre(u, v, 6)) continue;
              arbol(vegD, u, v, 20000 + k, 1); n++;
            }
            n = 0;
            for (let k = 0; k < 6000 && n < NA_; k++) {
              const x = 0.74 + 0.3 * hz(k, 179), th = 0.06 + (Math.PI - 0.12) * hz(k, 180), [u, v] = pA(x, th);
              if (v < 12 || u < -L + 12 || u > L - 12 || v > WV - 12 || Math.hypot(u - UD, v) < RD * 1.02) continue;
              if (ruido(u, v, 80, 181) < 0.4 + 0.25 * (1 - liso(0.74, 0.86, x))) continue;
              arbol(vegA, u, v, 40000 + k, 0.9); n++;
            }
          }
          // ---- a las mallas: lo del dormido vibra con él (va en mD); lo del activo, quieto
          const ponP = (acc, op, orden) => { const r2 = poner(acc, op, orden); if (r2) { mD.push(r2); matsPue.push(r2.mat); } return r2; };
          ponP(calles, { desfase: 2 }, 2); ponP(milpa, { desfase: 2 }, 2);
          ponP(muros, {}, 3); ponP(techos, {}, 3); ponP(vanos, { desfase: 2 }, 3); ponP(vegD, {}, 3);
          const rA = poner(vegA, {}, 3); if (rA) mA.push(rA);
          if (luzV.pos.length) { malla.marcarLuz(luzV, 0, 1); const mL = malla.material({ desfase: 3, luz: true }); mats.push(mL); mD.push({ m: malla.poner(luzV, mL, 4), mat: mL }); malla.encender(mL, 1); }
          // ---- el anillo que resalta cada pueblo (fase «pueblos»): una cinta del acento sobre la falda, alrededor del pueblo
          if (PUE.length) {
            const SEGA = 64, pos = [], idx = [];
            for (const q of PUE) {
              const au = Math.cos(Math.atan2(q.v, q.u - UD)), av = Math.sin(Math.atan2(q.v, q.u - UD)), tu = -av, tv = au, b0 = pos.length / 3;
              for (let j = 0; j <= SEGA; j++) { const a = TAU * j / SEGA, ca = Math.cos(a), sa = Math.sin(a);
                for (const ex of [0, 6]) { const s = (q.Rp * 1.18 + 14 + ex) * ca, r = (q.Ra * 1.2 + 28 + ex) * sa, u = q.u + s * tu + r * au, v = Math.max(3, q.v + s * tv + r * av); pos.push(...E(u, v, T(u, v) + 3)); } }
              for (let j = 0; j < SEGA; j++) { const a = b0 + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
            }
            gAnillo = new THREE.BufferGeometry(); gAnillo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); gAnillo.setIndex(idx);
            const matR = new THREE.ShaderMaterial({ uniforms: { cA: { value: cResalta.clone() }, uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
              vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
              fragmentShader: sRGB + "uniform vec3 cA; uniform float uA; void main(){ if (uA < 0.01) discard; gl_FragColor = vec4(srgb(cA), uA); }" });
            mAnillo = new THREE.Mesh(gAnillo, matR); mAnillo.frustumCulled = false; mAnillo.renderOrder = 8; mAnillo.visible = false; scene.add(mAnillo);
          }
          if (casasPub.length && ctx.publicarCasas) ctx.publicarCasas(p.id, casasPub);
        }

        // ================= los anillos del retumbo (en la cara del corte, desde cada cavidad)
        const NAN = CAV.length * 2, SEG = 40, gAn = new THREE.BufferGeometry();
        gAn.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NAN * SEG * 2 * 3), 3));
        gAn.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(NAN * SEG * 2), 1));
        { const idx = []; for (let a = 0; a < NAN; a++) for (let j = 0; j < SEG; j++) { const b = a * SEG * 2, i0 = b + j * 2, i1 = b + ((j + 1) % SEG) * 2; idx.push(i0, i0 + 1, i1, i0 + 1, i1 + 1, i1); }
          gAn.setIndex(idx); }
        const matAn = new THREE.ShaderMaterial({ uniforms: { cA: { value: tonos.acento.clone() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: sRGB + "uniform vec3 cA; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(srgb(cA), vA); }" });
        const mAn = new THREE.Mesh(gAn, matAn); mAn.frustumCulled = false; mAn.renderOrder = 8; mAn.visible = false; scene.add(mAn);

        // ================= las partículas: burbujas de gas, ceniza, hilo de gas, proyectiles incandescentes
        const uPx = { value: 1 };
        const mkPts = (n, modo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const fs = modo === "luz"
            ? "uniform vec3 cA, cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * exp(-r * r * 3.0); gl_FragColor = vec4(srgb(mix(cA, cB, 0.5 * (1.0 - r))) * a, a); }"
            : modo === "burbuja"
              ? "uniform vec3 cA, cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float borde = smoothstep(0.62, 0.86, r) * (1.0 - smoothstep(0.9, 1.0, r)); float a = vA * (0.38 + 0.6 * borde); vec3 c = mix(cA, cB, 0.25 * borde); if (a < 0.01) discard; gl_FragColor = vec4(srgb(c), a); }"
              : "uniform vec3 cA, cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.35, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA * (1.05 - 0.2 * r)), a); }";
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() }, cB: { value: cLuz.clone() } }, transparent: true, depthWrite: false,
            blending: modo === "luz" ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 60.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + fs });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        const NBUR = 90, NP = 30, NBAL = 16, NHILO = 46;
        const gBur = mkPts(NBUR, "burbuja", cGas, 9);
        const gCen = mkPts(3 * NP, "ceniza", cCeniza, 10);
        const gHilo = mkPts(NHILO, "ceniza", cHilo, 10);
        const gBal = mkPts(3 * NBAL, "luz", cMagma, 11);
        // el halo de las ventanas encendidas de los pueblos (de noche; tiembla un poco, puro de t)
        const gVen = brV.length ? mkPts(brV.length, "luz", cLuz, 7) : null;
        if (gVen) { brV.forEach((b, i) => gVen.attributes.position.array.set(b, i * 3)); gVen.attributes.position.needsUpdate = true; }
        // el viento (hacia dónde va la ceniza), en ejes locales u, v
        const aw = p.viento * Math.PI / 180, wu = Math.cos(aw - r), wv = Math.sin(aw - r);

        const st = { id: p.id, K, M, E, T, hz, ph, mats, mA, mD, frente, mFuego, matF, mGlow, matG, tapM, mAn, gAn, CAV, NAN, SEG,
          uPx, gBur, gCen, gHilo, gBal, NBUR, NP, NBAL, NHILO, wu, wv, wd, gVen, nVen: brV.length, mAnillo, matsPue, pueblos: PUE, gas0: clamp(p.gas, 0, 1), magma0: clamp(p.magma, 0, 1) };
        // el estado de las fases (lo leen sus eventos; una sola cuenta)
        st.estado = (t) => {
          const cu = ctx.cuadro, F = (n) => (cu ? ctx.fase(p.id, n) : 0), W = (n) => (cu && ctx.faseEscrita ? ctx.faseEscrita(p.id, n) : false);
          const gas = W("gas") ? F("gas") : st.gas0, magma = W("magma") ? F("magma") : st.magma0;
          const abrir = p.abrir ? F("abrir") : 1, tapar = F("tapar"), retumbo = F("retumbo"), pueblos = F("pueblos");
          // la bocanada más reciente (ritmo irregular: no es un dato)
          let edad = 1e9; const k0 = Math.floor(t / 7);
          for (let k = k0; k >= k0 - 2; k--) { const te = explosion(k, hz); if (te !== null && te <= t) edad = Math.min(edad, t - te); }
          return { gas, magma, abrir, tapar, retumbo, pueblos, edad, bocanadas: gas * (1 - liso(0.15, 0.7, tapar)) };
        };
        MAQ.VOLCANESCORTE.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const S = s.estado(t), hz = s.hz;
        // ---- los pueblos: la fase «pueblos» los aviva y enciende su anillo; de noche, el halo de sus ventanas tiembla
        for (const m of s.matsPue) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb + 0.4 * S.pueblos;
        if (s.mAnillo) { s.mAnillo.visible = S.pueblos > 0.01; s.mAnillo.material.uniforms.uA.value = 0.85 * liso(0, 1, S.pueblos); }
        if (s.gVen) { const SV = s.gVen.attributes.aS.array, AV = s.gVen.attributes.aA.array;
          for (let i = 0; i < s.nVen; i++) { SV[i] = 24 * s.K * (1 + 0.4 * S.pueblos); AV[i] = 0.8 * (0.85 + 0.15 * Math.sin(t * (2.1 + hz(i, 190)) + TAU * hz(i, 191))) * (1 + 0.6 * S.pueblos); }
          s.gVen.attributes.aS.needsUpdate = true; s.gVen.attributes.aA.needsUpdate = true; }
        // ---- la mitad del frente (abrir): se va hacia el frente y abajo
        if (s.frente) { const k = liso(0, 1, S.abrir), d = k * 1.5 * WV * s.M, dw = s.wd(0, -1, 0);
          for (const o of s.frente) { o.m.visible = k < 0.999; o.m.position.set(dw[0] * d, -k * 0.4 * D * s.M, dw[2] * d); } }
        // ---- el fuego del activo: la cámara y el conducto se encienden con «magma»; el cráter late con cada bocanada
        const flash = S.edad < 6 ? Math.exp(-S.edad * 1.2) : 0;
        malla.encender(s.matF, S.magma * (0.75 + 0.25 * Math.sin(t * 1.7)));
        s.mFuego.visible = S.magma > 0.01;
        malla.encender(s.matG, S.magma * (0.35 + 0.65 * flash * S.bocanadas));
        s.mGlow.visible = S.magma > 0.01;
        if (s.tapM) s.tapM.m.visible = S.tapar > 0.3;
        // ---- el dormido vibra con «retumbo»
        const rt = S.retumbo, dx = rt * 5 * s.M * Math.sin(t * 41), dy = rt * 2.2 * s.M * Math.sin(t * 57 + 1.3), dz = rt * 3 * s.M * Math.sin(t * 47 + 0.4);
        for (const o of s.mD) if (o) o.m.position.set(dx, dy, dz);
        // ---- los anillos del retumbo
        s.mAn.visible = rt > 0.01;
        if (s.mAn.visible) {
          const P = s.gAn.attributes.position.array, A = s.gAn.attributes.aA.array;
          s.CAV.forEach(([u, z, rc], c) => { for (let k = 0; k < 2; k++) {
            const a = c * 2 + k, f = ((t / 1.5 + k * 0.5 + hz(c, 90)) % 1 + 1) % 1, R = rc * (1.1 + 2.6 * f), w = Math.max(1.2, rc * 0.16), al = rt * 0.85 * (1 - f) * liso(0, 0.08, f);
            for (let j = 0; j < s.SEG; j++) { const th = TAU * j / s.SEG, i = (a * s.SEG + j) * 2;
              const p0 = s.E(u + (R - w) * Math.cos(th), -2.6, z + (R - w) * Math.sin(th)), p1 = s.E(u + R * Math.cos(th), -2.6, z + R * Math.sin(th));
              P.set([p0[0] + dx, p0[1] + dy, p0[2] + dz], i * 3); P.set([p1[0] + dx, p1[1] + dy, p1[2] + dz], (i + 1) * 3); A[i] = al; A[i + 1] = al; } } });
          s.gAn.attributes.position.needsUpdate = true; s.gAn.attributes.aA.needsUpdate = true;
        }
        // ---- las burbujas de gas: suben a tandas por el conducto; las de la cámara suben hacia su techo; bajo el tapón se juntan
        { const P = s.gBur.attributes.position.array, Sz = s.gBur.attributes.aS.array, A = s.gBur.attributes.aA.array;
          const cap = liso(0, 0.35, S.tapar), sCap = 0.84;
          for (let i = 0; i < s.NBUR; i++) {
            const vis = hz(i, 20) < S.gas ? 1 : 0, enCam = i < s.NBUR * 0.3;
            if (!vis) { A[i] = 0; continue; }
            const T0 = enCam ? 9 + 5 * hz(i, 21) : 6 + 5 * hz(i, 21), f = ((hz(i, 22) + t / T0) % 1 + 1) % 1;
            let u, z, al;
            if (enCam) {
              const a = (hz(i, 23) - 0.5) * 1.6, x = LCAM * 0.8 * a, zz = -TCAM * 0.55 + TCAM * 1.05 * f;
              u = UCAM + x * Math.cos(INC) - zz * Math.sin(INC) + 4 * Math.sin(t * 1.3 + i); z = ZCAM + x * Math.sin(INC) + zz * Math.cos(INC);
              al = liso(0, 0.12, f) * (1 - liso(0.85, 1, f));
            } else {
              const tanda = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (t / 8 - f * 1.4) + hz(i, 24)), 2);
              let sp = f; if (cap > 0) sp = sp * (1 - cap) + Math.min(sp, sCap - 0.012 * (i % 9)) * cap;
              const w = conW(sp); u = conU(sp, s.ph) + (hz(i, 25) - 0.5) * w * 1.1 + 2.5 * Math.sin(t * 2.1 + i * 1.7); z = conZ(sp);
              al = tanda * liso(0, 0.05, f) * (1 - liso(0.94, 1, sp) * (1 - cap));
            }
            P.set(s.E(u, -3.4, z), i * 3); Sz[i] = (enCam ? 16 : 12 + 8 * hz(i, 26)) * s.K; A[i] = 0.95 * al * Math.min(1, S.gas * 1.4);
          }
          s.gBur.attributes.position.needsUpdate = true; s.gBur.attributes.aS.needsUpdate = true; s.gBur.attributes.aA.needsUpdate = true; }
        // ---- las bocanadas: ceniza gris parda que sube y se inclina con el viento; proyectiles incandescentes que caen y ruedan
        { const P = s.gCen.attributes.position.array, Sz = s.gCen.attributes.aS.array, A = s.gCen.attributes.aA.array;
          const PB = s.gBal.attributes.position.array, SB = s.gBal.attributes.aS.array, AB = s.gBal.attributes.aA.array;
          const zc = HA * perfilA(RCA), k0 = Math.floor(t / 7);
          for (let q = 0; q < 3 * s.NP; q++) A[q] = 0; for (let q = 0; q < 3 * s.NBAL; q++) AB[q] = 0;
          for (let k = k0; k >= k0 - 2; k--) {
            const te = explosion(k, hz); if (te === null || te > t) continue;
            const a = t - te, slot = ((k % 3) + 3) % 3, fuerza = 0.65 + 0.35 * hz(k, 30), on = S.bocanadas;
            if (a < 14) for (let j = 0; j < s.NP; j++) {
              const h = (1 - Math.exp(-a / 2.2)) * (150 + 150 * hz(k * 53 + j, 31)) * fuerza, dr = (12 + 7 * a) * hz(k * 53 + j, 32), th = TAU * hz(k * 53 + j, 33);
              const lleva = 7 * a * (0.3 + h / 300);
              const u = UA + dr * Math.cos(th) + s.wu * lleva, v = Math.max(4, 30 + dr * Math.sin(th) * 0.8 + s.wv * lleva);
              const i = slot * s.NP + j; P.set(s.E(u, v, zc + 10 + h), i * 3); Sz[i] = (34 + 9 * a) * s.K * (0.7 + 0.6 * hz(k * 53 + j, 34));
              A[i] = on * 0.62 * liso(0, 0.4, a) * (1 - liso(6, 14, a));
            }
            if (a < 6) for (let j = 0; j < s.NBAL; j++) {
              const th = 0.18 * Math.PI + 0.64 * Math.PI * hz(k * 41 + j, 35), alto = (90 + 110 * hz(k * 41 + j, 36)) * fuerza, xl = 0.16 + 0.2 * hz(k * 41 + j, 37), tv = 1.5 + 0.5 * hz(k * 41 + j, 38);
              let x, z;
              if (a < tv) { const g = a / tv; x = xl * g; z = zc + 4 * alto * g * (1 - g) + (HA * perfilA(xl) - zc) * g * g; }
              else { const g = 1 - Math.exp(-(a - tv) * 0.7), xr = xl + (0.42 + 0.25 * hz(k * 41 + j, 39)) * g; x = xr; z = HA * perfilA(Math.min(0.99, xr)) + 3; }
              const u = UA + x * RA * Math.cos(th), v = x * RA * Math.sin(th), i = slot * s.NBAL + j;
              PB.set(s.E(u, Math.max(3, v), z), i * 3); SB[i] = (14 + 6 * hz(k * 41 + j, 40)) * s.K;
              AB[i] = on * S.magma * (0.9 + 0.5 * (ctx.ES.noche ? 1 : 0)) * liso(0, 0.1, a) * (1 - liso(3.2, 6, a));
            }
          }
          s.gCen.attributes.position.needsUpdate = true; s.gCen.attributes.aS.needsUpdate = true; s.gCen.attributes.aA.needsUpdate = true;
          s.gBal.attributes.position.needsUpdate = true; s.gBal.attributes.aS.needsUpdate = true; s.gBal.attributes.aA.needsUpdate = true;
          // el hilo de gas claro entre bocanadas
          const PH = s.gHilo.attributes.position.array, SH = s.gHilo.attributes.aS.array, AH = s.gHilo.attributes.aA.array;
          for (let i = 0; i < s.NHILO; i++) {
            const f = ((hz(i, 50) + t / (9 + 3 * hz(i, 51))) % 1 + 1) % 1, h = 220 * f, lleva = 120 * f * f;
            const u = UA + (hz(i, 52) - 0.5) * (10 + 40 * f) + s.wu * lleva, v = Math.max(4, 20 + (hz(i, 53) - 0.5) * 30 * f + s.wv * lleva);
            PH.set(s.E(u, v, zc + 6 + h), i * 3); SH[i] = (16 + 30 * f) * s.K; AH[i] = S.gas * 0.45 * liso(0, 0.1, f) * (1 - liso(0.55, 1, f)) * (1 - 0.6 * (S.edad < 4 ? 1 - S.edad / 4 : 0));
          }
          s.gHilo.attributes.position.needsUpdate = true; s.gHilo.attributes.aS.needsUpdate = true; s.gHilo.attributes.aA.needsUpdate = true; }
      }
    },
  };
  // la bocanada del tramo k (tramos de 7 s): cuándo pasa, o null si en ese tramo no hay (un ritmo irregular, no un dato)
  function explosion(k, hz) { if (hz(k + 7000, 11) < 0.18) return null; return k * 7 + 0.4 + 5.2 * hz(k + 7000, 12); }
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
