// Objeto del teatrino: «cubesat», un satélite cúbico (lado = 1 unidad; en la ficha del objeto, 10 cm).
// Contrato de un objeto: arma(T, kit) → { grupo, poses, anclas, radio }.
//   · grupo   el Object3D ya armado, centrado en el origen (el motor lo gira con las `accion` de las tomas);
//   · poses   de dónde lo mira la cámara, por nombre: { az, el, dist, giro, mira: [x, y, z] local, encuadre: [ex, ey] }
//             (az desde +Z hacia +X y el, en grados; dist al centro; encuadre = dónde cae el centro del objeto en
//             pantalla, en fracciones del ancho y el alto, medido desde el centro de la zona);
//   · anclas  puntos locales con nombre, para colgar papeles y apoyar instrumentos;
//   · radio   el de la esfera que lo envuelve (el motor decide con él cuándo hace falta el aro de foco).
// Colores solo por variables (kit.color / kit.css): las pone scripts/teatrino.py desde design/teatrino/catalogo.json.
export default {
  id: "cubesat",
  arma(T, kit) {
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
    const cinta = new T.BoxGeometry(0.018, 0.38, 0.05); cinta.translate(0, 0.19, 0);
    const antena = new T.Mesh(cinta, new T.MeshStandardMaterial({ color: kit.color("--ink"), roughness: 0.55, metalness: 0.35 }));
    antena.position.set(c, 0.5, -c); antena.rotation.set(-0.3, 0, -0.7);
    grupo.add(techo, piso, antena);
    grupo.rotation.z = -0.12;                                // reposa un poco ladeado

    return {
      grupo, radio: 0.87,
      poses: {
        "panel":  { az: 4, el: 2, dist: 1.62, giro: -14, mira: [0.265, 0.06, 0.5], encuadre: [0, -0.04] },   // a sangre: dentro del panel
        "heroe":  { az: 40, el: 26, dist: 10.6, giro: 0, encuadre: [0.07, 0.02] },
        "perfil": { az: 12, el: 8, dist: 8.2, giro: 0, encuadre: [0.05, 0.14] },                               // casi de frente: se lee el lado
        "arriba": { az: 62, el: 48, dist: 9.2, giro: 0, encuadre: [0, 0.02] },
        "lejos":  { az: 52, el: 20, dist: 44, giro: 0, encuadre: [0.1, -0.03] },                               // diminuto: pide aro
      },
      anclas: {
        "esquina-abajo-izq": [-0.5, -0.5, 0.5], "esquina-abajo-der": [0.5, -0.5, 0.5],
        "esquina-arriba-izq": [-0.5, 0.5, 0.5], "centro": [0, 0, 0],
      },
    };
  },
};
