// A Fényliget saját grafikája: minden figura kódból épített 3D modell, amelyből képet renderelünk.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

// Stúdiófény: nagy lágy ablakok a fényes felületek szép csillanásához.
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0.32, 0.36, 0.5);
  const panel = (x, y, z, w, h, i, col = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(-3, 6, 4, 5, 3, 7, 0xfff4e0); panel(6, 2, 2, 2, 5, 3, 0xbfd8ff); panel(-6, 0, 1, 1.5, 5, 2.2, 0xffd9f0);
  panel(0, -6, 2, 8, 5, 0.7, 0x8fa8ff); panel(2, 3, -6, 6, 3, 3, 0xc8b8ff);
  return new THREE.PMREMGenerator(renderer).fromScene(s, 0.03).texture;
}
const env = studio();

const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.75, ...o });
const matte = (color, o = {}) => mat(color, { roughness: 0.75, clearcoat: 0.15, clearcoatRoughness: 0.6, ...o });
const glow = (color, i = 1.6, o = {}) => mat(color, { emissive: color, emissiveIntensity: i, ...o });
const gold = (o = {}) => mat(0xffc04a, { metalness: 0.85, roughness: 0.25, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };
const sph = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const q = mesh(new THREE.SphereGeometry(r, 48, 32), m, x, y, z); q.scale.set(sx, sy, sz); return q; };
const cyl = (a, b, h, m, x, y, z, n = 40) => mesh(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z);
const cone = (r, h, m, x, y, z, n = 40) => mesh(new THREE.ConeGeometry(r, h, n), m, x, y, z);
const box = (w, h, d, m, x, y, z, r = 0.04) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
const tor = (R, r, m, x, y, z, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(R, r, 20, 64, arc), m, x, y, z);
const tube = (pts, r, m, n = 48) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, 12), m);
const lathe = (pts, m, x = 0, y = 0, z = 0, n = 64) => mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(60), n), m, x, y, z);
const grp = (...a) => { const g = new THREE.Group(); a.flat().forEach((x) => g.add(x)); return g; };
const at = (o, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.scale.multiplyScalar(s); o.rotation.set(rx, ry, rz); return o; };
const puff = (shape, depth, bevel, m) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 14, curveSegments: 48 }); g.translate(0, 0, -depth / 2); return mesh(g, m); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- Figurák ----------
const P = {};
P.berry = () => {
  const g = new THREE.Group(), m = mat(0xff1f5a, { roughness: 0.2, sheen: 0.4, sheenColor: 0xff9ab8 });
  const N = 58;
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), taper = 0.80 + 0.24 * y;
    g.add(sph(0.225, m, Math.cos(a) * q * 0.72 * taper, y * 0.74 - 0.08, Math.sin(a) * q * 0.72 * taper));
  }
  g.add(sph(0.66, mat(0xc00c40), 0, -0.05, 0));
  const lf = mat(0x58cf3c, { roughness: 0.4 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3, l = sph(0.3, lf, Math.cos(a) * 0.3, 0.8, Math.sin(a) * 0.3, 1.15, 0.26, 0.5); l.rotation.set(0, -a, -0.35); g.add(l); }
  g.add(tube([[0, 0.8, 0], [0.03, 1.0, 0], [0.13, 1.13, 0]], 0.07, lf));
  g.rotation.set(0.42, 0, -0.12); return g;
};
P.dew = () => {
  const g = grp(lathe([[0, -0.9], [0.42, -0.83], [0.74, -0.5], [0.8, -0.12], [0.6, 0.3], [0.3, 0.68], [0.1, 0.95], [0, 1.06]], mat(0x12a4ff, { roughness: 0.08, emissive: 0x0044cc, emissiveIntensity: 0.35, iridescence: 0.5 })));
  g.add(sph(0.17, new THREE.MeshBasicMaterial({ color: 0xe6fbff }), -0.36, 0.02, 0.66, 0.75, 1.35, 0.4), sph(0.08, new THREE.MeshBasicMaterial({ color: 0xe6fbff }), -0.42, -0.36, 0.62, 1, 1, 0.5));
  g.add(at(tor(0.5, 0.05, new THREE.MeshBasicMaterial({ color: 0x8fe6ff }), 0, 0, 0, 1.5), 0.02, -0.18, 0.62, 1, 0, 0, -1.6));
  g.rotation.z = -0.1; return g;
};
const heart = (s) => { const h = new THREE.Shape(); h.moveTo(0, 0); h.bezierCurveTo(-0.15 * s, 0.25 * s, -0.62 * s, 0.35 * s, -0.55 * s, 0.75 * s); h.bezierCurveTo(-0.48 * s, 1.08 * s, -0.1 * s, 1.05 * s, 0, 0.8 * s); h.bezierCurveTo(0.1 * s, 1.05 * s, 0.48 * s, 1.08 * s, 0.55 * s, 0.75 * s); h.bezierCurveTo(0.62 * s, 0.35 * s, 0.15 * s, 0.25 * s, 0, 0); return h; };
P.clover = () => {
  const g = new THREE.Group(), m = mat(0x22c944, { roughness: 0.22 }), v = mat(0xa8f56a);
  for (let i = 0; i < 4; i++) {
    const l = grp(puff(heart(0.8), 0.1, 0.15, m), at(tube([[0, 0.12, 0.2], [0, 0.35, 0.235], [0, 0.58, 0.2]], 0.032, v), 0, 0, 0));
    l.rotation.z = (i * Math.PI) / 2 + Math.PI / 4; l.position.set(-Math.sin(l.rotation.z) * 0.1, Math.cos(l.rotation.z) * 0.1, 0); g.add(l);
  }
  g.add(sph(0.16, v, 0, 0, 0.17)); g.rotation.set(-0.1, 0.12, 0.08); return g;
};
P.moon = () => {
  const s = new THREE.Shape(); s.absarc(0, 0, 0.86, 0.78, Math.PI * 2 - 0.5, false); s.absarc(0.44, 0.12, 0.6, -1.25 , 1.05, true);
  const g = grp(puff(s, 0.14, 0.17, mat(0xffd000, { roughness: 0.18, emissive: 0xffa200, emissiveIntensity: 0.55 })));
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.13 : 0.27; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  g.add(at(puff(st, 0.08, 0.08, mat(0xfff09a, { emissive: 0xffd040, emissiveIntensity: 0.6 })), 0.47, 0.2, 0.05, 1, 0, 0, 0.2));
  g.position.x = 0.02; g.rotation.set(-0.12, 0.18, 0.12); return g;
};
P.mushroom = () => {
  const g = new THREE.Group();
  g.add(lathe([[0, 1.0], [0.4, 0.92], [0.78, 0.6], [0.96, 0.16], [0.88, -0.03], [0.6, 0.0], [0.3, 0.05]], mat(0x9a35f0, { roughness: 0.2, side: 2 })));
  g.add(lathe([[0.3, 0.12], [0.29, -0.25], [0.38, -0.6], [0.36, -0.8], [0, -0.86]], mat(0xffe9d2, { roughness: 0.5 })));
  const d = mat(0xf0c8ff);
  for (const [a, e, r] of [[0, 0.62, 0.19], [-0.85, 0.42, 0.14], [0.85, 0.45, 0.15], [-0.35, 1.12, 0.13], [0.5, 1.12, 0.11], [0, 0.18, 0.09]]) {
    const R = 0.93, x = Math.sin(a) * Math.cos(e) * R, y = Math.sin(e) * R * 0.92 + 0.08, z = Math.cos(a) * Math.cos(e) * R;
    const q = sph(r, d, x * 1.02, y * 1.02, z * 1.02, 1, 1, 0.5); q.lookAt(x * 2, y * 1.8, z * 2); g.add(q);
  }
  g.rotation.set(0.22, 0, 0.1); g.position.y = -0.04; return g;
};
P.pumpkin = () => {
  const g = new THREE.Group(), m = mat(0xff7a0a, { roughness: 0.25 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35; g.add(sph(0.47, m, Math.sin(a) * 0.47, -0.08, Math.cos(a) * 0.47, 0.82, 1.45, 0.82)); }
  const s = mat(0x4faf38);
  g.add(tube([[0, 0.45, 0], [0.02, 0.75, 0], [0.18, 0.95, 0.03]], 0.11, s), tube([[0.05, 0.62, 0.1], [-0.3, 0.8, 0.25], [-0.55, 0.62, 0.35], [-0.62, 0.75, 0.38]], 0.035, s));
  g.add(at(sph(0.28, s, 0, 0, 0, 1.2, 0.25, 0.7), 0.4, 0.66, 0.25, 1, 0.3, -0.4, -0.3));
  g.rotation.set(0.3, 0, -0.06); return g;
};
// ---------- Erősítők ----------
P.beam = () => {
  const g = new THREE.Group(), c = mat(0x35e6ff, { roughness: 0.05, emissive: 0x18a8ff, emissiveIntensity: 0.6, flatShading: true });
  const core = cyl(0.42, 0.42, 0.95, c, 0, 0, 0, 6); g.add(core);
  for (const s of [1, -1]) { const t = cone(0.42, 0.62, mat(0xc9fbff, { roughness: 0.05, emissive: 0x5ae0ff, emissiveIntensity: 0.6, flatShading: true }), 0, s * 0.785, 0, 6); if (s < 0) t.rotation.z = Math.PI; g.add(t); }
  for (const y of [-0.46, 0, 0.46]) g.add(at(tor(0.43, y ? 0.085 : 0.06, gold()), 0, y, 0, 1, Math.PI / 2));
  g.rotation.set(0, 0.25, -Math.PI / 2); return grp(g);
};
P.lantern = () => {
  const g = new THREE.Group(), f = mat(0x1b9c96, { metalness: 0.4, roughness: 0.25 });
  g.add(sph(0.6, mat(0xffb030, { emissive: 0xff8a10, emissiveIntensity: 0.75, roughness: 0.15 }), 0, -0.08, 0, 1, 1.02, 1));
  g.add(lathe([[0, 0.78], [0.2, 0.74], [0.32, 0.6], [0.66, 0.42], [0.62, 0.34], [0, 0.34]], f), lathe([[0, -0.52], [0.52, -0.52], [0.62, -0.62], [0.56, -0.78], [0, -0.8]], f));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.52; g.add(tube([[Math.sin(a) * 0.58, 0.4, Math.cos(a) * 0.58], [Math.sin(a) * 0.7, -0.08, Math.cos(a) * 0.7], [Math.sin(a) * 0.55, -0.56, Math.cos(a) * 0.55]], 0.05, gold())); }
  g.add(tor(0.24, 0.055, gold(), 0, 0.9, 0), at(tor(0.63, 0.05, gold()), 0, 0.4, 0, 1, 1.57), at(tor(0.59, 0.05, gold()), 0, -0.56, 0, 1, 1.57));
  g.rotation.set(0.16, 0, 0.06); g.position.y = -0.06; return g;
};
P.firefly = () => {
  const g = new THREE.Group(), b = mat(0x3a2f7a, { roughness: 0.25 });
  g.add(sph(0.5, glow(0xd4ff3a, 0.95, { roughness: 0.2 }), 0, -0.36, 0, 1, 1.12, 0.95));
  for (const y of [-0.22, -0.5]) g.add(at(tor(y < -0.3 ? 0.485 : 0.49, 0.035, mat(0x86c81a)), 0, y, 0, 1, 1.57));
  g.add(sph(0.44, b, 0, 0.12, 0, 1, 0.75, 1), sph(0.46, b, 0, 0.5, 0.1));
  const w = mat(0xcff4ff, { roughness: 0.1, transparent: true, opacity: 0.82, emissive: 0x70c8ff, emissiveIntensity: 0.35 });
  for (const s of [1, -1]) {
    g.add(at(sph(0.5, w, 0, 0, 0, 1.0, 0.52, 0.16), s * 0.72, 0.2, -0.2, 1, 0, s * -0.3, s * 0.55), at(sph(0.36, w, 0, 0, 0, 1.0, 0.5, 0.16), s * 0.62, -0.2, -0.2, 1, 0, 0, s * -0.35));
    g.add(sph(0.16, mat(0xffffff), s * 0.18, 0.54, 0.46, 1, 1.15, 0.7), sph(0.085, mat(0x140f30, { roughness: 0.05 }), s * 0.165, 0.53, 0.57), sph(0.03, new THREE.MeshBasicMaterial({ color: 0xffffff }), s * 0.165 - 0.03, 0.575, 0.645));
    g.add(tube([[s * 0.14, 0.88, 0.1], [s * 0.2, 1.05, 0.12], [s * 0.36, 1.1, 0.14]], 0.03, b), sph(0.075, glow(0xffe25a, 0.8), s * 0.37, 1.1, 0.14));
  }
  g.position.y = -0.1; g.rotation.set(0.05, 0, 0.08); return g;
};
P.prism = () => {
  const geo = new THREE.IcosahedronGeometry(0.98, 1).toNonIndexed(), n = geo.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    const x = (geo.attributes.position.getX(i) + geo.attributes.position.getX(i + 1) + geo.attributes.position.getX(i + 2)) / 3, y = (geo.attributes.position.getY(i) + geo.attributes.position.getY(i + 1) + geo.attributes.position.getY(i + 2)) / 3;
    c.setHSL((Math.atan2(y, x) / 6.283 + 1) % 1, 1, 0.56); for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const g = grp(mesh(geo, mat(0xffffff, { vertexColors: true, roughness: 0.06, flatShading: true, iridescence: 1, envMapIntensity: 1.1 })));
  g.rotation.set(0.35, 0.3, 0.1); return g;
};
P.acorn = () => {
  const g = grp(lathe([[0, -1.0], [0.1, -0.88], [0.48, -0.62], [0.64, -0.2], [0.62, 0.2], [0, 0.25]], mat(0xf2d3a0, { roughness: 0.2 })), lathe([[0, 0.78], [0.35, 0.7], [0.7, 0.42], [0.76, 0.16], [0.66, 0.06], [0, 0.1]], matte(0x9a5a2a)));
  const b = matte(0xb87238);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 16 - j * 3; i++) { const a = ((i + (j % 2) / 2) / (16 - j * 3)) * 6.283, R = [0.74, 0.68, 0.5, 0.28][j]; g.add(sph(0.1, b, Math.sin(a) * R, 0.2 + j * 0.17, Math.cos(a) * R, 1.1, 0.8, 1)); }
  g.add(tube([[0, 0.7, 0], [0, 0.95, 0], [0.1, 1.08, 0]], 0.08, b));
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.12 : 0.26; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  g.add(at(puff(st, 0.02, 0.05, gold({ emissive: 0xffa000, emissiveIntensity: 0.4 })), 0, -0.3, 0.6, 1, 0.25));
  g.rotation.set(0.15, 0, -0.2); return g;
};
// ---------- Akadályok ----------
const planks = (hp) => {
  const g = new THREE.Group(), cs = [0xb9743c, 0xa9652f, 0xc4824a], fr = matte(0x7d4620);
  for (let i = 0; i < 3; i++) g.add(box(1.72, 0.54, 0.5, matte(cs[i]), 0, (i - 1) * 0.57, 0, 0.09));
  for (const s of [-1, 1]) { g.add(box(0.3, 1.86, 0.3, fr, s * 0.76, 0, 0.2, 0.09)); for (const t of [-1, 1]) g.add(sph(0.075, gold(), s * 0.76, t * 0.7, 0.37)); }
  if (hp >= 2) { const v = mat(0x3fae3c, { roughness: 0.4 }); g.add(tube([[-0.98, -0.5, 0.3], [-0.4, -0.05, 0.42], [0.3, 0.05, 0.42], [0.98, 0.55, 0.3]], 0.085, v)); for (const [x, y, r] of [[-0.45, 0.1, 0.6], [0.15, -0.18, -2.4], [0.55, 0.42, 0.9], [-0.7, -0.5, 2.5]]) g.add(at(sph(0.2, v, 0, 0, 0, 1.4, 0.75, 0.3), x, y, 0.46, 1, 0, 0, r)); }
  if (hp >= 3) { for (const s of [-1, 1]) g.add(box(1.86, 0.2, 0.2, mat(0x8fa3c4, { metalness: 0.8, roughness: 0.3 }), 0, s * 0.62, 0.42, 0.06)); g.add(box(0.5, 0.5, 0.24, gold(), 0, 0.02, 0.45, 0.12), sph(0.09, mat(0x3a2410), 0, 0.05, 0.57)); }
  g.rotation.x = -0.06; return g;
};
P.bark1 = () => planks(1); P.bark2 = () => planks(2); P.bark3 = () => planks(3);
const rock = (hp) => {
  let geo = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('uv').deleteAttribute('normal')); const p = geo.attributes.position; seed = 11;
  for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const s = 0.93 + rnd() * 0.12, q = 0.88 / Math.pow(Math.abs(v.x) ** 5 + Math.abs(v.y) ** 5 + Math.abs(v.z) ** 5, 0.2); v.multiplyScalar(q * s); p.setXYZ(i, v.x, v.y, v.z * 0.7); }
  geo = geo.toNonIndexed(); geo.computeVertexNormals();
  const g = grp(mesh(geo, matte(0x7f8bb0, { flatShading: true, roughness: 0.6 })));
  const r = glow(0x6fe8ff, hp > 1 ? 0.7 : 1.6);
  g.add(tor(0.32, 0.05, r, 0, 0, 0.64), tube([[0, -0.45, 0.62], [0, 0, 0.68], [0, 0.45, 0.62]], 0.045, r));
  if (hp < 2) { const k = matte(0x232842); g.add(tube([[-0.7, 0.7, 0.55], [-0.3, 0.35, 0.68], [-0.42, 0.0, 0.7], [-0.05, -0.4, 0.68], [0.1, -0.85, 0.5]], 0.05, k), tube([[0.75, 0.5, 0.5], [0.4, 0.25, 0.68], [0.5, -0.1, 0.67], [0.8, -0.35, 0.5]], 0.045, k)); }
  return g;
};
P.stone2 = () => rock(2); P.stone1 = () => rock(1);
P.hive = () => {
  const g = new THREE.Group(), R = [0.52, 0.76, 0.86, 0.78, 0.56];
  R.forEach((r, i) => g.add(at(mesh(new THREE.SphereGeometry(r, 48, 24), mat(i % 2 ? 0xffb21e : 0xffc94a, { roughness: 0.4 })), 0, 0.62 - i * 0.32, 0)));
  g.children.forEach((q, i) => q.scale.set(1, 0.28 / R[i], 0.9));
  g.add(sph(0.25, mat(0x4a2208), 0, -0.1, 0.72, 1, 1.05, 0.35), at(tor(0.26, 0.07, mat(0xe88a10)), 0, -0.1, 0.74));
  g.add(sph(0.18, mat(0xffd84a, { roughness: 0.05, emissive: 0xff9a00, emissiveIntensity: 0.4 }), 0.05, -0.42, 0.78, 0.7, 1.4, 0.6), tube([[0, 0.85, 0], [0, 1.02, 0]], 0.09, matte(0x7d4620)));
  g.rotation.x = 0.15; return g;
};
P.honey = () => { const g = grp(lathe([[0, -0.8], [0.62, -0.78], [0.78, -0.4], [0.74, 0.2], [0.52, 0.5], [0, 0.5]], mat(0xffb010, { roughness: 0.06, emissive: 0xff7a00, emissiveIntensity: 0.4 })), lathe([[0, 0.86], [0.6, 0.84], [0.66, 0.66], [0.6, 0.48], [0, 0.46]], mat(0xff5f8a)), at(box(0.8, 0.5, 0.06, matte(0xfff3d8), 0, 0, 0, 0.03), 0, -0.16, 0.84)); g.rotation.set(0.15, 0, 0.06); return g; };
// ---------- Eszközök és jelek ----------
P.hammer = () => { const w = matte(0xb06a34); const g = grp(cyl(0.1, 0.13, 1.7, w, 0, -0.3, 0), at(cyl(0.36, 0.36, 1.05, mat(0xff5277, { roughness: 0.2 })), 0, 0.55, 0, 1, 0, 0, 1.57)); for (const s of [-1, 1]) g.add(at(cyl(0.42, 0.42, 0.2, gold()), s * 0.5, 0.55, 0, 1, 0, 0, 1.57)); g.rotation.set(0.1, -0.3, -0.6); return g; };
P.cross = () => { const g = new THREE.Group(); for (const a of [0, Math.PI / 2]) { const b = P.beam(); b.scale.setScalar(0.98); b.rotation.z = a; b.position.z = a ? 0.25 : 0; g.add(b); } g.rotation.z = 0.78; return g; };
P.shuffle = () => { const g = new THREE.Group(); for (const [a, c] of [[0, 0xff5aa8], [Math.PI, 0x38c8ff]]) { const m = mat(c, { roughness: 0.2 }); const q = grp(tor(0.68, 0.16, m, 0, 0, 0, 2.2), at(cone(0.36, 0.5, m), Math.cos(2.35) * 0.68, Math.sin(2.35) * 0.68, 0, 1, 0, 0, 2.45 )); q.rotation.z = a; g.add(q); } g.rotation.x = -0.2; return g; };
P.star = () => { const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.46 : 0.92; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = grp(puff(st, 0.08, 0.18, mat(0xffd21a, { roughness: 0.15, emissive: 0xffa800, emissiveIntensity: 0.6 }))); g.rotation.set(-0.1, 0.15, 0.08); return g; };

