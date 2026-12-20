// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Parameters vector4 1 fragment
// @parameter CameraPosition vector3 1 fragment
// @parameter FogSky vector3 1 fragment
// @parameter FogGround vector3 1 fragment
// @parameter FogModes vector4 1 fragment
// @parameter HeightParameters vector4 1 fragment
// @parameter DistanceColor vector3 1 fragment
// @parameter HeightColor vector3 1 fragment
// @resource Source 2d 0 float fragment
// @resource PositionBuffer 2d 1 float fragment
// @resource DepthBuffer 2d 2 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:portal-segment
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  var color=textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb;let p=textureSampleLevel(PositionBuffer,PositionBufferSampler,input.uv,0.0);
  if(p.a> -1.5){let segment=portalSegment(glooper.CameraPosition,p.xyz);let distance=length(segment.end-segment.start);
    if(distance<0.000001){return vec4<f32>(color,1.0);}
    if(glooper.FogModes.x<0.5){let distanceFog=select(0.0,1.0-exp(-max(distance-glooper.Parameters.x,0.0)/max(glooper.Parameters.y-glooper.Parameters.x,0.001)*glooper.Parameters.z),glooper.FogModes.y>0.5);
      let heightDensity=exp(-max(segment.end.y-glooper.HeightParameters.x,0.0)*glooper.Parameters.w);
      let heightFog=select(0.0,1.0-exp(-distance*glooper.HeightParameters.z*glooper.HeightParameters.y*heightDensity),glooper.FogModes.z>0.5);
      let tint=mix(glooper.FogGround,glooper.FogSky,clamp(0.5+(segment.end.y-glooper.CameraPosition.y)/max(distance,1.0),0.0,1.0));
      color=mix(color,tint,clamp(1.0-(1.0-distanceFog)*(1.0-heightFog),0.0,1.0));
    }else{if(glooper.FogModes.y>0.5){let linear=clamp((distance-glooper.Parameters.x)/max(glooper.Parameters.y-glooper.Parameters.x,0.0001),0.0,1.0);
        let extinction=1.0-exp(-distance*glooper.Parameters.z*glooper.FogModes.w);color=mix(color,glooper.DistanceColor,max(linear,extinction));}
      if(glooper.FogModes.z>0.5){let amount=(1.0-exp(-max(glooper.HeightParameters.x-segment.end.y,0.0)*glooper.Parameters.w))*glooper.HeightParameters.y;color=mix(color,glooper.HeightColor,clamp(amount,0.0,1.0));}}
  }return vec4<f32>(color,1.0);
}
