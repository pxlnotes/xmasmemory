import { Key, Vector3 } from "@glooper/framework";
import { INTERIOR_CONFIG } from "./scene/interior/interior-config.js";
export const CAMERA_CONFIG = Object.freeze({
    initialPosition: INTERIOR_CONFIG.cameraPosition, initialTarget: INTERIOR_CONFIG.cameraTarget, up: Object.freeze(Vector3.up),
    fieldOfView: Math.PI / 4, nearPlane: INTERIOR_CONFIG.nearPlane, farPlane: INTERIOR_CONFIG.farPlane,
    pitchLimit: 1.5, maximumDeltaSeconds: .1, directionEpsilon: .000001, millisecondsPerSecond: 1000,
    forwardKey: Key.w, backKey: Key.s, leftKey: Key.a, rightKey: Key.d,
});
