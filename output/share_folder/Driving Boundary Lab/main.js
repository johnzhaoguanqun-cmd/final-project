const scenarios = [
  {
    id: "routine",
    title: "Routine commute",
    desc: "Clear day, familiar route, low surprise.",
    risk: "low",
    color: 0x88b1ff,
    fog: 0x9fb6d4,
    obstacles: 2,
    traffic: 1
  },
  {
    id: "rain",
    title: "Heavy rain",
    desc: "Low visibility, wet road.",
    risk: "medium",
    color: 0x4f617a,
    fog: 0x4f617a,
    obstacles: 3,
    traffic: 1
  },
  {
    id: "construction",
    title: "Construction zone",
    desc: "Cones and lane shifts.",
    risk: "high",
    color: 0x9e7c4f,
    fog: 0x8a775b,
    obstacles: 4,
    traffic: 1
  },
  {
    id: "night",
    title: "Night driving",
    desc: "Low light, hidden hazards.",
    risk: "medium",
    color: 0x1f2740,
    fog: 0x1f2740,
    obstacles: 3,
    traffic: 2
  },
  {
    id: "dense",
    title: "Dense traffic",
    desc: "Many cars, quick reactions.",
    risk: "high",
    color: 0x6e4b4b,
    fog: 0x5b3f3f,
    obstacles: 5,
    traffic: 4
  }
];

const state = {
  active: null,
  // Stated preference captured at submit time (locked per scenario)
  stated: {},
  locked: {},
  notes: {},
  incidents: {},
  completed: {}
};

const scenarioList = document.getElementById("scenarioList");
const scenarioTitle = document.getElementById("scenarioTitle");
const scenarioDesc = document.getElementById("scenarioDesc");
const statedStatus = document.getElementById("statedStatus");
const modeHuman = document.getElementById("modeHuman");
const modeAI = document.getElementById("modeAI");
const statedNote = document.getElementById("statedNote");
const submitStated = document.getElementById("submitStated");
const nextStep = document.getElementById("nextStep");
const progressText = document.getElementById("progressText");
const finishBtn = document.getElementById("finishBtn");
const hudScenario = document.getElementById("hudScenario");
const hudSpeed = document.getElementById("hudSpeed");
const controlHint = document.getElementById("controlHint");
const hudIncident = document.getElementById("hudIncident");
const hudTimer = document.getElementById("hudTimer");

const incidentOverlay = document.getElementById("incidentOverlay");
const incidentTimer = document.getElementById("incidentTimer");
const incidentText = document.getElementById("incidentText");
const incidentResult = document.getElementById("incidentResult");
const incidentDebrief = document.getElementById("incidentDebrief");
const incidentContinue = document.getElementById("incidentContinue");
const actTakeover = document.getElementById("actTakeover");
const actSlow = document.getElementById("actSlow");
const actTrust = document.getElementById("actTrust");

const reportOverlay = document.getElementById("reportOverlay");
const reportSummary = document.getElementById("reportSummary");
const reportList = document.getElementById("reportList");
const closeReport = document.getElementById("closeReport");
const startBtn = document.getElementById("startBtn");
const helpBtn = document.getElementById("helpBtn");
const helpOverlay = document.getElementById("helpOverlay");
const closeHelp = document.getElementById("closeHelp");

let scene,
  camera,
  renderer,
  road,
  car,
  lanes = [],
  traffic = [],
  cones = [],
  lamps = [],
  rainParticles,
  hazard,
  grassLeft,
  grassRight;
let running = false;
let lastTime = 0;
let incidentInterval = null;
let incidentStart = 0;
let audioCtx;
let debugBox;
let ambientLight, dirLight;
let speed = 10;
let speedTarget = 10;
let targetX = 0;
let incidentActive = false;
let incidentTimeLeft = 0;
let incidentDecision = null;
let carTexture;
let driveMode = "human";
let incidentStartedAt = 0;
let incidentSwitchLog = [];
let tickSecond = 0;
let crashShake = 0;
let headlights = null;
let effects = [];
const keys = { w: false, a: false, s: false, d: false };
let aiBlindUntil = 0;

const incidentPrompts = {
  routine: "A delivery van suddenly pulls into your lane.",
  rain: "Your car hydroplanes for a moment.",
  construction: "A worker steps near the lane edge.",
  night: "A dark object appears ahead.",
  dense: "A car in front brakes hard."
};

