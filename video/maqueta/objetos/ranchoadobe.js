// Objeto «ranchoadobe» (ficha: ranchoadobe.json): una CASA DE 1541 (la Ciudad Vieja de Almolonga): muros de adobe sobre un
// zócalo de piedra, hastiales de cañas, techo de paja a dos aguas (ocre claro, en tres capas con su cumbrera), puerta baja de
// tablas entreabierta y un ventanuco sin vidrio con barrotes de madera. Sin teja, sin vidrio, sin nada de hoy.
// Low-poly en METROS (x adelante = la fachada con la puerta, y arriba, z a su derecha; el origen en el suelo, al centro).
// Lo pone un ACTOR quieto (`lugar`, `rumbo` = hacia dónde mira la puerta, `variante` 0–3 = el tono del adobe).
// OBJETO ARTICULADO: lo que cambia de una casa a otra va en grupos que la pose enciende por la semilla del actor (su id) o por
// `pose_param.fase` (0–1): una ramada de horcones y paja en un costado, un cerco de cañas detrás, una troje de maíz en zancos;
// y el HUMO del fogón que se cuela por la paja junto a la cumbrera y sube en bocanadas (seek puro: función de t; ctx.hash).
// De noche (ES.noche): el resplandor del fogón en la puerta y el ventanuco (partes con `luz`).
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto.
(function (MAQ) {
  const NH = 4;                                                   // bocanadas de humo
  const grupos = { ramada: { pivote: [0, 0, 0] }, cerco: { pivote: [0, 0, 0] }, troje: { pivote: [0, 0, 0] } };
  for (let j = 0; j < NH; j++) grupos["humo" + j] = { pivote: [0, 0, 0] };
  const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const S = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  // medidas de la casa (m)
  const MX = 2.3, MZ = 3.6, HM = 2.7, GR = 0.42;                  // medio fondo, medio frente, alto del muro, grueso
  const OV = 0.7, PEN = 0.82, HR = HM + (MX + 0.1) * Math.tan(PEN);   // alero, pendiente (rad), alto de la cumbrera

  MAQ.OBJETOS.ranchoadobe = {
    medidas: { largo_m: 6.0, ancho_m: 8.6, alto_m: 5.8 },
    grupos,
    poses: ["quieta"],
    pose(t, i, ctx, est) {
      const o = (est && est.pose && typeof est.pose === "object") ? est.pose : {};
      const fa = typeof o.fase === "number" ? Math.floor(cl(o.fase) * 997) : 0;
      const h = (n) => ctx.hash(i * 7 + fa + 3, n);
      const P = {};
      // lo que tiene cada casa (al menos una cosa al lado: ninguna sale pelona)
      const r = h(1) < 0.55, c = h(2) < 0.6, tj = h(3) < 0.4 || (!r && !c);
      P.ramada = [0, 0, 0, 0, 0, 0, r ? 1 : 0];
      P.cerco = [0, 0, 0, 0, 0, 0, c ? 1 : 0];
      P.troje = [0, 0, 0, 0, 0, 0, tj ? 1 : 0];
      // el humo: bocanadas que salen de la paja cerca de la cumbrera, suben, se abren, derivan con el viento y se deshacen
      const per = 7 + 3 * h(4), viento = (h(5) - 0.5) * 1.2;
      for (let j = 0; j < NH; j++) {
        const u = ((((t + h(6) * per) / per + j / NH) % 1) + 1) % 1;
        const tam = (0.18 + 0.5 * Math.sqrt(u)) * S(0, 0.12, u) * (1 - S(0.7, 1, u));
        P["humo" + j] = [0, u * 2.4 + j, 0, -0.3 + 1.4 * u * u, HR + 0.4 + 2.8 * u, 0.8 + viento * 3 * u + (j % 2 ? 0.25 : -0.25) * u, tam];
      }
      return P;
    },
    // el tinte MULTIPLICA el color del adobe (cAdobe en partes): las variantes son factores casi grises, un poco cálidos o fríos
    variantes(ctx) {
      const T = ctx.THREE, w = ctx.tonos.arena.clone().lerp(new T.Color(1, 1, 1), 0.75);
      return [new T.Color(1, 1, 1), w.clone().multiplyScalar(1.12), new T.Color(0.86, 0.84, 0.82), ctx.tonos.mal.clone().lerp(new T.Color(1, 1, 1), 0.78)];
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, noche = !!ES.noche;
      const P = [], blanco = new T.Color(1, 1, 1);
      const cAdobe = lin(COL.tierra_alta).lerp(tonos.arena, 0.2).lerp(tonos.mal, 0.18).multiplyScalar(noche ? 0.8 : 0.78);
      const cPaja = lin(COL.tierra_alta).lerp(tonos.arena, 0.35).lerp(tonos.medio, 0.12).multiplyScalar(noche ? 0.95 : 0.98);
      const cPajaV = cPaja.clone().multiplyScalar(0.82), cPajaO = cPaja.clone().multiplyScalar(0.62);
      const cCana = lin(COL.tierra_alta).lerp(tonos.campo, 0.18).multiplyScalar(0.8);
      const cMadera = lin(COL.tierra_media).lerp(tonos.linea, 0.35).multiplyScalar(noche ? 0.7 : 0.5);
      const cPiedra = tonos.asfalto.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.85);
      const cHueco = tonos.asfalto.clone().lerp(tonos.linea, 0.5).multiplyScalar(0.12);
      const cFuego = lin(COL.luces).lerp(tonos.mal, 0.35);
      const cBarro = lin(COL.tierra_media).lerp(tonos.mal, 0.3).multiplyScalar(0.7);
      const cHumo = tonos.arena.clone().lerp(tonos.linea, 0.25).lerp(blanco, 0.3).multiplyScalar(noche ? 0.45 : 0.95);
      const cTierra = lin(COL.tierra_media).multiplyScalar(0.7);
      const B = (l, hh, w, x, y, z, color, extra) => P.push(Object.assign({ geo: new T.BoxGeometry(l, hh, w).translate(x, y + hh / 2, z), color }, extra || {}));
      const C = (r1, r2, hh, x, y, z, color, seg, extra) => P.push(Object.assign({ geo: new T.CylinderGeometry(r1, r2, hh, seg || 8).translate(x, y + hh / 2, z), color }, extra || {}));
      const palo = (a, b, r, color, extra) => {                    // cilindro de a a b (puntos [x, y, z])
        const A = new T.Vector3(...a), Bv = new T.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
        const g = new T.CylinderGeometry(r, r, L, 6).translate(0, L / 2, 0);
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z);
        P.push(Object.assign({ geo: g, color }, extra || {}));
      };
      // ---- el piso apisonado y el zócalo de piedra
      B(2 * MX + 1.6, 0.06, 2 * MZ + 1.6, 0, 0, 0, cTierra);
      B(2 * MX + 0.1, 0.45, 2 * MZ + 0.1, 0, 0, 0, cPiedra);
      for (let k = 0; k < 14; k++) {                               // piedras salientes del zócalo
        const lado = k % 2 ? 1 : -1, z = -MZ + 0.3 + (k / 13) * (2 * MZ - 0.6);
        B(0.32, 0.18, 0.4, lado * (MX + 0.08), 0.08 + 0.15 * ((k * 7) % 3) / 2, z, cPiedra.clone().multiplyScalar(0.85 + 0.05 * (k % 3)));
      }
      // ---- los muros de adobe (tinte: el tono de la instancia); la fachada (+x) con la puerta baja y un ventanuco
      const yb = 0.45, hm = HM - yb, pz = -0.9, pw = 0.95, ph = 1.6, vz = 1.7, vw = 0.55, vy = 1.25, vh = 0.5;
      B(GR, hm, 2 * MZ, -MX + GR / 2, yb, 0, cAdobe, { tinte: true });            // trasero
      B(2 * MX, hm, GR, 0, yb, -MZ + GR / 2, cAdobe, { tinte: true });            // costados
      B(2 * MX, hm, GR, 0, yb, MZ - GR / 2, cAdobe, { tinte: true });
      const fx = MX - GR / 2;                                                      // fachada en tramos alrededor de los huecos
      const z0 = -MZ, z1 = pz - pw / 2, z2 = pz + pw / 2, z3 = vz - vw / 2, z4 = vz + vw / 2, z5 = MZ;
      B(GR, hm, z1 - z0, fx, yb, (z0 + z1) / 2, cAdobe, { tinte: true });
      B(GR, hm, z3 - z2, fx, yb, (z2 + z3) / 2, cAdobe, { tinte: true });
      B(GR, hm, z5 - z4, fx, yb, (z4 + z5) / 2, cAdobe, { tinte: true });
      B(GR, HM - ph, pw, fx, ph, pz, cAdobe, { tinte: true });                    // sobre la puerta
      B(GR, vy - yb, vw, fx, yb, vz, cAdobe, { tinte: true });                    // bajo el ventanuco
      B(GR, HM - vy - vh, vw, fx, vy + vh, vz, cAdobe, { tinte: true });          // sobre el ventanuco
      // hiladas de adobe: juntas de barro un poco más oscuras en las caras que se ven
      const junta = cAdobe.clone().multiplyScalar(0.82);
      for (let k = 1; k < 5; k++) {
        const y = yb + k * hm / 5;
        B(0.03, 0.035, 2 * MZ + 0.02, MX + 0.005, y, 0, junta, { tinte: true });
        B(2 * MX + 0.02, 0.035, 0.03, 0, y, -MZ - 0.005, junta, { tinte: true });
        B(2 * MX + 0.02, 0.035, 0.03, 0, y, MZ + 0.005, junta, { tinte: true });
      }
      // la salpicadura de lodo al pie del muro (más oscura) y el enlucido gastado en parches
      const salpica = cAdobe.clone().lerp(cTierra, 0.5).multiplyScalar(0.75);
      B(0.02, 0.35, 2 * MZ, MX + 0.02, yb, 0, salpica, { tinte: true });
      B(2 * MX, 0.35, 0.02, 0, yb, -MZ - 0.02, salpica, { tinte: true });
      B(2 * MX, 0.35, 0.02, 0, yb, MZ + 0.02, salpica, { tinte: true });
      for (const [z, y, w, hh] of [[-2.6, 1.3, 0.8, 0.5], [0.6, 1.7, 0.6, 0.4], [2.9, 0.9, 0.5, 0.6]]) B(0.02, hh, w, MX + 0.03, y, z, cAdobe.clone().lerp(tonos.arena, 0.35), { tinte: true });
      // la puerta: el hueco, el dintel de madera que sobresale, las jambas y la hoja de tablas entreabierta
      B(0.05, ph - yb, pw, fx - 0.1, yb, pz, noche ? cFuego.clone().multiplyScalar(0.55) : cHueco, { luz: noche ? 0.7 : 0 });
      B(GR + 0.2, 0.16, pw + 0.6, fx + 0.05, ph, pz, cMadera);
      B(GR + 0.06, ph - yb, 0.09, fx + 0.02, yb, pz - pw / 2 + 0.04, cMadera);
      B(GR + 0.06, ph - yb, 0.09, fx + 0.02, yb, pz + pw / 2 - 0.04, cMadera);
      B(0.4, 0.06, pw + 0.3, MX + 0.15, 0.39, pz, cPiedra);                     // el umbral de piedra
      for (let k = 0; k < 4; k++) {
        const g = new T.BoxGeometry(0.05, ph - yb - 0.06, pw / 4 - 0.02).translate(0, (ph - yb) / 2, -pw / 8 - k * pw / 4);
        g.rotateY(-1.05); g.translate(fx + GR / 2 + 0.02, yb, pz + pw / 2 - 0.05);
        P.push({ geo: g, color: cMadera.clone().multiplyScalar(0.9 + 0.06 * (k % 2)) });
      }
      // el ventanuco sin vidrio: hueco, marco y barrotes de madera
      B(0.05, vh, vw, fx - 0.1, vy, vz, noche ? cFuego.clone().multiplyScalar(0.5) : cHueco, { luz: noche ? 0.6 : 0 });
      B(GR + 0.08, 0.08, vw + 0.3, fx + 0.02, vy + vh, vz, cMadera);
      B(GR + 0.08, 0.06, vw + 0.16, fx + 0.02, vy - 0.06, vz, cMadera);
      for (let k = 0; k < 3; k++) C(0.03, 0.03, vh, MX + 0.02, vy, vz - vw / 2 + (k + 1) * vw / 4, cMadera, 6);
      // ---- los hastiales de cañas (z = ±MZ), del muro a la cumbrera, con su solera
      for (const sg of [-1, 1]) {
        const zc = sg * (MZ - GR / 2);
        B(2 * MX + 0.2, 0.12, GR + 0.08, 0, HM, zc, cMadera);
        for (let x = -MX + 0.12; x <= MX - 0.1; x += 0.13) {
          const top = HR - 0.15 - Math.abs(x) * Math.tan(PEN);
          if (top - HM < 0.12) continue;
          C(0.055, 0.055, top - HM - 0.1, x, HM + 0.1, zc, cCana.clone().multiplyScalar(0.9 + 0.1 * ctx.hash(Math.round(x * 100) + 50, 3)), 6);
        }
        B(2 * MX - 0.2, 0.06, 0.08, 0, HM + 0.7, zc + sg * 0.08, cMadera);            // amarre horizontal
      }
      // ---- las vigas (horcón de cumbrera y tijeras) con sus cabezas bajo el alero
      palo([0, HR - 0.1, -MZ - OV - 0.25], [0, HR - 0.1, MZ + OV + 0.25], 0.11, cMadera);
      for (let k = 0; k < 7; k++) {
        const z = -MZ + 0.2 + k * (2 * MZ - 0.4) / 6;
        for (const sg of [-1, 1]) palo([sg * (MX + OV * 0.9), HM - OV * 0.9 * Math.tan(PEN) + 0.05, z], [0, HR - 0.05, z], 0.06, cMadera);
      }
      // ---- el techo de paja: dos aguas en tres capas escalonadas, con alero grueso y flecos
      const Ls = (MX + OV) / Math.cos(PEN), lz = 2 * MZ + 2 * OV;
      for (const sg of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const l = Ls / 3 + 0.35, s0 = k * Ls / 3 - 0.1;            // desde la cumbrera hacia el alero
          const g = new T.BoxGeometry(l, 0.3 + 0.06 * k, lz + 0.08 * k).translate(s0 + l / 2, 0.15 + 0.07 * k, 0);
          g.rotateZ(-PEN); if (sg < 0) g.scale(-1, 1, 1);
          g.translate(0, HR + 0.1, 0);
          P.push({ geo: g.toNonIndexed(), color: k === 1 ? cPajaV : cPaja });
        }
        // los flecos del alero: manojos irregulares colgando
        const xe = sg * (MX + OV) , ye = HR + 0.1 - (MX + OV) * Math.tan(PEN);
        for (let k = 0; k < 18; k++) {
          const z = -MZ - OV + 0.25 + k * (2 * (MZ + OV) - 0.5) / 17, hh = 0.25 + 0.2 * ctx.hash(k + (sg > 0 ? 0 : 40), 7);
          const g = new T.ConeGeometry(0.28, hh, 5).rotateX(Math.PI).translate(xe + sg * 0.02, ye + 0.05 - hh / 2, z);
          P.push({ geo: g, color: cPajaO });
        }
        // el fleco de las cabezas (z = ±) del techo
        for (const sz of [-1, 1]) {
          const g = new T.BoxGeometry(Ls, 0.18, 0.12).translate(Ls / 2, -0.05, 0);
          g.rotateZ(-PEN); if (sg < 0) g.scale(-1, 1, 1); g.translate(0, HR + 0.1, sz * (MZ + OV + 0.02));
          P.push({ geo: g.toNonIndexed(), color: cPajaO });
        }
      }
      // la cumbrera: un rollo de paja amarrado
      { const g = new T.CylinderGeometry(0.32, 0.32, lz + 0.3, 12).rotateX(Math.PI / 2).translate(0, HR + 0.32, 0); P.push({ geo: g, color: cPajaV });
        for (let k = 0; k < 6; k++) { const z = -MZ + k * (2 * MZ) / 5;
          P.push({ geo: new T.TorusGeometry(0.33, 0.04, 4, 12).translate(0, 0, 0).rotateY(0).translate(0, HR + 0.32, z), color: cCana.clone().multiplyScalar(0.7) }); } }
      // ---- lo de la puerta: la tinaja de barro, una banca de tronco, la leña arrimada y el fogón de tres piedras con su comal
      C(0.18, 0.28, 0.55, MX + 0.55, 0.06, pz + 1.0, cBarro, 12);
      C(0.14, 0.12, 0.12, MX + 0.55, 0.58, pz + 1.0, cBarro.clone().multiplyScalar(0.9), 12);
      palo([MX + 0.45, 0.28, -2.9], [MX + 0.45, 0.28, -1.75], 0.18, cMadera.clone().multiplyScalar(0.95));
      for (let k = 0; k < 7; k++) palo([MX + 0.25 + 0.1 * (k % 2), 0.1 + 0.12 * Math.floor(k / 2), 2.4], [MX + 0.25 + 0.1 * (k % 2), 0.1 + 0.12 * Math.floor(k / 2), 3.4], 0.06, cMadera.clone().multiplyScalar(0.8 + 0.05 * (k % 3)));
      const fxx = MX + 1.5, fzz = 1.1;
      for (let k = 0; k < 3; k++) { const a = k * 2.094; B(0.22, 0.22, 0.22, fxx + 0.22 * Math.cos(a), 0.05, fzz + 0.22 * Math.sin(a), cPiedra); }
      C(0.3, 0.3, 0.03, fxx, 0.27, fzz, cBarro.clone().multiplyScalar(0.7), 12);
      B(0.2, 0.08, 0.2, fxx, 0.06, fzz, cFuego, { luz: noche ? 1 : 0.6 });
      // ---- RAMADA (grupo): un tinglado de horcones y paja en el costado −z
      for (const [x, z] of [[1.6, -MZ - 2.2], [-1.6, -MZ - 2.2]]) { C(0.09, 0.09, 1.95, x, 0, z, cMadera, 6, { grupo: "ramada" }); }
      { const g = new T.BoxGeometry(3.9, 0.22, 2.7).translate(0, 0, 0).rotateX(-0.28).translate(0, 2.1, -MZ - 1.25); P.push({ geo: g, color: cPaja, grupo: "ramada" }); }
      palo([-1.9, 1.95, -MZ - 2.2], [1.9, 1.95, -MZ - 2.2], 0.07, cMadera, { grupo: "ramada" });
      B(1.2, 0.5, 0.55, 0.4, 0.06, -MZ - 1.4, cMadera.clone().multiplyScalar(0.9), { grupo: "ramada" });   // una batea / mesa de trabajo
      C(0.16, 0.22, 0.4, -0.9, 0.06, -MZ - 1.5, cBarro, 12, { grupo: "ramada" });
      // ---- CERCO (grupo): un patio detrás cercado de cañas, con su portillo
      { const x0 = -MX - 3.0, za = -MZ + 0.4, zb = MZ - 0.4, poste = (a, b) => palo(a, b, 0.05, cCana, { grupo: "cerco" });
        const tramo = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 0.18));
          for (let k = 0; k <= n; k++) { const f = k / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
            poste([x, 0, z], [x, 1.0 + 0.18 * ctx.hash(k + Math.round(az * 10), 9), z]); }
          palo([ax, 0.75, az], [bx, 0.75, bz], 0.035, cMadera, { grupo: "cerco" }); palo([ax, 0.35, az], [bx, 0.35, bz], 0.035, cMadera, { grupo: "cerco" }); };
        tramo(-MX, za, x0, za); tramo(x0, za, x0, 0.4); tramo(x0, 1.4, x0, zb); tramo(x0, zb, -MX, zb);
        C(0.4, 0.4, 0.18, x0 + 1.2, 0, -0.6, cBarro.clone().multiplyScalar(0.8), 12, { grupo: "cerco" }); }   // un comedero de barro
      // ---- TROJE (grupo): granero redondo de cañas en zancos, con su caperuza de paja
      { const tx = -MX + 0.2, tz = MZ + 2.0;
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78; C(0.07, 0.07, 0.8, tx + 0.55 * Math.cos(a), 0, tz + 0.55 * Math.sin(a), cMadera, 6, { grupo: "troje" }); }
        C(0.85, 0.85, 0.1, tx, 0.8, tz, cMadera, 12, { grupo: "troje" });
        C(0.72, 0.65, 1.3, tx, 0.9, tz, cCana, 14, { grupo: "troje" });
        for (let k = 0; k < 3; k++) P.push({ geo: new T.TorusGeometry(0.71 - 0.03 * k, 0.03, 4, 14).rotateX(Math.PI / 2).translate(tx, 1.15 + 0.4 * k, tz), color: cMadera, grupo: "troje" });
        P.push({ geo: new T.ConeGeometry(1.05, 1.1, 14).translate(tx, 2.2 + 0.55, tz), color: cPaja, grupo: "troje" }); }
      // ---- el HUMO del fogón: sale por la paja junto a la cumbrera (la pose lo mueve)
      for (let j = 0; j < NH; j++) {
        const g = new T.IcosahedronGeometry(1, 1); g.scale(1.0, 0.8, 1.0);
        P.push({ geo: g, color: cHumo, grupo: "humo" + j });
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
