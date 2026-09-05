// Rendering style: cel shading, outlines, sky dome, swaying grass, rippling water, grading post pass.
import * as THREE from '../vendor/three.module.js';

// ---------- toon materials with a shared 3-band ramp
const rampData = new Uint8Array([ 70, 70, 70, 255,  150, 150, 150, 255,  255, 255, 255, 255 ]);
const ramp = new THREE.DataTexture(rampData, 3, 1, THREE.RGBAFormat);
ramp.minFilter = THREE.NearestFilter; ramp.magFilter = THREE.NearestFilter; ramp.generateMipmaps = false; ramp.needsUpdate = true;
export function toon(color, extra = {}) {
  const { flatShading, ...rest } = extra; // toon has no flat shading; ignore the old flag
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...rest });
}

// ---------- outlines: an inverted hull pushed out along the normals in world units
const outlineMat = (color) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(color) }, uThick: { value: 0.04 } },
  vertexShader: `uniform float uThick; void main() { vec3 n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xyz += n * uThick; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }`,
  side: THREE.BackSide,
});
const OUTLINE = outlineMat(0x1f2418);
export function addOutline(mesh, thickness = 0.04, color = null) {
  const m = color ? outlineMat(color) : OUTLINE.clone();
  m.uniforms.uThick.value = thickness;
  const hull = new THREE.Mesh(mesh.geometry, m); hull.name = 'outline'; hull.raycast = () => {};
  mesh.add(hull);
  return hull;
}

// ---------- sky dome: zenith → horizon gradient with a sun glow; follows the camera
export function makeSky(palette, sunDir) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uZenith: { value: new THREE.Color(palette.sky.zenith) }, uHorizon: { value: new THREE.Color(palette.sky.horizon) }, uSun: { value: new THREE.Color(palette.sun) }, uSunDir: { value: sunDir.clone().normalize() }, uDusk: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uZenith, uHorizon, uSun, uSunDir; uniform float uDusk; varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.05, 1.0);
        vec3 sky = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, h));
        vec3 dusk = mix(vec3(0.95, 0.55, 0.35), vec3(0.22, 0.18, 0.35), smoothstep(0.0, 0.5, h));
        sky = mix(sky, dusk, uDusk);
        float d = max(dot(vDir, uSunDir), 0.0);
        sky += uSun * (pow(d, 96.0) * 0.9 + pow(d, 6.0) * 0.12);
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, setDusk(u) { mat.uniforms.uDusk.value = u; }, follow(p) { mesh.position.copy(p); } };
}

