import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
export class ClothGridConfig {
    particleColumns = 17;
    particleRows = 13;
    width = 8;
    length = 5;
    origin = PhysicsVector3.zero;
    columnDirection = PhysicsVector3.unitX;
    rowDirection = PhysicsVector3.unitZ;
    get particleCount() { return this.particleColumns * this.particleRows; }
    getParticleIndex(column, row) {
        if (!Number.isInteger(column) || column < 0 || column >= this.particleColumns) {
            throw new RangeError("column is invalid.");
        }
        if (!Number.isInteger(row) || row < 0 || row >= this.particleRows) {
            throw new RangeError("row is invalid.");
        }
        return row * this.particleColumns + column;
    }
    validate() {
        if (!Number.isInteger(this.particleColumns) || this.particleColumns < 2) {
            throw new RangeError("particleColumns is invalid.");
        }
        if (!Number.isInteger(this.particleRows) || this.particleRows < 2) {
            throw new RangeError("particleRows is invalid.");
        }
        PhysicsValidation.requirePositive(this.width, "width");
        PhysicsValidation.requirePositive(this.length, "length");
        if (!this.origin.isFinite)
            throw new RangeError("origin must be finite.");
        if (!this.columnDirection.isFinite || this.columnDirection.lengthSquared() <= 0.0000001) {
            throw new RangeError("columnDirection must be finite and non-zero.");
        }
        if (!this.rowDirection.isFinite || this.rowDirection.lengthSquared() <= 0.0000001) {
            throw new RangeError("rowDirection must be finite and non-zero.");
        }
        const column = PhysicsVector3.normalize(this.columnDirection);
        const row = PhysicsVector3.normalize(this.rowDirection);
        if (Math.abs(PhysicsVector3.dot(column, row)) >= 0.999) {
            throw new RangeError("Cloth grid axes cannot be parallel.");
        }
    }
}
