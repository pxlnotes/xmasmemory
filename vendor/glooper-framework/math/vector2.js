import { floatAdd, floatDivide, floatEquals, floatMultiply, floatSqrt, floatSubtract, } from "./numeric.js";
export class Vector2 {
    x;
    y;
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.x = Math.fround(x);
        this.y = Math.fround(y);
    }
    static get zero() { return new Vector2(0, 0); }
    static get one() { return new Vector2(1, 1); }
    static get unitX() { return new Vector2(1, 0); }
    static get unitY() { return new Vector2(0, 1); }
    /** @internal */
    clone() { return new Vector2(this.x, this.y); }
    length() { return floatSqrt(this.lengthSquared()); }
    lengthSquared() {
        return floatAdd(floatMultiply(this.x, this.x), floatMultiply(this.y, this.y));
    }
    static add(left, right) {
        return new Vector2(floatAdd(left.x, right.x), floatAdd(left.y, right.y));
    }
    static subtract(left, right) {
        return new Vector2(floatSubtract(left.x, right.x), floatSubtract(left.y, right.y));
    }
    static multiply(value, scale) {
        return new Vector2(floatMultiply(value.x, scale), floatMultiply(value.y, scale));
    }
    static divide(value, divisor) {
        return new Vector2(floatDivide(value.x, divisor), floatDivide(value.y, divisor));
    }
    equals(other) {
        return floatEquals(this.x, other.x) && floatEquals(this.y, other.y);
    }
    toString() { return `{X:${this.x} Y:${this.y}}`; }
}
