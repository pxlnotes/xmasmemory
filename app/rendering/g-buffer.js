import { RenderTarget2D, RenderTargetBinding, DepthFormat } from "@glooper/framework";
import { G_BUFFER_CONFIG as CONFIG } from "./g-buffer-config.js";
export class GBuffer {
    device;
    width;
    height;
    targets = [];
    bindings = [];
    scratch = new Array(CONFIG.count);
    finalTargets = [];
    colors = CONFIG.clearColors.slice();
    constructor(device, width, height) {
        this.device = device;
        this.width = width;
        this.height = height;
        try {
            this.scratch[0] = new RenderTarget2D(device, width, height, CONFIG.formats[0]);
            for (let i = 0; i < CONFIG.count; i += 1) {
                const target = new RenderTarget2D(device, width, height, CONFIG.formats[i], i === 0 ? DepthFormat.depth24 : DepthFormat.none);
                this.targets.push(target);
                this.finalTargets.push(target);
                this.bindings.push(new RenderTargetBinding(target));
            }
        }
        catch (error) {
            this.dispose();
            throw error;
        }
    }
    get(index) { const result = this.targets[index]; if (result === undefined)
        throw new RangeError("Invalid G-buffer attachment."); return result; }
    final(index) { const result = this.finalTargets[index]; if (result === undefined)
        throw new RangeError("Invalid G-buffer final attachment."); return result; }
    get albedoTexture() { return this.final(0).colorTexture; }
    get decalColor() { return this.scratch[0]; }
    get useDecalColor() { return this.finalTargets[0] === this.scratch[0]; }
    set useDecalColor(value) { this.finalTargets[0] = value ? this.scratch[0] : this.targets[0]; }
    ensureDecalChannels(mask) {
        const pending = new Array(CONFIG.count);
        try {
            for (let i = 0; i < CONFIG.count; i += 1)
                if ((mask & (1 << i)) !== 0 && this.scratch[i] === undefined)
                    pending[i] = new RenderTarget2D(this.device, this.width, this.height, CONFIG.formats[i]);
        }
        catch (error) {
            for (let i = 0; i < pending.length; i += 1)
                pending[i]?.dispose();
            throw error;
        }
        for (let i = 0; i < pending.length; i += 1)
            if (pending[i] !== undefined)
                this.scratch[i] = pending[i];
    }
    hasDecalChannels(mask) { for (let i = 0; i < CONFIG.count; i += 1)
        if ((mask & (1 << i)) !== 0 && this.scratch[i] === undefined)
            return false; return true; }
    nextDecalTarget(index) {
        const target = this.final(index) === this.targets[index] ? this.scratch[index] : this.targets[index];
        if (target === undefined)
            throw new Error("Decal target has not been prepared.");
        return target;
    }
    commitDecal(index, result) {
        if (result !== this.targets[index] && result !== this.scratch[index])
            throw new Error("Decal result is not owned by this G-buffer.");
        this.finalTargets[index] = result;
    }
    bindAndClear(background) {
        for (let i = 0; i < CONFIG.count; i += 1)
            this.finalTargets[i] = this.targets[i];
        this.bind();
        this.colors[0] = background ?? CONFIG.clearColors[0];
        this.device.clearRenderTargets(this.colors, true, CONFIG.clearDepth);
    }
    bind() { this.device.setRenderTargets(this.bindings); }
    dispose() {
        for (let i = CONFIG.count - 1; i >= 0; i -= 1) {
            this.targets[i]?.dispose();
            this.scratch[i]?.dispose();
            this.scratch[i] = undefined;
        }
        this.targets.length = 0;
        this.finalTargets.length = 0;
        this.bindings.length = 0;
    }
}
