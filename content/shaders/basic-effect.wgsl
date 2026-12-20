// @uniform World 0 16 float
// @uniform View 16 16 float
// @uniform Projection 32 16 float
// @uniform DiffuseColor 48 3 float
// @uniform Alpha 51 1 float
// @uniform TextureEnabled 52 1 int
// @uniform VertexColorEnabled 53 1 int
// @uniform LightingEnabled 54 1 int
// @uniform LightDirection 56 3 float
// @uniform AmbientLightColor 60 3 float
// @texture TextureSampler 1 2

struct Uniforms {
  world: mat4x4<f32>, view: mat4x4<f32>, projection: mat4x4<f32>,
  diffuseColor: vec3<f32>, alpha: f32,
  textureEnabled: i32, vertexColorEnabled: i32, lightingEnabled: i32, padding0: i32,
  lightDirection: vec3<f32>, padding1: f32,
  ambientLightColor: vec3<f32>, padding2: f32,
}
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var colorTexture: texture_2d<f32>;
@group(0) @binding(2) var colorSampler: sampler;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
  @location(1) textureCoordinate: vec2<f32>,
  @location(2) vertexColor: vec4<f32>,
}

fn inverseTransposeWorld3(world:mat4x4<f32>)->mat3x3<f32>{
  let column0=world[0].xyz;
  let column1=world[1].xyz;
  let column2=world[2].xyz;
  let cofactor0=cross(column1,column2);
  let cofactor1=cross(column2,column0);
  let cofactor2=cross(column0,column1);
  let inverseDeterminant=1.0/dot(column0,cofactor0);
  return mat3x3<f32>(
    cofactor0*inverseDeterminant,
    cofactor1*inverseDeterminant,
    cofactor2*inverseDeterminant,
  );
}

@vertex
fn vertexMain(
  @location(0) position: vec3<f32>, @location(1) normal: vec3<f32>,
  @location(2) textureCoordinate: vec2<f32>, @location(3) color: vec4<f32>,
) -> VertexOutput {
  var output: VertexOutput;
  let worldPosition = uniforms.world * vec4<f32>(position, 1.0);
  let clip = uniforms.projection * uniforms.view * worldPosition;
  output.position = vec4<f32>(clip.xy, (clip.z + clip.w) * 0.5, clip.w);
  output.worldNormal = inverseTransposeWorld3(uniforms.world) * normal;
  output.textureCoordinate = textureCoordinate;
  output.vertexColor = color;
  return output;
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  var surfaceColor = vec4<f32>(uniforms.diffuseColor, uniforms.alpha);
  if (uniforms.vertexColorEnabled != 0) { surfaceColor *= input.vertexColor; }
  if (uniforms.textureEnabled != 0) {
    surfaceColor *= textureSample(colorTexture, colorSampler, input.textureCoordinate);
  }
  if (surfaceColor.a <= 0.01) { discard; }
  if (uniforms.lightingEnabled != 0) {
    let diffuseAmount = max(dot(normalize(input.worldNormal),
      normalize(-uniforms.lightDirection)), 0.0);
    let lighting = clamp(uniforms.ambientLightColor + vec3<f32>(diffuseAmount * 0.75),
      vec3<f32>(0.0), vec3<f32>(1.0));
    surfaceColor = vec4<f32>(surfaceColor.rgb * lighting, surfaceColor.a);
  }
  return surfaceColor;
}
