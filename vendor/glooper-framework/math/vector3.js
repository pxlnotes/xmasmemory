import { FLOAT_EPSILON, floatAdd, floatDivide, floatEquals, floatMultiply, floatSqrt, floatSubtract, } from "./numeric.js";
export class Vector3 {
    x;
    y;
    z;
    constructor(x, y, z) {
        this.x = Math.fround(x);
        this.y = Math.fround(y ?? x);
        this.z = Math.fround(z ?? x);
    }
    static get zero() { return new Vector3(0); }
    static get one() { return new Vector3(1); }
    static get unitX() { return new Vector3(1, 0, 0); }
    static get unitY() { return new Vector3(0, 1, 0); }
    static get unitZ() { return new Vector3(0, 0, 1); }
    static get up() { return Vector3.unitY; }
    static get down() { return Vector3.negate(Vector3.unitY); }
    static get right() { return Vector3.unitX; }
    static get left() { return Vector3.negate(Vector3.unitX); }
    static get forward() { return new Vector3(0, 0, -1); }
    static get backward() { return Vector3.unitZ; }
    /** @internal */
    clone() { return new Vector3(this.x, this.y, this.z); }
    length() { return floatSqrt(this.lengthSquared()); }
    lengthSquared() {
        return floatAdd(floatAdd(floatMultiply(this.x, this.x), floatMultiply(this.y, this.y)), floatMultiply(this.z, this.z));
    }
    normalize() {
        const length = this.length();
        if (length <= FLOAT_EPSILON) {
            return;
        }
        const inverse = floatDivide(1, length);
        this.x = floatMultiply(this.x, inverse);
        this.y = floatMultiply(this.y, inverse);
        this.z = floatMultiply(this.z, inverse);
    }
    static normalize(value) {
        const result = value.clone();
        result.normalize();
        return result;
    }
    static dot(value1, value2) {
        return floatAdd(floatAdd(floatMultiply(value1.x, value2.x), floatMultiply(value1.y, value2.y)), floatMultiply(value1.z, value2.z));
    }
    static cross(value1, value2) {
        return new Vector3(floatSubtract(floatMultiply(value1.y, value2.z), floatMultiply(value1.z, value2.y)), floatSubtract(floatMultiply(value1.z, value2.x), floatMultiply(value1.x, value2.z)), floatSubtract(floatMultiply(value1.x, value2.y), floatMultiply(value1.y, value2.x)));
    }
    static min(value1, value2) {
        return new Vector3(Math.min(value1.x, value2.x), Math.min(value1.y, value2.y), Math.min(value1.z, value2.z));
    }
    static max(value1, value2) {
        return new Vector3(Math.max(value1.x, value2.x), Math.max(value1.y, value2.y), Math.max(value1.z, value2.z));
    }
    static transform(position, matrix) {
        return new Vector3(floatAdd(floatAdd(floatAdd(floatMultiply(position.x, matrix.m11), floatMultiply(position.y, matrix.m21)), floatMultiply(position.z, matrix.m31)), matrix.m41), floatAdd(floatAdd(floatAdd(floatMultiply(position.x, matrix.m12), floatMultiply(position.y, matrix.m22)), floatMultiply(position.z, matrix.m32)), matrix.m42), floatAdd(floatAdd(floatAdd(floatMultiply(position.x, matrix.m13), floatMultiply(position.y, matrix.m23)), floatMultiply(position.z, matrix.m33)), matrix.m43));
    }
    static add(left, right) {
        return new Vector3(floatAdd(left.x, right.x), floatAdd(left.y, right.y), floatAdd(left.z, right.z));
    }
    static subtract(left, right) {
        return new Vector3(floatSubtract(left.x, right.x), floatSubtract(left.y, right.y), floatSubtract(left.z, right.z));
    }
    static negate(value) {
        return new Vector3(-value.x, -value.y, -value.z);
    }
    static multiply(value, scale) {
        return new Vector3(floatMultiply(value.x, scale), floatMultiply(value.y, scale), floatMultiply(value.z, scale));
    }
    static divide(value, divisor) {
        return new Vector3(floatDivide(value.x, divisor), floatDivide(value.y, divisor), floatDivide(value.z, divisor));
    }
    equals(other) {
        return floatEquals(this.x, other.x) && floatEquals(this.y, other.y) &&
            floatEquals(this.z, other.z);
    }
    toString() {
        return `{X:${this.x} Y:${this.y} Z:${this.z}}`;
    }
}
