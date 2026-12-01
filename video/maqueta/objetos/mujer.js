// Objeto «mujer» (ficha: mujer.json): UNA mujer adulta (≈ 1.55–1.65 m), la versión femenina de «persona» con TODAS sus
// poses y accesorios (camina, atiende con su gabacha, habla, gesticula, se sienta, carga…). Comparte el esqueleto y la
// pose de objetos/persona.js (los toma al dibujar, así que cualquier pose nueva de persona vale aquí también); cambia
// la ropa y el pelo: blusa (tinte de la instancia) más angosta de hombros, falda larga hasta la pantorrilla (segundo
// color: `tinte2`) que sigue a cada pierna, sandalias, pelo recogido en un moño bajo con una trenza a la espalda.
// Genérica: blusa y falda lisas, sin bordado ni vestimenta de un pueblo, sin rostro, sin persona real. Una flota de
// figuras de un solo color (los montones de `demoras`) pasa `color` y `color2`: la silueta de falda y trenza se lee
// como mujer aunque todo sea de un tono.
// Sin colores escritos: todo sale de ctx.tonos, ctx.COL y ctx.lin. Seek puro: la pose es la de persona (función de t).
(function (MAQ) {
  const B = (T, l, h, w, x, y, z) => new T.BoxGeometry(l, h, w).translate(x, y + h / 2, z);   // caja con la base en y
  const CADERA = 0.88, RODILLA = 0.47, HOMBRO = 1.4, CODO = 1.11, MUNECA = 0.85, PZ = 0.095, LT = HOMBRO - CADERA;
  const TAU = 2 * Math.PI;
  const P = () => MAQ.OBJETOS.persona;
  // lo de persona que la mujer reemplaza: la cadera y el torso, la cabeza (pelo corto), las piernas (pantalón) y la gabacha
  const FUERA = new Set(["cuerpo", "torso", "cabeza", "pierna_d", "pierna_i", "espinilla_d", "espinilla_i", "delantal"]);
  // OFICIO 2 (m601; solo con `maqueta.oficio` ≥ 2; con 1, lo exacto de antes): TRES PEINADOS por instancia, deterministas
  // —el moño bajo con la trenza (el de siempre), el pelo suelto largo por la espalda y la cola de caballo— y, aparte, una
  // de cada tres con complexión ancha (blusa holgada y talle más ancho). La estatura (± 8 %) la pone la pose de persona.
  // La falda y el pelo largo atrás siguen en todas: lo que dice «mujer» de lejos y desde arriba. La ropa nueva toma los
  // mismos tintes (blusa y falda), así que el color de un evento sigue mandando. Los `v_*` de persona no se dibujan aquí.
  const of2 = (ctx) => ((ctx.M && ctx.M.oficio) || 1) >= 2;
  const PEINADOS = ["vm_monio", "vm_suelto", "vm_cola"], PESO_P = [0.4, 0.3, 0.3];
  const EXTRA = { vm_monio: { pivote: [0, 1.45, 0], padre: "cabeza" }, vm_suelto: { pivote: [0, 1.45, 0], padre: "cabeza" },
    vm_cola: { pivote: [0, 1.45, 0], padre: "cabeza" }, vm_ancha: { pivote: [0, CADERA, 0], padre: "torso" }, vm_ancha_c: { pivote: [0, 0, 0], padre: "cuerpo" } };
  let GRUPOS = null;
  const peinado = (ctx, i) => { const u = ctx.hash(i, 611); return u < PESO_P[0] ? 0 : u < PESO_P[0] + PESO_P[1] ? 1 : 2; };
  MAQ.OBJETOS.mujer = {
    medidas: { largo_m: 0.5, ancho_m: 0.5, alto_m: 1.7 },
    get poses() { return P().poses; },
    get grupos() { return GRUPOS || (GRUPOS = Object.assign({}, P().grupos, EXTRA)); },   // m601: más los de oficio 2
    tazaArriba(t, periodo, fase) { return P().tazaArriba(t, periodo, fase); },
    // la blusa por instancia: tonos de tela de diario; de noche, los de la escena
    variantes(ctx) {
      const { tonos, COL, lin, ES } = ctx;
      if (ES.dia) return [tonos.arena.clone().lerp(tonos.secundario, 0.25), tonos.techo.clone().lerp(tonos.secundario, 0.35),
        lin(COL.mar).lerp(tonos.secundario, 0.55), lin(COL.tierra_baja).lerp(tonos.secundario, 0.4),
        lin(COL.costa).lerp(tonos.secundario, 0.45), tonos.secundario.clone().lerp(tonos.arena, 0.3)];
      return tonos.vehiculos;
    },
    // la falda por instancia: más oscura que la blusa, para que la silueta se recorte
    variantes2(ctx) {
      const { tonos, COL, lin, ES } = ctx;
      const base = [lin(COL.mar).lerp(tonos.linea, 0.55), tonos.techo.clone().lerp(tonos.linea, 0.55),
        lin(COL.tierra_baja).lerp(tonos.linea, 0.5), tonos.linea.clone().lerp(tonos.muro, 0.25), lin(COL.tierra_alta).lerp(tonos.linea, 0.5)];
      return ES.dia ? base : base.map((c) => c.lerp(tonos.secundario, 0.3));
    },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, blanco = new T.Color(1, 1, 1), dia = !!(ES && ES.dia), noche = ES && ES.modo === 1;
      const L = (k) => (lin && COL && COL[k] ? lin(COL[k]) : tonos.techo.clone());
      const piel = dia ? L("tierra_media").lerp(tonos.secundario, 0.28) : tonos.secundario.clone().lerp(tonos.techo, 0.4);
      const pelo = tonos.linea.clone().lerp(tonos.muro, noche ? 0.4 : 0.1);
      const cinta = tonos.linea.clone().lerp(tonos.muro, 0.25);
      const sandalia = tonos.linea.clone().lerp(L("tierra_baja"), noche ? 0.2 : 0.35), suela = sandalia.clone().lerp(tonos.muro, 0.3);
      const gabacha = dia ? L("costa").lerp(tonos.secundario, 0.4) : tonos.secundario.clone().lerp(tonos.muro, 0.35);
      const o2 = of2(ctx), PEI = (g) => (o2 ? g : "cabeza");          // m601: con oficio 2 el moño y la trenza son un peinado
      const R = P().partes(ctx).filter((q) => !FUERA.has(q.grupo) && !/^v_/.test(q.grupo || ""));
      R.push(
        // CUERPO: el talle de la falda (tinte2) que tapa el arranque de las piernas, con su faja
        { geo: new T.CylinderGeometry(0.17, 0.215, 0.3, 16).translate(0, CADERA - 0.14, 0), color: blanco, tinte2: true, grupo: "cuerpo" },
        { geo: new T.CylinderGeometry(0.175, 0.175, 0.05, 16).translate(0, CADERA + 0.01, 0), color: blanco.clone().multiplyScalar(0.75), tinte2: true, grupo: "cuerpo" },
        // TORSO: la blusa (tinte) de talle angosto, el ruedo suelto sobre la falda, hombros redondeados y el cuello abierto
        { geo: B(T, 0.24, LT - 0.02, 0.34, 0, CADERA + 0.02, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.18, 0.2, 0.1, 16).translate(0, CADERA + 0.06, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.CylinderGeometry(0.07, 0.11, 0.08, 12).rotateZ(Math.PI / 2).scale(1, 1, 2.1).translate(0, HOMBRO - 0.04, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: new T.SphereGeometry(0.1, 14, 10).scale(0.7, 0.55, 1.5).translate(0.08, HOMBRO - 0.2, 0), color: blanco, tinte: true, grupo: "torso" },
        { geo: B(T, 0.05, 0.07, 0.11, 0.1, HOMBRO - 0.06, 0), color: piel, grupo: "torso" },
        // CABEZA: cuello, cabeza sin rostro, el pelo como casquete, el moño bajo y la trenza a la espalda con su cinta
        { geo: new T.CylinderGeometry(0.045, 0.05, 0.1, 12).translate(0, HOMBRO + 0.07, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.115, 16, 12).scale(0.98, 1.08, 0.93).translate(0, 1.59, 0), color: piel, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.122, 16, 12, 0, TAU, 0, 0.55 * Math.PI).scale(1, 1, 0.97).translate(-0.016, 1.605, 0), color: pelo, grupo: "cabeza" },
        { geo: new T.SphereGeometry(0.065, 12, 9).scale(0.85, 0.8, 1.1).translate(-0.125, 1.55, 0), color: pelo, grupo: PEI("vm_monio") },
        { geo: new T.CylinderGeometry(0.028, 0.02, 0.34, 8).rotateZ(-0.12).translate(-0.145, 1.37, 0), color: pelo, grupo: PEI("vm_monio") },
        { geo: new T.SphereGeometry(0.028, 8, 6).translate(-0.125, 1.2, 0), color: cinta, grupo: PEI("vm_monio") },
        // el pelo LARGO que cae por la espalda y dos mechones por delante de los hombros: lo que dice «mujer» desde arriba y
        // de lejos, aunque la figura sea de un solo tono
        { geo: B(T, 0.06, 0.34, 0.22, -0.12, 1.24, 0), color: pelo, grupo: "cabeza" },
        { geo: B(T, 0.05, 0.22, 0.05, 0.03, 1.34, 0.115), color: pelo, grupo: "cabeza" },
        { geo: B(T, 0.05, 0.22, 0.05, 0.03, 1.34, -0.115), color: pelo, grupo: "cabeza" },
        // la GABACHA (atender): del pecho a la rodilla, por fuera de la falda
        { geo: B(T, 0.02, 0.8, 0.32, 0.215, 0.5, 0), color: gabacha, grupo: "delantal" },
        { geo: B(T, 0.015, 0.03, 0.4, 0.2, CADERA - 0.02, 0), color: gabacha.clone().multiplyScalar(0.75), grupo: "delantal" },
      );
      // PIERNAS: el muslo envuelto en la falda (tinte2), la falda que baja hasta la pantorrilla con su ruedo, el tobillo y
      // la sandalia con su tira
      for (const [s, z] of [["d", PZ], ["i", -PZ]]) R.push(
        { geo: new T.CylinderGeometry(0.115, 0.125, CADERA - RODILLA + 0.06, 14).translate(0, (CADERA + RODILLA) / 2 - 0.02, z * 1.1), color: blanco, tinte2: true, grupo: "pierna_" + s },
        { geo: new T.CylinderGeometry(0.12, 0.135, RODILLA - 0.17, 14).translate(0, (RODILLA + 0.17) / 2 + 0.005, z * 1.1), color: blanco, tinte2: true, grupo: "espinilla_" + s },
        { geo: new T.CylinderGeometry(0.137, 0.137, 0.025, 14).translate(0, 0.17, z * 1.1), color: blanco.clone().multiplyScalar(0.72), tinte2: true, grupo: "espinilla_" + s },
        { geo: new T.CylinderGeometry(0.038, 0.035, 0.15, 10).translate(0, 0.095, z), color: piel, grupo: "espinilla_" + s },
        { geo: B(T, 0.21, 0.045, 0.085, 0.045, 0.012, z), color: piel, grupo: "espinilla_" + s },
        { geo: B(T, 0.23, 0.014, 0.095, 0.045, 0, z), color: suela, grupo: "espinilla_" + s },
        { geo: B(T, 0.03, 0.05, 0.1, 0.08, 0.01, z), color: sandalia, grupo: "espinilla_" + s },
      );
      if (o2) {
        const blanco2 = blanco.clone();
        R.push(
          // el pelo SUELTO: más ancho y más largo por la espalda, con volumen arriba
          { geo: new T.SphereGeometry(0.13, 14, 10, 0, TAU, 0, 0.6 * Math.PI).scale(1.05, 1, 1.08).translate(-0.02, 1.6, 0), color: pelo, grupo: "vm_suelto" },
          { geo: B(T, 0.07, 0.48, 0.28, -0.12, 1.06, 0), color: pelo, grupo: "vm_suelto" },
          { geo: B(T, 0.05, 0.3, 0.06, 0.03, 1.26, 0.12), color: pelo, grupo: "vm_suelto" },
          { geo: B(T, 0.05, 0.3, 0.06, 0.03, 1.26, -0.12), color: pelo, grupo: "vm_suelto" },
          // la COLA de caballo, alta, con su liga
          { geo: new T.SphereGeometry(0.035, 8, 6).translate(-0.12, 1.66, 0), color: cinta, grupo: "vm_cola" },
          { geo: new T.CylinderGeometry(0.05, 0.022, 0.42, 8).rotateZ(-0.22).translate(-0.19, 1.45, 0), color: pelo, grupo: "vm_cola" },
          // COMPLEXIÓN ANCHA: la blusa holgada (tinte) y el talle de la falda más ancho (tinte2)
          { geo: B(T, 0.3, LT - 0.05, 0.42, 0, CADERA + 0.03, 0), color: blanco2, tinte: true, grupo: "vm_ancha" },
          { geo: new T.CylinderGeometry(0.21, 0.255, 0.3, 16).translate(0, CADERA - 0.14, 0), color: blanco2, tinte2: true, grupo: "vm_ancha_c" },
        );
      }
      return R;
    },
    // la pose es la de persona (la misma función pura de t, el mismo esqueleto)
    pose(t, i, ctx, est) {
      const G = P().pose(t, i, ctx, est);
      if (!of2(ctx)) return G;
      const k = peinado(ctx, i), ancha = ctx.hash(i, 612) < 0.33 && !G.delantal[6];   // m601: con la gabacha, la blusa de siempre
      PEINADOS.forEach((g, j) => { G[g] = [0, 0, 0, 0, 0, 0, j === k ? 1 : 0]; });
      G.vm_ancha = [0, 0, 0, 0, 0, 0, ancha ? 1 : 0]; G.vm_ancha_c = [0, 0, 0, 0, 0, 0, ancha ? 1 : 0];
      return G;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
