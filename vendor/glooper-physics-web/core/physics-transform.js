import { PhysicsValidation } from "./physics-validation.js";
import { PhysicsVector3 } from "./physics-vector3.js";
const BASIS_FALLBACK_EPSILON = 0.0000001;
export var PhysicsBasisReorthogonalizationMode;
(function (PhysicsBasisReorthogonalizationMode) {
    PhysicsBasisReorthogonalizationMode[PhysicsBasisReorthogonalizationMode["preserveForward"] = 0] = "preserveForward";
    PhysicsBasisReorthogonalizationMode[PhysicsBasisReorthogonalizationMode["preserveUp"] = 1] = "preserveUp";
})(PhysicsBasisReorthogonalizationMode || (PhysicsBasisReorthogonalizationMode = {}));
export class PhysicsBasis {
    static identity = new PhysicsBasis(PhysicsVector3.unitX, PhysicsVector3.unitY, PhysicsVector3.unitZ);
    right;
    forward;
    up;
    constructor(right, forward, up) {
        this.right = right;
        this.forward = forward;
        this.up = up;
    }
    get isFinite() {
        return this.right.isFinite && this.forward.isFinite && this.up.isFinite;
    }
    transformDirection(localDirection) {
        return PhysicsVector3.add(PhysicsVector3.add(PhysicsVector3.multiply(this.right, localDirection.x), PhysicsVector3.multiply(this.forward, localDirection.y)), PhysicsVector3.multiply(this.up, localDirection.z));
    }
    reorthogonalize(mode = PhysicsBasisReorthogonalizationMode.preserveForward) {
        if (mode === PhysicsBasisReorthogonalizationMode.preserveUp) {
            const forward = PhysicsBasis.normalizeOrFallback(PhysicsVector3.cross(this.up, this.right), this.forward, PhysicsVector3.unitY);
            const right = PhysicsBasis.normalizeOrFallback(PhysicsVector3.cross(forward, this.up), this.right, PhysicsVector3.unitX);
            const up = PhysicsBasis.normalizeOrFallback(PhysicsVector3.cross(right, forward), this.up, PhysicsVector3.unitZ);
            return new PhysicsBasis(right, forward, up);
        }
        if (mode !== PhysicsBasisReorthogonalizationMode.preserveForward) {
            throw new RangeError("Unsupported physics basis reorthogonalization mode.");
        }
        const up = PhysicsBasis.normalizeOrFallback(PhysicsVector3.cross(this.right, this.forward), this.up, PhysicsVector3.unitZ);
        const right = PhysicsBasis.normalizeOrFallback(PhysicsVector3.cross(this.forward, up), this.right, PhysicsVector3.unitX);
        const forward = PhysicsBasis.normalizeOrFallback(PhysicsVector3.cross(up, right), this.forward, PhysicsVector3.unitY);
        return new PhysicsBasis(right, forward, up);
    }
    isOrthonormal(tolerance) {
        PhysicsValidation.requireNonNegative(tolerance, "tolerance");
        return Math.abs(this.right.lengthSquared() - 1) <= tolerance &&
            Math.abs(this.forward.lengthSquared() - 1) <= tolerance &&
            Math.abs(this.up.lengthSquared() - 1) <= tolerance &&
            Math.abs(PhysicsVector3.dot(this.right, this.forward)) <= tolerance &&
            Math.abs(PhysicsVector3.dot(this.right, this.up)) <= tolerance &&
            Math.abs(PhysicsVector3.dot(this.forward, this.up)) <= tolerance;
    }
    static normalizeOrFallback(value, fallback, finalFallback) {
        if (value.lengthSquared() > BASIS_FALLBACK_EPSILON)
            return PhysicsVector3.normalize(value);
        if (fallback.lengthSquared() > BASIS_FALLBACK_EPSILON) {
            return PhysicsVector3.normalize(fallback);
        }
        return finalFallback;
    }
}
export class PhysicsTransform {
    static identity = new PhysicsTransform(PhysicsVector3.zero, PhysicsBasis.identity);
    position;
    basis;
    constructor(position, basis) {
        this.position = position;
        this.basis = basis;
    }
    get isFinite() { return this.position.isFinite && this.basis.isFinite; }
    transformPoint(localPoint) {
        return PhysicsVector3.add(this.position, this.basis.transformDirection(localPoint));
    }
}
