// @parameter WaterTime float 1 both
// @parameter WaterWave vector4 1 both
// @parameter WaterOceanBounds vector4 1 both
// @parameter WaterOceanBed vector4 1 both
// @parameter WaterOceanShape vector4 1 both
// @parameter WaterOceanLevel float 1 both
struct WaterSurface{position:vec3<f32>,normal:vec3<f32>,}
const WAVE_DIRECTIONS=array<vec2<f32>,5>(vec2<f32>(0.92,0.38),vec2<f32>(-0.45,0.89),vec2<f32>(0.68,-0.73),vec2<f32>(-0.98,-0.19),vec2<f32>(0.25,0.97));
const WAVE_LENGTHS=array<f32,5>(24.0,13.0,7.0,4.2,38.0);
const WAVE_AMPLITUDES=array<f32,5>(1.25,0.62,0.31,0.14,0.85);
const WAVE_STEEPNESS=array<f32,5>(0.42,0.30,0.22,0.15,0.18);
const WAVE_SPEEDS=array<f32,5>(0.95,1.45,2.05,2.85,0.65);
fn coastRadius(angle:f32)->f32{
  let halfSize=(glooper.WaterOceanBounds.zw-glooper.WaterOceanBounds.xy)*0.5;let direction=vec2<f32>(cos(angle),sin(angle));
  let variation=1.0+0.5*sin(3.0*angle+0.7)+0.3*sin(5.0*angle-1.2)+0.2*sin(9.0*angle+2.1);
  return glooper.WaterOceanShape.x/length(direction/halfSize)+glooper.WaterOceanShape.y*variation;
}
fn shoreDistance(p:vec2<f32>)->f32{let delta=p-(glooper.WaterOceanBounds.xy+glooper.WaterOceanBounds.zw)*0.5;return length(delta)-coastRadius(atan2(delta.y,delta.x));}
fn shoreGradient(p:vec2<f32>)->vec2<f32>{
  let delta=p-(glooper.WaterOceanBounds.xy+glooper.WaterOceanBounds.zw)*0.5;let radius=max(length(delta),0.001);let angle=atan2(delta.y,delta.x);
  let direction=delta/radius;let halfSize=(glooper.WaterOceanBounds.zw-glooper.WaterOceanBounds.xy)*0.5;let ellipse=1.0/length(direction/halfSize);
  var derivative= -direction.x*direction.y*(1.0/(halfSize.y*halfSize.y)-1.0/(halfSize.x*halfSize.x))*ellipse*ellipse*ellipse*glooper.WaterOceanShape.x;
  derivative+=glooper.WaterOceanShape.y*(1.5*cos(3.0*angle+0.7)+1.5*cos(5.0*angle-1.2)+1.8*cos(9.0*angle+2.1));
  return direction-derivative*vec2<f32>(-direction.y,direction.x)/radius;
}
fn bedHeight(p:vec2<f32>)->f32{let t=clamp((shoreDistance(p)-glooper.WaterOceanBed.y)/(glooper.WaterOceanBed.w-glooper.WaterOceanBed.y),0.0,1.0);return mix(glooper.WaterOceanBed.x,glooper.WaterOceanBed.z,t*t*(3.0-2.0*t));}
fn oceanSurface(p:vec3<f32>)->WaterSurface{
  var displacement=vec3<f32>(0.0);var dx=vec3<f32>(0.0);var dz=vec3<f32>(0.0);let time=glooper.WaterTime*glooper.WaterOceanShape.w;
  for(var i=0;i<5;i+=1){let direction=normalize(WAVE_DIRECTIONS[i]);let k=6.28318530718/WAVE_LENGTHS[i];
    let phase=k*dot(direction,p.xz)+time*WAVE_SPEEDS[i];let s=sin(phase);let c=cos(phase);let amplitude=WAVE_AMPLITUDES[i]*glooper.WaterWave.x/3.17;
    displacement+=vec3<f32>(direction.x*c*WAVE_STEEPNESS[i],s,direction.y*c*WAVE_STEEPNESS[i])*amplitude;
    let derivative=vec3<f32>(-direction.x*s*WAVE_STEEPNESS[i],c,-direction.y*s*WAVE_STEEPNESS[i])*amplitude*k;dx+=derivative*direction.x;dz+=derivative*direction.y;}
  let distance=shoreDistance(p.xz);let t=clamp((distance-glooper.WaterOceanBed.y)/(glooper.WaterOceanBed.w-glooper.WaterOceanBed.y),0.0,1.0);
  let depth=glooper.WaterOceanLevel-bedHeight(p.xz);let u=clamp(depth/4.0,0.0,1.0);let fade=u*u*(3.0-2.0*u);
  let bedSlope=shoreGradient(p.xz)*(glooper.WaterOceanBed.z-glooper.WaterOceanBed.x)*6.0*t*(1.0-t)/(glooper.WaterOceanBed.w-glooper.WaterOceanBed.y);
  let fadeSlope= -bedSlope*(6.0*u*(1.0-u)/4.0);var tangentX=vec3<f32>(1,0,0)+dx*fade+displacement*fadeSlope.x;var tangentZ=vec3<f32>(0,0,1)+dz*fade+displacement*fadeSlope.y;
  var position=p+displacement*fade;let entry=clamp((depth+0.65)/0.6,0.0,1.0);let exit=clamp((depth-1.0)/4.0,0.0,1.0);
  let entryFade=entry*entry*(3.0-2.0*entry);let exitFade=exit*exit*(3.0-2.0*exit);let envelope=entryFade*(1.0-exitFade);
  let envelopeDerivative=6.0*entry*(1.0-entry)/0.6*(1.0-exitFade)-entryFade*6.0*exit*(1.0-exit)/4.0;
  let along=dot(p.xz,vec2<f32>(0.013,0.017));let phase=distance*0.38+time*5.6+0.25*sin(along);let surge=glooper.WaterWave.x*0.85;
  let phaseGradient=shoreGradient(p.xz)*0.38+0.25*cos(along)*vec2<f32>(0.013,0.017);
  let surgeGradient=surge*(-bedSlope*envelopeDerivative*sin(phase)+envelope*cos(phase)*phaseGradient);
  position.y+=surge*envelope*sin(phase);tangentX.y+=surgeGradient.x;tangentZ.y+=surgeGradient.y;return WaterSurface(position,normalize(cross(tangentZ,tangentX)));
}
fn waterSurface(p:vec3<f32>,uv:vec2<f32>)->WaterSurface{
  if(glooper.WaterWave.w>1.5){return oceanSurface(p);}let edge=select(1.0,clamp((1.0-length(uv*2.0-1.0))*4.0,0.0,1.0),glooper.WaterWave.w<0.5);
  let a=p.x*0.8+p.z*0.37+glooper.WaterTime*1.1;let b=p.x*0.37-p.z*0.8-glooper.WaterTime*0.8;
  let height=(sin(a)*0.65+sin(b)*0.35)*glooper.WaterWave.x*edge;
  let gradient=glooper.WaterWave.x*edge*(0.65*cos(a)*vec2<f32>(0.8,0.37)+0.35*cos(b)*vec2<f32>(0.37,-0.8));
  return WaterSurface(p+vec3<f32>(0,height,0),normalize(vec3<f32>(-gradient.x,1,-gradient.y)));
}
