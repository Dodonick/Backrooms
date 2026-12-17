export const worldVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in vec3 info;
uniform vec3 eye,right,up,forward;
uniform vec2 project;
uniform vec4 shift;
uniform vec3 collected;
out vec3 pos,N,col,extra;
void main(){
  pos=position;N=normal;col=albedo;extra=info;
  if(info.x==22. || info.x==24.) pos.z-=shift.y*.335;
  if(info.x==23.) pos.y+=shift.z*.46;
  if(info.x==26.) pos.y+=shift.x*.082;
  if((info.x==24. && collected.x>.5) || (info.x==25. && collected.y>.5)) pos.y-=8.;
  if(info.z==912. && collected.z>.5){
    vec2 center=vec2(-3.6,1.205);
    pos.xy=center+mat2(.994522,-.104528,.104528,.994522)*(pos.xy-center);
  }
  if(abs(info.z)==911.) pos.x+=sign(info.z)*smoothstep(0.,1.,shift.w)*.76;
  vec3 r=pos-eye;
  float z=dot(r,forward);
  gl_Position=vec4(dot(r,right)*project.x,dot(r,up)*project.y,1.00048*z-.059,z);
}`;
export const worldFragment = `#version 300 es
precision highp float;
in vec3 pos,N,col,extra;
uniform sampler2D wall,rug,tile,dirt,lightAtlas,tubes;
uniform vec4 extent,hallRange,spill;
uniform vec2 shadowPosition,leakOrigin,windowCenter;
uniform float hallDim,globalPower;
uniform vec3 eye,forward;
uniform vec4 wave,drift;
uniform float shade,upper,connectedLine,quality,stage,flash,failure,pulse,exposure,watcher;
uniform vec3 fault;
uniform vec3 taskLight;
uniform vec4 shift;
uniform vec3 collected;
out vec4 frag;
float hash(vec2 p){return fract(sin(dot(p,vec2(71.93,19.7)))*4375.55);}
float grid(vec2 uv,vec2 border) {
  vec2 edge=.5-abs(fract(uv)-.5);
  vec2 s=fwidth(uv)*.54+.0004;
  vec2 line=1.-smoothstep(border-s,border+s,edge);
  return max(line.x,line.y);
}
void main() {
  vec3 v=pos-eye;
  float d=length(v);
  vec3 ray=v/d;
  float m=floor(extra.x+.5),i=extra.y;
  vec3 albedo=col;
  vec3 glow=vec3(0.);
  vec2 xz=pos.xz;
  vec2 uv=vec2(pos.x+pos.z,pos.y);
  vec4 lm=texture(lightAtlas,(xz-extent.xy)/extent.zw);
  float cold=lm.a;
  vec3 sheen=vec3(0.);
  float grime=texture(dirt,(abs(N.y)>.5?xz:uv)/6.7).r;

  if(m==1.){
    cold=extra.z;
    vec3 paper=texture(wall,vec2(uv.x/1.46,-uv.y/2.1)).rgb;
    float ink=paper.r;
    i=1.01*i/(.94+.14*i);
    albedo=mix(vec3(.958,.907,.468),vec3(.633,.655,.362),ink);
    albedo*=1.+.58*(paper.g-.52)+.22*(paper.b-.5)+.095*(grime-.5);
    float raking=pow(1.-abs(dot(N,ray)),4.);
    sheen=vec3(.051,.049,.036)*raking*i*(ink+.42);
  }else if(m==13.){
    cold=extra.z;
    albedo=vec3(.817,.713,.421)*(1.+.44*(texture(wall,uv).g-.52));
    i=.92*i/(.94+.14*i);
  }else if(m==2.){
    float fabric=texture(rug,(abs(N.y)<.2?uv:xz)/1.74).r;
    float leak=max(0.,1.-length((xz-leakOrigin)*vec2(.195,.31)));
    float wet=smoothstep(.15,.83,leak*(.86+.84*texture(dirt,xz/6.).g));
    i=lm.r*(255./154.)*(.25+.75*lm.b);
    i=.92*i/(.84+.27*i);
    albedo*=(1.+(fabric-.67)*1.59+(grime-.5)*.11)*mix(vec3(1.),vec3(.60,.59,.56),wet);
    if(watcher>.5){
      vec2 shadow=(xz-shadowPosition)*vec2(3.,1.4);
      i*=1.-.81*exp(-dot(shadow,shadow));
    }
    float grazing=pow(1.-abs(ray.y),3.);
    albedo+=vec3(.054,.051,.041)*grazing;
    if(quality>.5){
      vec2 mirror=xz+ray.xz*(extra.z/max(.08,-ray.y));
      mirror+=vec2(fabric-.68,grime-.5)*.51;
      vec2 refl=(mirror-extent.xy)/extent.zw;
      float reflected=textureLod(tubes,refl,mix(2.85,1.04,wet)+d*.048).r;
      if(quality>1.5) reflected+=.54*textureLod(tubes,refl,3.3).r;
      sheen=vec3(1.,1.,.93)*reflected*(.067+.37*wet)*(.61+grazing)*smoothstep(.06,.68,i);
    }
  }else if(m==3.){
    vec2 cell=xz/1.2;
    float fiber=texture(tile,xz/4.8).r;
    float seam=grid(cell,vec2(.009));
    float inner=grid(cell,vec2(.005));
    i=lm.g*(255./177.)*(.42+.58*lm.b);
    i=.90*i/(.89+.31*i);
    albedo*=(1.+(fiber-.756)*1.44)*(1.-.57*seam+.28*inner);
    sheen=vec3(.047,.036,.018)*inner*i;
  }else if(m==4.){
    cold=col.b;
    vec2 t=extra.z>.5?xz.yx:xz;
    float a=fract(t.x/.6+.5);
    float tube=.54-.46*cos(a*12.56637);
    float louver=1.-.065*grid(t*vec2(58.,58.),vec2(.082));
    vec3 mercury=mix(vec3(1.18,1.158,1.085),vec3(1.06,1.17,1.25),cold);
    glow=mercury*(.95+.10*tube)*louver*min(1.14,i*1.87);
    albedo=vec3(.31,.305,.275)*(.8+.2*tube)*louver;
    i=.18+lm.g;
    if(extra.z>1.5 && upper>=0.) {
      vec2 h = pos.xy-vec2(-39.52+1.04*upper,3.71+.022*sin(upper*13.));
      float silhouette=min(length(h*vec2(1.,.72))-.079,
        length((h+vec2(.024,.49))*vec2(.97,.48))-.17);
      glow*=.1+.9*smoothstep(-.044,.088,silhouette);
    }
  }else if(m==5.){
    albedo*=.77+grime*.46;
    albedo+=vec3(.083)*pow(max(0.,1.-abs(dot(N,ray))),3.);
    vec3 shine=reflect(ray,N);
    sheen+=vec3(.13,.116,.094)*pow(max(0.,shine.y),13.)*i;
  }else if(m==6.){
    float on=1.-step(.4,abs(extra.z-stage));
    glow=col*on*(.45+pulse*1.3);
    albedo*=.31;
  }else if(m==7.){
    float on=step(extra.z-.1,stage);
    glow=col*on*(col.r>.4?1.36:.73);
    albedo*=.24;
  }else if(m==8.){
    vec2 cut=abs(N.y)>.67?xz:uv.yx;
    albedo*=.68+texture(dirt,vec2(cut.x*.86,cut.y*.17)).b*.61;
  }else if(m==15.){
    float nap=texture(rug,uv/1.26).r;
    albedo*=1.+(nap-.66)*1.27;
    i*=.70+lm.r*.86;
  }else if(m==16.){
    float folds=texture(dirt,uv*.94).b;
    albedo*=.727+.45*folds;
    i*=.38+lm.r*.87;
    sheen=vec3(.12,.097,.027)*pow(max(0.,reflect(ray,N).y),5.)*i;
  }else if(m==17.){
    float reflection=max(0.,reflect(ray,N).y);
    sheen=vec3(.106,.13,.142)*(.14+pow(reflection,4.));
  }else if(m==18.){
    albedo*=.54+.7*texture(wall,uv*2.7).g;
    i*=.64+lm.r*.62;
  }else if(m==19.){
    glow=col*i;
    albedo*=.32;
  }else if(m==14.){
    bool connected=abs(extra.z-connectedLine)<.1;
    albedo=connected ? vec3(.16,.88,.38) : col;
    glow=albedo*(connected ? 1.36 : .32);
  }else if(m==12.){
    vec3 mirror=reflect(ray,N);
    float grazing=pow(1.-abs(dot(ray,N)),3.);
    float strip=1.-smoothstep(.025,.25,abs(fract(pos.z*.45+pos.y*.32)-.5));
    float flare=pow(max(0.,mirror.y),6.);
    float band=1.-smoothstep(.028,.039,abs(abs(pos.y-1.026)-.086));
    frag=vec4(vec3(.77,.887,.856)*globalPower,.135+.34*grazing+.063*strip+.34*flare+.42*band);
    return;
  }else if(m==11.){
    // Frosted safety glass. A blurred shadow can only pass behind
    // the middle pane in the wet wing. Its position has slight parallax.
    vec2 pane=vec2(uv.x,pos.y);
    float wire=grid(pane*vec2(18.,18.),vec2(.032));
    float frost=texture(tile,pane/1.76).r;
    float shadow=0.;
    if(extra.z>.32 && extra.z<.4 && shade>=0.){
      vec2 relative=pos.xy-windowCenter+ray.xy*.24;
      relative.x+=.82-1.6*shade;
      float head=length((relative-vec2(.019,.12))*vec2(1.,.79));
      float shoulder=length((relative+vec2(.03,.52))*vec2(.84,.43));
      shadow=1.-smoothstep(.078,.22,min(head,shoulder-.056)+.042*(frost-.7));
    }
    float blinds=.86+.14*smoothstep(.2,.48,fract(pos.y*22.));
    float v=.58+grime*.58;
    float blind=extra.z>.9 ? (1.-step(1.5,stage)) : extra.z;
    glow=col*blind*v*blinds*(.71+.36*frost)*(1.-.24*wire)*(1.-.89*shadow);
    albedo*=.056;
    sheen=vec3(.036,.054,.047)*(.42+grime);
  }else if(m==10.){
    albedo*=.58+.32*cos(xz.y*146.)*(1.-smoothstep(.009,.049,fwidth(xz.y)));
  }
  if(m==0.||m==5.) i*=.12+.48*smoothstep(.01,.24,lm.r)+lm.r*.65;
  if(m==22.||m==23.)i*=.21+lm.r*.62;
  if(m==8.) i*=.67+lm.r*.88;
  if(all(lessThan(abs(pos.xz-taskLight.xz), vec2(3.75)))){
    vec3 wick=taskLight-pos;
    float falloff=max(0.,1.-.27*length(wick));
    glow+=vec3(1.,.616,.272)*albedo*(.17+.59*max(0.,dot(N,normalize(wick))))*falloff*falloff;
  }
  float badTube=1.-fault.z*exp(-.15*dot(xz-fault.xy,xz-fault.xy));
  float hall=smoothstep(hallRange.x,hallRange.y,pos.z)*(1.-smoothstep(hallRange.z,hallRange.w,pos.z));
  hall*=1.-smoothstep(2.,3.,abs(pos.x-3.));
  float power=globalPower*(1.-hall*hallDim);
  float front=wave.z-distance(xz,wave.xy);
  float passing=smoothstep(-.45,.38,front)*(1.-smoothstep(6.6,10.8,front));
  power*=1.-.964*passing*wave.w;
  float localGain=0.;
  if(drift.w>.5){
    vec2 offset=xz-drift.xy;
    localGain=drift.z*(1.-smoothstep(3.,8.,length(offset)));
    if(drift.w==1.)power*=1.-localGain*.988;
    if(drift.w==3. && m==2.){
      offset*=vec2(2.4,.74);
      power*=1.-drift.z*.81*exp(-dot(offset,offset));
    }
  }
  float circuit=power*badTube*failure;
  float sunlight=pow(max(0.,i),.62)*circuit;
  sunlight*=.92+.08*smoothstep(.06,.91,sunlight);
  vec3 base=albedo*sunlight;
  vec3 lit=base/(.75+base*.32);
  lit*=mix(vec3(1.047,1.005,.9),vec3(.928,.98,1.076),cold);
  // Cool olive falloff between the pools of warm light.
  lit*=mix(vec3(.875,.901,.806),vec3(1.),smoothstep(.18,1.12,sunlight));
  lit+=sheen*circuit;
  lit+=albedo*vec3(.026,.026,.024)+glow*(m==7.?1.:circuit);
  if(drift.w==2.)lit*=mix(vec3(1.),vec3(.39,.91,1.58),localGain);
  if(spill.w>0.)lit+=vec3(.074,.36,.19)*exp(-distance(pos,spill.xyz))*spill.w;
  if(flash>.001){
    float theta=max(0.,dot(ray,forward));
    float radius=sqrt(max(0.,2.-2.*theta));
    float cone=.7*pow(theta,39.)+.36*pow(theta,12.)+.095*pow(theta,3.);
    cone*=.78+.19*smoothstep(.26,.32,radius)-.45*smoothstep(.36,.44,radius)+.027*sin(radius*93.)+.087*exp(-abs(radius-.27)*50.);
    float beam=flash*cone*(.4+.6*abs(dot(ray,N)))/(1.+.037*d*d);
    lit+=vec3(1.06,1.17,1.32)*beam*(.065+.99*albedo)*(m==16.?.56:1.);
  }
  if(m==2.&&N.y>.99)lit*=extra.y;
  if(m!=4.&&m!=7.)lit-=.72*max(vec3(0.),lit-.91);
  if(m==20.)lit=col;
  if(m==21.||m==27.){
    float raster=.88+.12*sin(525.*pos.y);
    lit=col*(.065+shift.x*raster);
  }
  if(m==28.)lit=mix(vec3(.10,.065,.028),col,collected.z);
  if(shift.x>0. && pos.z>35. && pos.x>12. && pos.x<19.2){
    vec3 reach=pos-vec3(15.78,1.31,39.16);
    float falloff=max(0.,1.-dot(reach,reach)*.052);
    lit+=albedo*falloff*falloff*(vec3(.11,.18,.146)+vec3(.064,.42,.3)/(1.+dot(reach,reach)*2.8));
  }
  float fog=1.-exp(-d*d*.00044);
  lit=mix(lit,mix(vec3(.58,.545,.369),vec3(.446,.464,.387),cold)*(.12+.88*power),fog);
  float emitter = m==4. ? clamp(glow.g*circuit,0.,1.) : 0.;
  frag=vec4(lit*exposure,emitter);
}`;
export const screenVertex = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
export const screenFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D frame;
uniform vec2 size;
uniform float quality,time,film,noiseBurst,fade;
out vec4 frag;
float hash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
void main(){
  vec2 q=uv*2.-1.;
  float r=dot(q,q);
  vec2 p=.5+q*.5*(1.+film*(r*.031-.058));
  float seed=floor(time*30.);
  float hum=hash(vec2(seed,floor(uv.y*210.)))-.5;
  float strip=1.-smoothstep(.0,.046,abs(fract(time*.43)-p.y));
  p.x+=hum*(film*.00044+noiseBurst*(.021+strip*.12));
  vec2 aberration=(film*.00089*r+noiseBurst*.012)*q;
  vec3 rgb=texture(frame,p).rgb;
  if(quality>.5){
  rgb.r=texture(frame,p+aberration).r;
  rgb.b=texture(frame,p-aberration).b;
  vec3 soft=textureLod(frame,p,1.5).rgb;
  vec4 bloom=textureLod(frame,p,3.8);
  vec4 air=textureLod(frame,p,5.4);
  vec3 halo=bloom.rgb;
  vec3 wide=air.rgb;
  rgb=mix(rgb,soft,.105*film);
  rgb+=vec3(1.,.982,.831)*(.165*bloom.a+.193*air.a);
  rgb+=max(halo-.84,0.)*.32+max(wide-.79,0.)*.19;
  if(quality>1.5){
    vec3 streak=textureLod(frame,p+vec2(.025,0.),4.).rgb+textureLod(frame,p-vec2(.025,0.),4.).rgb;
    rgb+=max(streak-1.54,0.)*.11;
  }
  }
  rgb=(rgb-.29)*1.07+.287;
  rgb*=1.-(.045+.048*film)*r;
  float grain=hash(gl_FragCoord.xy+vec2(seed*104.,seed))-.5;
  rgb+=film*(.061*grain+.013*hum-.006*sin(uv.y*size.y*3.14159)+.013*strip*grain);
  rgb+=noiseBurst*(grain*.43+hum*.13+strip*.26);
  frag=vec4(max(vec3(.016,.014,.009),rgb)*fade,1.);
}`;
