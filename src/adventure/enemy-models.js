import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const palettes = {
  rail_walker: {
    role: 'miner', cloth: 0x355468, trim: 0x597a87, shadow: 0x202c38, skin: 0xb49075,
    metal: 0x929b98, accent: 0xe7ac46, light: 0xffe6a0, width: 0.33, build: 1,
  },
  gate_warden: {
    role: 'warden', cloth: 0x225e62, trim: 0x497e7b, shadow: 0x172f40, skin: 0x72b6ae,
    metal: 0x83a39b, accent: 0x78cdbd, light: 0xaaf4df, width: 0.38, build: 1.05,
  },
  dock_brute: {
    role: 'brute', cloth: 0x6c393e, trim: 0x9c5044, shadow: 0x343342, skin: 0x9f7167,
    metal: 0x9892a0, accent: 0xc98858, light: 0xffc079, width: 0.44, build: 1.13,
  },
  elite_orange: {
    role: 'elite', cloth: 0x414966, trim: 0x605c78, shadow: 0x272638, skin: 0xa4806f,
    metal: 0xb2847a, accent: 0xf2944c, light: 0xffdc83, width: 0.40, build: 1.09,
  },
};

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const diamondGeometry = new THREE.OctahedronGeometry(1);
const lampMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
const blueprints = new Map();

function block(parts, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, diamond = false) {
  parts.push({ color, x, y, z, w, h, d, rx, ry, rz, diamond });
}

function crystal(parts, color, x, y, z, w, h, d, rz = 0) {
  block(parts, color, x, y, z, w, h, d, 0, Math.PI / 4, rz, true);
}

