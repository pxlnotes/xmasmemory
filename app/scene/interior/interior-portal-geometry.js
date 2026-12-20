import { BoundingBox, ContentManager, Matrix, ModelLoadOptions, Vector3 } from "@glooper/framework";
import { InteriorExport, InteriorPart } from "./interior-export.js";
import { InteriorBoxCollider, InteriorColliderData } from "./interior-collider-data.js";
import { INTERIOR_PORTAL_CONFIG as CONFIG, toNeighbour } from "./interior-portal-config.js";
/** Instance assembly, not destructive editing of the original exported geometry. */
export async function preparePortalGeometry(content, scene) {
    const floors = await content.loadModel(CONFIG.seamFloors, new ModelLoadOptions(true, false, CONFIG.floorLayout)), offset = Matrix.createTranslation(toNeighbour(0));
    if (floors.meshes.length !== CONFIG.floorNames.length)
        throw new Error("Invalid canonical portal floor content.");
    const parts = [], occurrences = new Int32Array(CONFIG.doorParts);
    let frameOrdinal = 0;
    for (let i = 0; i < scene.parts.length; i += 1) {
        let part = scene.parts[i];
        if (part.name === CONFIG.externalFloor)
            continue;
        if (part.name === CONFIG.roomFrame) {
            const frame = findPart(scene, CONFIG.corridorFrame, frameOrdinal++);
            part = new InteriorPart(frame.mesh, frame.part, frame.materialIndex, part.name);
            part.world = Matrix.multiply(frame.world, offset);
        }
        for (let floor = 0; floor < CONFIG.floorNames.length; floor += 1)
            if (part.name === CONFIG.floorNames[floor]) {
                const mesh = floors.meshes[floor];
                part = new InteriorPart(mesh, mesh.meshParts[0], part.materialIndex, part.name);
            }
        let replacement = -1;
        for (let p = 0; p < occurrences.length; p += 1)
            if (part.name === CONFIG.doorNames[p + CONFIG.doorParts])
                replacement = p;
        if (replacement >= 0) {
            const source = findPart(scene, CONFIG.doorNames[replacement], occurrences[replacement]);
            occurrences[replacement] = occurrences[replacement] + 1;
            const copy = new InteriorPart(source.mesh, source.part, source.materialIndex, part.name);
            copy.world = Matrix.multiply(source.world, offset);
            part = copy;
        }
        parts.push(part);
    }
    const threshold = findPart(scene, CONFIG.corridorThreshold, 0), remote = new InteriorPart(threshold.mesh, threshold.part, threshold.materialIndex, CONFIG.roomThreshold);
    remote.world = Matrix.multiply(threshold.world, offset);
    parts.push(remote);
    scene.parts = parts;
    const data = scene.colliders;
    data.removeInstance(CONFIG.externalFloor);
    for (let p = 0; p < CONFIG.doorParts; p += 1) {
        const source = data.getBox(findCollider(data, CONFIG.doorNames[p])), name = CONFIG.doorNames[p + CONFIG.doorParts];
        data.setInstance(findCollider(data, name), new InteriorBoxCollider(name, source.center.clone(), source.size.clone(), Matrix.multiply(source.world, offset)));
    }
    let bounds;
    for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i];
        if (part.name !== CONFIG.corridorThreshold)
            continue;
        if (part.part.bounds === undefined)
            throw new Error("Missing threshold geometry bounds.");
        const world = BoundingBox.transform(part.part.bounds, part.world);
        bounds = bounds === undefined ? world : BoundingBox.createMerged(bounds, world);
    }
    if (bounds === undefined)
        throw new Error("Missing threshold geometry.");
    const size = bounds.size;
    if (size.x <= 0 || size.y <= 0 || size.z <= 0)
        throw new Error("Invalid threshold support bounds.");
    data.removeInstance(CONFIG.corridorThreshold);
    data.addInstance(new InteriorBoxCollider(CONFIG.corridorThreshold, bounds.center, size, Matrix.identity));
    data.addInstance(new InteriorBoxCollider(CONFIG.roomThreshold, bounds.center, size.clone(), offset.clone()));
    for (let floor = 0; floor < CONFIG.floorNames.length; floor += 1)
        cutFloorCollider(data, floor);
}
function cutFloorCollider(data, door) {
    const name = CONFIG.floorNames[door], source = data.getBox(findCollider(data, name)), half = Vector3.multiply(source.size, .5);
    const b = BoundingBox.transform(new BoundingBox(Vector3.subtract(source.center, half), Vector3.add(source.center, half)), source.world);
    data.removeInstance(name);
    const center = CONFIG.centers[door], left = center.x - CONFIG.thresholdHalfWidth, right = center.x + CONFIG.thresholdHalfWidth;
    add(b.min, new Vector3(left, b.max.y, b.max.z), 0);
    add(new Vector3(right, b.min.y, b.min.z), b.max, 1);
    add(new Vector3(left, b.min.y, door === 0 ? center.z + CONFIG.thresholdHalfDepth : b.min.z), new Vector3(right, b.max.y, door === 0 ? b.max.z : center.z - CONFIG.thresholdHalfDepth), 2);
    function add(min, max, index) {
        data.addInstance(new InteriorBoxCollider(name + CONFIG.floorPieceSuffix + index, Vector3.multiply(Vector3.add(min, max), .5), Vector3.subtract(max, min), Matrix.identity));
    }
}
function findPart(scene, name, ordinal) {
    for (let i = 0; i < scene.parts.length; i += 1)
        if (scene.parts[i].name === name && ordinal-- === 0)
            return scene.parts[i];
    throw new Error(`Missing portal geometry: ${name}.`);
}
function findCollider(data, name) {
    for (let i = 0; i < data.boxCount; i += 1)
        if (data.getBox(i).name === name)
            return i;
    throw new Error(`Missing portal collider: ${name}.`);
}
