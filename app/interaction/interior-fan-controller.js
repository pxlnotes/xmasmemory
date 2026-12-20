import { Matrix, Vector3 } from "@glooper/framework";
import { INTERACTION_CONFIG as C } from "./interior-interaction-config.js";
export class InteriorFanController {
    scene;
    enabled = false;
    speed = 0;
    angle = 0;
    item;
    constructor(scene) {
        this.scene = scene;
        let found = -1;
        for (let i = 0; i < scene.items.length; i += 1)
            if (scene.interior.parts[scene.items[i].interiorIndex].mesh.name === C.fanMesh) {
                if (found >= 0)
                    throw new Error("Expected a single fan blade mesh part.");
                found = i;
            }
        if (found < 0)
            throw new Error("Missing fan blade mesh.");
        this.item = found;
    }
    restore(angle, speed) { this.angle = angle; this.speed = speed; this.apply(); }
    update(elapsed, active) {
        if (!active || !Number.isFinite(elapsed) || elapsed <= 0)
            return;
        const dt = Math.min(elapsed, C.maximumDelta), target = this.enabled ? C.fanSpeed : 0;
        if (this.speed === 0 && target === 0)
            return;
        const before = this.speed, seconds = this.enabled ? C.fanStartSeconds : C.fanStopSeconds, step = C.fanSpeed / seconds * dt;
        this.speed = this.speed < target ? Math.min(target, this.speed + step) : Math.max(target, this.speed - step);
        this.angle = (this.angle + (before + this.speed) * .5 * dt) % (Math.PI * 2);
        this.apply();
    }
    apply() { this.scene.setWorld(this.item, Matrix.multiply(Matrix.multiply(Matrix.createTranslation(Vector3.multiply(C.fanPivot, -1)), Matrix.createRotationY(this.angle)), Matrix.createTranslation(C.fanPivot)), true); }
}
