import { RenderTarget2D, DepthFormat, SurfaceFormat } from "@glooper/framework";
import { GBuffer } from "./g-buffer.js";
/** One camera's size-dependent workspace. Construct replacement before disposing the previous one. */
export class FrameTargets {
    device;
    width;
    height;
    hdr;
    scratch;
    ao;
    aoScratch;
    gBuffer;
    owned = [];
    blockMask;
    constructor(device, width, height) {
        this.device = device;
        this.width = width;
        this.height = height;
        try {
            this.hdr = this.create(SurfaceFormat.halfVector4, DepthFormat.depth24);
            this.scratch = this.create(SurfaceFormat.halfVector4);
            this.ao = this.create(SurfaceFormat.single);
            this.aoScratch = this.create(SurfaceFormat.single);
            this.gBuffer = new GBuffer(device, width, height);
        }
        catch (error) {
            for (let i = this.owned.length - 1; i >= 0; i -= 1)
                this.owned[i].dispose();
            throw error;
        }
    }
    create(format, depth = DepthFormat.none) { const target = new RenderTarget2D(this.device, this.width, this.height, format, depth); this.owned.push(target); return target; }
    ensureBlockMask() { return this.blockMask ??= this.create(SurfaceFormat.single); }
    dispose() { this.gBuffer.dispose(); for (let i = this.owned.length - 1; i >= 0; i -= 1)
        this.owned[i].dispose(); this.owned.length = 0; this.blockMask = undefined; }
}
