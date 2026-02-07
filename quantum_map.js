/**
 * Quantum Map - Background Effects Module
 * Contains: fog, quantum field shader, grid plane, particles, trail, pulse ring
 */

import * as THREE from 'https://cdn.skypack.dev/three@0.128.0';

/**
 * Creates all Three.js background effects
 * @param {THREE.Scene} scene - The main scene
 * @param {THREE.Group} root - The root group for centered objects
 * @returns {Object} All created effect objects and materials
 */
export function createBackgroundEffects(scene, root) {
    // ========== FOG (reduced for endless field appearance) ==========
    scene.fog = new THREE.FogExp2(0x0a0e27, 0.0008);

    // ========== QUANTUM FIELD (Animated Wave/Pulse Grid with Expansion) ==========
    const fieldUniforms = {
        uTime: { value: 0 },
        uStrength: { value: 1.0 },
        uGlow: { value: 0.55 },
        uExpansionSpeed: { value: 0.8 },
        uExpansionRings: { value: 3.0 },
        uNucleusPos: { value: new THREE.Vector2(0, 0) },
        uNucleusMass: { value: 8.0 },
        uGridDensity: { value: 24.0 }
    };

    const fieldMaterial = new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        uniforms: fieldUniforms,
        vertexShader: `
            uniform float uTime;
            uniform float uStrength;
            uniform float uExpansionSpeed;
            uniform vec2 uNucleusPos;
            uniform float uNucleusMass;
            varying vec2 vUv;
            varying float vDist;
            varying float vNucleusDist;
            varying float vFieldStrength;

            void main() {
                vUv = uv;
                vec3 pos = position;
                
                // Distance from origin (for ambient waves)
                float dist = length(pos.xz);
                vDist = dist;
                
                // Distance from nucleus position (for gravity well)
                vec2 toNucleus = pos.xz - uNucleusPos;
                float nucleusDist = length(toNucleus);
                vNucleusDist = nucleusDist;
                
                // ========================================
                // Newton's Law of Universal Gravitation
                // g = GM / r² (inverse square law)
                // Force inversely proportional to distance squared
                // Ref: tuitionphysics.com gravitational fields
                // ========================================
                
                // Softening factor prevents singularity at r=0
                float softening = 5.0;
                float r2 = nucleusDist * nucleusDist + softening * softening;
                
                // Gravitational field strength: g = GM / r²
                // uNucleusMass acts as scaled "GM" constant
                float fieldStrength = uNucleusMass / r2;
                vFieldStrength = fieldStrength;
                
                // Gravitational well depression (curved spacetime visualization)
                // Depth proportional to field strength
                float gravityWell = -fieldStrength * 80.0;
                
                // Clamp maximum depression to avoid extreme distortion
                gravityWell = max(gravityWell, -18.0);
                
                // Ambient wave motion (quantum fluctuations)
                float wave = sin(dist * 0.08 - uTime * 1.4) * 0.8;
                float pulse = cos(dist * 0.16 - uTime * 2.1) * 0.6;
                
                // Expanding gravitational waves (radiate from nucleus)
                // Amplitude follows inverse square falloff
                float waveFalloff = 1.0 / (1.0 + nucleusDist * 0.015);
                float expandWave = sin(nucleusDist * 0.12 - uTime * uExpansionSpeed * 2.5) * 1.2 * waveFalloff;
                float expandPulse = cos(nucleusDist * 0.06 - uTime * uExpansionSpeed * 1.8) * 0.8 * waveFalloff;
                
                float waveEffect = (wave + pulse + expandWave + expandPulse) * uStrength * exp(-dist * 0.008);
                pos.y += waveEffect + gravityWell;
                
                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform float uGlow;
            uniform float uExpansionSpeed;
            uniform float uExpansionRings;
            uniform float uNucleusMass;
            uniform float uGridDensity;
            varying vec2 vUv;
            varying float vDist;
            varying float vNucleusDist;
            varying float vFieldStrength;

            // Square grid function
            float squareGrid(vec2 uv, float density, float lineWidth) {
                vec2 grid = abs(fract(uv * density - 0.5) - 0.5);
                float lines = min(grid.x, grid.y);
                return 1.0 - smoothstep(0.0, lineWidth, lines);
            }

            void main() {
                // Animated square grid (expands outward)
                float gridOffset = uTime * uExpansionSpeed * 0.3;
                vec2 expandUv = vUv + normalize(vUv - 0.5) * gridOffset * 0.02;
                float grid = squareGrid(expandUv, uGridDensity, 0.03);
                
                // ========================================
                // Radial field visualization
                // Field lines point toward center of mass
                // Strength follows inverse square law: g = GM/r²
                // ========================================
                
                // Expanding concentric rings from nucleus
                float ringDist = vNucleusDist * 0.15;
                float rings = sin(ringDist - uTime * uExpansionSpeed * 2.0) * 0.5 + 0.5;
                rings *= smoothstep(0.0, 50.0, vNucleusDist); // Fade in from nucleus
                rings *= uExpansionRings * 0.33;
                
                // Field strength intensity (inverse square)
                // Normalize for visual effect (clamp to reasonable range)
                float fieldIntensity = clamp(vFieldStrength * 8.0, 0.0, 1.0);
                
                // Original ripple (ambient fluctuations)
                float ripple = sin(vDist * 0.2 - uTime * 2.0) * 0.5 + 0.5;
                
                // Distance falloff from origin (very gradual for endless appearance)
                float falloff = exp(-vDist * 0.0015);
                
                // Field strength glow - intensity follows inverse square law
                // Brighter where gravitational field is stronger
                float nucleusGlow = fieldIntensity * uNucleusMass * 0.12;
                float nucleusFalloff = 1.0 + nucleusGlow * 1.5;
                
                // Color gradient based on field strength:
                // Red-orange (hot) near nucleus -> Blue (cool) at distance
                // Represents gravitational potential gradient
                vec3 hotColor = vec3(1.0, 0.3, 0.1);  // Red-orange core
                vec3 warmColor = vec3(1.0, 0.6, 0.2); // Orange transition
                vec3 coolColor = vec3(0.2, 0.5, 1.0); // Blue at distance
                
                // Blend based on field strength (inverse square)
                vec3 fieldGradient = mix(coolColor, mix(warmColor, hotColor, fieldIntensity), fieldIntensity);
                
                // Combine colors
                vec3 ringColor = vec3(0.2, 0.9, 1.0) * rings * falloff;
                vec3 gridColor = fieldGradient * grid * 0.7 * falloff * nucleusFalloff;
                vec3 rippleColor = vec3(0.1, 0.6, 0.9) * ripple * 0.4 * falloff;
                vec3 nucleusColor = hotColor * nucleusGlow * 0.8;
                vec3 color = gridColor + ringColor + rippleColor + nucleusColor;
                
                float alpha = (grid * 0.6 + ripple * 0.3 + rings * 0.6 + nucleusGlow * 0.5) * falloff * uGlow;
                gl_FragColor = vec4(color, alpha);
            }
        `
    });

    const field = new THREE.Mesh(
        new THREE.PlaneGeometry(1200, 1200, 200, 200),
        fieldMaterial
    );
    field.rotation.x = -Math.PI / 2;
    field.position.y = -12;
    root.add(field);

    // ========== GRID PLANE (Static Background - larger to match field) ==========
    const gridMaterial = new THREE.MeshBasicMaterial({
        color: 0x0f203b,
        transparent: true,
        opacity: 0.3
    });

    const gridPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1400, 1400, 1, 1),
        gridMaterial
    );
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = -24;
    root.add(gridPlane);

    // ========== STARFIELD (Deep Background - expanded for endless feel) ==========
    const starCount = 4000;
    const starPositions = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    
    for (let i = 0; i < starCount; i++) {
        const idx = i * 3;
        // Place stars on a large sphere around the scene
        const radius = 800 + Math.random() * 400;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        starPositions[idx] = radius * Math.sin(phi) * Math.cos(theta);
        starPositions[idx + 1] = radius * Math.sin(phi) * Math.sin(theta);
        starPositions[idx + 2] = radius * Math.cos(phi);
        starSizes[i] = 0.5 + Math.random() * 1.5;
    }
    
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeometry.setAttribute('size', new THREE.BufferAttribute(starSizes, 1));
    
    const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 1.0,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    
    const starfield = new THREE.Points(starGeometry, starMaterial);
    scene.add(starfield);

    // ========== PARTICLES (Floating Ambient - expanded for endless field) ==========
    const particleCount = 6000;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleVelocities = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
        const idx = i * 3;
        const radius = 80 + Math.random() * 500;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        particlePositions[idx] = radius * Math.sin(phi) * Math.cos(theta);
        particlePositions[idx + 1] = (Math.random() - 0.5) * 200;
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

    // ========== TRAIL (Orbiter Path) ==========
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

    return {
        // Field
        fieldUniforms,
        fieldMaterial,
        field,
        // Grid
        gridMaterial,
        gridPlane,
        // Starfield
        starfield,
        starPositions,
        starCount,
        // Particles
        particleCount,
        particlePositions,
        particleVelocities,
        particleGeometry,
        particleMaterial,
        particles,
        // Trail
        trailCount,
        trailPositions,
        trailGeometry,
        trailMaterial,
        trail
    };
}

