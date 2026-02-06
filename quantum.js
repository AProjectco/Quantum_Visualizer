import * as THREE from 'https://cdn.skypack.dev/three@0.128.0';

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
scene.fog = new THREE.FogExp2(0x0a0e27, 0.003);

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

const trailCount = 260;
const trailPositions = new Float32Array(trailCount * 3);
const trailGeometry = new THREE.BufferGeometry();
trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
const trailMaterial = new THREE.LineBasicMaterial({
    color: 0x54f2ff,
    transparent: true,
    opacity: 0.65
});
const trail = new THREE.Line(trailGeometry, trailMaterial);
root.add(trail);

const fieldUniforms = {
    uTime: { value: 0 },
    uStrength: { value: 1.0 },
    uGlow: { value: 0.55 }
};

const fieldMaterial = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: fieldUniforms,
    vertexShader: `
        uniform float uTime;
        uniform float uStrength;
        varying vec2 vUv;
        varying float vDist;

        void main() {
            vUv = uv;
            vec3 pos = position;
            float dist = length(pos.xz);
            vDist = dist;
            float wave = sin(dist * 0.08 - uTime * 1.4) * 0.8;
            float pulse = cos(dist * 0.16 - uTime * 2.1) * 0.6;
            pos.y += (wave + pulse) * uStrength * exp(-dist * 0.01);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uGlow;
        varying vec2 vUv;
        varying float vDist;

        float gridLine(float coord, float scale) {
            float v = abs(fract(coord * scale - 0.5) - 0.5);
            return smoothstep(0.46, 0.5, 0.5 - v);
        }

        void main() {
            float grid = gridLine(vUv.x, 24.0) + gridLine(vUv.y, 24.0);
            float ripple = sin(vDist * 0.2 - uTime * 2.0) * 0.5 + 0.5;
            float falloff = exp(-vDist * 0.008);
            vec3 color = vec3(0.1, 0.7, 1.0) * (grid * 0.65 + ripple * 0.5) * falloff;
            float alpha = (grid * 0.5 + ripple * 0.4) * falloff * uGlow;
            gl_FragColor = vec4(color, alpha);
        }
    `
});

const field = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 160, 160), fieldMaterial);
field.rotation.x = -Math.PI / 2;
field.position.y = -12;
root.add(field);

const gridPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500, 1, 1),
    new THREE.MeshBasicMaterial({
        color: 0x0f203b,
        transparent: true,
        opacity: 0.5
    })
);
gridPlane.rotation.x = -Math.PI / 2;
gridPlane.position.y = -24;
root.add(gridPlane);

const particleCount = 4200;
const particlePositions = new Float32Array(particleCount * 3);
const particleVelocities = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
    const idx = i * 3;
    const radius = 120 + Math.random() * 220;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    particlePositions[idx] = radius * Math.sin(phi) * Math.cos(theta);
    particlePositions[idx + 1] = (Math.random() - 0.5) * 120;
    particlePositions[idx + 2] = radius * Math.sin(phi) * Math.sin(theta);
    particleVelocities[idx] = (Math.random() - 0.5) * 0.08;
    particleVelocities[idx + 1] = (Math.random() - 0.5) * 0.05;
    particleVelocities[idx + 2] = (Math.random() - 0.5) * 0.08;
}
const particleGeometry = new THREE.BufferGeometry();
particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
const particleMaterial = new THREE.PointsMaterial({
    color: 0x66e0ff,
    size: 1.2,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false
});
const particles = new THREE.Points(particleGeometry, particleMaterial);
scene.add(particles);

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

    for (let i = 0; i < trailCount; i++) {
        const idx = i * 3;
        trailPositions[idx] = orbitState.position.x;
        trailPositions[idx + 1] = orbitState.position.y;
        trailPositions[idx + 2] = orbitState.position.z;
    }
    trailGeometry.attributes.position.needsUpdate = true;
}

applyOrbitProfile();

function updateCamera() {
    const baseDistance = 160;
    const distance = baseDistance / zoomLevel;
    camera.position.set(distance * 0.9, distance * 0.45, distance * 1.1);
    camera.lookAt(0, 0, 0);
}

updateCamera();

