import * as THREE from 'https://cdn.skypack.dev/three@0.128.0';
import { initGuiAndControls } from './quantum-gui.js';
import { createBackgroundEffects, updateParticles, updateTrail, initializeTrail } from './quantum_map.js';
import { createMotionState, updateNucleusMotion } from './quantum_movement.js';

const sceneHost = document.getElementById('scene3d');
if (!sceneHost) {
    console.error('Fatal: #scene3d container not found. Check HTML structure.');
    throw new Error('Missing scene3d container');
}

// Quantum state
let energyLevel = 1;
let excitationPercent = 0;
let orbitalType = 's';
let orbitals = ['s', 'p', 'd', 'f'];
let orbitalIndex = 0;
let zoomLevel = 1;

const orbitProfile = {
    s: { eccentricity: 0.05, inclination: 0.15, swirl: 0.2 },
    p: { eccentricity: 0.22, inclination: 0.5, swirl: 0.55 },
    d: { eccentricity: 0.35, inclination: 0.8, swirl: 0.8 },
    f: { eccentricity: 0.5, inclination: 1.1, swirl: 1.2 }
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
sceneHost.appendChild(renderer.domElement);
document.body.classList.add('webgl');

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 2000);

const ambient = new THREE.AmbientLight(0x6fb7ff, 0.35);
scene.add(ambient);

const keyLight = new THREE.PointLight(0x89e7ff, 2.2, 600, 2);
keyLight.position.set(40, 80, 60);
scene.add(keyLight);

const rimLight = new THREE.PointLight(0x7b5bff, 1.6, 500, 2);
rimLight.position.set(-80, 20, -120);
scene.add(rimLight);

const root = new THREE.Group();
scene.add(root);

// Create all background effects from quantum_map module
const effects = createBackgroundEffects(scene, root);
const { fieldUniforms, trailMaterial, particleMaterial, trailPositions, trailGeometry, trailCount } = effects;

const nucleus = new THREE.Mesh(
    new THREE.SphereGeometry(4, 48, 48),
    new THREE.MeshStandardMaterial({
        color: 0xff5b5b,
        emissive: 0xff2b2b,
        emissiveIntensity: 1.1,
        metalness: 0.2,
        roughness: 0.35
    })
);
root.add(nucleus);

const orbiter = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 32, 32),
    new THREE.MeshPhysicalMaterial({
        color: 0x7be9ff,
        emissive: 0x52e7ff,
        emissiveIntensity: 1.0,
        transmission: 0.25,
        roughness: 0.15,
        metalness: 0.1
    })
);
root.add(orbiter);

// Nucleus motion state
const nucleusMotion = createMotionState();

