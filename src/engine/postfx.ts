import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export type FxLevel = 'low' | 'high' | 'ultra';

/**
 * Screen-space ambient occlusion from the depth buffer alone (normals rebuilt from depth).
 * Three's WebGL GTAO/SAO passes are gone from r188, so this is a small, cheap stand-in:
 * 10 hemisphere samples, a range check so far buildings never darken the sky, and a
 * gentle strength so it reads as contact shadow under seats, roofs and dugouts.
 */
class DepthAOPass extends Pass {
  private quad: FullScreenQuad;
  private mat: THREE.ShaderMaterial;
  constructor(private camera: THREE.PerspectiveCamera) {
    super();
    const kernel: THREE.Vector3[] = [];
    for (let i = 0; i < 10; i++) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()).normalize();
      let s = i / 10;
      s = 0.15 + s * s * 0.85;
      kernel.push(v.multiplyScalar(s * (0.5 + Math.random() * 0.5)));
    }
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        uProjInv: { value: new THREE.Matrix4() },
        uProj: { value: new THREE.Matrix4() },
        uNear: { value: 1 },
        uFar: { value: 1000 },
        uRadius: { value: 3.2 },
        uStrength: { value: 0.55 },
        uKernel: { value: kernel },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform sampler2D tDepth;
        uniform mat4 uProjInv; uniform mat4 uProj; uniform float uRadius; uniform float uStrength;
        uniform vec3 uKernel[10];
        varying vec2 vUv;
        vec3 viewPos(vec2 uv){
          float d = texture2D(tDepth, uv).x;
          vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
          return p.xyz / p.w;
        }
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){
          vec4 col = texture2D(tDiffuse, vUv);
          float d = texture2D(tDepth, vUv).x;
          if (d >= 0.9999) { gl_FragColor = col; return; }
          vec3 P = viewPos(vUv);
          vec3 N = normalize(cross(dFdx(P), dFdy(P)));
          float ang = hash(vUv * 1000.0) * 6.2831;
          vec3 rnd = vec3(cos(ang), sin(ang), 0.0);
          vec3 T = normalize(rnd - N * dot(rnd, N));
          vec3 B = cross(N, T);
          mat3 TBN = mat3(T, B, N);
          float rad = uRadius * clamp(-P.z / 60.0, 0.6, 3.0);
          float occ = 0.0;
          for (int i = 0; i < 10; i++) {
            vec3 S = P + TBN * uKernel[i] * rad;
            vec4 o = uProj * vec4(S, 1.0);
            vec2 suv = o.xy / o.w * 0.5 + 0.5;
            if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
            float sz = viewPos(suv).z;
            float range = smoothstep(0.0, 1.0, rad / abs(P.z - sz));
            occ += (sz >= S.z + 0.05 * rad ? 1.0 : 0.0) * range;
          }
          float ao = 1.0 - (occ / 10.0) * uStrength;
          float fade = smoothstep(900.0, 250.0, -P.z);
          gl_FragColor = vec4(col.rgb * mix(1.0, ao, fade), col.a);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const u = this.mat.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = readBuffer.depthTexture;
    u.uProj.value.copy(this.camera.projectionMatrix);
    u.uProjInv.value.copy(this.camera.projectionMatrixInverse);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() {
    this.mat.dispose();
    this.quad.dispose();
  }
}

/** Color grade + vignette: lift/gain tint, saturation, contrast. Runs in linear HDR before tone mapping. */
class GradePass extends Pass {
  private quad: FullScreenQuad;
  public mat: THREE.ShaderMaterial;
  constructor() {
    super();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTint: { value: new THREE.Color(1, 1, 1) },
        uShadow: { value: new THREE.Color(0, 0, 0) },
        uSat: { value: 1.05 },
        uContrast: { value: 1.03 },
        uVignette: { value: 0.22 },
        uLetterbox: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec3 uTint; uniform vec3 uShadow;
        uniform float uSat; uniform float uContrast; uniform float uVignette; uniform float uLetterbox;
        varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          c = c * uTint + uShadow * (1.0 - clamp(c, 0.0, 1.0)) * 0.06;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, uSat);
          c = (c - 0.18) * uContrast + 0.18;
          vec2 q = vUv - 0.5;
          c *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(q, q) * 2.2);
          if (uLetterbox > 0.0 && (vUv.y < uLetterbox || vUv.y > 1.0 - uLetterbox)) c = vec3(0.0);
          gl_FragColor = vec4(max(c, 0.0), 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    this.mat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() {
    this.mat.dispose();
    this.quad.dispose();
  }
}