function assemble(parts) {
  if (!parts.length) return null;
  const layers = parts.map(({ color, x, y, z, w, h, d, rx, ry, rz, diamond }) => {
    const source = diamond ? diamondGeometry : boxGeometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.scale(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const { r, g, b } = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) { colors[i] = r; colors[i + 1] = g; colors[i + 2] = b; }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const geometry = mergeGeometries(layers);
  layers.forEach((layer) => layer.dispose());
  return geometry;
}

function buildBlueprint(type) {
  const { role, cloth, trim, shadow, skin, metal, accent, light, width, build } = palettes[type] || palettes.rail_walker;
  const torso = [], head = [], eyes = [], leg = [], leftArm = [], rightArm = [], tool = [], toolLight = [];
  const brim = role === 'miner';
  const teal = role === 'warden';
  const heavy = role === 'brute';
  const elite = role === 'elite';
  const w = width * 2;

  block(torso, cloth, 0, 1.19, 0, w, 0.73, 0.48);
  block(torso, shadow, 0, 0.86, 0, w + 0.04, 0.21, 0.5);
  block(torso, metal, 0, 0.91, 0.263, 0.15, 0.12, 0.034);
  block(torso, accent, 0, 0.91, 0.283, 0.067, 0.054, 0.018);
  block(torso, trim, 0, 1.48, 0.01, w * 0.72, 0.17, 0.49);
  if (brim || heavy) {
    block(torso, brim ? accent : shadow, -0.19, 1.2, 0.255, 0.12, 0.59, 0.046, 0, 0, -0.5);
    block(torso, trim, 0.14, 1.17, 0.265, 0.2, 0.21, 0.055);
    block(torso, metal, 0.14, 1.24, 0.298, 0.14, 0.035, 0.015);
    block(torso, shadow, 0, 1.29, -0.26, w * 0.7, 0.47, 0.18);
    block(torso, trim, 0, 1.33, -0.361, w * 0.54, 0.32, 0.045);
  }
  if (teal || elite) {
    for (const s of [-1, 1]) {
      block(torso, shadow, s * 0.16, 1.21, 0.252, 0.17, 0.47, 0.063, 0, 0, s * 0.38);
      block(torso, metal, s * 0.19, 1.29, 0.288, 0.13, 0.31, 0.036, 0, 0, s * 0.38);
    }
    crystal(torso, accent, 0, 1.22, 0.30, 0.12, 0.16, 0.07);
    crystal(torso, light, 0, 1.23, 0.35, 0.057, 0.09, 0.033);
    if (teal) for (const s of [-1, 1]) {
      block(torso, shadow, s * 0.17, 1.24, -0.34, 0.22, 0.59, 0.27);
      block(torso, trim, s * 0.17, 1.25, -0.49, 0.16, 0.49, 0.06);
      block(torso, metal, s * 0.17, 1.39, -0.49, 0.19, 0.08, 0.07);
    }
  }

  const headWidth = heavy ? 0.61 : 0.56;
  block(head, shadow, 0, 0.12, 0, headWidth + 0.04, 0.49, 0.5);
  block(head, teal ? trim : skin, 0, 0.103, 0.08, headWidth - 0.09, 0.36, 0.38);
  if (teal) {
    block(head, metal, 0, 0.15, 0.263, 0.5, 0.24, 0.058);
    block(head, shadow, 0, 0.15, 0.302, 0.42, 0.18, 0.045);
    block(head, trim, 0, -0.015, 0.29, 0.22, 0.1, 0.12);
    for (const s of [-1, 1]) {
      block(head, metal, s * 0.249, 0.035, 0.19, 0.085, 0.135, 0.22);
      block(eyes, light, s * 0.105, 0.169, 0.332, 0.105, 0.049, 0.02);
    }
  } else {
    for (const s of [-1, 1]) {
      block(head, shadow, s * 0.106, 0.16, 0.28, 0.12, 0.068, 0.026);
      if (elite) block(eyes, light, s * 0.102, 0.153, 0.299, 0.073, 0.031, 0.009);
      else {
        block(head, 0xf4d7aa, s * 0.103, 0.151, 0.296, 0.072, 0.043, 0.011);
        block(head, 0x202532, s * 0.103 + 0.014, 0.15, 0.304, 0.024, 0.041, 0.009);
      }
      if (heavy || elite) block(head, shadow, s * 0.107, 0.201, 0.289, 0.14, 0.04, 0.05, 0, 0, s * 0.18);
    }
    block(head, skin, 0, 0.09, 0.29, 0.08, 0.09, 0.074);
    block(head, shadow, 0, 0.001, 0.278, heavy ? 0.27 : 0.20, 0.087, 0.08);
    block(head, heavy ? metal : trim, 0, -0.005, 0.325, 0.14, 0.034, 0.019);
  }
  if (brim) {
    block(head, accent, 0, 0.315, 0, 0.65, 0.21, 0.58);
    block(head, 0xad7431, 0, 0.254, 0.061, 0.73, 0.055, 0.65);
    block(head, shadow, 0, 0.335, 0.309, 0.21, 0.15, 0.08);
    block(eyes, light, 0, 0.335, 0.358, 0.14, 0.088, 0.035);
  } else if (elite) {
    block(head, metal, 0, 0.322, 0, 0.67, 0.097, 0.52);
    crystal(head, accent, 0, 0.408, 0.2, 0.137, 0.25, 0.135);
    crystal(eyes, light, 0, 0.416, 0.274, 0.066, 0.16, 0.062);
    for (const s of [-1, 1]) crystal(head, accent, s * 0.26, 0.349, 0.08, 0.105, 0.17, 0.12, -s * 0.38);
  } else {
    block(head, teal ? trim : shadow, 0, 0.312, -0.009, headWidth + 0.11, 0.178, 0.54);
    block(head, heavy ? accent : metal, 0, 0.323, 0.266, teal ? 0.59 : 0.49, 0.075, 0.047);
    if (heavy) block(head, metal, -0.202, 0.077, 0.281, 0.12, 0.105, 0.055, 0, 0, 0.35);
  }

  block(leg, cloth, 0, -0.262, 0, heavy ? 0.285 : 0.253, 0.5, 0.27);
  block(leg, trim, 0, -0.389, 0.112, heavy ? 0.28 : 0.23, 0.15, 0.115);
  block(leg, shadow, 0, -0.64, 0.051, heavy ? 0.31 : 0.275, 0.248, 0.39);
  block(leg, metal, 0, -0.656, 0.234, heavy ? 0.25 : 0.207, 0.087, 0.037);
  block(leg, shadow, 0, -0.758, 0.048, heavy ? 0.32 : 0.285, 0.05, 0.4);

  for (const [arm, s] of [[leftArm, -1], [rightArm, 1]]) {
    block(arm, trim, 0, -0.21, 0, heavy ? 0.275 : 0.24, 0.42, 0.29);
    block(arm, shadow, 0, -0.43, 0.007, heavy ? 0.26 : 0.223, 0.27, 0.265);
    block(arm, heavy || teal ? metal : accent, 0, -0.417, 0.035, heavy ? 0.282 : 0.235, 0.103, 0.279);
    block(arm, heavy ? skin : shadow, 0, -0.58, 0.032, heavy ? 0.24 : 0.204, 0.183, 0.223);
    if (!brim) {
      block(arm, shadow, s * 0.03, -0.008, 0, heavy ? 0.36 : 0.295, 0.19, 0.35);
      block(arm, metal, s * 0.041, 0.026, 0.053, heavy ? 0.355 : 0.25, 0.128, 0.29);
      block(arm, accent, s * 0.052, 0.011, 0.209, heavy ? 0.23 : 0.19, 0.042, 0.027);
      if (elite) crystal(arm, accent, s * 0.065, 0.112, 0, 0.125, 0.153, 0.15, -s * 0.34);
    }
  }

  // Weapon meshes share the arm pose but are separate from its damage volume.
  if (brim) {
    block(tool, 0x75503a, 0, -0.588, 0.292, 0.095, 0.09, 0.59, 0.18);
    block(tool, metal, 0, -0.62, 0.583, 0.44, 0.104, 0.115, 0, 0.17, -0.12);
    for (const s of [-1, 1]) block(tool, metal, s * 0.205, -0.661, 0.593, 0.17, 0.077, 0.11, 0, 0, -s * 0.6);
  } else if (teal) {
    block(tool, metal, 0, -0.593, 0.267, 0.102, 0.10, 0.48);
    block(tool, shadow, 0, -0.592, 0.505, 0.235, 0.13, 0.21);
    for (const s of [-1, 1]) {
      block(tool, accent, s * 0.119, -0.586, 0.601, 0.085, 0.144, 0.245);
      block(tool, metal, s * 0.103, -0.585, 0.712, 0.12, 0.14, 0.076);
    }
  } else if (heavy) {
    block(tool, 0x62463c, 0, -0.585, 0.319, 0.122, 0.12, 0.64);
    block(tool, shadow, 0, -0.585, 0.651, 0.39, 0.33, 0.32);
    block(tool, metal, 0, -0.585, 0.659, 0.46, 0.147, 0.343);
    block(tool, accent, 0, -0.585, 0.83, 0.26, 0.069, 0.015);
  } else {
    block(tool, shadow, 0, -0.59, 0.226, 0.105, 0.098, 0.385);
    block(tool, metal, 0, -0.59, 0.422, 0.31, 0.138, 0.115);
    crystal(tool, accent, 0, -0.563, 0.756, 0.143, 0.128, 0.53);
    crystal(toolLight, light, 0, -0.481, 0.745, 0.077, 0.063, 0.37);
  }
  return {
    build,
    width,
    torso: assemble(torso), head: assemble(head), eyes: assemble(eyes), leg: assemble(leg),
    leftArm: assemble(leftArm), rightArm: assemble(rightArm), tool: assemble(tool), toolLight: assemble(toolLight),
  };
}

function makePart(parent, geometry, material, x = 0, y = 0, z = 0, castsShadow = true) {
  if (!geometry) return null;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castsShadow;
  parent.add(mesh);
  return mesh;
}

export function createEnemyModel(type, phase) {
  if (!blueprints.has(type)) blueprints.set(type, buildBlueprint(type));
  const model = blueprints.get(type);
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  body.scale.setScalar(model.build);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x9ebadc, emissiveIntensity: 0.10 });
  const torso = makePart(body, model.torso, material);
  const head = makePart(body, model.head, material, 0, 1.66);
  makePart(head, model.eyes, lampMaterial, 0, 0, 0, false);
  const leftLeg = makePart(body, model.leg, material, -model.width * 0.54, 0.78);
  const rightLeg = makePart(body, model.leg, material, model.width * 0.54, 0.78);
  const leftArm = makePart(body, model.leftArm, material, -model.width - 0.108, 1.48);
  const rightArm = makePart(body, model.rightArm, material, model.width + 0.108, 1.48);
  makePart(rightArm, model.tool, material);
  makePart(rightArm, model.toolLight, lampMaterial, 0, 0, 0, false);
  const damageParts = [torso, head, leftLeg, rightLeg, leftArm, rightArm];
  for (const part of damageParts) if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
  return { group, body, material, head, leftLeg, rightLeg, leftArm, rightArm, damageParts, phase };
}

