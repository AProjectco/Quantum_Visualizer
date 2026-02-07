import { GUI } from 'https://cdn.jsdelivr.net/npm/dat.gui@0.7.9/build/dat.gui.module.js';
import { initPulseRingEffect } from './quantum_map.js';
import { createNucleusMotionFolder, initClickToMove } from './quantum_movement.js';

export function initGuiAndControls({
    renderer,
    scene,
    camera,
    lights,
    materials,
    uniforms,
    visualBase,
    cameraConfig,
    cameraOrbit,
    orbitals,
    getEnergy,
    setEnergy,
    getExcitation,
    setExcitation,
    getOrbitalType,
    setOrbitalType,
    getZoom,
    setZoom,
    applyOrbitProfile,
    updateVisualIntensity,
    updateCamera,
    gravityConfig,
    nucleusMotion // Passed directly as it's modified by the GUI
}) {
    if (!renderer || !scene || !camera) {
        throw new Error('initGuiAndControls: missing renderer, scene, or camera');
    }

    const ambient = lights.ambient;
    const keyLight = lights.key;
    const rimLight = lights.rim;

    const nucleusMaterial = materials.nucleus.material;
    const orbiterMaterial = materials.orbiter.material;
    const trailMaterial = materials.trailMaterial;
    const particleMaterial = materials.particleMaterial;

    const fieldUniforms = uniforms.fieldUniforms;

    const guiState = {
        // Quantum state properties from the main app
        quantum: {
            energyLevel: getEnergy(),
            excitationPercent: getExcitation(),
            orbitalType: getOrbitalType(),
            zoomLevel: getZoom()
        },
        lighting: {
            ambientIntensity: ambient.intensity,
            ambientColor: ambient.color.getHex(),
            keyIntensity: visualBase.keyLightIntensity,
            keyColor: keyLight.color.getHex(),
            rimIntensity: rimLight.intensity,
            rimColor: rimLight.color.getHex()
        },
        materials: {
            nucleusColor: nucleusMaterial.color.getHex(),
            nucleusEmissive: nucleusMaterial.emissive.getHex(),
            nucleusEmissiveIntensity: nucleusMaterial.emissiveIntensity,
            nucleusMetalness: nucleusMaterial.metalness,
            nucleusRoughness: nucleusMaterial.roughness,
            orbiterColor: orbiterMaterial.color.getHex(),
            orbiterEmissive: orbiterMaterial.emissive.getHex(),
            orbiterEmissiveIntensity: visualBase.orbiterEmissive,
            orbiterMetalness: orbiterMaterial.metalness,
            orbiterRoughness: orbiterMaterial.roughness,
            orbiterTransmission: orbiterMaterial.transmission,
            trailOpacity: trailMaterial.opacity,
            particleOpacity: visualBase.particleOpacity,
            particleSize: particleMaterial.size
        },
        field: {
            strength: visualBase.fieldStrength,
            glow: visualBase.fieldGlow,
            expansionSpeed: 0.8,
            expansionRings: 3.0,
            nucleusMass: 8.0,
            gridDensity: 24.0,
            curvatureWidth: 60.0,   // Gaussian σ - spread of spacetime depression
            curvatureDepth: 25.0,   // Max depth of the Gaussian well
            surfaceThickness: 1.0,  // Thickness/offset of solid surface below grid
            randomScale: 5
        },
        scene: {
            fogDensity: scene.fog ? scene.fog.density : 0,
            toneMappingExposure: renderer.toneMappingExposure
        },
        camera: {
            fov: camera.fov,
            baseDistance: cameraConfig.baseDistance
        },
        orbit: {
            gravityG: gravityConfig.G,
            softening: gravityConfig.softening
        },
        environment: {
            envPreset: 'None',
            envRotation: 0,
            envIntensity: 1
        }
    };

    function syncQuantumDisplay() {
        const energyValueEl = document.getElementById('energyValue');
        const exciteValueEl = document.getElementById('exciteValue');
        const orbitalValueEl = document.getElementById('orbitalValue');
        const zoomValueEl = document.getElementById('zoomValue');

        if (energyValueEl) energyValueEl.textContent = String(guiState.quantum.energyLevel);
        if (exciteValueEl) exciteValueEl.textContent = String(guiState.quantum.excitationPercent) + '%';
        if (orbitalValueEl) orbitalValueEl.textContent = String(guiState.quantum.energyLevel) + String(guiState.quantum.orbitalType);
        if (zoomValueEl) zoomValueEl.textContent = guiState.quantum.zoomLevel.toFixed(1) + 'x';
    }

    function applyQuantumSettings() {
        setEnergy(guiState.quantum.energyLevel);
        setExcitation(guiState.quantum.excitationPercent);
        setOrbitalType(guiState.quantum.orbitalType);
        setZoom(guiState.quantum.zoomLevel);
        syncQuantumDisplay();
        updateVisualIntensity();
        applyOrbitProfile();
        updateCamera();
    }

    function applyLightingSettings() {
        ambient.intensity = guiState.lighting.ambientIntensity;
        ambient.color.setHex(guiState.lighting.ambientColor);
        visualBase.keyLightIntensity = guiState.lighting.keyIntensity;
        keyLight.color.setHex(guiState.lighting.keyColor);
        rimLight.intensity = guiState.lighting.rimIntensity;
        rimLight.color.setHex(guiState.lighting.rimColor);
        updateVisualIntensity();
    }

    function applyMaterialSettings() {
        nucleusMaterial.color.setHex(guiState.materials.nucleusColor);
        nucleusMaterial.emissive.setHex(guiState.materials.nucleusEmissive);
        nucleusMaterial.emissiveIntensity = guiState.materials.nucleusEmissiveIntensity;
        nucleusMaterial.metalness = guiState.materials.nucleusMetalness;
        nucleusMaterial.roughness = guiState.materials.nucleusRoughness;
        orbiterMaterial.color.setHex(guiState.materials.orbiterColor);
        orbiterMaterial.emissive.setHex(guiState.materials.orbiterEmissive);
        visualBase.orbiterEmissive = guiState.materials.orbiterEmissiveIntensity;
        orbiterMaterial.metalness = guiState.materials.orbiterMetalness;
        orbiterMaterial.roughness = guiState.materials.orbiterRoughness;
        orbiterMaterial.transmission = guiState.materials.orbiterTransmission;
        trailMaterial.opacity = guiState.materials.trailOpacity;
        visualBase.particleOpacity = guiState.materials.particleOpacity;
        particleMaterial.size = guiState.materials.particleSize;
        updateVisualIntensity();
    }

    function applyFieldSettings() {
        visualBase.fieldStrength = guiState.field.strength;
        visualBase.fieldGlow = guiState.field.glow;
        // Update shader uniforms for expansion effect
        if (uniforms.fieldUniforms) {
            if (uniforms.fieldUniforms.uExpansionSpeed) {
                uniforms.fieldUniforms.uExpansionSpeed.value = guiState.field.expansionSpeed;
            }
            if (uniforms.fieldUniforms.uExpansionRings) {
                uniforms.fieldUniforms.uExpansionRings.value = guiState.field.expansionRings;
            }
            // Newton's Law: Mass affects gravitational field strength g = GM/r²
            if (uniforms.fieldUniforms.uNucleusMass) {
                uniforms.fieldUniforms.uNucleusMass.value = guiState.field.nucleusMass;
            }
            // Grid density (squares per field)
            if (uniforms.fieldUniforms.uGridDensity) {
                uniforms.fieldUniforms.uGridDensity.value = guiState.field.gridDensity;
            }
            // Gaussian spacetime curvature parameters
            if (uniforms.fieldUniforms.uCurvatureWidth) {
                uniforms.fieldUniforms.uCurvatureWidth.value = guiState.field.curvatureWidth;
            }
            if (uniforms.fieldUniforms.uCurvatureDepth) {
                uniforms.fieldUniforms.uCurvatureDepth.value = guiState.field.curvatureDepth;
            }
            if (uniforms.fieldUniforms.uSurfaceThickness) {
                uniforms.fieldUniforms.uSurfaceThickness.value = guiState.field.surfaceThickness;
            }
        }
        updateVisualIntensity();
    }

    // Randomizer function - scale 1-9 controls intensity
    // 1 = subtle variations, 9 = full range chaos
    function randomizeField() {
        const scale = guiState.field.randomScale;
        const intensity = scale / 9; // 0.11 to 1.0
        
        // Helper to randomize within range based on scale
        // At scale 1: stays close to midpoint
        // At scale 9: full range
        function randRange(min, max, defaultVal) {
            const range = max - min;
            const midpoint = defaultVal !== undefined ? defaultVal : (min + max) / 2;
            const variance = range * intensity * 0.5;
            const value = midpoint + (Math.random() - 0.5) * 2 * variance;
            return Math.max(min, Math.min(max, value));
        }
        
        // Randomize all field parameters
        guiState.field.strength = randRange(0, 4, 1.0);
        guiState.field.glow = randRange(0, 2, 0.55);
        guiState.field.expansionSpeed = randRange(0, 3, 0.8);
        guiState.field.expansionRings = randRange(0, 6, 3.0);
        guiState.field.nucleusMass = randRange(1, 20, 8.0);
        guiState.field.gridDensity = Math.round(randRange(4, 64, 24));
        guiState.field.curvatureWidth = randRange(20, 150, 60);
        guiState.field.curvatureDepth = randRange(5, 50, 25);
        guiState.field.surfaceThickness = randRange(0, 10, 1);
        
        // Apply the randomized settings
        applyFieldSettings();
        
        // Update GUI controllers to reflect new values
        gui.updateDisplay();
    }

    function applySceneSettings() {
        if (scene.fog) {
            scene.fog.density = guiState.scene.fogDensity;
        }
        renderer.toneMappingExposure = guiState.scene.toneMappingExposure;
    }

    function applyCameraSettings() {
        camera.fov = guiState.camera.fov;
        camera.updateProjectionMatrix();
        cameraConfig.baseDistance = guiState.camera.baseDistance;
        updateCamera();
    }

    function applyOrbitSettings() {
        gravityConfig.G = guiState.orbit.gravityG;
        gravityConfig.softening = guiState.orbit.softening;
        applyOrbitProfile();
    }

    // Initialize GUI
    const gui = new GUI({ width: 280 });

    // ========== Quantum State Folder (Main Controls) ==========
    const quantumFolder = gui.addFolder('Quantum State');
    quantumFolder.add(guiState.quantum, 'energyLevel', 1, 4, 1).name('Energy Level').onChange(applyQuantumSettings);
    quantumFolder.add(guiState.quantum, 'excitationPercent', 0, 100, 5).name('Excitation %').onChange(applyQuantumSettings);
    quantumFolder.add(guiState.quantum, 'orbitalType', orbitals).name('Orbital Type').onChange(applyQuantumSettings);
    quantumFolder.add(guiState.quantum, 'zoomLevel', 0.5, 4, 0.1).name('Zoom Level').onChange(applyQuantumSettings);
    
    const resetQuantum = {
        resetState: function() {
            guiState.quantum.energyLevel = 1;
            guiState.quantum.excitationPercent = 0;
            guiState.quantum.orbitalType = 's';
            guiState.quantum.zoomLevel = 1;
            applyQuantumSettings();
        }
    };
    quantumFolder.add(resetQuantum, 'resetState').name('Reset');
    quantumFolder.open();

    // ========== Lighting Folder ==========
    const lightingFolder = gui.addFolder('Lighting');
    lightingFolder.add(guiState.lighting, 'ambientIntensity', 0, 2, 0.01).onChange(applyLightingSettings);
    lightingFolder.addColor(guiState.lighting, 'ambientColor').onChange(applyLightingSettings);
    lightingFolder.add(guiState.lighting, 'keyIntensity', 0, 6, 0.01).onChange(applyLightingSettings);
    lightingFolder.addColor(guiState.lighting, 'keyColor').onChange(applyLightingSettings);
    lightingFolder.add(guiState.lighting, 'rimIntensity', 0, 6, 0.01).onChange(applyLightingSettings);
    lightingFolder.addColor(guiState.lighting, 'rimColor').onChange(applyLightingSettings);
    lightingFolder.close();

    // ========== Materials Folder ==========
    const materialFolder = gui.addFolder('Materials');
    materialFolder.addColor(guiState.materials, 'nucleusColor').name('Nucleus Color').onChange(applyMaterialSettings);
    materialFolder.addColor(guiState.materials, 'nucleusEmissive').name('Nucleus Emissive').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'nucleusEmissiveIntensity', 0, 4, 0.01).name('Nucleus Emissive Intensity').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'nucleusMetalness', 0, 1, 0.01).name('Nucleus Metalness').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'nucleusRoughness', 0, 1, 0.01).name('Nucleus Roughness').onChange(applyMaterialSettings);
    
    materialFolder.addColor(guiState.materials, 'orbiterColor').name('Orbiter Color').onChange(applyMaterialSettings);
    materialFolder.addColor(guiState.materials, 'orbiterEmissive').name('Orbiter Emissive').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'orbiterEmissiveIntensity', 0, 4, 0.01).name('Orbiter Emissive Intensity').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'orbiterMetalness', 0, 1, 0.01).name('Orbiter Metalness').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'orbiterRoughness', 0, 1, 0.01).name('Orbiter Roughness').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'orbiterTransmission', 0, 1, 0.01).name('Orbiter Transmission').onChange(applyMaterialSettings);
    
    materialFolder.add(guiState.materials, 'trailOpacity', 0, 1, 0.01).name('Trail Opacity').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'particleOpacity', 0, 1, 0.01).name('Particle Opacity').onChange(applyMaterialSettings);
    materialFolder.add(guiState.materials, 'particleSize', 0.2, 4, 0.1).name('Particle Size').onChange(applyMaterialSettings);
    materialFolder.close();

    // ========== Field Folder ==========
    const fieldFolder = gui.addFolder('Field');
    fieldFolder.add(guiState.field, 'strength', 0, 4, 0.01).name('Field Strength').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'glow', 0, 2, 0.01).name('Field Glow').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'expansionSpeed', 0, 3, 0.1).name('Expansion Speed').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'expansionRings', 0, 6, 0.5).name('Expansion Rings').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'nucleusMass', 1, 20, 0.5).name('Nucleus Mass (GM)').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'gridDensity', 4, 64, 1).name('Grid Density').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'curvatureWidth', 20, 200, 1).name('Curvature Width (σ)').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'curvatureDepth', 5, 60, 1).name('Curvature Depth').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'surfaceThickness', 0, 10, 0.5).name('Surface Thickness').onChange(applyFieldSettings);
    fieldFolder.add(guiState.field, 'randomScale', 1, 9, 1).name('Random Scale (1-9)');
    fieldFolder.add({ randomize: randomizeField }, 'randomize').name('✨ Randomize Field');
    fieldFolder.close();

    // ========== Scene Folder ==========
    const sceneFolder = gui.addFolder('Scene');
    sceneFolder.add(guiState.scene, 'fogDensity', 0, 0.01, 0.0001).name('Fog Density').onChange(applySceneSettings);
    sceneFolder.add(guiState.scene, 'toneMappingExposure', 0.2, 3, 0.01).name('Tone Mapping Exposure').onChange(applySceneSettings);
    sceneFolder.close();

    // ========== Camera Folder ==========
    const cameraFolder = gui.addFolder('Camera');
    cameraFolder.add(guiState.camera, 'fov', 30, 90, 1).name('FOV').onChange(applyCameraSettings);
    cameraFolder.add(guiState.camera, 'baseDistance', 80, 260, 1).name('Base Distance').onChange(applyCameraSettings);
    cameraFolder.close();

    // ========== Orbit Folder ==========
    const orbitFolder = gui.addFolder('Orbit');
    orbitFolder.add(guiState.orbit, 'gravityG', 20, 260, 1).name('Gravity G').onChange(applyOrbitSettings);
    orbitFolder.add(guiState.orbit, 'softening', 1, 60, 1).name('Softening').onChange(applyOrbitSettings);
    orbitFolder.close();

    // ========== Nucleus Motion Folder ==========
    if (nucleusMotion) {
        createNucleusMotionFolder(gui, nucleusMotion);
    }

    // ========== Environment Folder (placeholder) ==========
    const envFolder = gui.addFolder('Environment');
    envFolder.add(guiState.environment, 'envPreset', ['None', 'HDR_01', 'HDR_02']).name('Environment Preset');
    envFolder.add(guiState.environment, 'envRotation', -180, 180, 1).name('Rotation');
    envFolder.add(guiState.environment, 'envIntensity', 0, 3, 0.01).name('Intensity');
    envFolder.domElement.classList.add('gui-disabled');
    envFolder.close();

    // Initial sync of custom HTML elements
    syncQuantumDisplay();

    // Draggable controls setup (existing custom panel)
    const controlsEl = document.querySelector('.controls');
    const homeBtnEl = document.querySelector('.home-btn');
    const fsBtnEl = document.querySelector('.fullscreen-btn');

    function saveControlsPos(x, y) {
        try { localStorage.setItem('controlsPos', JSON.stringify({ x: x, y: y })); } catch (e) { /* ignore */ }
    }

    function loadControlsPos() {
        try {
            const v = JSON.parse(localStorage.getItem('controlsPos'));
            if (v && typeof v.x === 'number' && typeof v.y === 'number') return v;
        } catch (e) { /* ignore */ }
        return null;
    }

    function clampToViewport(x, y, el) {
        const rect = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const nx = Math.min(Math.max(0, x), vw - rect.width);
        const ny = Math.min(Math.max(0, y), vh - rect.height);
        return { x: nx, y: ny };
    }

    function intersects(a, b) {
        return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    }

    function avoidOverlapping(x, y) {
        const rect = controlsEl.getBoundingClientRect();
        const newRect = { left: x, top: y, right: x + rect.width, bottom: y + rect.height };
        const homeRect = homeBtnEl ? homeBtnEl.getBoundingClientRect() : null;
        const fsRect = fsBtnEl ? fsBtnEl.getBoundingClientRect() : null;

        if (homeRect && intersects(newRect, homeRect)) {
            y = Math.max(y, homeRect.bottom + 8);
        }
        if (fsRect && intersects(newRect, fsRect)) {
            x = Math.min(x, fsRect.left - rect.width - 8);
        }

        return clampToViewport(x, y, controlsEl);
    }

    if (controlsEl) {
        const saved = loadControlsPos();
        if (saved) {
            const p = clampToViewport(saved.x, saved.y, controlsEl);
            controlsEl.style.left = p.x + 'px';
            controlsEl.style.top = p.y + 'px';
        }

        let dragging = false;
        let startX = 0;
        let startY = 0;
        let origX = 0;
        let origY = 0;

        controlsEl.addEventListener('pointerdown', (ev) => {
            if (ev.target === controlsEl) {
                ev.preventDefault();
                dragging = true;
                controlsEl.setPointerCapture(ev.pointerId);
                controlsEl.classList.add('dragging');
                startX = ev.clientX;
                startY = ev.clientY;
                origX = parseFloat(getComputedStyle(controlsEl).left) || 0;
                origY = parseFloat(getComputedStyle(controlsEl).top) || 0;
            } else {
                dragging = false;
            }
        });

        window.addEventListener('pointermove', (ev) => {
            if (!dragging) return;
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            const nx = origX + dx;
            const ny = origY + dy;
            const p = clampToViewport(nx, ny, controlsEl);
            controlsEl.style.left = p.x + 'px';
            controlsEl.style.top = p.y + 'px';
        });

        window.addEventListener('pointerup', (ev) => {
            if (!dragging) return;
            dragging = false;
            controlsEl.releasePointerCapture(ev.pointerId);
            controlsEl.classList.remove('dragging');
            const nx = parseFloat(getComputedStyle(controlsEl).left) || 0;
            const ny = parseFloat(getComputedStyle(controlsEl).top) || 0;
            const p = avoidOverlapping(nx, ny);
            controlsEl.style.left = p.x + 'px';
            controlsEl.style.top = p.y + 'px';
            saveControlsPos(p.x, p.y);
        });
    }

    // Fullscreen button
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', () => {
            const container = document.querySelector('.container');
            if (!container) return;
            if (!document.fullscreenElement) {
                (container.requestFullscreen || container.webkitRequestFullscreen || container.mozRequestFullScreen || container.msRequestFullscreen).call(container);
            } else {
                (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen).call(document);
            }
        });

        document.addEventListener('fullscreenchange', () => {
            fullscreenBtn.textContent = document.fullscreenElement ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
        });
    }

    // Cursor visibility
    let cursorTimeout;
    document.addEventListener('mousemove', () => {
        document.body.classList.add('cursor-visible');
        clearTimeout(cursorTimeout);
        cursorTimeout = setTimeout(() => {
            document.body.classList.remove('cursor-visible');
        }, 3000);
    });

    // Handle initial zoom from localStorage
    try {
        const savedZoom = parseFloat(localStorage.getItem('zoomLevel'));
        if (!isNaN(savedZoom) && savedZoom > 0) {
            setZoom(savedZoom);
            guiState.quantum.zoomLevel = savedZoom; // Sync GUI state with loaded value
            syncQuantumDisplay();
            updateCamera();
        }
    } catch (e) { /* ignore */ }

    // Camera interaction
    let cameraDragging = false;
    let cameraMoved = false;
    let cameraStartX = 0;
    let cameraStartY = 0;
    let skipClickPulseUntil = 0; // Prevent pulse ring after camera drag

    renderer.domElement.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return; // Only left-click
        // Check if click is on interactive elements (custom controls, home/fullscreen buttons, dat.GUI)
        const isInteractive = ev.target.closest('.controls, .home-btn, .fullscreen-btn, .dg');
        if (isInteractive) return;

        cameraDragging = true;
        cameraMoved = false;
        cameraStartX = ev.clientX;
        cameraStartY = ev.clientY;
        renderer.domElement.setPointerCapture(ev.pointerId);
    });

    renderer.domElement.addEventListener('pointermove', (ev) => {
        if (!cameraDragging) return;
        const dx = ev.clientX - cameraStartX;
        const dy = ev.clientY - cameraStartY;
        
        if (Math.abs(dx) + Math.abs(dy) > 2) cameraMoved = true; // Mark as moved if drag is significant

        cameraStartX = ev.clientX;
        cameraStartY = ev.clientY;
        cameraOrbit.yaw -= dx * 0.005; // Adjust sensitivity as needed
        cameraOrbit.pitch -= dy * 0.005;
        cameraOrbit.pitch = Math.max(-1.2, Math.min(1.2, cameraOrbit.pitch)); // Clamp pitch to prevent flipping
        updateCamera();
    });

    renderer.domElement.addEventListener('pointerup', (ev) => {
        if (!cameraDragging) return;
        cameraDragging = false;
        renderer.domElement.releasePointerCapture(ev.pointerId);
        if (cameraMoved) skipClickPulseUntil = performance.now() + 200; // Prevent pulse for a short time after drag
    });

    renderer.domElement.addEventListener('wheel', (ev) => {
        const isInteractive = ev.target.closest('.controls, .home-btn, .fullscreen-btn, .dg');
        if (isInteractive) return;

        ev.preventDefault(); // Prevent page scrolling
        const zoomFactor = 1 - ev.deltaY * 0.001; // Adjust zoom speed
        const newZoom = Math.min(4, Math.max(0.5, getZoom() * zoomFactor));
        setZoom(newZoom);
        guiState.quantum.zoomLevel = newZoom; // Sync GUI state
        syncQuantumDisplay();
        updateCamera();
        try { localStorage.setItem('zoomLevel', String(getZoom())); } catch (e) { /* ignore */ }
    }, { passive: false });

    // Initialize pulse ring effect from quantum_map module
    initPulseRingEffect(() => skipClickPulseUntil);

    // Initialize click-to-move for nucleus
    if (nucleusMotion) {
        initClickToMove(camera, nucleusMotion, () => skipClickPulseUntil);
    }

    // Window resize handler
    window.addEventListener('resize', () => {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        
        // Re-clamp and save position of custom controls panel
        if (controlsEl) {
            const nx = parseFloat(getComputedStyle(controlsEl).left) || 0;
            const ny = parseFloat(getComputedStyle(controlsEl).top) || 0;
            const p = clampToViewport(nx, ny, controlsEl);
            controlsEl.style.left = p.x + 'px';
            controlsEl.style.top = p.y + 'px';
            saveControlsPos(p.x, p.y);
        }
    });

    return { gui, quantumFolder, syncQuantumDisplay, applyQuantumSettings };
}