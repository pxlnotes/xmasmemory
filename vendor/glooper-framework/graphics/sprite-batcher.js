import { SpriteEffects } from "./sprite-effects.js";
import { SpriteBatchStatistics } from "./sprite-batch-statistics.js";
import { SPRITE_BATCH_CONFIG as CONFIG } from "./sprite-batch-config.js";
class DrawRange {
    textureValue;
    vertexStart = 0;
    vertexCount = 0;
    get texture() {
        if (this.textureValue === undefined)
            throw new Error("Uninitialized sprite range.");
        return this.textureValue;
    }
    set(texture, start, count) {
        this.textureValue = texture;
        this.vertexStart = start;
        this.vertexCount = count;
    }
    clear() { this.textureValue = undefined; this.vertexCount = 0; this.vertexStart = 0; }
}
/** Fixed-capacity native-equivalent ordered triangles. No per-glyph allocations or uploads. */
export class SpriteBatcher {
    vertices;
    textures;
    ranges;
    count = 0;
    constructor(capacity) {
        if (!Number.isInteger(capacity) || capacity <= 0 ||
            capacity > Math.floor(2147483647 / (CONFIG.verticesPerSprite * CONFIG.batchedVertexStride))) {
            throw new RangeError("Invalid SpriteBatch capacity.");
        }
        this.vertices = new Float32Array(capacity * CONFIG.verticesPerSprite * CONFIG.batchedVertexFloatCount);
        this.textures = new Array(capacity);
        this.ranges = new Array(Math.min(capacity, CONFIG.spritesPerSubmission));
        for (let i = 0; i < this.ranges.length; i += 1)
            this.ranges[i] = new DrawRange();
    }
    ensureCapacity(additional) {
        if (!Number.isInteger(additional) || additional < 0 || additional > this.textures.length - this.count) {
            throw new RangeError("SpriteBatch capacity exceeded; specify a larger constructor capacity.");
        }
    }
    clear() {
        this.textures.fill(undefined, 0, this.count);
        for (let i = 0; i < this.ranges.length; i += 1)
            this.ranges[i].clear();
        this.count = 0;
    }
    add(texture, source, x, y, color, rotation, originX, originY, scaleX, scaleY, effects, depth, m) {
        if (source.isEmpty || scaleX === 0 || scaleY === 0)
            return;
        this.ensureCapacity(1);
        const left = -originX * scaleX, top = -originY * scaleY;
        const right = (source.width - originX) * scaleX, bottom = (source.height - originY) * scaleY;
        const sin = Math.sin(rotation), cos = Math.cos(rotation);
        let u0 = source.x / texture.width, u1 = source.right / texture.width;
        let v0 = source.y / texture.height, v1 = source.bottom / texture.height;
        if ((effects & SpriteEffects.flipHorizontally) !== 0) {
            const t = u0;
            u0 = u1;
            u1 = t;
        }
        if ((effects & SpriteEffects.flipVertically) !== 0) {
            const t = v0;
            v0 = v1;
            v1 = t;
        }
        for (let i = 0; i < CONFIG.verticesPerSprite; i += 1) {
            const isRight = i === 2 || i === 4 || i === 5, isBottom = i === 1 || i === 2 || i === 4;
            const localX = isRight ? right : left, localY = isBottom ? bottom : top;
            const px = localX * cos - localY * sin + x, py = localX * sin + localY * cos + y;
            const offset = (this.count * CONFIG.verticesPerSprite + i) * CONFIG.batchedVertexFloatCount;
            const a = Math.fround(px * m.m11 + py * m.m21 + depth * m.m31 + m.m41);
            const b = Math.fround(px * m.m12 + py * m.m22 + depth * m.m32 + m.m42);
            const c = Math.fround(px * m.m13 + py * m.m23 + depth * m.m33 + m.m43);
            const d = Math.fround(px * m.m14 + py * m.m24 + depth * m.m34 + m.m44);
            if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || !Number.isFinite(d)) {
                throw new RangeError("Sprite transform overflowed.");
            }
            this.vertices[offset] = a;
            this.vertices[offset + 1] = b;
            this.vertices[offset + 2] = c;
            this.vertices[offset + 3] = d;
            this.vertices[offset + 4] = isRight ? u1 : u0;
            this.vertices[offset + 5] = isBottom ? v1 : v0;
            this.vertices[offset + 6] = color.r;
            this.vertices[offset + 7] = color.g;
            this.vertices[offset + 8] = color.b;
            this.vertices[offset + 9] = color.a;
        }
        this.textures[this.count++] = texture;
    }
    submit(resource, viewport) {
        for (let i = 0; i < this.count; i += 1) {
            if (this.textures[i].isDisposed)
                throw new Error("A queued sprite texture has been disposed.");
        }
        let statistics = SpriteBatchStatistics.empty;
        try {
            for (let first = 0; first < this.count; first += CONFIG.spritesPerSubmission) {
                const sprites = Math.min(CONFIG.spritesPerSubmission, this.count - first);
                let rangeCount = 0, start = 0;
                while (start < sprites) {
                    const texture = this.textures[first + start];
                    let end = start + 1;
                    while (end < sprites && this.textures[first + end] === texture)
                        end += 1;
                    this.ranges[rangeCount++].set(texture, start * CONFIG.verticesPerSprite, (end - start) * CONFIG.verticesPerSprite);
                    start = end;
                }
                statistics = statistics.add(resource.submit(this.vertices, first * CONFIG.verticesPerSprite * CONFIG.batchedVertexFloatCount, sprites * CONFIG.verticesPerSprite, this.ranges, rangeCount, viewport));
            }
            return statistics;
        }
        finally {
            for (let i = 0; i < this.ranges.length; i += 1)
                this.ranges[i].clear();
        }
    }
}
