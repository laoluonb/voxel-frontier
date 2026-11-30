import * as THREE from 'three';

const TAU = Math.PI * 2;
const TILE = 64;
const CLOUD_ROWS = 5;
const CLOUD_PIECES = 5;
const smooth = THREE.MathUtils.smoothstep;

const color = (value) => new THREE.Color(value);
const palette = {
  dayTop: color('#63a6d5'),
  dayHorizon: color('#d4ebea'),
  dayGround: color('#aac7c0'),
  nightTop: color('#101b34'),
  nightHorizon: color('#405673'),
  nightGround: color('#293d57'),
  twilight: color('#ffc096'),
  eveningTop: color('#7c89b8'),
  sun: color('#fff1c6'),
  eveningSun: color('#ffd097'),
  moon: color('#cadaea'),
  dayCloud: color('#fff3dc'),
  nightCloud: color('#465775'),
  eveningCloud: color('#f6c3ac'),
};

const skyVertex = `
  varying vec3 vSkyDirection;
  void main() {
    vSkyDirection = position;
    // The sky rotates with the camera without inheriting its translation.
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position.z = gl_Position.w;
  }
`;

const skyFragment = `
  varying vec3 vSkyDirection;
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 ground;
  uniform vec3 sunDirection;
  uniform vec3 sunColor;
  uniform vec3 moonColor;
  uniform vec3 twilightColor;
  uniform float twilight;
  uniform float sunVisibility;
  uniform float moonVisibility;
  void main() {
    vec3 ray = normalize(vSkyDirection);
    float high = pow(clamp(ray.y * 1.36, 0.0, 1.0), 0.63);
    vec3 sky = mix(horizon, zenith, high);
    sky = mix(sky, ground, smoothstep(0.0, 0.44, -ray.y));

    float facing = dot(ray, sunDirection);
    vec3 horizontal = normalize(cross(vec3(0.0, 1.0, 0.0), sunDirection));
    vec3 vertical = cross(sunDirection, horizontal);
    vec2 atSun = vec2(dot(ray, horizontal), dot(ray, vertical)) / max(facing, 0.01);
    float square = max(abs(atSun.x), abs(atSun.y));
    float sunset = pow(max(facing, 0.0), 3.0) * (1.0 - smoothstep(0.0, 0.52, abs(ray.y)));
    sky = mix(sky, twilightColor, sunset * twilight * 0.82);
    sky = mix(sky, sunColor, pow(max(facing, 0.0), 36.0) * sunVisibility * 0.27);
    sky = mix(sky, sunColor, (1.0 - smoothstep(0.026, 0.029, square)) * step(0.0, facing) * sunVisibility);

    float moonFacing = -facing;
    vec2 atMoon = vec2(dot(ray, horizontal), dot(ray, vertical)) / max(moonFacing, 0.01);
    float moonSquare = max(abs(atMoon.x), abs(atMoon.y));
    vec2 crater = abs(atMoon - vec2(-0.006, 0.004));
    float craterShade = 1.0 - smoothstep(0.003, 0.004, max(crater.x, crater.y));
    float moonDisc = (1.0 - smoothstep(0.017, 0.019, moonSquare)) * step(0.0, moonFacing);
    sky = mix(sky, moonColor, pow(max(moonFacing, 0.0), 90.0) * moonVisibility * 0.11);
    sky = mix(sky, moonColor * (0.91 - craterShade * 0.22), moonDisc * moonVisibility);
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;

function randomFrom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeStars() {
  const random = randomFrom(531163);
  const positions = [];
  const brightness = [];
  for (let index = 0; index < 220; index++) {
    const angle = random() * TAU;
    const y = 0.12 + random() * 0.88;
    const radius = Math.sqrt(1 - y * y);
    positions.push(Math.cos(angle) * radius * 140, y * 140, Math.sin(angle) * radius * 140);
    brightness.push(0.2 + random() ** 2 * 0.8);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('brightness', new THREE.Float32BufferAttribute(brightness, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { visibility: { value: 0 } },
    vertexShader: `
      attribute float brightness;
      varying float vBrightness;
      void main() {
        vBrightness = brightness;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w;
        gl_PointSize = mix(1.0, 2.5, brightness);
      }
    `,
    fragmentShader: `
      uniform float visibility;
      varying float vBrightness;
      void main() {
        gl_FragColor = vec4(0.72, 0.83, 1.0, vBrightness * visibility * 0.77);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  stars.renderOrder = -40;
  return stars;
}

