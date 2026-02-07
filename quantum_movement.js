/**
 * Quantum Movement - Nucleus Motion Module
 * Contains: floating, breathing, rotation, excitation-reactive movement, and click-to-move
 */

import * as THREE from 'https://cdn.skypack.dev/three@0.128.0';

/**
 * Default motion settings for the nucleus
 */
export const nucleusMotionDefaults = {
    floatAmplitude: 0.0,
    floatSpeed: 0.5,
    rotationSpeed: 0.1,
    breatheAmount: 0.02,
    shakeOnExcite: true,
    shakeIntensity: 0.1,
    clickToMove: true,   // Enabled by default for interactive spacetime dragging
    moveSpeed: 3.0,
    returnToCenter: true,
    returnDelay: 2.0
};

// Internal state for click-to-move (not in GUI state)
const clickMoveState = {
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    currentX: 0,
    currentY: 0,
    currentZ: 0,
    hasTarget: false,
    lastMoveTime: 0
};

/**
 * Creates a motion state object with default values
 * @returns {Object} Motion settings object
 */
export function createMotionState() {
    return { ...nucleusMotionDefaults };
}

/**
 * Converts screen click coordinates to 3D world position on a horizontal plane
 * @param {MouseEvent} event - The click event
 * @param {THREE.Camera} camera - The camera
 * @param {number} planeY - Y position of the target plane (default 0)
 * @returns {THREE.Vector3} World position
 */
export function screenToWorld(event, camera, planeY = 0) {
    const mouse = new THREE.Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1
    );
    
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    
    // Intersect with horizontal plane at planeY
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    const target = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, target);
    
    // Clamp to reasonable bounds
    if (target) {
        target.x = Math.max(-50, Math.min(50, target.x));
        target.z = Math.max(-50, Math.min(50, target.z));
    }
    
    return target || new THREE.Vector3(0, planeY, 0);
}

/**
 * Sets click target position for nucleus
 * @param {THREE.Vector3} worldPos - Target world position
 */
export function setClickTarget(worldPos) {
    clickMoveState.targetX = worldPos.x;
    clickMoveState.targetY = worldPos.y;
    clickMoveState.targetZ = worldPos.z;
    clickMoveState.hasTarget = true;
    clickMoveState.lastMoveTime = performance.now() / 1000;
}

/**
 * Initializes click-to-move handler
 * @param {THREE.Camera} camera - The camera for raycasting
 * @param {Object} motionState - Motion settings
 * @param {Function} getSkipUntil - Optional getter for pulse skip (to avoid conflicts)
 */
export function initClickToMove(camera, motionState, getSkipUntil) {
    document.addEventListener('click', (ev) => {
        if (!motionState.clickToMove) return;
        
        // Skip if click is on interactive elements
        const isInteractive = ev.target.closest('.controls, .home-btn, .fullscreen-btn, button, .dg');
        if (isInteractive) return;
        
        // Skip if we should skip (e.g., after camera drag)
        const skipUntil = getSkipUntil ? getSkipUntil() : 0;
        if (performance.now() < skipUntil) return;
        
        const worldPos = screenToWorld(ev, camera, 0);
        setClickTarget(worldPos);
    });
}

/**
 * Updates nucleus movement based on motion settings
 * @param {THREE.Mesh} nucleus - The nucleus mesh to animate
 * @param {Object} motionState - Current motion settings
 * @param {number} elapsedTime - Total elapsed time from clock
 * @param {number} dt - Delta time for this frame
 * @param {number} excitationPercent - Current excitation level (0-100)
 */
