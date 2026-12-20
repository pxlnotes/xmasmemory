import { Matrix, Vector3 } from "@glooper/framework";
import { InteriorBoxCollider, InteriorColliderData } from "./interior-collider-data.js";
import { InteriorPart } from "./interior-export.js";
import { INTERIOR_SWITCH_CONFIG as CONFIG } from "./interior-switch-config.js";
export function addInteriorSwitches(parts, colliders) {
    let source, box;
    for (let i = 0; i < parts.length; i += 1)
        if (parts[i].name === CONFIG.sourceSwitch) {
            if (source !== undefined)
                throw new Error("Expected one switch mesh part.");
            source = parts[i];
        }
    for (let i = 0; i < colliders.boxCount; i += 1)
        if (colliders.getBox(i).name === CONFIG.sourceSwitch)
            box = colliders.getBox(i);
    if (source === undefined || box === undefined)
        throw new Error("Missing source switch geometry/collider.");
    for (let i = 0; i < CONFIG.names.length; i += 1) {
        const delta = Matrix.multiply(Matrix.multiply(Matrix.createTranslation(Vector3.negate(CONFIG.sourcePivot)), Matrix.createRotationY(CONFIG.rotations[i])), Matrix.createTranslation(CONFIG.positions[i]));
        const name = CONFIG.names[i], part = new InteriorPart(source.mesh, source.part, source.materialIndex, name);
        part.world = delta;
        parts.push(part);
        colliders.addInstance(new InteriorBoxCollider(name, box.center.clone(), box.size.clone(), Matrix.multiply(box.world, delta)));
    }
}
