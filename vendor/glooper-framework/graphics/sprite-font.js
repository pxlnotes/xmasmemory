import { SpriteFontLayout } from "./sprite-font-layout.js";
import { Vector2 } from "../math/vector2.js";
import { SPRITE_FONT_LOADER_CONFIG as CONFIG } from "../content/sprite-font-loader-config.js";
/** Font owns metrics, but borrows its atlas from ContentManager. */
export class SpriteFont {
    texture;
    baseline;
    premultipliedAlpha;
    glyphs;
    kerning;
    layout = new SpriteFontLayout();
    lineSpacingValue = 1;
    spacingValue = 0;
    defaultCharacterValue;
    /** @internal Constructed by the validated bitmap-font loader. */
    constructor(texture, lineSpacing, baseline, premultipliedAlpha, glyphs, kerning) {
        this.texture = texture;
        this.baseline = baseline;
        this.premultipliedAlpha = premultipliedAlpha;
        if (glyphs.length !== CONFIG.characterCount || kerning.length !== CONFIG.characterCount * CONFIG.characterCount) {
            throw new Error("Font must contain the complete printable ASCII metrics.");
        }
        this.lineSpacing = lineSpacing;
        this.glyphs = Object.freeze(glyphs.slice());
        this.kerning = kerning.slice();
    }
    get lineSpacing() { return this.lineSpacingValue; }
    set lineSpacing(value) {
        if (!Number.isInteger(value) || value <= 0 || value > 2147483647)
            throw new RangeError("Invalid line spacing.");
        this.lineSpacingValue = value;
    }
    get spacing() { return this.spacingValue; }
    set spacing(value) {
        if (!Number.isFinite(Math.fround(value)))
            throw new RangeError("Invalid font spacing.");
        this.spacingValue = Math.fround(value);
    }
    get defaultCharacter() { return this.defaultCharacterValue; }
    set defaultCharacter(value) {
        if (value !== undefined && !SpriteFont.isSupported(value))
            throw new RangeError("Default character must be printable ASCII.");
        this.defaultCharacterValue = value;
    }
    measureString(text) {
        this.layout.measure(this, text);
        return new Vector2(this.layout.width, this.layout.height);
    }
    /** @internal */
    validateAtlas() {
        if (this.texture.isDisposed)
            throw new Error("The font atlas was unloaded.");
    }
    /** @internal */
    static isSupported(value) {
        const code = value.charCodeAt(0);
        return value.length === 1 && code >= CONFIG.firstCharacter && code <= CONFIG.lastCharacter;
    }
    /** @internal */
    getGlyph(character) {
        if (!SpriteFont.isSupported(character)) {
            const code = character.charCodeAt(0);
            if (code < 32 || (code >= 127 && code <= 159) || this.defaultCharacterValue === undefined) {
                throw new Error(`Character U+${code.toString(16)} is not supported by this SpriteFont.`);
            }
            character = this.defaultCharacterValue;
        }
        return this.glyphs[character.charCodeAt(0) - CONFIG.firstCharacter];
    }
    /** @internal */
    getKerning(left, right) {
        return this.kerning[(left.charCodeAt(0) - CONFIG.firstCharacter) * CONFIG.characterCount + right.charCodeAt(0) - CONFIG.firstCharacter];
    }
}
