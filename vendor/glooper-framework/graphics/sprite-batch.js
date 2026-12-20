import { Vector2 } from "../math/vector2.js";
import { Color } from "./color.js";
import { PrimitiveType } from "./primitive-type.js";
import { Shader } from "./shader.js";
import { SPRITE_BATCH_CONFIG } from "./sprite-batch-config.js";
import { VertexArray } from "./vertex-array.js";
import { VertexBuffer } from "./vertex-buffer.js";
import { BatchedSpriteBatch } from "./batched-sprite-batch.js";
import { SpriteBatchMode } from "./sprite-batch-mode.js";
import { SpriteBatchStatistics } from "./sprite-batch-statistics.js";
import { Rectangle } from "../math/rectangle.js";
import { SpriteEffects } from "./sprite-effects.js";
export class SpriteBatch {
    graphicsDevice;
    shader;
    batched;
    commands = [];
    vertexArray;
    vertexBuffer;
    beginCalled = false;
    disposed = false;
    get mode() { return this.batched === undefined ? SpriteBatchMode.legacy : SpriteBatchMode.batched; }
    get lastStatistics() { return this.batched?.lastStatistics ?? SpriteBatchStatistics.empty; }
    constructor(graphicsDevice, shader, batched) {
        this.graphicsDevice = graphicsDevice;
        this.shader = shader;
        this.batched = batched;
        if (batched !== undefined)
            return;
        this.vertexArray = new VertexArray(graphicsDevice);
        this.vertexBuffer = new VertexBuffer(graphicsDevice, new Float32Array(SPRITE_BATCH_CONFIG.vertexFloatCount));
        this.vertexArray.bind();
        this.vertexBuffer.bind();
        this.vertexArray.addAttribute(0, 3, SPRITE_BATCH_CONFIG.vertexStride, 0);
        this.vertexArray.addAttribute(1, 2, SPRITE_BATCH_CONFIG.vertexStride, 3 * 4);
        this.vertexBuffer.unbind();
        this.vertexArray.unbind();
    }
    static async createAsync(graphicsDevice, content, mode = SpriteBatchMode.legacy, capacity = SPRITE_BATCH_CONFIG.defaultCapacity) {
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        if (content === undefined || content === null) {
            throw new TypeError("content cannot be null.");
        }
        if (mode !== SpriteBatchMode.legacy && mode !== SpriteBatchMode.batched)
            throw new RangeError("Invalid SpriteBatch mode.");
        if (!Number.isInteger(capacity) || capacity <= 0 ||
            capacity > Math.floor(2147483647 / (SPRITE_BATCH_CONFIG.verticesPerSprite * SPRITE_BATCH_CONFIG.batchedVertexStride))) {
            throw new RangeError("Invalid SpriteBatch capacity.");
        }
        if (mode === SpriteBatchMode.batched) {
            if (content.graphicsDevice !== graphicsDevice)
                throw new Error("ContentManager belongs to another device.");
            const backend = graphicsDevice;
            if (typeof backend.createSpriteBatchResource !== "function" ||
                !graphicsDevice.graphicsCapabilities.supportsRenderStates || !graphicsDevice.graphicsCapabilities.supportsSamplerStates) {
                throw new Error("The graphics backend does not support batched sprites.");
            }
            const resource = await backend.createSpriteBatchResource(content, SPRITE_BATCH_CONFIG.spritesPerSubmission);
            try {
                return new SpriteBatch(graphicsDevice, undefined, new BatchedSpriteBatch(graphicsDevice, resource, capacity));
            }
            catch (error) {
                resource.dispose();
                throw error;
            }
        }
        return new SpriteBatch(graphicsDevice, await content.load(Shader, SPRITE_BATCH_CONFIG.shaderAssetName));
    }
    begin(blend, sampler, depth, raster, transform) {
        this.throwIfDisposed();
        if (this.batched !== undefined) {
            this.batched.begin(blend, sampler, depth, raster, transform);
            return;
        }
        if (arguments.length > 0)
            throw new Error("Extended Begin requires batched mode.");
        if (this.beginCalled)
            throw new Error("Begin cannot be called again before End.");
        this.commands.length = 0;
        this.beginCalled = true;
    }
    draw(texture, position, third = Color.white, fourth = 1, rotation = 0, origin = Vector2.zero, scaleOrEffects = 1, effectsOrDepth = SpriteEffects.none, layerDepth = 0) {
        this.throwIfDisposed();
        if (fourth instanceof Color) {
            if (this.batched === undefined)
                throw new Error("Extended Draw requires batched mode.");
            const source = third instanceof Rectangle ? third : undefined;
            if (position instanceof Rectangle) {
                this.batched.drawDestination(texture, position, source, fourth, rotation, origin, arguments.length > 6 ? scaleOrEffects : SpriteEffects.none, effectsOrDepth);
            }
            else
                this.batched.draw(texture, position, source, fourth, rotation, origin, scaleOrEffects, effectsOrDepth, layerDepth);
            return;
        }
        if (!(position instanceof Vector2) || (third !== undefined && !(third instanceof Color) && typeof third !== "number")) {
            throw new TypeError("Invalid sprite Draw overload.");
        }
        const color = third instanceof Color ? third : Color.white;
        const scale = typeof third === "number" ? third : fourth;
        if (this.batched !== undefined) {
            this.batched.draw(texture, position, undefined, color, 0, origin, scale);
            return;
        }
        this.drawLegacy(texture, position, color, scale);
    }
    drawLegacy(texture, position, colorOrScale = Color.white, scale = 1) {
        if (!this.beginCalled)
            throw new Error("Begin must be called before Draw.");
        if (texture === undefined || texture === null) {
            throw new TypeError("texture cannot be null.");
        }
        const color = colorOrScale instanceof Color ? colorOrScale : Color.white;
        const resolvedScale = typeof colorOrScale === "number" ? colorOrScale : scale;
        if (resolvedScale < 0) {
            throw new RangeError("Sprite scale cannot be negative.");
        }
        this.commands.push({ texture, position, color, scale: resolvedScale });
    }
    end() {
        this.throwIfDisposed();
        if (this.batched !== undefined) {
            this.batched.end();
            return;
        }
        if (!this.beginCalled)
            throw new Error("Begin must be called before End.");
        const previousDepthState = this.graphicsDevice.depthBufferEnabled;
        this.graphicsDevice.depthBufferEnabled = false;
        try {
            this.shader.use();
            this.vertexArray.bind();
            for (let index = 0; index < this.commands.length; index += 1) {
                const command = this.commands[index];
                if (command !== undefined)
                    this.drawCommand(command);
            }
        }
        finally {
            this.vertexBuffer.unbind();
            this.vertexArray.unbind();
            this.graphicsDevice.unbindTexture(SPRITE_BATCH_CONFIG.textureSlot);
            this.commands.length = 0;
            this.beginCalled = false;
            this.graphicsDevice.depthBufferEnabled = previousDepthState;
        }
    }
    drawCommand(command) {
        const viewport = this.graphicsDevice.viewport;
        if (viewport.width <= 0 || viewport.height <= 0)
            return;
        const left = ((command.position.x - viewport.x) / viewport.width) * 2 - 1;
        const right = ((command.position.x + command.texture.width * command.scale -
            viewport.x) / viewport.width) * 2 - 1;
        const top = 1 - ((command.position.y - viewport.y) / viewport.height) * 2;
        const bottom = 1 - ((command.position.y + command.texture.height * command.scale -
            viewport.y) / viewport.height) * 2;
        const vertices = new Float32Array([
            left, top, 0, 0, 0, left, bottom, 0, 0, 1, right, bottom, 0, 1, 1,
            left, top, 0, 0, 0, right, bottom, 0, 1, 1, right, top, 0, 1, 0,
        ]);
        this.vertexBuffer.bind();
        this.vertexBuffer.setData(vertices, true);
        this.shader.setColor(SPRITE_BATCH_CONFIG.spriteColorUniform, command.color);
        command.texture.bind(SPRITE_BATCH_CONFIG.textureSlot);
        this.graphicsDevice.drawPrimitives(PrimitiveType.TriangleList, 0, 2);
    }
    drawString(font, text, position, color, rotation = 0, origin = Vector2.zero, scale = 1, effects = SpriteEffects.none, layerDepth = 0) {
        this.throwIfDisposed();
        if (this.batched === undefined)
            throw new Error("DrawString requires batched mode.");
        this.batched.drawString(font, text, position, color, rotation, origin, scale, effects, layerDepth);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.beginCalled = false;
        this.commands.length = 0;
        try {
            this.batched?.dispose();
        }
        finally {
            try {
                this.vertexBuffer?.dispose();
            }
            finally {
                this.vertexArray?.dispose();
            }
        }
        // Shader and sprite textures are borrowed from ContentManager.
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("SpriteBatch has been disposed."); }
}
