// The sneaker. makeShoe(THREE) loads shoe.glb and gives back seven parts that lift off each other.
// Millimetres: heel near x = 0, toe near x = 300, ground at y = 0, z points to the outer side.
// shoe.glb is made by make/build_shoe.py. Lights, camera and scene are up to the caller.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const PARTS = ["laces", "tongue", "upper", "lining", "insole", "midsole", "outsole"];

const STEEP = 1.7; // steepest slope a cloth picture can hold
const BRIGHT = { knit: 1.3, airy: 1.3 }; // these two were stored darker to keep their light yarns

// color, roughness, sheen (fuzz that catches light at the edges), which cloth, how deep, how much of its shading
const LOOK = {
  knit: { color: "#3f605c", rough: 0.92, sheen: "#8fb0aa", cloth: "knit", deep: 1, tone: 1 },
  plastic: { color: "#7f888b", rough: 0.36, cloth: "foam", deep: 0.35, tone: 1 },
  leather: { color: "#8a5638", rough: 0.56, cloth: "leather", deep: 1, tone: 1 },
  knitBack: { color: "#35524f", rough: 0.95, sheen: "#7d9f99", cloth: "knit", deep: 0.7, tone: 1 },
  plasticBack: { color: "#d9dad6", rough: 0.9, cloth: "airmesh", deep: 0.4, tone: 0.5 },
  leatherBack: { color: "#a9825f", rough: 0.95, sheen: "#d2ac86", cloth: "foam", deep: 1.6, tone: 1 },
  lining: { color: "#dcd9d1", rough: 0.95, sheen: "#ffffff", cloth: "airmesh", deep: 0.8, tone: 0.9 },
  lace: { color: "#f1eee5", rough: 0.88, sheen: "#ffffff", cloth: "braid", deep: 1, tone: 0.75, scale: 0.42 },
  webbing: { color: "#cf9a3c", rough: 0.85, sheen: "#ecca86", cloth: "braid", deep: 0.9, tone: 0.8, scale: 0.36 },
  tip: { color: "#39474a", rough: 0.38 },
  eyelets: { color: "#4b5b5e", rough: 0.36, metal: 0.55 },
  thread: { color: "#efe3cd", rough: 0.8 },
  sheet: { color: "#ece8dc", rough: 0.9, cloth: "foam", deep: 2.4, tone: 1 },
  cover: { color: "#cf9a3c", rough: 0.93, sheen: "#ecca86", cloth: "airmesh", deep: 0.35, tone: 0.45, scale: 0.6 },
  foam: { color: "#d5d3cc", rough: 0.72, cloth: "foam", deep: 0.7, tone: 1 },
  rubber: { color: "#a77d55", rough: 0.55, cloth: "foam", deep: 0.7, tone: 1 },
};

const VERTEX = /* glsl */ `
attribute vec4 _ao;
varying vec4 vLight;
varying vec2 vMm;
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uCloth;
uniform vec2 uSize;
uniform vec3 uFeel; // depth, shading, brightness of the picture
uniform vec2 uState; // high rubber, apart
varying vec4 vLight;
varying vec2 vMm;
vec2 slope = vec2(0.0);
float smoother = 0.0;
#ifdef PANELS
uniform sampler2D uPanels;
uniform sampler2D uAiry;
uniform vec4 uBox;
vec3 panel(vec2 mm) {
  vec3 p = texture2D(uPanels, (mm - uBox.xy) / (uBox.zw - uBox.xy)).rgb * 255.0;
  return vec3(p.r - 128.0, p.g, p.b - 128.0) / 8.0; // mm inside a panel, mm from the collar, mm inside the airy zone
}
vec2 uphill(vec2 mm) {
  vec2 e = vec2(1.25, 0.0);
  return vec2(panel(mm + e.xy).x - panel(mm - e.xy).x, panel(mm + e.yx).x - panel(mm - e.yx).x) / (2.0 * e.x);
}
// distance to the nearest punched hole, and its middle
vec3 punched(vec2 p, float gap) {
  vec2 s = vec2(1.0, 1.7320508) * gap;
  vec2 a = mod(p, s) - s * 0.5, b = mod(p + s * 0.5, s) - s * 0.5;
  vec2 d = dot(a, a) < dot(b, b) ? a : b;
  return vec3(length(d), p - d);
}
#endif
vec3 bend(vec3 n, vec3 p, vec2 uv, vec2 h) {
  vec3 q0 = dFdx(p), q1 = dFdy(p);
  vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 q1p = cross(q1, n), q0p = cross(n, q0);
  vec3 t = q1p * s0.x + q0p * s1.x, b = q1p * s0.y + q0p * s1.y;
  float m = max(dot(t, t), dot(b, b));
  return m == 0.0 ? n : normalize(n - (t * h.x + b * h.y) * inversesqrt(m));
}
`;

