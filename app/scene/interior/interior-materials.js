import { ContentManager, Texture2D, TextureColorSpace, TextureLoadOptions, Vector2, Vector3, Vector4 } from "@glooper/framework";
import { PbrMaterial, MaterialMapping, MaterialSurface } from "../pbr-material.js";
import { MATERIAL_CONFIG } from "../material-config.js";
import { INTERIOR_CONFIG as CONFIG } from "./interior-config.js";
import { constantMap, resolveTextureAsset } from "./interior-texture-assets.js";
import { loadBatch } from "../../load-batch.js";
/** Async input preparation. The renderer bakes these exact sources into precision-matched ORM targets. */
export class InteriorMaterials {
    content;
    materials = [];
    ormSources = [];
    white;
    black;
    flatNormal;
    normal127;
    constructor(content) {
        this.content = content;
        const device = content.graphicsDevice;
        this.white = new Texture2D(device, 1, 1, new Uint8Array(MATERIAL_CONFIG.white));
        this.black = new Texture2D(device, 1, 1, new Uint8Array(MATERIAL_CONFIG.black));
        this.flatNormal = new Texture2D(device, 1, 1, new Uint8Array(MATERIAL_CONFIG.flatNormal));
        this.normal127 = new Texture2D(device, 1, 1, new Uint8Array([127, 127, 255, 255]));
    }
    static async load(content, sources) {
        const result = new InteriorMaterials(content);
        try {
            for (let i = 0; i < sources.length; i += 1)
                await result.loadOne(sources[i]);
            await result.loadWall(CONFIG.backroomsWall, true);
            for (let i = 0; i < CONFIG.giftWalls.length; i += 1) {
                const wall = CONFIG.giftWalls[i];
                await result.loadWall(wall.name, false, wall.uvScale);
            }
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    async loadWall(name, hasAo, uvScale = 1) {
        const index = this.materials.findIndex(material => material.name === CONFIG.wallA);
        if (index < 0)
            throw new Error(`Missing wall material: ${CONFIG.wallA}`);
        const { metallic, metallicSize } = this.ormSources[index];
        const root = CONFIG.wallTextures + name, baseColor = root + CONFIG.albedoSuffix;
        const [albedo, normal, roughness, ao] = await loadBatch([
            () => this.loadTexture(baseColor, TextureColorSpace.srgb),
            () => this.loadTexture(root + CONFIG.normalSuffix, TextureColorSpace.linear),
            () => this.loadTexture(baseColor + CONFIG.roughnessSuffix, TextureColorSpace.linear),
            async () => hasAo ? this.loadTexture(baseColor + CONFIG.aoSuffix, TextureColorSpace.linear) : this.white,
        ]);
        const wall = new PbrMaterial(name, albedo, normal, roughness, metallic, this.white, this.black, MaterialSurface.opaque);
        wall.mapping.scale = new Vector2(uvScale, uvScale);
        wall.validate();
        this.materials.push(wall);
        // Unlike the legacy export, this map stores roughness, not smoothness (Factors.w = 0).
        this.ormSources.push({ metallic, metallicSize, aoSize: 1, smoothness: roughness, ao, packed: false, factors: new Vector4(1, 1, 1, 0) });
    }
    createWallMaterials(wallName, moldingTint) {
        const wall = this.materials.find(material => material.name === wallName);
        if (wall === undefined)
            throw new Error(`Missing wall material: ${wallName}`);
        const result = this.materials.slice();
        for (let i = 0; i < result.length; i += 1) {
            const name = result[i].name;
            if (name === CONFIG.wallA || name === CONFIG.wallB)
                result[i] = wall;
            else if (name === CONFIG.molding) {
                const trim = result[i].clone();
                trim.tint = moldingTint.clone();
                result[i] = trim;
            }
        }
        return result;
    }
    async loadOne(source) {
        const packed = source.name === CONFIG.curtainRod || source.name === "Curtains_worn", glass = source.name === CONFIG.glass;
        const load = async (name, space) => name === undefined ? undefined : this.loadTexture(source.texture(name), space);
        const metalName = source.get(CONFIG.metallic);
        const aoName = metalName?.endsWith(CONFIG.metallicSuffix) ? metalName.substring(0, metalName.length - CONFIG.metallicSuffix.length) + CONFIG.aoSuffix : undefined;
        const lampA = source.name === CONFIG.lampOn || source.name === CONFIG.lampOff, lampB = source.name === CONFIG.lampBOff, emissionName = source.get(CONFIG.emission);
        const [albedo, normal, metal, roughnessMap, aoMap, emission] = await loadBatch([
            async () => glass ? this.loadTexture(CONFIG.glassAlbedo, TextureColorSpace.srgb) : await load(source.get(CONFIG.albedo), TextureColorSpace.srgb) ?? this.white,
            async () => glass ? this.loadTexture(CONFIG.glassNormal, TextureColorSpace.linear) : await load(source.get(CONFIG.normal), TextureColorSpace.linear) ?? this.flatNormal,
            () => load(packed ? CONFIG.curtainMask : metalName, TextureColorSpace.linear),
            () => load(packed ? undefined : source.get(CONFIG.roughness), TextureColorSpace.linear),
            () => load(packed ? undefined : aoName, TextureColorSpace.linear),
            async () => lampA ? this.loadTexture(CONFIG.lampAEmission, TextureColorSpace.srgb) :
                await load(lampB ? CONFIG.lampBEmission : emissionName, TextureColorSpace.srgb) ?? this.black,
        ]);
        const smooth = packed ? metal : roughnessMap, ao = packed ? metal : aoMap;
        const strength = lampA ? CONFIG.lampAEmissionStrength : lampB ? CONFIG.lampBEmissionStrength : emissionName !== undefined ? source.number(CONFIG.emissiveStrength, 1) : 0;
        const cutout = source.name === CONFIG.plants || source.name.startsWith(CONFIG.decalPrefix);
        const material = new PbrMaterial(source.name, albedo, normal, this.white, this.white, albedo, emission, glass ? MaterialSurface.transparent : cutout ? MaterialSurface.cutout : MaterialSurface.opaque);
        material.emissiveIntensity = strength;
        material.glowIntensity = strength;
        material.glowUsesEmissionMap = true;
        const color = source.get(CONFIG.tint);
        if (source.name !== CONFIG.plants && source.name !== CONFIG.lampOn && color !== undefined && color !== CONFIG.white) {
            const channels = color.split(",");
            if (channels.length !== 4)
                throw new Error(`Invalid material tint: ${source.name}.`);
            const x = Number(channels[0]), y = Number(channels[1]), z = Number(channels[2]);
            if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z))
                throw new Error(`Invalid material tint: ${source.name}.`);
            material.tint = new Vector3(x / CONFIG.colorMaximum, y / CONFIG.colorMaximum, z / CONFIG.colorMaximum);
        }
        const mapping = new MaterialMapping();
        mapping.maskAlpha = true;
        mapping.maskAsOpacity = true;
        material.mapping = mapping;
        material.validate();
        this.materials.push(material);
        const mapSize = (name) => packed || name === undefined ? 1 : constantMap(source.texture(name))?.size ?? 1;
        this.ormSources.push({ metallic: metal ?? this.white, smoothness: smooth ?? this.white, ao: ao ?? this.white, packed,
            metallicSize: mapSize(metalName), aoSize: mapSize(aoName),
            factors: new Vector4(metal !== undefined ? 1 : source.number(CONFIG.metallicFactor, 0), smooth !== undefined ? 1 : 1 - source.number(CONFIG.roughnessFactor, 1), 1, 1) });
    }
    async loadTexture(asset, space) {
        const constant = constantMap(asset);
        if (constant !== undefined)
            return this[constant.value];
        asset = resolveTextureAsset(asset);
        const dimensions = await this.content.getTextureDimensions(asset), limit = this.content.graphicsDevice.graphicsCapabilities.maximumTexture2DSize;
        if (dimensions.width > limit || dimensions.height > limit)
            throw new Error(`Interior texture exceeds device limit: ${asset} (${dimensions.width} x ${dimensions.height}, limit ${limit}).`);
        return this.content.loadTexture2D(asset, new TextureLoadOptions(CONFIG.maximumTextureDimension, space, true));
    }
    dispose() { this.white.dispose(); this.black.dispose(); this.flatNormal.dispose(); this.normal127.dispose(); this.materials.length = 0; this.ormSources.length = 0; }
}
