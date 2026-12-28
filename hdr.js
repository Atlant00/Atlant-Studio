// WebGL encodes highlights using a shoulder curve. Recover them in an
// extended-range WebGPU swap chain only on displays reporting HDR support.
window.roadHDR = async (source, ready) => {
  const high = matchMedia('(dynamic-range: high)');
  if (!high.matches || !navigator.gpu || window.lightMode) return;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return;
  const device = await adapter.requestDevice();
  const output = document.createElement('canvas');
  output.setAttribute('aria-hidden','true');
  const ctx = output.getContext('webgpu');
  if (!ctx?.getConfiguration) return;
  ctx.configure({device,format:'rgba16float',toneMapping:{mode:'extended'}});
  if (ctx.getConfiguration()?.toneMapping?.mode !== 'extended') return;
  const module = device.createShaderModule({code:`
    @group(0) @binding(0) var frame: texture_2d<f32>;
    @vertex fn vertex(@builtin(vertex_index) n:u32) -> @builtin(position) vec4f {
      let x = f32((n << 1u) & 2u);
      let y = f32(n & 2u);
      return vec4f(2.0*x-1.0,2.0*y-1.0,0.0,1.0);
    }
    @fragment fn fragment(@builtin(position) p:vec4f) -> @location(0) vec4f {
      let rgb=textureLoad(frame, vec2i(p.xy), 0).rgb;
      let extra=max(rgb-vec3f(0.8),vec3f(0.0));
      let recovered=min(rgb,vec3f(0.8))+extra/max(vec3f(0.14),vec3f(1.0)-extra*5.0);
      return vec4f(recovered,1.0);
    }`});
  const pipeline=await device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'fragment',targets:[{format:'rgba16float'}]}
  });
  let input, group;
  function stop(){
    output.remove();
    input?.destroy();
    ready(null);
  }
  high.addEventListener('change',stop,{once:true});
  device.lost.then(stop);
  device.addEventListener('uncapturederror',stop,{once:true});
  ready(()=>{
    try {
      if(!input || input.width!==source.width || input.height!==source.height) {
        input?.destroy();
        output.width=source.width;
        output.height=source.height;
        input=device.createTexture({
          format:'rgba8unorm',size:[source.width,source.height],
          usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT
        });
        group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
          entries:[{binding:0,resource:input.createView()}]});
      }
      device.queue.copyExternalImageToTexture({source},{texture:input},[source.width,source.height]);
      const encoder=device.createCommandEncoder();
      const pass=encoder.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),
        clearValue:[0,0,0,1],loadOp:'clear',storeOp:'store'}]});
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,group);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
      if (!output.isConnected) source.after(output);
    } catch {stop()}
  });
};