/**
 * Updates particle positions each frame
 * @param {Object} effects - The effects object from createBackgroundEffects
 * @param {number} dt - Delta time
 */
export function updateParticles(effects, dt) {
    const { particles, particleGeometry, particleVelocities, particleCount, starfield } = effects;

    // Rotate particle cloud
    particles.rotation.y += dt * 0.02;
    particles.rotation.x += dt * 0.005;

    // Slow counter-rotation of starfield for parallax
    if (starfield) {
        starfield.rotation.y -= dt * 0.008;
        starfield.rotation.x -= dt * 0.002;
    }

    const pos = particleGeometry.attributes.position;
    const expansionSpeed = 0.15; // Outward radial drift
    
    for (let i = 0; i < particleCount; i++) {
        const idx = i * 3;
        const x = pos.array[idx];
        const y = pos.array[idx + 1];
        const z = pos.array[idx + 2];
        
        // Calculate radial direction from center
        const dist = Math.sqrt(x * x + z * z) || 1;
        const radialX = x / dist;
        const radialZ = z / dist;
        
        // Add slight outward drift for expansion illusion
        pos.array[idx] += particleVelocities[idx] + radialX * expansionSpeed * dt;
        pos.array[idx + 1] += particleVelocities[idx + 1];
        pos.array[idx + 2] += particleVelocities[idx + 2] + radialZ * expansionSpeed * dt;

        // Reset particles that go too far (creates infinite expansion loop)
        const newDist = Math.sqrt(pos.array[idx] * pos.array[idx] + pos.array[idx + 2] * pos.array[idx + 2]);
        if (newDist > 600) {
            // Respawn near center
            const angle = Math.random() * Math.PI * 2;
            const spawnRadius = 80 + Math.random() * 80;
            pos.array[idx] = Math.cos(angle) * spawnRadius;
            pos.array[idx + 2] = Math.sin(angle) * spawnRadius;
            pos.array[idx + 1] = (Math.random() - 0.5) * 150;
        }
        
        // Vertical bounds
        if (pos.array[idx + 1] > 200 || pos.array[idx + 1] < -200) particleVelocities[idx + 1] *= -1;
    }
    pos.needsUpdate = true;
}

