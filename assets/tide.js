// A small GPU seascape. The horizon, light source and reflections move with the instrument.
function makeTide(canvas, refresh) {
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.random() * 256;

  let gpu = null;
  let webgl = null;
  let usingFallback = false;
  let timeout;
  const original = canvas;
  function startWebGL() {
    try {
      webgl = makeWebGLTide(original, pixels);
    } catch (error) {
      console.warn('Static sky', error);
    }
    refresh();
  }

  function fallback() {
    if (usingFallback) return;
    usingFallback = true;
    clearTimeout(timeout);
    if (gpu) {
      canvas.replaceWith(original);
      canvas = original;
      gpu.dispose();
      gpu = null;
    }
    original.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      webgl = null;
    });
    original.addEventListener('webglcontextrestored', startWebGL);
    startWebGL();
  }

  // Each canvas can have only one context type. Keep the original available
  // for WebGL even if the device fails after the first successful frame.
  if (navigator.gpu && typeof makeGpuTide === 'function') {
    const candidate = original.cloneNode(false);
    timeout = setTimeout(fallback, 1500);
    makeGpuTide(candidate, pixels, fallback).then((renderer) => {
      clearTimeout(timeout);
      if (!renderer) return fallback();
      if (usingFallback) return renderer.dispose();
      gpu = renderer;
      canvas = candidate;
      original.replaceWith(canvas);
      refresh();
    }).catch(fallback);
  } else {
    fallback();
  }

  return (state) => {
    if (!gpu && !webgl) return;
    const { width, height } = state;
    if (!width || !height) return;
    const ratio = Math.min(1.25, Math.sqrt(1800000 / (width * height)));
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (gpu) {
      try {
        gpu.draw(state);
      } catch {
        fallback();
      }
    } else {
      webgl(state);
    }
  };
}

