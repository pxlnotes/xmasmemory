import { ContentManager, Matrix, ModelLoadOptions, Vector4 } from "@glooper/framework";
import { INTERIOR_CONFIG as CONFIG } from "./interior-config.js";
import { InteriorColliderData } from "./interior-collider-data.js";
import { roomLayout } from "./interior-mesh-layout.js";
import { addInteriorSwitches } from "./interior-switch-layout.js";
import * as Json from "./interior-json.js";
export class InteriorMaterial {
    room;
    name;
    values;
    constructor(room, name, values) {
        this.room = room;
        this.name = name;
        this.values = values;
    }
    get(name) { const v = this.values.get(name); return v === undefined || v.length === 0 ? undefined : v; }
    number(name, fallback) {
        const value = this.get(name);
        if (value === undefined)
            return fallback;
        const parsed = Number(value.replace(/[fF]$/, ""));
        if (!Number.isFinite(parsed))
            throw new Error(`Invalid material number: ${this.name}/${name}.`);
        return Math.fround(parsed);
    }
    texture(name) { return CONFIG.root + this.room + "/Textures/" + name; }
}
export class InteriorLight {
    id;
    positionRadius;
    color;
    constructor(id, positionRadius, color) {
        this.id = id;
        this.positionRadius = positionRadius;
        this.color = color;
    }
    clone() { return new InteriorLight(this.id, this.positionRadius.clone(), this.color.clone()); }
}
export class InteriorPart {
    mesh;
    part;
    materialIndex;
    name;
    world = Matrix.identity;
    constructor(mesh, part, materialIndex, name) {
        this.mesh = mesh;
        this.part = part;
        this.materialIndex = materialIndex;
        this.name = name;
    }
    clone() { const copy = new InteriorPart(this.mesh, this.part, this.materialIndex, this.name); copy.world = this.world.clone(); return copy; }
}
/** Legacy Interior adapter only; shared model import remains owned by Framework.Web. */
export class InteriorExport {
    parts;
    materials;
    lights;
    colliders;
    constructor(parts, materials, lights, colliders) {
        this.parts = parts;
        this.materials = materials;
        this.lights = lights;
        this.colliders = colliders;
    }
    createInstance(include = () => true) {
        const parts = [], lights = [];
        for (let i = 0; i < this.parts.length; i += 1)
            if (include(this.parts[i].name))
                parts.push(this.parts[i].clone());
        for (let i = 0; i < this.lights.length; i += 1)
            lights.push(this.lights[i].clone());
        const colliders = this.colliders.clone();
        for (let i = colliders.boxCount - 1; i >= 0; i -= 1)
            if (!include(colliders.getBox(i).name))
                colliders.removeInstance(colliders.getBox(i).name);
        return new InteriorExport(parts, this.materials, lights, colliders);
    }
    static async load(content) {
        const parts = [], materials = [], lights = [], colliders = new InteriorColliderData();
        const materialIndices = new Map();
        // Share only the file data. Each room still resolves its own texture paths.
        const materialFiles = new Map();
        for (let r = 0; r < CONFIG.rooms.length; r += 1) {
            const room = CONFIG.rooms[r], scene = CONFIG.scenes[r], root = CONFIG.root + room + "/";
            const json = Json.object(JSON.parse(await content.readText(content.resolveAssetUrl(root + scene, CONFIG.jsonExtension))), scene);
            const objects = Json.array(json[CONFIG.objects], CONFIG.objects), layout = roomLayout(room, objects);
            const file = CONFIG.modelPrefix + scene + CONFIG.meshExtension, roomFiles = [file];
            for (let i = 0; i < objects.length; i += 1) {
                colliders.add(Json.object(objects[i], CONFIG.objects), room + "/" + layout.meshes[i].name, roomFiles);
            }
            const model = await content.loadModel(root + file, new ModelLoadOptions(true, false, layout));
            for (let m = 0; m < model.meshes.length; m += 1) {
                const mesh = model.meshes[m];
                if (mesh.name.includes(CONFIG.lodSuffix))
                    continue;
                // TODO: Restore this mesh only when its approved albedo is supplied, as in the native baseline.
                if (room + "/" + mesh.name === CONFIG.hiddenBooksMesh)
                    continue;
                const group = layout.meshes[m];
                if (mesh.name !== group.name || mesh.meshParts.length !== group.materialNames.length)
                    throw new Error(`Invalid object layout: ${room}/${mesh.name}.`);
                for (let p = 0; p < mesh.meshParts.length; p += 1) {
                    const part = mesh.meshParts[p], token = part.materialName;
                    if (token !== group.materialNames[p] || part.bounds === undefined)
                        throw new Error(`Invalid mesh/material mapping: ${room}/${mesh.name}/${token}.`);
                    const material = token.slice(0, token.lastIndexOf(CONFIG.partSuffix));
                    const key = room + "/" + material;
                    let materialIndex = materialIndices.get(key);
                    if (materialIndex === undefined) {
                        materialIndex = materials.length;
                        materialIndices.set(key, materialIndex);
                        const url = content.resolveAssetUrl(CONFIG.materials + material, CONFIG.materialExtension);
                        let values = materialFiles.get(url);
                        if (values === undefined) {
                            const fields = new Map();
                            for (const line of (await content.readText(url)).split(/\r?\n/)) {
                                const colon = line.indexOf(":");
                                if (colon < 0)
                                    continue;
                                const name = line.substring(0, colon).trim();
                                if (fields.has(name))
                                    throw new Error(`Duplicate material field: ${key}/${name}.`);
                                fields.set(name, line.substring(colon + 1).trim());
                            }
                            values = fields;
                            materialFiles.set(url, values);
                        }
                        materials.push(new InteriorMaterial(room, material, values));
                    }
                    parts.push(new InteriorPart(mesh, part, materialIndex, room + "/" + mesh.name));
                }
            }
            const sourceLights = Json.array(json[CONFIG.pointLights], CONFIG.pointLights);
            for (let i = 0; i < sourceLights.length; i += 1) {
                const l = Json.object(sourceLights[i], CONFIG.pointLights), position = Json.vector(l[CONFIG.position]), color = Json.vector(l[CONFIG.color]);
                position.x = -position.x;
                let id = Json.string(Json.object(l[CONFIG.gameObject], CONFIG.gameObject)[CONFIG.id], CONFIG.id);
                if (id === CONFIG.duplicateId)
                    id = CONFIG.canonicalDuplicateId;
                const light = new InteriorLight(id, new Vector4(position.x, position.y, position.z, Json.number(l[CONFIG.radius], CONFIG.radius)), new Vector4(color.x / CONFIG.colorMaximum, color.y / CONFIG.colorMaximum, color.z / CONFIG.colorMaximum, Json.number(l[CONFIG.intensity], CONFIG.intensity)));
                let duplicate = false;
                for (let j = 0; j < lights.length; j += 1)
                    if (lights[j].id === id) {
                        if (!equal(lights[j].positionRadius, light.positionRadius) || !equal(lights[j].color, light.color))
                            throw new Error("Duplicate exported light has conflicting values.");
                        duplicate = true;
                        break;
                    }
                if (!duplicate)
                    lights.push(light);
            }
        }
        if (parts.length === 0 || lights.length !== CONFIG.lightCount)
            throw new Error("The combined interior requires geometry and six distinct lights.");
        for (let slot = 0; slot < CONFIG.shadowIds.length; slot += 1) {
            let found = -1;
            for (let i = slot; i < lights.length; i += 1)
                if (lights[i].id === CONFIG.shadowIds[slot]) {
                    found = i;
                    break;
                }
            if (found < 0)
                throw new Error(`Missing shadow light ${CONFIG.shadowIds[slot]}.`);
            const old = lights[slot];
            lights[slot] = lights[found];
            lights[found] = old;
        }
        addInteriorSwitches(parts, colliders);
        return new InteriorExport(parts, Object.freeze(materials), lights, colliders);
    }
}
function equal(a, b) { return a.x === b.x && a.y === b.y && a.z === b.z && a.w === b.w; }
