// The same landscape as tide.js. Only the distant ridges are one-dimensional:
// compute their three heights once per column, then shade the sky and water.
const tideShader = /* wgsl */ `
struct Frame {
  resolution: vec2f,
  frameSize: vec2f,
  center: vec2f,
  drift: vec2f,
  sky: vec3f,
  beat: f32,
  fire: vec3f,
  time: f32,
  radius: f32,
  horizon: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;
@group(0) @binding(1) var seed: texture_2d<f32>;
@group(0) @binding(2) var repeatLinear: sampler;
@group(0) @binding(3) var<storage, read_write> coastOut: array<vec4f>;
@group(0) @binding(4) var<storage, read> coastIn: array<vec4f>;

fn sampleSeed(p: vec2f) -> vec4f {
  return textureSampleLevel(seed, repeatLinear, p / 256.0, 0.0);
}

fn valueNoise(p: vec2f) -> f32 {
  let f = fract(p);
  return sampleSeed(floor(p) + f*f*(vec2f(3.0) - 2.0*f) + vec2f(0.5)).r;
}

fn ridge(start: f32, offset: f32) -> f32 {
  var x = start;
  var height = 0.0;
  var weight = 0.55;
  for (var i = 0; i < 8; i++) {
    height += weight * (valueNoise(vec2f(x, offset)) - 0.45);
    x = x*2.11 + 11.3;
    weight *= 0.53;
  }
  return height;
}

@compute @workgroup_size(64)
fn coastline(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(frame.frameSize.x)) { return; }
  let u = (f32(id.x) + 0.5) / frame.frameSize.x;
  let x = (u - frame.center.x) * frame.resolution.x / frame.resolution.y;
  let sun = exp(-abs(x)*5.0);
  var heights: vec3f;
  for (var i = 0; i < 3; i++) {
    let k = f32(i);
    let h = ridge(x*6.0 + frame.drift.x*0.019*k, 23.4 + k*3.71);
    heights[i] = (0.075 - 0.021*k) * (0.66 + h*1.61) * (1.0 - 0.84*sun);
  }
  coastOut[id.x] = vec4f(heights, sun);
}

fn cloud(start: vec2f) -> f32 {
  var p = start;
  var density = 0.0;
  var weight = 0.5;
  for (var i = 0; i < 6; i++) {
    density += weight * valueNoise(p);
    p = mat2x2f(1.51, 1.36, -1.36, 1.51)*p + vec2f(4.4);
    weight *= 0.51;
  }
  return density;
}

fn waves(pos: vec2f) -> f32 {
  let t = frame.time;
  let w = vec2f(t*0.32, t*0.5);
  let p = pos + vec2f(0.0, sin(pos.x*1.3+t*0.67)*0.21 + sin(pos.x*3.1-t*0.3)*0.09);
  var a = valueNoise(p-w)*0.52;
  a += valueNoise(p*2.07+w+vec2f(1.8*a))*0.27;
  a += valueNoise(p*4.27-w*1.4+vec2f(1.5*a))*0.14;
  return a + valueNoise(p*9.1+w*2.0+vec2f(1.9*a))*0.07;
}

const dark = vec3f(0.009, 0.017, 0.038);

fn atmosphere(uv: vec2f, p: vec2f, q: vec2f, y: f32, band: f32, coast: vec4f) -> vec3f {
  let sky = frame.sky;
  let fire = frame.fire;
  let sun = coast.w;
  let r = length(p);
  let t = frame.time*0.032;
  let z = q*3.6 + vec2f(5.22, 13.6) + frame.drift*0.04;
  let n = cloud(z + vec2f(t, 0.0));
  let v = cloud(z*2.7 + vec2f(n+0.2*t, n-0.36*t));
  let dust = cloud(z*9.0 + vec2f(v*1.7+0.4*t, v*1.7));
  let mist = smoothstep(0.21, 0.96, n*0.43+v*0.42+dust*0.28);
  let veil = exp(-2.3*abs(p.y-0.48+0.4*sin(1.4*p.x)+2.0*(n-0.51)));
  let light = 0.08 + band*0.48 + exp(-0.67*r*r)*0.9 + veil*0.48;
  var color = dark + sky*light*(0.1+mist*mist*1.46);
  color += mix(sky, fire, 0.54)*pow(1.0-min(1.0, abs(r-1.0)), 4.0)*mist*0.31;

  // The beam direction is (sin(angle), cos(angle)) around the instrument.
  let direction = p.yx / max(r, 0.000001);
  let beam = 0.67*valueNoise(direction*49.0+vec2f(t, 0.0))
           + 0.33*valueNoise(direction*154.0+vec2f(0.0, t));
  color += fire*(0.11+beam*beam*0.48+frame.beat*0.18)*exp(-1.8*abs(r-0.56))*mist;
  color += mix(sky, fire, 0.24+sun*0.66)*exp(-16.0*y)*(0.58+sun*0.67)*(0.45+mist);
  color += fire*sun*exp(-60.0*y);

  let g = uv + frame.drift*0.009;
  let arm = g.y - 0.91 + 1.22*g.x - 0.09*sin(5.0*g.x+t);
  let axis = arm + 0.15*(v-0.5) + 0.077*(dust-0.5);
  let core = exp(-14.0*abs(axis));
  let haze = exp(-4.6*abs(arm));
  let filaments = cloud(z*23.0 + vec2f(v, dust)*3.5);
  let gas = smoothstep(0.28, 0.81, filaments*0.46+dust*0.29+v*0.25);
  let lane = 1.0 - 0.9*exp(-75.0*abs(axis+0.08*(filaments-0.52)));
  let grain = sampleSeed(uv*frame.resolution+frame.drift*4.0).r;
  let nebula = mix(vec3f(0.32, 0.17, 0.69), vec3f(0.10, 0.62, 1.0), smoothstep(-0.13, 0.14, arm));
  let space = smoothstep(0.06, 0.35, abs(uv.y-0.43)+0.9*abs(uv.x-0.24));
  color += space*lane*(nebula*haze*gas+vec3f(1.0, 0.74, 0.51)*core*gas*1.75);
  color += vec3f(1.0, 0.88, 0.8)*space*(core+0.3*haze)*pow(grain, 28.0)*(0.14+gas);

  if (y < max(coast.x, max(coast.y, coast.z)) + 0.001) {
    let glow = sky*0.052*exp(-y*53.0);
    for (var i = 0; i < 3; i++) {
      let k = f32(i);
      let rock = mix(dark, sky, 0.18-0.081*k) + fire*(0.18-0.08*k)*sun + glow;
      color = mix(color, rock, 1.0-smoothstep(coast[i]-0.001, coast[i]+0.001, y));
    }
  }
  return color;
}

fn water(x: f32, y: f32, sun: f32) -> vec3f {
  let d = -y / (1.0-frame.horizon);
  let depth = 1.0 / (0.085+d);
  let pos = vec2f(x*8.0, 19.0)*depth;
  let w = waves(pos);
  let slope = w - waves(pos+vec2f(0.03, 0.38));
  let spec = clamp(0.29+w*0.35+slope*1.42, 0.0, 1.0);
  let path = exp(-abs(x)*9.0/(0.33+0.86*d+0.28*w));
  let flicker = smoothstep(0.56, 0.86, spec);
  var color = dark*0.89 + frame.sky*(0.06+0.62*spec*spec)*(0.58+0.55*sun);
  color += frame.fire*path*(0.1+1.7*flicker+0.54*spec*spec);
  color += mix(frame.sky, vec3f(0.86, 0.95, 1.0), 0.33)*flicker*flicker*(0.24+0.77*sun);
  color += mix(frame.sky*0.24, frame.fire, sun)*0.44*exp(-13.0*d);
  let swell = sin(x*11.0+d*28.0+frame.time*0.52+2.0*sin(x*6.0-frame.time*0.32)+w*2.0);
  let foam = pow(max(0.0, swell), 4.0)*(0.08+flicker*0.91);
  color += vec3f(0.025, 0.8, 0.88)*(foam+0.1*spec)*(0.8-0.55*d);
  return color * (1.0-0.84*smoothstep(0.13, 1.1, d));
}

fn basalt(uv: vec2f, x: f32, y: f32, color: vec3f) -> vec3f {
  var coast = uv.x + 0.007*frame.drift.x;
  if (y < 0.0) {
    coast += 0.019*(valueNoise(vec2f(x*8.0, y*264.0+frame.time*0.5))-0.5);
  }
  var stack = 0.0;
  for (var i = 0; i < 7; i++) {
    let f = f32(i);
    let loc = select(0.91+(f-5.0)*0.054, 0.026+f*0.047, i < 4);
    let height = 0.046 + 0.105*pow(0.5+0.5*cos(f*2.6), 2.0);
    let width = 0.012 + 0.019*(sin(f*7.6)*0.5+0.5);
    let span = abs(coast-loc-y*0.12)/width;
    stack = max(stack, height*exp(-pow(span, 2.6)));
  }
  stack *= 0.81+0.37*valueNoise(vec2f(coast*139.0, 4.0))+0.18*valueNoise(vec2f(coast*512.0, 1.0));
  let shore = 1.0-smoothstep(stack, stack+0.0014, abs(y));
  let opacity = select(0.73*exp(y*20.0), 1.0, y > 0.0);
  return mix(color, vec3f(0.006, 0.014, 0.033)+frame.sky*0.03, shore*opacity);
}

@vertex
fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let triangle = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
  return vec4f(triangle[i], 0, 1);
}

@fragment
fn fragment(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let uv = pixel.xy / frame.frameSize;
  let delta = (uv-frame.center)*frame.resolution;
  let p = delta/frame.radius;
  let q = delta/frame.resolution.y;
  let y = frame.horizon-uv.y;
  let band = exp(-3.0*abs(y));
  let coast = coastIn[u32(pixel.x)];
  var color: vec3f;
  if (y > 0.0) {
    color = atmosphere(uv, p, q, y, band, coast);
  } else {
    color = water(q.x, y, coast.w);
  }
  if (abs(y) < 0.22) {
    color = basalt(uv, q.x, y, color);
  }
  let shade = smoothstep(-2.6, -0.9, p.x);
  color *= mix(0.48, 1.0, shade+0.35*band*(1.0-shade));
  color *= 1.0-0.45*pow(length(uv-vec2f(0.5))*1.4, 3.0);
  let grain = sampleSeed(vec2f(pixel.x, frame.frameSize.y-pixel.y)).g;
  return vec4f(color + vec3f((grain-0.5)*0.043), 1.0);
}
`;

