import { Matrix, Vector3 } from "@glooper/framework";
import { INTERIOR_COLLIDER_CONFIG as CONFIG } from "./interior-collider-config.js";
import { INTERIOR_CONFIG } from "./interior-config.js";
import * as Json from "./interior-json.js";
export class InteriorBoxCollider {
    name;
    center;
    size;
    world;
    constructor(name, center, size, world) {
        this.name = name;
        this.center = center;
        this.size = size;
        this.world = world;
    }
    clone() { return new InteriorBoxCollider(this.name, this.center.clone(), this.size.clone(), this.world.clone()); }
}
export class InteriorColliderData {
    boxes = [];
    missingMeshes = [];
    noShapeCount = 0;
    get boxCount() { return this.boxes.length; }
    get missingMeshCount() { return this.missingMeshes.length; }
    getBox(index) { const result = this.boxes[index]; if (result === undefined)
        throw new RangeError("Invalid collider index."); return result; }
    getMissingMesh(index) { const result = this.missingMeshes[index]; if (result === undefined)
        throw new RangeError("Invalid missing-mesh index."); return result; }
    addInstance(box) { this.boxes.push(box); }
    setInstance(index, box) { this.getBox(index); this.boxes[index] = box; }
    removeInstance(name) { for (let i = this.boxes.length - 1; i >= 0; i -= 1)
        if (this.boxes[i].name === name)
            this.boxes.splice(i, 1); }
    clone() {
        const result = new InteriorColliderData();
        result.noShapeCount = this.noShapeCount;
        for (let i = 0; i < this.boxes.length; i += 1)
            result.boxes.push(this.boxes[i].clone());
        for (let i = 0; i < this.missingMeshes.length; i += 1)
            result.missingMeshes.push(this.missingMeshes[i]);
        return result;
    }
    add(obj, name, roomFiles) {
        try {
            const source = obj[CONFIG.collider];
            if (source === null || source === undefined) {
                this.noShapeCount += 1;
                return;
            }
            const collider = Json.object(source, CONFIG.collider), boxValue = collider[CONFIG.box], meshValue = collider[CONFIG.mesh];
            if (boxValue == null && meshValue == null) {
                this.noShapeCount += 1;
                return;
            }
            if (CONFIG.excludedBoxNames.includes(name))
                return;
            if (boxValue != null) {
                const box = Json.object(boxValue, CONFIG.box), center = Json.vector(box[CONFIG.center]), size = Json.vector(box[CONFIG.size]);
                const transforms = Json.object(obj[CONFIG.transforms], CONFIG.transforms), scale = Json.vector(transforms[CONFIG.worldScale]);
                const rotation = Vector3.multiply(Json.vector(transforms[CONFIG.worldRotation]), CONFIG.degreesToRadians), position = Json.vector(transforms[CONFIG.worldPosition]);
                if (size.x <= 0 || size.y <= 0 || size.z <= 0 || scale.x === 0 || scale.y === 0 || scale.z === 0)
                    throw new Error("Degenerate collider size or scale.");
                position.x = -position.x;
                const world = Matrix.multiply(Matrix.multiply(Matrix.multiply(Matrix.multiply(Matrix.createScale(scale), Matrix.createRotationZ(-rotation.z)), Matrix.createRotationX(rotation.x)), Matrix.createRotationY(-rotation.y)), Matrix.createTranslation(position));
                this.boxes.push(new InteriorBoxCollider(name, center, size, world));
            }
            if (meshValue != null) {
                const mesh = Json.object(meshValue, CONFIG.mesh), content = Json.object(mesh[CONFIG.content], CONFIG.content);
                const meshName = Json.string(content[CONFIG.name], CONFIG.name), location = Json.string(content[CONFIG.location], CONFIG.location);
                let found = false;
                for (let i = 0; i < roomFiles.length; i += 1) {
                    const path = roomFiles[i].toLowerCase(), dot = path.lastIndexOf("."), extension = path.substring(dot);
                    if (extension !== INTERIOR_CONFIG.meshExtension && extension !== CONFIG.fbxExtension)
                        continue;
                    const base = path.substring(path.lastIndexOf("/") + 1, dot);
                    if (base === meshName.toLowerCase() || base === (CONFIG.objPrefix + meshName).toLowerCase()) {
                        found = true;
                        break;
                    }
                }
                // Location is diagnostic only; old external filesystem paths are never followed.
                if (!found)
                    this.missingMeshes.push(`${name}: ${location}`);
            }
        }
        catch (error) {
            throw new Error(`Invalid exported collider '${name}'.`, { cause: error });
        }
    }
}
