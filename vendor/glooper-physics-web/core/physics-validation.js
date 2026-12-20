export class PhysicsValidation {
    constructor() { }
    static isFinite(value) {
        return Number.isFinite(value);
    }
    static requireFinite(value, parameterName) {
        if (!PhysicsValidation.isFinite(value)) {
            throw new RangeError(`${parameterName} must be finite.`);
        }
    }
    static requireNonNegative(value, parameterName) {
        PhysicsValidation.requireFinite(value, parameterName);
        if (value < 0)
            throw new RangeError(`${parameterName} must be non-negative.`);
    }
    static requirePositive(value, parameterName) {
        PhysicsValidation.requireFinite(value, parameterName);
        if (value <= 0)
            throw new RangeError(`${parameterName} must be positive.`);
    }
    static requireUnit(value, parameterName) {
        PhysicsValidation.requireFinite(value, parameterName);
        if (value < 0 || value > 1) {
            throw new RangeError(`${parameterName} must be between zero and one.`);
        }
    }
    static requireMaximum(value, maximum, parameterName) {
        PhysicsValidation.requireFinite(value, parameterName);
        PhysicsValidation.requireFinite(maximum, "maximum");
        if (value > maximum) {
            throw new RangeError(`${parameterName} exceeds its maximum.`);
        }
    }
    static requireSignedUnit(value, parameterName) {
        PhysicsValidation.requireFinite(value, parameterName);
        if (value < -1 || value > 1) {
            throw new RangeError(`${parameterName} must be between minus one and one.`);
        }
    }
}
