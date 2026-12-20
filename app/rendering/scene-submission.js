import { InstanceBuffer } from "@glooper/framework";
import { PbrMaterial, MaterialSurface } from "../scene/pbr-material.js";
import { InteriorDrawItem, InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { GBufferEffect } from "./g-buffer-effect.js";
import { ShadowCasterEffect } from "./shadow-caster-effect.js";
import { INSTANCING_CONFIG as CONFIG } from "./instancing-config.js";
class PassBatch {
    buffer;
    binding;
    pending;
    uploaded;
    pendingBits;
    views = [];
    count = 0;
    uploadedCount = -1;
    constructor(device, part, capacity) {
        this.pending = new Float32Array(capacity * CONFIG.floatCount);
        this.pendingBits = new Uint32Array(this.pending.buffer);
        this.uploaded = new Uint32Array(this.pending.length);
        for (let i = 0; i <= capacity; i += 1)
            this.views.push(this.pending.subarray(0, i * CONFIG.floatCount));
        this.buffer = new InstanceBuffer(device, capacity, CONFIG.stride);
        try {
            this.binding = part.createInstancedBinding(this.buffer, CONFIG.attributes);
        }
        catch (error) {
            this.buffer.dispose();
            throw error;
        }
    }
    append(world, material) {
        const p = this.pending, i = this.count++ * CONFIG.floatCount;
        p[i] = world.m11;
        p[i + 1] = world.m12;
        p[i + 2] = world.m13;
        p[i + 3] = world.m14;
        p[i + 4] = world.m21;
        p[i + 5] = world.m22;
        p[i + 6] = world.m23;
        p[i + 7] = world.m24;
        p[i + 8] = world.m31;
        p[i + 9] = world.m32;
        p[i + 10] = world.m33;
        p[i + 11] = world.m34;
        p[i + 12] = world.m41;
        p[i + 13] = world.m42;
        p[i + 14] = world.m43;
        p[i + 15] = world.m44;
        p[i + 16] = material.roughnessFactor;
        p[i + 17] = material.metallicFactor;
        p[i + 18] = material.mapping.fade;
        p[i + 19] = material.mapping.cloudReceiverStrength;
    }
    upload() {
        if (this.count === 0)
            return false;
        const length = this.count * CONFIG.floatCount;
        let changed = this.count !== this.uploadedCount;
        for (let i = 0; !changed && i < length; i += 1)
            if (this.pendingBits[i] !== this.uploaded[i])
                changed = true;
        if (!changed)
            return false;
        this.buffer.setData(this.views[this.count], this.count);
        for (let i = 0; i < length; i += 1)
            this.uploaded[i] = this.pendingBits[i];
        this.uploadedCount = this.count;
        return true;
    }
    dispose() { try {
        this.binding.dispose();
    }
    finally {
        this.buffer.dispose();
    } }
}
class Group {
    items;
    passes = [];
    constructor(items) {
        this.items = items;
    }
    dispose() { for (let i = this.passes.length - 1; i >= 0; i -= 1)
        this.passes[i].dispose(); this.passes.length = 0; }
}
/** Per-block/per-pass instance storage. Repeated frames reuse identical payloads without uploads. */
export class SceneSubmission {
    device;
    scene;
    enabled = true;
    draws = 0;
    instances = 0;
    uploads = 0;
    groups = [];
    versions;
    normals;
    signs;
    prepared = false;
    extended = true;
    constructor(device, scene) {
        this.device = device;
        this.scene = scene;
        this.versions = new Int32Array(scene.materials.length);
        this.normals = new Array(scene.materials.length);
        this.signs = new Int8Array(scene.items.length);
    }
    prepare(extended) {
        this.draws = 0;
        this.instances = 0;
        this.uploads = 0;
        if (!this.enabled)
            return;
        let rebuild = !this.prepared || this.extended !== extended;
        if (this.signs.length !== this.scene.items.length) {
            this.signs = new Int8Array(this.scene.items.length);
            rebuild = true;
        }
        for (let i = 0; i < this.versions.length; i += 1) {
            const m = this.scene.materials[i];
            rebuild = rebuild || this.versions[i] !== m.version || this.normals[i] !== m.normal;
        }
        for (let i = 0; i < this.signs.length; i += 1)
            rebuild = rebuild || this.signs[i] !== handedness(this.scene.items[i].world);
        if (!rebuild)
            return;
        const next = [];
        try {
            for (let i = 0; i < this.scene.items.length; i += 1) {
                const item = this.scene.items[i];
                if (this.scene.materials[item.materialIndex].surface === MaterialSurface.transparent)
                    continue;
                let target;
                for (let g = 0; g < next.length; g += 1)
                    if (this.compatible(item, this.scene.items[next[g].items[0]])) {
                        target = next[g];
                        break;
                    }
                if (target === undefined) {
                    target = new Group([]);
                    next.push(target);
                }
                target.items.push(i);
            }
            for (let g = 0; g < next.length; g += 1) {
                const group = next[g];
                if (group.items.length < 2)
                    continue;
                const part = this.scene.items[group.items[0]].part;
                for (let p = 0; p < CONFIG.passCount; p += 1)
                    group.passes.push(new PassBatch(this.device, part, group.items.length));
            }
        }
        catch (error) {
            for (let i = 0; i < next.length; i += 1)
                next[i].dispose();
            throw error;
        }
        this.disposeGroups();
        this.groups = next;
        for (let i = 0; i < this.versions.length; i += 1) {
            const m = this.scene.materials[i];
            this.versions[i] = m.version;
            this.normals[i] = m.normal;
        }
        for (let i = 0; i < this.signs.length; i += 1)
            this.signs[i] = handedness(this.scene.items[i].world);
        this.prepared = true;
        this.extended = extended;
    }
    compatible(a, b) {
        if (a.part !== b.part || a.emitterIndex !== b.emitterIndex || handedness(a.world) !== handedness(b.world))
            return false;
        return compatibleMaterials(this.scene.materials[a.materialIndex], this.scene.materials[b.materialIndex]);
    }
    visible(index, frustum, light, radius = 0, excludedEmitter = -1, hidden) {
        const item = this.scene.items[index];
        if ((hidden?.[index] ?? 0) !== 0 || !this.scene.isVisible(item) || excludedEmitter >= 0 && item.emitterIndex === excludedEmitter || !frustum.intersects(item.worldBounds))
            return false;
        if (light !== undefined) {
            const b = item.worldBounds;
            const x = Math.max(b.min.x, Math.min(light.x, b.max.x)) - light.x, y = Math.max(b.min.y, Math.min(light.y, b.max.y)) - light.y, z = Math.max(b.min.z, Math.min(light.z, b.max.z)) - light.z;
            if (x * x + y * y + z * z > radius * radius)
                return false;
        }
        return true;
    }
    collect(group, pass, frustum, light, radius = 0, excludedEmitter = -1, hidden) {
        if (!Number.isInteger(pass) || pass < 0 || pass >= CONFIG.passCount)
            throw new RangeError("Unknown submission pass.");
        const batch = group.passes[pass];
        if (batch === undefined)
            return undefined;
        batch.count = 0;
        for (let i = 0; i < group.items.length; i += 1) {
            const index = group.items[i];
            if (!this.visible(index, frustum, light, radius, excludedEmitter, hidden))
                continue;
            const item = this.scene.items[index];
            batch.append(item.world, this.scene.materials[item.materialIndex]);
        }
        if (batch.upload())
            this.uploads += 1;
        return batch;
    }
    drawGeometry(effect, pass, frustum, view, projection, hidden) {
        if (!this.enabled)
            return false;
        if (!this.prepared)
            throw new Error("Prepare scene submission before drawing.");
        try {
            for (let g = 0; g < this.groups.length; g += 1) {
                const group = this.groups[g], index = group.items[0], item = this.scene.items[index];
                // Separate on/off lamps must never inherit the first instance's emission scale.
                let equalEmission = true;
                const emission = this.scene.emissionScale(item);
                for (let i = 1; i < group.items.length; i += 1)
                    if (this.scene.emissionScale(this.scene.items[group.items[i]]) !== emission) {
                        equalEmission = false;
                        break;
                    }
                if (!equalEmission) {
                    for (let i = 0; i < group.items.length; i += 1) {
                        const member = group.items[i];
                        if (!this.visible(member, frustum, undefined, 0, -1, hidden))
                            continue;
                        const current = this.scene.items[member];
                        effect.instanced = false;
                        effect.begin(current.world, view, projection);
                        effect.material = this.scene.materials[current.materialIndex];
                        effect.emissionScale = this.scene.emissionScale(current);
                        current.part.draw(effect);
                        this.draws += 1;
                    }
                    continue;
                }
                const batch = this.collect(group, pass, frustum, undefined, 0, -1, hidden);
                if (batch === undefined ? !this.visible(index, frustum, undefined, 0, -1, hidden) : batch.count === 0)
                    continue;
                effect.instanced = batch !== undefined;
                effect.begin(item.world, view, projection);
                effect.material = this.scene.materials[item.materialIndex];
                effect.emissionScale = emission;
                if (batch === undefined)
                    item.part.draw(effect);
                else {
                    item.part.drawInstanced(effect, batch.binding, batch.count);
                    this.instances += batch.count;
                }
                this.draws += 1;
            }
        }
        finally {
            effect.instanced = false;
        }
        return true;
    }
    drawShadow(effect, pass, frustum, matrix, light, radius = 0, excludedEmitter = -1) {
        if (!this.enabled)
            return false;
        if (!this.prepared)
            throw new Error("Prepare scene submission before drawing.");
        try {
            for (let g = 0; g < this.groups.length; g += 1) {
                const group = this.groups[g], index = group.items[0], item = this.scene.items[index];
                const batch = this.collect(group, pass, frustum, light, radius, excludedEmitter);
                if (batch === undefined ? !this.visible(index, frustum, light, radius, excludedEmitter) : batch.count === 0)
                    continue;
                effect.instanced = batch !== undefined;
                effect.begin(item.world, matrix);
                effect.material = this.scene.materials[item.materialIndex];
                if (batch === undefined)
                    item.part.draw(effect);
                else {
                    item.part.drawInstanced(effect, batch.binding, batch.count);
                    this.instances += batch.count;
                }
                this.draws += 1;
            }
        }
        finally {
            effect.instanced = false;
        }
        return true;
    }
    disposeGroups() { for (let i = this.groups.length - 1; i >= 0; i -= 1)
        this.groups[i].dispose(); this.groups = []; }
    dispose() { this.disposeGroups(); this.prepared = false; }
}
function handedness(m) {
    const d = m.m11 * (m.m22 * m.m33 - m.m23 * m.m32) - m.m12 * (m.m21 * m.m33 - m.m23 * m.m31) + m.m13 * (m.m21 * m.m32 - m.m22 * m.m31);
    if (!Number.isFinite(d) || d === 0)
        throw new Error("Instancing requires an invertible world transform.");
    return d < 0 ? -1 : 1;
}
function compatibleMaterials(x, y) {
    if (x === y)
        return true;
    const a = x.mapping, b = y.mapping;
    return x.surface === y.surface && x.albedo === y.albedo && x.normal === y.normal && x.roughness === y.roughness && x.metallic === y.metallic && x.mask === y.mask && x.emissive === y.emissive &&
        x.tint.x === y.tint.x && x.tint.y === y.tint.y && x.tint.z === y.tint.z && x.opacity === y.opacity && x.reflectionStrength === y.reflectionStrength &&
        x.emissiveColor.x === y.emissiveColor.x && x.emissiveColor.y === y.emissiveColor.y && x.emissiveColor.z === y.emissiveColor.z && x.emissiveIntensity === y.emissiveIntensity &&
        x.glowColor.x === y.glowColor.x && x.glowColor.y === y.glowColor.y && x.glowColor.z === y.glowColor.z && x.glowIntensity === y.glowIntensity && x.glowUsesEmissionMap === y.glowUsesEmissionMap &&
        x.receiveSSR === y.receiveSSR && x.ssrWeight === y.ssrWeight && x.receiveDirectionalShadow === y.receiveDirectionalShadow &&
        x.environmentDiffuseStrength === y.environmentDiffuseStrength && x.environmentSpecularStrength === y.environmentSpecularStrength &&
        a.scale.x === b.scale.x && a.scale.y === b.scale.y && a.offset.x === b.offset.x && a.offset.y === b.offset.y && a.normalStrength === b.normalStrength &&
        a.atlasRectangle.x === b.atlasRectangle.x && a.atlasRectangle.y === b.atlasRectangle.y && a.atlasRectangle.z === b.atlasRectangle.z && a.atlasRectangle.w === b.atlasRectangle.w &&
        a.atlasRepeat.x === b.atlasRepeat.x && a.atlasRepeat.y === b.atlasRepeat.y && a.tintMaskEnabled === b.tintMaskEnabled &&
        a.maskAlpha === b.maskAlpha && a.maskAsOpacity === b.maskAsOpacity && a.invertedFade === b.invertedFade && a.triplanar === b.triplanar && a.sharpness === b.sharpness &&
        a.worldScale === b.worldScale && a.secondaryScale === b.secondaryScale && a.antiTiling === b.antiTiling && a.macroVariation === b.macroVariation && a.macroScale === b.macroScale &&
        a.orm === b.orm && a.detailHeight === b.detailHeight && a.detailStrength === b.detailStrength && a.detailScale.x === b.detailScale.x && a.detailScale.y === b.detailScale.y && a.detailOffset.x === b.detailOffset.x && a.detailOffset.y === b.detailOffset.y;
}
