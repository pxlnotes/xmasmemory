import { SPRITE_FONT_LOADER_CONFIG as CONFIG } from "./sprite-font-loader-config.js";
import { USE_TEXTURE_BINARY_CONFIG } from "./use-texture-binary-config.js";
import { SpriteFont } from "../graphics/sprite-font.js";
import { SpriteFontGlyph } from "../graphics/sprite-font-glyph.js";
import { TextureLoadOptions } from "../graphics/texture-load-options.js";
import { TextureColorSpace } from "../graphics/texture-color-space.js";
import { Rectangle } from "../math/rectangle.js";
export class SpriteFontLoader {
    async load(content, assetName) {
        const nameLower = assetName.toLowerCase();
        const path = nameLower.endsWith(CONFIG.extension) || nameLower.endsWith(CONFIG.useFontExtension)
            ? assetName : assetName + CONFIG.extension;
        const root = object(JSON.parse(await content.readText(content.resolveAssetUrl(path))));
        if (integer(root, CONFIG.versionField) !== CONFIG.version)
            throw new Error("Unsupported SpriteFont version.");
        const width = positive(root, CONFIG.atlasWidth), height = positive(root, CONFIG.atlasHeight);
        const lineSpacing = positive(root, CONFIG.lineSpacing), baseline = number(root, CONFIG.baseline);
        if (baseline < 0 || baseline > lineSpacing)
            throw new Error("Invalid font baseline.");
        const premultiplied = root[CONFIG.premultipliedAlpha], name = root[CONFIG.textureField];
        if (typeof premultiplied !== "boolean")
            throw new Error("Invalid font alpha mode.");
        if (typeof name !== "string" || name.trim().length === 0 || /[\\/:"<>|?*\x00-\x1f]/.test(name)) {
            throw new Error("Font texture must be a relative filename in the font directory.");
        }
        const filename = name.toLowerCase();
        if (!filename.endsWith(CONFIG.textureExtension) && !filename.endsWith(USE_TEXTURE_BINARY_CONFIG.extension)) {
            throw new Error("Font texture must be a PNG or USE texture.");
        }
        const sources = array(root, CONFIG.glyphs);
        if (sources.length !== CONFIG.characterCount)
            throw new Error("Font must contain all 95 ASCII glyphs exactly once.");
        const glyphs = new Array(CONFIG.characterCount), seen = new Uint8Array(CONFIG.characterCount);
        for (let i = 0; i < sources.length; i += 1) {
            const source = object(sources[i]), ch = character(source, CONFIG.character), index = ch.charCodeAt(0) - CONFIG.firstCharacter;
            if (seen[index])
                throw new Error("Duplicate font character.");
            seen[index] = 1;
            const x = integer(source, CONFIG.x), y = integer(source, CONFIG.y);
            const w = integer(source, CONFIG.width), h = integer(source, CONFIG.height);
            if (x < 0 || y < 0 || w < 0 || h < 0 || x + w > width || y + h > height)
                throw new Error("Glyph rectangle is outside the atlas.");
            if (index === 0 ? w !== 0 || h !== 0 : w === 0 || h === 0)
                throw new Error("Space must be empty; other glyphs require geometry.");
            const advance = number(source, CONFIG.advanceX);
            if (advance <= 0)
                throw new Error("Glyph advance must be positive.");
            glyphs[index] = new SpriteFontGlyph(ch, new Rectangle(x, y, w, h), number(source, CONFIG.offsetX), number(source, CONFIG.offsetY), advance);
        }
        const pairs = array(root, CONFIG.kerningPairs), kerning = new Float32Array(CONFIG.characterCount * CONFIG.characterCount);
        const seenPairs = new Uint8Array(kerning.length);
        if (pairs.length > kerning.length)
            throw new Error("Too many kerning pairs.");
        for (let i = 0; i < pairs.length; i += 1) {
            const pair = object(pairs[i]);
            const left = character(pair, CONFIG.left).charCodeAt(0) - CONFIG.firstCharacter;
            const right = character(pair, CONFIG.right).charCodeAt(0) - CONFIG.firstCharacter, index = left * CONFIG.characterCount + right;
            if (seenPairs[index])
                throw new Error("Duplicate kerning pair.");
            seenPairs[index] = 1;
            kerning[index] = number(pair, CONFIG.adjustment);
        }
        const slash = path.replaceAll("\\", "/").lastIndexOf("/");
        const textureName = (slash < 0 ? "" : path.slice(0, slash + 1)) + name;
        const dimensions = await content.getTextureDimensions(textureName);
        if (dimensions.width !== width || dimensions.height !== height)
            throw new Error("Atlas dimensions do not match font metadata.");
        const texture = await content.loadTexture2D(textureName, new TextureLoadOptions(Math.max(width, height), TextureColorSpace.linear, false));
        if (texture.width !== width || texture.height !== height)
            throw new Error("Font atlas was resized unexpectedly.");
        return new SpriteFont(texture, lineSpacing, baseline, premultiplied, glyphs, kerning);
    }
}
function object(value) {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new Error("Expected font JSON object.");
    return value;
}
function array(value, key) {
    const result = value[key];
    if (!Array.isArray(result))
        throw new Error(`Font field '${key}' must be an array.`);
    return result;
}
function integer(value, key) {
    const result = value[key];
    if (typeof result !== "number" || !Number.isInteger(result) || result < -2147483648 || result > 2147483647) {
        throw new Error(`Font field '${key}' must be an Int32.`);
    }
    return result;
}
function positive(value, key) {
    const result = integer(value, key);
    if (result <= 0)
        throw new Error(`Font field '${key}' must be positive.`);
    return result;
}
function number(value, key) {
    const result = value[key];
    if (typeof result !== "number" || !Number.isFinite(Math.fround(result)))
        throw new Error(`Font field '${key}' must be finite.`);
    return Math.fround(result);
}
function character(value, key) {
    const result = value[key];
    if (typeof result !== "string" || !SpriteFont.isSupported(result))
        throw new Error("Font characters must be printable ASCII.");
    return result;
}
