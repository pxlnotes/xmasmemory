import { IndexBuffer } from "./index-buffer.js";
import { PrimitiveType } from "./primitive-type.js";
import { VertexArray } from "./vertex-array.js";
import { VertexBuffer } from "./vertex-buffer.js";
import { VertexPositionColor } from "./vertex-position-color.js";
import { VertexPositionNormalTexture } from "./vertex-position-normal-texture.js";
import { VertexPositionNormalTextureSkinning } from "./vertex-position-normal-texture-skinning.js";
import { VertexPositionNormalTextureTangent } from "./vertex-position-normal-texture-tangent.js";
import { BoundingBox } from "../math/bounding-box.js";
import { InstancedVertexAttribute } from "./instanced-vertex-attribute.js";
import { ModelMeshPartInstanceBinding } from "./model-mesh-part-instance-binding.js";
export class ModelMeshPart {
    graphicsDevice;
    vertexArray;
    vertexBuffer;
    indexBuffer;
    primitiveType;
    vertexCount;
    vertexAttributes;
    materialName;
    disposed = false;
    effectValue;
    indexCount;
    primitiveCount;
    instanceBindings = [];
    boundsValue;
    positions;
    /** Triangle-list order, only retained for the requested submesh. */
    get trianglePositions() {
        this.throwIfDisposed();
        return this.positions;
    }
    get bounds() {
        return this.boundsValue;
    }
    constructor(graphicsDevice, vertexArray, vertexBuffer, indexBuffer, effect, primitiveType, vertexCount, vertexAttributes, materialName = "", bounds) {
        this.graphicsDevice = graphicsDevice;
        this.vertexArray = vertexArray;
        this.vertexBuffer = vertexBuffer;
        this.indexBuffer = indexBuffer;
        this.primitiveType = primitiveType;
        this.vertexCount = vertexCount;
        this.vertexAttributes = vertexAttributes;
        this.materialName = materialName;
        if (effect === undefined || effect === null)
            throw new TypeError("effect cannot be null.");
        this.effectValue = effect;
        if (bounds !== undefined) {
            this.boundsValue = new BoundingBox(bounds.min, bounds.max);
            Object.freeze(this.boundsValue.min);
            Object.freeze(this.boundsValue.max);
            Object.freeze(this.boundsValue);
        }
        this.indexCount = indexBuffer.indexCount;
        let indicesPerPrimitive;
        if (primitiveType === PrimitiveType.TriangleList)
            indicesPerPrimitive = 3;
        else if (primitiveType === PrimitiveType.LineList)
            indicesPerPrimitive = 2;
        else
            throw new RangeError("primitiveType is outside the supported range.");
        if (this.indexCount % indicesPerPrimitive !== 0) {
            throw new Error("Index count does not contain complete primitives.");
        }
        this.primitiveCount = this.indexCount / indicesPerPrimitive;
    }
    get effect() { return this.effectValue; }
    set effect(value) {
        if (value === undefined || value === null)
            throw new TypeError("effect cannot be null.");
        this.effectValue = value;
    }
    /** @internal */
    static create(graphicsDevice, vertices, indices, effect, materialName = "", bounds, trianglePositions) {
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        if (vertices === undefined || vertices === null)
            throw new TypeError("vertices cannot be null.");
        if (indices === undefined || indices === null)
            throw new TypeError("indices cannot be null.");
        if (effect === undefined || effect === null)
            throw new TypeError("effect cannot be null.");
        if (vertices.length === 0 || indices.length === 0) {
            throw new Error("ModelMeshPart requires vertices and indices.");
        }
        const first = vertices[0];
        if (first === undefined)
            throw new Error("ModelMeshPart has no vertices.");
        if (typeof materialName !== "string")
            throw new TypeError("materialName must be a string.");
        if (bounds !== undefined) {
            const b = bounds;
            if (!Number.isFinite(b.min.x) || !Number.isFinite(b.min.y) || !Number.isFinite(b.min.z) ||
                !Number.isFinite(b.max.x) || !Number.isFinite(b.max.y) || !Number.isFinite(b.max.z) ||
                b.min.x > b.max.x || b.min.y > b.max.y || b.min.z > b.max.z)
                throw new RangeError("Invalid part bounds.");
        }
        for (let i = 0; i < indices.length; i += 1) {
            if (indices[i] >= vertices.length)
                throw new RangeError("Index exceeds the vertex range.");
        }
        let primitiveType = PrimitiveType.TriangleList;
        let stride;
        let values;
        if (first instanceof VertexPositionNormalTextureSkinning) {
            stride = VertexPositionNormalTextureSkinning.vertexStride;
            values = new Float32Array(vertices.length * 16);
            for (let index = 0; index < vertices.length; index += 1) {
                const vertex = vertices[index];
                if (!(vertex instanceof VertexPositionNormalTextureSkinning)) {
                    throw new Error("Mixed vertex layouts are not supported.");
                }
                vertex.writeTo(values, index * 16);
            }
        }
        else if (first instanceof VertexPositionNormalTextureTangent) {
            stride = VertexPositionNormalTextureTangent.vertexStride;
            values = new Float32Array(vertices.length * 12);
            for (let index = 0; index < vertices.length; index += 1) {
                const vertex = vertices[index];
                if (!(vertex instanceof VertexPositionNormalTextureTangent))
                    throw new Error("Mixed vertex layouts are not supported.");
                vertex.writeTo(values, index * 12);
            }
        }
        else if (first instanceof VertexPositionNormalTexture) {
            stride = 8 * 4;
            values = new Float32Array(vertices.length * 8);
            for (let index = 0; index < vertices.length; index += 1) {
                const vertex = vertices[index];
                if (!(vertex instanceof VertexPositionNormalTexture)) {
                    throw new Error("Mixed vertex layouts are not supported.");
                }
                const offset = index * 8;
                values.set([
                    vertex.position.x, vertex.position.y, vertex.position.z,
                    vertex.normal.x, vertex.normal.y, vertex.normal.z,
                    vertex.textureCoordinate.x, vertex.textureCoordinate.y,
                ], offset);
            }
        }
        else {
            primitiveType = PrimitiveType.LineList;
            stride = 7 * 4;
            values = new Float32Array(vertices.length * 7);
            for (let index = 0; index < vertices.length; index += 1) {
                const vertex = vertices[index];
                if (!(vertex instanceof VertexPositionColor)) {
                    throw new Error("Mixed vertex layouts are not supported.");
                }
                const offset = index * 7;
                values.set([
                    vertex.position.x, vertex.position.y, vertex.position.z,
                    vertex.color.r, vertex.color.g, vertex.color.b, vertex.color.a,
                ], offset);
            }
        }
        const vertexAttributes = [new InstancedVertexAttribute(0, 3, 0)];
        if (first instanceof VertexPositionColor)
            vertexAttributes.push(new InstancedVertexAttribute(3, 4, 12));
        else {
            vertexAttributes.push(new InstancedVertexAttribute(1, 3, 12), new InstancedVertexAttribute(2, 2, 24));
            if (first instanceof VertexPositionNormalTextureTangent)
                vertexAttributes.push(new InstancedVertexAttribute(3, 4, 32));
            if (first instanceof VertexPositionNormalTextureSkinning) {
                vertexAttributes.push(new InstancedVertexAttribute(4, 4, 32), new InstancedVertexAttribute(5, 4, 48));
            }
        }
        let vertexArray;
        let vertexBuffer;
        let indexBuffer;
        try {
            vertexArray = new VertexArray(graphicsDevice);
            vertexArray.bind();
            vertexBuffer = new VertexBuffer(graphicsDevice, vertices.length, stride);
            vertexBuffer.setData(values);
            vertexBuffer.bind();
            indexBuffer = new IndexBuffer(graphicsDevice, indices);
            vertexArray.addAttribute(0, 3, stride, 0);
            if (first instanceof VertexPositionNormalTextureSkinning) {
                vertexArray.addAttribute(1, 3, stride, 12);
                vertexArray.addAttribute(2, 2, stride, 24);
                vertexArray.addAttribute(4, 4, stride, 32);
                vertexArray.addAttribute(5, 4, stride, 48);
            }
            else if (first instanceof VertexPositionNormalTextureTangent) {
                vertexArray.addAttribute(1, 3, stride, 12);
                vertexArray.addAttribute(2, 2, stride, 24);
                vertexArray.addAttribute(3, 4, stride, 32);
            }
            else if (first instanceof VertexPositionNormalTexture) {
                vertexArray.addAttribute(1, 3, stride, 12);
                vertexArray.addAttribute(2, 2, stride, 24);
            }
            else
                vertexArray.addAttribute(3, 4, stride, 12);
            vertexBuffer.unbind();
            vertexArray.unbind();
            const part = new ModelMeshPart(graphicsDevice, vertexArray, vertexBuffer, indexBuffer, effect, primitiveType, vertices.length, vertexAttributes, materialName, bounds);
            part.positions = trianglePositions;
            return part;
        }
        catch (error) {
            vertexBuffer?.unbind();
            vertexArray?.unbind();
            indexBuffer?.dispose();
            vertexBuffer?.dispose();
            vertexArray?.dispose();
            throw error;
        }
    }
    /** @internal */
    draw(overrideEffect) {
        this.throwIfDisposed();
        const activeEffect = overrideEffect ?? this.effect;
        activeEffect.apply();
        this.vertexArray.bind();
        if (this.primitiveType === PrimitiveType.LineList) {
            this.graphicsDevice.setLineWidth(1);
        }
        this.graphicsDevice.drawIndexedPrimitives(this.primitiveType, 0, 0, this.vertexCount, 0, this.primitiveCount);
        this.vertexArray.unbind();
    }
    /** Draw with the caller's already applied shader, without applying BasicEffect. */
    drawGeometry() {
        this.throwIfDisposed();
        this.vertexArray.bind();
        try {
            if (this.primitiveType === PrimitiveType.LineList)
                this.graphicsDevice.setLineWidth(1);
            this.graphicsDevice.drawIndexedPrimitives(this.primitiveType, 0, 0, this.vertexCount, 0, this.primitiveCount);
        }
        finally {
            this.vertexArray.unbind();
        }
    }
    createInstancedBinding(instances, attributes) {
        this.throwIfDisposed();
        this.graphicsDevice.validateResourceCreation();
        instances.throwIfDisposed();
        if (instances.graphicsDevice !== this.graphicsDevice)
            throw new Error("Instance buffer belongs to another device.");
        if (!this.graphicsDevice.supportsInstancedDrawing || this.graphicsDevice.maximumVertexAttributes <= 0) {
            throw new Error("Instanced model drawing is not supported.");
        }
        if (instances.instanceStride % 4 !== 0 || attributes.length === 0)
            throw new Error("Invalid instance layout.");
        const maximum = this.graphicsDevice.maximumVertexAttributes;
        for (let i = 0; i < this.vertexAttributes.length; i += 1)
            this.vertexAttributes[i].validate(this.vertexBuffer.vertexStride, maximum);
        for (let i = 0; i < attributes.length; i += 1) {
            const a = attributes[i];
            a.validate(instances.instanceStride, maximum);
            for (let j = 0; j < this.vertexAttributes.length; j += 1) {
                if (a.index === this.vertexAttributes[j].index)
                    throw new Error("Instance attribute collides with mesh attribute.");
            }
            for (let j = 0; j < i; j += 1) {
                const b = attributes[j];
                if (a.index === b.index || (a.offset < b.offset + b.componentCount * 4 && b.offset < a.offset + a.componentCount * 4)) {
                    throw new Error("Instance attributes must not overlap.");
                }
            }
        }
        const result = new ModelMeshPartInstanceBinding(this, this.graphicsDevice, this.vertexBuffer, this.indexBuffer, this.vertexAttributes, instances, attributes);
        this.instanceBindings.push(result);
        return result;
    }
    drawInstanced(effect, binding, count) {
        this.throwIfDisposed();
        binding.validate(this, count);
        if (count === 0)
            return;
        effect.apply();
        this.throwIfDisposed();
        binding.validate(this, count);
        binding.bind();
        try {
            if (this.primitiveType === PrimitiveType.LineList)
                this.graphicsDevice.setLineWidth(1);
            this.graphicsDevice.drawIndexedPrimitivesInstanced(this.primitiveType, 0, 0, this.vertexCount, 0, this.primitiveCount, count);
        }
        finally {
            binding.unbind();
        }
    }
    /** @internal */
    unregisterInstanceBinding(binding) {
        const index = this.instanceBindings.indexOf(binding);
        if (index >= 0)
            this.instanceBindings.splice(index, 1);
    }
    dispose() {
        if (this.disposed)
            return;
        this.positions = undefined;
        if (this.instanceBindings.length > 0) {
            const errors = [];
            try {
                for (let i = this.instanceBindings.length - 1; i >= 0; i -= 1) {
                    try {
                        this.instanceBindings[i].dispose();
                    }
                    catch (error) {
                        errors.push(error);
                    }
                }
                try {
                    this.indexBuffer.dispose();
                }
                catch (error) {
                    errors.push(error);
                }
                try {
                    this.vertexBuffer.dispose();
                }
                catch (error) {
                    errors.push(error);
                }
                try {
                    this.vertexArray.dispose();
                }
                catch (error) {
                    errors.push(error);
                }
            }
            finally {
                this.instanceBindings.length = 0;
                this.disposed = true;
            }
            if (errors.length > 0)
                throw new AggregateError(errors, "Mesh part cleanup failed.");
            return;
        }
        this.indexBuffer.dispose();
        this.vertexBuffer.dispose();
        this.vertexArray.dispose();
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("ModelMeshPart has been disposed.");
    }
}