function updateVisualIntensity() {
    const excitation = excitationPercent / 100;
    orbiter.material.emissiveIntensity = 0.9 + excitation * 1.8;
    particleMaterial.opacity = 0.45 + excitation * 0.35;
    fieldUniforms.uStrength.value = 0.9 + excitation * 1.4;
    fieldUniforms.uGlow.value = 0.4 + excitation * 0.5;
    keyLight.intensity = 2.0 + excitation * 1.5;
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

        // Use temp vectors to avoid per-frame allocations
        const r2 = orbitState.position.lengthSq() + gravityConfig.softening * gravityConfig.softening;
        const r = Math.sqrt(r2);
        tempAccel.copy(orbitState.position).multiplyScalar(-(gravityConfig.G * orbitState.mass) / (r2 * r));
        orbitState.velocity.addScaledVector(tempAccel, dt);
        orbitState.position.addScaledVector(orbitState.velocity, dt);

        orbiter.position.copy(orbitState.position);

        // Circular buffer trail update (O(1) instead of O(n))
        const trailIdx = trailIndex * 3;
        trailPositions[trailIdx] = orbitState.position.x;
        trailPositions[trailIdx + 1] = orbitState.position.y;
        trailPositions[trailIdx + 2] = orbitState.position.z;
        trailIndex = (trailIndex + 1) % trailCount;
        trailGeometry.attributes.position.needsUpdate = true;

        particles.rotation.y += dt * 0.02;
        particles.rotation.x += dt * 0.005;
        const pos = particleGeometry.attributes.position;
        for (let i = 0; i < particleCount; i++) {
            const idx = i * 3;
            pos.array[idx] += particleVelocities[idx];
            pos.array[idx + 1] += particleVelocities[idx + 1];
            pos.array[idx + 2] += particleVelocities[idx + 2];
            if (pos.array[idx] > 280 || pos.array[idx] < -280) particleVelocities[idx] *= -1;
            if (pos.array[idx + 1] > 120 || pos.array[idx + 1] < -120) particleVelocities[idx + 1] *= -1;
            if (pos.array[idx + 2] > 280 || pos.array[idx + 2] < -280) particleVelocities[idx + 2] *= -1;
        }
        pos.needsUpdate = true;
    }

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

animate();

// Background pulse effect on click
document.addEventListener('click', (ev) => {
    // Check if click is not on interactive elements
    const isInteractive = ev.target.closest('.controls, .home-btn, .fullscreen-btn, button');
    if (!isInteractive) {
        // Create pulse ring at click location
        const pulse = document.createElement('div');
        pulse.className = 'pulse-ring';
        pulse.style.left = ev.clientX + 'px';
        pulse.style.top = ev.clientY + 'px';
        document.body.appendChild(pulse);
        
        // Remove pulse after animation completes
        setTimeout(() => pulse.remove(), 600);
    }
});

const fullscreenBtn = document.getElementById('fullscreenBtn');
fullscreenBtn.addEventListener('click', () => {
    const container = document.querySelector('.container');
    if (!document.fullscreenElement) {
        (container.requestFullscreen || container.webkitRequestFullscreen || container.mozRequestFullScreen || container.msRequestFullscreen).call(container);
    } else {
        (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen).call(document);
    }
});

document.addEventListener('fullscreenchange', () => {
    fullscreenBtn.textContent = document.fullscreenElement ? '⛶ EXIT' : '⛶ FULLSCREEN';
});

// Energy level controls
document.getElementById('energyUp').addEventListener('click', () => {
    if (energyLevel < 4) {
        energyLevel++;
        document.getElementById('energyValue').textContent = energyLevel;
        applyOrbitProfile();
    }
});

document.getElementById('energyDown').addEventListener('click', () => {
    if (energyLevel > 1) {
        energyLevel--;
        document.getElementById('energyValue').textContent = energyLevel;
        applyOrbitProfile();
    }
});

// Excitation controls
document.getElementById('exciteUp').addEventListener('click', () => {
    if (excitationPercent < 100) {
        excitationPercent += 20;
        document.getElementById('exciteValue').textContent = excitationPercent + '%';
        updateVisualIntensity();
    }
});

document.getElementById('exciteDown').addEventListener('click', () => {
    if (excitationPercent > 0) {
        excitationPercent -= 20;
        document.getElementById('exciteValue').textContent = excitationPercent + '%';
        updateVisualIntensity();
    }
});

// Orbital cycle
document.getElementById('orbitalCycle').addEventListener('click', () => {
    orbitalIndex = (orbitalIndex + 1) % orbitals.length;
    orbitalType = orbitals[orbitalIndex];
    document.getElementById('orbitalValue').textContent = energyLevel + orbitalType;
    applyOrbitProfile();
});

// Zoom controls
function updateZoom() {
    updateCamera();
    try { localStorage.setItem('zoomLevel', zoomLevel); } catch(e) {}
}

try {
    const saved = parseFloat(localStorage.getItem('zoomLevel'));
    if (!isNaN(saved) && saved > 0) zoomLevel = saved;
} catch(e) {}

document.getElementById('zoomUp').addEventListener('click', () => {
    if (zoomLevel < 4) {
        zoomLevel += 0.5;
        document.getElementById('zoomValue').textContent = zoomLevel.toFixed(1) + 'x';
        updateZoom();
    }
});

