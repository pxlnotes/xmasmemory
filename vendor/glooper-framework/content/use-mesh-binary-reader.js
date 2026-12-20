import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
import { USE_MESH_BINARY_CONFIG } from "./use-mesh-binary-config.js";
/** @internal */
export class UseMeshVertex {
    position;
    normal;
    textureCoordinate;
    constructor(position, normal, textureCoordinate) {
        this.position = position;
        this.normal = normal;
        this.textureCoordinate = textureCoordinate;
    }
}
/** @internal */
export class UseMeshSubMesh {
    startIndex;
    indexCount;
    constructor(startIndex, indexCount) {
        this.startIndex = startIndex;
        this.indexCount = indexCount;
    }
}
/** @internal */
export class UseMeshBinaryData {
    sourcePath;
    vertices;
    indices;
    subMeshes;
    constructor(sourcePath, vertices, indices, subMeshes) {
        this.sourcePath = sourcePath;
        this.vertices = vertices;
        this.indices = indices;
        this.subMeshes = subMeshes;
    }
}
export class UseMeshBinaryReader {
    static extension = USE_MESH_BINARY_CONFIG.extension;
    constructor() { }
    static read(data, sourcePath) {
        if (sourcePath.trim().length === 0) {
            throw new Error("USE mesh source path is required.");
        }
        if (data.byteLength <= 0 ||
            data.byteLength > USE_MESH_BINARY_CONFIG.maximumFileLength) {
            throw UseMeshBinaryReader.error(sourcePath, "Invalid file length.");
        }
        const view = new DataView(data);
        let offset = 0;
        const requireBytes = (count) => {
            if (offset + count > view.byteLength) {
                throw UseMeshBinaryReader.error(sourcePath, "Payload is truncated.");
            }
        };
        requireBytes(1);
        const magicLength = view.getUint8(offset);
        offset += 1;
        if (magicLength !== USE_MESH_BINARY_CONFIG.magic.length) {
            throw UseMeshBinaryReader.error(sourcePath, "Invalid mesh magic length.");
        }
        requireBytes(magicLength);
        for (let index = 0; index < magicLength; index += 1) {
            if (view.getUint8(offset + index) !==
                USE_MESH_BINARY_CONFIG.magic.charCodeAt(index)) {
                throw UseMeshBinaryReader.error(sourcePath, "Invalid mesh magic.");
            }
        }
        offset += magicLength;
        const readInt32 = () => {
            requireBytes(4);
            const value = view.getInt32(offset, true);
            offset += 4;
            return value;
        };
        const readFloat32 = () => {
            requireBytes(4);
            const value = view.getFloat32(offset, true);
            offset += 4;
            if (!Number.isFinite(value)) {
                throw UseMeshBinaryReader.error(sourcePath, "Non-finite vertex component.");
            }
            return value;
        };
        const version = readInt32();
        if (version !== USE_MESH_BINARY_CONFIG.formatVersion) {
            throw UseMeshBinaryReader.error(sourcePath, `Unsupported version ${version}.`);
        }
        const vertexCount = readInt32();
        const indexCount = readInt32();
        const subMeshCount = readInt32();
        UseMeshBinaryReader.validateCounts(sourcePath, vertexCount, indexCount, subMeshCount);
        const expectedRemaining = vertexCount * USE_MESH_BINARY_CONFIG.floatsPerVertex * 4 +
            subMeshCount * 2 * 4 + indexCount * 4;
        if (view.byteLength - offset !== expectedRemaining) {
            throw UseMeshBinaryReader.error(sourcePath, "Declared counts do not match file length.");
        }
        const vertices = new Array(vertexCount);
        for (let index = 0; index < vertexCount; index += 1) {
            const px = readFloat32(), py = readFloat32(), pz = readFloat32();
            const nx = readFloat32(), ny = readFloat32(), nz = readFloat32();
            const u = readFloat32(), v = readFloat32();
            vertices[index] = new UseMeshVertex(new Vector3(-px, py, pz), UseMeshBinaryReader.normalizeOrUp(-nx, ny, nz), new Vector2(u, 1 - v));
        }
        const indices = new Uint32Array(indexCount);
        const subMeshes = new Array(subMeshCount);
        let expectedStartIndex = 0;
        for (let subMeshIndex = 0; subMeshIndex < subMeshCount; subMeshIndex += 1) {
            const startIndex = readInt32();
            const subMeshIndexCount = readInt32();
            if (startIndex !== expectedStartIndex || startIndex < 0 ||
                startIndex % 3 !== 0 || subMeshIndexCount < 0 ||
                subMeshIndexCount % 3 !== 0 ||
                startIndex + subMeshIndexCount > indexCount) {
                throw UseMeshBinaryReader.error(sourcePath, "Invalid submesh range.");
            }
            for (let indexOffset = 0; indexOffset < subMeshIndexCount; indexOffset += 1) {
                const vertexIndex = readInt32();
                if (vertexIndex < 0 || vertexIndex >= vertexCount) {
                    throw UseMeshBinaryReader.error(sourcePath, "Index references an invalid vertex.");
                }
                indices[startIndex + indexOffset] = vertexIndex;
            }
            subMeshes[subMeshIndex] = new UseMeshSubMesh(startIndex, subMeshIndexCount);
            expectedStartIndex += subMeshIndexCount;
        }
        if (expectedStartIndex !== indexCount || offset !== view.byteLength) {
            throw UseMeshBinaryReader.error(sourcePath, "Submeshes do not cover the payload.");
        }
        return new UseMeshBinaryData(sourcePath, vertices, indices, subMeshes);
    }
    static validateCounts(path, vertexCount, indexCount, subMeshCount) {
        if (vertexCount <= 0 || vertexCount > USE_MESH_BINARY_CONFIG.maximumVertices ||
            indexCount <= 0 || indexCount > USE_MESH_BINARY_CONFIG.maximumIndices ||
            indexCount % 3 !== 0 || subMeshCount <= 0 ||
            subMeshCount > USE_MESH_BINARY_CONFIG.maximumSubMeshes) {
            throw UseMeshBinaryReader.error(path, "Mesh counts are outside supported limits.");
        }
    }
    static normalizeOrUp(x, y, z) {
        const lengthSquared = x * x + y * y + z * z;
        if (!Number.isFinite(lengthSquared)) {
            throw new Error("Normal magnitude is not finite.");
        }
        if (lengthSquared <= USE_MESH_BINARY_CONFIG.normalLengthSquaredEpsilon) {
            return Vector3.up;
        }
        const inverse = 1 / Math.sqrt(lengthSquared);
        return new Vector3(x * inverse, y * inverse, z * inverse);
    }
    static error(path, message) {
        return new Error(`Invalid USE mesh '${path}': ${message}`);
    }
}