// ---------- Bodza, a lámpásos sün ----------
function bodza(mood) {
  const g = new THREE.Group(), fur = matte(0xf3cfa4), quill = [matte(0x5c4a8c), matte(0x7a63b0), matte(0x4a3a78)], dark = mat(0x1a1230, { roughness: 0.05 });
  const body = sph(0.95, matte(0x5c4a8c), 0, 0, -0.12, 1, 1.02, 0.9); g.add(body);
  seed = 5; const N = 230;
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q);
    if (d.z > 0.42 && d.y < 0.62) continue; if (d.y < -0.8) continue;
    const s = cone(0.12, 0.42 + rnd() * 0.14, quill[(rnd() * 3) | 0], 0, 0, 0, 10);
    const dir = d.clone().add(V(0, 0.25, -0.35)).normalize();
    s.position.set(d.x * 0.98, d.y * 1.0, d.z * 0.88 - 0.12); s.quaternion.setFromUnitVectors(V(0, 1, 0), dir); g.add(s);
  }
  g.add(sph(0.72, fur, 0, 0.08, 0.36, 1.06, 0.88, 0.75), sph(0.56, matte(0xffe6c6), 0, -0.5, 0.42, 1.12, 0.85, 0.75));
  g.add(sph(0.27, matte(0xffe6c6), 0, -0.04, 0.9, 1.15, 0.8, 0.95), sph(0.115, dark, 0, 0.07, 1.16, 1.2, 0.9, 0.9));
  for (const s of [-1, 1]) {
    g.add(sph(0.2, fur, s * 0.62, 0.66, 0.36, 1, 1, 0.5), sph(0.12, matte(0xff9d9d), s * 0.62, 0.66, 0.45, 1, 1, 0.4));
    if (mood === 'happy') g.add(at(tor(0.13, 0.042, dark, 0, 0, 0, Math.PI), s * 0.31, 0.2, 0.93, 1, -0.1, s * 0.3));
    else { g.add(sph(0.155, dark, s * 0.31, 0.23, 0.85, 1, 1.2, 0.6), sph(0.055, new THREE.MeshBasicMaterial({ color: 0xffffff }), s * 0.31 - 0.04, 0.31, 0.95), sph(0.028, new THREE.MeshBasicMaterial({ color: 0xffffff }), s * 0.31 + 0.05, 0.17, 0.955)); g.add(at(box(0.24, 0.055, 0.05, matte(0x5c4a8c), 0, 0, 0, 0.025), s * 0.31, 0.5, 0.88, 1, 0, 0, s * (mood === 'sad' ? -0.4 : 0.12))); }
    g.add(sph(0.13, matte(0xff9a9a, { transparent: true, opacity: 0.75 }), s * 0.53, 0.0, 0.82, 1, 0.65, 0.35));
    g.add(sph(0.25, fur, s * 0.42, -1.0, 0.36, 1, 0.55, 1.3));
  }
  if (mood === 'sad') g.add(at(tor(0.09, 0.026, dark, 0, 0, 0, Math.PI), 0, -0.24, 1.08, 1, 0.2));
  else { g.add(at(sph(0.13, mat(0x7a1838), 0, 0, 0, 1.1, 0.75, 0.4), 0, -0.2, 1.08), sph(0.07, mat(0xff6f86), 0, -0.24, 1.13, 1.1, 0.6, 0.4)); }
  const sc = mat(0x18b8a6, { roughness: 0.5 });
  g.add(at(tor(0.63, 0.13, sc), 0, -0.4, 0.28, 1, 1.35), at(box(0.24, 0.5, 0.1, sc, 0, 0, 0, 0.05), -0.28, -0.68, 0.84, 1, -0.1, 0, 0.12));
  const up = mood === 'happy';
  const armR = up ? [[0.62, -0.42, 0.45], [0.95, -0.1, 0.6], [1.12, 0.35, 0.62]] : [[0.62, -0.42, 0.45], [0.92, -0.5, 0.7], [1.08, -0.36, 0.85]];
  g.add(tube(armR, 0.13, fur), sph(0.17, fur, ...armR[2]), tube(up ? [[-0.62, -0.42, 0.45], [-0.95, -0.1, 0.6], [-1.08, 0.3, 0.62]] : [[-0.62, -0.42, 0.45], [-0.82, -0.62, 0.65], [-0.6, -0.74, 0.85]], 0.13, fur), sph(0.16, fur, ...(up ? [-1.08, 0.3, 0.62] : [-0.6, -0.74, 0.85])));
  const L = P.lantern(); L.scale.setScalar(0.42); L.position.set(armR[2][0] + 0.03, armR[2][1] - 0.42 + (up ? 0.9 : 0), armR[2][2] + 0.1); if (mood === 'sad') L.traverse((q) => { if (q.material && q.material.emissiveIntensity > 0.5) { q.material = q.material.clone(); q.material.emissiveIntensity = 0.1; q.material.color.set(0x8f8a70); } }); g.add(L);
  g.rotation.set(0.08, mood === 'sad' ? 0.12 : -0.15, 0); return g;
}
const C = { bodza: () => bodza('idle'), bodza_happy: () => bodza('happy'), bodza_sad: () => bodza('sad') };

