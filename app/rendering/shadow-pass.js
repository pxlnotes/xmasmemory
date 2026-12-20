import { BlendState, BoundingBox, BoundingFrustum, ClearOptions, Color, ColorWriteChannels, CullMode, DepthFormat, DepthStencilState, Matrix, RasterizerState, Rectangle, RenderTarget2D, SamplerState, SurfaceFormat, Texture2D, Vector3, Vector4, Viewport } from "@glooper/framework";
import { CAMERA_CONFIG } from "../camera-config.js";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { MaterialSurface } from "../scene/pbr-material.js";
import { ShadowCasterEffect } from "./shadow-caster-effect.js";
import { SceneSubmission } from "./scene-submission.js";
import { SceneLightingState } from "./scene-lighting-state.js";
import { ShaderContent } from "./shader-content.js";
import { LIGHTING_CONFIG } from "./lighting-config.js";
import { INSTANCING_CONFIG as I } from "./instancing-config.js";
import { SHADOW_CONFIG as C, SunShadowMode, SunShadowSettings } from "./shadow-config.js";
const whiteClear = Object.freeze([new Vector4(1)]);
function channel(mask) { const state = new BlendState(); state.colorWriteChannels = mask; state.freeze(); return state; }
const writeRed = channel(ColorWriteChannels.red), writeGreen = channel(ColorWriteChannels.green);
function matrixArray(count) { const result = []; for (let i = 0; i < count; i += 1)
    result.push(Matrix.identity); return result; }
function vectorArray(count) { const result = []; for (let i = 0; i < count; i += 1)
    result.push(new Vector4(0)); return result; }
function biases(count) { const result = []; for (let i = 0; i < count; i += 1)
    result.push(Vector3.zero); return result; }