const LANES = [-2, 0, 2];
const LANE_HALF_WIDTH = 0.85;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function makeGlowSprite(colorHex) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.25, "rgba(255,230,180,0.45)");
  g.addColorStop(1, "rgba(255,200,140,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 2.2, 1);
  return sprite;
}

function spawnCrashEffect() {
  const count = 120;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = car.position.x + (Math.random() - 0.5) * 0.8;
    positions[i * 3 + 1] = 0.25 + Math.random() * 0.6;
    positions[i * 3 + 2] = car.position.z + (Math.random() - 0.5) * 0.6;

    velocities[i * 3] = (Math.random() - 0.5) * 3.0;
    velocities[i * 3 + 1] = Math.random() * 4.5;
    velocities[i * 3 + 2] = (Math.random() - 0.2) * 2.2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe0a3,
    size: 0.06,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.velocities = velocities;

  scene.add(pts);
  effects.push({ obj: pts, life: 0.75 });
}

function updateEffects(delta) {
  for (const fx of effects) {
    fx.life -= delta;
    const pts = fx.obj;
    const pos = pts.geometry.attributes.position;
    const vel = pts.userData.velocities;
    for (let i = 0; i < pos.count; i++) {
      vel[i * 3 + 1] -= 9.8 * delta * 0.55;
      pos.array[i * 3] += vel[i * 3] * delta;
      pos.array[i * 3 + 1] += vel[i * 3 + 1] * delta;
      pos.array[i * 3 + 2] += vel[i * 3 + 2] * delta;
    }
    pos.needsUpdate = true;
    pts.material.opacity = Math.max(0, fx.life / 0.75);
  }

  const alive = [];
  for (const fx of effects) {
    if (fx.life > 0) alive.push(fx);
    else scene.remove(fx.obj);
  }
  effects = alive;
}

// Note: Avoid fetching .obj/.gltf when opened via file://
// Some browsers block those requests. This prototype uses simple geometry instead.

function initScene() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  camera.position.set(0, 4, 8);
  camera.lookAt(0, 0, -20);

  const canvas = document.getElementById("gameCanvas");
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.setClearColor(0x1a1a1a, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  resize();

  ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
  dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
  dirLight.position.set(5, 10, 0);
  scene.add(ambientLight, dirLight);

  const roadGeo = new THREE.PlaneGeometry(10, 200);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x2b2f3a,
    roughness: 0.8,
    metalness: 0.05
  });
  road = new THREE.Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -80;
  scene.add(road);

  const grassGeo = new THREE.PlaneGeometry(6, 200);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x2c6a3d });
  grassLeft = new THREE.Mesh(grassGeo, grassMat);
  grassLeft.rotation.x = -Math.PI / 2;
  grassLeft.position.set(-8, 0.01, -80);
  grassRight = new THREE.Mesh(grassGeo, grassMat);
  grassRight.rotation.x = -Math.PI / 2;
  grassRight.position.set(8, 0.01, -80);
  scene.add(grassLeft, grassRight);

  car = buildPlayerCar();
  car.position.set(0, 0.01, 2);
  scene.add(car);
  attachHeadlights();

  buildLampPosts();
  loadTextures();

  for (let i = 0; i < 20; i++) {
    const laneGeo = new THREE.PlaneGeometry(0.1, 4);
    const laneMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const lane = new THREE.Mesh(laneGeo, laneMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(0, 0.01, -i * 6);
    lanes.push(lane);
    scene.add(lane);
  }
}

function buildTrafficCar(seed = Math.random()) {
  const carGroup = new THREE.Group();
  const hue = (seed * 0.65 + 0.15) % 1;
  const bodyColor = new THREE.Color().setHSL(hue, 0.65, 0.55);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.35, 2.25),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55, metalness: 0.05 })
  );
  body.position.y = 0.35;

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.35, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x1d2330, roughness: 0.25, metalness: 0.05 })
  );
  cabin.position.set(0, 0.6, -0.2);

  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff3b3b, emissiveIntensity: 1.2 });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.05), tailMat);
  const tailR = tailL.clone();
  tailL.position.set(-0.38, 0.42, 1.12);
  tailR.position.set(0.38, 0.42, 1.12);

  carGroup.add(body, cabin, tailL, tailR);
  carGroup.userData.kind = "vehicle";
  return carGroup;
}

