/** Reusable pen state shared by measurement and batching; no per-glyph objects. */
export class SpriteFontLayout {
    font;
    text = "";
    index = 0;
    previous;
    penX = 0;
    lineY = 0;
    glyph;
    positionX = 0;
    positionY = 0;
    minimumX = 0;
    minimumY = 0;
    width = 0;
    height = 0;
    visibleGlyphs = 0;
    reset(font, text) {
        font.validateAtlas();
        if (typeof text !== "string")
            throw new TypeError("Text must be a string.");
        this.font = font;
        this.text = text;
        this.index = 0;
        this.previous = undefined;
        this.penX = 0;
        this.lineY = 0;
        this.glyph = undefined;
        this.positionX = 0;
        this.positionY = 0;
    }
    moveNext() {
        const font = this.font;
        if (font === undefined)
            throw new Error("Font layout has not been initialized.");
        while (this.index < this.text.length) {
            let character = this.text[this.index++];
            if (character === "\r") {
                if (this.text[this.index] !== "\n")
                    throw new Error("A carriage return must be followed by a line feed.");
                this.index += 1;
                character = "\n";
            }
            if (character === "\n") {
                this.penX = 0;
                this.lineY = Math.fround(this.lineY + font.lineSpacing);
                this.previous = undefined;
                if (!Number.isFinite(this.lineY))
                    throw new RangeError("Text line position overflowed.");
                continue;
            }
            const glyph = font.getGlyph(character);
            if (this.previous !== undefined)
                this.penX = Math.fround(this.penX + font.spacing + font.getKerning(this.previous, glyph.character));
            this.positionX = Math.fround(this.penX + glyph.offsetX);
            this.positionY = Math.fround(this.lineY + glyph.offsetY);
            this.penX = Math.fround(this.penX + glyph.advanceX);
            if (!Number.isFinite(this.penX) || !Number.isFinite(this.positionX) || !Number.isFinite(this.positionY)) {
                throw new RangeError("Text glyph position overflowed.");
            }
            this.previous = glyph.character;
            this.glyph = glyph;
            return true;
        }
        this.glyph = undefined;
        return false;
    }
    measure(font, text) {
        this.reset(font, text);
        this.minimumX = 0;
        this.minimumY = 0;
        this.width = 0;
        this.height = 0;
        this.visibleGlyphs = 0;
        if (text.length === 0)
            return;
        let maxX = 0, maxY = font.lineSpacing;
        while (this.moveNext()) {
            maxX = Math.max(maxX, this.penX);
            this.minimumX = Math.min(this.minimumX, this.penX);
            const bounds = this.glyph.boundsInTexture;
            if (!bounds.isEmpty) {
                this.visibleGlyphs += 1;
                this.minimumX = Math.min(this.minimumX, this.positionX);
                this.minimumY = Math.min(this.minimumY, this.positionY);
                maxX = Math.max(maxX, this.positionX + bounds.width);
                maxY = Math.max(maxY, this.positionY + bounds.height);
            }
        }
        maxY = Math.max(maxY, this.lineY + font.lineSpacing);
        this.width = Math.fround(maxX - this.minimumX);
        this.height = Math.fround(maxY - this.minimumY);
        if (!Number.isFinite(this.width) || !Number.isFinite(this.height))
            throw new RangeError("Text dimensions overflowed.");
    }
}
