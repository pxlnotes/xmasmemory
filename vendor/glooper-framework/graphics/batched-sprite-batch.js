import { SpriteBatcher } from "./sprite-batcher.js";
import { SpriteBatchStatistics } from "./sprite-batch-statistics.js";
import { SpriteFontLayout } from "./sprite-font-layout.js";
import { BlendState } from "./blend-state.js";
import { DepthStencilState } from "./depth-stencil-state.js";
import { RasterizerState } from "./rasterizer-state.js";
import { SamplerState } from "./sampler-state.js";
import { Color } from "./color.js";
import { Vector2 } from "../math/vector2.js";
import { Matrix } from "../math/matrix.js";
import { Rectangle } from "../math/rectangle.js";
import { Viewport } from "./viewport.js";
import { SpriteEffects } from "./sprite-effects.js";
import { SPRITE_BATCH_CONFIG as CONFIG } from "./sprite-batch-config.js";
/** Internal opt-in implementation; the public SpriteBatch preserves its legacy path. */
export class BatchedSpriteBatch {
    device;
    resource;
    batcher;
    layout = new SpriteFontLayout();
    beginTargets;
    endTargets;
    targetCount = 0;
    viewport = new Viewport(0, 0, 1, 1);
    transform = Matrix.identity;
    blend = BlendState.alphaBlend;
    sampler = SamplerState.linearClamp;
    depth = DepthStencilState.none;
    raster = RasterizerState.cullNone;
    begun = false;
    disposed = false;
    lastStatistics = SpriteBatchStatistics.empty;
    constructor(device, resource, capacity) {
        this.device = device;
        this.resource = resource;
        this.batcher = new SpriteBatcher(capacity);
        this.beginTargets = new Array(Math.max(1, device.graphicsCapabilities.maximumRenderTargets));
        this.endTargets = new Array(this.beginTargets.length);
    }
    begin(blend = BlendState.alphaBlend, sampler = SamplerState.linearClamp, depth = DepthStencilState.none, raster = RasterizerState.cullNone, transform = Matrix.identity) {
        this.validateAccess();
        if (this.begun)
            throw new Error("Begin cannot be called again before End.");
        const matrixValues = transform.toArray();
        for (let i = 0; i < 16; i += 1)
            if (!Number.isFinite(matrixValues[i]))
                throw new RangeError("Sprite transform must be finite.");
        const v = this.device.viewport;
        if (v.width <= 0 || v.height <= 0 || !Number.isFinite(v.minDepth) || !Number.isFinite(v.maxDepth)) {
            throw new Error("Batched sprites require a nonempty viewport.");
        }
        this.targetCount = this.device.getRenderTargets(this.beginTargets);
        this.viewport = v.clone();
        this.transform = transform.clone();
        this.blend = blend;
        this.sampler = sampler;
        this.depth = depth;
        this.raster = raster;
        this.batcher.clear();
        this.lastStatistics = SpriteBatchStatistics.empty;
        this.begun = true;
    }
    draw(texture, position, source, color, rotation = 0, origin = Vector2.zero, scale = 1, effects = SpriteEffects.none, layerDepth = 0) {
        this.requireDrawing();
        const area = this.validateTexture(texture, source);
        const sx = typeof scale === "number" ? scale : scale.x, sy = typeof scale === "number" ? scale : scale.y;
        validateDraw(position, color, rotation, origin, sx, sy, effects, layerDepth);
        this.batcher.add(texture, area, position.x, position.y, color, rotation, origin.x, origin.y, sx, sy, effects, layerDepth, this.transform);
    }
    drawDestination(texture, destination, source, color, rotation = 0, origin = Vector2.zero, effects = SpriteEffects.none, layerDepth = 0) {
        this.requireDrawing();
        const area = this.validateTexture(texture, source);
        const sx = area.isEmpty ? 0 : destination.width / area.width, sy = area.isEmpty ? 0 : destination.height / area.height;
        const position = new Vector2(destination.x, destination.y);
        validateDraw(position, color, rotation, origin, sx, sy, effects, layerDepth);
        this.batcher.add(texture, area, position.x, position.y, color, rotation, origin.x, origin.y, sx, sy, effects, layerDepth, this.transform);
    }
    drawString(font, text, position, color, rotation = 0, origin = Vector2.zero, scale = 1, effects = SpriteEffects.none, layerDepth = 0) {
        this.requireDrawing();
        this.validateTexture(font.texture);
        const sx = typeof scale === "number" ? scale : scale.x, sy = typeof scale === "number" ? scale : scale.y;
        validateDraw(position, color, rotation, origin, sx, sy, effects, layerDepth);
        this.layout.measure(font, text);
        if (sx === 0 || sy === 0)
            return;
        this.batcher.ensureCapacity(this.layout.visibleGlyphs);
        const width = this.layout.width, height = this.layout.height, minX = this.layout.minimumX, minY = this.layout.minimumY;
        this.layout.reset(font, text);
        while (this.layout.moveNext()) {
            const glyph = this.layout.glyph;
            if (glyph.boundsInTexture.isEmpty)
                continue;
            let x = this.layout.positionX, y = this.layout.positionY;
            if ((effects & SpriteEffects.flipHorizontally) !== 0)
                x = minX * 2 + width - x - glyph.boundsInTexture.width;
            if ((effects & SpriteEffects.flipVertically) !== 0)
                y = minY * 2 + height - y - glyph.boundsInTexture.height;
            this.batcher.add(font.texture, glyph.boundsInTexture, position.x, position.y, color, rotation, origin.x - x, origin.y - y, sx, sy, effects, layerDepth, this.transform);
        }
    }
    end() {
        this.requireDrawing();
        try {
            this.validateOutput();
            const blend = this.device.blendState, depth = this.device.depthStencilState, raster = this.device.rasterizerState;
            const sampler = this.device.samplerStates.get(CONFIG.textureSlot);
            try {
                this.device.blendState = this.blend;
                this.device.depthStencilState = this.depth;
                this.device.rasterizerState = this.raster;
                this.device.samplerStates.set(CONFIG.textureSlot, this.sampler);
                this.lastStatistics = this.batcher.submit(this.resource, this.viewport);
            }
            finally {
                try {
                    this.device.samplerStates.set(CONFIG.textureSlot, sampler);
                }
                finally {
                    try {
                        this.device.rasterizerState = raster;
                    }
                    finally {
                        try {
                            this.device.depthStencilState = depth;
                        }
                        finally {
                            this.device.blendState = blend;
                        }
                    }
                }
            }
        }
        finally {
            this.batcher.clear();
            this.beginTargets.fill(undefined);
            this.endTargets.fill(undefined);
            this.begun = false;
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.begun = false;
        this.batcher.clear();
        this.beginTargets.fill(undefined);
        this.endTargets.fill(undefined);
        this.resource.dispose();
    }
    validateTexture(texture, source) {
        if (texture.isDisposed)
            throw new Error("Sprite texture is disposed.");
        if (texture.graphicsDevice !== this.device)
            throw new Error("Sprite texture belongs to another device.");
        const area = source ?? new Rectangle(0, 0, texture.width, texture.height);
        if (area.x < 0 || area.y < 0 || area.right > texture.width || area.bottom > texture.height)
            throw new RangeError("Source rectangle exceeds the texture.");
        return area;
    }
    validateOutput() {
        const v = this.device.viewport, b = this.viewport;
        if (v.x !== b.x || v.y !== b.y || v.width !== b.width || v.height !== b.height || v.minDepth !== b.minDepth || v.maxDepth !== b.maxDepth) {
            throw new Error("Viewport cannot change between SpriteBatch.Begin and End.");
        }
        const count = this.device.getRenderTargets(this.endTargets);
        if (count !== this.targetCount)
            throw new Error("Render targets changed during SpriteBatch.");
        for (let i = 0; i < count; i += 1) {
            const a = this.beginTargets[i], b = this.endTargets[i];
            if (a.renderTarget !== b.renderTarget || a.cubeTarget !== b.cubeTarget || a.cubeMapFace !== b.cubeMapFace || a.mipLevel !== b.mipLevel) {
                throw new Error("Render targets changed during SpriteBatch.");
            }
        }
    }
    validateAccess() {
        if (this.disposed)
            throw new Error("SpriteBatch is disposed.");
        this.device.validateResourceAccess();
    }
    requireDrawing() {
        this.validateAccess();
        if (!this.begun)
            throw new Error("Begin must be called before drawing or End.");
    }
}
function validateDraw(position, color, rotation, origin, sx, sy, effects, depth) {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isFinite(origin.x) ||
        !Number.isFinite(origin.y) || !Number.isFinite(rotation) || !Number.isFinite(sx) || !Number.isFinite(sy) ||
        sx < 0 || sy < 0 || !Number.isFinite(depth) || depth < 0 || depth > 1 || !Number.isFinite(color.r) ||
        !Number.isFinite(color.g) || !Number.isFinite(color.b) || !Number.isFinite(color.a)) {
        throw new RangeError("Sprite coordinates and color must be finite; scale nonnegative, depth 0..1.");
    }
    if (!Number.isInteger(effects) || (effects & ~3) !== 0)
        throw new RangeError("Invalid sprite flip flags.");
}
