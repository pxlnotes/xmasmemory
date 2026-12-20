// @parameter LayerCount int 1 fragment
// @resource Layer0 2d 0 float fragment
// @resource Layer1 2d 1 float fragment
// @resource Layer2 2d 2 float fragment
// @resource Layer3 2d 3 float fragment
// @resource Layer4 2d 4 float fragment
// @resource Layer5 2d 5 float fragment
// @resource Layer6 2d 6 float fragment
// @resource Layer7 2d 7 float fragment
fn waterLayers(uv:vec2<f32>)->array<vec2<f32>,8>{return array<vec2<f32>,8>(textureSampleLevel(Layer0,Layer0Sampler,uv,0.0).rg,textureSampleLevel(Layer1,Layer1Sampler,uv,0.0).rg,
  textureSampleLevel(Layer2,Layer2Sampler,uv,0.0).rg,textureSampleLevel(Layer3,Layer3Sampler,uv,0.0).rg,textureSampleLevel(Layer4,Layer4Sampler,uv,0.0).rg,
  textureSampleLevel(Layer5,Layer5Sampler,uv,0.0).rg,textureSampleLevel(Layer6,Layer6Sampler,uv,0.0).rg,textureSampleLevel(Layer7,Layer7Sampler,uv,0.0).rg);}
