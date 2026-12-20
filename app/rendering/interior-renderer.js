import { XMAS_CONFIG } from "../gameplay/xmas-memory-config.js";
import { BlendState, DepthStencilState, FullScreenQuadRenderer, Matrix, RasterizerState, SamplerState, Vector3, Vector4, Viewport } from "@glooper/framework";
import { InteriorSimulation } from "../scene/interior/interior-simulation.js";
import { ShaderContent } from "./shader-content.js";
import { RenderPrograms } from "./render-programs.js";
import { PostPrograms } from "./post-programs.js";
import { FrameTargets } from "./frame-targets.js";
import { GBufferPass } from "./g-buffer-pass.js";
import { SceneSubmission } from "./scene-submission.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { ShadowPass } from "./shadow-pass.js";
import { SsaoPass } from "./ssao-pass.js";
import { EnvironmentPass } from "./environment-pass.js";
import { LightingPass } from "./lighting-pass.js";
import { ForwardTransparentPass } from "./forward-transparent-pass.js";
import { SsrPass } from "./ssr-pass.js";
import { PostProcessRenderer } from "./post-process-renderer.js";
import { InteriorHorrorMode } from "./interior-horror-mode.js";
import { InteriorChristmasLights } from "./interior-christmas-lights.js";
import { InteriorWaterPass } from "./interior-water-pass.js";
import { InteriorPuddleAssets } from "./interior-puddle-assets.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { InteriorPortalComposite } from "./interior-portal-composite.js";
import { OcclusionCulling } from "./occlusion-culling.js";
import { blockKey, PORTAL_RENDER_CONFIG } from "./portal-render-config.js";
import { INTERIOR_RENDER_CONFIG as C } from "./interior-render-config.js";
/** One live block owns every mutable render program, target and lighting snapshot. */
export class InteriorRenderer {
    device;
    block;
    historyVersion = 0;
    portalClip = new InteriorPortalClip();
    lastProjection = Matrix.identity;
    lights;
    submission;
    christmas;
    programs;
    postPrograms;
    geometry;
    shadows;
    ssao;
    environment;
    lighting;
    forward;
    ssr;
    post;
    horror;
    water;
    occlusion;
    quad;
    portal;
    targets;
    viewWater = false;
    blockClear = [new Vector4(0)];
    disposed = false;
    ready = false;
    owned = [];
    settingsStamp = {};
    constructor(device, block) {
        this.device = device;
        this.block = block;
        this.lights = new SceneLightingState(block);
        this.christmas = new InteriorChristmasLights(block.scene, this.lights);
        this.submission = this.own(new SceneSubmission(device, block.scene));
        this.quad = this.own(new FullScreenQuadRenderer(device));
    }
    own(resource) { this.owned.push(resource); return resource; }
    static async create(content, sources, block, puddle) {
        const r = new InteriorRenderer(content.graphicsDevice, block), d = content.graphicsDevice;
        try {
            r.programs = r.own(await RenderPrograms.create(sources));
            r.postPrograms = r.own(await PostPrograms.create(sources));
            r.geometry = r.own(await GBufferPass.create(sources));
            r.geometry.submission = r.submission;
            r.shadows = r.own(await ShadowPass.create(d, sources, r.lights));
            r.shadows.submission = r.submission;
            r.ssao = r.own(new SsaoPass(d, r.postPrograms));
            r.environment = r.own(await EnvironmentPass.create(content, r.programs, r.postPrograms));
            r.lighting = new LightingPass(r.programs, r.shadows, r.environment, r.ssao, r.lights);
            r.forward = r.own(new ForwardTransparentPass(d, r.programs, r.shadows, r.environment, r.lights));
            r.ssr = new SsrPass(r.programs, r.postPrograms);
            r.post = r.own(new PostProcessRenderer(d, r.programs, r.postPrograms));
            r.horror = r.own(new InteriorHorrorMode(d, r.postPrograms, block.scene, r.lights, block.memory, block.state.id === XMAS_CONFIG.home));
            r.horror.restore(block.state);
            r.horror.amount = block.memory.horrorAmount;
            r.horror.enabled = r.horror.amount > 0;
            r.horror.dust.opacity = r.horror.amount;
            r.water = r.own(new InteriorWaterPass(d, r.postPrograms, r.programs, puddle, r.lights, r.environment));
            r.water.restoreTime(block.state.waterTime);
            r.post.horror = r.horror;
            r.occlusion = r.own(new OcclusionCulling(d, block.scene, r.postPrograms));
            r.portal = r.own(new InteriorPortalComposite(d, r.postPrograms));
            r.ready = true;
            return r;
        }
        catch (error) {
            r.dispose();
            throw error;
        }
    }
    get viewTargets() { if (this.targets === undefined)
        throw new Error("Render targets have not been prepared."); return this.targets; }
    resetHistory() { this.historyVersion += 1; this.post.reset(); }
    toggleFlashlight() {
        this.lights.flashlightEnabled = !this.lights.flashlightEnabled;
        this.settingsStamp = {};
        this.resetHistory();
    }
    update(seconds, running, animateLights = running) { this.christmas.activeMask = this.block.memory.deliveredMask; this.horror.amount = this.block.memory.horrorAmount; this.horror.enabled = this.horror.amount > 0; this.horror.dust.opacity = this.horror.amount; this.horror.update(seconds, running); this.water.update(seconds, running); this.christmas.update(seconds, animateLights); }
    takeCameraHistory(previous, offset) { this.post.takeHistoryFrom(previous.post, offset, this.historyVersion); }
    copyViewSettings(source) {
        this.christmas.time = source.christmas.time;
        // A shared revision token survives camera-owner changes without retaining a retired renderer.
        if (this.settingsStamp === source.settingsStamp)
            return;
        this.geometry.effect.extended = source.geometry.effect.extended;
        this.geometry.effect.normalEnabled = source.geometry.effect.normalEnabled;
        this.forward.effect.extended = source.forward.effect.extended;
        this.forward.effect.normalEnabled = source.forward.effect.normalEnabled;
        this.forward.enabled = source.forward.enabled;
        this.lighting.extended = source.lighting.extended;
        this.shadows.extended = source.shadows.extended;
        this.shadows.enabled = source.shadows.enabled;
        this.shadows.mode = source.shadows.mode;
        this.shadows.settings = source.shadows.settings;
        this.shadows.refreshInterval = source.shadows.refreshInterval;
        this.environment.enabled = source.environment.enabled;
        this.environment.sky = source.environment.sky;
        this.environment.intensities = source.environment.intensities;
        this.environment.updatePolicy = source.environment.updatePolicy;
        this.ssao.enabled = source.ssao.enabled;
        this.ssao.settings = source.ssao.settings;
        this.ssr.enabled = source.ssr.enabled;
        this.ssr.settings = source.ssr.settings;
        this.submission.enabled = source.submission.enabled;
        this.occlusion.enabled = source.occlusion.enabled;
        this.lights.flashlightEnabled = source.lights.flashlightEnabled;
        this.block.scene.emissiveEnabled = source.block.scene.emissiveEnabled;
        this.christmas.environmentLighting = source.christmas.environmentLighting;
        this.lights.pointStrength = source.lights.pointStrength;
        const a = this.post, b = source.post;
        a.fog = b.fog;
        a.bloom = b.bloom;
        a.taa = b.taa;
        a.tonemap = b.tonemap;
        a.colorGrading = b.colorGrading;
        a.dof = b.dof;
        a.motionBlur = b.motionBlur;
        a.chromatic = b.chromatic;
        a.settings = b.settings;
        a.fogSettings = b.fogSettings;
        a.dofSettings = b.dofSettings;
        this.water.enabled = source.water.enabled;
        this.water.puddles = source.water.puddles;
        this.water.reflection = source.water.reflection;
        this.water.refraction = source.water.refraction;
        this.water.extended = source.water.extended;
        this.settingsStamp = source.settingsStamp;
        this.resetHistory();
    }
    ensure(width, height) { if (this.targets?.width === width && this.targets.height === height)
        return; const next = new FrameTargets(this.device, width, height); this.targets?.dispose(); this.targets = next; this.resetHistory(); }
    captureClip = new InteriorPortalClip();
    captureFace = (frame, view, projection, pass) => { this.geometry.effect.portalClip = this.captureClip; this.geometry.draw(this.device, frame.gBuffer, this.block.scene, view, projection, undefined, pass); this.lighting.draw(this.device, frame, this.quad, view); };
    /** Uses the caller's active frame: loading at startup, normal scene frame for a new neighbour. */
    prewarm(view, projection, width, height) {
        this.christmas.activeMask = this.block.memory.deliveredMask;
        this.ensure(width, height);
        const scene = this.block.scene;
        scene.snapshotChanges();
        this.submission.prepare(this.geometry.effect.extended);
        this.lights.updateFlashlight(view);
        this.lights.synchronize();
        this.shadows.synchronize(scene);
        this.environment.synchronize(scene, this.lights, this.block.state.localTime);
        this.environment.prepare(scene, this.shadows, this.quad, this.captureFace);
        while (this.environment.enabled && this.environment.pending)
            this.environment.prepare(scene, this.shadows, this.quad, this.captureFace);
        this.draw(view, projection, width, height, true, false);
        scene.endFrame();
    }
    draw(view, projection, width, height, deferPresentation = false, deferTransparency = false, projectionOverride) {
        if (this.disposed || !this.ready)
            throw new Error("Interior renderer is not ready.");
        if (width <= 0 || height <= 0)
            return;
        this.ensure(width, height);
        const d = this.device, viewport = new Viewport(0, 0, width, height), frame = this.viewTargets, scene = this.block.scene;
        this.viewWater = false;
        d.viewport = viewport;
        try {
            d.setRenderTarget(frame.ensureBlockMask());
            this.blockClear[0].x = blockKey(this.block.state.id);
            d.clearRenderTargets(this.blockClear, false, 1);
            d.setRenderTarget(undefined);
            this.lights.updateFlashlight(view);
            const sceneChanged = scene.snapshotChanges();
            this.submission.prepare(this.geometry.effect.extended);
            const lightChanged = this.lights.synchronize();
            this.shadows.synchronize(scene);
            this.environment.synchronize(scene, this.lights, this.block.state.localTime);
            if (sceneChanged && scene.hasStaticChanges || lightChanged && this.lights.hasStaticChanges)
                this.historyVersion += 1;
            const camera = Matrix.invert(view);
            if (this.environment.selectProbe(new Vector3(camera.m41, camera.m42, camera.m43)))
                this.historyVersion += 1;
            this.shadows.draw(scene, this.quad, view, projection);
            const probeVersion = this.environment.version;
            this.environment.prepare(scene, this.shadows, this.quad, this.captureFace);
            if (probeVersion !== this.environment.version)
                this.historyVersion += 1;
            this.shadows.draw(scene, this.quad, view, projection);
            d.viewport = viewport;
            this.occlusion.begin(view, projection, width, height, this.historyVersion);
            this.lastProjection = (projectionOverride ?? this.post.begin(view, projection, width, height, this.historyVersion)).clone();
            this.horror.beginMainView();
            this.christmas.beginMainView();
            this.geometry.effect.portalClip = this.portalClip;
            this.forward.portalClip = this.portalClip;
            this.water.portalClip = this.portalClip;
            this.horror.portalClip = this.portalClip;
            this.horror.dust.portalClip = this.portalClip;
            this.geometry.draw(d, frame.gBuffer, scene, view, this.lastProjection, this.occlusion.hidden);
            this.occlusion.issue(frame.gBuffer, this.quad);
            this.ssao.draw(frame, view, this.lastProjection, this.quad);
            this.lighting.draw(d, frame, this.quad, view);
            this.environment.drawSky(frame, view, this.lastProjection, this.quad);
            this.ssr.draw(d, frame, view, this.lastProjection, this.quad);
            if (!deferTransparency)
                this.transparent(frame, view);
            this.post.portalClip = this.portalClip;
            this.post.water = this.viewWater ? this.water : undefined;
            if (deferPresentation && this.portalClip.mode === 2) {
                const spatial = this.post.draw(frame, view, this.lastProjection, this.block.state.localTime, this.quad, true);
                if (spatial !== frame.hdr)
                    this.copy(spatial, frame.hdr);
            }
            if (!deferPresentation)
                this.lighting.present(d, this.post.draw(frame, view, this.lastProjection, this.block.state.localTime, this.quad), this.quad);
        }
        finally {
            this.christmas.endMainView();
            this.horror.endMainView();
            scene.endFrame();
            this.unbind();
            d.setRenderTarget(undefined);
            d.viewport = viewport;
            d.depthStencilState = DepthStencilState.default;
            d.blendState = BlendState.opaque;
            d.rasterizerState = RasterizerState.cullNone;
        }
    }
    transparent(frame, view) {
        this.forward.effect.bloomEnabled = this.post.bloom;
        const dust = this.horror.dust;
        dust.prepare(view, this.lastProjection, this.lights.flashlightEnabled);
        this.viewWater = this.water.prepare(frame, view, this.lastProjection, this.quad, this.historyVersion);
        if (this.viewWater)
            this.water.drawComposite(frame, this.block.scene, view, this.lastProjection, this.quad, this.forward, dust.enabled ? dust : undefined);
        else if (dust.enabled)
            this.forward.drawWithParticles(frame, this.block.scene, view, this.lastProjection, this.quad, dust);
        else
            this.forward.draw(frame, this.block.scene, view, this.lastProjection, this.quad);
        if (this.post.taa) {
            dust.drawReactive(frame, this.quad, this.post.bloom, this.historyVersion + dust.version);
            this.post.particleReactive = dust;
        }
        else
            this.post.particleReactive = undefined;
    }
    presentPortal(neighbour, door, view) {
        const frame = this.portal.draw(this.viewTargets, neighbour.viewTargets, door, view, this.lastProjection, this.quad, this.block.state.id, neighbour.block.state.id, neighbour.viewWater ? neighbour.water.position : undefined, neighbour.viewWater ? neighbour.water.depth : undefined);
        try {
            this.horror.beginMainView();
            this.christmas.beginMainView();
            this.transparent(frame, view);
            this.post.water = this.viewWater ? this.water : undefined;
            this.post.portalClip = this.portalClip;
            this.lighting.present(this.device, this.post.draw(frame, view, this.lastProjection, this.block.state.localTime, this.quad), this.quad);
        }
        finally {
            this.christmas.endMainView();
            this.horror.endMainView();
            this.unbind();
            this.device.setRenderTarget(undefined);
        }
    }
    copy(source, destination) { const d = this.device; this.unbind(); d.setRenderTarget(destination); d.depthStencilState = DepthStencilState.none; d.blendState = BlendState.opaque; d.rasterizerState = RasterizerState.cullNone; d.samplerStates.set(0, SamplerState.linearClamp); const shader = this.programs.linearCopy; shader.use(); shader.setInt(PORTAL_RENDER_CONFIG.source, 0); source.colorTexture.bind(0); try {
        this.quad.draw();
    }
    finally {
        d.unbindTexture(0);
        d.setRenderTarget(undefined);
    } }
    unbind() { for (let i = 0; i < C.textureSlots; i += 1)
        this.device.unbindTexture(i); }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        if (this.ready) {
            this.horror.save(this.block.state);
            this.block.state.waterTime = this.water.time;
        }
        this.targets?.dispose();
        this.targets = undefined;
        let first;
        for (let i = this.owned.length - 1; i >= 0; i -= 1)
            try {
                this.owned[i].dispose();
            }
            catch (error) {
                first ??= error;
            }
        this.owned.length = 0;
        if (first !== undefined)
            throw first;
    }
}