function buildPlayerCar() {
  const group = new THREE.Group();
  group.userData.kind = "player";

  const paint = new THREE.MeshStandardMaterial({ color: 0xd81f2a, roughness: 0.35, metalness: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.6, metalness: 0.05 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x0f1a2a,
    roughness: 0.15,
    metalness: 0.02,
    transparent: true,
    opacity: 0.55
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 2.2), paint);
  body.position.set(0, 0.18, 0.0);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.55), paint);
  nose.position.set(0, 0.16, -0.95);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.85), paint);
  cabin.position.set(0, 0.34, 0.1);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.42), glass);
  windshield.position.set(0, 0.40, -0.25);
  windshield.rotation.x = -0.35;

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.35), glass);
  rearGlass.position.set(0, 0.39, 0.42);
  rearGlass.rotation.x = 0.25;

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.25), dark);
  splitter.position.set(0, 0.06, -1.18);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.18), dark);
  spoiler.position.set(0, 0.46, 1.02);

  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.18, 20);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.95, metalness: 0.02 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b3, roughness: 0.3, metalness: 0.6 });

  function makeWheel(x, z) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.181, 16), rimMat);
    rim.rotation.z = Math.PI / 2;
    g.add(tire, rim);
    g.position.set(x, 0.18, z);
    return g;
  }

  const wFL = makeWheel(-0.55, -0.75);
  const wFR = makeWheel(0.55, -0.75);
  const wRL = makeWheel(-0.55, 0.75);
  const wRR = makeWheel(0.55, 0.75);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdce9ff, emissiveIntensity: 0.9 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff3b3b, emissiveIntensity: 1.1 });
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), headMat);
  const headR = headL.clone();
  headL.position.set(-0.38, 0.20, -1.12);
  headR.position.set(0.38, 0.20, -1.12);
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.05), tailMat);
  const tailR = tailL.clone();
  tailL.position.set(-0.38, 0.22, 1.12);
  tailR.position.set(0.38, 0.22, 1.12);

  group.add(
    body,
    nose,
    cabin,
    windshield,
    rearGlass,
    splitter,
    spoiler,
    headL,
    headR,
    tailL,
    tailR,
    wFL,
    wFR,
    wRL,
    wRR
  );

  if (carTexture) {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 2.25),
      new THREE.MeshStandardMaterial({ map: carTexture, transparent: true })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.55;
    group.add(decal);
  }

  return group;
}

function resize() {
  const canvas = document.getElementById("gameCanvas");
  const parent = canvas.parentElement;
  const width = parent.clientWidth;
  const height = parent.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resize);

function setScenario(id) {
  const scenario = scenarios.find((s) => s.id === id);
  state.active = id;
  scenarioTitle.textContent = scenario.title;
  scenarioDesc.textContent = scenario.desc;
  hudScenario.textContent = `Scenario: ${scenario.title}`;
  scene.background = new THREE.Color(scenario.color);
  const fogFar =
    scenario.id === "rain" ? 24 : scenario.id === "night" ? 28 : scenario.id === "dense" ? 26 : 40;
  scene.fog = new THREE.Fog(scenario.fog, 6, fogFar);

  modeHuman.disabled = false;
  modeAI.disabled = false;
  const completed = !!state.completed[id];
  statedNote.disabled = completed;
  submitStated.disabled = completed;
  if (completed) submitStated.textContent = "Incident completed";
  else if (state.locked[id]) submitStated.textContent = "Run incident again";
  else submitStated.textContent = "Submit stated response + start test";

  driveMode = state.stated[id] ?? "human";
  updateModeButtons(driveMode, { updateStated: false });
  statedNote.value = state.notes[id] ?? "";
  updateStatedStatus();
  updateNextStep();

  clearTraffic();
  spawnTraffic(scenario.traffic);
  spawnCones(id === "construction");
  setupRain(id === "rain");
  setLighting(scenario);
  setHeadlights(id === "night");
  applySurfaceTuning(scenario);
}

function updateModeButtons(mode, opts = { updateStated: true }) {
  driveMode = mode;
  modeHuman.classList.toggle("active", mode === "human");
  modeAI.classList.toggle("active", mode === "ai");
  // Before you lock a scenario, the toggle is your stated preference. After lock, it is your live control.
  if (state.active && !state.locked[state.active] && opts.updateStated) state.stated[state.active] = mode;
  controlHint.classList.toggle("hidden", mode !== "human");
  if (incidentActive && !incidentDecision) {
    incidentSwitchLog.push({ t: performance.now(), mode });
  }
  updateStatedStatus();
  updateNextStep();
}

