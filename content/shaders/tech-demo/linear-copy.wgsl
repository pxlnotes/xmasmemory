// GLOOPER_WEBGPU_LAYOUT_V1
// @resource Source 2d 0 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{return textureSampleLevel(Source,SourceSampler,input.uv,0);}
