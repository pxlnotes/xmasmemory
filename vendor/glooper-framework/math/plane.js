import { Vector3 } from "./vector3.js";
export class Plane {
    normal;
    d;
    constructor(a, b, c, d) {
        if (typeof a === "number" && typeof b === "number" && typeof c === "number" && d !== undefined) {
            this.normal = new Vector3(a, b, c);
            this.d = Math.fround(d);
        }
        else if (a instanceof Vector3 && typeof b === "number") {
            this.normal = a.clone();
            this.d = Math.fround(b);
        }
        else if (a instanceof Vector3 && b instanceof Vector3 && c instanceof Vector3) {
            this.normal = Vector3.cross(Vector3.subtract(b, a), Vector3.subtract(c, a));
            this.d = -Vector3.dot(this.normal, a);
            this.normalize();
        }
        else
            throw new TypeError("Invalid plane constructor arguments.");
    }
    clone() { return new Plane(this.normal, this.d); }
    dotCoordinate(v) { return Math.fround(Vector3.dot(this.normal, v) + this.d); }
    dotNormal(v) { return Vector3.dot(this.normal, v); }
    static normalize(v) {
        const n = v.normal, length = Math.sqrt(n.x * n.x + n.y * n.y + n.z * n.z);
        if (!Number.isFinite(length) || length === 0 || !Number.isFinite(v.d))
            throw new RangeError("Plane must be finite with a nonzero normal.");
        const result = new Plane(n.x / length, n.y / length, n.z / length, v.d / length);
        if (!Number.isFinite(result.d))
            throw new RangeError("Normalized plane is not representable.");
        return result;
    }
    normalize() { const p = Plane.normalize(this); this.normal = p.normal; this.d = p.d; }
    equals(v) { return this.normal.equals(v.normal) && this.d === v.d; }
}
