import { physicsId } from "../core/physics-id.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
export var PhysicsWorldRaycastTargetKind;
(function (PhysicsWorldRaycastTargetKind) {
    PhysicsWorldRaycastTargetKind[PhysicsWorldRaycastTargetKind["staticTriangle"] = 0] = "staticTriangle";
    PhysicsWorldRaycastTargetKind[PhysicsWorldRaycastTargetKind["staticSphere"] = 1] = "staticSphere";
    PhysicsWorldRaycastTargetKind[PhysicsWorldRaycastTargetKind["dynamicBody"] = 2] = "dynamicBody";
})(PhysicsWorldRaycastTargetKind || (PhysicsWorldRaycastTargetKind = {}));
export class PhysicsWorldRaycastHit {
    targetKind;
    primitiveIndex;
    surfaceId;
    point;
    normal;
    distance;
    pointVelocity;
    bodyId;
    constructor(targetKind, bodyId, primitiveIndex, surfaceId, point, normal, distance, pointVelocity) {
        this.targetKind = targetKind;
        this.primitiveIndex = primitiveIndex;
        this.surfaceId = surfaceId;
        this.point = point;
        this.normal = normal;
        this.distance = distance;
        this.pointVelocity = pointVelocity;
        this.bodyId = physicsId(bodyId);
    }
    get isDynamic() {
        return this.targetKind === PhysicsWorldRaycastTargetKind.dynamicBody;
    }
}
