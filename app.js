import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const container = document.getElementById('baiterek-canvas-container');
const loaderOverlay = document.getElementById('stageLoader');

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1c3d5e, 0.0055);

const DEFAULT_POS = new THREE.Vector3(24, 16.5, 38);
const DEFAULT_TARGET = new THREE.Vector3(0, 12.6, 0);

function getResponsiveFov(w, h) {
  const aspect = w / Math.max(1, h);
  if (aspect < 0.7) return 56;
  if (aspect < 1.0) return 46;
  return 38;
}

const camera = new THREE.PerspectiveCamera(
  getResponsiveFov(window.innerWidth, window.innerHeight),
  window.innerWidth / window.innerHeight,
  0.2,
  400
);
camera.position.copy(DEFAULT_POS);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// HDR Reflection Environment
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.95;
roomEnv.dispose();
pmremGenerator.dispose();

// Post-Processing Bloom
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34,
  0.55,
  0.78
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Orbit Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 8;
controls.maxDistance = 90;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.85;

// 360° Atmospheric Gradient Sky Dome
const skyUniforms = {
  topColor: { value: new THREE.Color(0x092c54) },
  midColor: { value: new THREE.Color(0x1a568a) },
  horizonColor: { value: new THREE.Color(0x7c8694) },
  bottomColor: { value: new THREE.Color(0x061527) },
};

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(220, 32, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.22, h);
          float t2 = smoothstep(0.18, 0.85, h);
          col = mix(horizonColor, midColor, t1);
          col = mix(col, topColor, t2);
        } else {
          col = mix(horizonColor, bottomColor, smoothstep(0.0, -0.35, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(skyDome);

// Lights
const hemiLight = new THREE.HemisphereLight(0x9bd7ff, 0x1f2d3d, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffe4b3, 2.85);
sunLight.position.set(28, 36, 26);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 110;
const d = 26;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d + 14;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x4fc3ff, 1.1);
rimLight.position.set(-28, 24, -22);
scene.add(rimLight);

const spherePointLight = new THREE.PointLight(0xffb833, 26, 26, 1.5);
spherePointLight.position.set(0, 22.1, 0);
scene.add(spherePointLight);

const uplights = [];
for (let i = 0; i < 4; i++) {
  const ang = (Math.PI / 2) * i + Math.PI / 4;
  const pl = new THREE.PointLight(0xffc35c, 12, 24, 1.6);
  pl.position.set(Math.cos(ang) * 5.2, 4.2, Math.sin(ang) * 5.2);
  scene.add(pl);
  uplights.push(pl);
}

// Pedestal Energy Rings
const baseHaloGroup = new THREE.Group();
scene.add(baseHaloGroup);

const outerRingGeo = new THREE.RingGeometry(20.6, 20.95, 96);
outerRingGeo.rotateX(-Math.PI / 2);
const outerRingMat = new THREE.MeshBasicMaterial({
  color: 0xe5b23a,
  transparent: true,
  opacity: 0.65,
  side: THREE.DoubleSide,
});
const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
outerRing.position.y = 0.03;
baseHaloGroup.add(outerRing);

const dashedRingGeo = new THREE.RingGeometry(21.7, 21.85, 96);
dashedRingGeo.rotateX(-Math.PI / 2);
const dashedRingMat = new THREE.MeshBasicMaterial({
  color: 0x00c8ff,
  transparent: true,
  opacity: 0.35,
  side: THREE.DoubleSide,
});
const dashedRing = new THREE.Mesh(dashedRingGeo, dashedRingMat);
dashedRing.position.y = 0.02;
baseHaloGroup.add(dashedRing);

// Hologram Vertical Scan Ring
const scanRingGeo = new THREE.TorusGeometry(6.2, 0.09, 12, 72);
scanRingGeo.rotateX(Math.PI / 2);
const scanRingMat = new THREE.MeshBasicMaterial({
  color: 0x00f2ff,
  transparent: true,
  opacity: 0.0,
});
const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
scene.add(scanRing);

// Rising Golden Particles
const PARTICLE_COUNT = 220;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
const pSpeeds = new Float32Array(PARTICLE_COUNT);
const pAngles = new Float32Array(PARTICLE_COUNT);
const pRadii = new Float32Array(PARTICLE_COUNT);

for (let i = 0; i < PARTICLE_COUNT; i++) {
  const r = 3.5 + Math.random() * 17.5;
  const a = Math.random() * Math.PI * 2;
  const y = 0.5 + Math.random() * 28.0;
  pRadii[i] = r;
  pAngles[i] = a;
  pSpeeds[i] = 0.45 + Math.random() * 0.9;
  pPositions[i * 3] = Math.cos(a) * r;
  pPositions[i * 3 + 1] = y;
  pPositions[i * 3 + 2] = Math.sin(a) * r;
}

const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));

