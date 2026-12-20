import { Vector2, Vector4 } from "@glooper/framework";
import { SHADOW_CONFIG } from "./shadow-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as C } from "../scene/interior/interior-christmas-config.js";
/** Main-view-only bulb animation and two grouped lights. Never enters shadow/probe preparation. */
export class InteriorChristmasLights {
    scene;
    lights;
    environmentLighting = C.environmentLighting;
    time = 0;
    activeMask = 0;
    materials = new Array(C.bulbMaterials.length);
    levels = new Float64Array(C.bulbMaterials.length);
    savedEmission = new Float64Array(C.bulbMaterials.length);
    savedGlow = new Float64Array(C.bulbMaterials.length);
    groupCounts = new Uint32Array(C.lightCount * C.bulbMaterials.length);
    counts = new Uint32Array(C.lightCount);
    positions = [];
    savedPoints = [];
    savedColors = [];
    savedContributions = [];
    applied = false;
    savedCount = -1;
    bulbCount = 0;
    constructor(scene, lights) {
        this.scene = scene;
        this.lights = lights;
        for (let i = 0; i < C.lightCount; i += 1) {
            this.positions.push(new Vector4(0));
            this.savedPoints.push(new Vector4(0));
            this.savedColors.push(new Vector4(0));
            this.savedContributions.push(Vector2.zero);
        }
        for (let i = 0; i < scene.materials.length; i += 1)
            for (let group = 0; group < C.bulbMaterials.length; group += 1)
                if (scene.materials[i].name === C.bulbMaterials[group])
                    this.materials[group] = scene.materials[i];
        for (let i = 0; i < scene.items.length; i += 1) {
            const item = scene.items[i], material = scene.materials[item.materialIndex];
            let group = -1;
            for (let g = 0; g < this.materials.length; g += 1)
                if (material === this.materials[g]) {
                    group = g;
                    break;
                }
            if (group < 0)
                continue;
            const b = item.worldBounds, x = (b.min.x + b.max.x) * .5, y = (b.min.y + b.max.y) * .5, z = (b.min.z + b.max.z) * .5;
            const cluster = y < C.position.y + C.height * C.lightSplitHeight ? 0 : 1, p = this.positions[cluster];
            p.x += x;
            p.y += y;
            p.z += z;
            this.counts[cluster] = this.counts[cluster] + 1;
            const index = cluster * C.bulbMaterials.length + group;
            this.groupCounts[index] = this.groupCounts[index] + 1;
            this.bulbCount += 1;
        }
        for (let i = 0; i < C.lightCount; i += 1) {
            const p = this.positions[i], count = this.counts[i];
            if (count === 0)
                continue;
            p.x /= count;
            p.y /= count;
            p.z /= count;
            p.w = C.lightRadius;
        }
    }
    get available() { return this.bulbCount > 0; }
    previewAll(seconds) {
        this.activeMask = (1 << C.bulbMaterials.length) - 1;
        this.update(seconds, true);
    }
    update(seconds, running) {
        if (!this.available || !running || !Number.isFinite(seconds) || seconds <= 0)
            return;
        this.time = (this.time + Math.min(seconds, C.animationMaxDelta)) % (C.colorStepSeconds * C.bulbMaterials.length);
    }
    beginMainView() {
        if (this.applied || !this.available)
            return;
        const addLights = this.activeMask !== 0 && this.environmentLighting && this.scene.emissiveEnabled, first = this.lights.pointCount;
        if (addLights) {
            if (first + C.lightCount > this.lights.points.length)
                throw new Error("Christmas lighting exceeds the existing point-light capacity.");
            for (let i = 0; i < SHADOW_CONFIG.shadowedPoints.length; i += 1) {
                const slot = SHADOW_CONFIG.shadowedPoints[i];
                if (slot >= first && slot < first + C.lightCount)
                    throw new Error("Christmas lights must not occupy shadow-casting slots.");
            }
        }
        this.applied = true;
        const phase = this.time / C.colorStepSeconds, current = Math.floor(phase) % C.bulbMaterials.length, next = (current + 1) % C.bulbMaterials.length;
        const mix = .5 - .5 * Math.cos(Math.PI * (phase - Math.floor(phase)));
        for (let i = 0; i < this.materials.length; i += 1) {
            const material = this.materials[i];
            const weight = i === current ? 1 - mix : i === next ? mix : 0, level = (this.activeMask & (1 << i)) !== 0 ? C.bulbIdleIntensity + (C.bulbPeakIntensity - C.bulbIdleIntensity) * weight : 0;
            this.levels[i] = level;
            if (material === undefined)
                continue;
            this.savedEmission[i] = material.emissiveIntensity;
            this.savedGlow[i] = material.glowIntensity;
            material.emissiveIntensity = level;
            material.glowIntensity = level;
        }
        if (!addLights)
            return;
        this.savedCount = first;
        for (let cluster = 0; cluster < C.lightCount; cluster += 1) {
            const slot = first + cluster, p = this.lights.points[slot], color = this.lights.colors[slot], contribution = this.lights.pointContribution[slot];
            copy4(this.savedPoints[cluster], p);
            copy4(this.savedColors[cluster], color);
            this.savedContributions[cluster].x = contribution.x;
            this.savedContributions[cluster].y = contribution.y;
            copy4(p, this.positions[cluster]);
            let red = 0, green = 0, blue = 0, energy = 0;
            for (let group = 0; group < this.materials.length; group += 1) {
                const strength = this.groupCounts[cluster * C.bulbMaterials.length + group] * this.levels[group], tint = C.bulbColors[group];
                red += tint.x * strength;
                green += tint.y * strength;
                blue += tint.z * strength;
                energy += strength;
            }
            color.x = energy > 0 ? red / energy : 0;
            color.y = energy > 0 ? green / energy : 0;
            color.z = energy > 0 ? blue / energy : 0;
            color.w = this.counts[cluster] > 0 ? C.lightIntensity * energy / this.counts[cluster] : 0;
            contribution.x = 1;
            contribution.y = 1;
        }
        this.lights.pointCount = first + C.lightCount;
        this.lights.invalidateTransientLighting();
    }
    endMainView() {
        if (!this.applied)
            return;
        for (let i = 0; i < this.materials.length; i += 1) {
            const material = this.materials[i];
            if (material === undefined)
                continue;
            material.emissiveIntensity = this.savedEmission[i];
            material.glowIntensity = this.savedGlow[i];
        }
        if (this.savedCount >= 0) {
            for (let i = 0; i < C.lightCount; i += 1) {
                const slot = this.savedCount + i;
                copy4(this.lights.points[slot], this.savedPoints[i]);
                copy4(this.lights.colors[slot], this.savedColors[i]);
                this.lights.pointContribution[slot].x = this.savedContributions[i].x;
                this.lights.pointContribution[slot].y = this.savedContributions[i].y;
            }
            this.lights.pointCount = this.savedCount;
            this.savedCount = -1;
            this.lights.invalidateTransientLighting();
        }
        this.applied = false;
    }
}
function copy4(to, from) { to.x = from.x; to.y = from.y; to.z = from.z; to.w = from.w; }