const PAINT = /* glsl */ `
#include <map_fragment>
#ifdef CLOTH
{
  vec4 c = texture2D(uCloth, vMm / uSize);
  slope = (c.rg * 2.0 - 1.0) * ${STEEP.toFixed(1)} * uFeel.x;
  diffuseColor.rgb *= mix(1.0, c.b * uFeel.z, uFeel.y);
}
#endif
#ifdef PANELS
{
  vec3 at = panel(vMm);
  float px = max(length(dFdx(vMm)), length(dFdy(vMm)));
  float w = max(0.34, px * 0.75);
  float inside = smoothstep(-w, w, at.x);
  float t = clamp((at.x + w) / (2.0 * w), 0.0, 1.0);
  vec2 step_ = uphill(vMm) * 6.0 * t * (1.0 - t) / (2.0 * w);
  #if PANELS == 1
    // knit: open stitches over the toes, a film fused over the eyestay and the heel
    vec4 a = texture2D(uAiry, vMm / uSize);
    float open = smoothstep(-0.4, 0.4, at.z);
    slope = mix(slope, (a.rg * 2.0 - 1.0) * ${STEEP.toFixed(1)} * uFeel.x, open);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * a.b * uFeel.z, open);
    slope = mix(slope, slope * 0.55, inside) + step_ * 0.35;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, diffuse, 0.35) * 0.74, inside);
    smoother = inside * 0.3;
  #else
    // punched holes over the toes, layers with a real edge
    float gap = PANELS == 2 ? 5.4 : 6.6, r = PANELS == 2 ? 0.95 : 0.8;
    vec3 h = punched(vMm, gap);
    float zone = step(1.5, panel(h.yz).z);
    float hole = zone * (1.0 - smoothstep(r - px * 0.6, r + px * 0.6, h.x)) * clamp(1.4 * r / px, 0.0, 1.0);
    vec2 dir = (vMm - h.yz) / max(h.x, 0.01);
    slope = slope * (1.0 - hole) + zone * dir * 0.8 * exp(-pow((h.x - r) / 0.3, 2.0));
    float high = PANELS == 2 ? 0.45 : 0.85;
    slope += step_ * high;
    float under = exp(-pow((at.x + w * 0.9) / (w * 1.3), 2.0));
    diffuseColor.rgb *= (1.0 - (PANELS == 2 ? 0.16 : 0.5) * under) * mix(1.0, 0.07, hole);
    diffuseColor.rgb *= mix(1.0, PANELS == 2 ? 0.86 : 0.8, inside);
    smoother = -hole * 0.4;
  #endif
}
#endif
`;

const OCCLUDE = /* glsl */ `
float ambientOcclusion = clamp(mix(mix(vLight.x, vLight.y, uState.x), vLight.z, uState.y), 0.0, 1.0); // edge pixels can overshoot
ambientOcclusion = 0.09 + 0.91 * ambientOcclusion; // some light always finds its way in
reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(ambientOcclusion, material.diffuseContribution);
reflectedLight.directDiffuse *= 0.55 + 0.45 * smoothstep(0.0, 0.5, ambientOcclusion);
#ifdef USE_SHEEN
  sheenSpecularIndirect *= ambientOcclusion;
#endif
{
  float dotNV = saturate(dot(geometryNormal, geometryViewDir));
  reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(computeSpecularOcclusion(dotNV, ambientOcclusion, material.roughness), material.specularColorBlended);
}
`;

const file = new URL("./shoe.glb", import.meta.url).href;

