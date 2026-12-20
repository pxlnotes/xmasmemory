import { BoundingBox, Matrix } from "@glooper/framework";
import { PbrMaterial } from "../pbr-material.js";
import { InteriorExport } from "./interior-export.js";
import { INTERIOR_CONFIG } from "./interior-config.js";
export class InteriorDrawItem {
    part;
    materialIndex;
    interiorIndex;
    localBounds;
    emitterIndex;
    hidden = false;
    world;
    worldBounds;
    constructor(part, materialIndex, interiorIndex, localBounds, world, emitterIndex) {
        this.part = part;
        this.materialIndex = materialIndex;
        this.interiorIndex = interiorIndex;
        this.localBounds = localBounds;
        this.emitterIndex = emitterIndex;
        this.world = world.clone();
        this.worldBounds = BoundingBox.transform(localBounds, world);
    }
}
/** Mutable block-owned render state; no copies of immutable GPU geometry or source images. */
export class InteriorRenderScene {
    interior;
    items = [];
    materials = [];
    changedItems;
    continuousItems;
    previousBounds = [];
    emission;
    transientEmission;
    probeCapture = false;
    emissiveValue = true;
    version = 0;
    emissionVersion = 0;
    hasStaticChanges = true;
    changed = true;
    worldBounds;
    itemByInteriorIndex;
    emissionDirty;
    geometryDirty;
    rigidItems;
    materialVersions;
    constructor(interior, materials) {
        this.interior = interior;
        if (interior.parts.length === 0)
            throw new Error("An Interior render block needs geometry.");
        for (let i = 0; i < materials.length; i += 1)
            this.materials.push(materials[i].clone());
        const count = interior.parts.length;
        this.changedItems = new Uint8Array(count);
        this.continuousItems = new Uint8Array(count);
        this.emission = new Float32Array(count);
        this.emission.fill(1);
        this.itemByInteriorIndex = new Int32Array(count);
        this.emissionDirty = new Uint8Array(count);
        this.geometryDirty = new Uint8Array(count);
        this.rigidItems = new Uint8Array(count);
        this.materialVersions = new Int32Array(materials.length);
        this.materialVersions.fill(-1);
        for (let i = 0; i < count; i += 1) {
            const p = interior.parts[i], bounds = p.part.bounds;
            if (bounds === undefined)
                throw new Error(`Missing Interior bounds: ${p.name}.`);
            let emitter = -1;
            for (let j = 0; j < INTERIOR_CONFIG.shadowEmitterMeshes.length; j += 1)
                if (p.mesh.name === INTERIOR_CONFIG.shadowEmitterMeshes[j]) {
                    emitter = j;
                    break;
                }
            this.items.push(new InteriorDrawItem(p.part, p.materialIndex, i, bounds, p.world, emitter));
        }
        this.items.sort((a, b) => a.materialIndex - b.materialIndex);
        let bounds = this.items[0].worldBounds;
        for (let i = 0; i < count; i += 1) {
            const item = this.items[i];
            this.itemByInteriorIndex[item.interiorIndex] = i;
            this.previousBounds.push(item.worldBounds);
            bounds = BoundingBox.createMerged(bounds, item.worldBounds);
        }
        this.worldBounds = bounds;
        this.geometryDirty.fill(1);
    }
    itemIndex(interiorIndex) { const value = this.itemByInteriorIndex[interiorIndex]; if (value === undefined)
        throw new RangeError("Unknown Interior item."); return value; }
    get emissiveEnabled() { return this.emissiveValue; }
    set emissiveEnabled(value) { if (value === this.emissiveValue)
        return; this.emissiveValue = value; this.emissionDirty.fill(1); this.emissionVersion += 1; }
    isVisible(item) { return !item.hidden; }
    emissionScale(item) {
        if (!this.emissiveEnabled)
            return 0;
        return this.emission[item.interiorIndex] * (this.probeCapture ? 1 : (this.transientEmission?.[item.interiorIndex] ?? 1));
    }
    setEmission(interiorIndex, enabled) {
        this.itemIndex(interiorIndex);
        const value = enabled ? 1 : 0;
        if (this.emission[interiorIndex] === value)
            return;
        this.emission[interiorIndex] = value;
        this.emissionDirty[interiorIndex] = 1;
        this.emissionVersion += 1;
    }
    setWorld(index, world, continuous = false) {
        const item = this.items[index];
        if (item === undefined)
            throw new RangeError("Unknown render item.");
        if (item.world.equals(world))
            return;
        Matrix.invert(world);
        const bounds = BoundingBox.transform(item.localBounds, world);
        if (this.changedItems[index] === 0)
            this.previousBounds[index] = item.worldBounds;
        item.world = world.clone();
        item.worldBounds = bounds;
        this.interior.parts[item.interiorIndex].world = world.clone();
        this.changedItems[index] = 1;
        this.continuousItems[index] = continuous ? 1 : 0;
        if (!continuous)
            this.geometryDirty[index] = 1;
    }
    setHidden(index, hidden) {
        const item = this.items[index];
        if (item === undefined)
            throw new RangeError("Unknown render item.");
        if (item.hidden === hidden)
            return;
        item.hidden = hidden;
        this.geometryDirty[index] = 1;
    }
    registerRigidItem(index) { if (this.items[index] === undefined)
        throw new RangeError("Unknown rigid item."); this.rigidItems[index] = 1; }
    appendInteriorParts(firstPart, delta) {
        if (firstPart !== this.items.length || firstPart >= this.interior.parts.length)
            throw new Error("Invalid transferred part range.");
        const count = this.interior.parts.length;
        this.changedItems = growBytes(this.changedItems, count);
        this.continuousItems = growBytes(this.continuousItems, count);
        this.geometryDirty = growBytes(this.geometryDirty, count);
        this.rigidItems = growBytes(this.rigidItems, count);
        this.emissionDirty = growBytes(this.emissionDirty, count);
        const emission = new Float32Array(count);
        emission.set(this.emission);
        this.emission = emission;
        const mapping = new Int32Array(count);
        mapping.set(this.itemByInteriorIndex);
        this.itemByInteriorIndex = mapping;
        if (this.transientEmission !== undefined) {
            const transient = new Float32Array(count);
            transient.fill(1);
            transient.set(this.transientEmission);
            this.transientEmission = transient;
        }
        for (let p = firstPart; p < count; p += 1) {
            const part = this.interior.parts[p], bounds = part.part.bounds;
            if (bounds === undefined)
                throw new Error("Transferred mesh needs bounds.");
            const world = Matrix.multiply(part.world, delta);
            part.world = world.clone();
            const item = new InteriorDrawItem(part.part, part.materialIndex, p, bounds, world, -1), index = this.items.length;
            this.items.push(item);
            this.itemByInteriorIndex[p] = index;
            this.previousBounds.push(item.worldBounds);
            this.geometryDirty[index] = 1;
            this.rigidItems[index] = 1;
            this.emission[p] = 0;
        }
        this.version += 1;
    }
    markGeometrySettled(index) { if (this.items[index] === undefined)
        throw new RangeError("Unknown settled item."); this.geometryDirty[index] = 1; }
    /** Called after updates and before every camera/probe/shadow pass; endFrame preserves dirty flags until all consumers finish. */
    snapshotChanges() {
        this.changed = false;
        this.hasStaticChanges = false;
        let bounds = this.items[0].worldBounds;
        for (let i = 0; i < this.items.length; i += 1) {
            const item = this.items[i], material = this.materials[item.materialIndex];
            const staticChange = this.geometryDirty[i] !== 0 || this.emissionDirty[item.interiorIndex] !== 0 || this.materialVersions[item.materialIndex] !== material.version;
            if (staticChange) {
                this.changedItems[i] = 1;
                this.continuousItems[i] = 0;
                this.hasStaticChanges = true;
            }
            this.changed = this.changed || this.changedItems[i] !== 0;
            bounds = BoundingBox.createMerged(bounds, item.worldBounds);
        }
        for (let i = 0; i < this.materials.length; i += 1)
            this.materialVersions[i] = this.materials[i].version;
        this.worldBounds = bounds;
        if (this.changed)
            this.version += 1;
        return this.changed;
    }
    endFrame() {
        for (let i = 0; i < this.items.length; i += 1)
            this.previousBounds[i] = this.items[i].worldBounds;
        this.changedItems.fill(0);
        this.continuousItems.fill(0);
        this.geometryDirty.fill(0);
        this.emissionDirty.fill(0);
    }
}
function growBytes(source, count) { const result = new Uint8Array(count); result.set(source); return result; }
