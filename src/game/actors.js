import * as T from 'three';
function shape(group, geo, color, x, y, z) {
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color, roughness: 0.63 }),
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  group.add(m);
  return m;
}
export function sedan(scene) {
  const g = new T.Group();
  scene.add(g);
  const block = (x, y, z, w, h, d, color) =>
    shape(g, new T.BoxGeometry(w, h, d), color, x, y, z);
  const paint = 0x477070,
    chrome = 0xc0c3b5,
    glass = 0x233a42;
  block(0, 0.6, 0, 1.79, 0.59, 4.13, paint);
  block(0, 0.91, 0, 1.72, 0.09, 4.02, paint);
  block(0, 1.17, 0.14, 1.52, 0.52, 1.93, glass);
  block(0, 1.47, 0.14, 1.62, 0.1, 2.09, paint);
  for (const side of [-1, 1]) {
    block(0, 0.45, side * 2.09, 1.86, 0.13, 0.13, chrome);
    block(0, 1.19, 0.14 + side * 1.07, 1.52, 0.58, 0.06, glass).rotation.x =
      -side * 0.5;
    block(side * 0.89, 0.79, 0, 0.03, 0.04, 4.1, chrome);
    block(side * 0.78, 1.18, 0.25, 0.06, 0.56, 0.08, chrome);
    block(side * 0.94, 1.07, -0.74, 0.2, 0.14, 0.1, paint);
    for (const end of [-1, 1]) {
      block(
        0.78 * side,
        1.19,
        0.14 + end * 1.07,
        0.06,
        0.6,
        0.06,
        chrome,
      ).rotation.x = -end * 0.5;
      block(
        0.64 * side,
        0.71,
        end * 2.075,
        0.34,
        0.17,
        0.05,
        end > 0 ? 0xa32d21 : 0xffedbd,
      );
      for (const [r, x, c] of [
        [0.345, 0.842, 0x222222],
        [0.19, 0.87, chrome],
      ])
        shape(
          g,
          new T.CylinderGeometry(r, r, 0.23, 20),
          c,
          x * side,
          0.36,
          1.35 * end,
        ).rotation.z = Math.PI / 2;
    }
  }
  return g;
}
export function human(scene, p, index) {
  const g = new T.Group();
  scene.add(g);
  const skin = [0xc78762, 0x995b42, 0xe3b792][index],
    hair = [0x432f23, 0x292221, 0x887568][index];
  function oval(parent, x, y, z, w, h, d, color) {
    const m = shape(parent, new T.SphereGeometry(1, 12, 9), color, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  oval(g, 0, 1.13, 0, 0.235, 0.37, 0.148, p.shirt);
  oval(g, 0, 1.46, 0, 0.078, 0.13, 0.077, skin);
  oval(g, 0, 1.63, 0, 0.134, 0.178, 0.145, skin);
  oval(g, 0, 1.72, -0.023, 0.147, 0.121, 0.155, hair);
  oval(g, 0, 1.61, 0.14, 0.023, 0.035, 0.028, skin);
  const limbs = [];
  for (const s of [-1, 1]) {
    oval(g, 0.053 * s, 1.65, 0.131, 0.013, 0.009, 0.009, hair);
    const leg = new T.Group(),
      arm = new T.Group();
    g.add(leg, arm);
    limbs.push({ s, leg, arm });
    leg.position.set(s * 0.103, 0.9, 0);
    arm.position.set(0.228 * s, 1.355, 0);
    shape(leg, new T.CapsuleGeometry(0.09, 0.65, 4, 8), 0x323d49, 0, -0.406, 0);
    oval(leg, 0, -0.82, 0.042, 0.095, 0.075, 0.16, 0x483728);
    shape(arm, new T.CapsuleGeometry(0.076, 0.37, 4, 8), p.shirt, 0, -0.185, 0);
    oval(arm, 0, -0.512, 0, 0.052, 0.117, 0.059, skin);
  }
  const origin = p.x;
  return (t, player, dt) => {
    const close = Math.hypot(p.x - player.x, p.z - player.z) < 3;
    const target = origin + Math.sin(0.29 * t + index) * 3;
    const dx = close ? 0 : Math.max(-dt, Math.min(dt, target - p.x));
    p.x += dx;
    g.position.set(p.x, 0.01, p.z);
    g.rotation.y = close
      ? Math.atan2(player.x - p.x, player.z - p.z)
      : (Math.sign(dx) * Math.PI) / 2;
    for (const { s, leg, arm } of limbs) {
      leg.rotation.x =
        s * Math.sin(t * 6) * Math.min(0.36, (Math.abs(dx) / (dt || 1)) * 0.4);
      arm.rotation.x = -leg.rotation.x * 0.8;
    }
  };
}