const clock = new THREE.Clock();
const orbitState = {
    position: new THREE.Vector3(60, 0, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    mass: 160
};

const gravityConfig = {
    G: 140,
    softening: 18
};

const cameraConfig = {
    baseDistance: 160
};

const initialOrbitDir = new THREE.Vector3(0.9, 0.45, 1.1).normalize();
const cameraOrbit = {
    yaw: Math.atan2(initialOrbitDir.x, initialOrbitDir.z),
    pitch: Math.asin(initialOrbitDir.y)
};

// Reusable vectors to avoid per-frame allocations
const tempAccel = new THREE.Vector3();
const tempDiff = new THREE.Vector3();

// Trail circular buffer state
let trailIndex = 0;

function applyOrbitProfile() {
    const profile = orbitProfile[orbitalType];
    const radius = 36 + energyLevel * 22;
    const eccentricity = profile.eccentricity;
    const inclination = profile.inclination;

    orbitState.mass = 140 + energyLevel * 45;
    orbitState.position.set(radius * (1 + eccentricity), 0, 0);

    const speed = Math.sqrt((gravityConfig.G * orbitState.mass) / orbitState.position.length());
    orbitState.velocity.set(0, 0, speed);

    const inclinationMatrix = new THREE.Matrix4().makeRotationX(inclination);
    const swirlMatrix = new THREE.Matrix4().makeRotationY(profile.swirl);
    orbitState.position.applyMatrix4(inclinationMatrix).applyMatrix4(swirlMatrix);
    orbitState.velocity.applyMatrix4(inclinationMatrix).applyMatrix4(swirlMatrix);

    initializeTrail(effects, orbitState.position);
}

applyOrbitProfile();

function updateCamera() {
    const distance = cameraConfig.baseDistance / zoomLevel;
    const cosPitch = Math.cos(cameraOrbit.pitch);
    camera.position.set(
        distance * Math.sin(cameraOrbit.yaw) * cosPitch,
        distance * Math.sin(cameraOrbit.pitch),
        distance * Math.cos(cameraOrbit.yaw) * cosPitch
    );
    camera.lookAt(0, 0, 0);
}

updateCamera();

const visualBase = {
    orbiterEmissive: orbiter.material.emissiveIntensity,
    particleOpacity: particleMaterial.opacity,
    fieldStrength: fieldUniforms.uStrength.value,
    fieldGlow: fieldUniforms.uGlow.value,
    keyLightIntensity: keyLight.intensity
};

function updateVisualIntensity() {
    const excitation = excitationPercent / 100;
    orbiter.material.emissiveIntensity = visualBase.orbiterEmissive + excitation * 1.8;
    particleMaterial.opacity = Math.min(1, visualBase.particleOpacity + excitation * 0.35);
    fieldUniforms.uStrength.value = visualBase.fieldStrength + excitation * 1.4;
    fieldUniforms.uGlow.value = visualBase.fieldGlow + excitation * 0.5;
    keyLight.intensity = visualBase.keyLightIntensity + excitation * 1.5;
}

updateVisualIntensity();

let isAnimating = true;
document.addEventListener('visibilitychange', () => {
    isAnimating = !document.hidden;
});

function animate() {
    const dt = Math.min(clock.getDelta(), 0.033);

    if (isAnimating) {
        fieldUniforms.uTime.value += dt;
        
        // Update field gravity well to follow nucleus position
        fieldUniforms.uNucleusPos.value.set(nucleus.position.x, nucleus.position.z);

        // Update nucleus motion (float, breathe, rotate, shake)
        updateNucleusMotion(nucleus, nucleusMotion, clock.getElapsedTime(), dt, excitationPercent);

        // orbitState.position is relative to nucleus (local orbit space)
        // Calculate gravity toward origin (nucleus center in local space)
        const r2 = orbitState.position.lengthSq() + gravityConfig.softening * gravityConfig.softening;
        const r = Math.sqrt(r2);
        tempAccel.copy(orbitState.position).multiplyScalar(-(gravityConfig.G * orbitState.mass) / (r2 * r));
        orbitState.velocity.addScaledVector(tempAccel, dt);
        orbitState.position.addScaledVector(orbitState.velocity, dt);

        // Set orbiter world position = local orbit + nucleus world position
        orbiter.position.copy(orbitState.position).add(nucleus.position);

        // Update trail with orbiter's world position
        trailIndex = updateTrail(effects, orbiter.position, trailIndex);
        updateParticles(effects, dt);
    }

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

animate();

// Initialize GUI and all UI controls
initGuiAndControls({
    renderer,
    scene,
    camera,
    lights: { ambient, key: keyLight, rim: rimLight },
    materials: { nucleus, orbiter, trailMaterial, particleMaterial },
    uniforms: { fieldUniforms },
    visualBase,
    cameraConfig,
    cameraOrbit,
    gravityConfig,
    orbitals,
    nucleusMotion,
    getEnergy: () => energyLevel,
    setEnergy: (v) => { energyLevel = v; },
    getExcitation: () => excitationPercent,
    setExcitation: (v) => { excitationPercent = v; },
    getOrbitalType: () => orbitalType,
    setOrbitalType: (v) => { orbitalType = v; orbitalIndex = orbitals.indexOf(v); },
    getOrbitalIndex: () => orbitalIndex,
    setOrbitalIndex: (v) => { orbitalIndex = v; },
    getZoom: () => zoomLevel,
    setZoom: (v) => { zoomLevel = v; },
    applyOrbitProfile,
    updateVisualIntensity,
    updateCamera
});
