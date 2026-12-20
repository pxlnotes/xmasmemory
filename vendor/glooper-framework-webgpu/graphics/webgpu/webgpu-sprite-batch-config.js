export const WEBGPU_SPRITE_BATCH_CONFIG = Object.freeze({
    stride: 40, floatsPerVertex: 10, verticesPerSprite: 6, textureSlot: 0, viewportParameter: "SpriteViewport",
});
export const WEBGPU_SPRITE_BATCH_SHADER = `
// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter SpriteViewport vector4 1 vertex
// @resource SpriteTexture 2d 0 float fragment
// @glooper-declarations
struct VertexOutput{ @builtin(position) position:vec4<f32>, @location(0) uv:vec2<f32>, @location(1) tint:vec4<f32>, }
@vertex fn vertexMain(@location(0) position:vec4<f32>,@location(1) uv:vec2<f32>,@location(2) tint:vec4<f32>)->VertexOutput{
  var output:VertexOutput;let pixel=position.xy-glooper.SpriteViewport.xy*position.w;
  output.position=vec4<f32>(2.0*pixel.x/glooper.SpriteViewport.z-position.w,
    position.w-2.0*pixel.y/glooper.SpriteViewport.w,position.z,position.w);
  output.uv=uv;output.tint=tint;return output;
}
@fragment fn fragmentMain(input:VertexOutput)->@location(0) vec4<f32>{
  return textureSample(SpriteTexture,SpriteTextureSampler,input.uv)*input.tint;
}`;
