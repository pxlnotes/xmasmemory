export class Vector4 {
    x;
    y;
    z;
    w;
    constructor(x, y, z, w) {
        this.x = Math.fround(typeof x === "number" ? x : x.x);
        this.y = Math.fround(typeof x === "number" ? (y ?? x) : x.y);
        this.z = Math.fround(typeof x === "number" ? (z ?? x) : x.z);
        this.w = Math.fround(typeof x === "number" ? (w ?? x) : (y ?? 0));
    }
    static get zero() { return new Vector4(0); }
    static get one() { return new Vector4(1); }
    static get unitX() { return new Vector4(1, 0, 0, 0); }
    static get unitY() { return new Vector4(0, 1, 0, 0); }
    static get unitZ() { return new Vector4(0, 0, 1, 0); }
    static get unitW() { return new Vector4(0, 0, 0, 1); }
    clone() { return new Vector4(this.x, this.y, this.z, this.w); }
    lengthSquared() { return Vector4.dot(this, this); }
    length() { return Math.fround(Math.sqrt(this.lengthSquared())); }
    static dot(a, b) { return Math.fround(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w); }
    static normalize(v) {
        const length = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z + v.w * v.w);
        if (!Number.isFinite(length) || length === 0)
            throw new RangeError("Vector must be finite and nonzero.");
        return new Vector4(v.x / length, v.y / length, v.z / length, v.w / length);
    }
    normalize() { const v = Vector4.normalize(this); this.x = v.x; this.y = v.y; this.z = v.z; this.w = v.w; }
    static transform(v, m) {
        return new Vector4(v.x * m.m11 + v.y * m.m21 + v.z * m.m31 + v.w * m.m41, v.x * m.m12 + v.y * m.m22 + v.z * m.m32 + v.w * m.m42, v.x * m.m13 + v.y * m.m23 + v.z * m.m33 + v.w * m.m43, v.x * m.m14 + v.y * m.m24 + v.z * m.m34 + v.w * m.m44);
    }
    static add(a, b) { return new Vector4(a.x + b.x, a.y + b.y, a.z + b.z, a.w + b.w); }
    static subtract(a, b) { return new Vector4(a.x - b.x, a.y - b.y, a.z - b.z, a.w - b.w); }
    static multiply(a, s) { return new Vector4(a.x * s, a.y * s, a.z * s, a.w * s); }
    static divide(a, s) { return new Vector4(a.x / s, a.y / s, a.z / s, a.w / s); }
    static negate(a) { return new Vector4(-a.x, -a.y, -a.z, -a.w); }
    equals(v) { return this.x === v.x && this.y === v.y && this.z === v.z && this.w === v.w; }
}
