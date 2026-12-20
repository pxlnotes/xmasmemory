import { Vector3 } from "./vector3.js";
function requireFinitePositive(value, name) {
    if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError(`${name} must be finite and greater than zero.`);
    }
}
export class Matrix {
    m11;
    m12;
    m13;
    m14;
    m21;
    m22;
    m23;
    m24;
    m31;
    m32;
    m33;
    m34;
    m41;
    m42;
    m43;
    m44;
    constructor(m11, m12, m13, m14, m21, m22, m23, m24, m31, m32, m33, m34, m41, m42, m43, m44) {
        this.m11 = m11;
        this.m12 = m12;
        this.m13 = m13;
        this.m14 = m14;
        this.m21 = m21;
        this.m22 = m22;
        this.m23 = m23;
        this.m24 = m24;
        this.m31 = m31;
        this.m32 = m32;
        this.m33 = m33;
        this.m34 = m34;
        this.m41 = m41;
        this.m42 = m42;
        this.m43 = m43;
        this.m44 = m44;
        this.copyFromArray([
            m11, m12, m13, m14,
            m21, m22, m23, m24,
            m31, m32, m33, m34,
            m41, m42, m43, m44,
        ]);
    }
    static get identity() {
        return new Matrix(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    }
    clone() {
        return new Matrix(this.m11, this.m12, this.m13, this.m14, this.m21, this.m22, this.m23, this.m24, this.m31, this.m32, this.m33, this.m34, this.m41, this.m42, this.m43, this.m44);
    }
    // EPIC75: pivoted double-precision elimination, preserving the native row-vector contract.
    static transpose(v) {
        return new Matrix(v.m11, v.m21, v.m31, v.m41, v.m12, v.m22, v.m32, v.m42, v.m13, v.m23, v.m33, v.m43, v.m14, v.m24, v.m34, v.m44);
    }
    static invert(v) {
        const result = Matrix.tryInvert(v);
        if (result === undefined)
            throw new RangeError("Matrix must be finite and invertible.");
        return result;
    }
    static tryInvert(v, scratch) {
        const rows = scratch ?? new Float64Array(32);
        if (rows.length < 32)
            throw new RangeError("Inverse scratch requires 32 entries.");
        rows[0] = v.m11;
        rows[1] = v.m12;
        rows[2] = v.m13;
        rows[3] = v.m14;
        rows[8] = v.m21;
        rows[9] = v.m22;
        rows[10] = v.m23;
        rows[11] = v.m24;
        rows[16] = v.m31;
        rows[17] = v.m32;
        rows[18] = v.m33;
        rows[19] = v.m34;
        rows[24] = v.m41;
        rows[25] = v.m42;
        rows[26] = v.m43;
        rows[27] = v.m44;
        for (let row = 0; row < 4; row++)
            for (let col = 0; col < 4; col++)
                rows[row * 8 + col + 4] = row === col ? 1 : 0;
        for (let i = 0; i < 32; i++)
            if (!Number.isFinite(rows[i]))
                return undefined;
        for (let col = 0; col < 4; col++) {
            let pivot = col;
            for (let row = col + 1; row < 4; row++)
                if (Math.abs(rows[row * 8 + col]) > Math.abs(rows[pivot * 8 + col]))
                    pivot = row;
            const divisor = rows[pivot * 8 + col];
            if (divisor === 0 || !Number.isFinite(divisor))
                return undefined;
            for (let entry = 0; entry < 8; entry++) {
                const old = rows[col * 8 + entry];
                rows[col * 8 + entry] = rows[pivot * 8 + entry];
                rows[pivot * 8 + entry] = old;
                rows[col * 8 + entry] = rows[col * 8 + entry] / divisor;
            }
            for (let row = 0; row < 4; row++) {
                if (row === col)
                    continue;
                const factor = rows[row * 8 + col];
                for (let entry = 0; entry < 8; entry++)
                    rows[row * 8 + entry] = rows[row * 8 + entry] - factor * rows[col * 8 + entry];
            }
        }
        for (let row = 0; row < 4; row++)
            for (let col = 0; col < 4; col++) {
                const index = row * 8 + col + 4;
                rows[index] = Math.fround(rows[index]);
                if (!Number.isFinite(rows[index]))
                    return undefined;
            }
        return new Matrix(rows[4], rows[5], rows[6], rows[7], rows[12], rows[13], rows[14], rows[15], rows[20], rows[21], rows[22], rows[23], rows[28], rows[29], rows[30], rows[31]);
    }
    static createScale(xOrScales, y, z) {
        const x = typeof xOrScales === "number" ? xOrScales : xOrScales.x;
        const yScale = typeof xOrScales === "number" ? (y ?? x) : xOrScales.y;
        const zScale = typeof xOrScales === "number" ? (z ?? x) : xOrScales.z;
        return new Matrix(x, 0, 0, 0, 0, yScale, 0, 0, 0, 0, zScale, 0, 0, 0, 0, 1);
    }
    static createTranslation(xOrPosition, y, z) {
        const x = typeof xOrPosition === "number" ? xOrPosition : xOrPosition.x;
        const yPosition = typeof xOrPosition === "number" ? (y ?? 0) : xOrPosition.y;
        const zPosition = typeof xOrPosition === "number" ? (z ?? 0) : xOrPosition.z;
        const result = Matrix.identity;
        result.m41 = Math.fround(x);
        result.m42 = Math.fround(yPosition);
        result.m43 = Math.fround(zPosition);
        return result;
    }
    static createRotationX(radians) {
        const cosine = Math.cos(radians);
        const sine = Math.sin(radians);
        return new Matrix(1, 0, 0, 0, 0, cosine, sine, 0, 0, -sine, cosine, 0, 0, 0, 0, 1);
    }
    static createRotationY(radians) {
        const cosine = Math.cos(radians);
        const sine = Math.sin(radians);
        return new Matrix(cosine, 0, -sine, 0, 0, 1, 0, 0, sine, 0, cosine, 0, 0, 0, 0, 1);
    }
    static createRotationZ(radians) {
        const cosine = Math.cos(radians);
        const sine = Math.sin(radians);
        return new Matrix(cosine, sine, 0, 0, -sine, cosine, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    }
    static createLookAt(cameraPosition, cameraTarget, cameraUpVector) {
        const backward = Vector3.normalize(Vector3.subtract(cameraPosition, cameraTarget));
        const right = Vector3.normalize(Vector3.cross(cameraUpVector, backward));
        const up = Vector3.cross(backward, right);
        return new Matrix(right.x, up.x, backward.x, 0, right.y, up.y, backward.y, 0, right.z, up.z, backward.z, 0, -Vector3.dot(right, cameraPosition), -Vector3.dot(up, cameraPosition), -Vector3.dot(backward, cameraPosition), 1);
    }
    static createOrthographic(width, height, nearPlaneDistance, farPlaneDistance) {
        requireFinitePositive(width, "width");
        requireFinitePositive(height, "height");
        Matrix.validateDepthRange(nearPlaneDistance, farPlaneDistance);
        const depth = farPlaneDistance - nearPlaneDistance;
        return new Matrix(2 / width, 0, 0, 0, 0, 2 / height, 0, 0, 0, 0, -2 / depth, 0, 0, 0, (-farPlaneDistance - nearPlaneDistance) / depth, 1);
    }
    static createOrthographicOffCenter(left, right, bottom, top, nearPlaneDistance, farPlaneDistance) {
        if (!Number.isFinite(left) || !Number.isFinite(right) || right <= left) {
            throw new RangeError("right must be finite and greater than left.");
        }
        if (!Number.isFinite(bottom) || !Number.isFinite(top) || top <= bottom) {
            throw new RangeError("top must be finite and greater than bottom.");
        }
        Matrix.validateDepthRange(nearPlaneDistance, farPlaneDistance);
        const width = right - left;
        const height = top - bottom;
        const depth = farPlaneDistance - nearPlaneDistance;
        return new Matrix(2 / width, 0, 0, 0, 0, 2 / height, 0, 0, 0, 0, -2 / depth, 0, (-right - left) / width, (-top - bottom) / height, (-farPlaneDistance - nearPlaneDistance) / depth, 1);
    }
    static createPerspectiveFieldOfView(fieldOfView, aspectRatio, nearPlaneDistance, farPlaneDistance) {
        if (!Number.isFinite(fieldOfView) || fieldOfView <= 0 || fieldOfView >= Math.PI) {
            throw new RangeError("fieldOfView must be between zero and PI.");
        }
        requireFinitePositive(aspectRatio, "aspectRatio");
        Matrix.validateDepthRange(nearPlaneDistance, farPlaneDistance);
        const yScale = 1 / Math.tan(fieldOfView * 0.5);
        const xScale = yScale / aspectRatio;
        const depth = nearPlaneDistance - farPlaneDistance;
        return new Matrix(xScale, 0, 0, 0, 0, yScale, 0, 0, 0, 0, (farPlaneDistance + nearPlaneDistance) / depth, -1, 0, 0, (2 * farPlaneDistance * nearPlaneDistance) / depth, 0);
    }
    toArray() {
        return new Float32Array([
            this.m11, this.m12, this.m13, this.m14,
            this.m21, this.m22, this.m23, this.m24,
            this.m31, this.m32, this.m33, this.m34,
            this.m41, this.m42, this.m43, this.m44,
        ]);
    }
    static multiply(left, right) {
        const a = left;
        const b = right;
        return new Matrix(a.m11 * b.m11 + a.m12 * b.m21 + a.m13 * b.m31 + a.m14 * b.m41, a.m11 * b.m12 + a.m12 * b.m22 + a.m13 * b.m32 + a.m14 * b.m42, a.m11 * b.m13 + a.m12 * b.m23 + a.m13 * b.m33 + a.m14 * b.m43, a.m11 * b.m14 + a.m12 * b.m24 + a.m13 * b.m34 + a.m14 * b.m44, a.m21 * b.m11 + a.m22 * b.m21 + a.m23 * b.m31 + a.m24 * b.m41, a.m21 * b.m12 + a.m22 * b.m22 + a.m23 * b.m32 + a.m24 * b.m42, a.m21 * b.m13 + a.m22 * b.m23 + a.m23 * b.m33 + a.m24 * b.m43, a.m21 * b.m14 + a.m22 * b.m24 + a.m23 * b.m34 + a.m24 * b.m44, a.m31 * b.m11 + a.m32 * b.m21 + a.m33 * b.m31 + a.m34 * b.m41, a.m31 * b.m12 + a.m32 * b.m22 + a.m33 * b.m32 + a.m34 * b.m42, a.m31 * b.m13 + a.m32 * b.m23 + a.m33 * b.m33 + a.m34 * b.m43, a.m31 * b.m14 + a.m32 * b.m24 + a.m33 * b.m34 + a.m34 * b.m44, a.m41 * b.m11 + a.m42 * b.m21 + a.m43 * b.m31 + a.m44 * b.m41, a.m41 * b.m12 + a.m42 * b.m22 + a.m43 * b.m32 + a.m44 * b.m42, a.m41 * b.m13 + a.m42 * b.m23 + a.m43 * b.m33 + a.m44 * b.m43, a.m41 * b.m14 + a.m42 * b.m24 + a.m43 * b.m34 + a.m44 * b.m44);
    }
    equals(other) {
        const left = this.toArray();
        const right = other.toArray();
        for (let index = 0; index < left.length; index += 1) {
            if (left[index] !== right[index]) {
                return false;
            }
        }
        return true;
    }
    copyFromArray(values) {
        this.m11 = Math.fround(values[0] ?? 0);
        this.m12 = Math.fround(values[1] ?? 0);
        this.m13 = Math.fround(values[2] ?? 0);
        this.m14 = Math.fround(values[3] ?? 0);
        this.m21 = Math.fround(values[4] ?? 0);
        this.m22 = Math.fround(values[5] ?? 0);
        this.m23 = Math.fround(values[6] ?? 0);
        this.m24 = Math.fround(values[7] ?? 0);
        this.m31 = Math.fround(values[8] ?? 0);
        this.m32 = Math.fround(values[9] ?? 0);
        this.m33 = Math.fround(values[10] ?? 0);
        this.m34 = Math.fround(values[11] ?? 0);
        this.m41 = Math.fround(values[12] ?? 0);
        this.m42 = Math.fround(values[13] ?? 0);
        this.m43 = Math.fround(values[14] ?? 0);
        this.m44 = Math.fround(values[15] ?? 0);
    }
    static validateDepthRange(nearPlaneDistance, farPlaneDistance) {
        requireFinitePositive(nearPlaneDistance, "nearPlaneDistance");
        if (!Number.isFinite(farPlaneDistance) || farPlaneDistance <= nearPlaneDistance) {
            throw new RangeError("farPlaneDistance must be greater than nearPlaneDistance.");
        }
    }
}