document.getElementById('zoomDown').addEventListener('click', () => {
    if (zoomLevel > 0.5) {
        zoomLevel -= 0.5;
        document.getElementById('zoomValue').textContent = zoomLevel.toFixed(1) + 'x';
        updateZoom();
    }
});

document.getElementById('zoomValue').textContent = zoomLevel.toFixed(1) + 'x';
if (zoomLevel !== 1) updateZoom();

// Reset
document.getElementById('resetBtn').addEventListener('click', () => {
    energyLevel = 1;
    excitationPercent = 0;
    orbitalType = 's';
    orbitalIndex = 0;
    zoomLevel = 1;
    document.getElementById('energyValue').textContent = '1';
    document.getElementById('exciteValue').textContent = '0%';
    document.getElementById('orbitalValue').textContent = '1s';
    document.getElementById('zoomValue').textContent = '1x';
    updateZoom();
    updateVisualIntensity();
    applyOrbitProfile();
});

// Cursor visibility
let cursorTimeout;
document.addEventListener('mousemove', () => {
    document.body.classList.add('cursor-visible');
    clearTimeout(cursorTimeout);
    cursorTimeout = setTimeout(() => {
        document.body.classList.remove('cursor-visible');
    }, 3000);
});

// Draggable controls
const controlsEl = document.querySelector('.controls');
const homeBtnEl = document.querySelector('.home-btn');
const fsBtnEl = document.querySelector('.fullscreen-btn');

function saveControlsPos(x, y) {
    try { localStorage.setItem('controlsPos', JSON.stringify({x, y})); } catch(e) {}
}

function loadControlsPos() {
    try {
        const v = JSON.parse(localStorage.getItem('controlsPos'));
        if (v && typeof v.x === 'number' && typeof v.y === 'number') return v;
    } catch(e) {}
    return null;
}

function clampToViewport(x, y, el) {
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const nx = Math.min(Math.max(0, x), vw - rect.width);
    const ny = Math.min(Math.max(0, y), vh - rect.height);
    return {x: nx, y: ny};
}

function intersects(a, b) {
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

function avoidOverlapping(x, y) {
    const rect = controlsEl.getBoundingClientRect();
    const newRect = { left: x, top: y, right: x + rect.width, bottom: y + rect.height };
    const homeRect = homeBtnEl.getBoundingClientRect();
    const fsRect = fsBtnEl.getBoundingClientRect();

    if (intersects(newRect, homeRect)) {
        y = Math.max(y, homeRect.bottom + 8);
    }
    if (intersects(newRect, fsRect)) {
        x = Math.min(x, fsRect.left - rect.width - 8);
    }

    return clampToViewport(x, y, controlsEl);
}

const saved = loadControlsPos();
if (saved) {
    const p = clampToViewport(saved.x, saved.y, controlsEl);
    controlsEl.style.left = p.x + 'px';
    controlsEl.style.top = p.y + 'px';
}

let dragging = false, startX = 0, startY = 0, origX = 0, origY = 0;

controlsEl.addEventListener('pointerdown', (ev) => {
    // Only start dragging if the direct target is the controls container itself,
    // not a child button or other interactive element.
    if (ev.target === controlsEl) {
        ev.preventDefault();
        dragging = true;
        controlsEl.setPointerCapture(ev.pointerId);
        controlsEl.classList.add('dragging');
        startX = ev.clientX; startY = ev.clientY;
        origX = parseFloat(getComputedStyle(controlsEl).left) || 0;
        origY = parseFloat(getComputedStyle(controlsEl).top) || 0;
    } else {
        dragging = false;
    }
});

window.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    const dx = ev.clientX - startX; const dy = ev.clientY - startY;
    let nx = origX + dx; let ny = origY + dy;
    const p = clampToViewport(nx, ny, controlsEl);
    controlsEl.style.left = p.x + 'px'; controlsEl.style.top = p.y + 'px';
});

window.addEventListener('pointerup', (ev) => {
    if (!dragging) return;
    dragging = false;
    controlsEl.releasePointerCapture(ev.pointerId);
    controlsEl.classList.remove('dragging');
    let nx = parseFloat(getComputedStyle(controlsEl).left) || 0;
    let ny = parseFloat(getComputedStyle(controlsEl).top) || 0;
    const p = avoidOverlapping(nx, ny);
    controlsEl.style.left = p.x + 'px'; controlsEl.style.top = p.y + 'px';
    saveControlsPos(p.x, p.y);
});

window.addEventListener('resize', () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    const nx = parseFloat(getComputedStyle(controlsEl).left) || 0;
    const ny = parseFloat(getComputedStyle(controlsEl).top) || 0;
    const p = clampToViewport(nx, ny, controlsEl);
    controlsEl.style.left = p.x + 'px'; controlsEl.style.top = p.y + 'px';
    saveControlsPos(p.x, p.y);
});