async function pixels(parser, name) {
  const i = parser.json.images.findIndex((p) => p.name === name);
  const raw = await parser.getDependency("bufferView", parser.json.images[i].bufferView);
  const pic = await createImageBitmap(new Blob([raw], { type: "image/webp" }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const c = document.createElement("canvas");
  c.width = pic.width;
  c.height = pic.height;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(pic, 0, 0);
  pic.close();
  return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
}

export async function makeShoe(THREE, { url = file } = {}) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const { parser } = gltf;
  const root = gltf.scene.getObjectByName("shoe");
  const facts = root.userData;
  const trash = [];
  const keep = (x) => (trash.push(x), x);

  const texture = (data, w, h, { wrap = THREE.RepeatWrapping, mip = true } = {}) => {
    const t = keep(new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType));
    t.wrapS = t.wrapT = wrap;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = mip;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };

  // height pictures become slopes, which stay right when they are shrunk
  const cloths = {};
  await Promise.all(
    Object.entries(facts.cloth).map(async ([name, { mm, depth }]) => {
      const [z, tone] = await Promise.all([pixels(parser, `${name} height`), pixels(parser, `${name} tone`)]);
      const { w, h } = z;
      const out = new Uint8Array(w * h * 4);
      const kx = (depth / 255 / 2 / (mm[0] / w) / STEEP) * 127.5;
      const ky = (depth / 255 / 2 / (mm[1] / h) / STEEP) * 127.5;
      for (let y = 0, i = 0; y < h; y++) {
        const up = ((y + 1) % h) * w, down = ((y + h - 1) % h) * w, row = y * w;
        for (let x = 0; x < w; x++, i += 4) {
          const r = (x + 1) % w, l = (x + w - 1) % w;
          out[i] = Math.max(0, Math.min(255, 127.5 + (z.data[(row + r) * 4] - z.data[(row + l) * 4]) * kx));
          out[i + 1] = Math.max(0, Math.min(255, 127.5 + (z.data[(up + x) * 4] - z.data[(down + x) * 4]) * ky));
          out[i + 2] = tone.data[i];
          out[i + 3] = 255;
        }
      }
      cloths[name] = { map: texture(out, w, h), mm };
    }),
  );
  const flat = await pixels(parser, "panels");
  const panels = texture(new Uint8Array(flat.data.buffer.slice(0)), flat.w, flat.h, { wrap: THREE.ClampToEdgeWrapping, mip: false });

  const state = { value: new THREE.Vector2(0, 0) };
  const make = (name, zones = 0) => {
    const k = LOOK[name];
    const m = keep(new THREE.MeshPhysicalMaterial({ color: k.color, roughness: k.rough, metalness: k.metal ?? 0 }));
    m.name = name;
    if (k.sheen) {
      m.sheen = 0.55;
      m.sheenColor = new THREE.Color(k.sheen);
      m.sheenRoughness = 0.55;
    }
    const c = cloths[k.cloth];
    if (c) m.defines.CLOTH = 1;
    if (zones) m.defines.PANELS = zones;
    m.customProgramCacheKey = () => `shoe ${c ? 1 : 0} ${zones}`;
    m.onBeforeCompile = (s) => {
      s.uniforms.uState = state;
      if (c) {
        s.uniforms.uCloth = { value: c.map };
        s.uniforms.uSize = { value: new THREE.Vector2(...c.mm).multiplyScalar(k.scale ?? 1) };
        s.uniforms.uFeel = { value: new THREE.Vector3(k.deep, k.tone, BRIGHT[k.cloth] ?? 1) };
      }
      if (zones) {
        s.uniforms.uPanels = { value: panels };
        s.uniforms.uAiry = { value: cloths.airy.map };
        s.uniforms.uBox = { value: new THREE.Vector4(...facts.panels.lo, ...facts.panels.hi) };
      }
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>${VERTEX}`).replace("#include <uv_vertex>", "#include <uv_vertex>\nvLight = _ao; vMm = uv * 1000.0 - 200.0;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>${FRAGMENT}`)
        .replace("#include <map_fragment>", PAINT)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - smoother, 0.05, 1.0);")
        .replace("#include <normal_fragment_maps>", "normal = bend(normal, -vViewPosition, vMm, slope);")
        .replace("#include <aomap_fragment>", OCCLUDE);
    };
    return m;
  };

  const uppers = {
    textile: { skin: make("knit", 1), backing: make("knitBack"), face: make("knit") },
    plastic: { skin: make("plastic", 2), backing: make("plasticBack"), face: make("plastic") },
    leather: { skin: make("leather", 3), backing: make("leatherBack"), face: make("leather") },
  };
  const own = { mesh: "lining", lace: "lace", tip: "tip", webbing: "webbing", eyelets: "eyelets", thread: "thread", sheet: "sheet", cover: "cover", foam: "foam", rubber: "rubber" };
  const made = {};

  const object = new THREE.Group();
  object.name = "sneaker";
  const parts = Object.fromEntries(PARTS.map((p) => [p, Object.assign(new THREE.Group(), { name: p })]));
  object.add(...Object.values(parts));
  const dressed = [];
  const soles = { low: [], high: [] };
  let thread;
  for (const group of root.children.slice()) {
    const part = parts[group.name === "band" ? "outsole" : group.name];
    for (const mesh of group.children.slice()) {
      const what = mesh.material.name;
      mesh.material.dispose();
      keep(mesh.geometry);
      mesh.scale.multiplyScalar(1000);
      mesh.castShadow = mesh.receiveShadow = true;
      if (uppers.textile[what]) dressed.push([mesh, what]);
      else mesh.material = made[what] ??= make(own[what]);
      if (what === "thread") thread = mesh;
      if (part === parts.outsole) soles[group.name === "band" ? "high" : "low"].push(mesh);
      part.add(mesh);
    }
  }

  // the soft shadow where the shoe meets the ground: four pictures in one texture
  const names = ["floor whole", "floor band", "floor apart", "floor band_apart"];
  const maps = await Promise.all(names.map((n) => pixels(parser, n)));
  const { w: fw, h: fh } = maps[0];
  const mix = new Uint8Array(fw * fh * 4);
  for (let i = 0; i < fw * fh; i++) for (let k = 0; k < 4; k++) mix[i * 4 + k] = maps[k].data[i * 4];
  const ground = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: texture(mix, fw, fh, { wrap: THREE.ClampToEdgeWrapping, mip: false }) }, uState: state, uInk: { value: new THREE.Vector4(0.05, 0.065, 0.08, 0.8) }, uLid: { value: new THREE.Vector3(0, 1e4, 1e4) } },
      vertexShader: "varying vec2 vUv, vFloor; void main() { vUv = uv; vFloor = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec2 uState; uniform vec4 uInk; uniform vec3 uLid; varying vec2 vUv, vFloor;
        void main() {
          if (abs(vFloor.x - uLid.x) > uLid.y || abs(vFloor.y) > uLid.z) discard;
          vec4 m = texture2D(uMap, vUv);
          float see = mix(mix(m.r, m.g, uState.x), mix(m.b, m.a, uState.x), uState.y);
          vec2 e = smoothstep(vec2(0.0), vec2(0.14), vUv) * smoothstep(vec2(0.0), vec2(0.14), 1.0 - vUv);
          gl_FragColor = vec4(uInk.rgb, uInk.a * (1.0 - see) * e.x * e.y);
        }`,
    }),
  );
  const { x, z } = facts.floor;
  const shape = keep(new THREE.BufferGeometry());
  shape.setAttribute("position", new THREE.Float32BufferAttribute([x[0], 0, z[0], x[1], 0, z[0], x[0], 0, z[1], x[1], 0, z[1]], 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  shape.setIndex([0, 2, 1, 1, 2, 3]);
  const contact = new THREE.Mesh(shape, ground);
  contact.position.y = 0.15;
  contact.renderOrder = -1;
  object.add(contact);

  const now = { upper: "textile", builtFor: "sport", band: false };
  const set = (next = {}) => {
    Object.assign(now, next);
    for (const [mesh, what] of dressed) mesh.material = uppers[now.upper][what];
    if (thread) thread.visible = now.upper === "leather";
    for (const m of soles.low) m.visible = !now.band;
    for (const m of soles.high) m.visible = now.band;
    state.value.x = now.band ? 1 : 0;
  };
  // the lace goes first and the midsole last, so nothing ever passes through anything
  const explode = (t) => {
    PARTS.forEach((p, i) => {
      const k = Math.max(0, Math.min(1, (t - i * 0.028) / (1 - 5 * 0.028)));
      parts[p].position.y = facts.lift[p] * k * k * (3 - 2 * k);
    });
    const s = Math.max(0, Math.min(1, t / 0.85));
    state.value.y = s * (2 - s);
  };
  // the outermost point of a part on the right-hand side, for every way the shoe can be turned: a line to its name starts there
  const STEPS = 72;
  const edges = {};
  const v = new THREE.Vector3();
  const edgesOf = (part) => {
    const points = [];
    for (const m of parts[part].children) {
      m.updateMatrix();
      const a = m.geometry.attributes.position, every = Math.max(1, Math.floor(a.count / 1200));
      for (let i = 0; i < a.count; i += every) points.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrix).toArray());
    }
    return Array.from({ length: STEPS }, (_, k) => {
      const c = Math.cos((k / STEPS) * 2 * Math.PI), s = Math.sin((k / STEPS) * 2 * Math.PI);
      const far = points.map(([x, , z]) => x * c + z * s), most = Math.max(...far);
      const near = points.filter((_, i) => far[i] > most - 2);
      return [0, 1, 2].map((i) => near.reduce((n, p) => n + p[i], 0) / near.length);
    });
  };
  const edge = (part, yaw) => {
    const all = (edges[part] ??= edgesOf(part));
    const at = ((((yaw / (2 * Math.PI)) * STEPS) % STEPS) + STEPS) % STEPS, k = Math.floor(at), t = at - k;
    return all[k].map((n, i) => n + (all[(k + 1) % STEPS][i] - n) * t);
  };

  set();
  explode(0);
  return {
    object,
    parts,
    explode,
    set,
    edge,
    lift: facts.lift,
    /** What the shoe stands on: its middle, half its width and half its depth, in millimetres. */
    standOn: (x, wide, deep) => ground.uniforms.uLid.value.set(x, wide, deep),
    contact,
    dispose() {
      object.removeFromParent();
      for (const x of trash) x.dispose();
    },
  };
}
