// @uniform SpriteColor 0 4 float
// @texture TextureSampler 1 2

struct Uniforms { spriteColor: vec4<f32>, }
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var colorTexture: texture_2d<f32>;
@group(0) @binding(2) var colorSampler: sampler;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) textureCoordinate: vec2<f32>,
}

@vertex
fn vertexMain(
  @location(0) position: vec3<f32>,
  @location(1) textureCoordinate: vec2<f32>,
) -> VertexOutput {
  var output: VertexOutput;
  let clip = vec4<f32>(position, 1.0);
  output.position = vec4<f32>(clip.xy, (clip.z + clip.w) * 0.5, clip.w);
  output.textureCoordinate = textureCoordinate;
  return output;
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  return textureSample(colorTexture, colorSampler, input.textureCoordinate) *
    uniforms.spriteColor;
}
