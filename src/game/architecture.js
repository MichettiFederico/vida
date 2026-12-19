import * as THREE from 'three';
export function builder({
  scene,
  mat,
  box,
  wood,
  stone,
  windowMat,
  registerObstacle,
  obstacles,
  doors,
  flowers,
  smoke,
  tileTex,
  brickTex,
  rng,
}) {
  return function house(p, i) {
    if (p.id === 'park') return;
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    scene.add(g);
    const w = p.id === 'warehouse' ? 12 : p.id === 'school' ? 11 : 8.6,
      d = 8,
      h = i % 3 === 1 ? 4.2 : 3.45;
    const masonry = mat(p.color),
      trim = mat(0xf1dfba),
      glass = mat(0x344349, 0.22);
    if (i % 2 || p.id === 'bakery') {
      masonry.map = brickTex;
      masonry.color.set(0xfff8ed);
      masonry.bumpMap = brickTex;
      masonry.bumpScale = 0.065;
    }
    function wall(x, z, width, depth) {
      box(g, width, h, depth, masonry, x, h / 2, z);
      registerObstacle(p.x + x, p.z + z, width, depth, 0);
    }
    wall(0, -4, w, 0.2);
    for (const s of [-1, 1]) {
      wall((s * w) / 2, 0, 0.2, d);
      wall(s * (w / 4 + 0.4), 4, w / 2 - 0.8, 0.2);
      box(g, 0.18, h, 0.18, trim, (s * w) / 2, h / 2, 4.12);
      box(g, 0.15, 2.68, 0.15, trim, s * (w / 2 - 0.25), 1.35, 5.28);
      box(g, 0.12, 2.61, 0.18, trim, s * 0.78, 1.31, 4.12);
      const x = s * w * 0.29;
      box(g, 2.07, 1.87, 0.13, wood, x, 1.77, 4.16);
      box(
        g,
        1.85,
        1.68,
        0.1,
        p.id === 'bakery' || i % 3 === 1 ? windowMat : glass,
        x,
        1.77,
        4.25,
      );
      for (const dy of [-0.84, 0, 0.84])
        box(g, 2, 0.062, 0.1, trim, x, 1.77 + dy, 4.34);
      for (const dx of [-0.92, 0, 0.92])
        box(g, 0.061, 1.76, 0.1, trim, x + dx, 1.77, 4.34);
      for (const dx of [-1.23, 1.23])
        box(g, 0.41, 1.88, 0.13, wood, x + dx, 1.77, 4.22);
      box(g, 2.24, 0.12, 0.42, trim, x, 0.87, 4.36);
      for (const z of [-2, 1.6]) {
        box(g, 0.15, 1.77, 1.6, trim, s * (w / 2 + 0.11), 1.83, z);
        box(g, 0.17, 1.58, 1.43, glass, s * (w / 2 + 0.14), 1.83, z);
        box(g, 0.21, 1.67, 0.065, trim, s * (w / 2 + 0.16), 1.83, z);
        box(g, 0.21, 0.065, 1.6, trim, s * (w / 2 + 0.16), 1.83, z);
      }
      for (let j = 0; j < 5; j++)
        flowers.push([
          p.x + s * (1.48 + j * 0.68),
          p.z + 5.95,
          0.63 + rng() * 0.55,
        ]);
    }
    box(g, 1.65, h - 2.53, 0.2, masonry, 0, (h + 2.53) / 2, 4);
    box(g, w + 0.35, 0.12, d + 1.65, wood, 0, 0.065, 0.71);
    box(g, w + 0.4, 0.14, 1.95, wood, 0, 2.87, 4.7).rotation.x = 0.22;
    const door = box(g, 1.49, 2.45, 0.11, wood, 0, 1.32, 4);
    box(door, 0.12, 0.12, 0.13, trim, 0.55, 0, 0.11);
    box(door, 0.98, 0.73, 0.08, glass, 0, 0.53, 0.08);
    const blocker = { x: p.x, z: p.z + 4, w: 1.5, d: 0.11 };
    obstacles.push(blocker);
    doors.push({ width: w, x: p.x, z: p.z + 4, door, blocker, place: p });
    const rise = i % 2 ? 1.9 : 2.58,
      half = 4.55,
      length = Math.hypot(rise, half);
    const roofing = mat(
      i % 2 || p.id === 'bakery' ? 0x8f9ca0 : 0xffffff,
      0.77,
      0.1,
    );
    if (!(i % 2) && p.id !== 'bakery') {
      roofing.map = tileTex;
      roofing.bumpMap = tileTex;
      roofing.bumpScale = 0.08;
    }
    for (const s of [-1, 1]) {
      const angle = s * Math.atan2(rise, half);
      box(
        g,
        w + 1,
        0.17,
        length,
        roofing,
        0,
        h + rise / 2,
        (s * half) / 2,
      ).rotation.x = angle;
      box(g, w + 1, 0.16, 0.14, trim, 0, h, s * half);
      if (i % 2 || p.id === 'bakery')
        for (let j = -w / 2; j < w / 2; j += 0.43)
          box(
            g,
            0.036,
            0.2,
            length,
            roofing,
            j,
            h + rise / 2,
            (s * half) / 2,
          ).rotation.x = angle;
      const shape = new THREE.Shape();
      shape.moveTo(-4, 0);
      shape.lineTo(4, 0);
      shape.lineTo(0, rise);
      shape.closePath();
      const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(p.color));
      face.rotation.y = (s * Math.PI) / 2;
      face.position.set((s * w) / 2, h, 0);
      g.add(face);
    }
    box(g, 0.71, 2.1, 0.7, wood, -2.3, h + rise, -1);
    box(g, 0.86, 0.17, 0.84, trim, -2.3, h + rise + 1, -1);
    smoke.push({ x: p.x - 2.3, y: h + rise + 1.1, z: p.z - 1 });
    box(g, w, 0.14, d, trim, 0, h, 0);
    box(g, 0.62, 0.18, 0.62, windowMat, 0, h - 0.2, 0);
    const bed = p.id === 'home';
    box(g, 3, bed ? 0.48 : 1, 0.96, wood, 0, bed ? 0.36 : 0.6, -1.5);
    box(g, 3.1, 0.16, 1.07, bed ? trim : stone, 0, bed ? 0.66 : 1.15, -1.5);
    registerObstacle(p.x, p.z - 1.5, 3.1, 1.07, 0);
    if (bed) box(g, 0.63, 0.2, 0.72, trim, -1, 0.82, -1.5);
    for (let k = 0; k < 3; k++)
      box(g, 4, 0.09, 0.6, wood, 0, 0.88 + k * 0.65, -3.55);
    if (p.id === 'bakery') {
      for (let k = 0; k < 15; k++) {
        const loaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.19, 10, 6),
          mat(0xd88a3b),
        );
        loaf.scale.set(1.35, 0.75, 0.97);
        loaf.position.set(
          ((k % 5) - 2) * 0.64,
          1.07 + Math.floor(k / 5) * 0.65,
          -3.55,
        );
        g.add(loaf);
      }
    }
    if (p.id === 'home') {
      for (const side of [-1, 1]) {
        box(g, 3, 0.085, 0.11, trim, side * 2.55, 1.02, 5.31);
        for (let j = 0; j < 11; j++)
          box(
            g,
            0.067,
            0.89,
            0.067,
            trim,
            side * (1.08 + j * 0.29),
            0.57,
            5.31,
          );
        registerObstacle(p.x + side * 2.55, p.z + 5.31, 3, 0.13, 0);
        const xx = side * 2.4;
        box(g, 1.56, 1.45, 1.94, masonry, xx, h + 1.14, 2.48);
        box(g, 1.16, 1.18, 0.1, trim, xx, h + 1.19, 3.49);
        box(g, 1, 1, 0.1, glass, xx, h + 1.19, 3.56);
        for (const a of [-1, 1]) {
          box(
            g,
            1.08,
            0.115,
            2.46,
            roofing,
            xx + a * 0.455,
            h + 2.07,
            2.5,
          ).rotation.z = -a * 0.5;
          box(g, 1, 0.046, 0.09, trim, xx, h + 1.19 + a * 0.18, 3.66);
        }
        box(g, 0.049, 1, 0.09, trim, xx, h + 1.19, 3.66);
      }
    }
    if (p.id === 'bakery') {
      const bulb = new THREE.MeshBasicMaterial({ color: 0xffe8ac });
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const x = s * (1.82 + j * 0.69);
          box(g, 0.025, 0.42, 0.025, wood, x, 2.54, 4.72);
          const lamp = new THREE.Mesh(
            new THREE.SphereGeometry(0.095, 10, 8),
            bulb,
          );
          lamp.position.set(x, 2.3, 4.72);
          g.add(lamp);
          if (j === 0) box(g, 1.96, 0.09, 0.46, wood, s * 2.56, 1.31, 4.53);
          for (const y of [1.48]) {
            const bun = new THREE.Mesh(
              new THREE.SphereGeometry(0.18, 10, 7),
              mat(0xeb9637),
            );
            bun.scale.set(1.6, 0.71, 1);
            bun.position.set(x, y, 4.54);
            g.add(bun);
          }
        }
    }
    if (p.name && p.id !== 'home') {
      const c = document.createElement('canvas');
      c.width = 768;
      c.height = 96;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#30261d';
      ctx.fillRect(0, 0, 768, 96);
      ctx.fillStyle = '#ffdfa2';
      ctx.font = 'bold 54px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText(p.name.toUpperCase(), 384, 68, 733);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      box(
        g,
        4.1,
        0.52,
        0.1,
        new THREE.MeshBasicMaterial({ map }),
        0,
        2.76,
        5.71,
      );
    }
  };
}
