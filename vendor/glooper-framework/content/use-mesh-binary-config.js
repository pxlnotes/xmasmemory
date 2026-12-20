export const USE_MESH_BINARY_CONFIG = Object.freeze({
    extension: ".usemeshbin",
    magic: "USEMESHBIN",
    formatVersion: 2,
    floatsPerVertex: 8,
    maximumVertices: 2_000_000,
    maximumIndices: 12_000_000,
    maximumSubMeshes: 4_096,
    maximumFileLength: 256 * 1024 * 1024,
    normalLengthSquaredEpsilon: 1e-12,
});
