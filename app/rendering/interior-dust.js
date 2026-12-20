import { BlendState, BoundingBox, BoundingFrustum, DepthFormat, DepthStencilState, IndexBuffer, InstanceBuffer, Matrix, PrimitiveType, RasterizerState, RenderTarget2D, SamplerState, SurfaceFormat, Texture2D, Vector2, Vector3, Vector4, VertexArray, VertexBuffer } from "@glooper/framework";
import { HORROR_CONFIG as H, DUST_CONFIG as C } from "./horror-config.js";
import { FrameTargets } from "./frame-targets.js";
import { PostPrograms } from "./post-programs.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { CAMERA_CONFIG } from "../camera-config.js";
import { FLASHLIGHT_CONFIG } from "./lighting-config.js";
/** Fixed-capacity native Interior dust subset: no flames/trails/Sponza emitter payload. */
export class InteriorDust {
    device;
    programs;
    opacity = 1;
    portalClip = new InteriorPortalClip();
    draws = 0;
    uploads = 0;
    version = 0;
    master = false;
    accumulator = 0;
    randomState = C.seed;
    count = 0;
    visibleCount = 0;
    cursor = 0;
    capacity = H.centers.length * H.dustLimit;
    // x/y/z, previous x/y/z, velocity x/y/z, age/life/size/angle/spin/emitter.
    states = new Float64Array(this.capacity * 15);
    alive = new Int32Array(H.centers.length);
    spawn = new Float64Array(H.centers.length);
    data = new Float32Array(this.capacity * C.floatCount);
    upload = new Float32Array(this.data.length);
    views = [];
    order = new Int32Array(this.capacity);
    depths = new Float64Array(this.capacity);
    vao;
    vertices;
    indices;
    instances;
    atlas;
    frustum = new BoundingFrustum(Matrix.identity);
    bounds = new BoundingBox(Vector3.zero, Vector3.zero);
    size = new Vector2(0, 0);
    eye = Vector3.zero;
    beam = Vector3.unitZ;
    controls = new Vector4(0);
    beamControls = new Vector4(0);
    view = Matrix.identity;
    projection = Matrix.identity;
    flashlight = false;
    waterBand;
    maskA;
    maskB;
    raw;
    scratch;
    maskVersion = -1;
    clearValue = [new Vector4(0)];
    texel = new Vector2(0, 0);
    disposed = false;
    constructor(device, programs) {
        this.device = device;
        this.programs = programs;
        let atlas, vao, vertices, indices, instances;
        try {
            const tile = C.atlasTile, width = tile * C.atlasTiles, pixels = new Uint8Array(width * tile * 4);
            for (let y = 0; y < tile; y += 1)
                for (let x = 0; x < tile; x += 1) {
                    const u = (x - C.atlasPadding) / (tile - 1 - 2 * C.atlasPadding) * 2 - 1, v = (y - C.atlasPadding) / (tile - 1 - 2 * C.atlasPadding) * 2 - 1, disk = Math.max(0, 1 - u * u - v * v), p = (y * width + x) * 4;
                    pixels[p] = pixels[p + 1] = pixels[p + 2] = 255;
                    pixels[p + 3] = Math.abs(u) > 1 || Math.abs(v) > 1 ? 0 : Math.trunc(disk * disk * 255);
                }
            atlas = new Texture2D(device, width, tile, pixels);
            vao = new VertexArray(device);
            vao.bind();
            vertices = new VertexBuffer(device, new Float32Array([-.5, -.5, .5, -.5, .5, .5, -.5, .5]));
            vertices.bind();
            vao.addAttribute(0, 2, 8, 0);
            indices = new IndexBuffer(device, new Uint32Array([0, 1, 2, 0, 2, 3]));
            indices.bind();
            instances = new InstanceBuffer(device, this.capacity, C.stride);
            for (let i = 0; i < 4; i += 1)
                vao.addInstancedAttribute(instances, i + 1, 4, i * 16);
            vao.unbind();
        }
        catch (error) {
            instances?.dispose();
            indices?.dispose();
            vertices?.dispose();
            vao?.dispose();
            atlas?.dispose();
            throw error;
        }
        this.atlas = atlas;
        this.vao = vao;
        this.vertices = vertices;
        this.indices = indices;
        this.instances = instances;
        for (let i = 0; i <= this.capacity; i += 1)
            this.views.push(this.upload.subarray(0, i * C.floatCount));
    }
    get enabled() { return this.master; }
    set enabled(value) { if (value === this.master)
        return; this.master = value; this.clear(); this.version += 1; }
    get hasParticles() { return this.visibleCount > 0; }
    get current() { return this.maskA?.colorTexture; }
    get previous() { return this.maskB?.colorTexture; }
    clear() { this.count = this.visibleCount = this.cursor = 0; this.accumulator = 0; this.alive.fill(0); this.spawn.fill(0); }
    random() { this.randomState = (Math.imul(this.randomState, C.randomMultiplier) + C.randomIncrement) >>> 0; return this.randomState / C.randomDivisor; }
    signed() { return this.random() * 2 - 1; }
    update(seconds, active) {
        if (!this.master || !active || !Number.isFinite(seconds) || seconds <= 0)
            return;
        this.accumulator += Math.min(seconds, C.maxDelta);
        let steps = 0;
        while (this.accumulator >= C.step && steps++ < C.catchUp) {
            this.accumulator -= C.step;
            this.step();
        }
        if (this.accumulator >= C.step)
            this.accumulator %= C.step;
    }
    step() {
        const s = this.states, dt = C.step;
        for (let i = this.count - 1; i >= 0; i -= 1) {
            const p = i * 15, e = s[p + 14], center = H.centers[e], ext = H.extentsValue[e];
            s[p + 3] = s[p];
            s[p + 4] = s[p + 1];
            s[p + 5] = s[p + 2];
            s[p + 9] = s[p + 9] + dt;
            s[p] = s[p] + s[p + 6] * dt;
            s[p + 1] = s[p + 1] + s[p + 7] * dt;
            s[p + 2] = s[p + 2] + s[p + 8] * dt;
            s[p + 12] = s[p + 12] + s[p + 13] * dt;
            if (s[p + 9] >= s[p + 10] || s[p + 1] >= H.dustTop || s[p + 1] < H.dustBottom - C.fadeBoundary || Math.abs(s[p] - center.x) > ext.x || Math.abs(s[p + 2] - center.z) > ext.z) {
                this.alive[e] = this.alive[e] - 1;
                this.count -= 1;
                for (let j = 0; j < 15; j += 1)
                    s[p + j] = s[this.count * 15 + j];
            }
        }
        for (let e = 0; e < H.centers.length; e += 1) {
            this.spawn[e] = this.spawn[e] + H.dustRate * dt;
            const births = Math.trunc(this.spawn[e]);
            this.spawn[e] = this.spawn[e] - births;
            for (let j = 0; j < births && this.alive[e] < H.dustLimit && this.count < this.capacity; j += 1) {
                const p = this.count++ * 15, c = H.centers[e], ext = H.extentsValue[e];
                s[p] = c.x + this.signed() * ext.x * H.dustInset;
                s[p + 1] = H.dustCenter + this.signed() * H.dustVerticalExtent;
                s[p + 2] = c.z + this.signed() * ext.z * H.dustInset;
                s[p + 3] = s[p];
                s[p + 4] = s[p + 1];
                s[p + 5] = s[p + 2];
                s[p + 6] = H.dustVelocity.x + this.signed() * H.dustVariation.x;
                s[p + 7] = H.dustVelocity.y + this.signed() * H.dustVariation.y;
                s[p + 8] = H.dustVelocity.z + this.signed() * H.dustVariation.z;
                s[p + 9] = 0;
                s[p + 10] = H.dustLifeMin + this.random() * (H.dustLifeMax - H.dustLifeMin);
                s[p + 11] = H.dustSizeMin + this.random() * (H.dustSizeMax - H.dustSizeMin);
                s[p + 12] = this.signed() * Math.PI;
                s[p + 13] = this.signed() * H.dustSpin;
                s[p + 14] = e;
                this.alive[e] = this.alive[e] + 1;
            }
        }
    }
    prepare(view, projection, flashlight) {
        this.view = view;
        this.projection = projection;
        this.flashlight = flashlight;
        this.visibleCount = this.cursor = this.draws = this.uploads = 0;
        if (!this.master)
            return;
        const camera = Matrix.invert(view);
        this.eye.x = camera.m41;
        this.eye.y = camera.m42;
        this.eye.z = camera.m43;
        this.beam.x = -camera.m31;
        this.beam.y = -camera.m32;
        this.beam.z = -camera.m33;
        this.frustum.matrix = Matrix.multiply(view, projection);
        const a = this.accumulator / C.step, s = this.states, d = this.data;
        for (let i = 0; i < this.count; i += 1) {
            const p = i * 15, x = s[p + 3] + (s[p] - s[p + 3]) * a, y = s[p + 4] + (s[p + 1] - s[p + 4]) * a, z = s[p + 5] + (s[p + 2] - s[p + 5]) * a, t = s[p + 9] / s[p + 10], size = s[p + 11] + (H.dustSizeMin - s[p + 11]) * t;
            this.bounds.min.x = x - size;
            this.bounds.min.y = y - size;
            this.bounds.min.z = z - size;
            this.bounds.max.x = x + size;
            this.bounds.max.y = y + size;
            this.bounds.max.z = z + size;
            if (!this.frustum.intersects(this.bounds))
                continue;
            const center = H.centers[s[p + 14]], ext = H.extentsValue[s[p + 14]], fade = Math.min(1, t / H.dustFadeIn) * Math.max(0, Math.min(1, (H.dustTop - y - size * .5) / C.fadeBoundary)) * Math.max(0, Math.min(1, Math.min(ext.x - Math.abs(x - center.x), ext.z - Math.abs(z - center.z)) / C.fadeBoundary)), n = this.visibleCount++, o = n * C.floatCount;
            d[o] = x;
            d[o + 1] = y;
            d[o + 2] = z;
            d[o + 3] = size;
            d[o + 4] = H.dustColor.x;
            d[o + 5] = H.dustColor.y;
            d[o + 6] = H.dustColor.z;
            d[o + 7] = H.dustColor.w * (1 - t) * fade * this.opacity;
            d[o + 8] = s[p + 12];
            d[o + 9] = 0;
            d[o + 10] = 0;
            d[o + 11] = 1;
            d[o + 12] = s[p + 6];
            d[o + 13] = s[p + 7];
            d[o + 14] = s[p + 8];
            d[o + 15] = 0;
            this.depths[n] = -(x * view.m13 + y * view.m23 + z * view.m33 + view.m43);
            this.order[n] = n;
        }
        for (let i = Math.trunc(this.visibleCount / 2) - 1; i >= 0; i -= 1)
            this.sift(i, this.visibleCount);
        for (let end = this.visibleCount - 1; end > 0; end -= 1) {
            const t = this.order[0];
            this.order[0] = this.order[end];
            this.order[end] = t;
            this.sift(0, end);
        }
    }
    sift(root, count) { while (root * 2 + 1 < count) {
        let child = root * 2 + 1;
        if (child + 1 < count && this.depths[this.order[child + 1]] < this.depths[this.order[child]])
            child += 1;
        if (this.depths[this.order[root]] <= this.depths[this.order[child]])
            return;
        const t = this.order[root];
        this.order[root] = this.order[child];
        this.order[child] = t;
        root = child;
    } }
    beginWaterBand(band) { this.waterBand = band; this.cursor = 0; }
    endWaterBand() { this.waterBand = undefined; }
    drawUntil(frame, depth) {
        const start = this.cursor;
        while (this.cursor < this.visibleCount && this.depths[this.order[this.cursor]] >= depth)
            this.cursor += 1;
        if (start === this.cursor)
            return;
        this.fillUpload(start, this.cursor);
        this.device.setRenderTarget(frame.hdr);
        this.draw(frame, this.cursor - start, false);
    }
    fillUpload(start, end) { for (let i = start; i < end; i += 1) {
        const from = this.order[i] * C.floatCount, to = (i - start) * C.floatCount;
        for (let j = 0; j < C.floatCount; j += 1)
            this.upload[to + j] = this.data[from + j];
    } }
    draw(frame, count, mask) {
        const d = this.device, s = this.programs.get(C.program);
        d.depthStencilState = mask ? DepthStencilState.none : DepthStencilState.depthRead;
        d.blendState = BlendState.alphaBlend;
        d.rasterizerState = RasterizerState.cullNone;
        d.samplerStates.set(0, SamplerState.linearClamp);
        d.samplerStates.set(1, SamplerState.pointClamp);
        s.use();
        s.setMatrix(C.view, this.view);
        s.setMatrix(C.projection, this.projection);
        this.portalClip.apply(s);
        s.setInt(C.waterBand, !mask && this.waterBand !== undefined ? 1 : 0);
        s.setInt(C.atlas, 0);
        s.setInt(C.depth, 1);
        this.size.x = frame.width;
        this.size.y = frame.height;
        s.setVector2(C.screen, this.size);
        s.setFloat(C.far, CAMERA_CONFIG.farPlane);
        this.controls.x = C.softDistance;
        this.controls.y = C.nearFade;
        this.controls.z = mask ? 1 : 0;
        this.controls.w = C.atlasTiles;
        s.setVector4(C.controls, this.controls);
        s.setVector3(C.eye, this.eye);
        s.setVector3(C.beam, this.beam);
        this.beamControls.x = this.flashlight ? 1 : 0;
        this.beamControls.y = FLASHLIGHT_CONFIG.range;
        this.beamControls.z = Math.cos(FLASHLIGHT_CONFIG.innerAngle);
        this.beamControls.w = Math.cos(FLASHLIGHT_CONFIG.outerAngle);
        s.setVector4(C.beamControls, this.beamControls);
        try {
            this.atlas.bind(0);
            (!mask && this.waterBand !== undefined ? this.waterBand : frame.gBuffer.get(4).colorTexture).bind(1);
            this.instances.setData(this.views[count], count);
            this.uploads += 1;
            this.vao.bind();
            d.drawIndexedPrimitivesInstanced(PrimitiveType.TriangleList, 0, 0, 4, 0, 2, count);
            this.draws += 1;
        }
        finally {
            this.vao.unbind();
            d.unbindTexture(0);
            d.unbindTexture(1);
        }
    }
    drawReactive(frame, quad, bloom, version) {
        this.ensureMasks(frame.width, frame.height);
        const old = this.maskA;
        this.maskA = this.maskB;
        this.maskB = old;
        if (this.maskVersion !== version) {
            this.clearMask(this.maskB);
            this.maskVersion = version;
        }
        if (!this.hasParticles) {
            this.clearMask(this.maskA);
            this.device.setRenderTarget(undefined);
            return;
        }
        this.clearMask(this.raw);
        this.fillUpload(0, this.visibleCount);
        this.draw(frame, this.visibleCount, true);
        const d = this.device, s = this.programs.get(C.maskProgram), passes = bloom ? C.reactiveBloomPasses : 1;
        let source = this.raw, destination = this.scratch;
        for (let i = 0; i < passes; i += 1) {
            if (i === passes - 1)
                destination = this.maskA;
            d.setRenderTarget(destination);
            d.depthStencilState = DepthStencilState.none;
            d.blendState = BlendState.opaque;
            d.rasterizerState = RasterizerState.cullNone;
            d.samplerStates.set(0, SamplerState.pointClamp);
            s.use();
            s.setInt(C.source, 0);
            this.texel.x = 1 / frame.width;
            this.texel.y = 1 / frame.height;
            s.setVector2(C.texel, this.texel);
            s.setFloat(C.spread, 1 << i);
            source.colorTexture.bind(0);
            quad.draw();
            d.unbindTexture(0);
            source = destination;
            destination = source === this.scratch ? this.raw : this.scratch;
        }
        d.setRenderTarget(undefined);
    }
    clearMask(target) { this.device.setRenderTarget(target); this.device.clearRenderTargets(this.clearValue, false, 1); }
    ensureMasks(width, height) {
        if (this.maskA?.width === width && this.maskA.height === height)
            return;
        const next = [];
        try {
            for (let i = 0; i < 4; i += 1)
                next.push(new RenderTarget2D(this.device, width, height, SurfaceFormat.color, DepthFormat.none));
        }
        catch (error) {
            for (let i = 0; i < next.length; i += 1)
                next[i].dispose();
            throw error;
        }
        this.disposeMasks();
        this.maskA = next[0];
        this.maskB = next[1];
        this.raw = next[2];
        this.scratch = next[3];
        this.maskVersion = -1;
    }
    disposeMasks() { this.maskA?.dispose(); this.maskB?.dispose(); this.raw?.dispose(); this.scratch?.dispose(); this.maskA = this.maskB = this.raw = this.scratch = undefined; }
    dispose() { if (this.disposed)
        return; this.disposed = true; this.disposeMasks(); this.vao.dispose(); this.instances.dispose(); this.indices.dispose(); this.vertices.dispose(); this.atlas.dispose(); this.clear(); }
}
