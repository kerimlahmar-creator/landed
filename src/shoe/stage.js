// The photo studio around the shoe: light, floor, camera, and a picture that sharpens once nothing moves.
import * as THREE from "three";
import { FOV } from "./lens.ts";

const mixn = (a, b, t) => a + (b - a) * t;

// what the shoe reflects: a pale room with one big lamp overhead, a tall one on the left and a dark side to the right
function room(renderer) {
  const s = new THREE.Scene();
  const box = new THREE.BoxGeometry();
  const mats = [];
  const wall = (c, k = 1) => {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    m.color.set(c).multiplyScalar(k);
    mats.push(m);
    return m;
  };
  const add = (mat, w, h, d, x, y, z, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(box, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    s.add(m);
  };
  const sides = [wall("#aeb4b8", 0.55), wall("#c9ced1", 0.85), wall("#ffffff", 0.9), wall("#e6e8e9", 0.72), wall("#c6cbce", 0.75), wall("#d4d8da", 0.8)];
  const shell = new THREE.Mesh(box, sides);
  shell.scale.set(20, 12, 20);
  shell.position.y = 5;
  s.add(shell);
  add(wall("#fffdf8", 9), 7, 0.1, 5, -1.5, 9.6, 2.5); // overhead
  add(wall("#ffffff", 6.5), 0.1, 6, 5, -9, 4.4, 3.5); // tall lamp on the left
  add(wall("#f4f8ff", 3), 5, 3.5, 0.1, 5, 4.5, 9.4); // front, low and wide
  add(wall("#ffffff", 4), 6, 1.2, 0.1, 1, 6.8, -9.4); // rim light from behind
  const p = new THREE.PMREMGenerator(renderer);
  const env = p.fromScene(s, 0.02, 0.1, 100);
  p.dispose();
  box.dispose();
  for (const m of mats) m.dispose();
  return env;
}

const quadVertex = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/** The background stays see-through. `view.place(apart)` says where the shoe stands: see src/page/layout.ts. */
export function makeStage(canvas, { onFrame } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const env = room(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.92;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 200, 9000);

  const small = Math.min(screen.width, screen.height) < 500;
  const lamp = new THREE.DirectionalLight("#fffaf2", 2.1);
  const lampAt = new THREE.Vector3(-560, 1150, 620);
  lamp.position.copy(lampAt);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(lamp.shadow.camera, { left: -330, right: 330, top: 470, bottom: -260, near: 300, far: 2400 });
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.9;
  lamp.shadow.radius = 5;
  scene.add(lamp, lamp.target);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: "#10161b", opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.renderOrder = -2;
  scene.add(floor);
  const turn = new THREE.Group();
  scene.add(turn);

  // many slightly different pictures are added up once the shoe rests: soft shadows and clean edges
  const half = { type: THREE.HalfFloatType, depthBuffer: true };
  const shot = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4 });
  const sum = new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false });
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  sheet.frustumCulled = false;
  const wall = new THREE.Scene();
  wall.add(sheet);
  const addUp = new THREE.ShaderMaterial({
    uniforms: { uShot: { value: shot.texture } },
    vertexShader: quadVertex,
    fragmentShader: "uniform sampler2D uShot; varying vec2 vUv; void main() { gl_FragColor = min(texture2D(uShot, vUv), vec4(12.0)); }",
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ConstantAlphaFactor,
    blendDst: THREE.OneMinusConstantAlphaFactor,
  });
  const develop = new THREE.ShaderMaterial({
    uniforms: { uSum: { value: sum.texture } },
    vertexShader: quadVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSum; varying vec2 vUv;
      vec3 tone(vec3 c) {
        float x = min(c.r, min(c.g, c.b));
        float o = x < 0.08 ? x - 6.25 * x * x : 0.04;
        c -= o;
        float p = max(c.r, max(c.g, c.b));
        const float start = 0.76;
        if (p < start) return c;
        float d = 1.0 - start, n = 1.0 - d * d / (p + d - start);
        c *= n / p;
        return mix(c, vec3(n), 1.0 - 1.0 / (0.15 * (p - n) + 1.0));
      }
      void main() {
        vec4 s = texture2D(uSum, vUv);
        vec3 c = tone(s.rgb / max(s.a, 1e-4));
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        gl_FragColor = vec4(c * s.a, s.a);
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });

  const view = { yaw: 0, apart: 0, w: 1, h: 1, place: null };
  let shoe = null, count = 0, asked = 0, gone = false, last = 0;
  const GOAL = small ? 28 : 72;

  function aim() {
    const { w, h } = view;
    const { scale, lean, tall, x, ground, lid } = view.place(view.apart);
    floor.scale.set(lid.wide, lid.deep, 1);
    floor.position.x = lid.x;
    shoe.standOn(lid.x, lid.wide / 2, lid.deep / 2);
    camera.aspect = w / h;
    const d = h / 2 / Math.tan((camera.fov / 360) * Math.PI) / scale;
    const mid = tall / 2, up = Math.sin(lean), flat = Math.cos(lean);
    camera.position.set(0, mid + up * d, flat * d);
    camera.lookAt(0, mid, 0);
    camera.near = Math.max(50, d - 700);
    camera.far = d + 1600;
    // the middle of the ground lands exactly on the line it was given
    const dx = x - w / 2, dy = ground - h / 2 - (mid * flat * scale * d) / (d + mid * up);
    const j = count ? halton(count) : [0, 0];
    const pr = renderer.getPixelRatio();
    camera.setViewOffset(w, h, -dx + j[0] / pr, -dy + j[1] / pr, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  const radical = (i, b) => {
    let f = 1, r = 0;
    while (i > 0) (f /= b), (r += f * (i % b)), (i = Math.floor(i / b));
    return r;
  };
  const halton = (i) => [radical(i, 2) - 0.5, radical(i, 3) - 0.5];

  function frame() {
    asked = 0;
    if (gone || !shoe || !view.place) return;
    turn.rotation.y = view.yaw;
    aim();
    if (count === 0) onFrame?.(api);
    floor.material.opacity = mixn(0.2, 0.09, view.apart); // the shadows of the high parts land far away: keep them faint
    // the lamp is a disc, not a point
    if (count) {
      const r = Math.sqrt(radical(count, 5)) * 150, a = count * 2.39996;
      lamp.position.copy(lampAt).add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r * 0.8));
      lamp.shadow.radius = 2.5;
    } else {
      lamp.position.copy(lampAt);
      lamp.shadow.radius = 6;
    }
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(shot);
    renderer.clear();
    renderer.render(scene, camera);
    addUp.blendAlpha = 1 / (count + 1);
    sheet.material = addUp;
    renderer.autoClear = false;
    renderer.setRenderTarget(sum);
    renderer.render(wall, flat);
    sheet.material = develop;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(wall, flat);
    renderer.autoClear = true;
    count++;
    last = performance.now();
    if (count < GOAL) asked = requestAnimationFrame(frame);
    else api.onRest?.();
  }

  const api = {
    renderer,
    camera,
    view,
    THREE,
    put(s) {
      shoe = s;
      s.object.position.x = -149;
      turn.add(s.object);
      api.draw();
    },
    draw() {
      count = 0;
      if (!asked && !gone) asked = requestAnimationFrame(frame);
    },
    size(w, h, ratio = Math.min(devicePixelRatio, 2)) {
      if (w === view.w && h === view.h) return;
      view.w = w;
      view.h = h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      for (const t of [shot, sum]) t.setSize(Math.round(w * ratio), Math.round(h * ratio));
      api.draw();
    },
    turnTo(yaw) {
      view.yaw = yaw;
      api.draw();
    },
    // where a point of a part (in the shoe's own millimetres) is on the stage, in pixels
    where(part, p, out = new THREE.Vector3()) {
      out.set(...p);
      turn.updateMatrixWorld(true);
      shoe.parts[part].localToWorld(out).project(camera);
      return { x: ((out.x + 1) / 2) * view.w, y: ((1 - out.y) / 2) * view.h };
    },
    resting: () => count >= GOAL,
    dispose() {
      gone = true;
      cancelAnimationFrame(asked);
      shoe?.dispose();
      for (const x of [shot, sum, env, addUp, develop, sheet.geometry, floor.geometry, floor.material, lamp.shadow, renderer]) x.dispose();
    },
  };
  return api;
}
