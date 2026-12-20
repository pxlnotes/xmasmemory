export const FLOAT_EPSILON = 1.401298464324817e-45;
export const INT32_MIN = -2147483648;
export const INT32_MAX = 2147483647;
export function float32(value) {
    return Math.fround(value);
}
export function floatAdd(left, right) {
    return Math.fround(Math.fround(left) + Math.fround(right));
}
export function floatSubtract(left, right) {
    return Math.fround(Math.fround(left) - Math.fround(right));
}
export function floatMultiply(left, right) {
    return Math.fround(Math.fround(left) * Math.fround(right));
}
export function floatDivide(left, right) {
    return Math.fround(Math.fround(left) / Math.fround(right));
}
export function floatSqrt(value) {
    return Math.fround(Math.sqrt(Math.fround(value)));
}
export function floatEquals(left, right) {
    return left === right || (Number.isNaN(left) && Number.isNaN(right));
}
export function requireInt32(value, name) {
    if (!Number.isInteger(value) || value < INT32_MIN || value > INT32_MAX) {
        throw new RangeError(`${name} must be a signed 32-bit integer.`);
    }
    return value;
}
export function requireSafeInteger(value, name) {
    if (!Number.isSafeInteger(value)) {
        throw new RangeError(`${name} must be a safe integer.`);
    }
    return value;
}