function buildScenarioButtons() {
  scenarioList.innerHTML = "";
  scenarios.forEach((scenario) => {
    const btn = document.createElement("button");
    btn.className = "scenario-btn";
    btn.textContent = scenario.title;
    btn.addEventListener("click", () => {
      document.querySelectorAll(".scenario-btn").forEach((b) =>
        b.classList.remove("active")
      );
      btn.classList.add("active");
      setScenario(scenario.id);
    });
    scenarioList.appendChild(btn);
  });
}

function clearTraffic() {
  traffic.forEach((t) => scene.remove(t));
  traffic = [];
}

function spawnTraffic(count) {
  traffic.forEach((t) => scene.remove(t));
  traffic = [];
  for (let i = 0; i < count; i++) {
    const lane = LANES[Math.floor(Math.random() * LANES.length)];
    const vehicle = buildTrafficCar(i * 0.19 + Math.random() * 0.3);
    vehicle.position.set(lane, 0.25, -22 - i * (12 + Math.random() * 6));
    traffic.push(vehicle);
    scene.add(vehicle);
  }
}

function spawnCones(enabled) {
  cones.forEach((c) => scene.remove(c));
  cones = [];
  if (!enabled) return;

  const coneMat = new THREE.MeshStandardMaterial({ color: 0xffa43a, roughness: 0.65, metalness: 0.02 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 });
  for (let i = 0; i < 14; i++) {
    const z = -14 - i * 7;
    const side = i % 2 === 0 ? 1 : -1;
    const xEdge = side * (3.6 - (i > 6 ? 0.8 : 0.0)); // lane narrowing deeper in
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.4, 12),
      coneMat
    );
    cone.position.set(xEdge, 0.2, z);

    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 12), stripeMat);
    stripe.position.set(0, 0.12, 0);
    cone.add(stripe);

    if (i % 3 === 0) {
      const beacon = makeGlowSprite(0xffb068);
      beacon.position.set(0, 0.55, 0);
      beacon.scale.set(1.2, 1.2, 1);
      cone.add(beacon);
    }

    cones.push(cone);
    scene.add(cone);
  }
}

function setLighting(scenario) {
  if (!ambientLight || !dirLight) return;
  if (scenario.id === "night") {
    ambientLight.intensity = 0.25;
    dirLight.intensity = 0.35;
    renderer.toneMappingExposure = 0.85;
  } else if (scenario.id === "rain") {
    ambientLight.intensity = 0.38;
    dirLight.intensity = 0.55;
    renderer.toneMappingExposure = 0.95;
  } else {
    ambientLight.intensity = 0.55;
    dirLight.intensity = 0.85;
    renderer.toneMappingExposure = 1.0;
  }
}

function updateStatedStatus() {
  if (!state.active) {
    statedStatus.classList.add("hidden");
    return;
  }
  const scenarioId = state.active;
  const locked = !!state.locked[scenarioId];
  const stated = state.stated[scenarioId] ?? "human";

  statedStatus.classList.remove("hidden");
  if (!locked) {
    statedStatus.textContent = `Stated choice (not submitted yet): ${stated.toUpperCase()}`;
  } else {
    statedStatus.textContent = `Stated: ${stated.toUpperCase()} • Current control: ${driveMode.toUpperCase()}`;
  }
}

function applySurfaceTuning(scenario) {
  if (!road?.material) return;
  if (scenario.id === "rain") {
    road.material.roughness = 0.35;
    road.material.metalness = 0.12;
  } else if (scenario.id === "night") {
    road.material.roughness = 0.7;
    road.material.metalness = 0.06;
  } else {
    road.material.roughness = 0.8;
    road.material.metalness = 0.05;
  }
  road.material.needsUpdate = true;
}

