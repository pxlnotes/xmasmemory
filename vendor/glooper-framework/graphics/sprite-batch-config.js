export const SPRITE_BATCH_CONFIG = Object.freeze({
    defaultCapacity: 8192,
    spritesPerSubmission: 2048,
    verticesPerSprite: 6,
    batchedVertexFloatCount: 10,
    batchedVertexStride: 40,
    shaderAssetName: "Shaders/Sprite",
    spriteColorUniform: "SpriteColor",
    textureSlot: 0,
    vertexStride: 5 * 4,
    vertexFloatCount: 30,
});
