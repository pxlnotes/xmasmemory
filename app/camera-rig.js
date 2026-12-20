import { Vector3 } from "@glooper/framework";
import { FpsCamera } from "./fps-camera.js";
import { FPS_CONFIG as F } from "./fps-camera-config.js";
import { CAMERA_CONFIG as C } from "./camera-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "./scene/interior/interior-christmas-config.js";
export class CameraRig {
    fps = new FpsCamera();
    configure(world, doors, bodies) { this.fps.configure(world, doors, bodies); }
    configurePortal(world, character, doors, bodies, move, afterStep) {
        this.fps.configure(world, doors, bodies, character);
        this.fps.portalMove = move;
        this.fps.portalAfterStep = afterStep;
    }
    setRigidInteraction(interaction) { this.fps.rigidInteraction = interaction; }
    get position() { return this.fps.position; }
    get feet() { return this.fps.feet; }
    get previousFeet() { return this.fps.previousFeet; }
    get capsuleHeight() { return this.fps.capsuleHeight; }
    get view() { return this.fps.view; }
    get projection() { return this.fps.projection; }
    translate(offset) { this.fps.translate(offset); }
    refreshViewport(window) { return this.fps.refreshViewport(window); }
    startInFps(window) {
        // Keep the menu viewpoint on the floor, without the menu's tilt or sideways framing.
        const eye = new Vector3(TREE.menuEye.x, F.standingEyeHeight, TREE.menuEye.z);
        const dx = TREE.position.x - eye.x, dz = TREE.position.z - eye.z;
        const pitch = Math.atan2(TREE.position.y + TREE.height * .5 - eye.y, Math.hypot(dx, dz));
        if (!this.fps.tryEnter(eye, Math.atan2(dx, dz), pitch) && !this.tryFallbackPosition())
            throw new Error("The initial FPS position is blocked or has no walkable floor.");
        this.refreshViewport(window);
    }
    tryFallbackPosition() {
        const forward = Vector3.normalize(Vector3.subtract(C.initialTarget, C.initialPosition));
        return this.fps.tryEnter(C.initialPosition, Math.atan2(forward.x, forward.z), Math.asin(forward.y));
    }
    update(window, time, paused = false) {
        if (!window.isActive || paused || !this.refreshViewport(window)) {
            this.releaseMouse();
            return false;
        }
        const recovery = this.fps.recoveryVersion;
        this.fps.update(window, time);
        if (this.fps.recoveryFailed) {
            if (!this.tryFallbackPosition())
                this.startInFps(window);
            return true;
        }
        return recovery !== this.fps.recoveryVersion;
    }
    releaseMouse() { this.fps.releaseMouse(); }
}