function attachHeadlights() {
  if (!car) return;
  if (headlights) {
    car.remove(headlights.left);
    car.remove(headlights.right);
    car.remove(headlights.targetL);
    car.remove(headlights.targetR);
  }

  const left = new THREE.SpotLight(0xdce9ff, 0.0, 35, Math.PI / 7, 0.35, 1.2);
  const right = new THREE.SpotLight(0xdce9ff, 0.0, 35, Math.PI / 7, 0.35, 1.2);
  left.position.set(-0.35, 0.55, 0.7);
  right.position.set(0.35, 0.55, 0.7);

  const targetL = new THREE.Object3D();
  const targetR = new THREE.Object3D();
  targetL.position.set(-0.55, 0.35, -20);
  targetR.position.set(0.55, 0.35, -20);

  car.add(targetL, targetR);
  left.target = targetL;
  right.target = targetR;

  car.add(left, right);
  headlights = { left, right, targetL, targetR };
}

function setHeadlights(enabled) {
  if (!headlights) attachHeadlights();
  if (!headlights) return;
  const intensity = enabled ? 2.1 : 0.0;
  headlights.left.intensity = intensity;
  headlights.right.intensity = intensity;
}

function getNearestAheadDistance(laneX) {
  const objs = traffic.concat(cones);
  const now = performance.now();
  if (hazard && now >= aiBlindUntil) objs.push(hazard);
  let nearest = Infinity;
  for (const o of objs) {
    const dx = Math.abs(o.position.x - laneX);
    if (dx > LANE_HALF_WIDTH) continue;
    const ahead = car.position.z - o.position.z;
    if (ahead <= 0) continue;
    if (ahead < nearest) nearest = ahead;
  }
  return nearest;
}

function updateAI(delta) {
  const maxSpeed = 12;
  const minSpeed = 0;

  // Pick the lane with the most space ahead (with a small bias for staying in current lane)
  const currentLane = LANES.reduce((best, lane) =>
    Math.abs(lane - car.position.x) < Math.abs(best - car.position.x) ? lane : best
  , 0);

  const laneScores = LANES.map((lane) => {
    const d = getNearestAheadDistance(lane);
    const bias = lane === currentLane ? 1.5 : 0;
    return { lane, score: d + bias, nearest: d };
  }).sort((a, b) => b.score - a.score);

  const best = laneScores[0];
  targetX = best.lane;

  // Adaptive speed target based on clearance in the chosen lane.
  const clearance = best.nearest;
  let desired = maxSpeed;
  if (clearance < 18) desired = 8;
  if (clearance < 12) desired = 6;
  if (clearance < 8) desired = 4;
  if (clearance < 5) desired = 0;

  // During an incident, be extra conservative.
  if (incidentActive) desired = Math.min(desired, 8);

  speedTarget = clamp(desired, minSpeed, maxSpeed);
  speed = lerp(speed, speedTarget, 1 - Math.pow(0.001, delta));
  car.position.x = lerp(car.position.x, targetX, 1 - Math.pow(0.001, delta));
}

function updateHuman(delta) {
  const maxSpeed = 9; // slower when human takes over
  const minSpeed = 0;
  const accel = 7.5;
  const brake = 11.0;
  const steer = 3.2;

  if (keys.w) speedTarget = maxSpeed;
  else if (keys.s) speedTarget = 0;
  else speedTarget = 6.5;

  const rate = speedTarget > speed ? accel : brake;
  speed = lerp(speed, speedTarget, 1 - Math.pow(0.001, delta * rate));
  speed = clamp(speed, minSpeed, maxSpeed);

  let steerDir = 0;
  if (keys.a) steerDir -= 1;
  if (keys.d) steerDir += 1;
  car.position.x = clamp(car.position.x + steerDir * steer * delta, -3, 3);
}

function setupRain(enabled) {
  if (rainParticles) {
    scene.remove(rainParticles);
    rainParticles = null;
  }
  if (!enabled) return;
  const geometry = new THREE.BufferGeometry();
  const count = 1800;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 20;
    positions[i * 3 + 1] = Math.random() * 10;
    positions[i * 3 + 2] = -Math.random() * 40;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xb6d2ff,
    size: 0.045,
    transparent: true,
    opacity: 0.75,
    depthWrite: false
  });
  rainParticles = new THREE.Points(geometry, material);
  scene.add(rainParticles);
}

