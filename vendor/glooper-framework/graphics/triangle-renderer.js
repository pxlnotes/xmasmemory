import { PrimitiveType } from "./primitive-type.js";
import { Shader } from "./shader.js";
import { TRIANGLE_RENDERER_CONFIG } from "./triangle-renderer-config.js";
import { VertexArray } from "./vertex-array.js";
import { VertexBuffer } from "./vertex-buffer.js";
export class TriangleRenderer {
    shader;
    vertexArray;
    vertexBuffer;
    disposed = false;
    constructor(shader, vertexArray, vertexBuffer) {
        this.shader = shader;
        this.vertexArray = vertexArray;
        this.vertexBuffer = vertexBuffer;
    }
    static async createAsync(content) {
        if (content === undefined || content === null)
            throw new TypeError("content cannot be null.");
        const graphicsDevice = content.graphicsDevice;
        const shader = await content.load(Shader, TRIANGLE_RENDERER_CONFIG.shaderAssetName);
        const vertices = new Float32Array([
            0.0, 0.5, 0.0,
            -0.5, -0.5, 0.0,
            0.5, -0.5, 0.0,
        ]);
        const vertexArray = new VertexArray(graphicsDevice);
        const vertexBuffer = new VertexBuffer(graphicsDevice, vertices);
        vertexArray.bind();
        vertexBuffer.bind();
        vertexArray.addAttribute(TRIANGLE_RENDERER_CONFIG.positionAttributeIndex, TRIANGLE_RENDERER_CONFIG.positionComponentCount, TRIANGLE_RENDERER_CONFIG.positionStrideBytes, TRIANGLE_RENDERER_CONFIG.positionOffsetBytes);
        vertexBuffer.unbind();
        vertexArray.unbind();
        return new TriangleRenderer(shader, vertexArray, vertexBuffer);
    }
    draw() {
        this.throwIfDisposed();
        this.shader.use();
        this.vertexArray.bind();
        this.vertexArray.graphicsDevice.drawPrimitives(PrimitiveType.TriangleList, 0, 1);
        this.vertexArray.unbind();
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        try {
            this.vertexBuffer.dispose();
        }
        finally {
            this.vertexArray.dispose();
            this.disposed = true;
        }
    }
    throwIfDisposed() {
        if (this.disposed) {
            throw new Error("TriangleRenderer has been disposed.");
        }
    }
}
