// Pieza «cafetal» (ficha: cafetal.json; reglas: scripts/maqueta_tipos/cafetal.py): una ladera sembrada de café. El
// polígono sube hacia `rumbo` (0 = este, 90 = norte) hasta `pendiente_m` en un talud suave y continuo: cada una de las
// `hileras` es una franja casi plana donde va la hilera de cafetos y una subida suave hasta la siguiente (sin muros de
// terraza). Las hileras siguen la curva de la ladera (una curva suave a lo ancho, fija por semilla). El suelo es tierra
// con pasto y hojarasca (variación por cara, de los tonos del estilo), con un caminito de tierra entre dos hileras; los
// bordes bajan al suelo del mundo en un terraplén redondeado. Cafetos (arbustos de ~2 m: cuatro copas de hoja verde oscuro
// en cono, con brillo de sol en las caras que miran al sol, distintas por semilla) con racimos de cereza en el borde de
// las ramas: las maduras (`maduras`) en el rojo del estilo (tonos.mal, nunca el acento), las verdes en un verde claro.
// `sombra` > 0 siembra árboles de sombra (troncos delgados de 8–14 m y copas anchas y planas en grumos, que dejan ver los
// cafetos debajo), en las calles entre hileras, en densidad según `sombra` (≈ la parte del suelo que cubren sus copas);
// su sombra cae en el suelo como una mancha suave bajo cada copa (más marcada en el estilo `dia`) y oscurece un poco los
// cafetos que cubre. Todo se arma una vez (mallas con la luz del estilo horneada, como los edificios); cada cuadro solo
// lee ctx.cuadro.brillo[id]: «resaltar» la pieza aviva las cerezas maduras sin cambiarles el color (más brillo y un halo
// rojo que se ve también de lejos). `personas` > 0 deja recolectores del catálogo (objeto cosechador, articulado: cosechan) de pie en las calles
// entre hileras. Seek puro.
// LA ROYA (brief b2 de video3d-roya-cafe-2012; fases que mueve el evento genérico `fase`, o los parámetros `roya` y
// `defoliar` si nadie las escribe): «roya» 0–1 mancha las hojas de mata en mata desde mata-1: primero una mancha amarillo
// claro en el haz (arriba de cada copa, sin polvo), luego el polvo amarillo-naranja en el envés (abajo de la copa), la mancha
// que crece y, al final, la lesión vieja oscura con el polvo en su margen; «defoliar» 0–1 deja caer las hojas (cada copa se
// va con sus cerezas y sus hojas caen revoloteando al suelo, donde se quedan): quedan las ramas peladas sin cereza (el tallo
// y sus bandolas en pares cruzados, siempre ahí bajo la hoja). «salir» 0–1: los recolectores dejan su mata y se van por la
// calle hasta fuera de la ladera. Con `personajes` (defecto false: lo de antes), los recolectores son campesino/campesina
// de la biblioteca, cosechan una mata, caminan a la siguiente (cuatro matas de ida y vuelta) y dejan su costal en la calle.
// LA COSECHA (brief b1 de video3d-bosques-costa-tajumulco; todo con defecto que deja la pieza como estaba): `canastos` 0–1 =
// la parte de los recolectores que cosechan con el canasto de bejuco amarrado a la cintura (lleno de cereza roja; va con el
// torso, la mano baja a él); `costales` 0–12 = costales de yute de pie o recostados en las calles, al pie de las hileras
// (amarrados de la boca, alguno abierto con la cereza a la vista); `escala_cereza` 0.3–1 = el tamaño de la cereza (1 = la
// de antes, grande para leerse de lejos; 0.3–0.5 = a escala de la mata, en racimos más poblados pegados a la rama).
// Partes con nombre (_lugares, de cafetal.py `especiales`): mata-1, tronco-viejo, rama-pelada, suelo. Publica MAQ.CAFETAL.
(function (MAQ) {
  MAQ.CAFETAL = MAQ.CAFETAL || { piezas: {} };
  MAQ.PIEZAS.cafetal = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, CFG, metros, clamp, GLSL_COMUN } = ctx;
      const noche = ES.modo === 1, dia = !!ES.dia, enLinea = ES.modo === 2 || ES.modo === 4, TAU = 2 * Math.PI;
      // la luz del estilo (la misma de ctx.sombra): para el brillo de sol en las hojas y hacia dónde cae la sombra de las copas
      const az = ((CFG.luz && CFG.luz.azimut) || 300) * Math.PI / 180, el = ((CFG.luz && CFG.luz.elevacion) || 50) * Math.PI / 180;
      const LX = Math.sin(az) * Math.cos(el), LY = Math.sin(el), LZ = -Math.cos(az) * Math.cos(el);
      const lam = (nx, ny, nz) => Math.max(0, nx * LX + ny * LY + nz * LZ);
      const cLuz = lin(COL.luz);
      const liso = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
      return piezas.map((p, np) => {
        const pol = []; for (let i = 0; i + 1 < p.poligono.length; i += 2) pol.push([p.poligono[i], p.poligono[i + 1]]);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r), vx = -uy, vy = ux;     // u: sube · v: a lo ancho
        const S = pol.map((q) => q[0] * ux + q[1] * uy), Wv = pol.map((q) => q[0] * vx + q[1] * vy);
        const s0 = Math.min(...S), s1 = Math.max(...S), L = s1 - s0, N = p.hileras, P = metros(p.pendiente_m), M1 = metros(1);
        const w0 = Math.min(...Wv), w1 = Math.max(...Wv), WS = w1 - w0, RS = L / N;          // RS: de una hilera a la otra
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const xy = (s, w) => [s * ux + w * vx, s * uy + w * vy];
        const sw = (x, y) => [x * ux + y * uy, x * vx + y * vy];
        // el ancho del polígono a la altura s (lo más afuera, si el polígono no es convexo)
        const ancho = (s) => {
          const ss = clamp(s, s0 + 1e-3 * L, s1 - 1e-3 * L); let a = Infinity, b = -Infinity;
          for (let i = 0; i < pol.length; i++) {
            const j = (i + 1) % pol.length, sa = S[i], sb = S[j];
            if ((sa - ss) * (sb - ss) > 0 || sa === sb) continue;
            const w = Wv[i] + (Wv[j] - Wv[i]) * (ss - sa) / (sb - sa); a = Math.min(a, w); b = Math.max(b, w);
          }
          return a <= b ? [a, b] : [0, 0];
        };
        // ---- el perfil de la ladera: talud suave. En cada hilera, g(x) sube de 0 a 1 con la parte más plana donde van los
        // cafetos (x ≈ C0) y la más empinada en la calle de en medio (1.6 × la pendiente media: nunca un muro). Al comienzo
        // de la hilera k la altura es pendiente_m · k / hileras. El mismo perfil está en cafetal.py (`ladera`: el relieve que publica).
        const BETA = 0.6, C0 = 0.12, g0 = Math.sin(-TAU * C0), XP = 0.14, XC = 0.62;          // XP: cafetos · XC: la calle
        const g = (x) => x - BETA * (Math.sin(TAU * (x - C0)) - g0) / TAU;
        const prof = (s) => { const u = clamp((s - s0) / L * N, 0, N), k = Math.min(N - 1, Math.floor(u)); return P / N * (k + g(u - k)); };
        const AMP = 0.16 * RS, fase = hz(0, 90) * TAU, lam0 = 1.7 * Math.max(WS, M1);
        const curva = (w) => AMP * Math.sin(TAU * (w - w0) / lam0 + fase);             // las hileras siguen la ladera
        const LEV = metros(0.15), alto = (s, w) => LEV + prof(s - curva(w));
        const base0 = ctx.suelo(...xy(s0 + L / 2, (w0 + w1) / 2));          // el suelo del mundo (sin el relieve que esta pieza publica)
        // ---- ruido de valor fijo (para el suelo): bilineal sobre una cuadrícula de `cel` metros, de 0 a 1
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const v = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k);
          const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
        };
        // ---- colores (todos de ctx.tonos y ctx.COL): tierra, pasto, hojarasca, el caminito; la hoja oscura; las cerezas
        const cPasto = tonos.campo.clone(), cTierra = noche ? tonos.campo2.clone().lerp(tonos.calle, 0.2) : tonos.calle.clone().lerp(tonos.campo2, 0.35).multiplyScalar(0.8);
        const cHojarasca = cTierra.clone().lerp(tonos.techo, 0.3).multiplyScalar(noche ? 0.9 : 0.72);
        const cCamino = noche ? tonos.calle.clone().lerp(cTierra, 0.6) : tonos.calle.clone().multiplyScalar(1.08);
        const cHoja = dia ? tonos.bien.clone().lerp(tonos.campo, 0.45).multiplyScalar(0.5)
          : tonos.bien.clone().lerp(tonos.campo, noche ? 0.66 : 0.55).multiplyScalar(noche ? 0.6 : 0.62);
        const cRoja = tonos.mal.clone().multiplyScalar(noche ? 1.0 : dia ? 1.0 : 0.92);
        const cVerde = tonos.bien.clone().lerp(tonos.medio, dia ? 0.42 : 0.35).multiplyScalar(noche ? 0.62 : dia ? 0.95 : 0.85);
        const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.12).multiplyScalar(noche ? 1.7 : dia ? 0.95 : 1);
        const cTronco = noche ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
        const c = new THREE.Color(), c2 = new THREE.Color();

        // ---- los árboles de sombra (si `sombra` > 0): dónde van. Su número: la parte del suelo que cubren sus copas ≈ sombra.
        // Cada uno en la calle entre dos hileras (el tronco nunca dentro de un cafeto), en una cuadrícula con azar fijo.
        let area2 = 0; for (let i = 0; i < pol.length; i++) { const a = pol[i], b = pol[(i + 1) % pol.length]; area2 += a[0] * b[1] - b[0] * a[1]; }
        const area = Math.abs(area2) / 2, ccw = area2 > 0, somb = clamp(p.sombra || 0, 0, 1);
        const arboles = [];
        if (somb > 0) {
          const Rm = metros(4.4), n = Math.min(400, Math.max(1, Math.round(somb * area / (Math.PI * Rm * Rm * 0.9))));
          const cel = Math.sqrt(area / n), ns = Math.max(1, Math.round(L / cel)), nw = Math.max(1, Math.round(WS / cel));
          let q = 0;
          for (let i = 0; i < ns; i++) for (let j = 0; j < nw; j++, q++) {
            const sC = s0 + L * (i + 0.15 + 0.7 * hz(q, 500)) / ns, w = w0 + WS * (j + 0.1 + 0.8 * hz(q, 501)) / nw;
            const k = clamp(Math.round((sC - curva(w) - s0) / RS - XC), 0, N - 1);       // la calle más cercana
            const s = s0 + RS * (k + XC) + curva(w) + (hz(q, 502) - 0.5) * 0.12 * RS, [a, b] = ancho(s);
            if (w < a + metros(1.5) || w > b - metros(1.5) || s > s1 - metros(1)) continue;
            if (arboles.some((t) => Math.hypot(t.s - s, t.w - w) < cel * 0.55)) continue;
            const H = metros(8 + 6 * hz(q, 503)), R = Rm * (0.85 + 0.35 * hz(q, 504));
            const [x, y] = xy(s, w), h = alto(s, w);
            // la mancha: bajo la copa, corrida un poco hacia donde no da el sol (un tercio de lo que caería de verdad)
            const corre = 0.33 * H * Math.cos(el) / Math.max(0.2, Math.sin(el));
            arboles.push({ s, w, x, y, h, H, R, q, sx: x - Math.sin(az) * corre, sy: y - Math.cos(az) * corre });
          }
        }
        // ---- los cafetos: dónde va cada uno (cada hilera sigue su curva; tope ~3000: más espaciados en uno enorme)
        const paso = metros(2.6);
        let total = 0; for (let k = 0; k < N; k++) { const [a, b] = ancho(s0 + RS * (k + XP)); total += Math.max(0, b - a) / paso; }
        const dil = Math.max(1, total / 3000), cafetos = [];
        // las matas con nombre (las mismas cuentas que cafetal.py `especiales`): mata-1 al centro de la hilera de abajo y el
        // tronco viejo dos matas al lado; las matas comunes no se les encima
        const sR = s0 + RS * XP, [ra, rb] = ancho(sR), wc = (ra + rb) / 2;
        let wt = wc + 2 * paso; if (wt > rb - 2 * M1) wt = wc - 2 * paso;
        const ESP = rb - ra > 6 * M1 ? [{ esp: 1, s: sR + curva(wc), w: wc }, { esp: 2, s: sR + curva(wt), w: wt }] : [];
        for (let k = 0, n = 0; k < N; k++) {
          const sk = s0 + RS * (k + XP), [a, b] = ancho(sk), m = Math.floor((b - a - 2 * M1) / (paso * dil));
          for (let j = 0; j <= m; j++, n++) {
            const w = a + M1 + (b - a - 2 * M1) * (m ? j / m : 0.5) + (hz(n, 1) - 0.5) * 0.6 * M1;
            const s = sk + curva(w) + (hz(n, 2) - 0.5) * 0.3 * M1, [aa, bb] = ancho(s);
            if (w < aa + 0.6 * M1 || w > bb - 0.6 * M1 || s > s1 - 0.6 * M1 || s < s0 + 0.4 * M1) continue;
            if (ESP.some((e) => Math.hypot(s - e.s, w - e.w) < 1.7 * M1)) continue;
            const [x, y] = xy(s, w); cafetos.push({ n, k, s, w, x, y, h: alto(s, w) });
          }
        }
        for (const e of ESP) { const [x, y] = xy(e.s, e.w); cafetos.push({ n: 90000 + e.esp, k: 0, s: e.s, w: e.w, x, y, h: alto(e.s, e.w), esp: e.esp }); }
        // la roya va de mata en mata desde mata-1 (umbral de la fase «roya» de cada cafeto: cerca de mata-1, antes)
        const dMax = Math.max(L, WS) || 1, m1c = ESP[0];
        for (const cf of cafetos) {
          const d = m1c ? Math.hypot(cf.s - m1c.s, cf.w - m1c.w) / dMax : hz(cf.n, 800);
          cf.thR = cf.esp === 1 ? 0 : cf.esp === 2 ? 0.1 : clamp(0.06 + 0.5 * d + 0.36 * hz(cf.n, 801), 0.04, 0.9);
        }
        // cuándo cae cada copa (fase «defoliar»): las de abajo primero, las más enfermas antes; ≈ un tercio de los cafetos
        // guarda la copa de arriba (9 = nunca cae); todo cae antes de 0.62 para que sus hojas lleguen al suelo antes del final
        const thD = (cf, b) => cf.esp ? 0.02 + 0.03 * b + (cf.esp === 2 ? 0.05 : 0)
          : b === 3 && hz(cf.n, 810) < 0.35 ? 9 : clamp(0.04 + 0.42 * (0.55 * cf.thR + 0.45 * hz(cf.n, 811)) + 0.035 * b, 0.03, 0.6);
        const NGH = 32, NGR = 16, NGS = 8;                     // grupos: copas y cerezas (32) · manchas (16 de roya × 8 de caída)
        const gD = (th) => th > 1 ? 0 : 1 + Math.min(NGH - 1, Math.floor(th * NGH));
        const gS = (tr, td) => 1 + Math.min(NGR - 1, Math.floor(clamp(tr, 0, 0.999) * NGR)) * NGS + (td > 1 ? NGS - 1 : Math.min(NGS - 2, Math.floor(td / 0.6 * (NGS - 1))));
        // ---- la sombra en el suelo: manchas suaves (cubetas de 8 m para buscar rápido). arbol: la copa, moteada; cafeto:
        // la sombra de contacto bajo cada arbusto
        const FA = dia ? 0.6 : noche ? 0.26 : 0.34, FC = dia ? 0.36 : noche ? 0.18 : 0.22, CB = metros(8);
        const cub = new Map(), meter = (o, rad) => {
          for (let i = Math.floor((o.sx - rad) / CB); i <= Math.floor((o.sx + rad) / CB); i++)
            for (let j = Math.floor((o.sy - rad) / CB); j <= Math.floor((o.sy + rad) / CB); j++) {
              const key = i * 100003 + j; if (!cub.has(key)) cub.set(key, []); cub.get(key).push(o);
            }
        };
        for (const t of arboles) meter({ sx: t.sx, sy: t.sy, rad: t.R * 1.15, ri: t.R * 0.5, f: FA, arb: true }, t.R * 1.15);
        for (const t of cafetos) meter({ sx: t.x, sy: t.y, rad: metros(1.45), ri: metros(0.5), f: FC }, metros(1.45));
        const oscuro = (x, y, solo_arboles) => {               // factor de luz (1 = a pleno sol) en (x, y)
          const lst = cub.get(Math.floor(x / CB) * 100003 + Math.floor(y / CB)); if (!lst) return 1;
          let k = 1;
          for (const o of lst) {
            if (solo_arboles && !o.arb) continue;
            const d = Math.hypot(x - o.sx, y - o.sy); if (d >= o.rad) continue;
            let f = 1 - liso(o.ri, o.rad, d);
            if (o.arb) f *= 0.72 + 0.28 * ruido(x, y, metros(1.6), 77);              // la sombra de una copa es moteada
            k *= 1 - o.f * f;
          }
          return Math.max(0.35, k);
        };

        // ---- el suelo de la ladera: una cuadrícula que sigue el polígono, cada cara con su tono (tierra, pasto, hojarasca,
        // el caminito) y su luz; la sombra se hornea por vértice
        const acc = malla.nueva();
        const cel = Math.max(metros(1), Math.sqrt(area / 9000)), NS = Math.max(4, Math.ceil(L / cel)), NW = Math.max(4, Math.ceil(WS / cel));
        const kc = Math.max(0, Math.min(N - 2, Math.floor(N / 2) - (hz(0, 91) < 0.5 ? 1 : 0)));    // el caminito: tras la hilera kc
        const caminoS = (w) => s0 + RS * (kc + XC) + curva(w) + 0.18 * RS * Math.sin(w / metros(9) + fase);
        const tonoSuelo = (x, y, s, w, i, borde) => {
          const n1 = ruido(x, y, metros(7), 11), n2 = ruido(x, y, metros(2.4), 12), n3 = ruido(x, y, metros(1.1), 13);
          const fr = ((s - curva(w) - s0) / RS) % 1, calle = liso(0.35, 0.55, fr) * (1 - liso(0.85, 1.0, fr));
          // el pasto: más en los bordes y en manchas de la calle; bajo los cafetos, tierra y hojarasca
          const pasto = clamp(0.05 + 0.45 * liso(0.55, 0.85, n1) + 0.2 * calle * n3 + 0.6 * borde, 0, 1);
          c.copy(cTierra).lerp(cPasto, pasto);
          const hoj = liso(0.5, 0.85, n2) * (0.55 + 0.45 * (1 - calle)) * (1 - 0.6 * borde);
          c.lerp(cHojarasca, 0.85 * hoj);
          const dc = Math.abs(s - caminoS(w)), cam = (1 - liso(metros(0.45), metros(0.8), dc)) * (1 - borde);
          c.lerp(cCamino, 0.9 * cam);
          return c.multiplyScalar(0.9 + 0.2 * hz(i, 400) + (n3 - 0.5) * 0.12);
        };
        const pon = (vs, col, nrm) => {                  // una cara de 4 vértices [x, y, h]; la sombra de las copas por vértice
          const lz = sombra(nrm[0], nrm[1], nrm[2]), q = acc.pos.length / 3;
          for (const v of vs) { const o = oscuro(v[0], v[1]) * lz; acc.pos.push(v[0], base0 + v[2], -v[1]); acc.col.push(col.r * o, col.g * o, col.b * o); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const normal = (A, B, D) => {                     // normal en three (y arriba) de la cara A-B-…-D, hacia arriba
          const e1 = [B[0] - A[0], B[2] - A[2], -(B[1] - A[1])], e2 = [D[0] - A[0], D[2] - A[2], -(D[1] - A[1])];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } return [nx, ny, nz];
        };
        const vert = (s, t) => { const [a, b] = ancho(s), w = a + (b - a) * t, [x, y] = xy(s, w); return [x, y, alto(s, w), s, w]; };
        for (let i = 0, f = 0; i < NS; i++) {
          const sa = s0 + L * i / NS, sb = s0 + L * (i + 1) / NS;
          for (let j = 0; j < NW; j++, f++) {
            const ta = j / NW, tb = (j + 1) / NW, A = vert(sa, ta), B = vert(sa, tb), C = vert(sb, tb), D = vert(sb, ta);
            if (Math.abs(B[4] - A[4]) + Math.abs(C[4] - D[4]) < 1e-6) continue;             // el polígono se cierra en punta
            const sm = (sa + sb) / 2, wm = (A[4] + B[4] + C[4] + D[4]) / 4, [xm, ym] = xy(sm, wm);
            const borde = Math.max(1 - liso(0, 0.05, Math.min(ta, 1 - tb)), 1 - liso(0, 1.2 * RS, Math.min(sm - s0, s1 - sm))) * 0.6;
            pon([A, B, C, D], tonoSuelo(xm, ym, sm, wm, f, borde).clone(), normal(A, B, D));
          }
        }
        // ---- el terraplén: del borde del polígono baja redondeado al suelo del mundo, hacia afuera (sin muros)
        {
          const per = [], paso_b = Math.max(metros(1.2), cel);
          const nEd = (i) => { const a = pol[i], b = pol[(i + 1) % pol.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
            return ccw ? [dy / l, -dx / l] : [-dy / l, dx / l]; };
          for (let i = 0; i < pol.length; i++) {
            const a = pol[i], b = pol[(i + 1) % pol.length], ne = nEd(i), np = nEd((i + pol.length - 1) % pol.length);
            let bx = ne[0] + np[0], by = ne[1] + np[1]; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
            const mit = 1 / Math.max(0.5, bx * ne[0] + by * ne[1]);
            const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso_b));
            for (let j = 0; j < k; j++) {
              const x = a[0] + (b[0] - a[0]) * j / k, y = a[1] + (b[1] - a[1]) * j / k;
              per.push(j ? [x, y, ne[0], ne[1], 1] : [x, y, bx, by, mit]);
            }
          }
          per.push(per[0]);
          const punto = (q) => {                          // arriba (en la ladera), el hombro y el pie en el suelo del mundo
            const [s, w] = sw(q[0], q[1]), h = alto(clamp(s, s0, s1), w), run = (h * 1.35 + metros(0.6)) * q[4];
            const xo = q[0] + q[2] * run, yo = q[1] + q[3] * run, xh = q[0] + q[2] * run * 0.42, yh = q[1] + q[3] * run * 0.42;
            return [[q[0], q[1], h], [xh, yh, h * 0.66], [xo, yo, ctx.suelo(xo, yo) - base0 - metros(0.05)]];
          };
          let prev = punto(per[0]);
          for (let i = 1; i < per.length; i++) {
            const cur = punto(per[i]);
            for (let b = 0; b < 2; b++) {
              const A = prev[b], B = cur[b], C = cur[b + 1], D = prev[b + 1];
              if (Math.abs(A[2]) + Math.abs(B[2]) < metros(0.05)) continue;              // el borde bajo, a ras del suelo
              const xm = (A[0] + C[0]) / 2, ym = (A[1] + C[1]) / 2, [sm, wm] = sw(xm, ym);
              pon([A, B, C, D], tonoSuelo(xm, ym, sm, wm, 90000 + i * 2 + b, 0.9 + 0.1 * b).clone(), normal(A, B, D));
            }
            prev = cur;
          }
        }
        const matSuelo = malla.material(); malla.poner(acc, matSuelo, 2);
        // en los estilos de línea (contorno, plano): cada hilera, una línea que sigue su curva
        if (enLinea) {
          const ar = [];
          for (let k = 0; k < N; k++) {
            const sk = s0 + RS * (k + XP), [a, b] = ancho(sk); let pv = null;
            for (let j = 0; j <= 16; j++) {
              const w = a + (b - a) * j / 16, s = sk + curva(w), [x, y] = xy(s, w), pt = [x, base0 + alto(s, w), -y];
              if (pv) ar.push(...pv, ...pt); pv = pt;
            }
          }
          if (ar.length) {
            const gl = new THREE.BufferGeometry(); gl.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ar), 3));
            const l = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: lin(COL.linea), transparent: true, opacity: ES.modo === 4 ? 0.8 : 0.55 }));
            l.frustumCulled = false; l.renderOrder = 3; scene.add(l);
          }
        }

        // ---- sólidos de caras planas: cada triángulo con su luz (normal de cara). op: jit(u) mueve el vértice único u (la
        // copa irregular), ton(k) varía el tono de la cara k, plana > 0 aclara la sombra (la fruta se lee aun en la cara
        // oscura), sol > 0: brillo de sol en las caras que miran al sol (la hoja encerada), luz: factor de sombra encima
        const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
        const oct = new THREE.OctahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
        const vIco = [], uni = [];                                     // a qué vértice único (12) pertenece cada vértice del icosaedro
        for (let i = 0; i < ico.length; i += 3) {
          let u = uni.findIndex((q) => Math.abs(q[0] - ico[i]) + Math.abs(q[1] - ico[i + 1]) + Math.abs(q[2] - ico[i + 2]) < 1e-4);
          if (u < 0) { u = uni.length; uni.push([ico[i], ico[i + 1], ico[i + 2]]); } vIco.push(u);
        }
        const solido = (dst, tri, cx, cy, cz, sx, sy, sz, rot, col, op = {}) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
          for (let i = 0, k = 0; i < tri.length; i += 3, k++) {
            const f = op.jit ? op.jit(vIco[k]) : 1, x = tri[i] * sx * f, y = tri[i + 1] * sy * f, z = tri[i + 2] * sz * f;
            v.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr);
          }
          for (let i = 0, k = 0; i < v.length; i += 9, k++) {
            const e1 = [v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]], e2 = [v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
            const sb = sombra(nx, ny, nz), pl = op.plana || 0;
            c.copy(col).multiplyScalar((pl ? pl + (1 - pl) * sb : sb) * (op.ton ? op.ton(k) : 1) * (op.luz || 1));
            if (op.sol) { const b = liso(0.55, 0.95, lam(nx, ny, nz)) * op.sol * (op.luz || 1); if (b > 0) c.lerp(c2.copy(cLuz).multiplyScalar(0.85), b); }
            const q = dst.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { dst.pos.push(v[i + j], v[i + j + 1], v[i + j + 2]); dst.col.push(c.r, c.g, c.b); }
            dst.idx.push(q, q + 1, q + 2);
          }
        };
        const prisma = (dst, A, B, r0, r1, col, lados) => {           // un tronco o una rama: de A a B (three), cónico
          const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, a = [d[0] / l, d[1] / l, d[2] / l];
          let p1 = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
          const p2 = [a[1] * p1[2] - a[2] * p1[1], a[2] * p1[0] - a[0] * p1[2], a[0] * p1[1] - a[1] * p1[0]];
          for (let i = 0; i < lados; i++) {
            const t0 = TAU * i / lados, t1 = TAU * (i + 1) / lados, tm = (t0 + t1) / 2;
            const o = (t, r) => [Math.cos(t) * p1[0] * r + Math.sin(t) * p2[0] * r, Math.cos(t) * p1[1] * r + Math.sin(t) * p2[1] * r, Math.cos(t) * p1[2] * r + Math.sin(t) * p2[2] * r];
            const nm = o(tm, 1), q = dst.pos.length / 3, sb = sombra(nm[0], nm[1], nm[2]);
            c.copy(col).multiplyScalar(sb);
            const va = o(t0, r0), vb = o(t1, r0), vc = o(t1, r1), vd = o(t0, r1);
            for (const [P0, V] of [[A, va], [A, vb], [B, vc], [B, vd]]) { dst.pos.push(P0[0] + V[0], P0[1] + V[1], P0[2] + V[2]); dst.col.push(c.r, c.g, c.b); }
            dst.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };

        // ---- los cafetos y sus cerezas. Un cafeto: cuatro copas de hoja apiladas en cono (icosaedros con los vértices
        // movidos por semilla, cada cara con su tono), de la falda ancha a la punta; las cerezas, en racimos de 3–4 pegados
        // por fuera del borde de las copas de abajo (donde están las ramas), para que se lean de 15 a 40 m. Maduras en el
        // rojo del estilo (tonos.mal), verdes en el verde claro; el acento queda fuera de la fruta.
        const hojas = malla.nueva(), rojas = malla.nueva(), verdes = malla.nueva(), halo = [];
        const ramas = malla.nueva(), manchas = malla.nueva(), caen = { p: [], f: [], c: [], d: [] };   // caen: las hojas que caen
        const COPAS = [[0.42, 1.0, 0.42], [0.9, 0.8, 0.38], [1.35, 0.58, 0.33], [1.74, 0.34, 0.26]];
        const EC = clamp(p.escala_cereza === undefined || p.escala_cereza === null ? 1 : p.escala_cereza, 0.3, 1), chica = EC < 0.999;
        const rx = metros(0.95), ry = metros(1.0), rc = metros((dia ? 0.13 : 0.12) * EC), NR = dia && cafetos.length <= 1500 ? 8 : 6;
        // los colores de la roya, de los tonos del estilo: el haz amarillo claro, el polvo amarillo-naranja del envés (entre el
        // medio y el mal: distinto del rojo de la cereza), la lesión vieja oscura; la rama pelada y la hoja que cae
        const cHaz = tonos.medio.clone().lerp(cLuz, 0.35).multiplyScalar(noche ? 0.75 : 0.95);
        const cPolvo = tonos.medio.clone().lerp(tonos.mal, 0.36).multiplyScalar(noche ? 1.0 : 1.1);
        const cPolvo2 = cPolvo.clone().lerp(tonos.medio, 0.35);
        const cVieja = cTronco.clone().lerp(cHojarasca, 0.4).multiplyScalar(0.5);
        const cRama = cTronco.clone().lerp(cHojarasca, 0.35).multiplyScalar(dia ? 0.9 : 1);
        const cCaida = [cHoja.clone().lerp(tonos.medio, 0.4), cHoja.clone().lerp(cHojarasca, 0.55), cHojarasca.clone().lerp(tonos.medio, 0.35), cPolvo2.clone().lerp(cHoja, 0.5)];
        const sobre = (q, az, el, k) => [q.cx + Math.cos(az) * Math.cos(el) * q.R * k, q.cy + Math.sin(el) * q.Ry * k, q.cz + Math.sin(az) * Math.cos(el) * q.R * k];
        let nr = 0;
        for (const cf of cafetos) {
          const n = cf.n, x = cf.x, y = cf.y, esp = cf.esp || 0;
          const e = esp ? 1 : 0.82 + 0.36 * hz(n, 3), ew = esp ? 1 : e * (0.88 + 0.24 * hz(n, 6)), rot = esp ? 0.5 : hz(n, 4) * 6.283;
          const y0 = base0 + cf.h, sol = oscuro(x, y, true), tono = cHoja.clone().multiplyScalar(esp ? 1 : 0.86 + 0.28 * hz(n, 5));
          const alza = esp === 2 ? 0.3 * ry : 0;                    // el cafeto viejo: la copa más arriba, el tronco a la vista
          const cop = COPAS.map((C, b) => {                            // cada copa, un poco corrida y girada (el cafeto no es simétrico)
            const ox = (hz(n, 60 + b) - 0.5) * 0.22 * rx * ew, oz = (hz(n, 64 + b) - 0.5) * 0.22 * rx * ew;
            return { cx: x + ox, cy: y0 + C[0] * ry * e + alza, cz: -y + oz, R: C[1] * rx * ew, Ry: C[2] * ry * e, rot: rot + b * 0.9 };
          });
          // ---- el esqueleto (siempre ahí, bajo la hoja; se ve cuando la hoja cae): el tallo y sus bandolas en pares cruzados
          const rT = esp === 2 ? metros(0.085) : metros(0.032 + 0.01 * hz(n, 820)), topY = y0 + 1.92 * ry * e + alza;
          if (esp === 2) {                                             // el tronco viejo: torcido, grueso, con muñones
            const P = [[x, y0 - metros(0.1), -y], [x + metros(0.08), y0 + metros(0.45), -y + metros(0.05)], [x - metros(0.05), y0 + metros(0.9), -y - metros(0.04)], [x, topY, -y]];
            for (let i = 0; i < 3; i++) prisma(ramas, P[i], P[i + 1], rT * (1 - 0.25 * i), rT * (0.75 - 0.2 * i), cRama, 7);
            for (let i = 0; i < 3; i++) { const a = 1.3 + i * 2.1, h0 = y0 + metros(0.25 + 0.22 * i);
              prisma(ramas, [x, h0, -y], [x + Math.cos(a) * metros(0.16), h0 + metros(0.06), -y + Math.sin(a) * metros(0.16)], rT * 0.45, rT * 0.35, cRama, 5); }
          } else prisma(ramas, [x, y0 - metros(0.1), -y], [x, topY, -y], rT, rT * 0.35, cRama, 5);
          const nodos = esp ? 7 : 5;
          for (let j = 0; j < nodos; j++) {
            const hy = (0.32 + 1.3 * j / (nodos - 1)) * ry * e + alza, Rh = (1.02 - 0.5 * j / (nodos - 1)) * rx * ew * 0.92;
            for (const sg of [0, Math.PI]) {
              const a = rot + j * Math.PI / 2 + sg + (hz(n, 830 + j) - 0.5) * 0.4, l = Rh * (0.85 + 0.2 * hz(n, 840 + j));
              prisma(ramas, [x, y0 + hy, -y], [x + Math.cos(a) * l, y0 + hy - 0.12 * l + metros(0.04), -y + Math.sin(a) * l],
                metros(esp ? 0.022 : 0.016), metros(0.007), cRama, esp ? 5 : 4);
            }
          }
          if (esp === 1) {                                             // mata-1: la rama pelada, hacia ladera abajo (cafetal.py)
            const [xt, yt] = xy(cf.s - 0.8 * M1, cf.w + 0.45 * M1), tY = base0 + alto(cf.s - 0.8 * M1, cf.w + 0.45 * M1) + 0.95 * M1;
            const A = [x, y0 + 0.9 * M1, -y], B = [(x + xt) / 2, (A[1] + tY) / 2 + metros(0.06), (-y - yt) / 2];
            prisma(ramas, A, B, metros(0.03), metros(0.022), cRama, 6); prisma(ramas, B, [xt, tY, -yt], metros(0.022), metros(0.009), cRama, 6);
          }
          const tr0 = 0.7 * cf.thR;                                    // la roya de este cafeto: sus manchas empiezan aquí
          cop.forEach((q, b) => {
            if (esp === 2 && b === 0) return;
            const td = thD(cf, b), gd = gD(td), kq = n * 4 + b;
            let q0 = hojas.pos.length / 3;
            solido(hojas, ico, q.cx, q.cy, q.cz, q.R, q.Ry, q.R, q.rot, tono, {
              jit: (u) => 0.84 + 0.32 * hz(kq, 200 + u), ton: (f) => 0.8 + 0.4 * hz(kq, 300 + f),
              sol: dia ? 0.3 + 0.25 * hz(kq, 310) : noche ? 0 : 0.12, luz: sol });
            malla.marcarGrupo(hojas, q0, gd);
            // las manchas: arriba (el haz) amarillo claro; abajo (el envés) el polvo, que crece y envejece. Cada etapa, su grupo
            const pon1 = (pt, rs, col, tr, ky) => { if (tr > 0.995) return; q0 = manchas.pos.length / 3;
              solido(manchas, ico, pt[0], pt[1], pt[2], rs, rs * 0.5, rs * (0.8 + 0.4 * hz(ky, 1)), hz(ky, 2) * TAU, col, {
                jit: (u) => 0.75 + 0.5 * hz(ky, 10 + u), ton: (f) => 0.85 + 0.3 * hz(ky, 30 + f), plana: 0.55, luz: 0.55 + 0.45 * sol });
              malla.marcarGrupo(manchas, q0, gS(tr, td)); };
            const nH = esp ? 4 : 2, nE = b < 3 ? (esp ? 9 : 4) : 0;
            for (let i = 0; i < nH; i++) {
              const ky = kq * 37 + i, az = hz(ky, 3) * TAU, el = 0.3 + 0.5 * hz(ky, 4);
              pon1(sobre(q, az, el, 1.03), metros(0.11 + 0.05 * hz(ky, 5)), cHaz, tr0 + 0.02 + 0.08 * hz(ky, 6), ky);
            }
            for (let i = 0; i < nE; i++) {
              const ky = kq * 37 + 10 + i, az = hz(ky, 3) * TAU, el = -0.15 - 0.55 * hz(ky, 4), h7 = hz(ky, 6);
              pon1(sobre(q, az, el, 1.03), metros(0.1 + 0.05 * hz(ky, 5)), cPolvo, tr0 + 0.07 + 0.1 * h7, ky);
              pon1(sobre(q, az, el, 1.0), metros(0.19 + 0.06 * hz(ky, 5)), cPolvo2, tr0 + 0.18 + 0.1 * h7, ky + 7);
              if (hz(ky, 8) < 0.5) pon1(sobre(q, az, el, 1.07), metros(0.09 + 0.03 * hz(ky, 5)), cVieja, tr0 + 0.32 + 0.12 * h7, ky + 13);
            }
            // las hojas que caen cuando cae esta copa: de su borde al suelo cerca del cafeto (las de mata-1, a su «suelo»)
            if (td <= 1) {
              const nL = esp === 1 ? 12 : esp ? 6 : (b < 2 ? 4 : 3), lo = (gd - 1) / NGH;
              for (let i = 0; i < nL; i++) {
                const ky = kq * 53 + i, P = sobre(q, hz(ky, 1) * TAU, -0.2 + 0.9 * hz(ky, 2), 0.95);
                let se, we;
                if (esp === 1) { se = cf.s - 1.5 * M1 + (hz(ky, 3) - 0.5) * 1.2 * M1; we = cf.w + 0.3 * M1 + (hz(ky, 4) - 0.5) * 1.6 * M1; }
                else { const a = hz(ky, 3) * TAU, rr = (0.5 + 1.0 * hz(ky, 4)) * M1; se = cf.s + Math.cos(a) * rr * 0.7; we = cf.w + Math.sin(a) * rr; }
                const [aa, bb] = ancho(se); we = clamp(we, aa + 0.2 * M1, bb - 0.2 * M1); se = clamp(se, s0 + 0.2 * M1, s1 - 0.2 * M1);
                const [xe, ye] = xy(se, we);
                caen.p.push(P[0], P[1], P[2]); caen.f.push(xe, base0 + alto(se, we) + metros(0.03), -ye);
                const cc = cCaida[Math.floor(hz(ky, 5) * cCaida.length) % cCaida.length].clone().multiplyScalar(0.8 + 0.3 * hz(ky, 6));
                caen.c.push(cc.r, cc.g, cc.b); caen.d.push(lo + 0.003 + 0.03 * hz(ky, 7), hz(ky, 8));
              }
            }
          });
          for (let r = 0; r < NR; r++) {                               // racimos: en el borde de las tres copas de abajo, sobre la rama
            const bq = esp === 2 ? 1 + (r % 2) : r % 3, q = cop[bq], gd = gD(thD(cf, bq));
            const azr = rot + r * TAU / NR + hz(n, 10 + r) * 0.6, elr = -0.35 + 0.5 * hz(n, 20 + r);
            const ca = Math.cos(azr), sa = Math.sin(azr), ce = Math.cos(elr), fuera = chica ? 1.0 + 0.1 * (1 - EC) : 1.0;
            const bx = q.cx + ca * ce * q.R * fuera, by = q.cy + Math.sin(elr) * q.Ry * 0.92, bz = q.cz + sa * ce * q.R * fuera;
            // a lo largo de la rama (tangente); la cereza chica (escala_cereza < 1) va en racimos más poblados, en dos filas
            const tx = -sa, tz = ca, nC = 3 + (hz(n, 40 + r) < 0.5 ? 1 : 0) + (chica ? Math.round(5 * (1 - EC) / 0.7) : 0);
            let maduro = 0;
            for (let i = 0; i < nC; i++) {
              const d = chica ? (Math.floor(i / 2) - (Math.ceil(nC / 2) - 1) / 2) * rc * 2.05 + (i % 2) * rc * 0.9 : (i - (nC - 1) / 2) * rc * 1.6;
              const dy = chica ? ((i % 2) - 0.5) * rc * 1.9 + (hz(n, 970 + r * 9 + i) - 0.5) * rc * 0.6 : (hz(n, 70 + r * 4 + i) - 0.5) * rc * 1.2;
              const px = bx + tx * d + ca * rc * 0.9, py = by + dy, pz = bz + tz * d + sa * rc * 0.9;
              const madura = (chica && i >= 4 ? hz(n, 980 + r * 9 + i) : hz(n, 30 + r * 4 + i)) < p.maduras; if (madura) maduro++;
              const dst = madura ? rojas : verdes, q0 = dst.pos.length / 3;
              solido(dst, oct, px, py, pz, rc, rc * 1.15, rc, azr + i, madura ? cRoja : cVerde,
                { plana: dia ? 0.6 : 0.45, luz: 0.5 + 0.5 * sol, sol: dia ? 0.25 : 0 });
              malla.marcarGrupo(dst, q0, gd);
            }
            if (maduro) { halo.push(bx + ca * rc * 2, by, bz + sa * rc * 2); nr++; }
          }
        }
        // ---- los árboles de sombra: tronco delgado y alto (un poco ladeado, con dos o tres ramas que se abren) y la copa
        // ancha y plana en grumos, con huecos que dejan ver los cafetos de abajo
        const arb = malla.nueva(), copas = malla.nueva();
        for (const t of arboles) {
          const q = t.q, gx = t.x, gz = -t.y, y0 = base0 + t.h, H = t.H, lx = (hz(q, 510) - 0.5) * 0.08 * H, lz = (hz(q, 511) - 0.5) * 0.08 * H;
          const tope = [gx + lx, y0 + H * 0.86, gz + lz], rt = metros(0.13 + 0.07 * hz(q, 512));
          prisma(arb, [gx, y0 - metros(0.2), gz], tope, rt, rt * 0.55, cTronco, 6);
          const nRam = 2 + (hz(q, 513) < 0.5 ? 1 : 0), cielo = y0 + H, gr = [];
          for (let b = 0; b < nRam; b++) {                             // las ramas: de 2/3 del tronco hacia afuera y arriba
            const a = hz(q, 520 + b) * 0.8 + b * TAU / nRam, rr = t.R * (0.45 + 0.2 * hz(q, 524 + b));
            const B0 = [gx + lx * 0.7, y0 + H * 0.68, gz + lz * 0.7], B1 = [gx + lx + Math.cos(a) * rr, cielo - metros(0.6), gz + lz + Math.sin(a) * rr];
            prisma(arb, B0, B1, rt * 0.55, rt * 0.3, cTronco, 5); gr.push(B1);
          }
          gr.push([gx + lx, cielo, gz + lz]);
          const tono = cCopa.clone().multiplyScalar(0.88 + 0.24 * hz(q, 530));
          // la copa: un grumo plano sobre cada rama y uno al centro, y dos sueltos en el borde (copa ancha, ~2 R de lado)
          for (let b = 0; b < gr.length + 2; b++) {
            const G = b < gr.length ? gr[b] : (() => { const a = hz(q, 540 + b) * TAU, rr = t.R * 0.62; return [gx + lx + Math.cos(a) * rr, cielo - metros(0.3), gz + lz + Math.sin(a) * rr]; })();
            const R = t.R * (b === gr.length - 1 ? 0.62 : 0.5) * (0.85 + 0.3 * hz(q, 550 + b)), Ry = metros(1.0 + 0.6 * hz(q, 560 + b));
            solido(copas, ico, G[0], G[1] + Ry * 0.3, G[2], R, Ry, R * (0.85 + 0.3 * hz(q, 570 + b)), hz(q, 580 + b) * TAU, tono, {
              jit: (u) => 0.8 + 0.4 * hz(q * 8 + b, 600 + u), ton: (f) => 0.84 + 0.32 * hz(q * 8 + b, 700 + f), sol: dia ? 0.22 : 0 });
          }
        }
        const sinTraslado = (accm, mat, orden) => {                    // las mallas ya vienen en coordenadas de escena
          const m = new THREE.Mesh(malla.geometria(accm), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m;
        };
        const NGM = NGR * NGS;
        const matHoja = malla.material({ grupos: NGH }), matRoja = malla.material({ grupos: NGH }), matVerde = malla.material({ grupos: NGH });
        const matMancha = malla.material({ grupos: NGM, desfase: 1 });
        sinTraslado(hojas, matHoja, 3); sinTraslado(verdes, matVerde, 3); sinTraslado(rojas, matRoja, 4);
        sinTraslado(ramas, malla.material(), 3);
        if (manchas.pos.length) sinTraslado(manchas, matMancha, 4);
        if (arboles.length) { sinTraslado(arb, malla.material(), 3); sinTraslado(copas, malla.material(), 3); }
        // ---- las hojas que caen (defoliar): una hoja (elipse que gira) por punto, del borde de su copa al suelo, revoloteando;
        // se queda en el suelo. Pura: dónde va sale de la fase «defoliar» y de uT
        let matCae = null;
        if (caen.d.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(caen.p), 3));
          g.setAttribute("aFin", new THREE.BufferAttribute(new Float32Array(caen.f), 3));
          g.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(caen.c), 3));
          g.setAttribute("aDat", new THREE.BufferAttribute(new Float32Array(caen.d), 2));
          matCae = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uF: { value: 0 }, uPx: { value: 1 }, uTam: { value: metros(0.24) }, uVen: { value: metros(0.45) } },
            vertexShader: "attribute vec3 aFin, aCol; attribute vec2 aDat; uniform float uF, uPx, uTam, uVen, uT; varying vec3 vCol, vPos; varying float vRot;" +
              " void main(){ float u = clamp((uF - aDat.x) / 0.3, 0.0, 1.0); float e = u * u * (3.0 - 2.0 * u), amp = uVen * sin(3.14159 * u);" +
              " vec3 p = vec3(mix(position.x, aFin.x, e), mix(position.y, aFin.y, pow(u, 1.3)), mix(position.z, aFin.z, e));" +
              " p.x += sin(uT * 2.6 + aDat.y * 40.0 + u * 12.0) * amp; p.z += cos(uT * 2.1 + aDat.y * 29.0 + u * 9.0) * amp * 0.7;" +
              " vCol = aCol; vRot = aDat.y * 6.2832 + u * 9.0 + sin(uT * 3.1 + aDat.y * 17.0) * 1.2 * sin(3.14159 * u);" +
              " vec4 mv = modelViewMatrix * vec4(p, 1.0); vPos = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * mv;" +
              " gl_PointSize = u > 0.0 ? clamp(uTam * uPx / max(1e-3, -mv.z), 1.5, 18.0) : 0.0; }",
            fragmentShader: GLSL_COMUN + "varying vec3 vCol, vPos; varying float vRot; void main(){ vec2 q = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot);" +
              " q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); if (q.x * q.x / 0.25 + q.y * q.y / 0.05 > 1.0) discard;" +
              " vec3 col = vCol * (0.82 + 0.3 * step(0.0, q.y)); gl_FragColor = vec4(salida(niebla(col, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
          const pc = new THREE.Points(g, matCae); pc.frustumCulled = false; pc.renderOrder = 5; scene.add(pc);
        }
        // el halo de las maduras: un punto por racimo, en su mismo rojo (de lejos la cereza es más chica que un píxel); se
        // enciende al resaltar: aviva la fruta sin cambiarle el color
        const gh = new THREE.BufferGeometry(); gh.setAttribute("position", new THREE.BufferAttribute(new Float32Array(halo.length ? halo : [0, 0, 0]), 3));
        const mh = new THREE.ShaderMaterial({ uniforms: { cA: { value: cRoja.clone() }, uK: { value: 0 }, uTam: { value: ctx.H * 0.5 * metros(0.9) } },
          transparent: true, depthWrite: false, blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: "uniform float uTam, uK; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uK > 0.0 ? clamp(uTam * projectionMatrix[1][1] / max(-mv.z, 0.001), 2.5, 22.0) : 0.0; }",
          fragmentShader: "uniform vec3 cA; uniform float uK; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = (exp(-r * r * 5.0) * 0.5 + exp(-r * r * 40.0) * 0.5) * uK; if (a < 0.003) discard; vec3 c = cA; c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); gl_FragColor = vec4(c, a); }" });
        const ph = new THREE.Points(gh, mh); ph.frustumCulled = false; ph.renderOrder = 8; ph.visible = nr > 0; scene.add(ph);
        // ---- recolectores. Sin `personajes` (lo de antes): cosechadores de pie en la calle entre su hilera y la siguiente,
        // mirando a lo largo de la hilera. Con `personajes`: campesino y campesina de la biblioteca en la hilera de abajo (la
        // de mata-1), del lado de la cámara: cosechan una mata, caminan a la siguiente (cuatro matas, de ida y vuelta) y dejan
        // su costal en la calle; con la fase «salir» caminan por la calle hasta la vereda y bajan por ella, fuera del cafetal
        const zEn0 = (s, w) => base0 + alto(s, w);
        // ---- LA COSECHA: el canasto a la cintura (partes de objeto, en metros y ejes del recolector: x adelante, y arriba;
        // va con el torso, que se inclina al cosechar, y la mano derecha baja a su boca) y los costales al pie de las hileras
        const deLaPaleta = (nom, resp) => (MAQ.FORMA && MAQ.FORMA.color ? MAQ.FORMA.color(ctx, nom) : resp);   // la paleta de personajes
        const cBejuco = deLaPaleta("mimbre", tonos.techo.clone().lerp(cLuz, noche ? 0.1 : 0.28));
        const cBejuco2 = cBejuco.clone().lerp(cTronco, 0.45).multiplyScalar(0.78), cCuerda = cTronco.clone().lerp(cBejuco, 0.3);
        const nCan = Math.round(clamp(p.canastos || 0, 0, 1) * p.personas);
        let CANASTO = null;
        if (nCan > 0) {
          const XC0 = 0.3, YB = 0.7, HC = 0.27;                          // el centro (adelante), el fondo y la altura del canasto
          const perfil = [[0.001, 0], [0.085, 0], [0.1, 0.012], [0.112, 0.06], [0.124, 0.13], [0.134, 0.2], [0.142, HC - 0.012], [0.146, HC]]
            .map((q) => new THREE.Vector2(q[0], q[1]));
          const cuerpo = new THREE.LatheGeometry(perfil, 18).translate(XC0, YB, 0);
          const aro = (r, y, g) => new THREE.TorusGeometry(r, g, 6, 22).rotateX(Math.PI / 2).translate(XC0, YB + y, 0);
          // la carga: un montículo de cereza que llena la boca, y unas cerezas sueltas encima
          const monte = new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2).scale(0.136, 0.05, 0.136).translate(XC0, YB + HC - 0.025, 0);
          const sueltas = [];
          for (let k = 0; k < 9; k++) { const a = k * 2.4, rr = 0.03 + 0.085 * ((k * 37) % 9) / 9;
            sueltas.push(new THREE.IcosahedronGeometry(0.019, 0).translate(XC0 + Math.cos(a) * rr, YB + HC + 0.012 + 0.012 * Math.cos(rr * 30), Math.sin(a) * rr)); }
          // la cuerda: de la boca del canasto rodea la cintura por encima del cinturón
          const cuerda = new THREE.TorusGeometry(1, 0.0085, 5, 28).rotateX(Math.PI / 2).scale(0.165, 1, 0.205).translate(0.02, 0.975, 0);
          const amarre = [-1, 1].map((sg) => new THREE.CylinderGeometry(0.008, 0.008, 0.13, 6).rotateX(sg * 0.95).translate(XC0 - 0.09, YB + HC + 0.02, sg * 0.1));
          CANASTO = [{ geo: cuerpo, color: cBejuco, grupo: "torso" }, { geo: aro(0.147, HC, 0.013), color: cBejuco2, grupo: "torso" },
            { geo: aro(0.129, 0.115, 0.007), color: cBejuco2, grupo: "torso" }, { geo: aro(0.117, 0.05, 0.006), color: cBejuco2, grupo: "torso" },
            { geo: monte, color: cRoja.clone().multiplyScalar(0.92), grupo: "torso" },
            ...sueltas.map((g, k) => ({ geo: g, color: k % 4 === 3 ? cVerde : cRoja, grupo: "torso" })),
            { geo: cuerda, color: cCuerda, grupo: "torso" }, ...amarre.map((g) => ({ geo: g, color: cCuerda, grupo: "torso" }))];
        }
        // un sólido cualquiera (geometría de three en metros) a la malla de la pieza, con su luz por cara: girado `rot` en el
        // suelo, ladeado `lad` (recostado) y puesto en (x, h, z); `ton(k)` varía el tono de cada cara
        const pega = (dst, geo, x, h, z, rot, lad, col, ton) => {
          const gq = geo.index ? geo.toNonIndexed() : geo, P = gq.attributes.position.array, m = new THREE.Matrix4(), v = new THREE.Vector3();
          m.makeTranslation(x, h, z).multiply(new THREE.Matrix4().makeRotationY(rot)).multiply(new THREE.Matrix4().makeRotationZ(lad));
          const V = []; for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m); V.push(v.x, v.y, v.z); }
          for (let i = 0, k = 0; i < V.length; i += 9, k++) {
            const e1 = [V[i + 3] - V[i], V[i + 4] - V[i + 1], V[i + 5] - V[i + 2]], e2 = [V[i + 6] - V[i], V[i + 7] - V[i + 1], V[i + 8] - V[i + 2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, ny / n, nz / n) * (ton ? ton(k) : 1));
            const q = dst.pos.length / 3;
            for (let j = 0; j < 9; j += 3) { dst.pos.push(V[i + j], V[i + j + 1], V[i + j + 2]); dst.col.push(c.r, c.g, c.b); }
            dst.idx.push(q, q + 1, q + 2);
          }
        };
        // el costal de yute (metros): fondo redondeado, panza llena, cuello amarrado y la oreja de la boca; o abierto (boca
        // doblada hacia afuera con la cereza a la vista)
        const perfilCostal = (H, R, abierto) => (abierto
          ? [[0.001, 0], [R * 0.7, 0.005], [R * 0.95, 0.06], [R, H * 0.35], [R * 0.97, H * 0.7], [R * 0.9, H * 0.9], [R * 0.96, H], [R * 1.08, H * 1.02]]
          : [[0.001, 0], [R * 0.72, 0.006], [R * 0.96, 0.07], [R, H * 0.38], [R * 0.93, H * 0.66], [R * 0.66, H * 0.84], [R * 0.24, H * 0.95], [R * 0.13, H],
             [R * 0.17, H * 1.06], [R * 0.3, H * 1.14], [R * 0.08, H * 1.2]]).map((q) => new THREE.Vector2(q[0], q[1]));
        const nCos = Math.max(0, Math.min(12, Math.round(p.costales || 0)));
        if (nCos > 0) {
          const sacos = malla.nueva(), cYute = deLaPaleta("yute", tonos.techo.clone().lerp(cHojarasca, 0.3).lerp(cLuz, 0.12));
          const usados = [];
          for (let i = 0, intento = 0; i < nCos && intento < nCos * 12; intento++) {
            // de la calle de abajo hacia arriba: hasta tres por calle, juntos de dos en dos, en el ancho por semilla
            const k = Math.min(N - 1, Math.floor(intento / 3) % N), grupo = Math.floor(intento / 2);
            const sk = k === 0 ? sR - 1.05 * M1 - 0.75 * M1 : s0 + RS * (k - 1 + XC), [a, b] = ancho(sk);
            const w = a + 2 * M1 + (b - a - 4 * M1) * (0.12 + 0.76 * hz(grupo * 7 + k, 900)) + (intento % 2) * 0.75 * M1;
            const s = sk + curva(w) + (hz(intento, 901) - 0.5) * 0.4 * M1;
            if (w < a + M1 || w > b - M1 || s < s0 + 0.3 * M1 || s > s1 - M1) continue;
            if (arboles.some((t) => Math.hypot(t.s - s, t.w - w) < 1.1 * M1) || cafetos.some((t) => Math.hypot(t.s - s, t.w - w) < 1.1 * M1)) continue;
            if (usados.some((u) => Math.hypot(u[0] - s, u[1] - w) < 0.6 * M1)) continue;
            usados.push([s, w]);
            const [x, y] = xy(s, w), z0 = zEn0(s, w), H = metros(0.62 + 0.14 * hz(i, 902)), R = metros(0.22 + 0.04 * hz(i, 903));
            const abierto = i % 4 === 1, recostado = !abierto && hz(i, 904) < 0.3, rot = hz(i, 905) * TAU;
            const ton = (f) => 0.88 + 0.24 * hz(i * 131 + f, 906);
            const g = new THREE.LatheGeometry(perfilCostal(H, R, abierto), 16);
            if (recostado) pega(sacos, g, x, z0 + R * 0.92, -y, rot, 1.45, cYute, ton);
            else pega(sacos, g, x, z0 - metros(0.02), -y, rot, (hz(i, 907) - 0.5) * 0.16, cYute, ton);
            if (abierto) {                                              // la cereza a la vista en la boca
              pega(sacos, new THREE.SphereGeometry(1, 14, 6, 0, TAU, 0, Math.PI / 2).scale(R * 0.9, metros(0.07), R * 0.9), x, z0 + H * 0.9, -y, rot, 0, cRoja, (f) => 0.85 + 0.3 * hz(i * 17 + f, 908));
              for (let q = 0; q < 6; q++) { const a = q * 2.3 + i, rr = R * (0.2 + 0.5 * hz(i * 9 + q, 909));
                pega(sacos, new THREE.IcosahedronGeometry(metros(0.022), 0), x + Math.cos(a) * rr, z0 + H * 0.9 + metros(0.06), -y + Math.sin(a) * rr, 0, 0, q === 5 ? cVerde : cRoja); }
            } else if (!recostado) pega(sacos, new THREE.TorusGeometry(R * 0.2, metros(0.018), 5, 12).rotateX(Math.PI / 2), x, z0 + H * 1.02, -y, rot, 0, cCuerda);
            i++;
          }
          if (sacos.pos.length) sinTraslado(sacos, malla.material(), 4);
        }
        const gente = [], conPj = !!p.personajes;
        const sC = sR - 1.05 * M1;                                      // la calle de abajo: donde trabajan (lado de la cámara)
        const zEn = (s, w) => {                                         // el suelo que pisan: la ladera, su terraplén o el mundo
          const [x, y] = xy(s, w), [a, b] = ancho(s), fuera = ctx.suelo(x, y);
          if (s >= s0 && s <= s1 && w >= a && w <= b) return base0 + alto(s, w);
          const he = alto(s0 + 1e-3, w), run = he * 1.35 + metros(0.6), d = Math.max(s0 - s, a - w, w - b, 0);
          const ter = d < 0.42 * run ? he * (1 - 0.34 * d / (0.42 * run)) : 0.66 * he * Math.max(0, 1 - (d - 0.42 * run) / (0.58 * run));
          return Math.max(fuera, base0 + ter);
        };
        // las matas de la hilera de abajo (la misma cuadrícula que arriba, sin el temblor de cada una)
        const m0 = Math.max(1, Math.floor((rb - ra - 2 * M1) / (paso * dil))), dg = (rb - ra - 2 * M1) / m0;
        const wg = (j) => ra + M1 + dg * clamp(j, 0, m0), jg = (w) => Math.round((w - ra - M1) / dg), jm = jg(wc);
        const wV = (wg(jm - 2) + wg(jm - 1)) / 2, LV = metros(22);    // la vereda: baja desde la calle, entre dos matas
        const vereda = (d) => [sC + curva(wV) * Math.max(0, 1 - d / metros(3)) - d, wV + metros(2.2) * Math.sin(d / metros(7)) * Math.min(1, d / metros(4))];
        if (conPj && p.personas > 0 && ESP.length) {
          const vd = malla.nueva(), cV = cCamino.clone().lerp(cTierra, 0.25);
          for (let i = 0; i < 40; i++) {
            const d0 = (i / 40) * (LV + sC - s0 + metros(2)), d1 = ((i + 1) / 40) * (LV + sC - s0 + metros(2));
            const [sa, wa] = vereda(d0), [sb, wb] = vereda(d1), hw = metros(0.6);
            const P = (s, w, o) => { const [x, y] = xy(s, w + o); return [x, y, zEn(s, w + o) - base0 + metros(0.04)]; };
            const A = P(sa, wa, -hw), B = P(sa, wa, hw), C = P(sb, wb, hw), D = P(sb, wb, -hw);
            const col = cV.clone().multiplyScalar(0.9 + 0.2 * hz(i, 860));
            const q = vd.pos.length / 3, lz = sombra(0, 1, 0);
            for (const v of [A, B, C, D]) { vd.pos.push(v[0], base0 + v[2], -v[1]); vd.col.push(col.r * lz, col.g * lz, col.b * lz); }
            vd.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
          malla.poner(vd, malla.material({ desfase: 2 }), 2);
        }
        const costales = malla.nueva(), cCostal = tonos.techo.clone().lerp(cHojarasca, 0.3).lerp(cLuz, 0.12);
        for (let i = 0; i < p.personas; i++) {
          if (!conPj || !ESP.length) {
            const k = Math.min(N - 1, Math.floor((i + 0.5) * N / p.personas)), sk = s0 + RS * (k + 0.5), [a, b] = ancho(sk);
            const w = a + (b - a) * (0.2 + 0.6 * hz(i, 50)), s = Math.min(s1 - M1, sk + curva(w)), [x, y] = xy(s, w), sg = hz(i, 51) < 0.5 ? 1 : -1;
            const fl = ctx.flota("cosechador", 1, { lev: (base0 + alto(s, w) - ctx.altura(x, y)) / M1, orden: 4, semilla: 101 * i + 13,
              color: (_, vs) => vs[Math.floor(hz(i, 52) * vs.length) % vs.length], adjuntos: i < nCan ? CANASTO : undefined });
            gente.push({ fl, x, y, dx: vx * sg, dy: vy * sg, antes: true });
            continue;
          }
          // a cada uno, cuatro matas de la hilera de abajo, lejos de mata-1 (que se vea), alternando de lado
          const lado = i % 2 ? -1 : 1, j0 = clamp(jm + lado * (3 + 4 * Math.floor(i / 2)), lado < 0 ? 3 : 0, lado > 0 ? m0 - 3 : m0);
          const wj = (j) => wg(j0 + lado * j);
          const g = { pose: "cosechar", wj, lado, D: 4 + 1.6 * hz(i, 53), ph: hz(i, 54) * 20, TW: 2.6 / 0.55 };
          g.fl = ctx.flota(i % 2 ? "campesina" : "campesino", 1, { orden: 4, semilla: 101 * i + 13, pose: () => g.pose,
            color: (_, vs) => vs[Math.floor(hz(i, 52) * vs.length) % vs.length], adjuntos: i < nCan ? CANASTO : undefined });
          gente.push(g);
          // su costal, en la calle entre la segunda y la tercera mata, un poco más abajo
          const wq = (wj(1) + wj(2)) / 2, sq = sC - 0.7 * M1 + curva(wq), [xq, yq] = xy(sq, wq), zq = zEn(sq, wq);
          solido(costales, ico, xq, zq + metros(0.3), -yq, metros(0.26), metros(0.32), metros(0.22), hz(i, 55) * TAU, cCostal, {
            jit: (u) => 0.88 + 0.24 * hz(i * 7, 870 + u), ton: (f) => 0.88 + 0.24 * hz(i * 7, 890 + f) });
          solido(costales, ico, xq, zq + metros(0.66), -yq, metros(0.1), metros(0.08), metros(0.1), 0, cCostal.clone().multiplyScalar(0.8), {});
        }
        if (costales.pos.length) sinTraslado(costales, malla.material(), 4);
        const SEQ = [0, 1, 2, 3, 2, 1];
        const mover = (g, t, sal) => {                                  // dónde va y qué hace en t (puro)
          const P = g.D + g.TW, tt = t + g.ph, leg = Math.floor(tt / P), u = tt - leg * P;
          const jA = SEQ[((leg % 6) + 6) % 6], jB = SEQ[(((leg + 1) % 6) + 6) % 6];
          let w, pose = "cosechar", vel = 0, dx, dy;
          if (u < g.D) { w = g.wj(jA); dx = ux * 0.94 + vx * 0.34 * g.lado; dy = uy * 0.94 + vy * 0.34 * g.lado; }
          else { const f = (u - g.D) / g.TW, e = f * f * (3 - 2 * f), sgn = Math.sign(jB - jA) * g.lado; w = g.wj(jA) + (g.wj(jB) - g.wj(jA)) * e;
            pose = "caminar"; vel = 0.55 * 6 * f * (1 - f) / 1.5 + 0.15; dx = vx * sgn; dy = vy * sgn; }
          let s = sC + curva(w), k = 1;
          if (sal > 0) {                                                // se va: por la calle hasta la vereda y vereda abajo
            const b = clamp(sal / 0.12, 0, 1), wB = w + (g.wj(0) - w) * b * b * (3 - 2 * b), L1 = Math.abs(wV - g.wj(0)), Lt = L1 + LV + sC - s0;
            const d = sal * Lt, sg = Math.sign(wV - wB) || 1;
            pose = "caminar"; vel = 1.1;
            if (d < L1) { w = wB + (wV - wB) * Math.min(1, d / Math.max(1e-6, L1)); s = sC + curva(w); dx = vx * sg; dy = vy * sg; }
            else { const [sv, wv] = vereda(d - L1), [s2, w2] = vereda(d - L1 + metros(0.5)); s = sv; w = wv;
              const [x1, y1] = xy(sv, wv), [x2, y2] = xy(s2, w2); dx = x2 - x1; dy = y2 - y1; }
            if (sal >= 0.995) k = 0;
          }
          g.pose = pose;
          const [x, y] = xy(s, w);
          g.fl.poner(0, x, y, dx, dy, k, 0, vel, { z: zEn(s, w) });
          g.fl.listo();
        };
        const BAJO = metros(4.5);
        return { id: p.id, matRoja, mh, gente, matHoja, matVerde, matMancha, matCae, mover, BAJO, NGH, NGR, NGS,
          roya0: clamp(p.roya || 0, 0, 1), def0: clamp(p.defoliar || 0, 0, 1) };
      });
    },
    en(t, lista, ctx) {
      const { clamp, malla } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], k = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        // las fases (las escribe el evento `fase`); sin evento, lo que digan los parámetros
        const F = (nom, d) => { const f = ctx.fase(s.id, nom); return f > 0 ? f : d; };
        const roya = clamp(F("roya", s.roya0), 0, 1), def = clamp(F("defoliar", s.def0), 0, 1), sal = clamp(F("salir", 0), 0, 1);
        s.matRoja.uniforms.uBrillo.value = 1 + 0.7 * k;
        s.mh.uniforms.uK.value = k * (1 - def);
        s.matMancha.uniforms.uBrillo.value = 1 + 0.35 * k;
        // cada copa (y sus cerezas) cae cuando «defoliar» pasa su umbral: se hunde bajo la ladera mientras sus hojas caen
        for (let g = 1; g <= s.NGH; g++) {
          const x = clamp((def - (g - 1) / s.NGH) * s.NGH * 3, 0, 1) * s.BAJO;
          malla.hundir(s.matHoja, g, x); malla.hundir(s.matRoja, g, x); malla.hundir(s.matVerde, g, x);
        }
        // cada mancha sale cuando «roya» pasa su umbral y se va antes que su copa
        for (let gr = 0; gr < s.NGR; gr++) for (let gd = 0; gd < s.NGS; gd++) {
          const ve = clamp((roya - gr / s.NGR) * s.NGR * 4, 0, 1), cae = gd === s.NGS - 1 ? 0 : clamp((def - gd * 0.6 / (s.NGS - 1)) * 64, 0, 1);
          malla.hundir(s.matMancha, 1 + gr * s.NGS + gd, (1 - ve * (1 - cae)) * s.BAJO);
        }
        if (s.matCae) { s.matCae.uniforms.uF.value = def; s.matCae.uniforms.uPx.value = ctx.cuadro.pxKm; }
        for (const g of s.gente) {
          if (g.antes) { g.fl.poner(0, g.x, g.y, g.dx, g.dy, sal >= 0.5 ? 0 : 1, 0); g.fl.listo(); }
          else s.mover(g, t, sal);
        }
        MAQ.CAFETAL.piezas[s.id] = { roya, defoliar: def, salir: sal };
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