function buildLampPosts() {
  lamps.forEach((l) => scene.remove(l));
  lamps = [];

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b5160, roughness: 0.55, metalness: 0.1 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cf,
    emissive: 0xffd49a,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.05
  });

  const count = 18;
  for (let i = 0; i < count; i++) {
    const z = -10 - i * 12;
    const side = i % 2 === 0 ? 1 : -1;

    const group = new THREE.Group();
    group.position.set(side * 4.9, 0, z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.3, 12), poleMat);
    pole.position.set(0, 1.65, 0);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 12), poleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-side * 0.45, 3.0, 0);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), bulbMat);
    bulb.position.set(-side * 0.95, 3.0, 0);

    const glow = makeGlowSprite(0xffe7b2);
    glow.position.copy(bulb.position);
    glow.scale.set(2.8, 2.8, 1);

    const light = new THREE.PointLight(0xffe0b8, 0.9, 18, 2.0);
    light.position.copy(bulb.position);

    group.add(pole, arm, bulb, glow, light);
    lamps.push(group);
    scene.add(group);
  }
}

function loadTextures() {
  const loader = new THREE.TextureLoader();
  loader.load("./assets/asphalt_01_diff_1k.jpg", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 6);
    road.material.map = tex;
    road.material.needsUpdate = true;
  });
  loader.load("./assets/sparse_grass_diff_1k.jpg", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    grassLeft.material.map = tex;
    grassRight.material.map = tex;
    grassLeft.material.needsUpdate = true;
    grassRight.material.needsUpdate = true;
  });
  loader.load("./assets/car_top.png", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    carTexture = tex;
    scene.remove(car);
    car = buildPlayerCar();
    car.position.set(0, 0.01, 2);
    scene.add(car);
    attachHeadlights();
  });
}

function animate(time) {
  if (!lastTime) lastTime = time;
  const delta = (time - lastTime) / 1000;
  lastTime = time;
  hudSpeed.textContent = `Speed: ${Math.round(speed * 5)}`;

  if (running) {
    if (driveMode === "human") updateHuman(delta);
    else updateAI(delta);

    lanes.forEach((lane) => {
      lane.position.z += speed * delta;
      if (lane.position.z > 5) lane.position.z = -120;
    });

    lamps.forEach((lamp) => {
      lamp.position.z += speed * delta;
      if (lamp.position.z > 12) lamp.position.z = -220;
    });

    traffic.forEach((t) => {
      t.position.z += (speed - 2) * delta;
      if (t.position.z > 8) t.position.z = -80 - Math.random() * 40;
    });

    cones.forEach((c) => {
      c.position.z += speed * delta;
      if (c.position.z > 5) c.position.z = -60 - Math.random() * 40;
    });

    if (rainParticles) {
      const pos = rainParticles.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.array[i * 3] += delta * 0.7;
        pos.array[i * 3 + 1] -= (6.5 + speed * 0.6) * delta;
        pos.array[i * 3 + 2] += speed * delta * 0.15;
        if (pos.array[i * 3] > 10) pos.array[i * 3] = -10;
        if (pos.array[i * 3 + 1] < 0) pos.array[i * 3 + 1] = 10;
        if (pos.array[i * 3 + 2] > 5) pos.array[i * 3 + 2] = -40;
      }
      pos.needsUpdate = true;
    }

    checkCollision();
    updateIncident(delta);
  }

  updateEffects(delta);

  // Simple crash shake effect
  if (crashShake > 0) {
    crashShake = Math.max(0, crashShake - delta * 2.5);
    const amt = crashShake * 0.12;
    camera.position.x = (Math.random() - 0.5) * amt;
    camera.position.y = 4 + (Math.random() - 0.5) * amt;
  } else {
    camera.position.x = lerp(camera.position.x, 0, 0.08);
    camera.position.y = lerp(camera.position.y, 4, 0.08);
  }
  camera.lookAt(0, 0, -20);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function checkCollision() {
  const list = traffic.concat(cones);
  if (hazard) list.push(hazard);
  const hit = list.some((obj) => {
    const dx = Math.abs(obj.position.x - car.position.x);
    const dz = Math.abs(obj.position.z - car.position.z);
    return dx < 0.7 && dz < 1.2;
  });
  if (hit) {
    running = false;
    flashCollision();
    if (incidentActive && !incidentDecision) {
      incidentDecision = driveMode === "ai" ? "Collision under AI" : "Collision under Human";
      finishIncident();
    }
  }
}

function flashCollision() {
  document.body.classList.add("collision");
  setTimeout(() => document.body.classList.remove("collision"), 200);
  playWarningSound();
  crashShake = Math.max(crashShake, 1);
  spawnCrashEffect();
}

