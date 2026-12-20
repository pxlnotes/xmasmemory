// @parameter PortalClipMode int 1 fragment
// @parameter PortalPlane vector4 1 fragment
// @parameter PortalOpening vector4 1 fragment
// @parameter PortalEye vector3 1 fragment
struct PortalSegment{start:vec3<f32>,end:vec3<f32>,}
fn portalSegment(originalStart:vec3<f32>,originalEnd:vec3<f32>)->PortalSegment{
  var result=PortalSegment(originalStart,originalEnd);if(glooper.PortalClipMode==0){return result;}
  result.start=glooper.PortalEye;let ray=result.end-result.start;let denominator=dot(ray,glooper.PortalPlane.xyz);var t= -1.0;
  if(abs(denominator)>0.000001){t= -dot(vec4<f32>(result.start,1.0),glooper.PortalPlane)/denominator;}
  let hit=result.start+ray*t;let crossing=t>=0.0&&t<=1.0&&abs(hit.x-glooper.PortalOpening.x)<=glooper.PortalOpening.z&&hit.y>=glooper.PortalOpening.y&&hit.y<=glooper.PortalOpening.w;
  if(glooper.PortalClipMode==1){if(crossing&&denominator>0.0){result.end=hit;}}
  else{if(crossing&&denominator<0.0){result.start=hit;}else{result.end=result.start;}}
  return result;
}