function makeClouds() {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const normals = geometry.getAttribute('normal');
  const shades = [];
  for (let vertex = 0; vertex < normals.count; vertex++) {
    const y = normals.getY(vertex);
    const shade = y > 0 ? 1 : y < 0 ? 0.69 : normals.getZ(vertex) < 0 ? 0.79 : 0.88;
    shades.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  const clouds = new THREE.InstancedMesh(geometry, material, CLOUD_ROWS ** 2 * CLOUD_PIECES);
  clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clouds.frustumCulled = false;
  return clouds;
}

export function createAtmosphere(scene) {
  const root = new THREE.Group();
  root.visible = false;
  const uniforms = {
    zenith: { value: palette.dayTop.clone() },
    horizon: { value: palette.dayHorizon.clone() },
    ground: { value: palette.dayGround.clone() },
    sunDirection: { value: new THREE.Vector3(1, 0, 0) },
    sunColor: { value: palette.sun.clone() },
    moonColor: { value: palette.moon },
    twilightColor: { value: palette.twilight },
    twilight: { value: 0 },
    sunVisibility: { value: 0 },
    moonVisibility: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(148, 24, 12), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  }));
  sky.renderOrder = -50;
  sky.frustumCulled = false;
  const stars = makeStars();
  const clouds = makeClouds();
  root.add(sky, stars, clouds);
  scene.add(root);

  const transform = new THREE.Object3D();
  let lastTileX = Infinity;
  let lastTileZ = Infinity;
  let clockMinutes = 0;
  let lastMinutes = null;

  function placeClouds(tileX, tileZ) {
    if (tileX === lastTileX && tileZ === lastTileZ) return;
    lastTileX = tileX;
    lastTileZ = tileZ;
    let instance = 0;
    const reach = Math.floor(CLOUD_ROWS / 2);
    for (let z = tileZ - reach; z <= tileZ + reach; z++) {
      for (let x = tileX - reach; x <= tileX + reach; x++) {
        const random = randomFrom(Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 83492791);
        if (random() < 0.18) continue;
        const centerX = (x + 0.16 + random() * 0.68) * TILE;
        const centerZ = (z + 0.16 + random() * 0.68) * TILE;
        const centerY = 104 + Math.floor(random() * 10);
        const size = 0.74 + random() * 0.65;
        for (let piece = 0; piece < CLOUD_PIECES; piece++) {
          const offset = piece === 0 ? 0 : (piece <= 2 ? -1 : 1) * (5 + random() * 7) * size;
          transform.position.set(centerX + offset, centerY + (piece % 2) * 0.8, centerZ + (random() - 0.5) * 8);
          transform.scale.set((piece === 0 ? 15 : 7 + random() * 4) * size, 1.1 + random() * 1.3, (5 + random() * 6) * size);
          transform.updateMatrix();
          clouds.setMatrixAt(instance++, transform.matrix);
        }
      }
    }
    clouds.count = instance;
    clouds.instanceMatrix.needsUpdate = true;
  }

  function setPalette(environment = {}) {
    if (environment.daySky) palette.dayTop.set(environment.daySky);
    if (environment.nightSky) palette.nightTop.set(environment.nightSky);
    if (environment.dayFog) palette.dayHorizon.set(environment.dayFog);
    if (environment.nightFog) palette.nightHorizon.set(environment.nightFog);
    if (environment.groundLight) palette.dayGround.set(environment.groundLight);
  }

  function update(minutes, daylight, cameraPosition, inMine) {
    if (lastMinutes === null) clockMinutes = minutes;
    else clockMinutes += THREE.MathUtils.euclideanModulo(minutes - lastMinutes + 720, 1440) - 720;
    lastMinutes = minutes;
    root.visible = !inMine;
    if (inMine) return;

    const angle = (minutes - 360) / 1440 * TAU;
    const altitude = Math.sin(angle);
    const twilight = (1 - smooth(Math.abs(altitude), 0.025, 0.34)) * smooth(daylight, 0.02, 0.77);
    uniforms.zenith.value.copy(palette.nightTop).lerp(palette.dayTop, daylight).lerp(palette.eveningTop, twilight * 0.36);
    uniforms.horizon.value.copy(palette.nightHorizon).lerp(palette.dayHorizon, daylight).lerp(palette.twilight, twilight * 0.19);
    uniforms.ground.value.copy(palette.nightGround).lerp(palette.dayGround, daylight);
    uniforms.sunDirection.value.set(-Math.cos(angle) * 0.92, altitude * 0.84, -0.38).normalize();
    uniforms.sunVisibility.value = smooth(altitude, -0.04, 0.09);
    uniforms.sunColor.value.copy(palette.sun).lerp(palette.eveningSun, twilight);
    uniforms.twilight.value = twilight;

    const night = 1 - smooth(daylight, 0.02, 0.30);
    uniforms.moonVisibility.value = night * smooth(-altitude, 0.02, 0.16);
    stars.visible = night > 0.004;
    stars.material.uniforms.visibility.value = night;
    clouds.material.color.copy(palette.nightCloud).lerp(palette.dayCloud, daylight).lerp(palette.eveningCloud, twilight * 0.49);
    const driftX = clockMinutes * 0.10;
    const driftZ = clockMinutes * 0.04;
    clouds.position.set(driftX, 0, driftZ);
    placeClouds(Math.floor((cameraPosition.x - driftX) / TILE), Math.floor((cameraPosition.z - driftZ) / TILE));
  }

  return { update, horizonColor: uniforms.horizon.value, setPalette };
}
