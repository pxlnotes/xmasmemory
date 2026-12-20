export class ModelLoadOptions {
    generateTangents;
    loadMaterialTextures;
    layout;
    constructor(generateTangents = false, loadMaterialTextures = true, layout) {
        this.generateTangents = generateTangents;
        this.loadMaterialTextures = loadMaterialTextures;
        if (typeof generateTangents !== "boolean" || typeof loadMaterialTextures !== "boolean") {
            throw new TypeError("Model load flags must be boolean.");
        }
        if (layout !== undefined) {
            const meshes = [];
            let parts = 0;
            for (let i = 0; i < layout.meshes.length; i += 1) {
                const mesh = layout.meshes[i];
                if (!mesh.name.trim() || !mesh.materialNames.length)
                    throw new Error(`Invalid mesh layout at ${i}.`);
                const names = mesh.materialNames.slice();
                for (let j = 0; j < names.length; j += 1) {
                    if (!names[j].trim())
                        throw new Error(`Missing material name for ${mesh.name}, part ${j}.`);
                }
                parts += names.length;
                meshes.push(Object.freeze({ name: mesh.name, materialNames: Object.freeze(names) }));
            }
            if (!parts)
                throw new Error("Empty model layout.");
            const retain = layout.retainSubMesh;
            if (retain !== undefined && (!Number.isSafeInteger(retain) || retain < 0 || retain >= parts))
                throw new RangeError("Retained submesh is outside the model layout.");
            Object.freeze(meshes);
            this.layout = Object.freeze(retain === undefined ? { meshes } : { meshes, retainSubMesh: retain });
        }
        Object.freeze(this);
    }
}
