import { floatDivide, floatMultiply } from "./numeric.js";
const E = Math.fround(Math.E);
const LOG10_E = Math.fround(0.4342945);
const LOG2_E = Math.fround(1.442695);
const PI = Math.fround(Math.PI);
export const MathHelper = Object.freeze({
    e: E,
    log10E: LOG10_E,
    log2E: LOG2_E,
    pi: PI,
    piOver2: floatDivide(PI, 2),
    piOver4: floatDivide(PI, 4),
    twoPi: floatMultiply(PI, 2),
    clamp(value, min, max) {
        if (min > max) {
            throw new RangeError("min must be less than or equal to max.");
        }
        return Math.fround(Math.min(Math.max(value, min), max));
    },
    toDegrees(radians) {
        return floatMultiply(radians, floatDivide(180, PI));
    },
    toRadians(degrees) {
        return floatMultiply(degrees, floatDivide(PI, 180));
    },
});
