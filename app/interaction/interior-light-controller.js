import { INTERACTION_CONFIG as C } from "./interior-interaction-config.js";
import { RIGID_CONFIG } from "./interior-rigid-body-config.js";
/** Block-owned light enable state consumed by the lighting snapshot; source light colours stay intact. */
export class InteriorLightController {
    scene;
    lightIndices = [];
    itemIndices = [];
    tableLampHidden = false;
    tableLampUnplugged = false;
    pointEnabled = [];
    version = 0;
    constructor(scene) {
        this.scene = scene;
        const interior = scene.interior;
        for (let i = 0; i < interior.lights.length; i += 1)
            this.pointEnabled.push(true);
        for (let group = 0; group < C.lightGroupCount; group += 1) {
            const ids = C.lightIds[group], indices = [], items = [];
            for (let id = 0; id < ids.length; id += 1) {
                let found = -1;
                for (let i = 0; i < interior.lights.length; i += 1)
                    if (interior.lights[i].id === ids[id]) {
                        if (found >= 0)
                            throw new Error(`Duplicate lamp light: ${ids[id]}`);
                        found = i;
                    }
                if (found < 0)
                    throw new Error(`Missing lamp light: ${ids[id]}`);
                indices.push(found);
            }
            const meshes = C.emitterMeshes[group];
            for (let m = 0; m < meshes.length; m += 1) {
                let count = 0;
                for (let i = 0; i < scene.items.length; i += 1) {
                    const index = scene.items[i].interiorIndex;
                    if (interior.parts[index].mesh.name === meshes[m]) {
                        items.push(index);
                        count += 1;
                    }
                }
                if (count !== 1)
                    throw new Error(`Expected one luminous mesh part: ${meshes[m]}`);
            }
            this.lightIndices.push(indices);
            this.itemIndices.push(items);
        }
    }
    hideTableLamp() { this.tableLampHidden = true; this.setEnabled(RIGID_CONFIG.tableLampGroup, false); }
    unplugTableLamp() { this.tableLampUnplugged = true; this.setEnabled(RIGID_CONFIG.tableLampGroup, false); }
    setEnabled(group, enabled) {
        if (!Number.isInteger(group) || group < 0 || group >= C.lightGroupCount)
            throw new RangeError("Invalid light group.");
        if (group === RIGID_CONFIG.tableLampGroup && (this.tableLampUnplugged || this.tableLampHidden))
            enabled = false;
        const lights = this.lightIndices[group], items = this.itemIndices[group];
        let changed = false;
        for (let i = 0; i < lights.length; i += 1) {
            const id = lights[i];
            if (this.pointEnabled[id] !== enabled) {
                this.pointEnabled[id] = enabled;
                changed = true;
            }
        }
        for (let i = 0; i < items.length; i += 1)
            this.scene.setEmission(items[i], enabled);
        if (changed)
            this.version += 1;
    }
}
