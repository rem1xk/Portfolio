/* The background is one bounded GPU pass. Content and video stay outside it. */
(() => {
 const host=document.querySelector('.atmosphere');
 if(!host)return;
 const pauseFallback=()=>document.body.classList.toggle("background-paused",document.hidden);
 document.addEventListener("visibilitychange",pauseFallback);pauseFallback();
 const canvas=document.createElement('canvas');canvas.id='flow-background';host.append(canvas);
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false});
 if(!gl){canvas.remove();return;}
 const vertex='attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
 const fragment=`precision highp float;
 uniform vec2 resolution;uniform float time;uniform vec2 pointer;uniform float strength;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float field(vec2 p,vec2 center,vec2 size,float phase){
  vec2 d=(p-center)/size;float angle=atan(d.y,d.x);
  float ripple=1.+.065*sin(angle*3.+time*.36+phase)+.035*cos(angle*5.-time*.24);
  return exp(-dot(d,d)*2.6/ripple);
 }
 void main(){
  vec2 uv=gl_FragCoord.xy/resolution;vec2 cursor=pointer;
  float aspect=resolution.x/resolution.y;
  vec2 delta=(uv-cursor)*vec2(aspect,1.);float dist=length(delta);
  float radius=min(.23,170./resolution.y);float lens=exp(-pow(dist/radius,2.)*2.);
  // Radial refraction expands the field beneath the pointer, without a hard rim.
  vec2 warped=uv-(uv-cursor)*lens*.32*strength;
  float t=time;
  vec2 g1=vec2(.05+.18*sin(t*.19),.91+.17*cos(t*.14));
  vec2 v1=vec2(.88+.16*cos(t*.16),.86+.19*sin(t*.18));
  vec2 g2=vec2(.98+.16*sin(t*.15+2.),.05+.22*cos(t*.17+1.));
  vec2 v2=vec2(.13+.20*cos(t*.17+3.),.04+.18*sin(t*.14+2.));
  vec3 color=vec3(.045,.043,.058);
  color+=vec3(.29,.38,.002)*(field(warped,g1,vec2(.52,.58),0.)+field(warped,g2,vec2(.45,.53),2.));
  color+=vec3(.20,.035,.33)*(field(warped,v1,vec2(.54,.58),1.)+field(warped,v2,vec2(.49,.52),4.));
  // Soft interference contours echo the supplied violet/mint reference.
  // They follow the moving color fields rather than adding separate objects.
  vec2 sheenUV=warped+vec2(sin(warped.y*9.+t*.23),cos(warped.x*8.-t*.19))*.018;
  float surface=field(sheenUV,v1,vec2(.54,.58),1.)+field(sheenUV,v2,vec2(.49,.52),4.)
              +.60*field(sheenUV,g1,vec2(.52,.58),0.)+.60*field(sheenUV,g2,vec2(.45,.53),2.);
  float violetBand=exp(-pow((surface-.30)/.065,2.));
  float mintBand=exp(-pow((surface-.38)/.038,2.));
  float innerBand=exp(-pow((surface-.54)/.07,2.));
  float trough=exp(-pow((surface-.45)/.055,2.));
  float sheen=.65+.35*sin(warped.x*5.+warped.y*4.+t*.16);
  color+=vec3(.105,.026,.16)*violetBand*sheen;
  color+=vec3(.024,.085,.062)*mintBand*sheen;
  color+=vec3(.036,.016,.055)*innerBand;
  color-=vec3(.028,.023,.032)*trough;
  // A restrained highlight/shade pair makes the refracted field read as convex.
  color+=vec3(.035,.025,.045)*lens*strength;
  color-=vec3(.016)*lens*strength*dot(normalize(delta+vec2(.0001)),normalize(vec2(1.,-1.)));
  // Grain is attached to the surface: radial displacement opens a quiet centre.
  float push=exp(-pow(dist/radius,2.)*1.6)*strength;
  vec2 grainUV=gl_FragCoord.xy-normalize(delta+vec2(.0001))*push*32.;
  float grain=hash(floor(grainUV));
  float clearing=1.-.94*exp(-pow(dist/(radius*.58),2.)*2.)*strength;
  color+=(grain-.5)*.025*clearing;
  gl_FragColor=vec4(max(color,vec3(0.)),1.);
 }`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}return s;}
 const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
 if(!vs||!fs){canvas.remove();return;}
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){canvas.remove();return;}
 gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const pos=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 const uniforms=Object.fromEntries(['resolution','time','pointer','strength'].map(k=>[k,gl.getUniformLocation(program,k)]));
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)'),finePointer=matchMedia('(hover: hover) and (pointer: fine)');
 let x=.5,y=.5,targetX=.5,targetY=.5,amount=0,targetAmount=0,raf=0,last=0,elapsed=0,lost=false;
 function resize(){const ratio=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);gl.viewport(0,0,canvas.width,canvas.height);draw();}
 function draw(){gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);gl.uniform1f(uniforms.time,elapsed);gl.uniform2f(uniforms.pointer,x,y);gl.uniform1f(uniforms.strength,amount);gl.drawArrays(gl.TRIANGLES,0,6);}
 function frame(now){raf=0;if(document.hidden||reducedMotion.matches||lost)return;if(!last)last=now;const dt=Math.min((now-last)/1000,.08);if(dt>=1/30){last=now;elapsed+=dt;const ease=1-Math.exp(-dt*9);x+=(targetX-x)*ease;y+=(targetY-y)*ease;amount+=(targetAmount-amount)*ease;draw();}raf=requestAnimationFrame(frame);}
 function resume(){cancelAnimationFrame(raf);last=0;if(!lost&&!document.hidden&&!reducedMotion.matches)raf=requestAnimationFrame(frame);else{amount=0;draw();}}
 window.addEventListener('pointermove',e=>{if(!finePointer.matches||reducedMotion.matches||e.pointerType==='touch')return;targetX=e.clientX/innerWidth;targetY=1-e.clientY/innerHeight;targetAmount=1;},{passive:true});
 document.documentElement.addEventListener('pointerleave',()=>targetAmount=0);window.addEventListener('blur',()=>targetAmount=0);
 document.addEventListener('visibilitychange',resume);reducedMotion.addEventListener('change',resume);finePointer.addEventListener('change',()=>targetAmount=0);
 let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,100)});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;cancelAnimationFrame(raf);host.classList.remove('gpu-background');canvas.remove();});
 resize();host.classList.add('gpu-background');resume();
})();
