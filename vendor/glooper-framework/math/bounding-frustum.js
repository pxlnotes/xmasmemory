import { Matrix } from "./matrix.js";
import { Plane } from "./plane.js";
import { GRAPHICS_FOUNDATION_CONFIG as CONFIG } from "../graphics/graphics-foundation-config.js";
/** Inward-facing planes for row-vector transforms and clip Z in [-1,1]. */
export class BoundingFrustum {
    matrixValue = Matrix.identity;
    planes = [];
    inverseScratch = new Float64Array(32);
    constructor(value) { this.matrix = value; }
    get matrix() { return this.matrixValue.clone(); }
    set matrix(v) {
        if (Matrix.tryInvert(v, this.inverseScratch) === undefined)
            throw new RangeError("Frustum matrix must be finite and invertible.");
        const planes = [
            Plane.normalize(new Plane(v.m14 + v.m11, v.m24 + v.m21, v.m34 + v.m31, v.m44 + v.m41)),
            Plane.normalize(new Plane(v.m14 - v.m11, v.m24 - v.m21, v.m34 - v.m31, v.m44 - v.m41)),
            Plane.normalize(new Plane(v.m14 - v.m12, v.m24 - v.m22, v.m34 - v.m32, v.m44 - v.m42)),
            Plane.normalize(new Plane(v.m14 + v.m12, v.m24 + v.m22, v.m34 + v.m32, v.m44 + v.m42)),
            Plane.normalize(new Plane(v.m14 + v.m13, v.m24 + v.m23, v.m34 + v.m33, v.m44 + v.m43)),
            Plane.normalize(new Plane(v.m14 - v.m13, v.m24 - v.m23, v.m34 - v.m33, v.m44 - v.m43)),
        ];
        this.planes = planes;
        this.matrixValue = v.clone();
    }
    get left() { return this.planes[0].clone(); }
    get right() { return this.planes[1].clone(); }
    get top() { return this.planes[2].clone(); }
    get bottom() { return this.planes[3].clone(); }
    get near() { return this.planes[4].clone(); }
    get far() { return this.planes[5].clone(); }
    intersects(b) {
        if (!Number.isFinite(b.min.x) || !Number.isFinite(b.min.y) || !Number.isFinite(b.min.z) ||
            !Number.isFinite(b.max.x) || !Number.isFinite(b.max.y) || !Number.isFinite(b.max.z) ||
            b.min.x > b.max.x || b.min.y > b.max.y || b.min.z > b.max.z)
            throw new RangeError("Bounds must be finite and ordered.");
        for (let i = 0; i < 6; i++) {
            const p = this.planes[i], n = p.normal;
            const distance = n.x * (n.x >= 0 ? b.max.x : b.min.x) + n.y * (n.y >= 0 ? b.max.y : b.min.y) + n.z * (n.z >= 0 ? b.max.z : b.min.z) + p.d;
            if (distance < -CONFIG.frustumPlaneTolerance)
                return false;
        }
        return true;
    }
}
