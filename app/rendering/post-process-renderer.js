import { BlendState, DepthStencilState, Matrix, RasterizerState, RenderTarget2D, SamplerState, SurfaceFormat, Vector2, Vector3, Vector4, Viewport } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { FrameTargets } from "./frame-targets.js";
import { PostPrograms } from "./post-programs.js";
import { RenderPrograms } from "./render-programs.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { POST_CONFIG as C, PostSettings, FogSettings, DofSettings } from "./post-process-config.js";
/** One camera history per live block. Programs are borrowed, size-dependent targets owned here. */
export class PostProcessRenderer {
    device;
    fog = false;
    bloom = true;
    taa = true;
    tonemap = true;
    colorGrading = true;
    dof = false;
    motionBlur = false;
    chromatic = false;
    water;
    particleReactive;
    horror;
    portalClip = new InteriorPortalClip();
    fogShader;
    extract;
    blur;
    downsample;
    composite;
    temporal;
    tonemapShader;
    dofShader;
    motion;
    chromaticShader;
    copy;
    a;
    b;
    history;
    historyDepth;
    historyBlock;
    bloomA = [];
    bloomB = [];
    historyValid = false;
    cameraValid = false;
    frameIndex = 0;
    version = -1;
    rebased = false;
    previousView = Matrix.identity;
    previousVp = Matrix.identity;
    previousEye = Vector3.zero;
    previousForward = Vector3.unitZ;
    settingsValue = new PostSettings();
    fogValue = new FogSettings();
    dofValue = new DofSettings();
    settingsDirty = true;
    fogDirty = true;
    dofDirty = true;
    texel = new Vector2(0, 0);
    flags = new Vector2(0, 0);
    camera = Matrix.identity;
    eye = Vector3.zero;
    constructor(device, programs, post) {
        this.device = device;
        this.fogShader = post.get(C.fog);
        this.extract = post.get(C.extract);
        this.blur = post.get(C.blur);
        this.downsample = post.get(C.downsample);
        this.composite = post.get(C.bloomComposite);
        this.temporal = post.get(C.temporal);
        this.tonemapShader = post.get(C.tonemap);
        this.dofShader = post.get(C.dof);
        this.motion = post.get(C.motion);
        this.chromaticShader = post.get(C.chromatic);
        this.copy = programs.linearCopy;
        const shaders = [this.fogShader, this.extract, this.blur, this.downsample, this.composite, this.temporal, this.tonemapShader, this.dofShader, this.motion, this.chromaticShader];
        for (let i = 0; i < shaders.length; i += 1) {
            const shader = shaders[i];
            shader.use();
            shader.setInt(C.source, 0);
        }
        this.fogShader.use();
        this.fogShader.setInt(C.position, 2);
        this.fogShader.setInt(C.depth, 1);
        this.fogShader.setVector3(C.skyColor, this.fogValue.distanceColor);
        this.fogShader.setVector3(C.groundColor, this.fogValue.heightColor);
        this.extract.use();
        this.extract.setInt(C.bloomEmissive, 1);
        this.extract.setInt(C.bloomGlow, 2);
        this.extract.setVector4(C.parameters, C.bloomParameters);
        this.extract.setVector2(C.bloomSource, C.bloomSourceStrength);
        this.composite.use();
        this.composite.setVector4(C.parameters, new Vector4(C.bloomCompositeStrength, 0, 0, 0));
        for (let i = 0; i < C.bloomLevels; i += 1)
            this.composite.setInt(C.bloomSamplers[i], i + 1);
        this.composite.setVector4(C.weights, C.bloomLevelWeights);
        this.composite.setFloat(C.wideWeight, C.bloomLastWeight);
        this.temporal.use();
        this.temporal.setInt(C.history, 3);
        this.temporal.setInt(C.historyDepth, 4);
        this.temporal.setFloat(C.farPlane, CAMERA_CONFIG.farPlane);
        this.dofShader.use();
        this.dofShader.setFloat(C.farPlane, CAMERA_CONFIG.farPlane);
        const spatial = [this.temporal, this.dofShader, this.motion];
        for (let i = 0; i < spatial.length; i += 1) {
            spatial[i].use();
            spatial[i].setInt(C.depth, 1);
            spatial[i].setInt(C.position, 2);
        }
    }
    get settings() { return this.settingsValue.clone(); }
    set settings(v) { v.validate(); this.settingsValue = v.clone(); this.settingsDirty = true; this.reset(); }
    get fogSettings() { return this.fogValue.clone(); }
    set fogSettings(v) { v.validate(); this.fogValue = v.clone(); this.fogDirty = true; this.reset(); }
    get dofSettings() { return this.dofValue.clone(); }
    set dofSettings(v) { v.validate(); this.dofValue = v.clone(); this.dofDirty = true; this.reset(); }
    reset() { this.historyValid = false; this.cameraValid = false; this.frameIndex = 0; }
    /** Transfer only camera-owned history; per-block shader programs and effect owners stay with their block. */
    takeHistoryFrom(source, offset, version) {
        if (source === this)
            return;
        [this.a, source.a] = [source.a, this.a];
        [this.b, source.b] = [source.b, this.b];
        [this.history, source.history] = [source.history, this.history];
        [this.historyDepth, source.historyDepth] = [source.historyDepth, this.historyDepth];
        [this.historyBlock, source.historyBlock] = [source.historyBlock, this.historyBlock];
        [this.bloomA, source.bloomA] = [source.bloomA, this.bloomA];
        [this.bloomB, source.bloomB] = [source.bloomB, this.bloomB];
        this.historyValid = source.historyValid;
        this.cameraValid = source.cameraValid;
        this.frameIndex = source.frameIndex;
        this.previousView = source.previousView.clone();
        this.previousVp = source.previousVp.clone();
        this.previousEye = source.previousEye.clone();
        this.previousForward = source.previousForward.clone();
        source.reset();
        this.water = undefined;
        this.particleReactive = undefined;
        this.rebase(offset, version);
    }
    rebase(offset, version) { const translation = Matrix.createTranslation(Vector3.multiply(offset, -1)); this.previousView = Matrix.multiply(translation, this.previousView); this.previousVp = Matrix.multiply(translation, this.previousVp); this.previousEye = Vector3.add(this.previousEye, offset); this.version = version; this.rebased = true; }
    upload() {
        if (this.settingsDirty) {
            const s = this.settingsValue;
            s.validate();
            this.temporal.use();
            this.temporal.setVector4(C.parameters, s.temporal);
            this.temporal.setVector4(C.settings, s.temporalControls);
            this.tonemapShader.use();
            this.tonemapShader.setVector4(C.parameters, s.tonemap);
            this.tonemapShader.setVector4(C.settings, new Vector4(s.sCurve, 0, 0, 0));
            this.tonemapShader.setVector3(C.tint, s.tint);
            this.tonemapShader.setVector3(C.lift, s.lift);
            this.tonemapShader.setVector3(C.gain, s.gain);
            this.motion.use();
            this.motion.setVector4(C.parameters, s.motion);
            this.motion.setVector4(C.extraControls, s.motionControls);
            this.chromaticShader.use();
            this.chromaticShader.setVector4(C.parameters, s.chromatic);
            this.settingsDirty = false;
        }
    }
    begin(view, projection, width, height, version) {
        if (this.rebased) {
            this.version = version;
            this.rebased = false;
        }
        if (this.version !== version) {
            this.reset();
            this.version = version;
        }
        this.ensureTargets(width, height);
        const camera = Matrix.invert(view), eye = new Vector3(camera.m41, camera.m42, camera.m43), forward = new Vector3(-camera.m31, -camera.m32, -camera.m33);
        if (this.cameraValid && (Vector3.subtract(eye, this.previousEye).lengthSquared() > C.cameraCutDistance * C.cameraCutDistance || Vector3.dot(forward, this.previousForward) < C.cameraCutDirection))
            this.reset();
        const result = projection.clone();
        if (this.taa) {
            const sample = this.frameIndex % C.jitterPeriod + 1;
            result.m31 -= (halton(sample, 2) - .5) * 2 / width;
            result.m32 -= (halton(sample, 3) - .5) * 2 / height;
        }
        return result;
    }
    ensureTargets(width, height) {
        if (this.a?.width === width && this.a.height === height)
            return;
        const owned = [], ba = [], bb = [];
        const create = (w, h, format = SurfaceFormat.halfVector4) => { const target = new RenderTarget2D(this.device, w, h, format); owned.push(target); return target; };
        let a, b, h, depth;
        try {
            a = create(width, height);
            b = create(width, height);
            h = create(width, height);
            depth = create(width, height, SurfaceFormat.single);
            for (let i = 0; i < C.bloomLevels; i += 1) {
                const divisor = 1 << (i + 1), w = Math.max(1, Math.ceil(width / divisor)), h = Math.max(1, Math.ceil(height / divisor));
                ba.push(create(w, h));
                bb.push(create(w, h));
            }
        }
        catch (error) {
            for (let i = owned.length - 1; i >= 0; i -= 1)
                owned[i].dispose();
            throw error;
        }
        this.disposeTargets();
        this.a = a;
        this.b = b;
        this.history = h;
        this.historyDepth = depth;
        this.bloomA = ba;
        this.bloomB = bb;
        this.reset();
    }
    draw(frame, view, projection, _time, quad, spatialOnly = false) {
        this.ensureTargets(frame.width, frame.height);
        this.upload();
        this.camera = Matrix.invert(view);
        this.eye = new Vector3(this.camera.m41, this.camera.m42, this.camera.m43);
        let current = frame.hdr;
        if (this.fog && (this.fogValue.distanceEnabled || this.fogValue.heightEnabled)) {
            if (this.fogDirty) {
                const f = this.fogValue;
                f.validate();
                const s = this.fogShader;
                s.use();
                s.setVector4(C.parameters, new Vector4(f.start, f.end, f.density, f.heightFalloff));
                s.setVector4(C.fogModes, new Vector4(f.formula, f.distanceEnabled ? 1 : 0, f.heightEnabled ? 1 : 0, C.distanceScale));
                s.setVector4(C.heightParameters, new Vector4(f.height, f.heightDensity, C.legacyHeightScale, 0));
                s.setVector3(C.distanceColor, f.distanceColor);
                s.setVector3(C.heightColor, f.heightColor);
                this.fogDirty = false;
            }
            current = this.run(this.fogShader, current, frame, quad);
        }
        if (this.horror?.enabled) {
            const output = this.next(current);
            this.horror.portalClip = this.portalClip;
            this.horror.draw(current, output, this.water?.position ?? frame.gBuffer.get(2).colorTexture, view, projection, quad, false);
            current = output;
        }
        if (spatialOnly)
            return current;
        if (this.bloom) {
            this.pass(this.extract, current, this.bloomA[0], frame, quad);
            for (let i = 1; i < C.bloomLevels; i += 1) {
                const source = this.bloomA[i - 1];
                this.downsample.use();
                this.downsample.setVector4(C.parameters, new Vector4(1 / source.width, 1 / source.height, 0, 0));
                this.pass(this.downsample, source, this.bloomA[i], frame, quad);
            }
            for (let i = 0; i < C.bloomLevels; i += 1) {
                const source = this.bloomA[i], scratch = this.bloomB[i];
                this.blur.use();
                this.blur.setVector4(C.parameters, new Vector4(C.bloomSpread / source.width, 0, C.bloomRadius, 0));
                this.pass(this.blur, source, scratch, frame, quad);
                this.blur.use();
                this.blur.setVector4(C.parameters, new Vector4(0, C.bloomSpread / source.height, C.bloomRadius, 0));
                this.pass(this.blur, scratch, source, frame, quad);
            }
            current = this.run(this.composite, current, frame, quad);
        }
        if (this.taa) {
            current = this.run(this.temporal, current, frame, quad);
            this.pass(this.copy, current, this.history, frame, quad);
            this.pass(this.copy, this.water?.depth ?? frame.gBuffer.get(4), this.historyDepth, frame, quad);
            this.historyValid = true;
        }
        else
            this.historyValid = false;
        if (this.tonemap || this.colorGrading) {
            this.tonemapShader.use();
            this.flags.x = this.tonemap ? 1 : 0;
            this.flags.y = this.colorGrading ? 1 : 0;
            this.tonemapShader.setVector2(C.flags, this.flags);
            current = this.run(this.tonemapShader, current, frame, quad);
        }
        if (this.dof && this.dofValue.maxBlurPixels > 0) {
            if (this.dofDirty) {
                const s = this.dofShader, d = this.dofValue;
                d.validate();
                s.use();
                s.setVector4(C.parameters, new Vector4(d.focusDistance, d.focusRange, d.maxBlurPixels, d.farStart));
                s.setVector4(C.settings, new Vector4(d.farEnd, d.centerWeight, d.axialWeight, d.diagonalWeight));
                s.setVector2(C.dofModes, new Vector2(d.distanceMode, d.focusMode));
                s.setVector4(C.dofSampling, new Vector4(d.epsilon, d.cocThreshold, d.axialOffset, d.diagonalOffset));
                this.dofDirty = false;
            }
            current = this.run(this.dofShader, current, frame, quad);
        }
        if (this.motionBlur && this.cameraValid)
            current = this.run(this.motion, current, frame, quad);
        if (this.chromatic)
            current = this.run(this.chromaticShader, current, frame, quad);
        if (this.horror?.enabled) {
            const output = this.next(current);
            this.horror.draw(current, output, this.water?.position ?? frame.gBuffer.get(2).colorTexture, view, projection, quad, true);
            current = output;
        }
        if (frame.blockMask !== undefined) {
            this.historyBlock ??= new RenderTarget2D(this.device, frame.width, frame.height, SurfaceFormat.single);
            this.pass(this.copy, frame.blockMask, this.historyBlock, frame, quad);
        }
        this.previousView = view.clone();
        this.previousVp = Matrix.multiply(view, projection);
        this.previousEye = this.eye.clone();
        this.previousForward = new Vector3(-this.camera.m31, -this.camera.m32, -this.camera.m33);
        this.cameraValid = true;
        this.frameIndex = (this.frameIndex + 1) % C.jitterPeriod;
        return current;
    }
    next(current) { return current === this.a ? this.b : this.a; }
    run(shader, current, frame, quad) { const output = this.next(current); this.pass(shader, current, output, frame, quad); return output; }
    pass(shader, source, destination, frame, quad) {
        const d = this.device;
        d.setRenderTarget(destination);
        d.viewport = new Viewport(0, 0, destination.width, destination.height);
        d.depthStencilState = DepthStencilState.none;
        d.blendState = BlendState.opaque;
        d.rasterizerState = RasterizerState.cullNone;
        shader.use();
        shader.setInt(C.source, 0);
        if (shader === this.fogShader)
            this.portalClip.apply(shader);
        source.colorTexture.bind(0);
        d.samplerStates.set(0, SamplerState.linearClamp);
        try {
            if (shader === this.composite) {
                for (let i = 0; i < C.bloomLevels; i += 1) {
                    this.bloomA[i].colorTexture.bind(i + 1);
                    d.samplerStates.set(i + 1, SamplerState.linearClamp);
                }
            }
            else if (shader !== this.copy && shader !== this.blur && shader !== this.downsample) {
                (this.water?.depth ?? frame.gBuffer.get(4)).colorTexture.bind(1);
                (this.water?.position ?? frame.gBuffer.get(2).colorTexture).bind(2);
                if (shader === this.extract) {
                    frame.gBuffer.final(3).colorTexture.bind(1);
                    frame.gBuffer.final(5).colorTexture.bind(2);
                }
                d.samplerStates.set(1, SamplerState.pointClamp);
                d.samplerStates.set(2, SamplerState.pointClamp);
                if (shader === this.temporal || shader === this.dofShader || shader === this.motion || shader === this.chromaticShader) {
                    this.texel.x = 1 / source.width;
                    this.texel.y = 1 / source.height;
                    shader.setVector2(C.texel, this.texel);
                }
                if (shader === this.fogShader || shader === this.dofShader)
                    shader.setVector3(C.camera, this.eye);
                if (shader === this.temporal || shader === this.motion) {
                    shader.setMatrix(C.previousViewProjection, this.previousVp);
                    const blocks = frame.blockMask !== undefined && this.historyBlock !== undefined;
                    shader.setInt(C.hasBlockMask, blocks ? 1 : 0);
                    shader.setInt(C.blockMask, C.blockSlot);
                    shader.setInt(C.historyBlock, C.historyBlockSlot);
                    // Disabled branches still need complete WebGPU bind groups. The flag prevents these
                    // borrowed, non-attached neutral inputs from participating in history rejection.
                    (blocks ? frame.blockMask : frame.gBuffer.get(4)).colorTexture.bind(C.blockSlot);
                    (blocks ? this.historyBlock : frame.gBuffer.get(4)).colorTexture.bind(C.historyBlockSlot);
                    d.samplerStates.set(C.blockSlot, SamplerState.pointClamp);
                    d.samplerStates.set(C.historyBlockSlot, SamplerState.pointClamp);
                }
                if (shader === this.temporal) {
                    const water = this.water?.reactive !== undefined && this.water.previousReactive !== undefined, particles = this.particleReactive?.current !== undefined && this.particleReactive.previous !== undefined;
                    shader.setInt(C.waterReactiveEnabled, water ? 1 : 0);
                    shader.setInt(C.waterReactive, C.waterSlot);
                    shader.setInt(C.previousWaterReactive, C.previousWaterSlot);
                    (water ? this.water.reactive : frame.gBuffer.get(4).colorTexture).bind(C.waterSlot);
                    (water ? this.water.previousReactive : frame.gBuffer.get(4).colorTexture).bind(C.previousWaterSlot);
                    d.samplerStates.set(C.waterSlot, SamplerState.linearClamp);
                    d.samplerStates.set(C.previousWaterSlot, SamplerState.linearClamp);
                    shader.setInt(C.particleReactiveEnabled, particles ? 1 : 0);
                    shader.setInt(C.particleReactive, C.particleSlot);
                    shader.setInt(C.previousParticleReactive, C.previousParticleSlot);
                    (particles ? this.particleReactive.current : frame.gBuffer.get(4).colorTexture).bind(C.particleSlot);
                    (particles ? this.particleReactive.previous : frame.gBuffer.get(4).colorTexture).bind(C.previousParticleSlot);
                    d.samplerStates.set(C.particleSlot, SamplerState.linearClamp);
                    d.samplerStates.set(C.previousParticleSlot, SamplerState.linearClamp);
                    shader.setMatrix(C.previousView, this.previousView);
                    shader.setInt(C.historyValid, this.historyValid ? 1 : 0);
                    this.history.colorTexture.bind(3);
                    this.historyDepth.colorTexture.bind(4);
                    d.samplerStates.set(3, SamplerState.linearClamp);
                    d.samplerStates.set(4, SamplerState.pointClamp);
                }
            }
            quad.draw();
        }
        finally {
            for (let i = 0; i < C.textureSlots; i += 1)
                d.unbindTexture(i);
        }
    }
    disposeTargets() { this.historyBlock?.dispose(); this.historyBlock = undefined; this.a?.dispose(); this.b?.dispose(); this.history?.dispose(); this.historyDepth?.dispose(); for (let i = 0; i < this.bloomA.length; i += 1) {
        this.bloomA[i].dispose();
        this.bloomB[i].dispose();
    } this.bloomA = []; this.bloomB = []; this.a = this.b = this.history = this.historyDepth = undefined; }
    dispose() { this.disposeTargets(); this.reset(); }
}
function halton(n, radix) { let fraction = 1, result = 0; while (n > 0) {
    fraction /= radix;
    result += fraction * (n % radix);
    n = Math.floor(n / radix);
} return result; }
