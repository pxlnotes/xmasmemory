import { Shader } from "@glooper/framework";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
import { loadBatch } from "../load-batch.js";
/** Shared immutable source text, separate mutable uniform resources per owning render pass/block. */
export class ShaderContent {
    content;
    sources = new Map();
    constructor(content) {
        this.content = content;
    }
    async preloadSources() {
        const shared = [
            ...CONFIG.common, CONFIG.gBuffer, CONFIG.shadowCaster, CONFIG.lighting, CONFIG.forward,
            CONFIG.sky, CONFIG.present, CONFIG.linearCopy, CONFIG.water, ...CONFIG.postPrograms,
        ];
        const interior = [CONFIG.packOrm, ...CONFIG.interiorPrograms];
        const paths = [
            ...shared.map(name => CONFIG.root + name + CONFIG.extension),
            ...interior.map(name => CONFIG.interiorRoot + name + CONFIG.extension),
        ];
        await loadBatch(paths.map(path => () => this.read(path)));
    }
    async create(name, extended = true, instanced = false, interior = false, bloom = false, atmosphereCube = false) {
        let source = await this.read((interior ? CONFIG.interiorRoot : CONFIG.root) + name + CONFIG.extension);
        for (let i = 0; i < CONFIG.common.length; i += 1) {
            const part = CONFIG.common[i], marker = CONFIG.includePrefix + part;
            if (source.includes(marker))
                source = source.replaceAll(marker, await this.read(CONFIG.root + part + CONFIG.extension));
        }
        if (source.includes(CONFIG.includePrefix))
            throw new Error(`Unknown/nested shader include in ${name}.`);
        source = source.replaceAll(CONFIG.extendedMarker, extended ? CONFIG.extendedMarker : "const EXTENDED_RENDERING:bool = false;");
        source = source.replaceAll(CONFIG.instancedMarker, instanced ? CONFIG.instancedInput : "");
        source = source.replaceAll(CONFIG.worldMarker, instanced ? CONFIG.instancedWorld : CONFIG.regularWorld);
        source = source.replaceAll(CONFIG.instanceParametersMarker, instanced ? CONFIG.instanceParameters : CONFIG.regularParameters);
        source = source.replaceAll(CONFIG.bloomFieldsMarker, bloom ? CONFIG.bloomFields : "");
        source = source.replaceAll(CONFIG.bloomWriteMarker, bloom ? CONFIG.bloomWrite : "");
        source = source.replaceAll(CONFIG.atmosphereResourcesMarker, atmosphereCube ? CONFIG.atmosphereCubeResources : CONFIG.atmosphereScreenResources);
        source = source.replaceAll(CONFIG.atmosphereSourceMarker, atmosphereCube ? CONFIG.atmosphereCubeSource : CONFIG.atmosphereScreenSource);
        return new Shader(this.content.graphicsDevice, source, source);
    }
    read(asset) {
        let result = this.sources.get(asset);
        if (result !== undefined)
            return result;
        result = this.content.readText(this.content.resolveAssetUrl(asset)).catch(error => { this.sources.delete(asset); throw error; });
        this.sources.set(asset, result);
        return result;
    }
}
