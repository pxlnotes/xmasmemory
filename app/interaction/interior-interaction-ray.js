import { Vector3 } from "@glooper/framework";
import { INTERACTION_CONFIG as C } from "./interior-interaction-config.js";
/** Distance-parametrised OBB ray, shared by mounted controls and movable props. */
export function interactionHit(box, origin, direction, limit) {
    const ox = origin.x - box.center.x, oy = origin.y - box.center.y, oz = origin.z - box.center.z;
    let enter = 0, exit = limit;
    for (let a = 0; a < 3; a += 1) {
        const axis = a === 0 ? box.x : a === 1 ? box.y : box.z, half = a === 0 ? box.half.x : a === 1 ? box.half.y : box.half.z;
        const o = ox * axis.x + oy * axis.y + oz * axis.z, d = Vector3.dot(direction, axis);
        if (Math.abs(d) < C.rayEpsilon) {
            if (o < -half || o > half)
                return undefined;
            continue;
        }
        let near = (-half - o) / d, far = (half - o) / d;
        if (near > far) {
            const tmp = near;
            near = far;
            far = tmp;
        }
        enter = Math.max(enter, near);
        exit = Math.min(exit, far);
        if (enter > exit)
            return undefined;
    }
    return enter;
}