export function animateEnemyModel(model, delta, moving, windup, swing, hit, frozen) {
  if (!frozen) model.phase += delta * (moving ? 10 : 2.4);
  const step = moving && !frozen ? Math.sin(model.phase) : 0;
  const recoil = hit / 0.18;
  const strike = Math.sin(swing * Math.PI / 2);
  model.body.position.y = moving && !frozen ? Math.abs(step) * 0.047 : 0;
  model.body.rotation.x = windup * 0.13 - strike * 0.15 - recoil * 0.16;
  model.body.rotation.z = frozen ? Math.sin(frozen * 11) * 0.04 : recoil * 0.095;
  model.head.rotation.x = windup * -0.14 + recoil * 0.22;
  model.head.rotation.y = moving && !frozen ? step * 0.11 : 0;
  model.leftLeg.rotation.x = step * 0.51;
  model.rightLeg.rotation.x = -step * 0.51;
  model.leftArm.rotation.x = -step * 0.38 - windup * 0.52 - strike * 0.59;
  model.rightArm.rotation.x = step * 0.34 - 0.13 - windup * 1.35 - strike * 0.63;
  model.leftArm.rotation.z = -0.06 - windup * 0.21;
  model.rightArm.rotation.z = 0.06 + windup * 0.32;
  model.material.emissive.setHex(frozen ? 0x66caff : hit > 0 ? 0xff9079 : windup ? 0xffa259 : 0x9ebadc);
  model.material.emissiveIntensity = frozen ? 0.52 : hit > 0 ? 0.12 + recoil * 0.83 : 0.10 + windup * 0.24;
}

const localRay = new THREE.Ray();
const transform = new THREE.Matrix4();
const point = new THREE.Vector3();
const broadCenter = new THREE.Vector3();
const hitBounds = new THREE.Box3();

export function intersectEnemyModel(model, ray, maxDistance, result) {
  broadCenter.copy(model.group.position);
  broadCenter.y += 1.2;
  if (ray.distanceSqToPoint(broadCenter) > 2.56) return Infinity;
  model.group.updateWorldMatrix(true, true);
  let closest = Infinity;
  for (const part of model.damageParts) {
    localRay.copy(ray).applyMatrix4(transform.copy(part.matrixWorld).invert());
    hitBounds.copy(part.geometry.boundingBox).expandByScalar(0.055);
    if (!localRay.intersectBox(hitBounds, point)) continue;
    point.applyMatrix4(part.matrixWorld);
    const distance = point.distanceTo(ray.origin);
    if (distance > maxDistance || distance >= closest) continue;
    closest = distance;
    result.copy(point);
  }
  return closest;
}
