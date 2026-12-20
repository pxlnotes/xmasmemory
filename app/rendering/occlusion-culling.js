import { BlendState, BoundingFrustum, ColorWriteChannels, DepthStencilState, Matrix, OcclusionQuery, RasterizerState, Vector3, Vector4 } from "@glooper/framework";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { MaterialSurface } from "../scene/pbr-material.js";
import { GBuffer } from "./g-buffer.js";
import { PostPrograms } from "./post-programs.js";
import { OCCLUSION_CONFIG as C } from "./optimization-config.js";
class Slot {
    item = -1;
    frame = 0;
    epoch = 0;
    query;
    constructor(device) { this.query = new OcclusionQuery(device); }
}
/** Async results are consumed only for an unchanged unjittered main view. Pending is always visible. */
export class OcclusionCulling {
    device;
    scene;
    programs;
    enabled = false;
    hidden = new Uint8Array(0);
    issued = 0;
    completed = 0;
    rejected = 0;
    culled = 0;
    candidates = new Uint8Array(0);
    pending = new Int32Array(0);
    zeroFrame = new Int32Array(0);
    zeroEpoch = new Int32Array(0);
    rects = [];
    depths = new Float64Array(0);
    pool = [];
    frustum = new BoundingFrustum(Matrix.identity);
    noColor = new BlendState();
    frame = 0;
    epoch = 0;
    sceneVersion = -1;
    history = -1;
    width = 0;
    height = 0;
    next = 0;
    wasActive = false;
    view = Matrix.identity;
    projection = Matrix.identity;
    constructor(device, scene, programs) {
        this.device = device;
        this.scene = scene;
        this.programs = programs;
        this.noColor.colorWriteChannels = ColorWriteChannels.none;
        this.resize();
    }
    get available() { return this.device.graphicsCapabilities.supportsOcclusionQueries; }
    resize() { const count = this.scene.items.length; if (this.hidden.length === count)
        return; this.hidden = new Uint8Array(count); this.candidates = new Uint8Array(count); this.pending = new Int32Array(count); this.pending.fill(-1); this.zeroFrame = new Int32Array(count); this.zeroEpoch = new Int32Array(count); this.zeroEpoch.fill(-1); this.depths = new Float64Array(count); this.rects = []; for (let i = 0; i < count; i += 1)
        this.rects.push(new Vector4(0)); this.epoch += 1; this.next = 0; for (let i = 0; i < this.pool.length; i += 1)
        if (this.pool[i].item >= 0 && this.pool[i].item < count)
            this.pending[this.pool[i].item] = i; }
    begin(view, projection, width, height, history) {
        this.resize();
        this.issued = this.completed = this.rejected = this.culled = 0;
        this.hidden.fill(0);
        this.candidates.fill(0);
        this.frame += 1;
        if (!this.enabled || !this.available) {
            this.wasActive = false;
            return;
        }
        try {
            while (this.pool.length < C.poolSize)
                this.pool.push(new Slot(this.device));
        }
        catch (error) {
            this.dispose();
            throw error;
        }
        if (!this.wasActive || !view.equals(this.view) || !projection.equals(this.projection) || width !== this.width || height !== this.height || this.scene.version !== this.sceneVersion || history !== this.history)
            this.epoch += 1;
        this.wasActive = true;
        this.view = view.clone();
        this.projection = projection.clone();
        this.width = width;
        this.height = height;
        this.sceneVersion = this.scene.version;
        this.history = history;
        for (let i = 0; i < this.pool.length; i += 1) {
            const slot = this.pool[i];
            if (slot.item < 0 || !slot.query.isComplete)
                continue;
            const item = slot.item;
            this.pending[item] = -1;
            this.completed += 1;
            const valid = slot.epoch === this.epoch && this.frame - slot.frame <= C.maximumAge;
            if (valid && slot.query.pixelCount === 0) {
                this.zeroEpoch[item] = this.epoch;
                this.zeroFrame[item] = slot.frame;
            }
            else {
                this.zeroEpoch[item] = -1;
                if (!valid)
                    this.rejected += 1;
            }
            slot.item = -1;
        }
        const vp = Matrix.multiply(view, projection), camera = Matrix.invert(view), eye = new Vector3(camera.m41, camera.m42, camera.m43);
        this.frustum.matrix = vp;
        for (let i = 0; i < this.hidden.length; i += 1) {
            const item = this.scene.items[i];
            if (!this.scene.isVisible(item) || this.scene.materials[item.materialIndex].surface === MaterialSurface.transparent || !this.frustum.intersects(item.worldBounds) || !this.project(item.worldBounds, eye, vp, i))
                continue;
            this.candidates[i] = 1;
            if (this.pending[i] < 0 && this.zeroEpoch[i] === this.epoch && this.frame - this.zeroFrame[i] <= C.maximumAge) {
                this.hidden[i] = 1;
                this.culled += 1;
            }
        }
    }
    project(b, eye, m, index) {
        if (eye.x >= b.min.x && eye.x <= b.max.x && eye.y >= b.min.y && eye.y <= b.max.y && eye.z >= b.min.z && eye.z <= b.max.z)
            return false;
        let minX = 1, minY = 1, maxX = -1, maxY = -1, depth = 1;
        for (let i = 0; i < 8; i += 1) {
            const x = (i & 1) === 0 ? b.min.x : b.max.x, y = (i & 2) === 0 ? b.min.y : b.max.y, z = (i & 4) === 0 ? b.min.z : b.max.z, cx = x * m.m11 + y * m.m21 + z * m.m31 + m.m41, cy = x * m.m12 + y * m.m22 + z * m.m32 + m.m42, cz = x * m.m13 + y * m.m23 + z * m.m33 + m.m43, cw = x * m.m14 + y * m.m24 + z * m.m34 + m.m44;
            if (!Number.isFinite(cw) || cw <= 0 || cz <= -cw)
                return false;
            const px = cx / cw, py = cy / cw, pz = cz / cw;
            if (!Number.isFinite(px + py + pz))
                return false;
            minX = Math.min(minX, px);
            minY = Math.min(minY, py);
            maxX = Math.max(maxX, px);
            maxY = Math.max(maxY, py);
            depth = Math.min(depth, pz);
        }
        const r = this.rects[index], dx = 2 * C.pixelPadding / this.width, dy = 2 * C.pixelPadding / this.height;
        r.x = Math.max(-1, minX - dx);
        r.y = Math.max(-1, minY - dy);
        r.z = Math.min(1, maxX + dx);
        r.w = Math.min(1, maxY + dy);
        this.depths[index] = Math.max(-1, depth - C.depthPadding);
        return r.x < r.z && r.y < r.w;
    }
    issue(buffer, quad) {
        if (!this.enabled || !this.available || !this.wasActive)
            return;
        const d = this.device, blend = d.blendState, depth = d.depthStencilState, raster = d.rasterizerState;
        d.setRenderTarget(buffer.get(0));
        d.blendState = this.noColor;
        d.depthStencilState = DepthStencilState.depthRead;
        d.rasterizerState = RasterizerState.cullNone;
        try {
            const shader = this.programs.get(C.program);
            shader.use();
            let examined = 0, slotIndex = 0;
            while (examined < this.candidates.length && this.issued < C.queriesPerFrame) {
                const item = this.next;
                this.next = (this.next + 1) % this.candidates.length;
                examined += 1;
                if (this.candidates[item] === 0 || this.pending[item] >= 0)
                    continue;
                while (slotIndex < this.pool.length && this.pool[slotIndex].item >= 0)
                    slotIndex += 1;
                if (slotIndex === this.pool.length)
                    break;
                const slot = this.pool[slotIndex];
                shader.setVector4(C.bounds, this.rects[item]);
                shader.setFloat(C.depth, this.depths[item]);
                slot.query.begin();
                try {
                    quad.draw();
                }
                finally {
                    slot.query.end();
                }
                slot.item = item;
                slot.frame = this.frame;
                slot.epoch = this.epoch;
                this.pending[item] = slotIndex;
                this.issued += 1;
            }
        }
        finally {
            buffer.bind();
            d.blendState = blend;
            d.depthStencilState = depth;
            d.rasterizerState = raster;
        }
    }
    dispose() { for (let i = 0; i < this.pool.length; i += 1)
        this.pool[i].query.dispose(); this.pool.length = 0; this.pending.fill(-1); this.wasActive = false; }
}