// ---------- A kert építményei (y=0 a talaj) ----------
const stoneM = () => matte(0x9aa0c8), wood = () => matte(0xa8683a), warm = (i = 1.5) => glow(0xffcf6a, i);
const I = {};
I.lamps = () => { const g = new THREE.Group(); for (const [x, z, h] of [[-0.8, 0.3, 1.5], [0, -0.1, 1.9], [0.8, 0.35, 1.45]]) { g.add(cyl(0.05, 0.07, h, matte(0x2f7f88), x, h / 2, z), cyl(0.18, 0.22, 0.12, stoneM(), x, 0.06, z), sph(0.24, warm(), x, h + 0.2, z), cone(0.3, 0.22, matte(0x2f7f88), x, h + 0.46, z)); } return g; };
I.bridge = () => { const g = new THREE.Group(), w = wood(); g.add(at(cyl(1.15, 1.15, 0.05, mat(0x2aa4d8, { roughness: 0.05 }), 0, 0, 0), 0, 0.03, 0, 1)); g.children[0].scale.set(1, 1, 0.6); for (let i = -6; i <= 6; i++) { const x = i * 0.18, y = 0.62 - (i * i) * 0.0125; g.add(box(0.16, 0.08, 0.75, w, x, y, 0, 0.03)); if (i % 3 === 0) for (const z of [-0.36, 0.36]) g.add(cyl(0.04, 0.04, 0.45, w, x, y + 0.2, z), sph(0.08, warm(), x, y + 0.48, z)); } for (const z of [-0.36, 0.36]) g.add(tube([[-1.08, 0.55, z], [0, 1.0, z], [1.08, 0.55, z]], 0.035, matte(0xc98a50))); return g; };
I.fountain = () => { const g = new THREE.Group(), s = stoneM(), w = mat(0x48c8ff, { roughness: 0.04, emissive: 0x2090ff, emissiveIntensity: 0.5 }); g.add(cyl(1.05, 1.12, 0.36, s, 0, 0.18, 0), cyl(0.92, 0.92, 0.05, w, 0, 0.36, 0), cyl(0.13, 0.2, 0.8, s, 0, 0.7, 0), lathe([[0, 0], [0.4, 0.05], [0.6, 0.24], [0.52, 0.24], [0, 0.12]], s, 0, 1.0, 0), cyl(0.5, 0.5, 0.03, w, 0, 1.2, 0), sph(0.16, warm(1), 0, 1.5, 0)); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.add(tube([[0, 1.62, 0], [Math.sin(a) * 0.35, 1.72, Math.cos(a) * 0.35], [Math.sin(a) * 0.68, 1.0, Math.cos(a) * 0.68], [Math.sin(a) * 0.76, 0.38, Math.cos(a) * 0.76]], 0.03, w)); } return g; };
I.greenhouse = () => { const g = new THREE.Group(), gl = mat(0xbff6e4, { transparent: true, opacity: 0.42, roughness: 0.05, emissive: 0x9affc0, emissiveIntensity: 0.28 }), f = mat(0xf4f8ff); g.add(box(1.9, 0.22, 1.3, stoneM(), 0, 0.11, 0), box(1.7, 0.9, 1.1, gl, 0, 0.66, 0)); const r = at(cyl(0.55, 0.55, 1.7, gl, 0, 0, 0), 0, 1.1, 0, 1, 0, 0, 1.57); g.add(r); for (const x of [-0.85, -0.28, 0.28, 0.85]) { g.add(at(tor(0.56, 0.035, f, 0, 0, 0, Math.PI), x, 1.1, 0, 1, 0, 1.57)); for (const z of [-0.55, 0.55]) g.add(cyl(0.035, 0.035, 0.95, f, x, 0.64, z)); } for (const [x, c] of [[-0.55, 0xff5a8a], [0, 0xffb030], [0.55, 0xa860ff]]) g.add(sph(0.26, matte(0x3cc060), x, 0.5, 0.1), sph(0.12, glow(c, 0.7), x - 0.08, 0.72, 0.25), sph(0.1, glow(c, 0.7), x + 0.12, 0.62, 0.3)); return g; };
I.mill = () => { const g = new THREE.Group(); g.add(cyl(0.42, 0.66, 1.7, matte(0xf2e3d0), 0, 0.85, 0), cone(0.58, 0.6, mat(0xe8486a), 0, 2.0, 0), box(0.3, 0.5, 0.1, wood(), 0, 0.3, 0.62), sph(0.13, warm(), 0, 1.0, 0.5, 1, 1.2, 0.5)); const h = grp(sph(0.11, gold(), 0, 0, 0)); for (let i = 0; i < 4; i++) { const b = grp(box(0.06, 1.0, 0.05, wood(), 0, 0.55, 0), box(0.26, 0.72, 0.03, matte(0xfff4dc), 0.13, 0.64, 0)); b.rotation.z = i * 1.571 + 0.4; h.add(b); } g.add(at(h, 0, 1.6, 0.66)); return g; };
I.tree = () => { const g = new THREE.Group(), l = [matte(0x2f9e68), matte(0x3fb87a), matte(0x268a5c)]; g.add(tube([[0, 0, 0], [0.08, 0.7, 0], [-0.06, 1.4, 0]], 0.24, matte(0x7a4a2c))); [[0, 2.1, 0, 0.72], [-0.6, 1.8, 0.1, 0.5], [0.62, 1.85, 0.05, 0.52], [0.25, 2.55, -0.1, 0.5], [-0.32, 2.45, 0, 0.45]].forEach(([x, y, z, r], i) => g.add(sph(r, l[i % 3], x, y, z))); g.add(box(0.8, 0.6, 0.6, matte(0xd89a5c), 0.1, 1.25, 0.45), at(cone(0.68, 0.45, mat(0xe8486a), 0, 0, 0, 4), 0.1, 1.77, 0.45, 1, 0, 0.785), box(0.22, 0.26, 0.05, warm(), -0.05, 1.27, 0.76), box(0.18, 0.36, 0.05, wood(), 0.28, 1.16, 0.76)); for (let i = 0; i < 6; i++) g.add(box(0.34, 0.045, 0.05, wood(), 0.28, 0.12 + i * 0.16, 0.66)); for (const x of [0.12, 0.44]) g.add(cyl(0.025, 0.025, 1.0, wood(), x, 0.5, 0.66)); return g; };
I.swing = () => { const g = new THREE.Group(), w = wood(); for (const s of [-1, 1]) for (const z of [-1, 1]) g.add(tube([[s * 0.85, 0, z * 0.4], [s * 0.7, 1.55, 0]], 0.06, w)); g.add(tube([[-0.8, 1.55, 0], [0.8, 1.55, 0]], 0.07, w), box(0.9, 0.09, 0.4, matte(0xff8aa8), 0, 0.5, 0.06), box(0.9, 0.36, 0.08, matte(0xff8aa8), 0, 0.72, -0.12)); for (const s of [-1, 1]) g.add(cyl(0.02, 0.02, 1.05, matte(0xf0e0c0), s * 0.4, 1.02, 0)); for (let i = -3; i <= 3; i++) g.add(sph(0.075, glow([0xff6a8a, 0xffd050, 0x60d8ff][(i + 3) % 3], 1.2), i * 0.23, 1.4 + i * i * 0.012, 0.1)); return g; };
I.hives = () => { const g = new THREE.Group(); for (const [x, z, s] of [[-0.5, 0, 0.6], [0.45, 0.2, 0.5]]) { const h = P.hive(); h.scale.setScalar(s); h.position.set(x, 0.3 + s * 0.85, z); h.rotation.x = 0; g.add(h, box(s * 1.5, 0.1, s * 1.3, wood(), x, 0.3, z)); for (const q of [-1, 1]) g.add(cyl(0.05, 0.05, 0.3, wood(), x + q * s * 0.5, 0.15, z)); } g.add(sph(0.08, warm(2), 0, 1.4, 0.4), sph(0.06, warm(2), 0.9, 1.1, 0.4)); return g; };
I.shroom = () => { const g = new THREE.Group(); const m = P.mushroom(); m.rotation.set(0, 0, 0); m.scale.set(1.15, 1.15, 1.15); m.position.y = 0.98; g.add(m, cyl(0.5, 0.56, 0.95, matte(0xffe9d2), 0, 0.48, 0), box(0.3, 0.52, 0.1, matte(0x8a4f2a), -0.12, 0.28, 0.52), sph(0.13, warm(), 0.27, 0.6, 0.46, 1, 1, 0.5), sph(0.035, gold(), -0.02, 0.28, 0.59)); g.add(cyl(0.1, 0.12, 0.45, matte(0xc87850), 0.55, 1.85, -0.2)); return g; };
I.tower = () => { const g = new THREE.Group(); const cs = [0xf6f0ff, 0x4a7fe0]; for (let i = 0; i < 5; i++) g.add(cyl(0.5 - i * 0.055, 0.555 - i * 0.055, 0.45, matte(cs[i % 2]), 0, 0.225 + i * 0.45, 0)); g.add(cyl(0.44, 0.4, 0.1, stoneM(), 0, 2.3, 0), cyl(0.25, 0.25, 0.4, glow(0xfff0a8, 2), 0, 2.54, 0), cone(0.38, 0.4, mat(0xe8486a), 0, 2.93, 0), sph(0.07, gold(), 0, 3.15, 0), box(0.26, 0.42, 0.1, wood(), 0, 0.22, 0.52), sph(0.09, warm(), 0, 1.2, 0.42, 1, 1.3, 0.5)); return g; };
I.boat = () => { const g = new THREE.Group(); const h = sph(0.8, matte(0xc0703a), 0, 0.3, 0, 1.15, 0.5, 0.55); g.add(cyl(1.15, 1.15, 0.05, mat(0x2aa4d8, { roughness: 0.05 }), 0, 0.03, 0), h, at(tor(0.66, 0.06, matte(0xf0b878)), 0, 0.46, 0, 1, 1.57), cyl(0.04, 0.04, 1.5, wood(), 0, 1.1, 0)); g.children[0].scale.z = 0.7; g.children[2].scale.set(1.25, 0.62, 1); const s = new THREE.Shape(); s.moveTo(0.06, 0); s.quadraticCurveTo(0.9, 0.2, 0.06, 1.15); s.lineTo(0.06, 0); g.add(at(puff(s, 0.01, 0.03, matte(0xfff0d8)), 0, 0.62, 0)); const s2 = new THREE.Shape(); s2.moveTo(-0.06, 0); s2.quadraticCurveTo(-0.6, 0.15, -0.06, 0.95); s2.lineTo(-0.06, 0); g.add(at(puff(s2, 0.01, 0.03, matte(0xff9ab0)), 0, 0.62, 0), sph(0.12, warm(2), -0.75, 0.75, 0.1), cyl(0.02, 0.02, 0.3, wood(), -0.75, 0.55, 0.1)); return g; };
I.balloon = () => { const g = new THREE.Group(), cs = [0xff5a7a, 0xffd050, 0x36c8c0, 0xfff0e0]; for (let i = 0; i < 12; i++) { const q = mesh(new THREE.SphereGeometry(0.85, 12, 32, (i / 12) * 6.2832, 6.2832 / 12 + 0.01), mat(cs[i % 4], { roughness: 0.35, emissive: cs[i % 4], emissiveIntensity: 0.18 }), 0, 1.9, 0); q.scale.y = 1.12; g.add(q); } g.add(cone(0.42, 0.5, mat(0xffd050, { emissive: 0xffa020, emissiveIntensity: 0.6 }), 0, 0.92, 0)); g.children[12].rotation.x = Math.PI; g.add(box(0.46, 0.36, 0.46, wood(), 0, 0.2, 0, 0.08), sph(0.1, glow(0xffa030, 2), 0, 0.55, 0)); for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) g.add(cyl(0.015, 0.015, 0.5, matte(0xf0e0c0), x, 0.58, z)); return g; };

