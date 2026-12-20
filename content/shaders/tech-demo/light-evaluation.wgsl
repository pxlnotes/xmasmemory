fn directLighting(position:vec3<f32>,n:vec3<f32>,v:vec3<f32>,albedo:vec3<f32>,metallic:f32,roughness:f32,receiveSun:bool,cloudReceiver:f32)->vec3<f32>{
  var sum=vec3<f32>(0);
  for(var i=0;i<glooper.DirectionCount;i++){
    let l=normalize(-glooper.DirectionData[i].value);var visibility=1.0;if(i==0){if(receiveSun){visibility=sunShadow(position,n,l);}visibility*=cloudVisibility(position,cloudReceiver);}
    let c=glooper.DirectionColor[i];let contribution=select(vec2<f32>(1),glooper.DirectionContribution[i].value,EXTENDED_RENDERING);
    sum+=brdf(albedo,metallic,roughness,n,v,l,c.rgb*c.a*visibility,contribution);
  }
  for(var i=0;i<glooper.PointCount;i++){
    let delta=glooper.PointData[i].xyz-position;let d=length(delta);let l=delta/max(d,0.0001);let c=glooper.PointColor[i];
    let contribution=select(vec2<f32>(1),glooper.PointContribution[i].value,EXTENDED_RENDERING);
    sum+=brdf(albedo,metallic,roughness,n,v,l,c.rgb*c.a*falloff(d,glooper.PointData[i].w)*pointShadow(i,position,n,l),contribution);
  }
  for(var i=0;i<glooper.SpotCount;i++){
    let delta=glooper.SpotData[i].xyz-position;let d=length(delta);let l=delta/max(d,0.0001);let c=glooper.SpotColor[i];let cones=glooper.SpotCone[i].value;
    let cone=clamp((dot(-l,normalize(glooper.SpotDirection[i].value))-cones.y)/max(cones.x-cones.y,0.0001),0.0,1.0);
    let contribution=select(vec2<f32>(1),glooper.SpotContribution[i].value,EXTENDED_RENDERING);
    sum+=brdf(albedo,metallic,roughness,n,v,l,c.rgb*c.a*falloff(d,glooper.SpotData[i].w)*cone*cone*spotShadow(i,position,n,l),contribution);
  }
  return sum+styleRim(n,v);
}
