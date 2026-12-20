import { Shader, } from "@glooper/framework";
import { SHADER_LOADER_CONFIG } from "./shader-loader-config.js";
export class ShaderLoader {
    async load(content, assetName) {
        if (assetName === undefined || assetName === null || assetName.length === 0) {
            throw new TypeError("assetName cannot be empty.");
        }
        const separator = SHADER_LOADER_CONFIG.stageAssetSeparator;
        const first = assetName.indexOf(separator);
        if (first >= 0 && (first === 0 || first === assetName.length - 1 ||
            assetName.indexOf(separator, first + 1) >= 0)) {
            throw new Error("A shader stage asset pair must contain exactly one non-empty vertex and fragment asset name.");
        }
        const vertexAsset = first < 0 ? assetName : assetName.slice(0, first);
        const fragmentAsset = first < 0 ? assetName : assetName.slice(first + 1);
        const vertexSource = await this.loadStage(content, vertexAsset, "vertex");
        const fragmentSource = vertexAsset === fragmentAsset ? vertexSource :
            await this.loadStage(content, fragmentAsset, "fragment");
        return new Shader(content.graphicsDevice, vertexSource, fragmentSource);
    }
    async loadStage(content, assetName, stage) {
        const normalizedAssetName = ShaderLoader.normalizeAssetName(assetName);
        const assetUrl = content.resolveAssetUrl(normalizedAssetName, SHADER_LOADER_CONFIG.extension);
        const source = await content.readText(assetUrl);
        if (source.trim().length === 0)
            throw new Error(`${stage} WGSL shader file is empty: '${assetUrl}'.`);
        return source;
    }
    static normalizeAssetName(assetName) {
        const normalized = assetName.replaceAll("\\", "/");
        const slash = normalized.lastIndexOf("/");
        const folder = slash >= 0 ? normalized.slice(0, slash + 1).toLowerCase() : "";
        const file = slash >= 0 ? normalized.slice(slash + 1) : normalized;
        let kebab = "";
        for (let index = 0; index < file.length; index += 1) {
            const character = file[index];
            if (character === undefined)
                continue;
            const lower = character.toLowerCase();
            if (index > 0 && character !== lower)
                kebab += "-";
            kebab += lower;
        }
        return `${folder}${kebab}`;
    }
}