function island() {
  const g = new THREE.Group(); seed = 3;
  const top = cyl(5, 5.1, 0.5, matte(0x3f9e6c), 0, -0.25, 0, 96); top.scale.z = 0.86; g.add(top);
  const under = lathe([[5.02, -0.35], [4.7, -1.1], [3.6, -2.1], [2.2, -3.2], [0.9, -4.1], [0, -4.4]], matte(0x6b4f7e, { side: 2, flatShading: true }), 0, 0, 0, 22); under.scale.z = 0.86; g.add(under);
  for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r = 4.75 + rnd() * 0.3; g.add(sph(0.22 + rnd() * 0.2, matte(rnd() < 0.5 ? 0x4fb87e : 0x358c60), Math.cos(a) * r, -0.08, Math.sin(a) * r * 0.86)); }
  const path = matte(0xc9b48e);
  for (const pts of [[[0, 0, 4.1], [0.3, 0, 2.6], [-0.4, 0, 1.2], [0, 0, -0.2], [0.6, 0, -1.8], [0.2, 0, -3.4]], [[-4, 0, 0.4], [-2, 0, 0.9], [-0.4, 0, 0.9], [2, 0, 0.5], [4, 0, 0.9]]]) { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); for (let i = 0; i < 26; i++) { const p = c.getPoint(i / 25); g.add(sph(0.24 + rnd() * 0.08, path, p.x + (rnd() - 0.5) * 0.22, 0, p.z + (rnd() - 0.5) * 0.16, 1.1, 0.16, 0.9)); } }
  for (let i = 0; i < 120; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 4.5, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85; if (rnd() < 0.55) g.add(cone(0.05, 0.2, matte(0x62cc88), x, 0.1, z, 6), cone(0.045, 0.15, matte(0x56bc7c), x + 0.08, 0.07, z, 6)); else g.add(sph(0.06, mat([0xff9ac0, 0xfff0a0, 0xb0a0ff][(rnd() * 3) | 0]), x, 0.1, z)); }
  for (const [x, z, s] of [[-4.2, -1.6, 0.8], [4.2, -1.7, 0.9], [-1.6, -3.7, 0.9], [1.7, -3.7, 0.75], [-4.4, 1.7, 0.6], [4.4, 1.9, 0.6]]) for (let k = 0; k < 3; k++) g.add(cone(s * (0.55 - k * 0.12), s * 0.8, matte([0x2b7f62, 0x338f6c, 0x3da078][k]), x, s * (0.5 + k * 0.45), z, 14));
  return g;
}