function createGlowSprite() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 245, 200, 1)');
  g.addColorStop(0.35, 'rgba(245, 195, 70, 0.75)');
  g.addColorStop(1, 'rgba(245, 195, 70, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const particleMat = new THREE.PointsMaterial({
  size: 0.45,
  map: createGlowSprite(),
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  color: 0xffd76a,
});
scene.add(new THREE.Points(particleGeo, particleMat));

// Load Baiterek GLB
let baiterekRoot = null;
let currentMode = 'golden';
const originalMaterials = new Map();

const holoMaterial = new THREE.MeshStandardMaterial({
  color: 0x00d9ff,
  emissive: 0x0088cc,
  emissiveIntensity: 0.75,
  roughness: 0.2,
  metalness: 0.8,
  wireframe: true,
  transparent: true,
  opacity: 0.85,
});

const holoGoldMaterial = new THREE.MeshStandardMaterial({
  color: 0xffd15c,
  emissive: 0xffa600,
  emissiveIntensity: 1.4,
  roughness: 0.15,
  metalness: 0.9,
  transparent: true,
  opacity: 0.88,
});

new GLTFLoader().load('./assets/baiterek.glb', (gltf) => {
  baiterekRoot = gltf.scene;
  baiterekRoot.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        originalMaterials.set(child, child.material);
        if (child.material.name === 'Baiterek_Gold_Glass') {
          child.material.metalness = 0.92;
          child.material.roughness = 0.13;
          child.material.envMapIntensity = 1.45;
          child.material.emissive = new THREE.Color(0xff9d0a);
          child.material.emissiveIntensity = 0.25;
        } else if (child.material.name === 'Baiterek_Warm_Glow') {
          child.material.emissive = new THREE.Color(0xffbd42);
          child.material.emissiveIntensity = 2.4;
        } else if (child.material.name === 'Baiterek_White_Steel') {
          child.material.roughness = 0.28;
          child.material.metalness = 0.16;
        } else if (child.material.name === 'Astana_Pool_Water') {
          child.material.roughness = 0.05;
          child.material.metalness = 0.55;
          child.material.envMapIntensity = 1.3;
        }
      }
    }
  });
  scene.add(baiterekRoot);
  applyVisualMode('golden');
  loaderOverlay.classList.add('hidden');
});

function applyVisualMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  if (baiterekRoot) {
    baiterekRoot.traverse((child) => {
      if (child.isMesh && originalMaterials.has(child)) {
        child.material = originalMaterials.get(child);
      }
    });
  }

  if (mode === 'golden') {
    scene.fog.color.setHex(0x1c3d5e);
    skyUniforms.topColor.value.setHex(0x092c54);
    skyUniforms.midColor.value.setHex(0x1a568a);
    skyUniforms.horizonColor.value.setHex(0x7c8694);
    skyUniforms.bottomColor.value.setHex(0x061527);
    scene.environmentIntensity = 0.95;
    renderer.toneMappingExposure = 1.08;
    hemiLight.color.setHex(0x9bd7ff);
    hemiLight.intensity = 0.9;
    sunLight.color.setHex(0xffe4b3);
    sunLight.intensity = 2.85;
    sunLight.position.set(28, 36, 26);
    rimLight.color.setHex(0x4fc3ff);
    rimLight.intensity = 1.1;
    spherePointLight.color.setHex(0xffb833);
    spherePointLight.intensity = 26;
    uplights.forEach((l) => {
      l.color.setHex(0xffc35c);
      l.intensity = 12;
    });
    bloomPass.strength = 0.34;
    bloomPass.threshold = 0.78;
    outerRingMat.color.setHex(0xe5b23a);
    dashedRingMat.color.setHex(0x00c8ff);
    particleMat.color.setHex(0xffd76a);
    particleMat.opacity = 0.65;
    scanRingMat.opacity = 0.0;
    if (baiterekRoot) {
      baiterekRoot.traverse((c) => {
        if (c.isMesh && c.material) {
          if (c.material.name === 'Baiterek_Gold_Glass') c.material.emissiveIntensity = 0.25;
          if (c.material.name === 'Baiterek_Warm_Glow') c.material.emissiveIntensity = 2.4;
        }
      });
    }
  } else if (mode === 'night') {
    scene.fog.color.setHex(0x040e1d);
    skyUniforms.topColor.value.setHex(0x020712);
    skyUniforms.midColor.value.setHex(0x071832);
    skyUniforms.horizonColor.value.setHex(0x132c52);
    skyUniforms.bottomColor.value.setHex(0x020710);
    scene.environmentIntensity = 0.35;
    renderer.toneMappingExposure = 1.18;
    hemiLight.color.setHex(0x1c3d6e);
    hemiLight.intensity = 0.5;
    sunLight.color.setHex(0x5288d6);
    sunLight.intensity = 0.75;
    sunLight.position.set(-22, 32, -18);
    rimLight.color.setHex(0x00b4ff);
    rimLight.intensity = 1.45;
    spherePointLight.color.setHex(0xffb020);
    spherePointLight.intensity = 85;
    uplights.forEach((l) => {
      l.color.setHex(0xffa930);
      l.intensity = 65;
    });
    bloomPass.strength = 0.82;
    bloomPass.threshold = 0.44;
    outerRingMat.color.setHex(0xffc845);
    dashedRingMat.color.setHex(0x289bff);
    particleMat.color.setHex(0xffcc4d);
    particleMat.opacity = 0.95;
    scanRingMat.opacity = 0.0;
    if (baiterekRoot) {
      baiterekRoot.traverse((c) => {
        if (c.isMesh && c.material) {
          if (c.material.name === 'Baiterek_Gold_Glass') c.material.emissiveIntensity = 0.68;
          if (c.material.name === 'Baiterek_Warm_Glow') c.material.emissiveIntensity = 4.2;
        }
      });
    }
  } else if (mode === 'holo') {
    scene.fog.color.setHex(0x02121f);
    skyUniforms.topColor.value.setHex(0x010c16);
    skyUniforms.midColor.value.setHex(0x042338);
    skyUniforms.horizonColor.value.setHex(0x08405c);
    skyUniforms.bottomColor.value.setHex(0x010912);
    scene.environmentIntensity = 0.5;
    renderer.toneMappingExposure = 1.15;
    hemiLight.color.setHex(0x00e1ff);
    hemiLight.intensity = 0.7;
    sunLight.color.setHex(0x6beeff);
    sunLight.intensity = 1.2;
    rimLight.color.setHex(0x00f6ff);
    rimLight.intensity = 1.8;
    spherePointLight.color.setHex(0xffc947);
    spherePointLight.intensity = 65;
    uplights.forEach((l) => {
      l.color.setHex(0x00e5ff);
      l.intensity = 45;
    });
    bloomPass.strength = 0.95;
    bloomPass.threshold = 0.36;
    outerRingMat.color.setHex(0x00f2ff);
    dashedRingMat.color.setHex(0xffd25a);
    particleMat.color.setHex(0x00f0ff);
    particleMat.opacity = 0.95;
    scanRingMat.opacity = 0.9;
    if (baiterekRoot) {
      baiterekRoot.traverse((c) => {
        if (c.isMesh) {
          c.material = c.name === 'Baiterek_Golden_Sphere' ? holoGoldMaterial : holoMaterial;
        }
      });
    }
  }
}

