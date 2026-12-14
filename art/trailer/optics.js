import * as T from 'three'
// Lens pass over the *actual* camera depth, plus halation on the brass highlights.
export function optics(w,h){
  const target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),samples:4})
  const uniforms={colour:{value:target.texture},zBuffer:{value:target.depthTexture},distanceFocus:{value:5},apertureSize:{value:8},time:{value:0},stop:{value:1}}
  const post=new T.ShaderMaterial({uniforms,vertexShader:`
    varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
    uniform sampler2D colour,zBuffer;
    uniform float distanceFocus, apertureSize, time, stop;
    varying vec2 v;
    float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    vec3 sampleAt(vec2 p){return texture2D(colour,p).rgb;}
    void main(){
      vec2 p=v-.5;
      float depth=texture2D(zBuffer,v).r;
      float z=6.5/(65.-depth*64.9);
      float r=min(20.,abs(1.-distanceFocus/z)*apertureSize);
      vec3 col=sampleAt(v);
      if(r>.6){
        vec3 accum=vec3(0.);
        float weight=0.;
        float a=rand(gl_FragCoord.xy)*6.28;
        for(int i=0;i<23;i++){
          float rad=sqrt((float(i)+.5)/23.);
          vec2 offset=vec2(cos(a)/1920.,sin(a)/1080.)*rad*r;
          vec3 pixel=sampleAt(v+offset);
          float light=1.+3.*smoothstep(.56,1.75,max(pixel.r,max(pixel.g,pixel.b)));
          accum+=pixel*light; weight+=light; a+=2.39996;
        }
        col=mix(col,accum/weight,smoothstep(.6,1.45,r));
      }
      col*=stop*(1.-smoothstep(.16,.8,length(p*vec2(.95,1.18)))*.85);
      col=1.-exp(-col*1.33);
      col=pow(max(col,vec3(0.)),vec3(.487,.484,.47));
      col.r*=1.055;
      col+=vec3(.004,.012,.021)*(1.-smoothstep(.05,.52,col.r));
      col+=(rand(gl_FragCoord.xy+fract(time*3.45)*321.)-.5)*.027;
      gl_FragColor=vec4(col,1.);
    }`})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),post))
  return (s,t,focus,blur,exp)=>{
    const gl=s.render
    s.backTarget.setSize(768,432)
    s.blurTarget.setSize(768,432)
    s.blur.uniforms.px.value.set(1/768,1/432)
    gl.setRenderTarget(s.backTarget);gl.clear()
    gl.render(s.back,s.camera)
    gl.setRenderTarget(s.blurTarget);gl.clear()
    gl.render(s.blurScene,s.blurCamera)
    gl.setRenderTarget(target);gl.clear()
    gl.render(s.room,s.camera)
    gl.setRenderTarget(null);gl.clear()
    uniforms.time.value=t;uniforms.stop.value=exp
    uniforms.distanceFocus.value=focus;uniforms.apertureSize.value=blur
    gl.render(scene,camera)
  }
}