// ---------- Renderelés ----------
function lights(scene, soft) {
  const k = new THREE.DirectionalLight(0xfff2dd, 2.1); k.position.set(-2.5, 5, 5); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.02; k.shadow.radius = 5;
  const b = soft ? 6 : 1.8; Object.assign(k.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.1, far: 30 }); scene.add(k);
  const r = new THREE.DirectionalLight(0x8fb8ff, 1.3); r.position.set(4, 1, -3); scene.add(r);
}
function shot(obj, cam, w, h, soft) {
  const scene = new THREE.Scene(); scene.environment = env; scene.add(obj); lights(scene, soft);
  renderer.setPixelRatio(1); renderer.setSize(w, h); renderer.setClearColor(0, 0); renderer.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(renderer.domElement, 0, 0); return c;
}
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
function down(src, w, h = w) { let c = src; while (c.width / 2 >= w) { const [d, x] = cv(c.width / 2, c.height / 2); x.drawImage(c, 0, 0, d.width, d.height); c = d; } const [d, x] = cv(w, h); x.drawImage(c, 0, 0, w, h); return d; }
function tint(src, color) { const [c, x] = cv(src.width, src.height); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c; }

const OUT = { berry: '#7d0430', dew: '#04408f', clover: '#085a26', moon: '#a04a00', mushroom: '#40108a', pumpkin: '#8f2c00' };
function piece(name, size = 192, span = 1.2) {
  const cam = new THREE.OrthographicCamera(-span, span, span, -span, 0.1, 30); cam.position.set(0, 0, 10);
  const big = shot(P[name](), cam, 1024, 1024), s = down(big, size), [c, x] = cv(size);
  // finom sötét körvonal és vetett árnyék az olvashatóságért
  const o = tint(s, OUT[name] || '#2a1a4a'), t = size * 0.014;
  x.save(); x.shadowColor = 'rgba(8,4,30,.55)'; x.shadowBlur = size * 0.045; x.shadowOffsetY = size * 0.028; x.drawImage(o, 0, 0); x.restore();
  for (let i = 0; i < 16; i++) x.drawImage(o, Math.cos(i * 0.3927) * t, Math.sin(i * 0.3927) * t);
  x.drawImage(s, 0, 0); return c;
}
function web(size = 192) {
  const [c, x] = cv(size), m = size / 2; x.translate(m, m); x.lineCap = 'round'; x.shadowColor = 'rgba(10,6,40,.8)'; x.shadowBlur = 5;
  const R = m * 0.93, n = 8, pt = (i, r) => { const a = (i / n) * 6.2832 + 0.39; const k = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [Math.cos(a) * r * R / k * 0.96, Math.sin(a) * r * R / k * 0.96]; };
  x.fillStyle = 'rgba(225,235,255,.2)'; x.beginPath(); x.roundRect(-R, -R, 2 * R, 2 * R, size * 0.16); x.fill();
  x.strokeStyle = 'rgba(245,250,255,.95)';
  x.lineWidth = size * 0.022; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(...pt(i, 1)); x.stroke(); }
  x.lineWidth = size * 0.017; for (const r of [0.28, 0.52, 0.76, 0.98]) { x.beginPath(); for (let i = 0; i <= n; i++) { const p = pt(i, r); if (!i) x.moveTo(...p); else { const q = pt(i - 0.5, r * 0.84); x.quadraticCurveTo(q[0], q[1], ...p); } } x.stroke(); }
  return c;
}
function moss(layer, size = 192) {
  const [c, x] = cv(size); seed = 21 + layer; const cols = layer === 2 ? ['#0c6a55', '#12876a', '#1ba67e', '#3bd49b'] : ['#1f8f3f', '#32b24c', '#55cf58', '#a4f07a'];
  x.fillStyle = cols[0]; x.beginPath(); x.roundRect(2, 2, size - 4, size - 4, size * 0.14); x.fill(); x.save(); x.clip();
  for (let k = 1; k < 4; k++) for (let i = 0; i < 95 - k * 18; i++) { const a = rnd() * size, b = rnd() * size, r = size * (0.085 - k * 0.017); x.fillStyle = cols[k]; x.globalAlpha = 0.85; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.globalAlpha = 1; for (let i = 0; i < (layer === 2 ? 9 : 5); i++) { const a = size * (0.1 + rnd() * 0.8), b = size * (0.1 + rnd() * 0.8); x.fillStyle = layer === 2 ? '#c6fff0' : '#fff7b0'; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(a + Math.cos(q * 1.257) * size * 0.022, b + Math.sin(q * 1.257) * size * 0.022, size * 0.017, 0, 7); x.fill(); } x.fillStyle = '#ffb030'; x.beginPath(); x.arc(a, b, size * 0.013, 0, 7); x.fill(); }
  x.restore(); x.strokeStyle = layer === 2 ? 'rgba(120,255,220,.7)' : 'rgba(190,255,140,.6)'; x.lineWidth = size * 0.02; x.beginPath(); x.roundRect(4, 4, size - 8, size - 8, size * 0.13); x.stroke(); return c;
}

