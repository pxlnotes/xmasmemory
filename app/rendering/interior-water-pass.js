import { Blend, BlendState, BoundingBox, BoundingFrustum, DepthFormat, DepthStencilState, Matrix, RasterizerState, RenderTarget2D, SamplerState, SurfaceFormat, Texture2D, Vector2, Vector3, Vector4, Viewport } from "@glooper/framework";
import { PUDDLE_CONFIG as C } from "./interior-puddle-config.js";
import { InteriorPuddleAssets } from "./interior-puddle-assets.js";
import { PostPrograms } from "./post-programs.js";
import { RenderPrograms } from "./render-programs.js";
import { EnvironmentPass } from "./environment-pass.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { FrameTargets } from "./frame-targets.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { ForwardTransparentPass } from "./forward-transparent-pass.js";
import { InteriorDust } from "./interior-dust.js";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { CAMERA_CONFIG } from "../camera-config.js";
class PuddleTargets {
    width;
    height;
    layer;
    bands = [];
    depth;
    position;
    current;
    previous;
    owned = [];
    constructor(d, width, height) {
        this.width = width;
        this.height = height;
        const make = (format, depth = DepthFormat.none) => { const target = new RenderTarget2D(d, width, height, format, depth); this.owned.push(target); return target; };
        try {
            this.layer = make(SurfaceFormat.rg32Float, DepthFormat.depth24);
            this.bands.push(make(SurfaceFormat.vector4), make(SurfaceFormat.vector4));
            this.depth = make(SurfaceFormat.single);
            this.position = make(SurfaceFormat.vector4);
            this.current = make(SurfaceFormat.color);
            this.previous = make(SurfaceFormat.color);
        }
        catch (error) {
            this.dispose();
            throw error;
        }
    }
    dispose() { for (let i = this.owned.length - 1; i >= 0; i -= 1)
        this.owned[i].dispose(); this.owned.length = 0; }
}
/** Kitchen-only water owner; exact native depth intervals and optics, with no shadow receiver. */
export class InteriorWaterPass {
    device;
    programs;
    renderPrograms;
    assets;
    lights;
    environment;
    enabled = true;
    puddles = true;
    reflection = true;
    refraction = true;
    extended = true;
    portalClip = new InteriorPortalClip();
    time = 0;
    draws = 0;
    snapshots = 0;
    visible = false;
    targets;
    historyActive = false;
    historyVersion = -1;
    frustum = new BoundingFrustum(Matrix.identity);
    cullBounds;
    empty;
    clearValue = [new Vector4(0)];
    zero = new Vector4(0);
    camera = Vector3.zero;
    size = new Vector2(0, 0);
    right = Vector3.zero;
    up = Vector3.zero;
    switches = new Vector4(1, 1, 0, 1);
    foamParts = new Vector3(0);
    ripples = [];
    transmission = new BlendState();
    addition = new BlendState();
    disposed = false;
    constructor(device, programs, renderPrograms, assets, lights, environment) {
        this.device = device;
        this.programs = programs;
        this.renderPrograms = renderPrograms;
        this.assets = assets;
        this.lights = lights;
        this.environment = environment;
        const margin = new Vector3(C.cullMargin);
        this.cullBounds = new BoundingBox(Vector3.subtract(assets.bounds.min, margin), Vector3.add(assets.bounds.max, margin));
        this.empty = new Texture2D(device, 1, 1, new Uint8Array(4));
        this.transmission.colorSourceBlend = Blend.zero;
        this.transmission.colorDestinationBlend = Blend.sourceColor;
        this.transmission.alphaSourceBlend = Blend.zero;
        this.transmission.alphaDestinationBlend = Blend.one;
        this.addition.colorSourceBlend = Blend.one;
        this.addition.colorDestinationBlend = Blend.one;
        this.addition.alphaSourceBlend = Blend.zero;
        this.addition.alphaDestinationBlend = Blend.one;
        for (let i = 0; i < C.maximumRipples; i += 1)
            this.ripples.push(new Vector4(0));
    }
    get depth() { return this.visible ? this.targets?.depth : undefined; }
    get position() { return this.visible ? this.targets?.position.colorTexture : undefined; }
    get reactive() { return this.visible ? this.targets?.current.colorTexture : undefined; }
    get previousReactive() { return this.visible ? this.targets?.previous.colorTexture : undefined; }
    get visibleSurfaces() { return this.visible ? 1 : 0; }
    restoreTime(time) { this.time = time; this.historyActive = false; }
    update(seconds, running) { this.draws = this.snapshots = 0; if (!running || !this.enabled) {
        this.historyActive = false;
        return;
    } if (Number.isFinite(seconds) && seconds > 0)
        this.time += Math.min(seconds, C.maxDelta); }
    prepare(frame, view, projection, quad, version) {
        this.visible = false;
        this.draws = this.snapshots = 0;
        if (!this.enabled || !this.puddles) {
            this.historyActive = false;
            return false;
        }
        this.frustum.matrix = Matrix.multiply(view, projection);
        if (!this.frustum.intersects(this.cullBounds)) {
            this.historyActive = false;
            return false;
        }
        const d = this.device;
        this.unbind();
        d.setRenderTarget(undefined);
        if (this.targets?.width !== frame.width || this.targets.height !== frame.height) {
            const next = new PuddleTargets(d, frame.width, frame.height);
            this.targets?.dispose();
            this.targets = next;
            this.historyActive = false;
        }
        const t = this.targets;
        d.copyDepth(frame.gBuffer.get(0), t.layer);
        d.setRenderTarget(t.layer);
        d.viewport = new Viewport(0, 0, frame.width, frame.height);
        d.clearRenderTargets(this.clearValue, false, 1);
        d.depthStencilState = DepthStencilState.default;
        d.blendState = BlendState.opaque;
        d.rasterizerState = RasterizerState.cullNone;
        const shader = this.programs.get(C.dataProgram);
        shader.use();
        this.bindSurface(shader, view, projection);
        shader.setInt(C.samplers[4], 0);
        d.samplerStates.set(0, SamplerState.linearClamp);
        this.assets.mask.bind(0);
        this.assets.draw();
        this.draws += 1;
        this.unbind();
        const swap = t.current;
        t.current = t.previous;
        t.previous = swap;
        if (!this.historyActive || this.historyVersion !== version) {
            d.setRenderTarget(t.previous);
            d.clearRenderTargets(this.clearValue, false, 1);
        }
        this.historyActive = true;
        this.historyVersion = version;
        const post = this.programs.get(C.postProgram), inverseView = Matrix.invert(view), inverseProjection = Matrix.invert(projection);
        for (let mode = 0; mode < 3; mode += 1) {
            this.fullscreen(mode === 0 ? t.depth : mode === 1 ? t.position : t.current);
            post.use();
            this.bindLayers(post);
            post.setInt(C.postMode, mode);
            post.setInt(C.samplers[6], 8);
            post.setInt(C.samplers[3], 9);
            post.setFloat(C.far, CAMERA_CONFIG.farPlane);
            post.setMatrix(C.inverseView, inverseView);
            post.setMatrix(C.inverseProjection, inverseProjection);
            frame.gBuffer.get(4).colorTexture.bind(8);
            frame.gBuffer.final(2).colorTexture.bind(9);
            quad.draw();
            this.draws += 1;
            this.unbind();
        }
        d.setRenderTarget(undefined);
        this.visible = true;
        return true;
    }
    drawComposite(frame, scene, view, projection, quad, forward, particles) {
        if (!this.visible || this.targets === undefined)
            return;
        const d = this.device, t = this.targets, bandShader = this.programs.get(C.bandProgram);
        this.unbind();
        d.setRenderTarget(undefined);
        d.copyDepth(frame.gBuffer.get(0), frame.hdr);
        for (let layer = 0; layer <= 1; layer += 1) {
            const band = t.bands[layer];
            this.fullscreen(band);
            bandShader.use();
            this.bindLayers(bandShader);
            bandShader.setInt(C.previousBand, 8);
            bandShader.setInt(C.samplers[6], 9);
            bandShader.setInt(C.bandFirst, layer === 0 ? 1 : 0);
            (layer === 0 ? this.empty : t.bands[0].colorTexture).bind(8);
            frame.gBuffer.get(4).colorTexture.bind(9);
            quad.draw();
            this.draws += 1;
            this.unbind();
            d.setRenderTarget(undefined);
            if (particles === undefined)
                forward.draw(frame, scene, view, projection, quad, band.colorTexture);
            else
                forward.drawWithParticles(frame, scene, view, projection, quad, particles, band.colorTexture);
            if (layer === 1)
                break;
            if (this.refraction) {
                this.fullscreen(frame.scratch);
                const copy = this.renderPrograms.linearCopy;
                copy.use();
                copy.setInt(C.source, 0);
                d.samplerStates.set(0, SamplerState.linearClamp);
                frame.hdr.colorTexture.bind(0);
                quad.draw();
                this.snapshots += 1;
                this.unbind();
            }
            d.setRenderTarget(frame.hdr);
            d.depthStencilState = DepthStencilState.depthRead;
            d.rasterizerState = RasterizerState.cullNone;
            for (let i = 3; i <= 6; i += 1)
                d.samplerStates.set(i, SamplerState.pointClamp);
            d.samplerStates.set(5, SamplerState.linearClamp);
            frame.gBuffer.final(2).colorTexture.bind(3);
            band.colorTexture.bind(4);
            (this.refraction ? frame.scratch.colorTexture : this.empty).bind(5);
            frame.gBuffer.get(4).colorTexture.bind(6);
            const shader = this.programs.water[this.extended ? 1 : 0];
            shader.use();
            this.bindSurface(shader, view, projection);
            this.lights.apply(shader, this.camera, false);
            this.environment.bindForSurface(shader, this.assets.bounds.center);
            this.right.x = view.m11;
            this.right.y = view.m21;
            this.right.z = view.m31;
            this.up.x = view.m12;
            this.up.y = view.m22;
            this.up.z = view.m32;
            shader.setVector3(C.right, this.right);
            shader.setVector3(C.up, this.up);
            shader.setFloat(C.normalSign, C.normalY);
            shader.setVector4(C.opticsName, C.optics);
            this.switches.x = this.reflection ? 1 : 0;
            this.switches.y = this.refraction ? 1 : 0;
            shader.setVector4(C.switches, this.switches);
            shader.setVector3(C.tintName, C.tint);
            shader.setVector2(C.surfaceName, C.surface);
            this.size.x = frame.width;
            this.size.y = frame.height;
            shader.setVector2(C.sizeName, this.size);
            shader.setInt(C.surfaceId, 1);
            shader.setInt(C.rippleSurface, 5);
            shader.setInt(C.rippleCount, 0);
            shader.setVector4Array(C.ripples, this.ripples);
            shader.setVector4(C.rippleControls, C.rippleDefaults);
            shader.setVector3(C.foamParts, this.foamParts);
            for (let i = 0; i < C.samplers.length; i += 1)
                shader.setInt(C.samplers[i], i);
            for (let i = 0; i < this.assets.textures.length; i += 1) {
                d.samplerStates.set(i, SamplerState.linearWrap);
                this.assets.textures[i].bind(i);
            }
            if (this.refraction) {
                shader.setInt(C.blendMode, 0);
                d.blendState = BlendState.opaque;
                this.assets.draw();
                this.draws += 1;
            }
            else {
                shader.setInt(C.blendMode, 1);
                d.blendState = this.transmission;
                this.assets.draw();
                shader.setInt(C.blendMode, 2);
                d.blendState = this.addition;
                this.assets.draw();
                this.draws += 2;
            }
            this.unbind();
        }
    }
    bindSurface(s, view, projection) {
        s.setMatrix(C.view, view);
        s.setMatrix(C.projection, projection);
        s.setFloat(C.far, CAMERA_CONFIG.farPlane);
        const camera = Matrix.invert(view);
        this.camera.x = camera.m41;
        this.camera.y = camera.m42;
        this.camera.z = camera.m43;
        s.setVector3(C.cameraPosition, this.camera);
        this.portalClip.apply(s);
        s.setFloat(C.time, this.time);
        s.setVector4(C.waveName, C.wave);
        s.setVector4(C.oceanBounds, this.zero);
        s.setVector4(C.oceanBed, C.bed);
        s.setVector4(C.oceanShape, C.coast);
        s.setFloat(C.oceanLevel, C.seaLevel);
    }
    bindLayers(shader) { shader.setInt(C.layerCount, 1); for (let i = 0; i < C.layers.length; i += 1) {
        shader.setInt(C.layers[i], i);
        this.device.samplerStates.set(i, SamplerState.pointClamp);
        (i === 0 ? this.targets.layer.colorTexture : this.empty).bind(i);
    } this.device.samplerStates.set(8, SamplerState.pointClamp); this.device.samplerStates.set(9, SamplerState.pointClamp); }
    fullscreen(target) { this.unbind(); const d = this.device; d.setRenderTarget(target); d.viewport = new Viewport(0, 0, target.width, target.height); d.depthStencilState = DepthStencilState.none; d.blendState = BlendState.opaque; d.rasterizerState = RasterizerState.cullNone; }
    unbind() { for (let i = 0; i < 16; i += 1)
        this.device.unbindTexture(i); }
    dispose() { if (this.disposed)
        return; this.disposed = true; this.targets?.dispose(); this.targets = undefined; this.empty.dispose(); }
}
