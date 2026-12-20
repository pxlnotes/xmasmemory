import { BlendState, CompareFunction, DepthStencilState, Matrix, RasterizerState, RenderTargetBinding, SamplerState, Vector2, Vector3, Vector4, Viewport } from "@glooper/framework";
import { FrameTargets } from "./frame-targets.js";
import { PostPrograms } from "./post-programs.js";
import { PORTAL_RENDER_CONFIG as C, blockKey } from "./portal-render-config.js";
import { INTERIOR_PORTAL_CONFIG as P, toNeighbour } from "../scene/interior/interior-portal-config.js";
/** Composites six attachments plus exact hardware depth; output is distinct from both source blocks. */
export class InteriorPortalComposite {
    device;
    output;
    writeDepth = new DepthStencilState();
    geometry;
    hdr;
    plane = new Vector4(0);
    opening = new Vector4(0);
    eye = Vector3.zero;
    blockIds = new Vector2(0, 0);
    bindings = [];
    constructor(device, programs) {
        this.device = device;
        this.geometry = programs.get(C.composite);
        this.hdr = programs.get(C.hdr);
        this.writeDepth.depthBufferEnable = true;
        this.writeDepth.depthBufferWriteEnable = true;
        this.writeDepth.depthBufferFunction = CompareFunction.always;
        this.geometry.use();
        for (let i = 0; i < 6; i += 1) {
            this.geometry.setInt(C.sourceBuffers[i], i);
            this.geometry.setInt(C.neighbourBuffers[i], i + 6);
        }
        this.hdr.use();
        this.hdr.setInt(C.sourceHdr, 0);
        this.hdr.setInt(C.neighbourHdr, 1);
        this.hdr.setInt(C.sourceBuffers[2], 2);
    }
    draw(source, neighbour, door, view, projection, quad, sourceId, neighbourId, neighbourPosition, neighbourDepth) {
        const d = this.device;
        this.unbind();
        d.setRenderTarget(undefined);
        if (this.output?.width !== source.width || this.output.height !== source.height) {
            const next = new FrameTargets(d, source.width, source.height);
            try {
                const bindings = [new RenderTargetBinding(next.hdr), new RenderTargetBinding(next.ensureBlockMask())];
                this.output?.dispose();
                this.output = next;
                this.bindings = bindings;
            }
            catch (error) {
                next.dispose();
                throw error;
            }
        }
        const output = this.output;
        d.viewport = new Viewport(0, 0, source.width, source.height);
        d.blendState = BlendState.opaque;
        d.rasterizerState = RasterizerState.cullNone;
        output.gBuffer.bindAndClear();
        d.depthStencilState = this.writeDepth;
        try {
            this.configure(this.geometry, door, view, projection, true);
            this.geometry.setMatrix(C.view, view);
            this.geometry.setMatrix(C.projection, projection);
            for (let i = 0; i < 6; i += 1) {
                d.samplerStates.set(i, SamplerState.pointClamp);
                d.samplerStates.set(i + 6, SamplerState.pointClamp);
                source.gBuffer.final(i).colorTexture.bind(i);
                (i === 2 && neighbourPosition !== undefined ? neighbourPosition : i === 4 && neighbourDepth !== undefined ? neighbourDepth.colorTexture : neighbour.gBuffer.final(i).colorTexture).bind(i + 6);
            }
            quad.draw();
            this.unbind();
            d.setRenderTargets(this.bindings);
            d.depthStencilState = DepthStencilState.none;
            this.configure(this.hdr, door, view, projection, false);
            this.blockIds.x = blockKey(sourceId);
            this.blockIds.y = blockKey(neighbourId);
            this.hdr.setVector2(C.blockIds, this.blockIds);
            source.hdr.colorTexture.bind(0);
            neighbour.hdr.colorTexture.bind(1);
            source.gBuffer.final(2).colorTexture.bind(2);
            quad.draw();
            this.unbind();
            d.setRenderTarget(undefined);
            d.copyDepth(output.gBuffer.get(0), output.hdr);
            return output;
        }
        finally {
            this.unbind();
            d.setRenderTarget(undefined);
        }
    }
    configure(s, door, view, projection, offset) {
        const center = P.centers[door], normal = P.outward[door];
        if (center === undefined || normal === undefined)
            throw new RangeError("Invalid portal render door.");
        s.use();
        this.plane.x = normal.x;
        this.plane.y = normal.y;
        this.plane.z = normal.z;
        this.plane.w = -Vector3.dot(center, normal);
        this.opening.x = center.x;
        this.opening.y = 0;
        this.opening.z = C.halfWidth;
        this.opening.w = C.height;
        const camera = Matrix.invert(view);
        this.eye.x = camera.m41;
        this.eye.y = camera.m42;
        this.eye.z = camera.m43;
        s.setVector4(C.plane, this.plane);
        s.setVector4(C.opening, this.opening);
        s.setVector3(C.eye, this.eye);
        s.setMatrix(C.inverseViewProjection, Matrix.invert(Matrix.multiply(view, projection)));
        if (offset)
            s.setVector3(C.offset, toNeighbour(door));
    }
    unbind() { for (let i = 0; i < 16; i += 1)
        this.device.unbindTexture(i); }
    dispose() { this.output?.dispose(); this.output = undefined; this.bindings.length = 0; }
}
