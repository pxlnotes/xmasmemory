struct FullscreenInput{@location(0) position:vec3<f32>,@location(1) uv:vec2<f32>,}
struct FullscreenOutput{@builtin(position) position:vec4<f32>,@location(0) uv:vec2<f32>,}
@vertex fn vertexMain(input:FullscreenInput)->FullscreenOutput{
  var output:FullscreenOutput;output.position=vec4<f32>(input.position.xy,0,1);
  // FullScreenQuad has bottom-up native UV; WebGPU attachment rows are top-down.
  output.uv=vec2<f32>(input.uv.x,1.0-input.uv.y);return output;
}
