// Kit «animar» (video/maqueta/kits/): EL OFICIO DEL MOVIMIENTO, en un solo sitio (2026-12-12). Lo pide una ficha con
// `"kits": ["animar"]` y publica MAQ.ANIMAR. Antes cada módulo copiaba su propia curva (un `rebote` en cuatro archivos, un
// ease-out en otros tantos) y casi todo entraba igual: creciendo desde cero. Aquí están las curvas y, encima de ellas, los
// PRINCIPIOS de la animación como funciones puras de su avance: nada se mueve en línea recta, lo que entra se prepara,
// se pasa un poco y se asienta, lo pesado cae y golpea, lo secundario llega tarde, y nunca entra todo a la vez.
// Puro: cada función devuelve lo mismo para el mismo argumento (nada de azar ni reloj; el azar fijo es el `hash` que se
// le pasa). Sin colores, sin three: solo números, para usar igual en una pieza, un evento, un objeto o una anotación.
//
// CURVAS (u de 0 a 1 → de 0 a 1; fuera de ese rango se recortan):
//   suave(u)                 arranca y frena (smoothstep): mover algo de A a B
//   entra(u) · sale(u)       acelera (sale de reposo) · frena (llega a reposo), cúbicas
//   entraSale(u)             las dos: un viaje con peso
//   sobrepaso(u, k = 1.5)    llega, SE PASA y vuelve (k = cuánto se pasa): lo ligero que aparece o se coloca
//   resorte(u, n = 2, a = 6) llega y vibra n veces mientras se apaga: algo elástico, un cartel que se clava
//   rebote(u, n = 3)         cae y REBOTA n veces, cada vez menos: lo que golpea el suelo
//   anticipa(u, a = 0.1)     primero retrocede un poco (a) y luego va: lo que toma impulso antes de moverse
// COMPUESTOS:
//   entrar(tr, op)  → {k, escala, dy, sx, sy, op, golpe}   cómo ENTRA algo, tr segundos después de empezar
//       op.dur (0.6 s) · op.peso «ligero» | «medio» | «pesado» · op.modo «crecer» | «caer» | «brotar» | «posar»
//       · op.alto (de qué altura cae o cuánto brota, en lo que mida quien lo usa)
//       escala: el tamaño (0–1 y algo más en el sobrepaso) · dy: cuánto le falta bajar (o subir) · sx, sy: aplastado y
//       estirado (el volumen se conserva: sx = 1/√sy) · op: opacidad · golpe: 0–1 en el instante del impacto y un poco
//       después (para el polvo, la sacudida, el sonido) · k: el avance sin adornos (0–1)
//   salir(tr, op)   → {k, escala, op}: se prepara (crece un pelo) y se va; op.dur (0.4 s)
//   escalonar(i, n, op) → el RETRASO en segundos del elemento i de n: nunca entran todos a la vez
//       op.cada (0.07 s) · op.orden «fila» | «centro» (del centro hacia afuera) | «azar» (con op.hash) · op.tope (1.2 s:
//       el retraso del último, para que cien cosas no tarden diez segundos)
//   seguir(f, t, retraso = 0.12) → f(t − retraso): lo secundario (la carga, el pelo, la cola) llega un poco después
//   latir(t, periodo = 1.6, k = 0.04) → un factor alrededor de 1: respira; para lo vivo que está quieto
//   arco(u, alto = 1) → la altura de un salto o de algo lanzado (0 en los extremos, `alto` a la mitad)
//   aplastar(g, k = 0.22) → [sx, sy] con el golpe g (0–1): se achata al caer y se recupera
//   temblor(t, op, hash) → [dx, dy, giro]: una SACUDIDA que se apaga (op.amp, op.frec 14 Hz, op.dur 0.5 s, op.semilla),
//       suma de senos con fases fijas: la misma en cada render
(function (MAQ) {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const suave = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
  const entra = (u) => { u = clamp(u); return u * u * u; };
  const sale = (u) => { u = clamp(u); return 1 - Math.pow(1 - u, 3); };
  const entraSale = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const sobrepaso = (u, k = 1.5) => { u = clamp(u); const v = u - 1; return 1 + (k + 1) * v * v * v + k * v * v; };
  const resorte = (u, n = 2, a = 6) => { u = clamp(u); return u >= 1 ? 1 : 1 - Math.exp(-a * u) * Math.cos(Math.PI * 2 * n * u) * (1 - u); };
  // rebote: n parábolas, cada una con `resta` de la altura de la anterior; termina posado en 1
  const rebote = (u, n = 3, resta = 0.42) => {
    u = clamp(u); if (u >= 1) return 1;
    const anchos = []; let total = 1, w = 1;                     // la caída dura 1; cada rebote, √resta de lo anterior (misma gravedad)
    for (let i = 0; i < n; i++) { w *= Math.sqrt(resta); anchos.push(2 * w); total += 2 * w; }
    let x = u * total; if (x < 1) return x * x;
    x -= 1; let h = resta;
    for (const a of anchos) { if (x < a) { const v = x / a * 2 - 1; return 1 - h * (1 - v * v); } x -= a; h *= resta; }
    return 1;
  };
  const anticipa = (u, a = 0.1) => { u = clamp(u); const c = 0.22; return u < c ? -a * Math.sin(u / c * Math.PI) : suave((u - c) / (1 - c)); };
  const PESOS = { ligero: { dur: 0.75, pasa: 1.9, rebotes: 0, aplasta: 0.0 }, medio: { dur: 1.0, pasa: 1.2, rebotes: 1, aplasta: 0.12 }, pesado: { dur: 1.35, pasa: 0.0, rebotes: 2, aplasta: 0.22 } };
  const aplastar = (g, k = 0.22) => { const sy = 1 - k * clamp(g); return [1 / Math.sqrt(sy), sy]; };
  function entrar(tr, op = {}) {
    const P = PESOS[op.peso] || PESOS.medio, dur = (op.dur || 0.6) * P.dur, modo = op.modo || "crecer", alto = op.alto === undefined ? 1 : op.alto;
    if (tr <= 0) return { k: 0, escala: 0, dy: modo === "caer" ? alto : modo === "brotar" ? -alto : 0, sx: 1, sy: 1, op: 0, golpe: 0 };
    const u = clamp(tr / dur);
    if (modo === "caer") {     // cae desde `alto`, golpea y (según su peso) rebota; se aplasta en cada golpe
      const b = rebote(u, P.rebotes, 0.3), llega = 1 / (1 + (P.rebotes ? 2 * Math.sqrt(0.3) * (1 - Math.pow(Math.sqrt(0.3), P.rebotes)) / (1 - Math.sqrt(0.3)) : 0));
      const golpe = tr < llega * dur ? 0 : Math.exp(-(tr - llega * dur) / 0.14), [sx, sy] = aplastar(golpe, P.aplasta);   // el golpe se apaga en tiempo real, no con el avance
      return { k: u, escala: 1, dy: alto * (1 - b), sx, sy, op: clamp(u * 6), golpe };
    }
    if (modo === "brotar") {   // sale de abajo (del suelo, de una caja) y se asienta
      const s = P.pasa > 0 ? sobrepaso(u, P.pasa) : sale(u);
      return { k: u, escala: clamp(u * 3), dy: -alto * (1 - s), sx: 1, sy: 1, op: clamp(u * 5), golpe: 0 };
    }
    if (modo === "posar") {    // ya tiene su tamaño: baja un poco, se pasa y se asienta (un rótulo, una ficha)
      const s = P.pasa > 0 ? sobrepaso(u, P.pasa) : sale(u);
      return { k: u, escala: 1, dy: alto * (1 - s), sx: 1, sy: 1, op: sale(clamp(u * 2.5)), golpe: 0 };
    }
    // crecer: desde cero; lo ligero se pasa y vuelve, lo medio apenas, lo pesado llega sin pasarse y se achata un instante
    const s = P.pasa > 0 ? sobrepaso(u, P.pasa) : sale(u), achata = P.aplasta > 0 ? Math.exp(-Math.pow((u - 0.8) / 0.12, 2)) : 0, [sx, sy] = aplastar(achata, P.aplasta * 0.6);
    return { k: u, escala: s, dy: 0, sx, sy, op: clamp(u * 5), golpe: 0 };
  }
  function salir(tr, op = {}) {
    const dur = op.dur || 0.4;
    if (tr <= 0) return { k: 0, escala: 1, op: 1 };
    const u = clamp(tr / dur), pre = 0.25;
    return { k: u, escala: u < pre ? 1 + 0.07 * Math.sin(u / pre * Math.PI / 2) : 1.07 * (1 - entra((u - pre) / (1 - pre))), op: 1 - entra(clamp((u - 0.5) * 2)) };
  }
  function escalonar(i, n, op = {}) {
    const cada = op.cada === undefined ? 0.07 : op.cada, tope = op.tope === undefined ? 1.2 : op.tope, N = Math.max(1, n);
    let puesto = i;
    if (op.orden === "centro") puesto = Math.abs(i - (N - 1) / 2) * 2;
    else if (op.orden === "azar" && op.hash) puesto = op.hash(i, op.semilla || 17) * (N - 1);
    return Math.min(cada, tope / Math.max(1, N - 1)) * puesto;
  }
  const seguir = (f, t, retraso = 0.12) => f(t - retraso);
  const latir = (t, periodo = 1.6, k = 0.04) => 1 + k * Math.sin(t / periodo * Math.PI * 2);
  const arco = (u, alto = 1) => { u = clamp(u); return 4 * alto * u * (1 - u); };
  function temblor(t, op = {}, hash) {
    const dur = op.dur || 0.5, amp = op.amp === undefined ? 1 : op.amp, f = op.frec || 14, sm = op.semilla || 0;
    if (t <= 0 || t >= dur) return [0, 0, 0];
    const cae = Math.pow(1 - t / dur, 2), h = hash || ((i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); });
    const onda = (k) => Math.sin(t * f * Math.PI * 2 * (0.8 + 0.5 * h(sm, k)) + h(sm, k + 9) * 6.283) * 0.6 + Math.sin(t * f * Math.PI * 4.7 * (0.9 + 0.3 * h(sm, k + 3)) + h(sm, k + 5) * 6.283) * 0.4;
    return [amp * cae * onda(1), amp * cae * onda(2), amp * cae * onda(4)];
  }
  MAQ.ANIMAR = { clamp, suave, entra, sale, entraSale, sobrepaso, resorte, rebote, anticipa, entrar, salir, escalonar, seguir, latir, arco, aplastar, temblor, PESOS };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
