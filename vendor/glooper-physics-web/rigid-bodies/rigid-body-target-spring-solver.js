import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
const EPSILON = 0.0000001;
export class RigidBodyTargetSpringConfig {
    positionStiffness = 50;
    velocityDamping = 14;
    maximumAcceleration = 75;
    compensateGravity = true;
    validate() {
        PhysicsValidation.requirePositive(this.positionStiffness, "positionStiffness");
        PhysicsValidation.requireNonNegative(this.velocityDamping, "velocityDamping");
        PhysicsValidation.requirePositive(this.maximumAcceleration, "maximumAcceleration");
    }
}
export class RigidBodyTargetSpringSolver {
    constructor() { }
    static apply(body, targetPosition, targetVelocity, worldGravity, config) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (!targetPosition.isFinite)
            throw new RangeError("targetPosition must be finite.");
        if (!targetVelocity.isFinite)
            throw new RangeError("targetVelocity must be finite.");
        if (!worldGravity.isFinite)
            throw new RangeError("worldGravity must be finite.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        if (!body.isDynamic)
            return PhysicsVector3.zero;
        const currentPosition = body.worldCenterOfMass;
        const currentVelocity = body.getVelocityAtWorldPoint(currentPosition);
        let acceleration = PhysicsVector3.add(PhysicsVector3.multiply(PhysicsVector3.subtract(targetPosition, currentPosition), config.positionStiffness), PhysicsVector3.multiply(PhysicsVector3.subtract(targetVelocity, currentVelocity), config.velocityDamping));
        if (config.compensateGravity && body.config.useGravity) {
            acceleration = PhysicsVector3.subtract(acceleration, worldGravity);
        }
        acceleration = RigidBodyTargetSpringSolver.clampMagnitude(acceleration, config.maximumAcceleration);
        const force = PhysicsVector3.multiply(acceleration, body.config.mass);
        body.applyForce(force);
        return force;
    }
    static clampMagnitude(value, maximumLength) {
        const lengthSquared = value.lengthSquared();
        const maximumSquared = maximumLength * maximumLength;
        if (lengthSquared <= maximumSquared || lengthSquared <= EPSILON)
            return value;
        return PhysicsVector3.multiply(value, maximumLength / Math.sqrt(lengthSquared));
    }
}
