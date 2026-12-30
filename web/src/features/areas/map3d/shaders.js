import * as Cesium from 'cesium';

const { CustomShader, CustomShaderMode, CustomShaderTranslucencyMode, LightingModel, TextureUniform, UniformType, VaryingType } = Cesium;
const float = value => ({ type: UniformType.FLOAT, value });
const texture = url => ({
  type: UniformType.SAMPLER_2D,
  value: new TextureUniform({ url, repeat: false, minificationFilter: Cesium.TextureMinificationFilter.LINEAR, magnificationFilter: Cesium.TextureMagnificationFilter.LINEAR }),
});

/** Mặt nước đầm, sông, biển và vùng ngập. u_L: mực đầm cao hơn bình thường (m); u_t: giây, cho sóng chạy. */
export const waterShader = dataUrl => new CustomShader({
  mode: CustomShaderMode.MODIFY_MATERIAL, lightingModel: LightingModel.PBR, translucencyMode: CustomShaderTranslucencyMode.TRANSLUCENT,
  uniforms: { u_L: float(0), u_t: float(0), u_flood: texture(`${dataUrl}/flood.png`), u_water: texture(`${dataUrl}/water.png`) },
  varyings: { v_p: VaryingType.VEC3, v_uv: VaryingType.VEC2 },
  vertexShaderText: `void vertexMain(VertexInput vsInput, inout czm_modelVertexOutput vsOutput){
    vec3 p = vsInput.attributes.positionMC; v_uv = vsInput.attributes.texCoord_0; v_p = p;
    float d = length((czm_modelView * vec4(p,1.)).xyz);
    p.y += u_L * vsInput.attributes.hesok + .12 + clamp((d-900.)*.0011, 0., 16.);
    vsOutput.positionMC = p; }`,
  fragmentShaderText: `float bam(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
  vec3 nhieu(vec2 p){ vec2 i = floor(p), f = p-i, u = f*f*(3.-2.*f), du = 6.*f*(1.-f);
    float a = bam(i), b = bam(i+vec2(1.,0.)), c = bam(i+vec2(0.,1.)), d = bam(i+vec2(1.,1.));
    return vec3(du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx), a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y); }
  vec2 song(vec2 p, float v){ mat2 r = mat2(.8,.6,-.6,.8); return nhieu(p+vec2(u_t*v,u_t*v*.4)).xy + r*nhieu(r*p*1.7-vec2(u_t*v*.7,u_t*v*1.1)).xy*.8; }
  void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial m){
    vec3 a = texture(u_flood, vec2(v_uv.x, 1.-v_uv.y)).rgb, b = texture(u_water, vec2(v_uv.x, 1.-v_uv.y)).rgb;
    float nguong = a.r*4.25, k = a.g*8.5, g = a.b*12.75-1., sau = k*u_L - g, cd = length(fsInput.attributes.positionEC);
    float tx = smoothstep(.45,.55,b.r), tr = 0.;
    if(u_L > .01 && b.b < .5) tr = smoothstep(-.02,.03,u_L-nguong)*smoothstep(0.,.08,sau)*(1.-tx);
    float al = max(tx, tr*(sau<.5?.66:sau<1.?.76:sau<2.?.84:.90)); if(al < .02) discard;
    vec2 q = vec2(v_p.x,-v_p.z);
    float f1 = 1./(1.+cd*cd/1.2e6), f2 = 1./(1.+cd*cd/6e7);
    vec2 n = vec2(0.);
    if(f1 > .03) n += f1*(song(q*.45,.5)*.055 + song(q*1.5,.9)*.040);
    n += f2*(song(q*.06,.12)*.050 + song(q*.014,.03)*.030)*(b.b>.5?1.:.6);
    m.normalEC = normalize(czm_normal * normalize(vec3(n.x, 1., -n.y)));
    vec3 nong = vec3(.20,.47,.46), bien = vec3(.018,.155,.24), dam = vec3(.045,.235,.26);
    vec3 cx = mix(nong, b.b>.5?bien:dam, smoothstep(.0,.42,b.g));
    float D = max(sau,0.);
    vec3 cn = D<.5 ? vec3(.40,.67,.75) : D<1. ? vec3(.12,.44,.62) : D<2. ? vec3(.045,.25,.50) : vec3(.03,.10,.30);
    if(b.b<.5) cx = mix(cx, cn, smoothstep(0.,.4,u_L)*.7); m.diffuse = mix(cn, cx, tx); m.specular = vec3(.03); m.roughness = mix(mix(.34,.16,tx), .75, smoothstep(1500.,9000.,cd)); m.specular *= 1.-.8*smoothstep(3000.,12000.,cd);
    float bot = smoothstep(.012,.0,b.g)*(.5+.5*sin(b.g*900.-u_t*1.3+nhieu(q*.02).z*4.)); 
    if(b.b>.5) m.diffuse = mix(m.diffuse, vec3(.9,.95,.95), bot*.55);
    vec2 e = min(v_uv, 1.-v_uv); float mep = smoothstep(0.,.03,min(e.x,e.y));
    m.alpha = al*mep*(tx>.5 ? mix(.80,.97,smoothstep(0.,.12,b.g)) : 1.) * (b.b>.5 ? smoothstep(15000.,6000.,cd) : 1.); }`,
});

/** Nhà: tô màu theo độ sâu ngập tại từng nhà, cửa sổ sáng đèn ban đêm. */
export const houseShader = () => new CustomShader({
  mode: CustomShaderMode.MODIFY_MATERIAL, lightingModel: LightingModel.PBR,
  uniforms: { u_L: float(0), u_night: float(0) }, varyings: { v_up: VaryingType.FLOAT },
  vertexShaderText: `void vertexMain(VertexInput vsInput, inout czm_modelVertexOutput vsOutput){ v_up = vsInput.attributes.normalMC.y; }`,
  fragmentShaderText: `void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial m){
    float d = (u_L > .01 && u_L > fsInput.metadata.nguong) ? fsInput.metadata.k*u_L - fsInput.metadata.nen : 0.;
    vec3 c = m.diffuse; bool kinh = c.b > c.r + .035 && v_up < .2;
    float h = fract(sin(float(fsInput.featureIds.featureId_0)*12.9898+3.1)*43758.5453);
    if(kinh){ m.roughness = .12; m.specular = vec3(.06); if(u_night > .02 && h < .62) m.emissive = vec3(1.,.66,.30)*u_night*(.55+h); }
    if(d > .02){ vec3 t = d<.5 ? vec3(.93,.60,.12) : d<1. ? vec3(.88,.28,.05) : d<2. ? vec3(.70,.045,.045) : vec3(.24,.02,.18); m.diffuse = mix(c, t, .72); m.emissive += t*.10; } }`,
});