export interface GradeState {
  hour: number;
  wet: number; // 0..1
  cinematic: boolean;
}

/**
 * Post-processing chain. Low = none (direct render, phones and tablets). High = bloom + grade.
 * Ultra = High + depth AO + depth of field in cutscenes. All passes share one HDR target.
 */
export class PostFX {
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private ao: DepthAOPass | null = null;
  private dof: BokehPass | null = null;
  private grade: GradePass | null = null;
  private level: FxLevel = 'low';
  private letterbox = 0;
  private letterboxGoal = 0;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
  ) {}

  public getLevel() {
    return this.level;
  }

  public setLevel(level: FxLevel) {
    if (level === this.level && (level === 'low' || this.composer)) return;
    this.disposeChain();
    this.level = level;
    if (level === 'low') return;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: this.renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    if (level === 'ultra') {
      rt.depthTexture = new THREE.DepthTexture(size.x, size.y);
      rt.depthTexture.type = THREE.UnsignedIntType;
      rt.samples = 0; // depth AO needs a resolvable depth texture
    }
    const composer = new EffectComposer(this.renderer, rt);
    composer.addPass(new RenderPass(this.scene, this.camera));
    if (level === 'ultra') {
      this.ao = new DepthAOPass(this.camera);
      composer.addPass(this.ao);
      this.dof = new BokehPass(this.scene, this.camera, { focus: 120, aperture: 0.00008, maxblur: 0.006 });
      this.dof.enabled = false;
      composer.addPass(this.dof);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.55, 0.88);
    composer.addPass(this.bloom);
    this.grade = new GradePass();
    composer.addPass(this.grade);
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  public setSize(w: number, h: number) {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
  }

  /** Time of day, rain and cutscene state drive the grade, bloom and depth of field. */
  public update(dt: number, g: GradeState, focusDist?: number) {
    this.letterboxGoal = g.cinematic ? 0.085 : 0;
    this.letterbox += (this.letterboxGoal - this.letterbox) * Math.min(1, dt * 3);
    if (!this.grade) return;
    const h = g.hour;
    const night = h < 6 || h > 20.5 ? 1 : h > 19 ? (h - 19) / 1.5 : h < 7 ? 7 - h : 0;
    const golden = h > 16.5 && h < 20.5 ? 1 - Math.abs(h - 18.6) / 2 : h > 6 && h < 8.5 ? 0.6 - Math.abs(h - 7.2) / 2.2 : 0;
    const gold = Math.max(0, golden);
    const u = this.grade.mat.uniforms;
    const tint = u.uTint.value as THREE.Color;
    tint.setRGB(1 + gold * 0.09 - night * 0.06, 1 + gold * 0.02 - night * 0.02, 1 - gold * 0.08 + night * 0.08);
    (u.uShadow.value as THREE.Color).setRGB(0.1 * night, 0.15 * night, 0.32 * night + 0.04);
    u.uSat.value = 1.06 + gold * 0.1 - g.wet * 0.18 - night * 0.05;
    u.uContrast.value = 1.03 + night * 0.06 + (g.cinematic ? 0.04 : 0);
    u.uVignette.value = 0.2 + (g.cinematic ? 0.16 : 0) + night * 0.08;
    u.uLetterbox.value = 0; // bars are drawn by the HUD so they match on every graphics level
    if (this.bloom) {
      this.bloom.strength = 0.12 + night * 0.32 + gold * 0.05; // softer daytime glare (matches the exposure 0.88 balance pass)
      this.bloom.threshold = 1.25 - night * 0.35;
    }
    if (this.dof) {
      this.dof.enabled = g.cinematic && focusDist !== undefined;
      if (this.dof.enabled && focusDist !== undefined) {
        const un = this.dof.uniforms as unknown as Record<string, { value: number }>;
        un.focus.value += (focusDist - un.focus.value) * Math.min(1, dt * 4);
      }
    }
  }

  /** Letterbox on Low too: drawn by the HUD layer instead, so report it. */
  public getLetterbox() {
    return this.letterbox;
  }

  public render(dt: number) {
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  private disposeChain() {
    this.ao?.dispose();
    this.dof?.dispose();
    this.bloom?.dispose();
    this.grade?.dispose();
    this.composer?.renderTarget1.dispose();
    this.composer?.renderTarget2.dispose();
    this.composer?.dispose();
    this.composer = null;
    this.ao = null;
    this.dof = null;
    this.bloom = null;
    this.grade = null;
  }

  public dispose() {
    this.disposeChain();
  }
}
