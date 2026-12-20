import { INTERIOR_CONFIG as C } from "./interior-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "./interior-christmas-config.js";
import * as Json from "./interior-json.js";
/** The light ordinal determines its colour and delivery animation. */
export function treeLayout() {
    const meshes = [
        { name: TREE.trunkMesh, materialNames: [TREE.barkSourceMaterial] },
        { name: TREE.standMesh, materialNames: [TREE.standMaterial] },
        { name: TREE.foliageMesh, materialNames: [TREE.foliageMaterial] },
    ];
    function append(prefix, count, material) {
        for (let i = 1; i <= count; i += 1)
            meshes.push({ name: prefix + String(i).padStart(3, "0"), materialNames: [material] });
    }
    append(TREE.baublePrefix, TREE.baubleCount, TREE.ornamentMaterial);
    meshes.push({ name: TREE.topperMesh, materialNames: [TREE.ornamentMaterial] });
    append(TREE.bulbPrefix, TREE.bulbCount, TREE.bulbSourceMaterial);
    return { meshes };
}
/** V2 stores ranges in export order. Map every slot before hiding books or LOD meshes. */
export function roomLayout(room, objects) {
    const meshes = [], seen = new Set();
    let slot = 0, retainSubMesh;
    for (let i = 0; i < objects.length; i += 1) {
        const obj = Json.object(objects[i], C.objects);
        const name = Json.string(obj[C.uniqueName], C.uniqueName).replaceAll(" ", "_");
        if (seen.has(name))
            throw new Error(`Duplicate exported object: ${room}/${name}.`);
        seen.add(name);
        const source = Json.array(obj[C.material], C.material), materialNames = [];
        for (let m = 0; m < source.length; m += 1) {
            const material = Json.string(Json.object(source[m], C.material)[C.name], C.name);
            materialNames.push(material + C.partSuffix + m);
        }
        if (room + "/" + name === C.puddleFloor) {
            if (source.length !== 1)
                throw new Error("The puddle requires a single floor part.");
            retainSubMesh = slot;
        }
        meshes.push({ name, materialNames });
        slot += materialNames.length;
    }
    if (retainSubMesh === undefined && C.puddleFloor.startsWith(room + "/"))
        throw new Error("Missing puddle floor: " + C.puddleFloor);
    return retainSubMesh === undefined ? { meshes } : { meshes, retainSubMesh };
}
