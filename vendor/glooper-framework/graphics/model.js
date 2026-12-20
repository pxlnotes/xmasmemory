import { BoundingBox } from "../math/bounding-box.js";
import { Matrix } from "../math/matrix.js";
import { Vector3 } from "../math/vector3.js";
import { BasicEffect } from "./basic-effect.js";
import { ModelMesh } from "./model-mesh.js";
import { ModelMeshPart } from "./model-mesh-part.js";
import { VertexPositionColor } from "./vertex-position-color.js";
import { VertexPositionNormalTexture } from "./vertex-position-normal-texture.js";
export class Model {
    bounds;
    sourcePath;
    meshes;
    disposed = false;
    /** @internal */
    constructor(meshes, bounds, sourcePath = undefined) {
        this.bounds = bounds;
        this.sourcePath = sourcePath;
        if (meshes === undefined || meshes === null)
            throw new TypeError("meshes cannot be null.");
        if (meshes.length === 0)
            throw new Error("A model must contain at least one mesh.");
        this.meshes = Object.freeze(meshes.slice());
    }
    draw(world, view, projection, overrideEffect) {
        this.throwIfDisposed();
        if (overrideEffect !== undefined) {
            overrideEffect.world = world;
            overrideEffect.view = view;
            overrideEffect.projection = projection;
        }
        for (let meshIndex = 0; meshIndex < this.meshes.length; meshIndex += 1) {
            const mesh = this.meshes[meshIndex];
            if (mesh === undefined)
                continue;
            if (overrideEffect === undefined) {
                for (let partIndex = 0; partIndex < mesh.meshParts.length; partIndex += 1) {
                    const effect = mesh.meshParts[partIndex]?.effect;
                    if (effect !== undefined) {
                        effect.world = world;
                        effect.view = view;
                        effect.projection = projection;
                    }
                }
            }
            if (overrideEffect === undefined)
                mesh.draw();
            else
                mesh.draw(overrideEffect);
        }
    }
    static async createLineList(content, vertices, name = "LineList") {
        if (content === undefined || content === null)
            throw new TypeError("content cannot be null.");
        if (vertices === undefined || vertices === null)
            throw new TypeError("vertices cannot be null.");
        if (vertices.length < 2 || vertices.length % 2 !== 0)
            throw new Error("Line list requires pairs.");
        const indices = new Uint32Array(vertices.length);
        for (let index = 0; index < indices.length; index += 1)
            indices[index] = index;
        const effect = await BasicEffect.createAsync(content);
        effect.vertexColorEnabled = true;
        effect.lightingEnabled = false;
        const part = ModelMeshPart.create(content.graphicsDevice, vertices, indices, effect);
        return new Model([new ModelMesh(name, [part])], Model.createBounds(vertices));
    }
    static async createTriangleList(content, vertices, indices, name = "TriangleList", effect) {
        if (content === undefined || content === null)
            throw new TypeError("content cannot be null.");
        if (vertices === undefined || vertices === null)
            throw new TypeError("vertices cannot be null.");
        if (indices === undefined || indices === null)
            throw new TypeError("indices cannot be null.");
        Model.validateTriangleList(vertices, indices);
        const resolvedEffect = effect ?? await BasicEffect.createAsync(content);
        const part = ModelMeshPart.create(content.graphicsDevice, vertices, indices, resolvedEffect);
        return new Model([new ModelMesh(name, [part])], Model.createBounds(vertices));
    }
    dispose() {
        if (this.disposed)
            return;
        for (let index = 0; index < this.meshes.length; index += 1)
            this.meshes[index]?.dispose();
        this.disposed = true;
    }
    static validateTriangleList(vertices, indices) {
        if (vertices.length === 0 || indices.length < 3 || indices.length % 3 !== 0) {
            throw new Error("Triangle list payload is invalid.");
        }
        for (let index = 0; index < indices.length; index += 1) {
            if ((indices[index] ?? vertices.length) >= vertices.length) {
                throw new RangeError("Triangle index is outside the vertex range.");
            }
        }
    }
    static createBounds(vertices) {
        const first = vertices[0];
        if (first === undefined)
            throw new Error("Cannot create bounds without vertices.");
        let min = first.position.clone(), max = first.position.clone();
        for (let index = 1; index < vertices.length; index += 1) {
            const position = vertices[index]?.position;
            if (position !== undefined) {
                min = Vector3.min(min, position);
                max = Vector3.max(max, position);
            }
        }
        return new BoundingBox(min, max);
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("Model has been disposed.");
    }
}
