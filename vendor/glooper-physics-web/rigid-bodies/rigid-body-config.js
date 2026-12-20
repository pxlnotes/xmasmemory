import { PhysicsCollisionShapeKind } from "../collision/physics-collision-geometry.js";
import { PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
export var RigidBodyAxisLocks;
(function (RigidBodyAxisLocks) {
    RigidBodyAxisLocks[RigidBodyAxisLocks["none"] = 0] = "none";
    RigidBodyAxisLocks[RigidBodyAxisLocks["linearX"] = 1] = "linearX";
    RigidBodyAxisLocks[RigidBodyAxisLocks["linearY"] = 2] = "linearY";
    RigidBodyAxisLocks[RigidBodyAxisLocks["linearZ"] = 4] = "linearZ";
    RigidBodyAxisLocks[RigidBodyAxisLocks["angularX"] = 8] = "angularX";
    RigidBodyAxisLocks[RigidBodyAxisLocks["angularY"] = 16] = "angularY";
    RigidBodyAxisLocks[RigidBodyAxisLocks["angularZ"] = 32] = "angularZ";
    RigidBodyAxisLocks[RigidBodyAxisLocks["allLinear"] = 7] = "allLinear";
    RigidBodyAxisLocks[RigidBodyAxisLocks["allAngular"] = 56] = "allAngular";
    RigidBodyAxisLocks[RigidBodyAxisLocks["all"] = 63] = "all";
})(RigidBodyAxisLocks || (RigidBodyAxisLocks = {}));
export class RigidBodyConfig {
    name = "";
    shapeKind = PhysicsCollisionShapeKind.box;
    mass = 1;
    angularMass = 1;
    useAnisotropicAngularInertia = false;
    angularInertia = PhysicsVector3.one;
    linearDamping = Math.fround(0.1);
    angularDamping = Math.fround(0.1);
    restitution = Math.fround(0.05);
    staticFriction = Math.fround(0.8);
    dynamicFriction = Math.fround(0.6);
    centerOfMass = PhysicsVector3.zero;
    colliderCenter = PhysicsVector3.zero;
    colliderHalfExtents = new PhysicsVector3(0.5, 0.5, 0.5);
    colliderRadius = Math.fround(0.5);
    colliderRadii = new PhysicsVector3(0.5, 0.5, 0.5);
    surfaceId = 0;
    collisionLayer = 1;
    collisionMask = 0xffffffff;
    axisLocks = RigidBodyAxisLocks.none;
    isKinematic = false;
    useGravity = true;
    enableCollision = true;
    canSleep = true;
    validate() {
        if (!Number.isInteger(this.shapeKind) ||
            this.shapeKind < PhysicsCollisionShapeKind.box ||
            this.shapeKind > PhysicsCollisionShapeKind.ellipsoid) {
            throw new RangeError("shapeKind is invalid.");
        }
        PhysicsValidation.requirePositive(this.mass, "mass");
        PhysicsValidation.requirePositive(this.angularMass, "angularMass");
        if (!this.angularInertia.isFinite || this.angularInertia.x <= 0 ||
            this.angularInertia.y <= 0 || this.angularInertia.z <= 0) {
            throw new RangeError("angularInertia must be finite and positive.");
        }
        PhysicsValidation.requireNonNegative(this.linearDamping, "linearDamping");
        PhysicsValidation.requireNonNegative(this.angularDamping, "angularDamping");
        PhysicsValidation.requireNonNegative(this.restitution, "restitution");
        PhysicsValidation.requireNonNegative(this.staticFriction, "staticFriction");
        PhysicsValidation.requireNonNegative(this.dynamicFriction, "dynamicFriction");
        if (!this.centerOfMass.isFinite || !this.colliderCenter.isFinite) {
            throw new RangeError("Rigid body centers must be finite.");
        }
        if (!this.colliderHalfExtents.isFinite ||
            this.colliderHalfExtents.x <= 0 ||
            this.colliderHalfExtents.y <= 0 ||
            this.colliderHalfExtents.z <= 0) {
            throw new RangeError("colliderHalfExtents must be finite and positive.");
        }
        PhysicsValidation.requirePositive(this.colliderRadius, "colliderRadius");
        if (!this.colliderRadii.isFinite || this.colliderRadii.x <= 0 ||
            this.colliderRadii.y <= 0 || this.colliderRadii.z <= 0) {
            throw new RangeError("colliderRadii must be finite and positive.");
        }
        if (!Number.isInteger(this.surfaceId) || this.surfaceId < 0) {
            throw new RangeError("surfaceId is invalid.");
        }
        if (!Number.isInteger(this.collisionLayer) || this.collisionLayer <= 0) {
            throw new RangeError("collisionLayer is invalid.");
        }
        if (!Number.isInteger(this.collisionMask) || this.collisionMask < 0) {
            throw new RangeError("collisionMask is invalid.");
        }
        if ((this.axisLocks & ~RigidBodyAxisLocks.all) !== 0) {
            throw new RangeError("axisLocks is invalid.");
        }
    }
}
export class RigidBodyState {
    transform = PhysicsTransform.identity;
    linearVelocity = PhysicsVector3.zero;
    angularVelocity = PhysicsVector3.zero;
    frictionLinearVelocity = PhysicsVector3.zero;
    frictionAngularVelocity = PhysicsVector3.zero;
    accumulatedForce = PhysicsVector3.zero;
    accumulatedTorque = PhysicsVector3.zero;
    isSleeping = false;
    hasContact = false;
    hasHitWall = false;
    sleepTimerSeconds = 0;
    clearAccumulators() {
        this.accumulatedForce = PhysicsVector3.zero;
        this.accumulatedTorque = PhysicsVector3.zero;
    }
    validate() {
        if (!this.transform.isFinite || !this.linearVelocity.isFinite ||
            !this.angularVelocity.isFinite || !this.frictionLinearVelocity.isFinite ||
            !this.frictionAngularVelocity.isFinite || !this.accumulatedForce.isFinite ||
            !this.accumulatedTorque.isFinite) {
            throw new RangeError("Rigid body state contains a non-finite value.");
        }
        PhysicsValidation.requireNonNegative(this.sleepTimerSeconds, "sleepTimerSeconds");
    }
}
