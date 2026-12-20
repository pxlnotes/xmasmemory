import { Matrix } from "./matrix.js";
import { Vector3 } from "./vector3.js";
const AFFINE_EPSILON = 0.000001;
export class BoundingBox {
    min;
    max;
    constructor(min, max) {
        this.min = min.clone();
        this.max = max.clone();
    }
    get center() {
        return Vector3.multiply(Vector3.add(this.min, this.max), 0.5);
    }
    get size() {
        return Vector3.subtract(this.max, this.min);
    }
    static createFromPoints(points) {
        const iterator = points[Symbol.iterator]();
        const first = iterator.next();
        if (first.done === true) {
            throw new Error("At least one point is required.");
        }
        let min = first.value.clone();
        let max = first.value.clone();
        for (let next = iterator.next(); next.done !== true; next = iterator.next()) {
            min = Vector3.min(min, next.value);
            max = Vector3.max(max, next.value);
        }
        return new BoundingBox(min, max);
    }
    static createMerged(original, additional) {
        BoundingBox.validate(original);
        BoundingBox.validate(additional);
        return new BoundingBox(Vector3.min(original.min, additional.min), Vector3.max(original.max, additional.max));
    }
    static transform(box, transform) {
        BoundingBox.validate(box);
        BoundingBox.validateAffineTransform(transform);
        const center = box.center;
        const extents = Vector3.multiply(box.size, 0.5);
        const transformedCenter = Vector3.transform(center, transform);
        const transformedExtents = new Vector3(Math.abs(transform.m11) * extents.x + Math.abs(transform.m21) * extents.y +
            Math.abs(transform.m31) * extents.z, Math.abs(transform.m12) * extents.x + Math.abs(transform.m22) * extents.y +
            Math.abs(transform.m32) * extents.z, Math.abs(transform.m13) * extents.x + Math.abs(transform.m23) * extents.y +
            Math.abs(transform.m33) * extents.z);
        return new BoundingBox(Vector3.subtract(transformedCenter, transformedExtents), Vector3.add(transformedCenter, transformedExtents));
    }
    toString() { return `{Min:${this.min} Max:${this.max}}`; }
    static validate(box) {
        if (!BoundingBox.isFiniteVector(box.min) || !BoundingBox.isFiniteVector(box.max) ||
            box.min.x > box.max.x || box.min.y > box.max.y || box.min.z > box.max.z) {
            throw new Error("Bounding-box components must be finite and ordered.");
        }
    }
    static validateAffineTransform(transform) {
        const values = transform.toArray();
        for (let index = 0; index < values.length; index += 1) {
            if (!Number.isFinite(values[index])) {
                throw new Error("Bounding-box transforms must be finite and affine.");
            }
        }
        if (Math.abs(transform.m14) > AFFINE_EPSILON ||
            Math.abs(transform.m24) > AFFINE_EPSILON ||
            Math.abs(transform.m34) > AFFINE_EPSILON ||
            Math.abs(transform.m44 - 1) > AFFINE_EPSILON) {
            throw new Error("Bounding-box transforms must be finite and affine.");
        }
    }
    static isFiniteVector(value) {
        return Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z);
    }
}
