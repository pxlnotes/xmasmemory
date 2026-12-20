export class SpriteFontGlyph {
    character;
    boundsInTexture;
    offsetX;
    offsetY;
    advanceX;
    constructor(character, boundsInTexture, offsetX, offsetY, advanceX) {
        this.character = character;
        this.boundsInTexture = boundsInTexture;
        this.offsetX = offsetX;
        this.offsetY = offsetY;
        this.advanceX = advanceX;
        Object.freeze(this);
    }
}