// ---------- grass: instanced blades that bend with the wind
export function makeGrass({ count = 8000, radius = 34, gy = () => 0, palette, avoid = [] }) {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([ -0.035, 0, 0,  0.035, 0, 0,  0.0, 0.62, 0,  -0.026, 0.28, 0,  0.026, 0.28, 0 ]);
  const idx = [0, 1, 4, 0, 4, 3, 3, 4, 2];
  const uvs = new Float32Array([ 0, 0,  1, 0,  0.5, 1,  0, 0.43,  1, 0.43 ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uWind: { value: new THREE.Vector2(0, 0) }, uBase: { value: new THREE.Color(palette.grassBase) }, uTip: { value: new THREE.Color(palette.grassTip) }, uFog: { value: new THREE.Color(palette.haze) }, uFogD: { value: 0.011 } },
    vertexShader: `
      uniform float uTime; uniform vec2 uWind; attribute float aTint; varying float vH; varying float vDepth; varying float vTint;
      void main() {
        vH = uv.y; vTint = aTint;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float h = uv.y * uv.y;
        float phase = wp.x * 0.35 + wp.z * 0.27;
        vec2 sway = uWind * 0.28 * h + vec2(sin(uTime * 1.7 + phase), cos(uTime * 1.3 + phase * 1.3)) * 0.07 * h;
        wp.xz += sway; wp.y -= length(sway) * 0.3;
        vec4 mv = viewMatrix * wp; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uBase, uTip, uFog; uniform float uFogD; varying float vH; varying float vDepth; varying float vTint;
      void main() {
        vec3 c = mix(uBase, uTip, smoothstep(0.0, 1.0, vH)) * vTint;
        float f = 1.0 - exp(-uFogD * uFogD * vDepth * vDepth);
        gl_FragColor = vec4(mix(c, uFog, f), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const tint = new Float32Array(count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let placed = 0;
  for (let i = 0; i < count * 3 && placed < count; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoid.some(o => Math.hypot(x - o.x, z - o.z) < o.r)) continue;
    p.set(x, gy(x, z), z); q.setFromAxisAngle(up, Math.random() * Math.PI); const sc = 0.7 + Math.random() * 0.9; s.set(0.8 + Math.random() * 0.5, sc, 1);
    m.compose(p, q, s); mesh.setMatrixAt(placed, m); tint[placed] = 0.82 + Math.random() * 0.36 + 0.06 * Math.sin(x * 0.3) * Math.cos(z * 0.25); placed++;
  }
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1));
  mesh.count = placed; mesh.frustumCulled = false;
  return { mesh, setWind(v) { mat.uniforms.uWind.value.set(v?.x ?? 0, v?.z ?? 0); }, update(t) { mat.uniforms.uTime.value = t; } };
}

// ---------- leaf sprite texture for wind particles (drawn on a canvas, no asset files)
export function leafTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(58, 18, 58, 46, 32, 60); g.bezierCurveTo(6, 46, 6, 18, 32, 4); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 8); g.lineTo(32, 56); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- water: slow two-tone ripple bands with a light rim
export function makeWater(r, palette) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDeep: { value: new THREE.Color(palette.water) }, uLight: { value: new THREE.Color(palette.waterLight) } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uDeep, uLight; varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5; float rr = length(p) * 2.0;
        float w = sin((p.x * 7.0 + p.y * 3.0 + uTime * 0.25) * 6.2832) * sin((p.y * 6.0 - p.x * 2.0 - uTime * 0.18) * 6.2832);
        float band = smoothstep(0.55, 0.62, w) * 0.55;
        float rim = smoothstep(0.82, 1.0, rr) * 0.6;
        vec3 c = mix(uDeep, uLight, clamp(band + rim, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat); mesh.rotation.x = -Math.PI / 2;
  return { mesh, update(t) { mat.uniforms.uTime.value = t; } };
}

// ---------- post: grading + soft bloom + vignette on a full-screen quad
export function createPost(renderer) {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { depthBuffer: true });
  const mat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uRes: { value: new THREE.Vector2(size.x * pr, size.y * pr) } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uRes; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        // soft bloom: bright neighbours bleed a little
        vec2 px = 3.0 / uRes; vec3 b = vec3(0.0);
        b += max(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb - 0.62, 0.0);
        b += max(texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb - 0.62, 0.0);
        b += max(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb - 0.62, 0.0);
        b += max(texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb - 0.62, 0.0);
        c += b * 0.14;
        // painterly grade: teal shadows, warm highlights, lifted blacks
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(c, c * vec3(0.90, 1.0, 1.08), (1.0 - l) * 0.35);
        c = mix(c, c * vec3(1.06, 1.0, 0.90), l * 0.30);
        c = c * 0.94 + 0.035;
        c = mix(vec3(l), c, 1.08);
        // vignette
        float v = smoothstep(1.05, 0.45, length(vUv - 0.5) * 1.35);
        c *= mix(0.82, 1.0, v);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const qscene = new THREE.Scene(); qscene.add(quad);
  const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    render(scene, camera) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(qscene, qcam); },
    setSize(w, h) { const p = renderer.getPixelRatio(); rt.setSize(w * p, h * p); mat.uniforms.uRes.value.set(w * p, h * p); },
  };
}
