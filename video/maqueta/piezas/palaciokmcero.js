// Pieza «palaciokmcero» (ficha: palaciokmcero.json; reglas: scripts/maqueta_tipos/palaciokmcero.py): el KILÓMETRO CERO.
// El Palacio Nacional lo dibuja el módulo `palacionacional` (MAQ.PIEZAS.palacionacional: mismo volumen, mismas fachadas,
// su acera, la calle del frente y la franja de plaza con bancas y árboles); esta pieza le suma lo que pide la escena:
// - LA PLAZA ENTERA ante la entrada (u: de la planta hacia la entrada, `rumbo`; v: a su izquierda): una explanada de losas
//   grandes con fajas de piedra en cuadrícula, árboles, farolas y bancas en el borde (el centro libre), y del otro lado y a
//   los lados calles de asfalto con su acera. Sin fuente, sin estanque, sin ventas ni palomas (no verificados).
// - LA PLACA DEL KM 0 en el suelo del ingreso: disco de metal biselado con su anillo de piedra, SIN texto; `estrella`
//   (opcional verificado) graba una estrella de ocho puntas torcida 6° respecto de la cuadrícula.
// - LA GENTE (puro de t): cruza la plaza caminando de un borde a otro y va y viene entre la plaza y la entrada.
// - LAS SALIDAS (`salidas_desde`, `salidas_dur`): la placa destella, un anillo sale de ella por la plaza y las calles del
//   mundo (las resuelve palaciokmcero.py, con su distancia a la placa en cada punto) se encienden en el acento de adentro
//   hacia fuera, en círculo: ninguna ruta, ningún lado cardinal. Después quedan quietas, encendidas.
// De noche (ctx.ES.noche): farolas con su charco de luz y la placa con un brillo tenue. Sin colores escritos.
// - LO QUE CUBRE EL PISO (`suelo_pieza`: una `pila` sobre la plaza; b3): la gente camina DENTRO de ella, con los pies hasta
//   `hundir_m` bajo su cara de arriba (lee MAQ.PILA.pilas[id] en cada cuadro: su cima con la fracción de este cuadro, que
//   `crecer` fija antes de los `en`); `paso` «caminar_alto»: más lenta y con un vaivén vertical corto (puro de t).
(function (MAQ) {
  // las medidas del palacio y de su entorno son las de `palacionacional` (MAQ.PALACIONACIONAL, m475): se toman al armar
  // (el orden de carga de los módulos no importa)
  let DU, DV, H0, AC, CA, AE, PZ, AR, CR, VX, UA, UC, UE, UP, PLACA_U;
  const medidas = () => { ({ DU, DV, H0, AC, CA, AE, PZ, AR, CR, VX, UA, UC, UE, UP } = MAQ.PALACIONACIONAL); PLACA_U = DU + 2.9; };
  const suav = (x) => x * x * (3 - 2 * x);
  const FRAG_SALIDA = `uniform vec3 cColor, cCabeza; uniform float uAlfa, uFrente, uLargo, uCabeza; varying float vLado, vS;
    void main(){
      float d = uFrente - vS;
      float on = smoothstep(-10.0, 4.0, d);
      float lejos = 1.0 - 0.55 * smoothstep(0.0, uLargo, vS);
      float borde = 1.0 - smoothstep(uLargo * 0.86, uLargo * 1.03, vS);
      float cab = uCabeza * exp(-d * d / 1800.0);
      float a = uAlfa * on * lejos * borde * smoothstep(0.0, 0.55, 1.0 - abs(vLado));
      vec3 c = mix(cColor, cCabeza, clamp(cab, 0.0, 1.0));
      c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, clamp(a + 0.6 * cab * on * borde * uAlfa, 0.0, 1.0)); }`;

  MAQ.PIEZAS.palaciokmcero = {
    orden: 8,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, dia = !!ES.dia, TAU = 2 * Math.PI;
      const PAL = MAQ.PIEZAS.palacionacional;
      medidas();
      const c = new THREE.Color();
      const cLoseta = tonos.pavimento.clone().lerp(tonos.muro, 0.35).multiplyScalar(dia ? 0.95 : 1.05);
      const cBord = tonos.pavimento.clone().lerp(lin(COL.costa), 0.3).multiplyScalar(dia ? 1.0 : 1.15);
      const cAsf = tonos.asfalto.clone().multiplyScalar(dia ? 1.0 : 1.1);
      const cPlaza = tonos.pavimento.clone().lerp(lin(COL.costa), 0.18).multiplyScalar(dia ? 1.0 : 1.08);
      const cFaja = cPlaza.clone().lerp(lin(COL.tierra_media), 0.35).multiplyScalar(0.82);
      const cPintura = lin(COL.costa).lerp(tonos.pavimento, 0.25).multiplyScalar(dia ? 0.95 : 0.8);
      const cNegro = tonos.linea.clone().lerp(tonos.asfalto, 0.25).multiplyScalar(0.8);
      const cMadera = lin(COL.tierra_media).lerp(lin(COL.tierra_alta), 0.3).multiplyScalar(0.8);
      const cTierra = lin(COL.tierra_media).multiplyScalar(0.5);
      const cArbol = tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(dia ? 0.8 : 0.95);
      const cPiedra = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(dia ? 0.78 : 0.9);
      const cMetal = tonos.medio.clone().lerp(lin(COL.tierra_alta), 0.45).multiplyScalar(dia ? 0.85 : 1.0);
      const cLuz = lin(COL.luces || COL.luz), cAc = lin(COL.acento);
      const luma = (x) => 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b;
      const pisoClaro = luma(cPlaza) > 0.22;

      return piezas.map((p, np) => {
        // ---- el palacio: lo arma su propio módulo (sin su gente: la gente de esta escena camina por la plaza)
        const sub = PAL ? PAL.armar(ctx, [{ id: p.id, x: p.x, y: p.y, rumbo: p.rumbo, tamano: p.tamano, cristal: 0, cristal_desde: 0,
          cristal_dur: 1.2, aristas: 1, personas: 0, gente_tamano: 1, entorno: true, semilla: p.semilla }])[0] : null;

        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729 + 31, hz = (i, k) => hash(i + sem, k);
        const base0 = ctx.altura(p.x, p.y);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const E = (u, v, h) => { const [x, y] = W(u, v); return [x, base0 + h * M, -y]; };
        const UQ = UP + p.plaza_m, UF = UQ + CR, UG = UF + 4;
        // la explanada va de VL a VR (su ancho, corrido por `plaza_desvio_m`); sus calles laterales, de VL − CR a VL y de VR a VR + CR
        const VC = +p.plaza_desvio_m || 0, VA = (+p.plaza_ancho_m || 160) / 2, VL = VC - VA, VR = VC + VA;

        const cara = (acc, P, col, ref, f = 1) => {
          const [A, B, , D] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz) * f, q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        };
        const cj = (acc, a0, a1, b0, b1, c0, c1, col, op = {}) => {
          const C = E((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2);
          const caras = [
            [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]],
            [[a0, b1, c0], [a1, b1, c0], [a1, b1, c1], [a0, b1, c1]],
            [[a0, b0, c0], [a0, b1, c0], [a0, b1, c1], [a0, b0, c1]],
            [[a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [a1, b0, c1]],
          ];
          caras.forEach((q, k) => {
            const V = q.map((a) => E(a[0], a[1], a[2])), m = [0, 1, 2].map((j) => (V[0][j] + V[1][j] + V[2][j] + V[3][j]) / 4 - C[j]);
            cara(acc, V, k === 0 && op.tope ? op.tope : col, m, 1);
          });
        };
        const losa = (acc, u0, u1, v0, v1, h, cu, cv, col) => {
          const nu = Math.max(1, Math.round((u1 - u0) / cu)), nv = Math.max(1, Math.round((v1 - v0) / cv)), l = sombra(0, 1, 0);
          for (let i = 0, k = 0; i < nu; i++) for (let j = 0; j < nv; j++, k++) {
            const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, e = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
            const cc = col((a + b) / 2, (e + f) / 2, k, i, j), q = acc.pos.length / 3;
            for (const [uu, vv] of [[a, e], [b, e], [b, f], [a, f]]) { const P = E(uu, vv, h); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r * l, cc.g * l, cc.b * l); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const cono = (acc, u, v, h0, h1, r0, r1, seg, col, tapa, gir = 0) => {
          for (let i = 0; i < seg; i++) {
            const a0 = gir + TAU * i / seg, a1 = gir + TAU * (i + 1) / seg, am = (a0 + a1) / 2;
            const P = [E(u + r0 * Math.cos(a0), v + r0 * Math.sin(a0), h0), E(u + r0 * Math.cos(a1), v + r0 * Math.sin(a1), h0),
              E(u + r1 * Math.cos(a1), v + r1 * Math.sin(a1), h1), E(u + r1 * Math.cos(a0), v + r1 * Math.sin(a0), h1)];
            const O = E(u + Math.cos(am), v + Math.sin(am), (h0 + h1) / 2), C0 = E(u, v, (h0 + h1) / 2);
            cara(acc, P, col, [O[0] - C0[0], (r0 - r1) * M * 0.5, O[2] - C0[2]]);
            if (tapa) { const T0 = E(u, v, h1); cara(acc, [P[3], P[2], T0, T0], tapa, [0, 1, 0]); }
          }
        };
        const cil = (acc, u, v, h0, h1, rr, seg, col, tapa) => cono(acc, u, v, h0, h1, rr, rr, seg, col, tapa);
        const ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
        const bola = (acc, u, v, h, ru, rh, col, k) => {
          const P0 = E(u, v, h);
          for (let i = 0; i < ico.length; i += 9) {
            const vs = [];
            for (let j = 0; j < 9; j += 3) {
              const w = 1 + 0.14 * (hz(k * 131 + ((i + j) % 97), 5) - 0.5);
              const [x, y] = W(u + ico[i + j] * ru * w, v - ico[i + j + 2] * ru * w);
              vs.push([x, P0[1] + ico[i + j + 1] * rh * w * M, -y]);
            }
            const e1 = [vs[1][0] - vs[0][0], vs[1][1] - vs[0][1], vs[1][2] - vs[0][2]], e2 = [vs[2][0] - vs[0][0], vs[2][1] - vs[0][1], vs[2][2] - vs[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const cx = (vs[0][0] + vs[1][0] + vs[2][0]) / 3 - P0[0], cy = (vs[0][1] + vs[1][1] + vs[2][1]) / 3 - P0[1], cz = (vs[0][2] + vs[1][2] + vs[2][2]) / 3 - P0[2];
            if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const n = Math.hypot(nx, ny, nz) || 1, sb = sombra(nx / n, ny / n, nz / n);
            c.copy(col).multiplyScalar(sb * (0.86 + 0.24 * hz(k * 977 + i, 6)));
            const q = acc.pos.length / 3;
            for (const X of vs) { acc.pos.push(X[0], X[1], X[2]); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2);
          }
        };

        const suelo = malla.nueva(), mueble = malla.nueva(), focE = malla.nueva(), luzA = malla.nueva(), placa = malla.nueva();
        // ================= el suelo: la explanada, las fajas, las aceras y las calles alrededor de la plaza
        // la explanada: losas de 3 m en dos tonos apenas distintos; cada 18 m una faja de piedra (la cuadrícula de la plaza)
        losa(suelo, UP, UQ, VL, VR, H0, 3, 3, (u, v, k, i, j) => c.copy(cPlaza).multiplyScalar((i + j) % 2 ? 0.95 : 1.02).multiplyScalar(0.95 + 0.07 * hz(k, 11)).clone());
        for (let u = UP + 18; u < UQ - 4; u += 18) losa(suelo, u - 0.45, u + 0.45, VL, VR, H0 + 0.004, 0.9, 6, (uu, vv, k) => c.copy(cFaja).multiplyScalar(0.95 + 0.08 * hz(k, 12)).clone());
        for (let v = VC - 18 * Math.floor((VA - 6) / 18); v <= VR - 6; v += 18) losa(suelo, UP, UQ, v - 0.45, v + 0.45, H0 + 0.006, 6, 0.9, (uu, vv, k) => c.copy(cFaja).multiplyScalar(0.95 + 0.08 * hz(k + 50, 12)).clone());
        losa(suelo, UQ - 0.6, UQ, VL, VR, H0 + 0.008, 0.6, 4, () => cFaja.clone().multiplyScalar(0.85));
        for (const sg of [1, -1]) losa(suelo, UP, UQ, sg > 0 ? VR - 0.6 : VL, sg > 0 ? VR : VL + 0.6, H0 + 0.008, 4, 0.6, () => cFaja.clone().multiplyScalar(0.85));
        // las calles: del otro lado (UQ..UF) y a los lados (VX..VS), de asfalto con su línea; las aceras de afuera
        const asf = (u0, u1, v0, v1) => losa(suelo, u0, u1, v0, v1, 0.02, 2, 2, (u, v, k) => c.copy(cAsf).multiplyScalar(0.92 + 0.12 * hz(k, 10)).clone());
        asf(UQ, UF, VL - CR, VR + CR);
        for (const sg of [1, -1]) asf(UP, UQ, sg > 0 ? VR : VL - CR, sg > 0 ? VR + CR : VL);
        for (let v = VL - CR + 2; v < VR + CR - 3; v += 6) losa(suelo, UQ + CR / 2 - 0.08, UQ + CR / 2 + 0.08, v, v + 3, 0.03, 0.16, 3, () => cPintura);
        for (const sg of [1, -1]) for (let u = UP + 2; u < UQ - 3; u += 6) losa(suelo, u, u + 3, (sg > 0 ? VR + CR / 2 : VL - CR / 2) - 0.08, (sg > 0 ? VR + CR / 2 : VL - CR / 2) + 0.08, 0.03, 3, 0.16, () => cPintura);
        const loset = (u0, u1, v0, v1) => losa(suelo, u0, u1, v0, v1, H0, 1.2, 1.2,
          (u, v, k, i, j) => c.copy(cLoseta).multiplyScalar(0.9 + 0.1 * hz(i * 211 + j, 8) + ((i + j) % 2 ? 0.03 : -0.02)).clone());
        loset(UF, UG, VL - CR - 4, VR + CR + 4);
        for (const sg of [1, -1]) loset(UP, UF, sg > 0 ? VR + CR : VL - CR - 4, sg > 0 ? VR + CR + 4 : VL - CR);
        // los bordillos: el de la plaza (alrededor) y el de las aceras de afuera
        const bord = (u0, u1, v0, v1) => cj(mueble, u0, u1, v0, v1, 0, H0 + 0.01, cBord, { tope: cBord.clone().multiplyScalar(1.08) });
        bord(UQ - 0.22, UQ, VL, VR);
        for (const sg of [1, -1]) bord(UP, UQ, sg > 0 ? VR - 0.22 : VL, sg > 0 ? VR : VL + 0.22);
        bord(UF, UF + 0.22, VL - CR - 4, VR + CR + 4);
        for (const sg of [1, -1]) bord(UP, UF, sg > 0 ? VR + CR : VL - CR - 0.22, sg > 0 ? VR + CR + 0.22 : VL - CR);

        // ================= el muro de contención (m: la explanada va a nivel sobre un suelo con pendiente; el resolver
        // publica el relieve que la nivela): de ctx.suelo (el suelo que se ve) a la cota de la plaza, con su remate
        if ((+p.cota_dif || 0) > 0.1 && p.podio !== "terreno") {   // con podio «terreno» el suelo del mundo sube hasta la explanada (m475)
          const cMuro = cPiedra.clone().multiplyScalar(0.8), cRem = cPiedra.clone().multiplyScalar(1.05);
          const pie = (x, y) => Math.min(ctx.suelo ? ctx.suelo(x, y) : base0, ctx.sueloVisto ? ctx.sueloVisto(x, y) : base0) - 0.4;
          const rects = [[-DU - AR - CR, UP, -VX, VX], [UP, UG, VL - CR - 4, VR + CR + 4]];
          for (const [u0, u1, v0, v1] of rects) {
            const lados = [[[u0, v0], [u1, v0], [0, -1]], [[u1, v0], [u1, v1], [1, 0]], [[u1, v1], [u0, v1], [0, 1]], [[u0, v1], [u0, v0], [-1, 0]]];
            for (const [A, B2, nrm] of lados) {
              const L = Math.hypot(B2[0] - A[0], B2[1] - A[1]), n = Math.max(1, Math.ceil(L / 4));
              const ref = [nrm[0] * ux - nrm[1] * uy, 0, -(nrm[0] * uy + nrm[1] * ux)];
              for (let i = 0; i < n; i++) {
                const ua = A[0] + (B2[0] - A[0]) * i / n, va = A[1] + (B2[1] - A[1]) * i / n, ub = A[0] + (B2[0] - A[0]) * (i + 1) / n, vb = A[1] + (B2[1] - A[1]) * (i + 1) / n;
                const [xa, ya] = W(ua, va), [xb, yb] = W(ub, vb), ha = pie(xa, ya), hb = pie(xb, yb);
                if (ha > base0 - 0.05 && hb > base0 - 0.05) continue;
                const k = 0.9 + 0.12 * hz(i + 7 * u0, 33);
                cara(suelo, [[xa, ha, -ya], [xb, hb, -yb], [xb, base0 + H0 * M, -yb], [xa, base0 + H0 * M, -ya]], cMuro.clone().multiplyScalar(k), ref);
              }
            }
          }
        }

        // ================= el borde de la plaza: árboles, farolas y bancas (el centro, libre para la gente)
        const farolas = [], bancas = [], arboles = [];
        let ka = 0;
        for (let v = VL + 8; v <= VR - 7; v += 16, ka++) { arboles.push([UQ - 6 + 1.2 * (hz(ka, 13) - 0.5), v + 2 * (hz(ka, 14) - 0.5), ka]); if (v + 8 < VR - 2) farolas.push([UQ - 1.2, v + 8]); }
        for (const sg of [1, -1]) for (let u = UP + 6; u <= UQ - 12; u += 16, ka++) {
          const vb = sg > 0 ? VR : VL;
          arboles.push([u + 2 * (hz(ka, 13) - 0.5), vb - sg * 6 + 1.2 * (hz(ka, 14) - 0.5), ka]);
          farolas.push([u + 8, vb - sg * 1.2]);
          bancas.push([u + 8, vb - sg * 4.2, sg]);
        }
        const farola = ([u, v]) => {
          cono(mueble, u, v, H0, H0 + 0.6, 0.16, 0.11, 12, cNegro, null);
          cil(mueble, u, v, H0 + 0.6, H0 + 4.6, 0.07, 10, cNegro, null);
          cj(mueble, u - 0.05, u + 0.05, v - 0.05, v + 0.05, H0 + 4.6, H0 + 4.75, cNegro);
          cono(mueble, u, v, H0 + 4.75, H0 + 5.35, 0.2, 0.26, 12, noche ? cLuz.clone().multiplyScalar(0.9) : cNegro.clone().lerp(lin(COL.costa), 0.4), null);
          cono(mueble, u, v, H0 + 5.35, H0 + 5.6, 0.3, 0.05, 12, cNegro, cNegro);
          cil(focE, u, v, H0 + 4.8, H0 + 5.3, 0.15, 12, noche ? cLuz : cNegro.clone().lerp(lin(COL.costa), 0.5), null);
        };
        // una banca a lo largo de u, el respaldo hacia el borde (sg) y el asiento mirando a la plaza
        const banca = ([u, v, sg], k) => {
          const col = cMadera.clone().multiplyScalar(0.9 + 0.15 * hz(k, 15));
          for (let j = 0; j < 4; j++) { const b = v - sg * (0.25 - j * 0.13); cj(mueble, u - 0.95, u + 0.95, Math.min(b, b + sg * 0.1), Math.max(b, b + sg * 0.1), H0 + 0.42, H0 + 0.46, col); }
          for (let j = 0; j < 3; j++) { const b = v + sg * 0.3; cj(mueble, u - 0.95, u + 0.95, b - 0.03, b + 0.03, H0 + 0.55 + j * 0.14, H0 + 0.65 + j * 0.14, col); }
          for (const uu of [-0.8, 0.8]) { cj(mueble, u + uu - 0.04, u + uu + 0.04, v - 0.28, v + 0.3, H0, H0 + 0.42, cNegro); cj(mueble, u + uu - 0.04, u + uu + 0.04, v + sg * 0.28 - 0.035, v + sg * 0.28 + 0.035, H0 + 0.42, H0 + 0.95, cNegro); }
        };
        const arbol = ([u, v, k]) => {
          cj(mueble, u - 0.8, u + 0.8, v - 0.8, v + 0.8, H0 - 0.02, H0 + 0.08, cBord, { tope: cBord.clone().multiplyScalar(0.95) });
          cj(mueble, u - 0.68, u + 0.68, v - 0.68, v + 0.68, H0 + 0.08, H0 + 0.09, cTierra);
          cono(mueble, u, v, H0, 3.4, 0.22, 0.14, 10, lin(COL.tierra_media).multiplyScalar(0.55), null);
          const n = 5 + Math.floor(2 * hz(k, 16));
          for (let j = 0; j < n; j++) bola(mueble, u + 1.2 * Math.cos(j * 1.3 + k), v + 1.2 * Math.sin(j * 1.3 + k), 4.7 + 0.9 * hz(k * 7 + j, 17), 1.8 + 0.5 * hz(k * 7 + j, 18), 1.35 + 0.35 * hz(k * 7 + j, 19), cArbol.clone().multiplyScalar(0.78 + 0.32 * hz(k * 7 + j, 20)), 900 + k * 7 + j);
        };
        farolas.forEach(farola); bancas.forEach(banca); arboles.forEach(arbol);
        // las farolas de la acera de afuera, del otro lado de la calle
        for (let v = VL - CR; v <= VR + CR; v += 20) farola([UF + 0.8, v]);

        // ================= la placa del km 0 (sin texto): anillo de piedra, disco de metal biselado y, si va, la estrella
        if (p.placa_km0) {
          const pu = PLACA_U, pv = 0;
          cil(mueble, pu, pv, H0 - 0.02, H0 + 0.035, 1.3, 24, cPiedra, cPiedra.clone().multiplyScalar(1.08));
          cono(placa, pu, pv, H0 + 0.035, H0 + 0.07, 0.9, 0.8, 24, cMetal, cMetal.clone().multiplyScalar(1.12));
          cil(placa, pu, pv, H0 + 0.07, H0 + 0.075, 0.62, 24, cMetal.clone().multiplyScalar(0.78), null);
          cono(placa, pu, pv, H0 + 0.07, H0 + 0.09, 0.2, 0.14, 16, cMetal.clone().multiplyScalar(1.2), cMetal.clone().multiplyScalar(1.25));
          if (p.estrella) {
            const g = 6 * Math.PI / 180, h = H0 + 0.078, l = sombra(0, 1, 0), cE = cMetal.clone().lerp(lin(COL.costa), 0.35).multiplyScalar(1.15);
            for (let i = 0; i < 8; i++) {
              const a = g + TAU * i / 8, b0 = a - TAU / 16, b1 = a + TAU / 16, R = i % 2 ? 0.48 : 0.6, rr = 0.16;
              const q = placa.pos.length / 3;
              for (const [uu, vv] of [[pu, pv], [pu + rr * Math.cos(b0), pv + rr * Math.sin(b0)], [pu + R * Math.cos(a), pv + R * Math.sin(a)], [pu + rr * Math.cos(b1), pv + rr * Math.sin(b1)]]) {
                const P = E(uu, vv, h); placa.pos.push(P[0], P[1], P[2]); placa.col.push(cE.r * l, cE.g * l, cE.b * l);
              }
              placa.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
        }

        // ================= la luz de noche: charcos bajo las farolas y un halo tenue en la placa
        const charco = (u, v, rr, col, h = H0 + 0.008) => {
          const n = 20, q = luzA.pos.length / 3, A = [[0, 1], [0.45, 0.55], [1, 0]];
          luzA.pos.push(...E(u, v, h)); luzA.col.push(col.r, col.g, col.b);
          for (const [f, a] of A.slice(1)) for (let i = 0; i < n; i++) { const t0 = TAU * i / n; luzA.pos.push(...E(u + rr * f * Math.cos(t0), v + rr * f * Math.sin(t0), h)); luzA.col.push(col.r * a, col.g * a, col.b * a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; luzA.idx.push(q, q + 1 + i, q + 1 + j);
            luzA.idx.push(q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        };
        if (noche) for (const [u, v] of farolas) charco(u, v, 6, cLuz.clone().multiplyScalar(0.13));
        // el halo de la placa (aditivo): vive siempre; su brillo lo pone `en` (la noche y el destello de las salidas)
        const halo = malla.nueva();
        if (p.placa_km0) {
          const n = 24, q = 0, A = [[0.0, 1], [0.5, 0.5], [1, 0]], h = H0 + 0.1, RH = 4.2;
          halo.pos.push(...E(PLACA_U, 0, h)); halo.col.push(cAc.r, cAc.g, cAc.b);
          for (const [f, a] of A.slice(1)) for (let i = 0; i < n; i++) { const t0 = TAU * i / n; halo.pos.push(...E(PLACA_U + RH * f * Math.cos(t0), RH * f * Math.sin(t0), h)); halo.col.push(cAc.r * a, cAc.g * a, cAc.b * a); }
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; halo.idx.push(q, q + 1 + i, q + 1 + j);
            halo.idx.push(q + 1 + i, q + 1 + n + i, q + 1 + n + j, q + 1 + i, q + 1 + n + j, q + 1 + j); }
        }

        // ================= las mallas
        const poner = (acc, mat, orden) => { const m = new THREE.Mesh(malla.geometria(acc), mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m; };
        const matSuelo = malla.material({ desfase: 2, textura: ctx.CFG.textura || 0 }), matMue = malla.material();
        poner(suelo, matSuelo, 2); poner(mueble, matMue, 5);
        const matFocE = malla.material(); if (focE.pos.length) poner(focE, matFocE, 5); matFocE.uniforms.uBrillo.value = noche ? 1.8 : 1.0;
        if (luzA.pos.length) poner(luzA, malla.material({ aditivo: true, desfase: 4 }), 4);
        const matPlaca = malla.material({ desfase: 3 }); if (placa.pos.length) poner(placa, matPlaca, 5);
        matPlaca.uniforms.cTinte.value.copy(cAc);
        let matHalo = null;
        if (halo.pos.length) { matHalo = malla.material({ aditivo: true, desfase: 5 }); poner(halo, matHalo, 6); matHalo.uniforms.uAlfa.value = 0; }

        // ================= las salidas: un anillo que sale de la placa por la plaza y las calles que se encienden
        const salidas = p.salidas || [], hay = p.salidas_desde !== null && p.salidas_desde !== undefined && salidas.length > 0;
        const cSal = cAc.clone(), cCab = cAc.clone().lerp(lin(COL.costa), 0.55).multiplyScalar(1.25);
        let lineas = [], anillo = null, RPLZ = 0;
        if (hay) {
          if (p.salidas_genericas) {      // un esquema sin calles: el damero genérico se dibuja como calles
            const accG = malla.nueva();
            for (const run of salidas) malla.banda(accG, run.map((q) => [q[0], q[1]]), metros(9), 0.25, 12, tonos.calle || cAsf);
            malla.poner(accG, malla.material({ desfase: 1 }), 1);
          }
          const cad = [];
          for (const run of salidas) run.forEach((q, i) => cad.push([q[0], q[1], q[2], i === run.length - 1 ? 1 : 0]));
          const pts = ctx.pegar(cad, metros(6), metros(0.9));
          const geo = ctx.geoCinta(pts);
          for (const [ancho, alfa, orden] of [[13, 0.28, 7], [4.2, 1.0, 8]]) {
            const mat = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: ancho }, cColor: { value: cSal.clone() },
              cCabeza: { value: cCab.clone() }, uAlfa: { value: 0 }, uFrente: { value: 0 }, uLargo: { value: p.salidas_largo_m }, uCabeza: { value: 1 } },
            vertexShader: ctx.VERT_CINTA, fragmentShader: FRAG_SALIDA, transparent: true, depthWrite: false });
            const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
            ctx.registrarCinta(mat, ancho, alfa);
            lineas.push({ mat, alfa });
          }
          // el anillo de la plaza: una circunferencia de radio 1 que `en` escala (el radio sale de t)
          RPLZ = Math.hypot(UQ - PLACA_U, Math.max(-VL, VR)) + 4;
          const P0 = E(PLACA_U, 0, H0 + 0.12), ring = [];
          for (let i = 0; i <= 96; i++) { const a = TAU * i / 96; ring.push({ v: new THREE.Vector3(Math.cos(a) * M, 0, -Math.sin(a) * M), s: 0, salto: i === 96 }); }
          const matR = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uAncho: { value: 5 }, cColor: { value: cCab.clone() }, uAlfa: { value: 0 }, uRaya: { value: 0 } },
            vertexShader: ctx.VERT_CINTA, transparent: true, depthWrite: false,
            fragmentShader: `uniform vec3 cColor; uniform float uAlfa; varying float vLado, vS;
              void main(){ float a = uAlfa * smoothstep(0.0, 0.6, 1.0 - abs(vLado));
                vec3 c = mix(cColor * 12.92, 1.055 * pow(cColor, vec3(0.41666)) - 0.055, step(0.0031308, cColor)); gl_FragColor = vec4(c, a); }` });
          const mR = new THREE.Mesh(ctx.geoCinta(ring), matR); mR.position.set(P0[0], P0[1], P0[2]); mR.frustumCulled = false; mR.renderOrder = 7; scene.add(mR);
          ctx.registrarCinta(matR, 5, 1);
          anillo = { mat: matR, mesh: mR };
        }

        // ================= la gente: cruza la plaza (de borde a borde) y va y viene por el pasillo de la entrada
        const NPER = clamp(p.personas | 0, 0, 40), NPAS = Math.round(NPER * 0.2), alto = p.paso === "caminar_alto";
        const camisas = [tonos.mal.clone().multiplyScalar(0.9), lin(COL.mar).multiplyScalar(0.8), tonos.bien.clone().multiplyScalar(0.8),
          lin(COL.costa).multiplyScalar(0.85), tonos.medio.clone().multiplyScalar(0.9), lin(COL.tierra_media).multiplyScalar(0.85), tonos.secundario.clone()]
          .map((x) => (pisoClaro ? x.multiplyScalar(0.55) : x.lerp(lin(COL.costa), 0.25).multiplyScalar(1.3)));
        const KG = K * clamp(+p.gente_tamano || 2, 1, 3);
        // la zona libre del centro de la plaza (lejos de árboles, bancas y farolas del borde)
        const A0 = UP + 2.5, A1 = UQ - 10, B0 = VL + 9.5, B1 = VR - 9.5;
        const borde = (e, f) => (e === 0 ? [A0, B0 + (B1 - B0) * f] : e === 1 ? [A1, B0 + (B1 - B0) * f] : e === 2 ? [A0 + (A1 - A0) * f, B0] : [A0 + (A1 - A0) * f, B1]);
        const gente = [];
        for (let i = 0; i < NPER; i++) {
          const vel = (alto ? 0.55 + 0.25 * hz(i, 21) : 1.0 + 0.5 * hz(i, 21));
          if (i < NPAS) {        // el pasillo: de la plaza a las gradas (carril de ida) o de vuelta, por un lado de la placa
            const ida = i % 2 === 0, lado = (Math.floor(i / 2) % 2 ? 1 : -1) * (2.0 + 0.5 * hz(i, 22));
            const a = [UP + 4, lado], b = [DU + 2.4, lado];
            const [P, Q] = ida ? [a, b] : [b, a];
            const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
            gente.push({ P, Q, L, vel, per: L / vel + 2 + 3 * hz(i, 23), f0: hz(i, 24) });
          } else {               // los que cruzan: de un borde a otro distinto
            const e0 = Math.floor(hz(i, 25) * 4) % 4, e1 = (e0 + 1 + Math.floor(hz(i, 26) * 3)) % 4;
            const P = borde(e0, 0.08 + 0.84 * hz(i, 27)), Q = borde(e1, 0.08 + 0.84 * hz(i, 28));
            const L = Math.max(8, Math.hypot(Q[0] - P[0], Q[1] - P[1]));
            gente.push({ P, Q, L, vel, per: L / vel + 1.5 + 2.5 * hz(i, 29), f0: hz(i, 30) });
          }
        }
        const flP = NPER ? ctx.flota("persona", NPER, { tamano: KG, lev: H0 * K, orden: 6, semilla: (p.semilla * 13 + np * 7) % 991,
          color: (i) => camisas[(i + Math.floor(hz(1, 31) * camisas.length)) % camisas.length], pose: "caminar" }) : null;

        return { id: p.id, sub, W, ux, uy, gente, flP, suelo: p.suelo_pieza || null, hundir: clamp(+p.hundir_m || 0, 0, 0.5),
          alto, KG, levP: H0 * K, Mu: metros(1), matPlaca, matHalo, noche, lineas, anillo, RPLZ, M,
          mats: [matSuelo, matMue], desde: hay ? +p.salidas_desde : null, dur: Math.max(0.3, +p.salidas_dur || 4), largo: +p.salidas_largo_m || 700 };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      const PAL = MAQ.PIEZAS.palacionacional;
      for (const s of lista) {
        if (PAL && s.sub) PAL.en(t, [s.sub], ctx);
        const b = ctx.cuadro.brillo[s.id], kr = b ? clamp((b - 1) / 0.9, 0, 1) : 0;
        for (const m of s.mats) m.uniforms.uBrillo.value = 1;
        // las salidas: el frente avanza desde la placa (0 m) hasta pasar `largo`; la placa destella al empezar
        let f = 0, flash = 0;
        if (s.desde !== null) {
          f = clamp((t - s.desde) / s.dur, 0, 1);
          flash = t >= s.desde ? Math.exp(-Math.pow((t - s.desde - 0.25) / 0.45, 2)) : 0;
          const r = (s.largo * 1.06) * (1 - Math.pow(1 - f, 1.6));      // un poco más rápido al salir, sin frenar en seco
          const on = t >= s.desde ? 1 : 0, quieto = f >= 1 ? 0 : 1;
          for (const L of s.lineas) {
            L.mat.uniforms.uFrente.value = r;
            L.mat.uniforms.uAlfa.value = on * L.alfa * (0.85 + 0.15 * kr);
            L.mat.uniforms.uCabeza.value = quieto;
          }
          if (s.anillo) {
            const rr = Math.max(0.5, r);   // metros (la malla tiene radio 1 m × tamano)
            s.anillo.mesh.scale.set(rr, 1, rr);
            s.anillo.mat.uniforms.uAlfa.value = on * clamp(1 - rr / s.RPLZ, 0, 1) * 0.95;
          }
        }
        const baseP = s.noche ? 0.35 : 0, kP = Math.max(baseP, flash, 0.55 * f * (f < 1 ? 1 : 0.7), kr);
        s.matPlaca.uniforms.uBrillo.value = 1 + 0.9 * kP;
        s.matPlaca.uniforms.uTinte.value = 0.65 * Math.max(flash, kr, s.desde !== null && t >= s.desde ? 0.5 : 0);
        if (s.matHalo) s.matHalo.uniforms.uAlfa.value = clamp(0.25 * baseP + 0.9 * flash + 0.35 * kr + (s.desde !== null && t >= s.desde ? 0.25 : 0), 0, 1);
        // la gente: posición = función de t (sin estado): cada uno recorre su tramo, se desvanece en los extremos y vuelve
        if (s.flP) {
          const pila = s.suelo && MAQ.PILA && MAQ.PILA.pilas ? MAQ.PILA.pilas[s.suelo] || null : null;
          s.gente.forEach((g, i) => {
            const tt = ((t + g.f0 * g.per) % g.per + g.per) % g.per, d = Math.min(g.L, tt * g.vel);
            const fuera = tt * g.vel > g.L;
            const kk = fuera ? 0 : clamp(d / 1.5, 0, 1) * clamp((g.L - d) / 1.5, 0, 1);
            const du = (g.Q[0] - g.P[0]) / g.L, dv = (g.Q[1] - g.P[1]) / g.L;
            const [x, y] = s.W(g.P[0] + du * d, g.P[1] + dv * d);
            // lo que cubre el piso: cuánto queda la cara de arriba de la pila sobre la plaza aquí (m reales) y los pies,
            // `hundir` metros por debajo de ella (nunca bajo la plaza)
            let sube = 0;
            if (pila) {
              const piso = ctx.altura(x, y) + s.levP * s.Mu;
              const capa = Math.min(pila.f * pila.alto_m, Math.max(0, (pila.cima ? pila.cima(pila.f) - piso : pila.f * pila.alto_m * pila.M) / pila.M));
              sube = Math.max(0, capa - s.hundir);
            }
            // paso alto: un vaivén corto (sube al cruzar la pierna), con su propio periodo por persona
            if (s.alto && kk > 0) sube += 0.035 * s.KG * Math.abs(Math.sin(Math.PI * (t / (0.95 + 0.2 * ctx.hash(i, 41)) + ctx.hash(i, 42))));
            s.flP.poner(i, x, y, du * s.ux - dv * s.uy, du * s.uy + dv * s.ux, kk, 0, g.vel, sube ? { lev: sube } : null);
          });
          s.flP.listo();
        }
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