export function updateNucleusMotion(nucleus, motionState, elapsedTime, dt, excitationPercent) {
    const {
        floatAmplitude,
        floatSpeed,
        rotationSpeed,
        breatheAmount,
        shakeOnExcite,
        shakeIntensity,
        clickToMove,
        moveSpeed,
        returnToCenter,
        returnDelay
    } = motionState;

    // Handle return to center after delay
    if (returnToCenter && clickMoveState.hasTarget) {
        const timeSinceMove = elapsedTime - clickMoveState.lastMoveTime;
        if (timeSinceMove > returnDelay) {
            clickMoveState.targetX = 0;
            clickMoveState.targetY = 0;
            clickMoveState.targetZ = 0;
        }
    }

    // Smooth interpolation toward target (if click-to-move enabled)
    if (clickToMove && clickMoveState.hasTarget) {
        const lerpFactor = 1 - Math.exp(-moveSpeed * dt);
        clickMoveState.currentX += (clickMoveState.targetX - clickMoveState.currentX) * lerpFactor;
        clickMoveState.currentY += (clickMoveState.targetY - clickMoveState.currentY) * lerpFactor;
        clickMoveState.currentZ += (clickMoveState.targetZ - clickMoveState.currentZ) * lerpFactor;
        
        // Check if close enough to target to stop
        const dist = Math.sqrt(
            Math.pow(clickMoveState.targetX - clickMoveState.currentX, 2) +
            Math.pow(clickMoveState.targetY - clickMoveState.currentY, 2) +
            Math.pow(clickMoveState.targetZ - clickMoveState.currentZ, 2)
        );
        if (dist < 0.01 && clickMoveState.targetX === 0 && clickMoveState.targetZ === 0) {
            clickMoveState.hasTarget = false;
        }
    }

    // Floating motion (vertical oscillation) - added on top of click position
    const floatY = Math.sin(elapsedTime * floatSpeed) * floatAmplitude;
    
    // Breathing scale (subtle size pulsation)
    const breatheScale = 1 + Math.sin(elapsedTime * 0.8) * breatheAmount;
    
    // Base position from click-to-move + floating
    let posX = clickMoveState.currentX;
    let posY = clickMoveState.currentY + floatY;
    let posZ = clickMoveState.currentZ;

    // Excitation shake effect
    if (shakeOnExcite && excitationPercent > 0) {
        const shake = (excitationPercent / 100) * shakeIntensity;
        posX += (Math.random() - 0.5) * shake;
        posY += (Math.random() - 0.5) * shake;
        posZ += (Math.random() - 0.5) * shake;
    }

    // Apply position
    nucleus.position.set(posX, posY, posZ);

    // Apply breathing scale
    nucleus.scale.setScalar(breatheScale);

    // Apply rotation
    nucleus.rotation.y += dt * rotationSpeed;
    nucleus.rotation.x += dt * rotationSpeed * 0.5;
}

/**
 * Creates GUI folder for nucleus motion controls
 * @param {dat.GUI} gui - The dat.GUI instance
 * @param {Object} motionState - Motion settings object to bind
 * @returns {dat.GUI} The created folder
 */
export function createNucleusMotionFolder(gui, motionState) {
    const folder = gui.addFolder('Nucleus Motion');
    
    folder.add(motionState, 'floatAmplitude', 0, 2, 0.05).name('Float Height');
    folder.add(motionState, 'floatSpeed', 0, 2, 0.05).name('Float Speed');
    folder.add(motionState, 'rotationSpeed', 0, 1, 0.01).name('Rotation');
    folder.add(motionState, 'breatheAmount', 0, 0.1, 0.005).name('Breathe');
    folder.add(motionState, 'shakeOnExcite').name('Shake on Excite');
    folder.add(motionState, 'shakeIntensity', 0, 0.5, 0.01).name('Shake Intensity');
    folder.add(motionState, 'clickToMove').name('Click to Move');
    folder.add(motionState, 'moveSpeed', 0.5, 10, 0.5).name('Move Speed');
    folder.add(motionState, 'returnToCenter').name('Return to Center');
    folder.add(motionState, 'returnDelay', 0.5, 5, 0.5).name('Return Delay');
    
    folder.close();
    
    return folder;
}
