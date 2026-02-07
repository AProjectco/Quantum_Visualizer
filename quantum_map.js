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
        uGridDensity: { value: 24.0 },
        // Gaussian spacetime curvature parameters
        uCurvatureWidth: { value: 60.0 },   // σ (sigma) - spread of the Gaussian depression
        uCurvatureDepth: { value: 25.0 },   // Max depth of the depression at center
        uSurfaceThickness: { value: 1.0 }   // Thickness/offset of solid surface below grid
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
            uniform float uCurvatureWidth;
            uniform float uCurvatureDepth;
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
                // Gaussian Spacetime Curvature
                // Smooth bell-curve depression centered on nucleus
                // f(r) = exp(-r² / (2σ²)) where σ = curvatureWidth
                // Creates smooth, physically-inspired curvature
                // ========================================
                
                // Gaussian falloff: exp(-r² / σ²)
                // Normalized so peak is at nucleus center
                float sigma2 = uCurvatureWidth * uCurvatureWidth;
                float gaussian = exp(-(nucleusDist * nucleusDist) / sigma2);
                
                // Field strength for visual effects (used in fragment shader)
                // Modulated by mass for color intensity
                vFieldStrength = gaussian * uNucleusMass * 0.1;
                
                // Gaussian gravity well depression
                // Depth scaled by uCurvatureDepth, follows smooth bell curve
                float gravityWell = -gaussian * uCurvatureDepth;
                
                // Ambient wave motion (quantum fluctuations)
                float wave = sin(dist * 0.08 - uTime * 1.4) * 0.8;
                float pulse = cos(dist * 0.16 - uTime * 2.1) * 0.6;
                
                // Expanding gravitational waves (radiate from nucleus)
                // Amplitude follows Gaussian-modulated falloff for smooth transition
                float waveFalloff = exp(-nucleusDist * 0.015);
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
            uniform float uCurvatureWidth;
            uniform float uCurvatureDepth;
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
                // Gaussian Curvature Visualization
                // Smooth bell-curve field intensity
                // Color follows Gaussian falloff from nucleus
                // ========================================
                
                // Expanding concentric rings from nucleus
                float ringDist = vNucleusDist * 0.15;
                float rings = sin(ringDist - uTime * uExpansionSpeed * 2.0) * 0.5 + 0.5;
                rings *= smoothstep(0.0, 50.0, vNucleusDist); // Fade in from nucleus
                rings *= uExpansionRings * 0.33;
                
                // Field strength intensity (Gaussian-based)
                // vFieldStrength already contains Gaussian * mass from vertex shader
                float fieldIntensity = clamp(vFieldStrength, 0.0, 1.0);
                
                // Smooth Gaussian-based intensity boost for curvature visualization
                float gaussianBoost = fieldIntensity * (uCurvatureDepth / 25.0);
                
                // Original ripple (ambient fluctuations)
                float ripple = sin(vDist * 0.2 - uTime * 2.0) * 0.5 + 0.5;
                
                // Distance falloff from origin (very gradual for endless appearance)
                float falloff = exp(-vDist * 0.0015);
                
                // Field strength glow - intensity follows Gaussian curve
                // Brighter where gravitational field is stronger (smooth falloff)
                float nucleusGlow = fieldIntensity * uNucleusMass * 0.15;
                float nucleusFalloff = 1.0 + nucleusGlow * 1.5;
                
                // Color gradient based on Gaussian field strength:
                // Red-orange (hot) at nucleus center -> Blue (cool) at distance
                // Smooth bell-curve transition instead of sharp inverse-square
                vec3 hotColor = vec3(1.0, 0.3, 0.1);  // Red-orange core
                vec3 warmColor = vec3(1.0, 0.6, 0.2); // Orange transition
                vec3 coolColor = vec3(0.2, 0.5, 1.0); // Blue at distance
                
                // Blend based on Gaussian field strength (smooth transition)
                // Use smoothstep for even smoother color blending
                float colorBlend = smoothstep(0.0, 1.0, fieldIntensity);
                vec3 fieldGradient = mix(coolColor, mix(warmColor, hotColor, colorBlend), colorBlend);
                
                // Combine colors
                vec3 ringColor = vec3(0.2, 0.9, 1.0) * rings * falloff;
                vec3 gridColor = fieldGradient * grid * 0.7 * falloff * nucleusFalloff;
                vec3 rippleColor = vec3(0.1, 0.6, 0.9) * ripple * 0.4 * falloff;
                vec3 nucleusColor = hotColor * nucleusGlow * 0.8 * (1.0 + gaussianBoost * 0.3);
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

    // ========== SOLID CURVED SURFACE (Thin solid beneath the grid that curves with Gaussian) ==========
    const solidSurfaceMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        uniforms: {
            uTime: fieldUniforms.uTime,
            uNucleusPos: fieldUniforms.uNucleusPos,
            uCurvatureWidth: fieldUniforms.uCurvatureWidth,
            uCurvatureDepth: fieldUniforms.uCurvatureDepth,
            uNucleusMass: fieldUniforms.uNucleusMass,
            uSurfaceThickness: fieldUniforms.uSurfaceThickness
        },
        vertexShader: `
            uniform float uTime;
            uniform vec2 uNucleusPos;
            uniform float uCurvatureWidth;
            uniform float uCurvatureDepth;
            uniform float uNucleusMass;
            uniform float uSurfaceThickness;
            varying float vFieldStrength;
            varying float vDist;
            varying float vDepth;
            varying vec3 vNormal;
            varying vec2 vToNucleus;

            void main() {
                vec3 pos = position;
                
                // Distance from nucleus position
                vec2 toNucleus = pos.xz - uNucleusPos;
                float nucleusDist = length(toNucleus);
                float dist = length(pos.xz);
                vDist = dist;
                vToNucleus = toNucleus;
                
                // Gaussian curvature (same formula as grid)
                float sigma2 = uCurvatureWidth * uCurvatureWidth;
                float gaussian = exp(-(nucleusDist * nucleusDist) / sigma2);
                vFieldStrength = gaussian * uNucleusMass * 0.1;
                
                // Apply Gaussian depression
                float gravityWell = -gaussian * uCurvatureDepth;
                vDepth = gravityWell; // Pass depth to fragment shader
                
                // Apply thickness offset (pushes surface down)
                pos.y += gravityWell - uSurfaceThickness;
                
                // Compute approximate surface normal for lighting
                // Derivative of Gaussian: d/dr[exp(-r²/σ²)] = -2r/σ² * exp(-r²/σ²)
                float dGaussian = -2.0 * nucleusDist / sigma2 * gaussian;
                // Slope in the radial direction
                float slopeStrength = dGaussian * uCurvatureDepth;
                // Normal points inward and up from the bowl
                vec3 radialDir = nucleusDist > 0.01 ? vec3(toNucleus.x / nucleusDist, 0.0, toNucleus.y / nucleusDist) : vec3(0.0);
                vNormal = normalize(vec3(-radialDir.x * slopeStrength, 1.0, -radialDir.z * slopeStrength));
                
                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
        `,
        fragmentShader: `
            varying float vFieldStrength;
            varying float vDist;
            varying float vDepth;
            varying vec3 vNormal;
            varying vec2 vToNucleus;

            void main() {
                // Light direction (from above-right)
                vec3 lightDir = normalize(vec3(0.3, 1.0, 0.2));
                
                // Diffuse lighting based on surface normal
                float diffuse = max(dot(vNormal, lightDir), 0.0);
                
                // Ambient + diffuse
                float lighting = 0.3 + 0.7 * diffuse;
                
                // Depth-based darkening (deeper = darker, like a shadow in the well)
                float depthDarken = 1.0 + vDepth * 0.03; // vDepth is negative, so this darkens
                depthDarken = max(depthDarken, 0.2);
                
                // Color palette
                vec3 deepColor = vec3(0.02, 0.06, 0.18);   // Deep blue in the well
                vec3 midColor = vec3(0.08, 0.15, 0.35);    // Mid blue
                vec3 edgeColor = vec3(0.12, 0.22, 0.45);   // Lighter blue at edges
                vec3 hotColor = vec3(0.25, 0.12, 0.15);    // Warm tint at center
                
                // Blend based on depth and field strength
                float depthBlend = smoothstep(0.0, 1.0, -vDepth / 25.0);
                float fieldBlend = smoothstep(0.0, 1.0, vFieldStrength);
                
                // Mix from edge -> mid -> deep based on how far down we are
                vec3 baseColor = mix(edgeColor, mix(midColor, deepColor, depthBlend), depthBlend);
                // Add warm tint at the center
                baseColor = mix(baseColor, hotColor, fieldBlend * 0.4);
                
                // Apply lighting
                vec3 color = baseColor * lighting * depthDarken;
                
                // Edge rim highlight (Fresnel-like effect at bowl edges)
                float rim = 1.0 - abs(dot(vNormal, vec3(0.0, 1.0, 0.0)));
                color += vec3(0.1, 0.2, 0.4) * rim * rim * 0.5;
                
                // Distance-based opacity falloff
                float falloff = exp(-vDist * 0.002);
                float alpha = 0.92 * falloff;
                
                gl_FragColor = vec4(color, alpha);
            }
        `
    });

    const solidSurface = new THREE.Mesh(
        new THREE.PlaneGeometry(1200, 1200, 150, 150),
        solidSurfaceMaterial
    );
    solidSurface.rotation.x = -Math.PI / 2;
    solidSurface.position.y = -13;  // Just below the grid
    root.add(solidSurface);

    // ========== GRID PLANE (Static Background - larger to match field) ==========
    const gridMaterial = new THREE.MeshBasicMaterial({
        color: 0x0f203b,
        transparent: true,
        opacity: 0.15
    });

    const gridPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1400, 1400, 1, 1),
        gridMaterial
    );
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = -30;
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
        // Solid curved surface
        solidSurfaceMaterial,
        solidSurface,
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
