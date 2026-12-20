import { physicsFloat, physicsId } from "../core/physics-id.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
const NORMAL_EPSILON = 0.0000001;
export var PhysicsContactKind;
(function (PhysicsContactKind) {
    PhysicsContactKind[PhysicsContactKind["staticTriangle"] = 0] = "staticTriangle";
    PhysicsContactKind[PhysicsContactKind["dynamicBody"] = 1] = "dynamicBody";
    PhysicsContactKind[PhysicsContactKind["staticSphere"] = 2] = "staticSphere";
})(PhysicsContactKind || (PhysicsContactKind = {}));
export class PhysicsContact {
    kind;
    point;
    normal;
    bodySurfaceId;
    counterpartSurfaceId;
    bodyId;
    counterpartBodyId;
    penetrationDepth;
    constructor(kind, bodyId, counterpartBodyId, point, normal, penetrationDepth, bodySurfaceId, counterpartSurfaceId) {
        this.kind = kind;
        this.point = point;
        this.normal = normal;
        this.bodySurfaceId = bodySurfaceId;
        this.counterpartSurfaceId = counterpartSurfaceId;
        this.bodyId = physicsId(bodyId);
        this.counterpartBodyId = physicsId(counterpartBodyId);
        this.penetrationDepth = physicsFloat(penetrationDepth);
    }
    validate() {
        if (!Number.isInteger(this.kind) ||
            this.kind < PhysicsContactKind.staticTriangle ||
            this.kind > PhysicsContactKind.staticSphere) {
            throw new RangeError("kind is invalid.");
        }
        if (this.bodyId <= 0n)
            throw new RangeError("bodyId is invalid.");
        if (this.kind === PhysicsContactKind.dynamicBody && this.counterpartBodyId <= 0n) {
            throw new RangeError("counterpartBodyId is invalid.");
        }
        if (!this.point.isFinite)
            throw new RangeError("point must be finite.");
        if (!this.normal.isFinite || this.normal.lengthSquared() <= NORMAL_EPSILON) {
            throw new RangeError("normal must be finite and non-zero.");
        }
        PhysicsValidation.requireNonNegative(this.penetrationDepth, "penetrationDepth");
        requireNonNegativeInteger(this.bodySurfaceId, "bodySurfaceId");
        requireNonNegativeInteger(this.counterpartSurfaceId, "counterpartSurfaceId");
    }
}
export class PhysicsDynamicContactReport {
    contact;
    approachSpeed;
    appliedImpulse;
    constructor(contact, approachSpeed, appliedImpulse) {
        this.contact = contact;
        this.approachSpeed = physicsFloat(approachSpeed);
        this.appliedImpulse = physicsFloat(appliedImpulse);
    }
}
export class PhysicsStaticContactReport {
    contact;
    appliedImpulse;
    constructor(contact, appliedImpulse) {
        this.contact = contact;
        this.appliedImpulse = physicsFloat(appliedImpulse);
    }
}
export class PhysicsDynamicContactDetection {
    contact;
    approachSpeed;
    constructor(contact, approachSpeed) {
        this.contact = contact;
        this.approachSpeed = physicsFloat(approachSpeed);
    }
}
export class PhysicsSimulationStepResult {
    staticContactCount;
    dynamicContactCount;
    resolvedContactCount;
    sleepingBodyCount;
    maximumAppliedImpulse;
    constructor(staticContactCount, dynamicContactCount, resolvedContactCount, sleepingBodyCount, maximumAppliedImpulse) {
        this.staticContactCount = staticContactCount;
        this.dynamicContactCount = dynamicContactCount;
        this.resolvedContactCount = resolvedContactCount;
        this.sleepingBodyCount = sleepingBodyCount;
        this.maximumAppliedImpulse = physicsFloat(maximumAppliedImpulse);
    }
}
function requireNonNegativeInteger(value, parameterName) {
    if (!Number.isInteger(value) || value < 0) {
        throw new RangeError(`${parameterName} must be a non-negative integer.`);
    }
}