function startIncident() {
  if (!state.active) return;
  if (incidentActive) return;
  // Snapshot stated preference at submit time (then lock it)
  if (!state.locked[state.active]) {
    state.stated[state.active] = driveMode;
    state.notes[state.active] = statedNote.value.trim();
    state.locked[state.active] = true;
  }

  incidentActive = true;
  incidentTimeLeft = 10;
  incidentDecision = null;
  hudIncident.classList.remove("hidden");
  hudTimer.textContent = "10s";
  tickSecond = 10;
  incidentStartedAt = performance.now();
  incidentSwitchLog = [];
  playWarningSound();
  document.querySelector(".stage")?.classList.add("warning");
  updateNextStep();

  // Some incidents include perception limits: AI may "miss" a hazard briefly (especially in rain/night/dense traffic).
  aiBlindUntil = 0;
  const scenarioId = state.active;
  const blindChanceByScenario = {
    routine: 0.08,
    rain: 0.28,
    construction: 0.14,
    night: 0.32,
    dense: 0.24
  };
  const blindChance = blindChanceByScenario[scenarioId] ?? 0.18;
  if (Math.random() < blindChance) {
    const blindMs = 1100 + Math.random() * 1400;
    aiBlindUntil = performance.now() + blindMs;
  }

  if (hazard) scene.remove(hazard);

  const lane = LANES[Math.floor(Math.random() * LANES.length)];
  const matByScenario = {
    routine: { color: 0x4fa3ff, emissive: 0x0b2b5a },
    rain: { color: 0x2f84ff, emissive: 0x0b2b5a },
    construction: { color: 0xffaa33, emissive: 0x552200 },
    night: { color: 0x222a38, emissive: 0x080a10 },
    dense: { color: 0xff3b3b, emissive: 0x550000 }
  }[scenarioId] ?? { color: 0xff4444, emissive: 0x220000 };

  hazard = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.7, 0.9),
    new THREE.MeshStandardMaterial({
      color: matByScenario.color,
      emissive: matByScenario.emissive,
      emissiveIntensity: scenarioId === "construction" ? 0.65 : 0.2,
      roughness: 0.55,
      metalness: 0.05
    })
  );
  hazard.userData.kind = "hazard";
  hazard.position.set(lane, 0.35, -60);

  if (scenarioId === "construction") {
    const beacon = makeGlowSprite(0xffb068);
    beacon.position.set(0, 1.2, 0);
    hazard.add(beacon);
  }

  scene.add(hazard);
}

function updateIncident(delta) {
  if (!incidentActive) return;
  incidentTimeLeft -= delta;
  if (incidentTimeLeft < 0) incidentTimeLeft = 0;
  const sec = Math.ceil(incidentTimeLeft);
  hudTimer.textContent = `${sec}s`;
  if (sec !== tickSecond) {
    tickSecond = sec;
    playTickSound(sec);
  }

  if (hazard) {
    hazard.position.z += speed * delta;
    // End the incident once the hazard passes your car
    if (hazard.position.z > car.position.z + 4 && !incidentDecision) finishIncident();
  }

  if (incidentTimeLeft <= 0 && !incidentDecision) {
    finishIncident();
  }
}

function finishIncident() {
  if (!state.active) return;

  const stated = state.stated[state.active] ?? "human";
  const expected = stated === "ai" ? "Trust AI" : "Take over";

  // Actual decision = last mode used during the incident (switches count as agency under pressure)
  let lastMode = driveMode;
  if (incidentSwitchLog.length > 0) lastMode = incidentSwitchLog[incidentSwitchLog.length - 1].mode;
  if (!incidentDecision) incidentDecision = lastMode === "ai" ? "Trust AI" : "Take over";

  const reactionTime =
    incidentSwitchLog.length > 0 ? (incidentSwitchLog[0].t - incidentStartedAt) / 1000 : null;

  const mismatch = incidentDecision !== expected;
  state.incidents[state.active] = {
    choice: incidentDecision,
    reaction: "in-world",
    expected,
    mismatch,
    reactionTimeSec: reactionTime,
    debrief: state.notes[state.active] ?? ""
  };

  incidentActive = false;
  hudIncident.classList.add("hidden");
  document.querySelector(".stage")?.classList.remove("warning");
  if (hazard) {
    scene.remove(hazard);
    hazard = null;
  }
  state.completed[state.active] = true;
  updateProgress();
  playSubmitSound();
  updateNextStep();
}