/**
 * Updates trail with new position (circular buffer)
 * @param {Object} effects - The effects object
 * @param {THREE.Vector3} position - Current orbiter position
 * @param {number} trailIndex - Current trail buffer index
 * @returns {number} Updated trail index
 */
export function updateTrail(effects, position, trailIndex) {
    const { trailPositions, trailGeometry, trailCount } = effects;
    
    const idx = trailIndex * 3;
    trailPositions[idx] = position.x;
    trailPositions[idx + 1] = position.y;
    trailPositions[idx + 2] = position.z;
    trailGeometry.attributes.position.needsUpdate = true;

    return (trailIndex + 1) % trailCount;
}

/**
 * Initialize trail positions to match orbiter
 * @param {Object} effects - The effects object
 * @param {THREE.Vector3} position - Initial position
 */
export function initializeTrail(effects, position) {
    const { trailPositions, trailGeometry, trailCount } = effects;
    for (let i = 0; i < trailCount; i++) {
        const idx = i * 3;
        trailPositions[idx] = position.x;
        trailPositions[idx + 1] = position.y;
        trailPositions[idx + 2] = position.z;
    }
    trailGeometry.attributes.position.needsUpdate = true;
}

/**
 * Sets up the pulse ring click effect
 * @param {Function} getSkipUntil - Getter for skipClickPulseUntil timestamp
 */
export function initPulseRingEffect(getSkipUntil) {
    document.addEventListener('click', (ev) => {
        const isInteractive = ev.target.closest('.controls, .home-btn, .fullscreen-btn, button, .dg');
        const skipUntil = getSkipUntil ? getSkipUntil() : 0;
        
        if (!isInteractive && performance.now() > skipUntil) {
            const pulse = document.createElement('div');
            pulse.className = 'pulse-ring';
            pulse.style.left = ev.clientX + 'px';
            pulse.style.top = ev.clientY + 'px';
            document.body.appendChild(pulse);
            setTimeout(() => pulse.remove(), 600);
        }
    });
}
