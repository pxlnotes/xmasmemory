import { Shader, VertexBuffer, VertexArray, Vector4, PrimitiveType, SpriteBatchStatistics } from "@glooper/framework";
import { WEBGPU_SPRITE_BATCH_CONFIG as CONFIG, WEBGPU_SPRITE_BATCH_SHADER } from "./webgpu-sprite-batch-config.js";
export class WebGpuSpriteBatchResource {
    graphics;
    capacity;
    shader;
    vertices;
    vertexArray;
    viewportValue = new Vector4(0, 0, 1, 1);
    disposed = false;
    constructor(graphics, capacity) {
        this.graphics = graphics;
        this.capacity = capacity;
        if (!Number.isInteger(capacity) || capacity <= 0)
            throw new RangeError("Invalid sprite batch capacity.");
        this.shader = new Shader(graphics, WEBGPU_SPRITE_BATCH_SHADER, WEBGPU_SPRITE_BATCH_SHADER);
        this.vertices = new VertexBuffer(graphics, capacity * CONFIG.verticesPerSprite, CONFIG.stride);
        this.vertexArray = new VertexArray(graphics);
        this.vertexArray.bind();
        this.vertices.bind();
        this.vertexArray.addAttribute(0, 4, CONFIG.stride, 0);
        this.vertexArray.addAttribute(1, 2, CONFIG.stride, 16);
        this.vertexArray.addAttribute(2, 4, CONFIG.stride, 24);
        this.vertexArray.unbind();
        this.vertices.unbind();
    }
    submit(vertices, floatOffset, vertexCount, ranges, rangeCount, viewport) {
        if (this.disposed)
            throw new Error("Sprite batch resource is disposed.");
        if (!Number.isInteger(floatOffset) || floatOffset < 0 || !Number.isInteger(vertexCount) || vertexCount < 0 || vertexCount % CONFIG.verticesPerSprite !== 0 ||
            vertexCount > this.capacity * CONFIG.verticesPerSprite || floatOffset + vertexCount * CONFIG.floatsPerVertex > vertices.length ||
            !Number.isInteger(rangeCount) || rangeCount < 0 || rangeCount > ranges.length)
            throw new RangeError("Invalid sprite upload range.");
        if (vertexCount === 0)
            return SpriteBatchStatistics.empty;
        let expected = 0;
        for (let i = 0; i < rangeCount; i += 1) {
            const range = ranges[i];
            if (range.texture.graphicsDevice !== this.graphics || range.texture.isDisposed || range.vertexStart !== expected ||
                !Number.isInteger(range.vertexCount) || range.vertexCount <= 0 || range.vertexCount % CONFIG.verticesPerSprite !== 0)
                throw new Error("Invalid sprite texture range.");
            expected += range.vertexCount;
        }
        if (expected !== vertexCount)
            throw new Error("Sprite ranges do not cover the upload exactly.");
        if (this.graphics.activeColorFormats.length !== 1)
            throw new Error("SpriteBatch requires a single color target.");
        const previous = this.graphics.getBoundTexture(CONFIG.textureSlot);
        try {
            const payload = vertices.subarray(floatOffset, floatOffset + vertexCount * CONFIG.floatsPerVertex);
            this.vertices.setData(payload, true);
            this.vertexArray.bind();
            this.vertices.bind();
            this.shader.use();
            this.viewportValue.x = viewport.x;
            this.viewportValue.y = viewport.y;
            this.viewportValue.z = viewport.width;
            this.viewportValue.w = viewport.height;
            this.shader.setVector4(CONFIG.viewportParameter, this.viewportValue);
            for (let i = 0; i < rangeCount; i += 1) {
                const range = ranges[i];
                range.texture.bind(CONFIG.textureSlot);
                this.graphics.drawPrimitives(PrimitiveType.TriangleList, range.vertexStart, range.vertexCount / 3);
            }
            return new SpriteBatchStatistics(vertexCount / CONFIG.verticesPerSprite, rangeCount, 1, payload.byteLength, 0);
        }
        finally {
            if (previous === undefined)
                this.graphics.unbindTexture(CONFIG.textureSlot);
            else
                this.graphics.bindTexture(CONFIG.textureSlot, previous);
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.vertexArray.dispose();
        this.vertices.dispose();
        this.shader.dispose();
        this.disposed = true;
    }
}