function sky(w, h, kind) {
  const [c, x] = cv(w, h); seed = 9;
  const g = x.createLinearGradient(0, 0, 0, h); const st = kind === 'board' ? ['#1b1450', '#2c2378', '#24507f', '#133f52'] : ['#0f0d3c', '#2a2174', '#5a3f9c', '#2f6f94'];
  st.forEach((q, i) => g.addColorStop(i / 3, q)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const rad = (a, b, r, col) => { const q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, w, h); };
  x.globalCompositeOperation = 'lighter'; rad(w * (kind === 'board' ? 0.82 : 0.17), h * 0.17, w * 0.7, 'rgba(255,190,140,.28)'); rad(w * 0.1, h * 0.35, w * 0.8, 'rgba(120,80,255,.25)'); rad(w * 0.6, h * 0.8, w * 0.9, 'rgba(30,190,190,.2)');
  for (let i = 0; i < 150; i++) { const r = rnd() * 1.8 + 0.5; x.globalAlpha = 0.25 + rnd() * 0.7; x.fillStyle = '#fff'; x.beginPath(); x.arc(rnd() * w, rnd() * h * 0.62, r, 0, 7); x.fill(); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  const mx = w * (kind === 'board' ? 0.82 : 0.17), my = h * (kind === 'board' ? 0.165 : 0.185), mr = w * 0.085; x.shadowColor = '#ffe2a8'; x.shadowBlur = 70; x.fillStyle = '#fff1cf'; x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill(); x.shadowBlur = 0; x.fillStyle = 'rgba(235,200,150,.5)'; for (const [a, b, r] of [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.17], [0.3, -0.35, 0.12]]) { x.beginPath(); x.arc(mx + a * mr, my + b * mr, r * mr, 0, 7); x.fill(); }
  const hills = (y, amp, col, f) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 60; i++) x.lineTo((i / 60) * w, y + Math.sin(i * f + y) * amp + Math.sin(i * f * 2.3) * amp * 0.4); x.lineTo(w, h); x.fill(); };
  const trees = (y, s, col, n) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const a = ((i + rnd() * 0.8) / n) * w * 1.1 - w * 0.05, q = s * (0.7 + rnd() * 0.6), b = y + rnd() * s * 0.2; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(a, b - q * (1.7 - k * 0.4)); x.quadraticCurveTo(a + q * 0.15, b - q * (0.95 - k * 0.35), a + q * (0.32 + k * 0.1), b - q * (0.8 - k * 0.4)); x.lineTo(a - q * (0.32 + k * 0.1), b - q * (0.8 - k * 0.4)); x.quadraticCurveTo(a - q * 0.15, b - q * (0.95 - k * 0.35), a, b - q * (1.7 - k * 0.4)); x.fill(); } } };
  if (kind === 'board') { hills(h * 0.6, 26, 'rgba(60,70,150,.55)', 0.12); trees(h * 0.68, 120, 'rgba(38,62,125,.75)', 16); hills(h * 0.68, 18, 'rgba(38,62,125,.75)', 0.2); trees(h * 0.84, 170, 'rgba(20,50,88,.85)', 12); hills(h * 0.84, 20, 'rgba(20,50,88,.95)', 0.16); trees(h * 1.02, 220, '#0c2b48', 9); }
  else for (let i = 0; i < 16; i++) { const a = rnd() * w, b = h * (0.62 + rnd() * 0.4), r = w * (0.12 + rnd() * 0.2); const q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, 'rgba(190,180,255,.3)'); q.addColorStop(1, 'rgba(190,180,255,0)'); x.fillStyle = q; x.fillRect(0, 0, w, h); }
  return c;
}

