import { Matrix, ModelLoadOptions, TextureColorSpace, TextureLoadOptions, Vector3 } from "@glooper/framework";
import { PbrMaterial, MaterialSurface } from "../pbr-material.js";
import { InteriorPart } from "./interior-export.js";
import { InteriorBoxCollider } from "./interior-collider-data.js";
import { INTERIOR_CONFIG } from "./interior-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as CONFIG } from "./interior-christmas-config.js";
import { treeLayout } from "./interior-mesh-layout.js";
/** Shared PBR textures and foliage cutout; AO and physics are intentionally excluded. */
export async function appendChristmasPreview(content, scene, assets) {
    if (!CONFIG.enabled)
        return;
    const model = await content.loadModel(CONFIG.model, new ModelLoadOptions(true, false, treeLayout()));
    const albedo = await content.loadTexture2D(CONFIG.albedo + INTERIOR_CONFIG.imageExtension, new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.srgb, true));
    const normal = await content.loadTexture2D(CONFIG.normal + INTERIOR_CONFIG.imageExtension, new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.linear, true));
    const metallic = await content.loadTexture2D(CONFIG.metallic + INTERIOR_CONFIG.imageExtension, new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.linear, true));
    const roughness = await content.loadTexture2D(CONFIG.roughness + INTERIOR_CONFIG.imageExtension, new TextureLoadOptions(INTERIOR_CONFIG.maximumTextureDimension, TextureColorSpace.linear, true));
    const firstMaterial = assets.materials.length;
    // Direct roughness/metallic path: no smoothness inversion or ORM bake; material AO remains neutral (1).
    assets.materials.push(new PbrMaterial(CONFIG.opaqueMaterial, albedo, normal, roughness, metallic, assets.white, assets.black, MaterialSurface.opaque));
    // Share the albedo alpha between the foliage and its shadow.
    const foliage = new PbrMaterial(CONFIG.cutoutMaterial, albedo, normal, roughness, metallic, albedo, assets.black, MaterialSurface.cutout);
    foliage.mapping.maskAlpha = true;
    assets.materials.push(foliage);
    const bark = new PbrMaterial(CONFIG.barkMaterial, albedo, normal, roughness, metallic, assets.white, assets.black, MaterialSurface.opaque);
    const barkMapping = bark.mapping.clone();
    barkMapping.atlasRectangle = CONFIG.barkAtlasRectangle.clone();
    barkMapping.atlasRepeat = CONFIG.barkAtlasRepeat.clone();
    bark.mapping = barkMapping;
    assets.materials.push(bark);
    // Only the authored topper mesh gets a less mirror-like gold finish; no artificial emission or extra light.
    const topper = new PbrMaterial(CONFIG.topperMaterial, albedo, normal, roughness, metallic, assets.white, assets.black, MaterialSurface.opaque, CONFIG.topperMetallicFactor, CONFIG.topperRoughnessFactor);
    topper.tint = CONFIG.topperTint.clone();
    assets.materials.push(topper);
    for (let i = firstMaterial; i < assets.materials.length; i += 1) {
        const material = assets.materials[i];
        material.emissiveIntensity = 0;
        material.glowIntensity = 0;
        material.glowUsesEmissionMap = true;
        material.validate();
    }
    const firstBulbMaterial = assets.materials.length;
    for (let i = 0; i < CONFIG.bulbMaterials.length; i += 1) {
        // The bulb meshes supply the shape. Neutral color/emission lets red and blue remain pure,
        // rather than multiplying them by the old yellow/white atlas colors.
        const material = new PbrMaterial(CONFIG.bulbMaterials[i], assets.white, normal, roughness, metallic, assets.white, assets.white, MaterialSurface.opaque);
        material.tint = CONFIG.bulbColors[i].clone();
        material.emissiveColor = CONFIG.bulbColors[i].clone();
        material.glowColor = CONFIG.bulbColors[i].clone();
        material.emissiveIntensity = 0;
        material.glowIntensity = 0;
        material.glowUsesEmissionMap = true;
        material.validate();
        assets.materials.push(material);
    }
    const sourceHeight = model.bounds.max.y - model.bounds.min.y;
    if (!Number.isFinite(sourceHeight) || sourceHeight <= 0)
        throw new Error("Christmas tree requires a positive model height.");
    const scale = CONFIG.height / sourceHeight;
    const position = new Vector3(CONFIG.position.x, CONFIG.position.y - model.bounds.min.y * scale, CONFIG.position.z);
    const world = Matrix.multiply(Matrix.multiply(Matrix.createScale(scale), Matrix.createRotationY(CONFIG.rotationY)), Matrix.createTranslation(position));
    // One narrow static box in world metres: blocks the trunk, not the full canopy.
    scene.colliders.addInstance(new InteriorBoxCollider(CONFIG.trunkColliderName, new Vector3(0, CONFIG.trunkColliderSize.y * .5, 0), CONFIG.trunkColliderSize.clone(), Matrix.createTranslation(CONFIG.position)));
    let bulbOrdinal = 0;
    for (let m = 0; m < model.meshes.length; m += 1) {
        const mesh = model.meshes[m];
        for (let p = 0; p < mesh.meshParts.length; p += 1) {
            const source = mesh.meshParts[p];
            const materialOffset = mesh.name === CONFIG.topperMesh ? 3 : source.materialName === CONFIG.barkSourceMaterial ? 2 : source.materialName === CONFIG.foliageMaterial ? 1 : 0;
            const materialIndex = source.materialName === CONFIG.bulbSourceMaterial ? firstBulbMaterial + (bulbOrdinal++ % CONFIG.bulbMaterials.length) : firstMaterial + materialOffset;
            const part = new InteriorPart(mesh, source, materialIndex, CONFIG.partPrefix + source.materialName);
            part.world = world.clone();
            scene.parts.push(part);
        }
    }
}
