// Objeto del teatrino: «cubesat», un satélite cúbico (lado = 1 unidad; en la ficha del objeto, 10 cm).
// Contrato de un objeto: arma(T, kit, opciones) → { grupo, reposo?, acciones? }.
//   · grupo     el Object3D ya armado, centrado en el origen y SIN girar (la rotación de reposo la pone el motor con
//               `rotacion` de la ficha, y el giro de las tomas con la acción «girar»);
//   · opciones  { sin: [ids de rasgos opcionales que este video no dibuja] };
//   · reposo()  deja los canales del objeto como en su ficha (el motor la llama antes de aplicar las acciones);
//   · acciones  { nombre(u, datos) }: u va de 0 a 1 dentro de la frase de su toma. Todo es función de u: sin estado.
// Las poses, las anclas y el radio son DATOS de la ficha (objetos/cubesat.json): los leen el motor y los gates.
// Colores solo por variables (kit.color / kit.css): las pone scripts/teatrino.py desde la ficha del catálogo.
export default {
  id: "cubesat",
  arma(T, kit, opciones) {
    const sin = (opciones && opciones.sin) || [];
    const grupo = new T.Group();
    const alu = new T.MeshStandardMaterial({ color: kit.color("--obj-aluminio"), metalness: 0.35, roughness: 0.46 });

    function pintaPanel(g, n) {                              // seis celdas solares: dedos finos y dos barras colectoras
      const celda = kit.color("--obj-celda"), luz = kit.color("--obj-celda-luz"), oro = kit.css("--obj-oro"), r = kit.azar(11);
      g.fillStyle = kit.css("--obj-nucleo"); g.fillRect(0, 0, n, n);
      const cols = 3, filas = 2, m = n * 0.012, cw = (n - m * (cols + 1)) / cols, ch = (n - m * (filas + 1)) / filas, k = cw * 0.075;
      for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
        const x = m + c * (cw + m), y = m + f * (ch + m);
        g.save();
        g.beginPath();
        g.moveTo(x + k, y); g.lineTo(x + cw - k, y); g.lineTo(x + cw, y + k); g.lineTo(x + cw, y + ch - k);
        g.lineTo(x + cw - k, y + ch); g.lineTo(x + k, y + ch); g.lineTo(x, y + ch - k); g.lineTo(x, y + k); g.closePath();
        const tono = 0.1 + r() * 0.12, d = g.createLinearGradient(x, y, x + cw, y + ch);
        d.addColorStop(0, "#" + celda.clone().lerp(luz, tono + 0.1).getHexString());
        d.addColorStop(1, "#" + celda.clone().lerp(luz, tono * 0.3).getHexString());
        g.fillStyle = d; g.fill(); g.clip();
        g.strokeStyle = oro; g.globalAlpha = 0.24; g.lineWidth = Math.max(1, n / 2048);
        g.beginPath();
        for (let xx = x + n / 400; xx < x + cw; xx += n / 372) { g.moveTo(xx, y); g.lineTo(xx, y + ch); }
        g.stroke();
        g.globalAlpha = 0.72; g.lineWidth = n / 560;
        g.beginPath();
        for (const q of [1 / 3, 2 / 3]) { g.moveTo(x, y + ch * q); g.lineTo(x + cw, y + ch * q); }
        g.stroke();
        g.restore();
      }
    }
    function pintaTecho(g, n) {                              // la placa de arriba: circuito, sensor y tornillos
      g.fillStyle = kit.css("--tt-t2"); g.fillRect(0, 0, n, n);
      g.strokeStyle = kit.css("--obj-oro"); g.globalAlpha = 0.8; g.lineWidth = n / 90; g.lineCap = "round";
      g.beginPath();
      for (const [a, b, c, d] of [[0.08, 0.28, 0.38, 0.28], [0.62, 0.72, 0.92, 0.72], [0.5, 0.08, 0.5, 0.38], [0.5, 0.62, 0.5, 0.92], [0.2, 0.62, 0.38, 0.62], [0.62, 0.38, 0.8, 0.38]]) { g.moveTo(a * n, b * n); g.lineTo(c * n, d * n); }
      g.stroke();
      g.globalAlpha = 1; g.fillStyle = kit.css("--obj-nucleo"); g.fillRect(0.38 * n, 0.38 * n, 0.24 * n, 0.24 * n);
      g.lineWidth = n / 110; g.strokeRect(0.38 * n, 0.38 * n, 0.24 * n, 0.24 * n);
      g.fillStyle = kit.css("--obj-aluminio");
      for (const [a, b] of [[0.07, 0.07], [0.93, 0.07], [0.07, 0.93], [0.93, 0.93]]) { g.beginPath(); g.arc(a * n, b * n, n / 48, 0, Math.PI * 2); g.fill(); }
    }

    grupo.add(new T.Mesh(new T.BoxGeometry(0.94, 0.94, 0.94), new T.MeshStandardMaterial({ color: kit.color("--obj-nucleo"), roughness: 0.9 })));
    const g = 0.085, c = 0.5 - g / 2;                        // doce rieles de aluminio en las aristas
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const x = new T.Mesh(new T.BoxGeometry(1, g, g), alu); x.position.set(0, a * c, b * c);
      const y = new T.Mesh(new T.BoxGeometry(g, 1, g), alu); y.position.set(a * c, 0, b * c);
      const z = new T.Mesh(new T.BoxGeometry(g, g, 1), alu); z.position.set(a * c, b * c, 0);
      grupo.add(x, y, z);
    }
    const vidrio = new T.MeshPhysicalMaterial({ map: kit.textura(4096, pintaPanel), roughness: 0.5, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1 });
    const lado = 1 - 2 * g + 0.004, hondo = 0.5 - 0.016;
    for (let i = 0; i < 4; i++) {                            // cuatro paneles con vidrio
      const p = new T.Mesh(new T.PlaneGeometry(lado, lado), vidrio);
      p.rotation.y = i * Math.PI / 2;
      p.position.set(Math.sin(i * Math.PI / 2) * hondo, 0, Math.cos(i * Math.PI / 2) * hondo);
      grupo.add(p);
    }
    const techo = new T.Mesh(new T.PlaneGeometry(lado, lado), new T.MeshStandardMaterial({ map: kit.textura(1024, pintaTecho), roughness: 0.6, metalness: 0.2 }));
    techo.rotation.x = -Math.PI / 2; techo.position.y = hondo;
    const piso = new T.Mesh(new T.PlaneGeometry(lado, lado), alu);
    piso.rotation.x = Math.PI / 2; piso.position.y = -hondo;
    grupo.add(techo, piso);
    let antena = null;
    const plegada = [-1.5, 0, 0], abierta = [-0.3, 0, -0.7];   // la antena de cinta: echada sobre el techo o desplegada
    if (!sin.includes("antena")) {
      const cinta = new T.BoxGeometry(0.018, 0.38, 0.05); cinta.translate(0, 0.19, 0);
      antena = new T.Mesh(cinta, new T.MeshStandardMaterial({ color: kit.color("--ink"), roughness: 0.55, metalness: 0.35 }));
      antena.position.set(c, 0.5, -c);
      grupo.add(antena);
    }
    const ponAntena = (k) => { if (antena) antena.rotation.set(plegada[0] + (abierta[0] - plegada[0]) * k, 0, plegada[2] + (abierta[2] - plegada[2]) * k); };
    ponAntena(1);

    return {
      grupo,
      reposo() { ponAntena(1); },
      acciones: { antena(u, d) { const de = d.de == null ? 0 : d.de, a = d.a == null ? 1 : d.a; ponAntena(de + (a - de) * u); } },
    };
  },
};
