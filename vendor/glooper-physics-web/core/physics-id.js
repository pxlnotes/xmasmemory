export const PHYSICS_NUMERIC_CONTRACT = Object.freeze({
    minimumNormalizedLengthSquared: 1e-12,
    floatMaximum: 3.4028234663852886e38,
});
export function physicsFloat(value) {
    // C# float conversion and arithmetic do not reject NaN or infinity. The
    // native library performs finiteness checks only at its explicit validation
    // boundaries, so this language adapter must only apply Float32 rounding.
    return Math.fround(value);
}
export function physicsId(value) {
    if (typeof value === "number" && (!Number.isSafeInteger(value) || value < 0)) {
        throw new RangeError("Numeric physics ID must be a non-negative safe integer.");
    }
    const converted = BigInt(value);
    if (converted < 0n || converted > 9223372036854775807n) {
        throw new RangeError("Physics ID must fit a non-negative signed 64-bit integer.");
    }
    return converted;
}
export function cloneFloat32(source) {
    const result = new Float32Array(source.length);
    for (let index = 0; index < source.length; index += 1)
        result[index] = source[index] ?? 0;
    return result;
}