function makeWebGLTide(canvas, pixels) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(position,0.,1.);
      uv=position*vec2(.5,-.5)+.5;
    }`;

  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform vec2 resolution, center, drift;
    uniform float radius, time, horizon, beat;
    uniform vec3 sky, fire;
    uniform sampler2D seed;

    float noise(vec2 p){
      vec2 f=fract(p);
      return texture2D(seed,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float cloud(vec2 p){
      float a=0.,w=.5;
      for(int i=0;i<6;i++){
        a+=w*noise(p);
        p=mat2(1.51,1.36,-1.36,1.51)*p+4.4;
        w*=.51;
      }
      return a;
    }
    float ridge(float x,float offset){
      float d=0.,s=.55;
      for(int i=0;i<8;i++){
        d+=s*(noise(vec2(x,offset))-.45);
        x=x*2.11+11.3;
        s*=.53;
      }
      return d;
    }
    // Project multiple travelling wave fronts onto the sea plane.
    float waves(vec2 p){
      vec2 w=vec2(time*.32,time*.5);
      p.y+=sin(p.x*1.3+time*.67)*.21+sin(p.x*3.1-time*.3)*.09;
      float a=noise(p-w)*.52;
      a+=noise(p*2.07+w+1.8*a)*.27;
      a+=noise(p*4.27-w*1.4+1.5*a)*.14;
      return a+noise(p*9.1+w*2.+1.9*a)*.07;
    }
    void main(){
      vec2 p=(uv-center)*resolution/radius;
      vec2 q=(uv-center)*vec2(resolution.x/resolution.y,1.);
      float y=horizon-uv.y, r=length(p), x=q.x;
      float a=atan(p.y,p.x);
      float t=time*.032;
      float halo=exp(-.67*r*r);
      float band=exp(-3.*abs(y));
      float sun=exp(-abs(x)*5.);
      vec3 dark=vec3(.009,.017,.038);
      vec3 c;
      if(y>0.){
        vec2 z=q*3.6+vec2(5.22,13.6)+drift*.04;
        float n=cloud(z+vec2(t,0.));
        float v=cloud(z*2.7+vec2(n+.2*t,n-.36*t));
        float dust=cloud(z*9.+v*1.7+vec2(.4*t,0.));
        float mist=smoothstep(.21,.96,n*.43+v*.42+dust*.28);
        float veil=exp(-2.3*abs(p.y-.48+.4*sin(1.4*p.x)+2.*(n-.51)));
        float light=.08+band*.48+halo*.9+veil*.48;
        c=dark+sky*light*(.1+mist*mist*1.46);
        c+=mix(sky,fire,.54)*pow(1.-min(1.,abs(r-1.)),4.)*mist*.31;
        // A softly moving fan of light behind the brasswork.
        float beam=noise(vec2(sin(a)*49.+t,cos(a)*49.));
        beam=.67*beam+.33*noise(vec2(sin(a)*154.,cos(a)*154.+t));
        c+=fire*(.11+beam*beam*.48+beat*.18)*exp(-1.8*abs(r-.56))*mist;
        c+=mix(sky,fire,.24+sun*.66)*exp(-16.*y)*(.58+sun*.67)*(.45+mist);
        c+=fire*sun*exp(-60.*y);
        // A rift through the star clouds, with warm galactic dust on one side.
        vec2 g=vec2(uv.x,uv.y)+drift*.009;
        float arm=g.y-.91+1.22*g.x-.09*sin(5.*g.x+t);
        float axis=arm+.15*(v-.5)+.077*(dust-.5);
        float core=exp(-14.*abs(axis));
        float haze=exp(-4.6*abs(arm));
        float filaments=cloud(z*23.+vec2(v,dust)*3.5);
        float gas=smoothstep(.28,.81,filaments*.46+dust*.29+v*.25);
        float lane=1.-.9*exp(-75.*abs(axis+.08*(filaments-.52)));
        float grain=texture2D(seed,(uv*resolution+drift*4.)/256.).r;
        vec3 nebula=mix(vec3(.32,.17,.69),vec3(.10,.62,1.),smoothstep(-.13,.14,arm));
        float space=smoothstep(.06,.35,abs(uv.y-.43)+.9*abs(uv.x-.24));
        c+=space*lane*(nebula*haze*gas+vec3(1.,.74,.51)*core*gas*1.75);
        c+=vec3(1.,.88,.8)*space*(core+.3*haze)*pow(grain,28.)*(.14+gas);
        // The highest possible ridge, including the soft edge, is below .13.
        if (y < .13) {
          // Distant layers of broken coast, each with its own speed.
          for(int i=0;i<3;i++){
            float k=float(i);
            float h=(.075-.021*k)*(.66+ridge(x*6.+drift.x*.019*k,23.4+k*3.71)*1.61);
            h*=1.-.84*sun;
            vec3 rock=mix(dark,sky,.18-.081*k)+fire*(.18-.08*k)*sun;
            rock+=sky*.052*exp(-y*53.);
            c=mix(c,rock,1.-smoothstep(h-.001,h+.001,y));
          }
        }
      } else {
        float d=-y/(1.-horizon);
        float depth=1./(.085+d);
        vec2 pos=vec2(x*8.*depth,depth*19.);
        float w=waves(pos);
        float slope=w-waves(pos+vec2(.03,.38));
        float spec=clamp(.29+w*.35+slope*1.42,0.,1.);
        float path=exp(-abs(x)*9./(.33+.86*d+.28*w));
        float flicker=smoothstep(.56,.86,spec);
        c=dark*.89+sky*(.06+.62*spec*spec)*(.58+.55*sun);
        c+=fire*path*(.1+1.7*flicker+.54*spec*spec);
        c+=mix(sky,vec3(.86,.95,1.),.33)*flicker*flicker*(.24+.77*sun);
        c+=mix(sky*.24,fire,sun)*.44*exp(-13.*d);
        float swell=sin(x*11.+d*28.+time*.52+2.*sin(x*6.-time*.32)+w*2.);
        float foam=pow(max(0.,swell),4.)*(.08+flicker*.91);
        c+=vec3(.025,.8,.88)*(foam+.1*spec)*(.8-.55*d);
        c*=1.-.84*smoothstep(.13,1.1,d);
      }
      // Broken basalt spires at the waterline, with rippled reflections.
      if(abs(y)<.22){
        float coast=uv.x+.007*drift.x;
        if(y<0.)coast+=.019*(noise(vec2(x*8.,y*264.+time*.5))-.5);
        float stack=.0;
        for(int i=0;i<7;i++){
          float f=float(i);
          float loc=f<4.?.026+f*.047:.91+(f-5.)*.054;
          float a1=.046+.105*pow(.5+.5*cos(f*2.6),2.);
          float b1=.012+.019*(sin(f*7.6)*.5+.5);
          float span=abs(coast-loc-y*.12)/b1;
          stack=max(stack,a1*exp(-pow(span,2.6)));
        }
        stack*=.81+.37*noise(vec2(coast*139.,4.))+.18*noise(vec2(coast*512.,1.));
        float shore=1.-smoothstep(stack,stack+.0014,abs(y));
        c=mix(c,vec3(.006,.014,.033)+sky*.03,shore*(y>0.?1.:.73*exp(y*20.)));
      }
      float shade=smoothstep(-2.6,-.9,p.x);
      c*=mix(.48,1.,shade+.35*band*(1.-shade));
      c*=1.-.45*pow(length(uv-.5)*1.4,3.);
      c+=(texture2D(seed,gl_FragCoord.xy/256.).g-.5)*.043;
      gl_FragColor=vec4(c,1.);
    }`;

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vertexIndex = gl.getAttribLocation(program, 'position');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(vertexIndex);
  gl.vertexAttribPointer(vertexIndex, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const u = {};
  for (const name of ['resolution', 'center', 'drift', 'time', 'horizon', 'radius', 'sky', 'fire', 'beat']) {
    u[name] = gl.getUniformLocation(program, name);
  }

  return ({ width, height, x, y, radius, horizon, dx, dy, time, sky, fire, bass }) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.resolution, width, height);
    gl.uniform2f(u.center, x / width, y / height);
    gl.uniform2f(u.drift, dx, dy);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.horizon, horizon);
    gl.uniform1f(u.radius, radius);
    gl.uniform1f(u.beat, bass);
    gl.uniform3fv(u.sky, sky);
    gl.uniform3fv(u.fire, fire);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