export const ITEMS = [ // név, x, z, méret, magasság
  ['lamps', -0.9, 3.0, 0.85, 0], ['bridge', 2.3, 2.7, 1.0, 0], ['shroom', -2.9, 2.0, 0.95, 0], ['fountain', 0.1, 0.55, 1.0, 0], ['swing', 3.4, 0.95, 0.9, 0], ['hives', -3.7, 0.1, 0.9, 0],
  ['greenhouse', 1.9, -1.0, 1.05, 0], ['tree', -1.75, -1.0, 1.15, 0], ['mill', 3.5, -1.9, 1.05, 0], ['boat', -3.5, -2.0, 0.8, 0], ['tower', 0.15, -3.0, 1.15, 0], ['balloon', -2.7, -3.0, 1.0, 2.6]];
function garden(out) {
  const W = 1100, H = 1300, half = 5.6, cam = new THREE.OrthographicCamera(-half, half, half * H / W, -half * H / W, 0.1, 60);
  cam.position.set(0, 13, 18); cam.lookAt(0, 0.6, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  out.island = down(shot(island(), cam, W * 2, H * 2, true), W, H);
  const meta = {};
  for (const [n, x, z, s, y] of ITEMS) {
    const o = at(I[n](), x, y, z, s * 1.12, 0, n === 'lamps' || n === 'bridge' ? 0.15 : 0, 0), full = down(shot(o, cam, W * 2, H * 2, true), W, H);
    const d = full.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 6) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, [c, q] = cv(w, h); q.drawImage(full, -x0, -y0); out['g_' + n] = c; meta[n] = [x0 / W, y0 / H, w / W, h / H];
  }
  return { ratio: W / H, items: meta, order: [...ITEMS].sort((a, b) => a[2] - b[2]).map((i) => i[0]) };
}

