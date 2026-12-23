// Objeto «convento1541» (ficha: convento1541.json): un convento de la aldea de 1541, genérico y sin rótulo, en METROS
// (x adelante = hacia donde mira la fachada, y arriba, z a su derecha; el origen en el suelo, al centro del conjunto).
// - LA IGLESIA: nave sencilla de adobe (22 × 9 m, muros de 5.2 m) con zócalo, contrafuertes, puerta y ventanitas altas,
//   y techo de PAJA a dos aguas con alero, hiladas y caballete; sin torre, sin espadaña, sin teja.
// - EL PATIO delante de la fachada: piso de tierra apisonada, cercado de CAÑA (postes, dos travesaños y las cañas en pie)
//   con su entrada, una cruz de madera sobre su peana, un fogón de piedras con su leña y unos árboles detrás de la nave.
// - LOS RANCHOS alrededor del patio: de bajareque con techo de paja, redondos (cónico) o largos (a cuatro aguas).
// La VARIANTE del conjunto (qué ranchos y qué extras) va en la POSE del actor: «dominicos», «mercedarios» o «franciscanos»
//   (sin pose, una por la semilla); el actor no le pasa `variante` a la pose (solo al color), así que `variante` del actor
//   elige el tono del adobe de la nave (0 adobe crudo, 1 encalado, 2 adobe rojizo). Ningún rasgo afirma una orden real.
// Con vida: el humo del fogón sube en borlas que crecen y se deshacen (puro de t) y el fuego tiembla; de noche (ES.noche)
//   la puerta, las ventanas de la nave, las puertas de los ranchos y el fuego se encienden (partes con `luz`).
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const h01 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // azar fijo de la geometría
  // la nave: de x = NX0 (ábside) a NX1 (fachada), ancho 2·NW, muros de NH
  const NX0 = -22.5, NX1 = -1.5, NW = 4.5, NH = 5.2, PEND = 0.72;
  // el patio: de x = NX1 a PX1, de z = −PZ a PZ; entrada en PX1, |z| < 2
  const PX1 = 21.5, PZ = 13;
  const FOG = [9.5, 0, 4.5];        // el fogón (x, y, z)
  const NH_ = 6;                    // borlas de humo
  // los sitios de los ranchos: [x, z, giro, forma (0 redondo · 1 largo)]
  const RAN = [[16.5, -9.2, 0.2, 0], [16.5, 9.0, -0.3, 0], [4.0, -9.6, 0.0, 1], [4.5, 9.6, Math.PI, 1], [-8.0, -10.2, 0.1, 0]];
  // qué ranchos y extras lleva cada variante
  const VAR = {
    dominicos: { r: [0, 1, 2], cruz: 1, portal: 0, pila: 0 },
    mercedarios: { r: [2, 3], cruz: 1, portal: 1, pila: 0 },
    franciscanos: { r: [0, 3, 4], cruz: 1, portal: 0, pila: 1 },
  };
  const NOMBRES = Object.keys(VAR);
  const GR = { cruz: { pivote: [0, 0, 0] }, portal: { pivote: [0, 0, 0] }, pila: { pivote: [0, 0, 0] }, fuego: { pivote: [FOG[0], 0.3, FOG[2]] } };
  RAN.forEach((_, k) => { GR["r" + k] = { pivote: [0, 0, 0] }; });
  for (let k = 0; k < NH_; k++) GR["h" + k] = { pivote: [FOG[0], 1.4, FOG[2]] };

  // un techo de paja a dos aguas sobre un rectángulo l (en x) × 2w (en z), muros de alto h, centrado en (cx, cz)
  function dosAguas(T, P, cx, cz, l, w, h, ov, cPaja) {
    const tp = Math.tan(PEND), run = w + ov, slope = run / Math.cos(PEND), rise = run * tp, L = l + 2 * ov, th = 0.42;
    [1, -1].forEach((sg) => {
      P.push({ geo: new T.BoxGeometry(L, th, slope).rotateX(sg * PEND).translate(cx, h + w * tp - rise / 2 + th * 0.6, cz + sg * run / 2), color: cPaja });
      // las hiladas: tres franjas algo más oscuras a lo largo de la pendiente, y el fleco del alero
      for (let m = 1; m <= 3; m++) {
        const f = m / 4, zz = cz + sg * run * f, yy = h + w * tp - rise * f + th * 0.95;
        P.push({ geo: new T.BoxGeometry(L + 0.04, 0.12, 0.22).rotateX(sg * PEND).translate(cx, yy, zz), color: cPaja.clone().multiplyScalar(0.78) });
      }
      P.push({ geo: new T.BoxGeometry(L + 0.1, 0.32, 0.3).translate(cx, h + w * tp - rise + 0.05, cz + sg * (run - 0.05)), color: cPaja.clone().multiplyScalar(0.7) });
    });
    P.push({ geo: new T.CylinderGeometry(0.3, 0.3, L + 0.2, 10).rotateZ(Math.PI / 2).translate(cx, h + w * tp + 0.45, cz), color: cPaja.clone().multiplyScalar(0.72) });   // el caballete
    return h + w * tp;
  }
  // el hastial (triángulo de muro) de una nave de ancho 2w sobre su muro de alto h, en x = xs
  function hastial(T, w, h, xs, grueso) {
    const s = new T.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(0, w * Math.tan(PEND)); s.lineTo(-w, 0);
    return new T.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false }).translate(0, 0, -grueso / 2).rotateY(Math.PI / 2).translate(xs, h, 0);
  }
  // un rancho: k = su sitio
  function rancho(T, k, c) {
    const [x, z, g, forma] = RAN[k], P = [], v = 0.92 + 0.14 * h01(k, 3);
    const pon = (geo) => geo.rotateY(g).translate(x, 0, z);
    if (forma === 0) {
      const r = 2.5 + 0.4 * h01(k, 5), hm = 2.1 + 0.2 * h01(k, 6);
      P.push({ geo: pon(new T.CylinderGeometry(r + 0.12, r + 0.12, 0.35, 16).translate(0, 0.17, 0)), color: c.zocalo });
      P.push({ geo: pon(new T.CylinderGeometry(r, r, hm, 16).translate(0, hm / 2, 0)), color: c.bajareque.clone().multiplyScalar(v) });
      for (let m = 0; m < 8; m++) {   // los horcones del bajareque, que asoman
        const a = (m / 8) * 2 * Math.PI + 0.2;
        P.push({ geo: pon(new T.CylinderGeometry(0.09, 0.1, hm, 5).translate(Math.cos(a) * (r + 0.04), hm / 2, Math.sin(a) * (r + 0.04))), color: c.madera });
      }
      const rr = r + 0.9, hr = 3.0 + 0.4 * h01(k, 7);
      P.push({ geo: pon(new T.ConeGeometry(rr, hr, 16, 1, true).translate(0, hm + hr / 2 - 0.15, 0)), color: c.paja.clone().multiplyScalar(v) });
      P.push({ geo: pon(new T.CylinderGeometry(rr * 0.66, rr, 0.18, 16, 1, true).translate(0, hm + 0.5, 0)), color: c.paja.clone().multiplyScalar(0.76) });   // una hilada
      P.push({ geo: pon(new T.CylinderGeometry(rr, rr + 0.05, 0.3, 16, 1, true).translate(0, hm - 0.12, 0)), color: c.paja.clone().multiplyScalar(0.68) });   // el fleco
      P.push({ geo: pon(new T.ConeGeometry(0.45, 0.8, 8).translate(0, hm + hr - 0.1, 0)), color: c.paja.clone().multiplyScalar(0.7) });   // el remate
      P.push({ geo: pon(B(T, 0.14, 1.75, 1.0, r - 0.02, 0.15, 0)), color: c.puerta, luz: c.luz });
    } else {
      const lx = 6.2 + 0.8 * h01(k, 8), lz = 4.2, hm = 2.3;
      P.push({ geo: pon(B(T, lx + 0.25, 0.35, lz + 0.25, 0, 0, 0)), color: c.zocalo });
      P.push({ geo: pon(B(T, lx, hm, lz, 0, 0, 0)), color: c.bajareque.clone().multiplyScalar(v) });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => P.push({ geo: pon(B(T, 0.2, hm, 0.2, a * lx / 2, 0, b * lz / 2)), color: c.madera }));
      const s = 1 / Math.SQRT1_2, hr = 2.6;
      P.push({ geo: pon(new T.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4).scale(s * (lx / 2 + 0.9), hr, s * (lz / 2 + 0.9)).translate(0, hm + hr / 2 - 0.1, 0)), color: c.paja.clone().multiplyScalar(v) });
      P.push({ geo: pon(B(T, lx + 1.7, 0.26, lz + 1.7, 0, hm - 0.2, 0)), color: c.paja.clone().multiplyScalar(0.68) });   // el alero
      P.push({ geo: pon(B(T, 1.0, 1.8, 0.14, 0, 0.15, lz / 2 + 0.02)), color: c.puerta, luz: c.luz });   // la puerta, en la cara larga (+z local)
      P.push({ geo: pon(B(T, 1.2, 0.5, 0.5, -lx / 2 + 1.0, 0, lz / 2 + 0.5)), color: c.madera.clone().multiplyScalar(0.85) });   // un banco de leña
    }
    return P;
  }
  // un tramo de cerco de caña de (x0, z0) a (x1, z1)
  function cerco(T, P, x0, z0, x1, z1, k, c) {
    const L = Math.hypot(x1 - x0, z1 - z0), a = -Math.atan2(z1 - z0, x1 - x0), np = Math.max(1, Math.round(L / 2.6)), nc = Math.round(L / 0.3);
    const en = (f, y, geo) => geo.rotateY(a).translate(x0 + (x1 - x0) * f, y, z0 + (z1 - z0) * f);
    for (let m = 0; m <= np; m++) P.push({ geo: en(m / np, 0, B(T, 0.16, 2.1, 0.16, 0, -0.1, 0)), color: c.madera });
    [0.55, 1.5].forEach((y) => P.push({ geo: en(0.5, y, new T.BoxGeometry(L, 0.08, 0.08)), color: c.madera.clone().multiplyScalar(1.1) }));
    for (let m = 0; m < nc; m++) {
      const f = (m + 0.5) / nc, hh = 1.55 + 0.4 * h01(k * 31 + m, 9), lean = (h01(m, k + 11) - 0.5) * 0.08;
      P.push({ geo: en(f, 0, new T.CylinderGeometry(0.045, 0.05, hh, 4).translate(0, hh / 2, 0.07).rotateX(lean)), color: c.cana.clone().multiplyScalar(0.88 + 0.22 * h01(m, k + 13)) });
    }
  }
  const nombre = (est) => { const q = est && est.pose; const n = q && typeof q === "object" ? q.nombre : q; return typeof n === "string" && VAR[n] ? n : null; };

  MAQ.OBJETOS.convento1541 = {
    medidas: { largo_m: 46.0, ancho_m: 28.0, alto_m: 9.4 },
    // el tono del adobe de la nave (variante del actor): 0 adobe crudo, 1 encalado, 2 adobe rojizo
    variantes(ctx) {
      const { tonos, lin, COL } = ctx, adobe = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.38).lerp(tonos.arena, 0.15);
      return [adobe, tonos.muro.clone().lerp(tonos.arena, 0.12).multiplyScalar(1.08), adobe.clone().lerp(tonos.techo, 0.35)];
    },
    grupos: GR,
    pose(t, i, ctx, est) {
      const n = nombre(est) || NOMBRES[Math.floor(ctx.hash(i, 77) * 3) % 3], V = VAR[n], G = {};
      RAN.forEach((_, k) => { G["r" + k] = [0, 0, 0, 0, 0, 0, V.r.indexOf(k) >= 0 ? 1 : 0]; });
      G.cruz = [0, 0, 0, 0, 0, 0, V.cruz]; G.portal = [0, 0, 0, 0, 0, 0, V.portal]; G.pila = [0, 0, 0, 0, 0, 0, V.pila];
      const ph = ctx.hash(i, 78);
      // el fuego tiembla: escala y brillo puros de t
      const tb = 0.86 + 0.1 * Math.sin(t * 9.1 + ph * 6) + 0.06 * Math.sin(t * 15.3 + 1.7);
      G.fuego = [0, 0, 0, 0, 0, 0, tb, 0.85 + 0.3 * (tb - 0.8)];
      // el humo: borlas que suben 9 m en 6 s, crecen y se deshacen arriba; derivan con un viento suave hacia −z
      for (let k = 0; k < NH_; k++) {
        const f = (((t / 6 + k / NH_ + ph) % 1) + 1) % 1, s = Math.sin(Math.PI * Math.min(1, f * 1.1)) * (0.45 + 0.9 * f);
        G["h" + k] = [0, f * 1.3, 0, f * f * 3.5 + 0.35 * Math.sin(t * 0.9 + k * 1.7), f * 8.0, -f * 4.5 + 0.3 * Math.sin(k * 2.3), Math.max(0, s)];
      }
      return G;
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, oscuro = !!ES.noche, P = [], blanco = new T.Color(1, 1, 1);
      const cTierra = lin(COL.tierra_media).lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 0.95 : 0.82);
      const cAdobe = tonos.muro.clone().lerp(lin(COL.tierra_media), 0.38).lerp(tonos.arena, 0.15);
      const c = {
        paja: lin(COL.tierra_alta).lerp(tonos.medio, 0.3).multiplyScalar(oscuro ? 0.92 : 0.86),
        bajareque: cAdobe.clone().lerp(cTierra, 0.4).multiplyScalar(0.9),
        zocalo: cTierra.clone().multiplyScalar(0.8),
        madera: tonos.linea.clone().lerp(tonos.techo, 0.45).multiplyScalar(oscuro ? 1.2 : 0.75),
        cana: lin(COL.tierra_alta).lerp(tonos.arena, 0.4).lerp(tonos.verde, 0.12).multiplyScalar(oscuro ? 1.0 : 0.95),
        puerta: oscuro ? lin(COL.luces).multiplyScalar(0.95) : tonos.linea.clone().lerp(tonos.techo, 0.3).multiplyScalar(0.45),
        luz: oscuro ? 1 : 0,
      };
      const cPiedra = tonos.linea.clone().lerp(tonos.muro, 0.55).multiplyScalar(oscuro ? 1.1 : 0.85);
      const cMonte = tonos.verde.clone().lerp(lin(COL.tierra_media), 0.3).multiplyScalar(oscuro ? 1.1 : 0.78);
      const g = (grupo, q) => q.forEach((p) => { p.grupo = grupo; P.push(p); });

      // ---- el suelo: el patio de tierra apisonada y el camino que sale de la entrada
      P.push({ geo: B(T, PX1 - NX1 + 1.0, 0.8, 2 * PZ + 1.0, (PX1 + NX1) / 2, -0.7, 0), color: cTierra });
      P.push({ geo: B(T, NX1 - NX0 + 5, 0.8, 2 * NW + 5, (NX0 + NX1) / 2, -0.72, 0), color: cTierra.clone().multiplyScalar(0.92) });
      P.push({ geo: B(T, 8.0, 0.8, 3.6, PX1 + 4.2, -0.74, 0), color: cTierra.clone().multiplyScalar(0.9) });

      // ---- la nave de adobe (las partes con `tinte`: el tono del adobe es la variante del actor)
      const L = NX1 - NX0, cx = (NX0 + NX1) / 2;
      P.push({ geo: B(T, L + 0.5, 0.75, 2 * NW + 0.5, cx, -0.2, 0), color: blanco.clone().multiplyScalar(0.78), tinte: true });     // el zócalo
      P.push({ geo: B(T, L, NH, 2 * NW, cx, 0, 0), color: blanco.clone(), tinte: true });
      P.push({ geo: hastial(T, NW, NH, NX1 - 0.3, 0.6), color: blanco.clone().multiplyScalar(0.97), tinte: true });
      P.push({ geo: hastial(T, NW, NH, NX0 + 0.3, 0.6), color: blanco.clone().multiplyScalar(0.94), tinte: true });
      [-1, 1].forEach((sg) => {
        for (let m = 0; m < 4; m++) {   // los contrafuertes
          const x = NX0 + 2.5 + m * 5.6;
          P.push({ geo: B(T, 1.2, NH - 0.6, 1.1, x, -0.2, sg * (NW + 0.5)), color: blanco.clone().multiplyScalar(0.9), tinte: true });
          P.push({ geo: new T.BoxGeometry(1.2, 0.9, 1.1).rotateX(sg * 0.6).translate(x, NH - 0.75, sg * (NW + 0.35)), color: blanco.clone().multiplyScalar(0.86), tinte: true });
        }
        for (let m = 0; m < 3; m++)    // las ventanitas altas, entre contrafuertes
          P.push({ geo: B(T, 0.9, 1.1, 0.12, NX0 + 5.3 + m * 5.6, 3.3, sg * (NW + 0.02)), color: c.puerta, luz: c.luz });
      });
      // la fachada: la puerta con su marco de madera y dintel, el escalón y un óculo
      P.push({ geo: B(T, 0.14, 3.0, 2.0, NX1 + 0.04, 0.0, 0), color: c.puerta, luz: c.luz });
      P.push({ geo: B(T, 0.25, 3.3, 0.25, NX1 + 0.1, 0, -1.15), color: c.madera }, { geo: B(T, 0.25, 3.3, 0.25, NX1 + 0.1, 0, 1.15), color: c.madera });
      P.push({ geo: B(T, 0.3, 0.3, 2.8, NX1 + 0.12, 3.05, 0), color: c.madera });
      P.push({ geo: B(T, 1.1, 0.22, 3.6, NX1 + 0.55, -0.05, 0), color: c.zocalo });
      P.push({ geo: new T.CylinderGeometry(0.5, 0.5, 0.14, 14).rotateZ(Math.PI / 2).translate(NX1 + 0.04, NH + 1.3, 0), color: c.puerta, luz: c.luz });
      // el techo de paja
      dosAguas(T, P, cx, 0, L, NW, NH, 1.0, c.paja);

      // ---- el cercado de caña del patio, con su entrada
      cerco(T, P, NX1, -NW, NX1, -PZ, 1, c); cerco(T, P, NX1, NW, NX1, PZ, 2, c);
      cerco(T, P, NX1, -PZ, PX1, -PZ, 3, c); cerco(T, P, NX1, PZ, PX1, PZ, 4, c);
      cerco(T, P, PX1, -PZ, PX1, -2.0, 5, c); cerco(T, P, PX1, 2.0, PX1, PZ, 6, c);
      [-2.0, 2.0].forEach((z) => P.push({ geo: B(T, 0.28, 2.9, 0.28, PX1, -0.1, z), color: c.madera }));   // los horcones de la entrada
      P.push({ geo: B(T, 0.26, 0.26, 4.6, PX1, 2.75, 0), color: c.madera });

      // ---- el fogón: piedras en anillo, leña, el fuego (tiembla) y el humo
      for (let m = 0; m < 7; m++) {
        const a = (m / 7) * 2 * Math.PI, r = 0.42 + 0.1 * h01(m, 41);
        P.push({ geo: new T.DodecahedronGeometry(r, 0).scale(1, 0.75, 1).translate(FOG[0] + Math.cos(a) * 1.0, r * 0.55, FOG[2] + Math.sin(a) * 1.0), color: cPiedra.clone().multiplyScalar(0.85 + 0.3 * h01(m, 42)) });
      }
      g("fuego", [
        { geo: new T.ConeGeometry(0.55, 1.2, 7).translate(FOG[0], 0.75, FOG[2]), color: tonos.mal.clone().lerp(lin(COL.luces), 0.35), luz: 1 },
        { geo: new T.ConeGeometry(0.3, 0.8, 6).translate(FOG[0] + 0.15, 0.6, FOG[2] - 0.1), color: lin(COL.luces).multiplyScalar(1.1), luz: 1 },
      ]);
      for (let m = 0; m < 6; m++)   // la leña junto al fogón
        P.push({ geo: new T.CylinderGeometry(0.11, 0.12, 2.0, 6).rotateZ(Math.PI / 2).rotateY(0.3).translate(FOG[0] + 2.6, 0.12 + 0.2 * Math.floor(m / 3), FOG[2] + 1.4 + (m % 3) * 0.24), color: c.madera.clone().multiplyScalar(1.15) });
      const cHumo = tonos.muro.clone().lerp(tonos.linea, 0.45).lerp(cTierra, 0.15).multiplyScalar(oscuro ? 0.6 : 0.92);
      for (let k = 0; k < NH_; k++) g("h" + k, [{ geo: new T.IcosahedronGeometry(0.5 + 0.12 * h01(k, 51), 1).scale(1.25, 0.8, 1.1).translate(FOG[0], 1.4, FOG[2]), color: cHumo.clone().multiplyScalar(0.92 + 0.15 * h01(k, 52)) }]);

      // ---- los árboles detrás de la nave y en una esquina del patio
      [[NX0 - 4, -9, 4.2], [NX0 - 2, 11.5, 3.6], [NX0 - 3.5, 4.5, 3.0], [PX1 - 3, -PZ - 4, 3.4]].forEach(([x, z, r], m) => {
        const hT = 2.4 + 0.6 * h01(m, 61);
        P.push({ geo: new T.CylinderGeometry(0.28, 0.4, hT + r * 0.5, 7).translate(x, (hT + r * 0.5) / 2, z), color: c.madera });
        P.push({ geo: new T.IcosahedronGeometry(r, 1).scale(1.1, 0.85, 1).translate(x, hT + r * 0.75, z), color: cMonte.clone().multiplyScalar(0.88 + 0.22 * h01(m, 62)) });
        P.push({ geo: new T.IcosahedronGeometry(r * 0.6, 1).translate(x + r * 0.5, hT + r * 1.2, z - r * 0.3), color: cMonte.clone().multiplyScalar(1.05) });
      });

      // ---- los ranchos (cada sitio, un grupo que la variante enciende)
      RAN.forEach((_, k) => g("r" + k, rancho(T, k, c)));

      // ---- los extras de cada variante
      g("cruz", [
        { geo: B(T, 1.8, 0.6, 1.8, 12.5, 0, -3.0), color: cPiedra },
        { geo: B(T, 1.2, 0.4, 1.2, 12.5, 0.6, -3.0), color: cPiedra.clone().multiplyScalar(1.08) },
        { geo: B(T, 0.28, 4.2, 0.28, 12.5, 1.0, -3.0), color: c.madera },
        { geo: B(T, 0.24, 0.24, 1.9, 12.5, 4.0, -3.0), color: c.madera },
      ]);
      g("portal", [   // un portal de horcones a lo largo del costado de la nave, con su tejadillo de paja
        ...[0, 1, 2, 3, 4].map((m) => ({ geo: B(T, 0.22, 2.7, 0.22, NX0 + 2.5 + m * 4.0, 0, NW + 3.1), color: c.madera })),
        { geo: new T.BoxGeometry(17.5, 0.3, 3.8).rotateX(0.32).translate(NX0 + 10.5, 3.15, NW + 1.9), color: c.paja.clone().multiplyScalar(0.92) },
        { geo: B(T, 16.6, 0.18, 0.2, NX0 + 10.5, 2.6, NW + 3.1), color: c.madera },
      ]);
      g("pila", [   // una pila redonda de piedra con su agua
        { geo: new T.CylinderGeometry(1.5, 1.65, 0.85, 16).translate(16.0, 0.42, -3.0), color: cPiedra },
        { geo: new T.CylinderGeometry(1.2, 1.2, 0.1, 16).translate(16.0, 0.82, -3.0), color: tonos.agua.clone().multiplyScalar(oscuro ? 0.8 : 1.0) },
      ]);
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
