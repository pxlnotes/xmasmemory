import { VertexPositionNormalTextureTangent } from "../graphics/vertex-position-normal-texture-tangent.js";
import { Vector4 } from "../math/vector4.js";
import { MODEL_LOADER_CONFIG as CONFIG } from "./model-loader-config.js";
/** Load-time double-precision basis; split vertices at mirrored UV handedness seams. */
export function generateModelTangents(vertices, indices) {
    if (vertices.length === 0 || indices.length === 0 || indices.length % 3 !== 0) {
        throw new Error("Tangent generation requires complete indexed triangles.");
    }
    const split = [], sums = [], signs = [];
    const mapping = new Map();
    const resultIndices = new Uint32Array(indices.length);
    for (let i = 0; i < vertices.length; i += 1) {
        const v = vertices[i];
        if (!finite(v.position) || !finite(v.normal) || !Number.isFinite(v.textureCoordinate.x) ||
            !Number.isFinite(v.textureCoordinate.y) || dot(v.normal, v.normal) === 0) {
            throw new Error("Tangent vertices require finite data and nonzero normals.");
        }
    }
    for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i + 1], c = indices[i + 2];
        if (a >= vertices.length || b >= vertices.length || c >= vertices.length)
            throw new RangeError("Invalid tangent index.");
        const v0 = vertices[a], v1 = vertices[b], v2 = vertices[c];
        const e1 = subtract(v1.position, v0.position), e2 = subtract(v2.position, v0.position);
        const du1 = v1.textureCoordinate.x - v0.textureCoordinate.x, dv1 = v1.textureCoordinate.y - v0.textureCoordinate.y;
        const du2 = v2.textureCoordinate.x - v0.textureCoordinate.x, dv2 = v2.textureCoordinate.y - v0.textureCoordinate.y;
        const determinant = du1 * dv2 - du2 * dv1;
        const degenerate = Math.abs(determinant) <= CONFIG.tangentUvDeterminantEpsilon;
        const tangent = degenerate ? zero() : scale(subtract(scale(e1, dv2), scale(e2, dv1)), 1 / determinant);
        const bitangent = degenerate ? zero() : scale(subtract(scale(e2, du1), scale(e1, du2)), 1 / determinant);
        for (let corner = 0; corner < 3; corner += 1) {
            const index = indices[i + corner], vertex = vertices[index], normal = normalize(vertex.normal);
            const contribution = degenerate ? perpendicular(normal) : tangent;
            const sign = !degenerate && dot(cross(normal, contribution), bitangent) < 0 ? -1 : 1;
            const key = index * 2 + (sign < 0 ? 1 : 0);
            let output = mapping.get(key);
            if (output === undefined) {
                output = split.length;
                mapping.set(key, output);
                split.push(vertex);
                sums.push(zero());
                signs.push(sign);
            }
            const sum = sums[output];
            sum.x += contribution.x;
            sum.y += contribution.y;
            sum.z += contribution.z;
            resultIndices[i + corner] = output;
        }
    }
    const result = new Array(split.length);
    for (let i = 0; i < split.length; i += 1) {
        const v = split[i], n = normalize(v.normal);
        let tangent = subtract(sums[i], scale(n, dot(n, sums[i])));
        tangent = dot(tangent, tangent) <= CONFIG.tangentLengthSquaredEpsilon ? perpendicular(n) : normalize(tangent);
        result[i] = new VertexPositionNormalTextureTangent(v.position, v.normal, v.textureCoordinate, new Vector4(tangent.x, tangent.y, tangent.z, signs[i]));
    }
    return { vertices: result, indices: resultIndices };
}
function zero() { return { x: 0, y: 0, z: 0 }; }
function finite(v) { return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z); }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function subtract(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
function scale(v, s) { return { x: v.x * s, y: v.y * s, z: v.z * s }; }
function cross(a, b) { return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }; }
function normalize(v) {
    const length = Math.sqrt(dot(v, v));
    if (!Number.isFinite(length) || length === 0)
        throw new Error("Invalid tangent basis.");
    return scale(v, 1 / length);
}
function perpendicular(n) {
    const axis = Math.abs(n.x) <= Math.abs(n.y) && Math.abs(n.x) <= Math.abs(n.z) ? { x: 1, y: 0, z: 0 } :
        Math.abs(n.y) <= Math.abs(n.z) ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    return normalize(cross(axis, n));
}
