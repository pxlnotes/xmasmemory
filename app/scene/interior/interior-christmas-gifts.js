import { Matrix, ModelLoadOptions, TextureColorSpace, TextureLoadOptions, Vector3 } from "@glooper/framework";
import { MaterialSurface, PbrMaterial } from "../pbr-material.js";
import { InteriorPart } from "./interior-export.js";
import { InteriorBoxCollider } from "./interior-collider-data.js";
import { INTERIOR_CONFIG } from "./interior-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "./interior-christmas-config.js";
import { INTERIOR_CHRISTMAS_GIFTS_CONFIG as CONFIG } from "./interior-christmas-gifts-config.js";
import { XMAS_CONFIG } from "../../gameplay/xmas-memory-config.js";
import { resolveTextureAsset } from "./interior-texture-assets.js";
import { loadBatch } from "../../load-batch.js";
/** Four placements share geometry, each using its own authored PBR textures without runtime tint. */
export async function appendChristmasGifts(content, scene, assets) {
    if (!CONFIG.enabled || !TREE.enabled)
        return;
    const model = await content.loadModel(CONFIG.model, new ModelLoadOptions(true, false, CONFIG.layout));
    const colorOptions = new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.srgb, true);
    const dataOptions = new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.linear, true);
    const colliderCenter = Vector3.multiply(Vector3.add(model.bounds.min, model.bounds.max), .5);
    const colliderSize = Vector3.subtract(model.bounds.max, model.bounds.min);
    for (let i = 0; i < CONFIG.instances.length; i += 1) {
        const instance = CONFIG.instances[i];
        const textureRoot = CONFIG.textureRoot + instance.textureFolder;
        const [albedo, normal, roughness, metallic] = await loadBatch([
            () => content.loadTexture2D(resolveTextureAsset(textureRoot + CONFIG.albedo), colorOptions),
            () => content.loadTexture2D(resolveTextureAsset(textureRoot + CONFIG.normal), dataOptions),
            () => content.loadTexture2D(resolveTextureAsset(textureRoot + CONFIG.roughness), dataOptions),
            () => content.loadTexture2D(resolveTextureAsset(textureRoot + CONFIG.metallic), dataOptions),
        ]);
        // Neutral tint and an opaque mask preserve the authored wrapping, ribbons and bow exactly.
        const material = new PbrMaterial(CONFIG.partPrefix + instance.name, albedo, normal, roughness, metallic, assets.white, assets.black, MaterialSurface.opaque, CONFIG.metallicFactor);
        material.validate();
        const materialIndex = assets.materials.length;
        assets.materials.push(material);
        const position = XMAS_CONFIG.giftPositions[i].clone();
        position.y -= model.bounds.min.y;
        const world = Matrix.multiply(Matrix.createRotationY(instance.rotationY), Matrix.createTranslation(position));
        const objectName = CONFIG.partPrefix + instance.name;
        scene.colliders.addInstance(new InteriorBoxCollider(objectName, colliderCenter.clone(), colliderSize.clone(), world.clone()));
        for (let m = 0; m < model.meshes.length; m += 1) {
            const mesh = model.meshes[m];
            for (let p = 0; p < mesh.meshParts.length; p += 1) {
                // Box and bow share one pickup identity and move together, including portal transfers.
                const part = new InteriorPart(mesh, mesh.meshParts[p], materialIndex, objectName);
                part.world = world.clone();
                scene.parts.push(part);
            }
        }
    }
}