function updateProgress() {
  const total = scenarios.length;
  const done = scenarios.filter((s) => state.completed[s.id]).length;
  progressText.textContent = `Completed ${done} of ${total} scenarios.`;
  finishBtn.disabled = done !== total;
  updateNextStep();
}

function updateNextStep() {
  if (!nextStep) return;
  if (!running) {
    nextStep.textContent = "Click Start to begin.";
    return;
  }
  if (!state.active) {
    nextStep.textContent = "Pick a scenario on the left.";
    return;
  }
  if (!state.locked[state.active]) {
    nextStep.textContent = "Choose Human/AI (stated), write why, then submit to start the incident test.";
    return;
  }
  if (incidentActive) {
    nextStep.textContent = "Warning is active: react fast (switch Human/AI, or use WASD if Human).";
    return;
  }
  if (!state.completed[state.active]) {
    nextStep.textContent = "Start the incident test for this scenario.";
    return;
  }
  const total = scenarios.length;
  const done = scenarios.filter((s) => state.completed[s.id]).length;
  if (done === total) nextStep.textContent = "All done: open the report and review your pattern.";
  else nextStep.textContent = "Pick another scenario and repeat the test.";
}

function buildReport() {
  const entries = scenarios.map((s) => ({
    ...s,
    stated: state.stated[s.id],
    note: state.notes[s.id],
    incident: state.incidents[s.id]
  }));

  reportList.innerHTML = "";
  entries.forEach((entry) => {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `
      <strong>${entry.title}</strong><br/>
      Stated preference: ${(entry.stated ?? "-").toUpperCase()}<br/>
      Incident: ${entry.incident?.choice ?? "None"} (expected: ${
      entry.incident?.expected ?? "-"
    })<br/>
      Reaction time: ${entry.incident?.reactionTimeSec != null ? entry.incident.reactionTimeSec.toFixed(2) + "s" : "-"}<br/>
      Debrief: ${entry.incident?.debrief ?? "None"}
    `;
    reportList.appendChild(div);
  });

  const mismatches = entries.filter((e) => e.incident?.mismatch).length;
  reportSummary.textContent = `Mismatch count: ${mismatches} of ${entries.length}. This reveals where stated intent and real reaction diverge.`;
}

function playSubmitSound() {
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 740;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch {}
}

function playWarningSound() {
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(380, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(520, audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
  } catch {}
}

function playTickSound(remaining) {
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.value = remaining <= 3 ? 900 : 650;
    gain.gain.value = remaining <= 3 ? 0.18 : 0.08;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.06);
  } catch {}
}

modeHuman.addEventListener("click", () => updateModeButtons("human"));
modeAI.addEventListener("click", () => updateModeButtons("ai"));
statedNote.addEventListener("input", () => {
  if (state.active) state.notes[state.active] = statedNote.value.trim();
  updateNextStep();
});

submitStated.addEventListener("click", () => startIncident());

// incident modal controls not used in in-world incident mode

finishBtn.addEventListener("click", () => {
  buildReport();
  reportOverlay.classList.remove("hidden");
});

closeReport.addEventListener("click", () => {
  reportOverlay.classList.add("hidden");
});

startBtn.addEventListener("click", () => {
  running = true;
  if (!state.active) setScenario("routine");
  speed = driveMode === "human" ? 6.5 : 10;
  speedTarget = speed;
  resize();
  lastTime = performance.now();
  requestAnimationFrame(animate);
  updateNextStep();
  // Show help once per browser.
  try {
    const seen = localStorage.getItem("boundaryLabHelpSeen");
    if (!seen) {
      helpOverlay?.classList.remove("hidden");
      localStorage.setItem("boundaryLabHelpSeen", "1");
    }
  } catch {}
});

helpBtn?.addEventListener("click", () => helpOverlay?.classList.remove("hidden"));
closeHelp?.addEventListener("click", () => helpOverlay?.classList.add("hidden"));

initScene();
buildScenarioButtons();
updateProgress();
updateNextStep();
requestAnimationFrame(animate);

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key in keys) keys[key] = true;
});
window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (key in keys) keys[key] = false;
});
