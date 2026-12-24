// Objeto del teatrino: «quetzal1», el satélite Quetzal-1 de la Universidad del Valle de Guatemala (1 unidad = el lado
// del cubo). Es un objeto REAL: solo dibuja los rasgos de su ficha (quetzal1.json → rasgos), y cada uno se respalda en
// el TRABAJO que lo use (TT4). No lleva letras, emblemas ni banderas: el nombre va en la etiqueta. Los colores y el
// largo de las antenas no constan en ninguna fuente con texto: son de maqueta.
// Contrato de un objeto: arma(T, kit, opciones) → { grupo, reposo?, acciones? }  (ver objetos/cubesat.js).
// Colores solo por variables (kit.color / kit.css): las pone scripts/teatrino.py desde la ficha del catálogo.
export default {
  id: "quetzal1",
  arma(T, kit) {
    const grupo = new T.Group();
    const alu = new T.MeshStandardMaterial({ color: kit.color("--obj-aluminio"), metalness: 0.55, roughness: 0.42 });

    // un panel solar fijo: la placa y sus celdas, una sobre otra (en la cara de abajo, una sola: arriba va la cámara).
    // Cada celda es un rectángulo ancho con las dos esquinas de arriba recortadas y su filo claro.
    function pintaPanel(celdas) {
      return (g, n) => {
        const celda = kit.color("--obj-celda"), luz = kit.color("--obj-celda-luz"), r = kit.azar(41 + celdas);
        g.fillStyle = kit.css("--obj-placa"); g.fillRect(0, 0, n, n);
        const mx = n * 0.075, my = n * 0.07, hueco = n * 0.075, cw = n - 2 * mx, ch = (n - 2 * my - hueco) / 2, kx = cw * 0.17, ky = ch * 0.3;
        for (let i = 2 - celdas; i < 2; i++) {
          const x = mx, y = my + i * (ch + hueco);
          g.save();
          g.beginPath();
          g.moveTo(x, y + ky); g.lineTo(x + kx, y); g.lineTo(x + cw * 0.42, y); g.lineTo(x + cw * 0.5, y + ky * 0.55); g.lineTo(x + cw * 0.58, y);
          g.lineTo(x + cw - kx, y); g.lineTo(x + cw, y + ky); g.lineTo(x + cw, y + ch); g.lineTo(x, y + ch); g.closePath();
          const d = g.createLinearGradient(x, y, x + cw, y + ch), tono = 0.16 + r() * 0.1;
          d.addColorStop(0, "#" + celda.clone().lerp(luz, tono + 0.3).getHexString());
          d.addColorStop(1, "#" + celda.clone().lerp(luz, tono * 0.4).getHexString());
          g.fillStyle = d; g.fill();
          g.strokeStyle = kit.css("--obj-linea"); g.globalAlpha = 0.62; g.lineWidth = n / 230; g.lineJoin = "round"; g.stroke();
          g.clip();
          g.globalAlpha = 0.1; g.lineWidth = Math.max(1, n / 1400);
          g.beginPath();
          for (let xx = x + n / 120; xx < x + cw; xx += n / 110) { g.moveTo(xx, y); g.lineTo(xx, y + ch); }
          g.stroke();
          g.restore();
          g.fillStyle = kit.css("--obj-linea"); g.globalAlpha = 0.8;   // las pestañas de soldadura sobre cada celda
          for (const q of [0.3, 0.7]) g.fillRect(x + cw * q - n * 0.02, y - n * 0.034, n * 0.04, n * 0.026);
          g.globalAlpha = 1;
        }
      };
    }

    grupo.add(new T.Mesh(new T.BoxGeometry(0.93, 0.93, 0.93), new T.MeshStandardMaterial({ color: kit.color("--obj-nucleo"), roughness: 0.9 })));
    const g = 0.085, c = 0.5 - g / 2, alto = 1.135;          // cuatro rieles en las aristas verticales, más largos que el cuerpo
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const riel = new T.Mesh(new T.BoxGeometry(g, alto, g), alu); riel.position.set(a * c, 0, b * c); grupo.add(riel);
    }
    const vidrio = { roughness: 0.74, metalness: 0.08, clearcoat: 0.1, clearcoatRoughness: 0.5 };   // poco brillo: que las celdas se lean
    const dos = new T.MeshPhysicalMaterial(Object.assign({ map: kit.textura(2048, pintaPanel(2)) }, vidrio));
    const una = new T.MeshPhysicalMaterial(Object.assign({ map: kit.textura(2048, pintaPanel(1)) }, vidrio));
    const lado = 1 - 2 * g + 0.004, hondo = 0.5 - 0.012;
    for (let i = 0; i < 4; i++) {                            // las cuatro caras de los lados
      const p = new T.Mesh(new T.PlaneGeometry(lado, 0.99), dos);
      p.rotation.y = i * Math.PI / 2;
      p.position.set(Math.sin(i * Math.PI / 2) * hondo, 0, Math.cos(i * Math.PI / 2) * hondo);
      grupo.add(p);
    }
    const marco = new T.MeshStandardMaterial({ color: kit.color("--obj-placa"), roughness: 0.7, metalness: 0.2 });
    for (const s of [-1, 1]) {                               // arriba, dos celdas; abajo, una celda y la cámara
      const base = new T.Mesh(new T.BoxGeometry(0.99, 0.02, 0.99), marco); base.position.y = s * 0.49; grupo.add(base);
      const p = new T.Mesh(new T.PlaneGeometry(lado, lado), s > 0 ? dos : una);
      p.rotation.x = -s * Math.PI / 2; p.position.y = s * 0.502; grupo.add(p);
    }
    const aro = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.05, 40), alu); aro.position.set(0, -0.515, 0.2);   // la cámara, en la mitad sin celda
    const lente = new T.Mesh(new T.CylinderGeometry(0.115, 0.115, 0.056, 40),
      new T.MeshPhysicalMaterial({ color: kit.color("--obj-lente"), roughness: 0.08, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }));
    lente.position.set(0, -0.517, 0.2);
    grupo.add(aro, lente);

    // cuatro antenas que salen de la cara de arriba, una por lado, inclinadas en cruz. Plegadas, bajan pegadas a su
    // cara, junto a un riel.
    const varilla = new T.CylinderGeometry(0.013, 0.013, 1, 10); varilla.translate(0, 0.5, 0);
    const oro = new T.MeshStandardMaterial({ color: kit.color("--obj-antena"), metalness: 0.7, roughness: 0.35 });
    const antenas = [];
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const pivote = new T.Group(); pivote.position.set(x * 0.535 - z * 0.36, 0.505, z * 0.535 + x * 0.36);
      const bisagra = new T.Mesh(new T.BoxGeometry(0.07, 0.035, 0.07), alu);
      pivote.add(bisagra, new T.Mesh(varilla, oro));
      grupo.add(pivote); antenas.push({ pivote, x, z });
    }
    const PLEGADA = Math.PI, ABIERTA = Math.PI / 4;
    const ponAntenas = (k) => { const f = PLEGADA + (ABIERTA - PLEGADA) * k; for (const a of antenas) a.pivote.rotation.set(a.z * f, 0, -a.x * f); };
    ponAntenas(1);

    return {
      grupo,
      reposo() { ponAntenas(1); },
      acciones: { antenas(u, d) { const de = d.de == null ? 0 : d.de, a = d.a == null ? 1 : d.a; ponAntenas(de + (a - de) * u); } },
    };
  },
};
