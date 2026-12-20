import { floatEquals } from "../math/numeric.js";
export class Color {
    r;
    g;
    b;
    a;
    constructor(r, g, b, a = 1) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
        this.r = Math.fround(r);
        this.g = Math.fround(g);
        this.b = Math.fround(b);
        this.a = Math.fround(a);
    }
    static get white() { return new Color(1, 1, 1, 1); }
    static get black() { return new Color(0, 0, 0, 1); }
    static get red() { return new Color(1, 0, 0, 1); }
    static get green() { return new Color(0, 1, 0, 1); }
    static get blue() { return new Color(0, 0, 1, 1); }
    static get yellow() { return new Color(1, 1, 0, 1); }
    static get gray() { return new Color(0.5, 0.5, 0.5, 1); }
    static get darkGray() { return new Color(0.25, 0.25, 0.25, 1); }
    static get cornflowerBlue() {
        return new Color(0.392, 0.584, 0.929, 1);
    }
    /** @internal */
    clone() { return new Color(this.r, this.g, this.b, this.a); }
    equals(other) {
        return floatEquals(this.r, other.r) && floatEquals(this.g, other.g) &&
            floatEquals(this.b, other.b) && floatEquals(this.a, other.a);
    }
}