function setFilter(index, value, filter, bias) { filter[index] = new Vector4(value.filterRadius, value.softness, value.blurStrength, value.blurRadiusScale); bias[index] = new Vector3(value.normalOffset, value.biasBase, value.biasSlope); }
/** Native atlas layout/quality; only dirty light volumes are redrawn. Every live block owns its targets. */
export class ShadowPass {
    device;
    lights;
    caster;
    submission;
    extended = true;
    sunUpdates = 0;
    pointUpdates = 0;
    spotUpdates = 0;
    pointVersions = new Int32Array(C.maximumLocal);
    spotVersions = new Int32Array(C.maximumLocal);
    pointDirty = new Uint8Array(C.maximumLocal);
    spotDirty = new Uint8Array(C.maximumLocal);
    pointSlots = new Float32Array(LIGHTING_CONFIG.maximumPoint);
    spotSlots = new Float32Array(LIGHTING_CONFIG.maximumSpot);
    spotMatrices = matrixArray(C.maximumLocal);
    cascadeMatrices = matrixArray(2);
    cascadeRects = vectorArray(3);
    pointFilter = vectorArray(C.maximumLocal);
    pointBias = biases(C.maximumLocal);
    spotFilter = vectorArray(C.maximumLocal);
    spotBias = biases(C.maximumLocal);
    uploaded = new Map();
    uniformVersion = 0;
    sunVersion = -1;
    sun;
    spots;
    pointAtlas;
    cascadeSun;
    raster = RasterizerState.cullNone;
    tileRaster = new RasterizerState();
    frustum = new BoundingFrustum(Matrix.identity);
    sunMatrix = Matrix.identity;
    viewDepth = new Vector4(0);
    lastView = Matrix.identity;
    lastProjection = Matrix.identity;
    ready = false;
    sunReady = false;
    capture = false;
    lastCascade = false;
    lastDirection = false;
    enabledValue = true;
    modeValue = C.defaultMode;
    settingsValue = new SunShadowSettings();
    refreshValue = 1;
    frame = 0;
    refreshRequested = false;
    disposed = false;
    corners = [];
    neutral;
    constructor(device, lights, caster) {
        this.device = device;
        this.lights = lights;
        this.caster = caster;
        this.pointVersions.fill(-1);
        this.spotVersions.fill(-1);
        this.pointDirty.fill(1);
        this.spotDirty.fill(1);
        this.pointSlots.fill(-1);
        this.spotSlots.fill(-1);
        this.tileRaster.cullMode = CullMode.none;
        this.tileRaster.scissorTestEnable = true;
        for (let i = 0; i < 8; i += 1)
            this.corners.push(Vector3.zero);
        for (let i = 0; i < C.maximumLocal; i += 1) {
            setFilter(i, C.pointSettings[i] ?? C.defaultPoint, this.pointFilter, this.pointBias);
            setFilter(i, C.defaultSpot, this.spotFilter, this.spotBias);
        }
        this.neutral = new Texture2D(device, 1, 1, C.neutral);
    }
    static async create(device, source, lights) {
        const caster = await ShadowCasterEffect.create(source);
        try {
            return new ShadowPass(device, lights, caster);
        }
        catch (error) {
            caster.dispose();
            throw error;
        }
    }
    get enabled() { return this.enabledValue; }
    set enabled(value) { if (value !== this.enabledValue) {
        this.enabledValue = value;
        this.uniformVersion += 1;
    } }
    get mode() { return this.modeValue; }
    set mode(value) { if (!Number.isInteger(value) || value < SunShadowMode.standard || value > SunShadowMode.cascadeVsm)
        throw new RangeError("Unknown sun shadow mode."); if (value !== this.modeValue) {
        this.modeValue = value;
        this.sunReady = false;
        this.uniformVersion += 1;
    } }
    get vsmEnabled() { return false; }
    get settings() { return this.settingsValue.clone(); }
    set settings(value) { value.validate(); this.settingsValue = value.clone(); this.sunReady = false; this.uniformVersion += 1; }
    get refreshInterval() { return this.refreshValue; }
    set refreshInterval(value) { if (!C.refreshIntervals.includes(value))
        throw new RangeError("Unsupported shadow refresh interval."); this.refreshValue = value; }
    get cascadeActive() { return this.lights.directionCount > 0 && this.extended && !this.capture && (this.modeValue === SunShadowMode.cascade || this.modeValue === SunShadowMode.cascadeVsm); }
    get sunTarget() { return (this.cascadeActive ? this.cascadeSun : this.sun); }
    requestRefresh() { this.refreshRequested = true; }
    invalidate() { this.ready = false; this.sunReady = false; this.pointDirty.fill(1); this.spotDirty.fill(1); this.uniformVersion += 1; }
    synchronize(scene) {
        this.sunUpdates = 0;
        this.pointUpdates = 0;
        this.spotUpdates = 0;
        this.frame += 1;
        if (this.refreshRequested && this.frame % this.refreshValue === 0) {
            this.invalidate();
            this.refreshRequested = false;
        }
        if (this.sunVersion !== this.lights.sunVersion) {
            this.sunVersion = this.lights.sunVersion;
            this.sunReady = false;
        }
        if (scene.changed)
            this.sunReady = false;
        for (let slot = 0; slot < C.shadowedPoints.length; slot += 1) {
            const index = C.shadowedPoints[slot], active = index < this.lights.pointCount && this.lights.colors[index].w > 0 ? slot : -1;
            if (this.pointSlots[index] !== active) {
                this.pointSlots[index] = active;
                this.uniformVersion += 1;
            }
            if (this.pointVersions[slot] !== this.lights.pointShadowVersions[index]) {
                this.pointVersions[slot] = this.lights.pointShadowVersions[index];
                this.pointDirty[slot] = 1;
            }
            for (let i = 0; scene.changed && i < scene.items.length; i += 1)
                if (scene.changedItems[i] !== 0 && (intersects(scene.previousBounds[i], this.lights.points[index]) || intersects(scene.items[i].worldBounds, this.lights.points[index])))
                    this.pointDirty[slot] = 1;
            if (this.pointDirty[slot] !== 0)
                this.ready = false;
        }
        for (let slot = 0; slot < C.shadowedSpots.length; slot += 1) {
            const index = C.shadowedSpots[slot], active = index < this.lights.spotCount && this.lights.spotColors[index].w > 0 ? slot : -1;
            if (this.spotSlots[index] !== active) {
                this.spotSlots[index] = active;
                this.spotDirty[slot] = 1;
                this.uniformVersion += 1;
            }
            if (this.spotVersions[slot] !== this.lights.spotShadowVersions[index]) {
                this.spotVersions[slot] = this.lights.spotShadowVersions[index];
                this.spotDirty[slot] = 1;
            }
            this.frustum.matrix = this.spotMatrices[slot];
            for (let i = 0; scene.changed && i < scene.items.length; i += 1)
                if (scene.changedItems[i] !== 0 && ((this.frustum.intersects(scene.previousBounds[i]) && intersects(scene.previousBounds[i], this.lights.spots[index])) || (this.frustum.intersects(scene.items[i].worldBounds) && intersects(scene.items[i].worldBounds, this.lights.spots[index]))))
                    this.spotDirty[slot] = 1;
            if (this.spotDirty[slot] !== 0)
                this.ready = false;
        }
    }
    beginProbeCapture(scene, quad) { if (this.cascadeActive)
        this.sunReady = false; this.capture = true; this.draw(scene, quad, Matrix.identity, Matrix.identity); }
    endProbeCapture() { this.capture = false; if (this.cascadeActive) {
        this.sunReady = false;
        this.uniformVersion += 1;
    } }
    create(width, height, depth) { return new RenderTarget2D(this.device, width, height, SurfaceFormat.rg32Float, depth); }
    ensureTargets() {
        if (this.disposed)
            throw new Error("ShadowPass is disposed.");
        const directional = this.lights.directionCount > 0;
        // The Interior starts without sun; switching on a direction later must grow the neutral target.
        if (this.sun !== undefined && this.lastDirection !== directional) {
            this.sun.dispose();
            this.sun = undefined;
            this.sunReady = false;
        }
        this.lastDirection = directional;
        try {
            this.sun ??= this.create(directional ? C.directionSize : 1, directional ? C.directionSize : 1, DepthFormat.depth24);
            if (this.cascadeActive)
                this.cascadeSun ??= this.create(C.sunAtlasWidth, C.sunAtlasHeight, DepthFormat.depth24);
            if (C.shadowedPoints.length > 0)
                this.pointAtlas ??= this.create(C.pointAtlasWidth, C.shadowedPoints.length <= 2 ? C.pointAtlasShortHeight : C.pointAtlasTallHeight, DepthFormat.depth24);
            for (let i = 0; this.spots === undefined && i < C.shadowedSpots.length; i += 1) {
                const index = C.shadowedSpots[i];
                if (index < this.lights.spotCount && this.lights.spotColors[index].w > 0)
                    this.spots = this.create(C.spotSize * 2, C.spotSize * 2, DepthFormat.depth24);
            }
        }
        catch (error) {
            this.dispose();
            throw error;
        }
    }
    draw(scene, _quad, view, projection) {
        const cascade = this.cascadeActive;
        if (this.lastCascade !== cascade || (cascade && (!equalMatrix(this.lastView, view) || !equalMatrix(this.lastProjection, projection))))
            this.sunReady = false;
        if (this.lastCascade !== cascade)
            this.uniformVersion += 1;
        this.lastCascade = cascade;
        this.lastView = view.clone();
        this.lastProjection = projection.clone();
        if (!this.enabled)
            return;
        if (this.ready && this.sunReady)
            return;
        this.ensureTargets();
        const device = this.device, viewport = device.viewport;
        try {
            if (this.lights.directionCount === 0 && !this.sunReady) {
                device.setRenderTarget(this.sun);
                device.clearRenderTargets(whiteClear, true, C.clearDepth);
                this.sunMatrix = Matrix.identity;
                this.sunReady = true;
                this.uniformVersion += 1;
            }
            if (!this.sunReady) {
                if (cascade)
                    this.drawCascades(scene, view, projection);
                else
                    this.drawSun(scene);
                this.sunReady = true;
                this.uniformVersion += 1;
                this.sunUpdates += 1;
            }
            if (this.ready)
                return;
            for (let slot = 0; slot < C.shadowedPoints.length; slot += 1) {
                const index = C.shadowedPoints[slot];
                if (this.pointDirty[slot] === 0)
                    continue;
                if (index >= this.lights.pointCount || this.lights.colors[index].w <= 0) {
                    this.pointDirty[slot] = 0;
                    continue;
                }
                const rect = C.atlasRects[slot], light = this.lights.points[index], position = new Vector3(light.x, light.y, light.z), projection = Matrix.createPerspectiveFieldOfView(Math.PI * .5, 1, C.near, light.w), size = C.pointSizes[slot];
                for (let face = 0; face < 6; face += 1) {
                    const matrix = Matrix.multiply(Matrix.createLookAt(position, Vector3.add(position, C.faceDirections[face]), C.faceUp[face]), projection);
                    this.renderTile(scene, this.pointAtlas, new Rectangle(rect.x + (face % 3) * size, rect.y + Math.floor(face / 3) * size, size, size), matrix, position, light.w, slot, slot, I.point + slot * 6 + face);
                }
                this.pointDirty[slot] = 0;
                this.pointUpdates += 1;
                this.uniformVersion += 1;
            }
            for (let slot = 0; slot < C.shadowedSpots.length; slot += 1) {
                if (this.spotDirty[slot] === 0)
                    continue;
                const index = C.shadowedSpots[slot];
                if (index >= this.lights.spotCount || this.lights.spotColors[index].w <= 0) {
                    this.spotDirty[slot] = 0;
                    continue;
                }
                const light = this.lights.spotDescriptions[index], up = Math.abs(Vector3.dot(light.direction, Vector3.up)) > C.spotVerticalThreshold ? Vector3.unitZ : Vector3.up;
                const matrix = Matrix.multiply(Matrix.createLookAt(light.position, Vector3.add(light.position, light.direction), up), Matrix.createPerspectiveFieldOfView(light.outerAngle * 2, 1, C.near, light.radius));
                this.spotMatrices[slot] = matrix;
                this.renderTile(scene, this.spots, new Rectangle((slot % 2) * C.spotSize, Math.floor(slot / 2) * C.spotSize, C.spotSize, C.spotSize), matrix, light.position, light.radius, -1, -1, I.spot + slot);
                this.spotDirty[slot] = 0;
                this.spotUpdates += 1;
                this.uniformVersion += 1;
            }
            this.ready = true;
        }
        finally {
            device.setRenderTarget(undefined);
            device.viewport = viewport;
            device.unbindTexture(0);
            device.blendState = BlendState.opaque;
            device.depthStencilState = DepthStencilState.default;
            device.rasterizerState = RasterizerState.cullNone;
        }
    }
    drawSun(scene) {
        const bounds = scene.worldBounds, center = bounds.center, radius = bounds.size.length() * .5 + C.boundsPadding;
        const eye = Vector3.subtract(center, Vector3.multiply(this.lights.directions[0], radius + C.boundsPadding)), view = Matrix.createLookAt(eye, center, Vector3.up), lightBounds = BoundingBox.transform(bounds, view), padding = C.projectionPadding;
        const projection = Matrix.createOrthographicOffCenter(lightBounds.min.x - padding, lightBounds.max.x + padding, lightBounds.min.y - padding, lightBounds.max.y + padding, Math.max(C.near, -lightBounds.max.z - padding), -lightBounds.min.z + padding);
        this.sunMatrix = Matrix.multiply(view, projection);
        const tile = new Rectangle(0, 0, C.directionSize, C.directionSize);
        this.renderTile(scene, this.sunTarget, tile, this.sunMatrix, undefined, 0, -1, -1, this.capture ? I.probeSun : I.sun);
        for (let i = 0; i < this.cascadeRects.length; i += 1)
            this.cascadeRects[i] = new Vector4(0, 0, 1, 1);
    }
    drawCascades(scene, view, projection) {
        const camera = Matrix.invert(view);
        this.viewDepth = new Vector4(-view.m13, -view.m23, -view.m33, -view.m43);
        const distance = scene.worldBounds.center.length() + scene.worldBounds.size.length() + C.boundsPadding, lightView = Matrix.createLookAt(Vector3.multiply(this.lights.directions[0], -distance), Vector3.zero, Vector3.up), bounds = BoundingBox.transform(scene.worldBounds, lightView), s = this.settingsValue;
        let near = CAMERA_CONFIG.nearPlane;
        for (let cascade = 0; cascade < 3; cascade += 1) {
            const far = cascade === 0 ? s.splits.x : cascade === 1 ? s.splits.y : s.splits.z, start = cascade === 0 ? near : near - (near - (cascade === 1 ? CAMERA_CONFIG.nearPlane : s.splits.x)) * s.transition;
            let x = 0, y = 0, z = 0;
            for (let i = 0; i < 8; i += 1) {
                const d = i < 4 ? start : far, point = Vector3.transform(new Vector3(((i & 1) === 0 ? -1 : 1) * d / projection.m11, ((i & 2) === 0 ? -1 : 1) * d / projection.m22, -d), camera);
                this.corners[i] = point;
                x += point.x;
                y += point.y;
                z += point.z;
            }
            const center = new Vector3(x / 8, y / 8, z / 8);
            let radius = 0;
            for (let i = 0; i < 8; i += 1)
                radius = Math.max(radius, Vector3.subtract(this.corners[i], center).length());
            radius = Math.ceil(radius * C.radiusQuantization) / C.radiusQuantization;
            const tile = C.cascadeTiles[cascade];
            radius *= tile.width / (tile.width - 2);
            const lightCenter = Vector3.transform(center, lightView), texel = radius * 2 / tile.width;
            lightCenter.x = Math.round(lightCenter.x / texel) * texel;
            lightCenter.y = Math.round(lightCenter.y / texel) * texel;
            const padding = C.projectionPadding, ortho = Matrix.createOrthographicOffCenter(lightCenter.x - radius, lightCenter.x + radius, lightCenter.y - radius, lightCenter.y + radius, Math.max(C.near, -bounds.max.z - padding), -bounds.min.z + padding), matrix = Matrix.multiply(lightView, ortho);
            if (cascade === 0)
                this.sunMatrix = matrix;
            else
                this.cascadeMatrices[cascade - 1] = matrix;
            // Shader UV and attachment rows are top-down; viewport remains the Framework's bottom-up convention.
            this.cascadeRects[cascade] = new Vector4(tile.x / C.sunAtlasWidth, tile.y / C.sunAtlasHeight, tile.width / C.sunAtlasWidth, tile.height / C.sunAtlasHeight);
            this.renderTile(scene, this.cascadeSun, tile, matrix, undefined, 0, -1, -1, I.sun + cascade);
            near = far;
        }
    }
    renderTile(scene, target, tile, matrix, light, radius, pointSlot, excludedEmitter, pass) {
        const d = this.device;
        d.setRenderTarget(target);
        d.blendState = pointSlot < 0 ? BlendState.opaque : pointSlot === 0 ? writeRed : writeGreen;
        d.depthStencilState = DepthStencilState.default;
        d.rasterizerState = this.raster;
        if (pointSlot < 0)
            d.clearRenderTargets(whiteClear, true, C.clearDepth, tile);
        else {
            const scissor = d.scissorRectangle;
            try {
                d.rasterizerState = this.tileRaster;
                d.scissorRectangle = tile;
                d.clear(ClearOptions.target | ClearOptions.depthBuffer, Color.white, C.clearDepth, 0);
            }
            finally {
                d.scissorRectangle = scissor;
                d.rasterizerState = this.raster;
            }
        }
        this.caster.depthOnly = pointSlot >= 0;
        this.caster.extended = this.extended;
        d.viewport = new Viewport(tile.x, target.height - tile.bottom, tile.width, tile.height);
        d.samplerStates.set(0, SamplerState.linearWrap);
        this.frustum.matrix = matrix;
        try {
            if (this.submission?.drawShadow(this.caster, pass, this.frustum, matrix, light, radius, excludedEmitter))
                return;
            for (let i = 0; i < scene.items.length; i += 1) {
                const item = scene.items[i];
                if (excludedEmitter >= 0 && item.emitterIndex === excludedEmitter || !scene.isVisible(item) || !this.frustum.intersects(item.worldBounds))
                    continue;
                if (light !== undefined && !intersects(item.worldBounds, new Vector4(light.x, light.y, light.z, radius)))
                    continue;
                const material = scene.materials[item.materialIndex];
                if (material.surface === MaterialSurface.transparent)
                    continue;
                this.caster.begin(item.world, matrix);
                this.caster.material = material;
                item.part.draw(this.caster);
            }
        }
        finally {
            d.unbindTexture(0);
        }
    }
    bind(shader) {
        const upload = this.uploaded.get(shader) !== this.uniformVersion;
        if (upload) {
            shader.setInt(C.enabled, this.enabled ? 1 : 0);
            shader.setInt(C.vsmEnabled, this.vsmEnabled ? 1 : 0);
            shader.setInt(C.cloudEnabled, 0);
        }
        // V1 bindings remain complete when an effect is disabled. Forward's slot 10 is emission,
        // so the neutral cloud receiver belongs only to programs declaring that resource.
        if (shader.tryGetParameterInfo(C.cloudReceiverMap) !== undefined) {
            shader.setInt(C.cloudReceiverMap, C.cloudReceiverSlot);
            this.device.samplerStates.set(C.cloudReceiverSlot, SamplerState.pointClamp);
            this.neutral.bind(C.cloudReceiverSlot);
        }
        if (!this.enabled) {
            shader.setInt(C.sunMap, C.directionSlot);
            shader.setInt(C.pointAtlas, C.pointSlot);
            shader.setInt(C.spotMap, C.spotSlot);
            this.neutral.bind(C.directionSlot);
            this.neutral.bind(C.pointSlot);
            this.neutral.bind(C.spotSlot);
            this.uploaded.set(shader, this.uniformVersion);
            return;
        }
        if (!this.ready || !this.sunReady)
            throw new Error("Shadow maps must be rendered before sampling.");
        if (upload) {
            const s = this.settingsValue;
            shader.setMatrix(C.sunMatrix, this.sunMatrix);
            shader.setInt(C.cascadeMode, this.cascadeActive ? 1 : 0);
            shader.setMatrixArray(C.cascadeMatrices, this.cascadeMatrices);
            shader.setVector4Array(C.cascadeRects, this.cascadeRects);
            shader.setVector4(C.cascadeSplits, new Vector4(s.splits.x, s.splits.y, s.splits.z, s.transition));
            shader.setVector4(C.cascadeViewDepth, this.viewDepth);
            shader.setVector3(C.cascadeFilterScale, s.cascadeFilterScale);
            shader.setVector3(C.cascadeBiasScale, s.cascadeBiasScale);
            shader.setFloat(C.pointNear, C.near);
            shader.setMatrixArray(C.spotMatrices, this.spotMatrices);
            shader.setFloatArray(C.pointSlots, this.pointSlots);
            shader.setFloatArray(C.spotSlots, this.spotSlots);
            shader.setVector4(C.biasSettings, s.bias);
            shader.setVector4(C.vsmSettings, s.vsm);
            shader.setVector4(C.sunFilterUniform, s.filter);
            shader.setVector4Array(C.pointFilter, this.pointFilter);
            shader.setVector3Array(C.pointBias, this.pointBias);
            shader.setVector4Array(C.spotFilter, this.spotFilter);
            shader.setVector3Array(C.spotBias, this.spotBias);
            shader.setVector4(C.pointTexel, new Vector4(1 / C.pointSizes[0], 1 / C.pointSizes[1], 1 / C.pointSizes[2], 1 / C.pointSizes[3]));
            shader.setInt(C.sunMap, C.directionSlot);
            shader.setInt(C.pointAtlas, C.pointSlot);
            shader.setVector4Array(C.pointRects, C.atlasRects);
            shader.setInt(C.spotMap, C.spotSlot);
            this.uploaded.set(shader, this.uniformVersion);
        }
        this.device.samplerStates.set(C.directionSlot, SamplerState.pointClamp);
        this.sunTarget.colorTexture.bind(C.directionSlot);
        this.device.samplerStates.set(C.pointSlot, SamplerState.pointClamp);
        (this.pointAtlas ?? this.sun).colorTexture.bind(C.pointSlot);
        this.device.samplerStates.set(C.spotSlot, SamplerState.pointClamp);
        (this.spots ?? this.sun).colorTexture.bind(C.spotSlot);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.caster.dispose();
        this.cascadeSun?.dispose();
        this.pointAtlas?.dispose();
        this.spots?.dispose();
        this.sun?.dispose();
        this.neutral.dispose();
        this.uploaded.clear();
        this.ready = false;
        this.sunReady = false;
    }
}
function intersects(box, light) { const x = Math.max(box.min.x, Math.min(light.x, box.max.x)) - light.x, y = Math.max(box.min.y, Math.min(light.y, box.max.y)) - light.y, z = Math.max(box.min.z, Math.min(light.z, box.max.z)) - light.z; return light.w > 0 && x * x + y * y + z * z <= light.w * light.w; }
function equalMatrix(a, b) { return a.m11 === b.m11 && a.m12 === b.m12 && a.m13 === b.m13 && a.m14 === b.m14 && a.m21 === b.m21 && a.m22 === b.m22 && a.m23 === b.m23 && a.m24 === b.m24 && a.m31 === b.m31 && a.m32 === b.m32 && a.m33 === b.m33 && a.m34 === b.m34 && a.m41 === b.m41 && a.m42 === b.m42 && a.m43 === b.m43 && a.m44 === b.m44; }
