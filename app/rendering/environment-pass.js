import { BlendState, DepthStencilState, Matrix, RasterizerState, RenderTarget2D, RenderTargetCube, SamplerState, SurfaceFormat, Texture2D, TextureColorSpace, TextureLoadOptions, Vector2, Vector3, Vector4 } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { ShadowPass } from "./shadow-pass.js";
import { FrameTargets } from "./frame-targets.js";
import { RenderPrograms } from "./render-programs.js";
import { PostPrograms } from "./post-programs.js";
import { SHADOW_CONFIG } from "./shadow-config.js";
import { FLASHLIGHT_CONFIG, range } from "./lighting-config.js";
import { INSTANCING_CONFIG } from "./instancing-config.js";
import { ENVIRONMENT_CONFIG as C, ProbeUpdatePolicy, SkySettings } from "./environment-config.js";
export class EnvironmentPass {
    device;
    faces;
    enabled = true;
    updatePolicy = ProbeUpdatePolicy.interval;
    updatesThisFrame = 0;
    capturing = false;
    version = 0;
    activeProbe = 0;
    ready = false;
    globalDirty = true;
    disposed = false;
    dirty = new Uint8Array(C.positions.length);
    motionDirty = new Uint8Array(C.positions.length);
    positions = [];
    capturedPositions = [];
    nextProbe = 0;
    lastMotionUpdate = Number.NEGATIVE_INFINITY;
    diffuse = new Array(C.positions.length);
    specular = new Array(C.positions.length);
    sourceSky;
    skyCube;
    capture;
    globalDiffuse;
    globalSpecular;
    brdf;
    skyDepth;
    probeTargets;
    copy;
    skyShader;
    filterShader;
    brdfShader;
    settingsValue = new SkySettings();
    intensitiesValue = C.intensities.clone();
    uploaded = new Map();
    constructor(device, faces, programs, post) {
        this.device = device;
        this.faces = faces;
        this.copy = programs.linearCopy;
        this.skyShader = programs.sky;
        this.filterShader = post.get(C.filterShader);
        this.brdfShader = post.get(C.brdfShader);
        this.dirty.fill(1);
        for (let i = 0; i < C.positions.length; i += 1) {
            this.positions.push(C.positions[i].clone());
            this.capturedPositions.push(C.positions[i].clone());
        }
        this.copy.use();
        this.copy.setInt(C.source, 0);
        this.skyShader.use();
        this.skyShader.setInt(C.skyCube, C.skySlot);
        this.skyShader.setInt(C.depth, 0);
        this.skyShader.setInt(C.skyCloudMap, C.skyCloudSlot);
        this.filterShader.use();
        this.filterShader.setInt(C.inputCube, C.filterSlot);
    }
    static async create(content, programs, post) {
        const faces = [];
        const options = new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.srgb, true);
        for (let i = 0; i < C.faces.length; i += 1)
            faces.push(await content.loadTexture2D(C.faces[i] + INTERIOR_CONFIG.imageExtension, options));
        return new EnvironmentPass(content.graphicsDevice, faces, programs, post);
    }
    get sky() { return this.settingsValue.clone(); }
    set sky(value) { value.validate(); this.settingsValue = value.clone(); this.invalidateSky(); }
    get intensities() { return this.intensitiesValue.clone(); }
    set intensities(value) { range(value.x, 0, 16, "Diffuse IBL"); range(value.y, 0, 16, "Specular IBL"); if (value.x === this.intensitiesValue.x && value.y === this.intensitiesValue.y)
        return; this.intensitiesValue = value.clone(); this.version += 1; }
    get pending() { if (this.globalDirty || !this.ready)
        return true; for (let i = 0; i < this.dirty.length; i += 1)
        if (this.dirty[i] !== 0)
            return true; return false; }
    setProbePosition(index, value) { const previous = this.position(index); if (!Number.isFinite(value.x) || !Number.isFinite(value.y) || !Number.isFinite(value.z))
        throw new RangeError("Invalid probe position."); if (previous.x === value.x && previous.y === value.y && previous.z === value.z)
        return; this.positions[index] = value.clone(); this.dirty[index] = 1; }
    position(index) { const value = this.positions[index]; if (value === undefined)
        throw new RangeError("Unknown probe."); return value; }
    invalidate() { this.dirty.fill(1); this.motionDirty.fill(0); }
    invalidateSky() { this.globalDirty = true; this.invalidate(); }
    synchronize(scene, lights, time) {
        this.updatesThisFrame = 0;
        for (let probe = 0; probe < this.dirty.length; probe += 1) {
            let staticDirty = false, moving = false;
            for (let i = 0; scene.changed && i < scene.items.length; i += 1) {
                if (scene.changedItems[i] === 0)
                    continue;
                if (this.affects(probe, scene.previousBounds[i]) || this.affects(probe, scene.items[i].worldBounds)) {
                    if (scene.continuousItems[i] !== 0)
                        moving = true;
                    else
                        staticDirty = true;
                }
            }
            let lightChanged = lights.directionChanged;
            for (let i = 0; !lightChanged && i < lights.points.length; i += 1)
                if (lights.changedPoints[i] !== 0 && (this.affectsLight(probe, lights.previousPoints[i]) || this.affectsLight(probe, lights.points[i])))
                    lightChanged = true;
            for (let i = 0; !lightChanged && i < lights.spots.length; i += 1)
                if (i !== FLASHLIGHT_CONFIG.slot && lights.changedSpots[i] !== 0 && (this.affectsLight(probe, lights.previousSpots[i]) || this.affectsLight(probe, lights.spots[i])))
                    lightChanged = true;
            staticDirty ||= lightChanged;
            if (staticDirty)
                this.dirty[probe] = 1;
            this.motionDirty[probe] = !staticDirty && (this.motionDirty[probe] !== 0 || moving) ? 1 : 0;
        }
        if (this.updatePolicy === ProbeUpdatePolicy.interval && time - this.lastMotionUpdate >= C.probeInterval) {
            for (let offset = 0; offset < this.dirty.length; offset += 1) {
                const probe = (this.nextProbe + offset) % this.dirty.length;
                if (this.motionDirty[probe] === 0)
                    continue;
                this.dirty[probe] = 1;
                this.motionDirty[probe] = 0;
                this.lastMotionUpdate = time;
                break;
            }
        }
    }
    affects(probe, bounds) { const p = this.positions[probe], x = Math.max(bounds.min.x, Math.min(p.x, bounds.max.x)) - p.x, y = Math.max(bounds.min.y, Math.min(p.y, bounds.max.y)) - p.y, z = Math.max(bounds.min.z, Math.min(p.z, bounds.max.z)) - p.z; return x * x + y * y + z * z <= CAMERA_CONFIG.farPlane * CAMERA_CONFIG.farPlane; }
    affectsLight(probe, light) { const p = this.positions[probe], x = light.x - p.x, y = light.y - p.y, z = light.z - p.z, range = CAMERA_CONFIG.farPlane + light.w; return light.w > 0 && x * x + y * y + z * z <= range * range; }
    selectProbe(camera) { const selected = this.findProbe(camera); if (selected === this.activeProbe)
        return false; this.activeProbe = selected; this.version += 1; return true; }
    prepare(scene, shadows, quad, drawFace) {
        if (this.disposed)
            throw new Error("EnvironmentPass is disposed.");
        let selected = -1;
        for (let offset = 0; offset < this.dirty.length; offset += 1) {
            const probe = (this.nextProbe + offset) % this.dirty.length;
            if (this.dirty[probe] !== 0) {
                selected = probe;
                break;
            }
        }
        if (this.skyCube !== undefined && (!this.enabled || (!this.globalDirty && selected < 0)))
            return;
        const d = this.device, viewport = d.viewport;
        let captureStarted = false, replacementDiffuse, replacementSpecular;
        try {
            if (this.sourceSky === undefined) {
                const source = new RenderTargetCube(d, C.skySize, true, SurfaceFormat.halfVector4);
                try {
                    this.state();
                    for (let face = 0; face < 6; face += 1) {
                        this.copy.use();
                        this.faces[face].bind(0);
                        for (let mip = 0; mip < source.levelCount; mip += 1) {
                            d.setRenderTargetCube(source, face, mip);
                            quad.draw();
                        }
                        d.unbindTexture(0);
                    }
                    d.setRenderTarget(undefined);
                    this.sourceSky = source;
                }
                catch (error) {
                    source.dispose();
                    throw error;
                }
            }
            this.skyCube ??= new RenderTargetCube(d, C.skySize, false, SurfaceFormat.halfVector4);
            if (this.globalDirty) {
                this.skyDepth ??= new Texture2D(d, 1, 1, C.neutral);
                const projection = Matrix.createPerspectiveFieldOfView(Math.PI * .5, 1, CAMERA_CONFIG.nearPlane, CAMERA_CONFIG.farPlane);
                for (let face = 0; face < 6; face += 1) {
                    d.setRenderTargetCube(this.skyCube, face);
                    this.state();
                    this.bindSky(Matrix.createLookAt(Vector3.zero, SHADOW_CONFIG.faceDirections[face], SHADOW_CONFIG.faceUp[face]), projection);
                    this.skyDepth.bind(0);
                    quad.draw();
                    this.unbind();
                }
            }
            if (!this.enabled)
                return;
            if (this.brdf === undefined) {
                const lut = new RenderTarget2D(d, C.brdfSize, C.brdfSize, SurfaceFormat.halfVector2);
                try {
                    d.setRenderTarget(lut);
                    this.state();
                    this.brdfShader.use();
                    quad.draw();
                    this.brdf = lut;
                }
                catch (error) {
                    lut.dispose();
                    throw error;
                }
            }
            if (this.globalDirty) {
                replacementDiffuse = new RenderTargetCube(d, C.diffuseSize, false, SurfaceFormat.halfVector4);
                replacementSpecular = new RenderTargetCube(d, C.probeSize, true, SurfaceFormat.halfVector4);
                this.filter(this.skyCube, replacementDiffuse, true, quad);
                this.filter(this.skyCube, replacementSpecular, false, quad);
                this.unbind();
                const oldDiffuse = this.globalDiffuse, oldSpecular = this.globalSpecular;
                this.globalDiffuse = replacementDiffuse;
                this.globalSpecular = replacementSpecular;
                replacementDiffuse = replacementSpecular = undefined;
                oldDiffuse?.dispose();
                oldSpecular?.dispose();
                this.globalDirty = false;
                this.ready = true;
                this.version += 1;
            }
            if (selected < 0)
                return;
            this.capture ??= new RenderTargetCube(d, C.probeSize, false, SurfaceFormat.halfVector4);
            this.probeTargets ??= new FrameTargets(d, C.probeSize, C.probeSize);
            replacementDiffuse = new RenderTargetCube(d, C.diffuseSize, false, SurfaceFormat.halfVector4);
            replacementSpecular = new RenderTargetCube(d, C.probeSize, true, SurfaceFormat.halfVector4);
            captureStarted = true;
            shadows.beginProbeCapture(scene, quad);
            this.capturing = true;
            scene.probeCapture = true;
            const projection = Matrix.createPerspectiveFieldOfView(Math.PI * .5, 1, CAMERA_CONFIG.nearPlane, CAMERA_CONFIG.farPlane), position = this.positions[selected];
            for (let face = 0; face < 6; face += 1) {
                const view = Matrix.createLookAt(position, Vector3.add(position, SHADOW_CONFIG.faceDirections[face]), SHADOW_CONFIG.faceUp[face]);
                drawFace(this.probeTargets, view, projection, INSTANCING_CONFIG.probe + selected * 6 + face);
                this.drawSky(this.probeTargets, view, projection, quad);
                d.setRenderTargetCube(this.capture, face);
                this.state();
                this.copy.use();
                this.probeTargets.hdr.colorTexture.bind(0);
                quad.draw();
                d.unbindTexture(0);
            }
            d.setRenderTarget(undefined);
            this.filter(this.capture, replacementDiffuse, true, quad);
            this.filter(this.capture, replacementSpecular, false, quad);
            this.unbind();
            const oldDiffuse = this.diffuse[selected], oldSpecular = this.specular[selected];
            this.diffuse[selected] = replacementDiffuse;
            this.specular[selected] = replacementSpecular;
            this.capturedPositions[selected] = position.clone();
            replacementDiffuse = replacementSpecular = undefined;
            oldDiffuse?.dispose();
            oldSpecular?.dispose();
            this.dirty[selected] = 0;
            this.motionDirty[selected] = 0;
            this.nextProbe = (selected + 1) % this.dirty.length;
            this.version += 1;
            this.updatesThisFrame += 1;
        }
        finally {
            scene.probeCapture = false;
            this.capturing = false;
            this.unbind();
            d.setRenderTarget(undefined);
            replacementSpecular?.dispose();
            replacementDiffuse?.dispose();
            if (captureStarted)
                shadows.endProbeCapture();
            d.viewport = viewport;
        }
    }
    unbind() { for (let i = 0; i < C.requiredTextureSlots; i += 1)
        this.device.unbindTexture(i); }
    state() { this.device.depthStencilState = DepthStencilState.none; this.device.blendState = BlendState.opaque; this.device.rasterizerState = RasterizerState.cullNone; this.device.samplerStates.set(0, SamplerState.linearClamp); }
    filter(input, output, diffuse, quad) {
        const d = this.device;
        d.setRenderTarget(undefined);
        this.state();
        this.filterShader.use();
        this.filterShader.setInt(C.diffuseMode, diffuse ? 1 : 0);
        d.samplerStates.set(C.filterSlot, SamplerState.linearClamp);
        input.colorTexture.bind(C.filterSlot);
        try {
            for (let mip = 0; mip < output.levelCount; mip += 1) {
                this.filterShader.setFloat(C.roughness, output.levelCount === 1 ? 1 : mip / (output.levelCount - 1));
                for (let face = 0; face < 6; face += 1) {
                    d.setRenderTargetCube(output, face, mip);
                    this.filterShader.setInt(C.face, face);
                    quad.draw();
                }
            }
        }
        finally {
            d.unbindTexture(C.filterSlot);
            d.setRenderTarget(undefined);
        }
    }
    drawSky(targets, view, projection, quad) {
        this.device.setRenderTarget(targets.hdr);
        this.state();
        try {
            this.bindSky(view, projection, true);
            targets.gBuffer.get(4).colorTexture.bind(0);
            quad.draw();
        }
        finally {
            this.unbind();
        }
    }
    bindSky(view, projection, background = false) {
        const shader = this.skyShader, s = this.settingsValue;
        shader.use();
        shader.setMatrix(C.inverseViewProjection, Matrix.invert(Matrix.multiply(view, projection)));
        const camera = Matrix.invert(view);
        shader.setVector3(C.cameraPosition, new Vector3(camera.m41, camera.m42, camera.m43));
        shader.setInt(C.skyMode, !background && s.generated ? 1 : 0);
        shader.setVector4(C.skyParameters, new Vector4(background ? C.backgroundIntensity : s.intensity, s.rotation, s.lod, background ? 0 : s.horizonFog));
        shader.setVector3(C.skyZenith, s.zenith);
        shader.setVector3(C.skyHorizon, s.horizon);
        shader.setVector3(C.skyGround, s.ground);
        shader.setInt(C.cloudEnabled, 0);
        this.device.samplerStates.set(C.skySlot, SamplerState.linearClamp);
        this.sourceSky.colorTexture.bind(C.skySlot);
        // The disabled cloud branch still requires its declared WebGPU texture binding.
        this.device.samplerStates.set(C.skyCloudSlot, SamplerState.pointClamp);
        this.skyDepth.bind(C.skyCloudSlot);
    }
    bind(shader) { this.bindProbe(shader, this.activeProbe); }
    bindForSurface(shader, position) { this.bindProbe(shader, this.findProbe(position)); }
    bindProbe(shader, probe) {
        if (this.skyCube === undefined)
            throw new Error("Environment sky must be prepared before sampling.");
        const active = this.enabled && !this.capturing && this.ready, previous = this.uploaded.get(shader);
        if (previous === undefined || previous.active !== active || previous.version !== this.version || previous.probe !== probe) {
            shader.setInt(C.enabled, active ? 1 : 0);
            shader.setVector3(C.probePosition, this.capturedPositions[probe]);
            shader.setVector3(C.probeExtents, C.bounds[probe]);
            shader.setVector2(C.probeSettings, this.diffuse[probe] !== undefined ? C.options : Vector2.zero);
            shader.setFloat(C.maxMip, active ? this.globalSpecular.levelCount - 1 : 0);
            shader.setVector2(C.strength, this.intensitiesValue);
            this.uploaded.set(shader, { active, version: this.version, probe });
        }
        if (previous === undefined) {
            shader.setInt(C.diffuseMap, C.diffuseSlot);
            shader.setInt(C.specularMap, C.specularSlot);
            shader.setInt(C.brdfMap, C.brdfSlot);
            shader.setInt(C.globalDiffuseMap, C.globalDiffuseSlot);
            shader.setInt(C.globalSpecularMap, C.globalSpecularSlot);
        }
        const d = this.device;
        d.samplerStates.set(C.globalDiffuseSlot, SamplerState.linearClamp);
        d.samplerStates.set(C.globalSpecularSlot, SamplerState.linearClamp);
        d.samplerStates.set(C.diffuseSlot, SamplerState.linearClamp);
        d.samplerStates.set(C.specularSlot, SamplerState.linearClamp);
        d.samplerStates.set(C.brdfSlot, SamplerState.linearClamp);
        (active ? this.globalDiffuse : this.skyCube).colorTexture.bind(C.globalDiffuseSlot);
        (active ? this.globalSpecular : this.skyCube).colorTexture.bind(C.globalSpecularSlot);
        (active ? (this.diffuse[probe] ?? this.globalDiffuse) : this.skyCube).colorTexture.bind(C.diffuseSlot);
        (active ? (this.specular[probe] ?? this.globalSpecular) : this.skyCube).colorTexture.bind(C.specularSlot);
        (this.brdf?.colorTexture ?? this.faces[0]).bind(C.brdfSlot);
    }
    findProbe(position) {
        let selected = 0, nearest = Number.POSITIVE_INFINITY, foundContaining = false;
        for (let i = 0; i < this.positions.length; i += 1) {
            const p = this.positions[i], extent = C.bounds[i], x = position.x - p.x, y = position.y - p.y, z = position.z - p.z, contains = Math.abs(x) <= extent.x && Math.abs(y) <= extent.y && Math.abs(z) <= extent.z, distance = x * x + y * y + z * z;
            if (contains && !foundContaining || contains === foundContaining && distance < nearest) {
                nearest = distance;
                selected = i;
                foundContaining = contains;
            }
        }
        return selected;
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.sourceSky?.dispose();
        this.skyDepth?.dispose();
        this.probeTargets?.dispose();
        this.brdf?.dispose();
        for (let i = 0; i < this.diffuse.length; i += 1) {
            this.specular[i]?.dispose();
            this.diffuse[i]?.dispose();
        }
        this.globalSpecular?.dispose();
        this.globalDiffuse?.dispose();
        this.capture?.dispose();
        this.skyCube?.dispose();
        this.uploaded.clear();
        this.ready = false;
    }
}