async function makeGpuTide(canvas, pixels, fallback) {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter || adapter.info?.isFallbackAdapter) return null;
  const device = await adapter.requestDevice();
  try {
    const format = navigator.gpu.getPreferredCanvasFormat();
    const module = device.createShaderModule({ code: tideShader });
    const [compute, render] = await Promise.all([
      device.createComputePipelineAsync({
        layout: 'auto',
        compute: { module, entryPoint: 'coastline' },
      }),
      device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vertex' },
        fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
      }),
    ]);
    const context = canvas.getContext('webgpu');
    if (!context) throw new Error('WebGPU canvas unavailable');
    context.configure({ device, format, alphaMode: 'opaque' });

    // Four vec2s, two vec3/scalar pairs and two scalars, padded to 16 bytes.
    const frame = new Float32Array(20);
    const uniform = device.createBuffer({
      size: frame.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const seed = device.createTexture({
      size: [256, 256],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture({ texture: seed }, pixels, { bytesPerRow: 1024 }, [256, 256]);
    const sampler = device.createSampler({
      addressModeU: 'repeat',
      addressModeV: 'repeat',
      minFilter: 'linear',
      magFilter: 'linear',
    });
    // A single row of vec4s is small enough to reuse across resizes.
    const maxSize = device.limits.maxTextureDimension2D;
    const coast = device.createBuffer({ size: maxSize * 16, usage: GPUBufferUsage.STORAGE });
    function bindings(pipeline, coastBinding) {
      return device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: uniform } },
          { binding: 1, resource: seed.createView() },
          { binding: 2, resource: sampler },
          { binding: coastBinding, resource: { buffer: coast } },
        ],
      });
    }
    const computeGroup = bindings(compute, 3);
    const renderGroup = bindings(render, 4);

    function draw({ width, height, x, y, radius, horizon, dx, dy, time, sky, fire, bass }) {
      const w = canvas.width;
      const h = canvas.height;
      if (w > maxSize || h > maxSize) throw new Error('Landscape exceeds device limits');
      frame[0] = width;
      frame[1] = height;
      frame[2] = w;
      frame[3] = h;
      frame[4] = x / width;
      frame[5] = y / height;
      frame[6] = dx;
      frame[7] = dy;
      frame.set(sky, 8);
      frame[11] = bass;
      frame.set(fire, 12);
      frame[15] = time;
      frame[16] = radius;
      frame[17] = horizon;
      device.queue.writeBuffer(uniform, 0, frame);
      const encoder = device.createCommandEncoder();
      const ridges = encoder.beginComputePass();
      ridges.setPipeline(compute);
      ridges.setBindGroup(0, computeGroup);
      ridges.dispatchWorkgroups(Math.ceil(w / 64));
      ridges.end();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
        }],
      });
      pass.setPipeline(render);
      pass.setBindGroup(0, renderGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    }

    device.lost.then(fallback);
    device.addEventListener('uncapturederror', fallback);
    return { draw, dispose: () => device.destroy() };
  } catch (error) {
    device.destroy();
    throw error;
  }
}
