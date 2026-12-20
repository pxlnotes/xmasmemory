import { PhysicsValidation } from "../../core/physics-validation.js";
export class ClothPhysicsConfig {
    particleMass = Math.fround(0.08);
    gravityScale = 1;
    linearDamping = Math.fround(0.8);
    substepCount = 2;
    solverIterations = 10;
    structuralCompliance = 0;
    shearCompliance = Math.fround(0.00005);
    bendingCompliance = Math.fround(0.002);
    aerodynamicDrag = 1;
    collisionRadius = Math.fround(0.04);
    collisionFriction = Math.fround(0.08);
    collisionRestitution = 0;
    maximumParticleSpeed = 60;
    validate() {
        PhysicsValidation.requirePositive(this.particleMass, "particleMass");
        PhysicsValidation.requireNonNegative(this.gravityScale, "gravityScale");
        PhysicsValidation.requireNonNegative(this.linearDamping, "linearDamping");
        requirePositiveInteger(this.substepCount, "substepCount");
        requirePositiveInteger(this.solverIterations, "solverIterations");
        PhysicsValidation.requireNonNegative(this.structuralCompliance, "structuralCompliance");
        PhysicsValidation.requireNonNegative(this.shearCompliance, "shearCompliance");
        PhysicsValidation.requireNonNegative(this.bendingCompliance, "bendingCompliance");
        PhysicsValidation.requireNonNegative(this.aerodynamicDrag, "aerodynamicDrag");
        PhysicsValidation.requireNonNegative(this.collisionRadius, "collisionRadius");
        PhysicsValidation.requireUnit(this.collisionFriction, "collisionFriction");
        PhysicsValidation.requireUnit(this.collisionRestitution, "collisionRestitution");
        PhysicsValidation.requirePositive(this.maximumParticleSpeed, "maximumParticleSpeed");
    }
    clone() {
        const result = new ClothPhysicsConfig();
        result.particleMass = this.particleMass;
        result.gravityScale = this.gravityScale;
        result.linearDamping = this.linearDamping;
        result.substepCount = this.substepCount;
        result.solverIterations = this.solverIterations;
        result.structuralCompliance = this.structuralCompliance;
        result.shearCompliance = this.shearCompliance;
        result.bendingCompliance = this.bendingCompliance;
        result.aerodynamicDrag = this.aerodynamicDrag;
        result.collisionRadius = this.collisionRadius;
        result.collisionFriction = this.collisionFriction;
        result.collisionRestitution = this.collisionRestitution;
        result.maximumParticleSpeed = this.maximumParticleSpeed;
        return result;
    }
}
function requirePositiveInteger(value, parameterName) {
    if (!Number.isInteger(value) || value <= 0)
        throw new RangeError(`${parameterName} is invalid.`);
}
