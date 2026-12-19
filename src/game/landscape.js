import * as T from 'three';
export function landscape(scene, rng, treeSpots, flowers, smoke) {
  const sky = new T.Mesh(
    new T.SphereGeometry(102, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { light: { value: 1 } },
      vertexShader:
        'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 ray;uniform float light;
 float hash(vec2 v){return fract(sin(dot(v,vec2(44.7,91.3)))*8721.3);}
 float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
 void main(){
 vec3 v=normalize(ray);float d=distance(v,normalize(vec3(.156,.26,-1.)));
 vec3 col=mix(vec3(1.,.79,.6),vec3(.36,.57,.76),smoothstep(0.,.68,v.y));
 vec2 p=v.xz*2./max(.03,v.y);float cloud=.6*noise(p)+.27*noise(2.8*p)+.13*noise(p*9.);
 col=mix(col,vec3(1.,.9,.82),smoothstep(.48,.76,cloud)*.61);
 col+=vec3(1.,.65,.28)*(.62*exp(-d*6.)+1.8*exp(-d*48.)+step(d,.026));
 gl_FragColor=vec4(mix(vec3(.062,.095,.17),col,light),1.);
 }`,
    }),
  );
  scene.add(sky);
  function canvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c.getContext('2d');
  }
  function tex(ctx) {
    const map = new T.CanvasTexture(ctx.canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const ctx = canvas(512);
  // Layered sprays of leaves, shaded underneath, on intersecting planes per branch.
  for (let n = 0; n < 125; n++) {
    const angle = rng() * 6.28,
      r = Math.sqrt(rng()) * 190,
      x = 256 + Math.cos(angle) * r,
      y = 256 + Math.sin(angle) * r * 0.82;
    for (let k = 0; k < 140; k++) {
      const a = rng() * 6.28,
        r2 = Math.sqrt(rng()) * 60,
        dy = Math.sin(a) * r2;
      ctx.fillStyle =
        'hsl(' +
        (62 + rng() * 32) +
        ',35%,' +
        (19 + (450 - y) * 0.045 - dy * 0.18 + rng() * 9) +
        '%)';
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(a) * r2,
        y + dy,
        4 + rng() * 6,
        2 + rng() * 3,
        a,
        0,
        6.29,
      );
      ctx.fill();
    }
  }
  const leaves = new T.MeshBasicMaterial({
    map: tex(ctx),
    side: T.DoubleSide,
    alphaTest: 0.38,
  });
  const stem = new T.MeshLambertMaterial({ color: 0x503b2b });
  const dummy = new T.Object3D();
  const batches = [],
    sectors = [];
  function batch(geometry, material, count) {
    const cells = new Map();
    batches.push(() => {
      for (const items of cells.values()) {
        const mesh = new T.InstancedMesh(geometry, material, items.length);
        mesh.castShadow = material === stem || material === leaves;
        items.forEach(([matrix, color], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, new T.Color(color ?? 0xffffff));
        });
        mesh.computeBoundingSphere();
        scene.add(mesh);
        sectors.push([
          mesh,
          material === leaves || material === stem ? 78 : 27,
        ]);
      }
    });
    return (x, y, z, w, h, d, rot = 0, tilt = 0, color) => {
      const key = Math.floor(x / 32) + ',' + Math.floor(z / 32);
      if (!cells.has(key)) cells.set(key, []);
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, rot, tilt, 'YXZ');
      dummy.updateMatrix();
      cells.get(key).push([dummy.matrix.clone(), color]);
    };
  }
  const branch = batch(
    new T.CylinderGeometry(0.55, 1, 1, 7),
    stem,
    treeSpots.length * 6,
  );
  const crown = batch(
    new T.PlaneGeometry(),
    leaves,
    treeSpots.length * 10 + flowers.length * 2,
  );
  for (const [x, z, s] of treeSpots) {
    branch(x, 2 * s, z, 0.33 * s, 4 * s, 0.33 * s);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + x,
        b = j === 4 ? 0 : 0.86,
        h = (j === 4 ? 6 : 4 + rng()) * s;
      const dx = Math.cos(a) * Math.sin(b) * 2.4 * s,
        dz = -Math.sin(a) * Math.sin(b) * 2.4 * s;
      branch(
        x + dx * 0.5,
        h - 1.3 * s,
        z + dz * 0.5,
        0.15 * s,
        3.3 * s,
        0.15 * s,
        a,
        -b,
      );
      for (let k = 0; k < 2; k++)
        crown(
          x + dx,
          h,
          z + dz,
          s * 6,
          s * 5.7,
          1,
          a + k * 1.57,
          0,
          j % 2 ? 0xd6d9bb : 0xffffff,
        );
    }
  }
  const buds = batch(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial(),
    flowers.length * 10,
  );
  for (const [x, z, s] of flowers) {
    for (const a of [0, 1.57]) crown(x, s * 0.33, z, s * 1.9, s * 1.45, 1, a);
    const color = [0xe68857, 0xfbf1d1, 0xa4a3ed, 0xbe344d][
      Math.floor(rng() * 4)
    ];
    for (let k = 0; k < 5; k++)
      buds(
        x + (rng() - 0.5) * s,
        s * (0.53 + rng() * 0.42),
        z + (rng() - 0.5) * s,
        0.055,
        0.07,
        0.055,
        0,
        0,
        color,
      );
  }
  batches.forEach((fn) => fn());
  const puff = canvas(64),
    gradient = puff.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(1, '#fff0');
  puff.fillStyle = gradient;
  puff.fillRect(0, 0, 64, 64);
  const positions = new T.BufferAttribute(
    new Float32Array(smoke.length * 11 * 3),
    3,
  );
  const mist = new T.Points(
    new T.BufferGeometry().setAttribute('position', positions),
    new T.PointsMaterial({
      map: tex(puff),
      size: 2.5,
      opacity: 0.3,
      transparent: true,
      depthWrite: false,
    }),
  );
  mist.frustumCulled = false;
  scene.add(mist);
  return (camera, t, light) => {
    for (const [mesh, limit] of sectors)
      mesh.visible =
        mesh.boundingSphere.center.distanceTo(camera.position) <
        limit + mesh.boundingSphere.radius;
    leaves.color.setScalar(0.15 + light * 0.79);
    sky.position.copy(camera.position);
    sky.material.uniforms.light.value = light;
    for (let i = 0; i < positions.count; i++) {
      const p = smoke[Math.floor(i / 11)],
        f = ((i % 11) + t * 1.6) % 11;
      positions.setXYZ(
        i,
        p.x + f * f * 0.018 + 0.18 * Math.sin(f + t),
        p.y + f * 0.45,
        p.z + 0.2 * Math.cos(f + t),
      );
    }
    positions.needsUpdate = true;
  };
}
