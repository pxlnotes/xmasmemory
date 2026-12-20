// GLOOPER_WEBGPU_LAYOUT_V1
// @parameter Amount float 1 fragment
// @parameter Stage int 1 fragment
// @parameter PointCount int 1 fragment
// @parameter Time float 1 fragment
// @parameter Grade vector4 1 fragment
// @parameter FogControls vector4 1 fragment
// @parameter Rooms vector4 3 fragment
// @parameter Extents vector4 3 fragment
// @parameter PointData vector4 32 fragment
// @parameter PointColor vector4 32 fragment
// @parameter Flash vector4 1 fragment
// @parameter FlashColor vector4 1 fragment
// @parameter CameraPosition vector3 1 fragment
// @parameter FogSky vector3 1 fragment
// @parameter FlashDirection vector3 1 fragment
// @parameter SpotCone vector2 1 fragment
// @parameter InverseViewProjection matrix 1 fragment
// @parameter ViewportHeight float 1 fragment
// @resource Source 2d 0 float fragment
// @resource PositionBuffer 2d 1 float fragment
// @glooper-declarations
// INTERIOR_INCLUDE:fullscreen
// INTERIOR_INCLUDE:portal-segment
fn horrorHash(value:vec3<f32>)->f32{var p=fract(value*0.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
fn horrorNoise(p:vec3<f32>)->f32{
  let c=floor(p);var f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(horrorHash(c),horrorHash(c+vec3<f32>(1,0,0)),f.x),mix(horrorHash(c+vec3<f32>(0,1,0)),horrorHash(c+vec3<f32>(1,1,0)),f.x),f.y),
    mix(mix(horrorHash(c+vec3<f32>(0,0,1)),horrorHash(c+vec3<f32>(1,0,1)),f.x),mix(horrorHash(c+vec3<f32>(0,1,1)),horrorHash(c+vec3<f32>(1,1,1)),f.x),f.y),f.z);
}
fn roomWeight(p:vec3<f32>)->f32{
  var w=0.0;for(var i=0;i<3;i+=1){let edge=glooper.Extents[i].xyz-abs(p-glooper.Rooms[i].xyz);w=max(w,smoothstep(0.0,0.25,min(edge.x,min(edge.y,edge.z))));}return w;
}
@fragment fn fragmentMain(input:FullscreenOutput)->@location(0) vec4<f32>{
  let source=textureSampleLevel(Source,SourceSampler,input.uv,0.0).rgb;
  if(glooper.Stage==1){let luminance=dot(source,vec3<f32>(0.2126,0.7152,0.0722));var graded=mix(vec3<f32>(luminance),source,glooper.Grade.x)*glooper.Grade.y;
    graded*=mix(vec3<f32>(0.88,0.97,1.06),vec3<f32>(1.0),smoothstep(0.08,0.7,luminance));let v=input.uv*2.0-1.0;
    graded*=1.0-glooper.Grade.z*smoothstep(0.3,1.35,length(v));
    graded+=(horrorHash(vec3<f32>(input.position.x,glooper.ViewportHeight-input.position.y,floor(glooper.Time*24.0)))-0.5)*glooper.Grade.w;
    return vec4<f32>(mix(source,max(graded,vec3<f32>(0.0)),glooper.Amount),1.0);}
  let surface=textureSampleLevel(PositionBuffer,PositionBufferSampler,input.uv,0.0);var end=surface.xyz;
  if(surface.a<= -1.5){let farPoint=glooper.InverseViewProjection*vec4<f32>(input.uv.x*2.0-1.0,1.0-input.uv.y*2.0,1.0,1.0);end=farPoint.xyz/farPoint.w;}
  let delta=end-glooper.CameraPosition;var distance=min(length(delta),glooper.FogControls.w);let direction=delta/max(length(delta),0.0001);
  let segment=portalSegment(glooper.CameraPosition,glooper.CameraPosition+direction*distance);distance=length(segment.end-segment.start);
  let stride=distance/24.0;var transmission=1.0;var scatter=vec3<f32>(0.0);
  // EPIC75: Preserve the UWP fix: decorrelate march layers with a stable pixel offset.
  // Sample count, interval bounds and Beer-Lambert weights remain unchanged.
  let sampleOffset=horrorHash(vec3<f32>(floor(input.position.xy),0.0));
  // Previous aligned sampling: segment.start+direction*((f32(n)+0.5)*stride).
  for(var n=0;n<24;n+=1){let p=segment.start+direction*((f32(n)+sampleOffset)*stride);let room=roomWeight(p);if(room<=0.0){continue;}
    let ground=1.0-smoothstep(0.05,glooper.FogControls.y,p.y);let detail=horrorNoise(p*2.0+vec3<f32>(glooper.Time*0.06,0.0,glooper.Time*0.035));
    let density=room*(glooper.FogControls.z+glooper.FogControls.x*ground*mix(0.25,1.0,detail));let opacity=1.0-exp(-density*stride);var illumination=glooper.FogSky;
    for(var i=0;i<glooper.PointCount;i+=1){let lightDelta=glooper.PointData[i].xyz-p;let d=length(lightDelta);let r=glooper.PointData[i].w;
      if(r<=0.0||d>=r||glooper.PointColor[i].w<=0.0){continue;}var roomLight=0.0;
      for(var j=0;j<3;j+=1){let a=abs(p-glooper.Rooms[j].xyz);let b=abs(glooper.PointData[i].xyz-glooper.Rooms[j].xyz);if(all(a<glooper.Extents[j].xyz)&&all(b<glooper.Extents[j].xyz)){roomLight=1.0;}}
      let attenuation=pow(1.0-pow(d/r,4.0),2.0)/(1.0+d*d);illumination+=roomLight*glooper.PointColor[i].rgb*glooper.PointColor[i].w*attenuation*0.18;}
    if(glooper.Flash.w>0.0){let ray=p-glooper.Flash.xyz;let d=length(ray);let cone=smoothstep(glooper.SpotCone.y,glooper.SpotCone.x,dot(ray/max(d,0.001),glooper.FlashDirection));
      illumination+=glooper.FlashColor.rgb*glooper.FlashColor.w*cone*clamp(1.0-d/glooper.Flash.w,0.0,1.0)*0.3;}
    scatter+=transmission*opacity*illumination;transmission*=1.0-opacity;}
  return vec4<f32>(mix(source,source*transmission+scatter,glooper.Amount),1.0);
}
