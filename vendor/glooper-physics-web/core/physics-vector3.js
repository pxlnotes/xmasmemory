import { physicsFloat } from "./physics-id.js";
import { PhysicsValidation } from "./physics-validation.js";
const NORMALIZE_LENGTH_SQUARED_EPSILON = Math.fround(0.0000001);
export class PhysicsVector3 {
    static zero = new PhysicsVector3(0, 0, 0);
    static one = new PhysicsVector3(1, 1, 1);
    static unitX = new PhysicsVector3(1, 0, 0);
    static unitY = new PhysicsVector3(0, 1, 0);
    static unitZ = new PhysicsVector3(0, 0, 1);
    x;
    y;
    z;
    constructor(x, y, z) {
        this.x = physicsFloat(x);
        this.y = physicsFloat(y);
        this.z = physicsFloat(z);
    }
    get isFinite() {
        return PhysicsValidation.isFinite(this.x) &&
            PhysicsValidation.isFinite(this.y) &&
            PhysicsValidation.isFinite(this.z);
    }
    lengthSquared() {
        return physicsFloat(physicsFloat(physicsFloat(this.x * this.x) + physicsFloat(this.y * this.y)) + physicsFloat(this.z * this.z));
    }
    length() {
        return physicsFloat(Math.sqrt(this.lengthSquared()));
    }
    equals(other) {
        return Object.is(this.x, other.x) || this.x === other.x
            ? (Object.is(this.y, other.y) || this.y === other.y) &&
                (Object.is(this.z, other.z) || this.z === other.z)
            : false;
    }
    getHashCode() {
        let hash = PhysicsVector3.floatHashCode(this.x);
        hash = Math.imul(hash, 397) ^ PhysicsVector3.floatHashCode(this.y);
        return Math.imul(hash, 397) ^ PhysicsVector3.floatHashCode(this.z);
    }
    static dot(left, right) {
        return physicsFloat(physicsFloat(physicsFloat(left.x * right.x) + physicsFloat(left.y * right.y)) + physicsFloat(left.z * right.z));
    }
    static cross(left, right) {
        return new PhysicsVector3(physicsFloat(left.y * right.z) - physicsFloat(left.z * right.y), physicsFloat(left.z * right.x) - physicsFloat(left.x * right.z), physicsFloat(left.x * right.y) - physicsFloat(left.y * right.x));
    }
    static normalize(value) {
        const lengthSquared = value.lengthSquared();
        if (lengthSquared <= NORMALIZE_LENGTH_SQUARED_EPSILON)
            return PhysicsVector3.zero;
        return PhysicsVector3.divide(value, physicsFloat(Math.sqrt(lengthSquared)));
    }
    static lerp(start, end, amount) {
        return PhysicsVector3.add(start, PhysicsVector3.multiply(PhysicsVector3.subtract(end, start), amount));
    }
    static add(left, right) {
        return new PhysicsVector3(left.x + right.x, left.y + right.y, left.z + right.z);
    }
    static subtract(left, right) {
        return new PhysicsVector3(left.x - right.x, left.y - right.y, left.z - right.z);
    }
    static negate(value) {
        return new PhysicsVector3(-value.x, -value.y, -value.z);
    }
    static multiply(value, scalar) {
        return new PhysicsVector3(value.x * scalar, value.y * scalar, value.z * scalar);
    }
    static divide(value, scalar) {
        return new PhysicsVector3(value.x / scalar, value.y / scalar, value.z / scalar);
    }
    static floatHashCode(value) {
        if (value === 0)
            return 0;
        if (Number.isNaN(value))
            return 0x7fc00000;
        const buffer = new ArrayBuffer(4);
        const view = new DataView(buffer);
        view.setFloat32(0, value, true);
        return view.getInt32(0, true);
    }
}
