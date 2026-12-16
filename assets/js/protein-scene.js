/**
 * WebGL protein stage.
 *
 * One continuous scene, driven by a single scroll progress value:
 *   0.0  a folded chain, calm and whole
 *   ~0.4 the requirements it misses, lit in red
 *   1.0  the chain dissolves into a map of knowledge points
 *
 * Geometry is a real Cα trace (256 residues) exported to assets/data/protein.json.
 */
import * as THREE from "./three.module.js";

const EMPTY = { count: 0, points: [], fail: [], targets: [], edges: [] };

export async function createProteinScene(canvas) {
  const data = await loadData();
  const n = data.count;
  if (!n) throw new Error("protein data missing");

  const isMobile = window.matchMedia("(max-width: 760px)").matches;
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200);
  const world = new THREE.Group();
  scene.add(world);

  const P = new Float32Array(data.points);
  const T = new Float32Array(data.targets);
  const failFlag = new Float32Array(data.fail);
  const nodes = [];
  for (let i = 0; i < n; i++) nodes.push(new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));

  /* ------------------------------------------------------------ uniforms */

  const U = {
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uFail: { value: 0 },
    uDim: { value: 0 },
  };

  /* ---------------------------------------------------------------- tube */

  const curve = new THREE.CatmullRomCurve3(nodes, false, "catmullrom", 0.5);
  const tubeGeo = new THREE.TubeGeometry(curve, isMobile ? 900 : 1500, 0.045, isMobile ? 6 : 9, false);

  const pos = tubeGeo.attributes.position;
  const uv = tubeGeo.attributes.uv;
  const aTarget = new Float32Array(pos.count * 3);
  const aFail = new Float32Array(pos.count);
  const aT = new Float32Array(pos.count);
  for (let v = 0; v < pos.count; v++) {
    const t = uv.getY(v);
    const idx = Math.min(n - 1, Math.round(t * (n - 1)));
    aTarget[v * 3] = T[idx * 3];
    aTarget[v * 3 + 1] = T[idx * 3 + 1];
    aTarget[v * 3 + 2] = T[idx * 3 + 2];
    aFail[v] = failFlag[idx];
    aT[v] = t;
  }
  tubeGeo.setAttribute("aTarget", new THREE.BufferAttribute(aTarget, 3));
  tubeGeo.setAttribute("aFail", new THREE.BufferAttribute(aFail, 1));
  tubeGeo.setAttribute("aT", new THREE.BufferAttribute(aT, 1));

  const tubeMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute float aFail;
      attribute float aT;
      uniform float uMorph;
      uniform float uTime;
      varying float vT;
      varying float vFail;
      varying float vRim;
      void main() {
        vec3 p = mix(position, aTarget, uMorph);
        float breathe = (1.0 - uMorph) * 0.016;
        p += breathe * vec3(
          sin(uTime * 0.7 + aT * 11.0),
          cos(uTime * 0.6 + aT * 9.0),
          sin(uTime * 0.5 + aT * 7.0)
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 nrm = normalize(normalMatrix * normal);
        vec3 viewDir = normalize(-mv.xyz);
        vRim = 1.0 - abs(dot(nrm, viewDir));
        vT = aT;
        vFail = aFail;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFail;
      uniform float uDim;
      uniform float uMorph;
      varying float vT;
      varying float vFail;
      varying float vRim;
      void main() {
        vec3 base = mix(vec3(0.10, 0.42, 0.52), vec3(0.52, 0.90, 1.0), pow(vT, 0.85));
        vec3 hot  = mix(vec3(0.95, 0.20, 0.18), vec3(1.0, 0.66, 0.44), vRim);
        float isFail = clamp(vFail * uFail, 0.0, 1.0);
        vec3 col = mix(base, hot, isFail);
        float rim = pow(vRim, 1.5);
        float glow = 0.22 + 0.78 * rim;
        float pulse = 0.9 + 0.1 * sin(uTime * 1.8 + vT * 6.2831);
        float dissolve = 1.0;
        float a = glow * pulse * (1.0 - uDim * 0.7) * 0.24 * dissolve;
        gl_FragColor = vec4(col * (0.85 + rim * 0.7), a);
      }
    `,
  });

  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  tube.frustumCulled = false;
  world.add(tube);

  // wide, dim halo pass for bloom-ish falloff
  const haloMat = tubeMat.clone();
  haloMat.uniforms = { uMorph: U.uMorph, uTime: U.uTime, uFail: U.uFail, uDim: U.uDim };
  haloMat.fragmentShader = tubeMat.fragmentShader.replace(
    "gl_FragColor = vec4(col * (1.0 + rim * 1.2), a);",
    "gl_FragColor = vec4(col, a * 0.55);"
  );
  const halo = new THREE.Mesh(tubeGeo, haloMat);
  halo.scale.setScalar(1.06);
  halo.frustumCulled = false;
  world.add(halo);

  /* ---------------------------------------------------------------- core */

  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute("position", new THREE.BufferAttribute(P.slice(), 3));
  coreGeo.setAttribute("aTarget", new THREE.BufferAttribute(T.slice(), 3));
  const coreMat = new THREE.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      uniform float uMorph;
      void main() {
        vec3 p = mix(position, aTarget, uMorph);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDim;
      uniform float uMorph;
      void main() { gl_FragColor = vec4(vec3(0.80, 0.95, 1.0), 0.16 * (1.0 - uDim) * (1.0 - 0.8 * uMorph)); }
    `,
  });
  const core = new THREE.Line(coreGeo, coreMat);
  core.frustumCulled = false;
  world.add(core);

  /* --------------------------------------------------------------- nodes */

  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute("position", new THREE.BufferAttribute(P.slice(), 3));
  nodeGeo.setAttribute("aTarget", new THREE.BufferAttribute(T.slice(), 3));
  nodeGeo.setAttribute("aFail", new THREE.BufferAttribute(failFlag.slice(), 1));
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) seed[i] = Math.random();
  nodeGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

  const nodeMat = new THREE.ShaderMaterial({
    uniforms: { uMorph: U.uMorph, uTime: U.uTime, uFail: U.uFail, uPixelRatio: { value: dpr } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute float aFail;
      attribute float aSeed;
      uniform float uMorph;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vFail;
      void main() {
        vec3 p = mix(position, aTarget, uMorph);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float twinkle = 0.7 + 0.3 * sin(uTime * 2.0 + aSeed * 6.2831);
        gl_PointSize = (7.0 + 7.0 * uMorph) * uPixelRatio * twinkle * (2.2 / -mv.z);
        vFail = aFail;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFail;
      varying float vFail;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.05, d);
        vec3 cool = vec3(0.66, 0.95, 1.0);
        vec3 hot = vec3(1.0, 0.44, 0.38);
        vec3 col = mix(cool, hot, clamp(vFail * uFail, 0.0, 1.0));
        gl_FragColor = vec4(col, core * 0.62);
      }
    `,
  });
  const points = new THREE.Points(nodeGeo, nodeMat);
  points.frustumCulled = false;
  world.add(points);

  /* ---------------------------------------------------------------- edges */

  const edgeCount = data.edges.length / 2;
  const ePos = new Float32Array(edgeCount * 2 * 3);
  const eTar = new Float32Array(edgeCount * 2 * 3);
  const eSide = new Float32Array(edgeCount * 2);
  for (let e = 0; e < edgeCount; e++) {
    const a = data.edges[e * 2];
    const b = data.edges[e * 2 + 1];
    for (let k = 0; k < 2; k++) {
      const idx = k === 0 ? a : b;
      const o = (e * 2 + k) * 3;
      ePos[o] = P[idx * 3];
      ePos[o + 1] = P[idx * 3 + 1];
      ePos[o + 2] = P[idx * 3 + 2];
      eTar[o] = T[idx * 3];
      eTar[o + 1] = T[idx * 3 + 1];
      eTar[o + 2] = T[idx * 3 + 2];
      eSide[e * 2 + k] = k;
    }
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
  edgeGeo.setAttribute("aTarget", new THREE.BufferAttribute(eTar, 3));
  edgeGeo.setAttribute("aSide", new THREE.BufferAttribute(eSide, 1));
  const edgeMat = new THREE.ShaderMaterial({
    uniforms: { uMorph: U.uMorph, uOpacity: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute float aSide;
      uniform float uMorph;
      varying float vSide;
      void main() {
        vec3 p = mix(position, aTarget, uMorph);
        vSide = aSide;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vSide;
      void main() {
        gl_FragColor = vec4(vec3(0.40, 0.80, 0.90), uOpacity * (0.035 + 0.10 * vSide));
      }
    `,
  });
  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  edges.frustumCulled = false;
  world.add(edges);


  /* ---------------------------------------------------------------- dust */

  const DUST = isMobile ? 260 : 700;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    const r = 2.4 + Math.random() * 6.5;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    dustPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    dustPos[i * 3 + 1] = r * Math.cos(ph) * 0.72;
    dustPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    dustSeed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uPixelRatio: { value: dpr } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.16 + aSeed * 12.0) * 0.3;
        p.x += cos(uTime * 0.13 + aSeed * 9.0) * 0.22;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (1.8 + aSeed * 3.0) * uPixelRatio * (5.0 / -mv.z);
        vA = 0.05 + aSeed * 0.16;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        if (length(gl_PointCoord - 0.5) > 0.5) discard;
        gl_FragColor = vec4(vec3(0.55, 0.84, 0.96), vA);
      }
    `,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  world.add(dust);

  /* --------------------------------------------------------------- state */

  const clock = new THREE.Clock();
  const pointer = new THREE.Vector2();
  const state = { progress: 0 };
  let running = true;
  let frameCount = 0;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function frame() {
    if (!running) return;
    const t = clock.getElapsedTime();
    const p = state.progress;

    const morph = smooth(0.45, 0.92, p) * 0.62;
    const fail = smooth(0.12, 0.38, p) * (1 - smooth(0.62, 0.86, p) * 0.55);
    const dim = smooth(0.955, 1.0, p);

    U.uTime.value = t;
    U.uMorph.value = morph;
    U.uFail.value = fail;
    U.uDim.value = dim;
    edgeMat.uniforms.uOpacity.value = smooth(0.55, 0.9, p) * 0.6;

    const az = -0.55 + p * 2.3 + Math.sin(t * 0.11) * 0.14 + pointer.x * 0.25;
    const el = 0.1 + Math.sin(t * 0.09) * 0.05 - smooth(0.15, 0.6, p) * 0.2 + pointer.y * 0.14;
    const radius = 4.7 - smooth(0.1, 0.45, p) * 0.9 + smooth(0.5, 0.98, p) * 2.1;

    camera.position.set(
      radius * Math.cos(el) * Math.cos(az),
      radius * Math.sin(el),
      radius * Math.cos(el) * Math.sin(az)
    );
    camera.lookAt(0, 0, 0);

    world.rotation.y = t * 0.04 + p * 0.35;
    world.rotation.x = Math.sin(t * 0.08) * 0.035;

    renderer.render(scene, camera);
    frameCount++;
    window.__frames = frameCount;
    window.__calls = renderer.info.render.calls;
    requestAnimationFrame(frame);
  }

  resize();
  requestAnimationFrame(frame);
  window.__proteinScene = null;

  const parts = { tube: tube, halo: halo, core: core, points: points, edges: edges, dust: dust };
  window.__cam = camera;
  window.__diag = function () {
    const v = new THREE.Vector3();
    let inFront = 0, inFrame = 0;
    const arr = cloudGeo.attributes.aTarget.array;
    for (let i = 0; i < arr.length; i += 3) {
      v.set(arr[i], arr[i + 1], arr[i + 2]);
      world.localToWorld(v);
      v.project(camera);
      if (v.z > -1 && v.z < 1) {
        inFront++;
        if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) inFrame++;
      }
    }
    return { inFront, inFrame, total: arr.length / 3, dpr: window.devicePixelRatio };
  };
  return {
    parts,
    probe() {
      const v = new THREE.Vector3(T[0], T[1], T[2]).project(camera);
      const p0 = new THREE.Vector3(P[0], P[1], P[2]).project(camera);
      return {
        progress: state.progress,
        morph: U.uMorph.value,
        fail: U.uFail.value,
        dim: U.uDim.value,
        edgeOpacity: edgeMat.uniforms.uOpacity.value,
        camera: camera.position.toArray().map((x) => +x.toFixed(2)),
        targetNDC: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)],
        baseNDC: [+p0.x.toFixed(2), +p0.y.toFixed(2), +p0.z.toFixed(2)],
        visiblePoints: points.visible,
        nodeAlpha: nodeMat.uniforms ? 1 : 0,
        frames: frameCount,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        pointsDrawn: renderer.info.render.points,
      };
    },
    setProgress(p) {
      state.progress = Math.max(0, Math.min(1, p));
    },
    setPointer(x, y) {
      pointer.set(x, y);
    },
    resize,
    dispose() {
      running = false;
      renderer.dispose();
      tubeGeo.dispose();
      tubeMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      edgeGeo.dispose();
      edgeMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
    },
  };
}

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

async function loadData() {
  try {
    const res = await fetch(new URL("../data/protein.json", import.meta.url));
    if (!res.ok) throw new Error("http " + res.status);
    return await res.json();
  } catch (err) {
    console.warn("[protein] scene disabled:", err);
    return EMPTY;
  }
}
