import { BoundingBox, Matrix, Vector3 } from "@glooper/framework";
import { InteriorBoxCollider } from "./interior-collider-data.js";
import { INTERIOR_SUPPORT_CONFIG as CONFIG } from "./interior-support-config.js";
export function appendInteriorSupports(scene) {
    for (let i = 0; i < CONFIG.surfaces.length; i += 1) {
        const s = CONFIG.surfaces[i];
        requireOwner(s[0]);
        add(s[0] + CONFIG.suffix + i, new Vector3(s[3], s[1], s[4]), new Vector3(s[5], s[2], s[6]));
    }
    const bounds = requireOwner(CONFIG.cabinet);
    add(CONFIG.cabinet + CONFIG.suffix, new Vector3(bounds.min.x, CONFIG.cabinetBottom, bounds.min.z), new Vector3(bounds.max.x, CONFIG.cabinetTop, bounds.max.z));
    function requireOwner(name) {
        let result;
        for (let i = 0; i < scene.parts.length; i += 1)
            if (scene.parts[i].name === name) {
                const bounds = scene.parts[i].part.bounds;
                if (bounds === undefined)
                    throw new Error(`Missing support bounds: ${name}.`);
                result = result === undefined ? bounds : BoundingBox.createMerged(result, bounds);
            }
        if (result === undefined)
            throw new Error(`Missing support owner: ${name}.`);
        return result;
    }
    function add(name, min, max) {
        scene.colliders.addInstance(new InteriorBoxCollider(name, Vector3.multiply(Vector3.add(min, max), .5), Vector3.subtract(max, min), Matrix.identity));
    }
}