// Controls
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyVisualMode(btn.dataset.mode));
});

const btnAutoRotate = document.getElementById('btnAutoRotate');
btnAutoRotate.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnAutoRotate.classList.toggle('active', controls.autoRotate);
});

let resetFlight = null;
controls.addEventListener('start', () => {
  resetFlight = null;
});

document.getElementById('btnResetCam').addEventListener('click', () => {
  resetFlight = {
    startPos: camera.position.clone(),
    startTarget: controls.target.clone(),
    progress: 0,
  };
  controls.autoRotate = true;
  btnAutoRotate.classList.add('active');
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.fov = getResponsiveFov(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  if (resetFlight) {
    resetFlight.progress = Math.min(1, resetFlight.progress + dt * 1.25);
    const t = resetFlight.progress;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(resetFlight.startPos, DEFAULT_POS, ease);
    controls.target.lerpVectors(resetFlight.startTarget, DEFAULT_TARGET, ease);
    if (resetFlight.progress >= 1) resetFlight = null;
  }

  const posAttr = particleGeo.attributes.position;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    let y = posAttr.getY(i) + pSpeeds[i] * dt * 1.1;
    pAngles[i] += dt * 0.14;
    if (y > 29.0) y = 0.5;
    posAttr.setXYZ(i, Math.cos(pAngles[i]) * pRadii[i], y, Math.sin(pAngles[i]) * pRadii[i]);
  }
  posAttr.needsUpdate = true;

  const pulse = 1.0 + Math.sin(elapsed * 2.1) * 0.012;
  baseHaloGroup.scale.set(pulse, 1, pulse);
  baseHaloGroup.rotation.y = elapsed * 0.08;

  if (currentMode === 'holo') {
    const scanPhase = (elapsed * 0.32) % 1.0;
    const scanY = 0.4 + scanPhase * 26.8;
    scanRing.position.y = scanY;
    let rScale = 1.0;
    if (scanY < 4.5) rScale = 1.25;
    else if (scanY < 16.5) rScale = 0.48;
    else rScale = 0.48 + ((scanY - 16.5) / 10.3) * 0.55;
    scanRing.scale.set(rScale, 1, rScale);
    scanRingMat.opacity = 0.85 * Math.sin(scanPhase * Math.PI);
  }

  controls.update();
  composer.render();
}

animate();