window.make = (part) => {
  const out = {}; let meta = null;
  if (part === 'pieces') { for (const n of Object.keys(P)) out[n] = piece(n, 192, { cross: 1.45, hammer: 1.35, firefly: 1.32, bark1: 1.0, bark2: 1.02, bark3: 1.02, stone1: 1.02, stone2: 1.02, pumpkin: 1.17, prism: 1.12 }[n] || 1.2); out.web = web(); out.moss1 = moss(1); out.moss2 = moss(2); }
  if (part === 'char') for (const n of Object.keys(C)) { const cam = new THREE.OrthographicCamera(-1.55, 1.55, 1.55, -1.55, 0.1, 30); cam.position.set(0, 0.5, 10); cam.lookAt(0, 0.08, 0); out[n] = down(shot(C[n](), cam, 2048, 2048), 640); }
  if (part === 'garden') meta = garden(out);
  if (part === 'sky') { out.bg_board = sky(900, 1800, 'board'); out.bg_home = sky(900, 1800, 'home'); }
  if (part === 'icon') {
    const cam = new THREE.OrthographicCamera(-1.55, 1.55, 1.55, -1.55, 0.1, 30); cam.position.set(0, 0.5, 10); cam.lookAt(0, 0.08, 0); const b = shot(C.bodza_happy(), cam, 2048, 2048);
    for (const [n, s, k] of [['icon-512', 512, 0.9], ['icon-192', 192, 0.9], ['apple-touch-icon', 180, 0.9], ['maskable-512', 512, 0.7]]) { const [c, x] = cv(s); const g = x.createRadialGradient(s / 2, s * 0.45, 0, s / 2, s / 2, s * 0.75); g.addColorStop(0, '#ffd76a'); g.addColorStop(0.35, '#e0659a'); g.addColorStop(1, '#2a1a78'); x.fillStyle = g; x.fillRect(0, 0, s, s); const q = s * k; x.drawImage(down(b, Math.min(1024, Math.ceil(q))), (s - q) / 2, (s - q) / 2 + s * 0.02, q, q); out[n] = c; }
  }
  const files = {}; for (const [n, c] of Object.entries(out)) files[n] = c.toDataURL(part === 'icon' ? 'image/png' : 'image/webp', part === 'sky' ? 0.86 : 0.92);
  return { files, meta };
};
window.ready = true;
