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
const navTask = document.getElementById("navTask");
const navArrow = document.getElementById("navArrow");
const navPrompt = document.getElementById("navPrompt");
const navTimer = document.getElementById("navTimer");
const incidentControls = document.getElementById("incidentControls");
const incidentHuman = document.getElementById("incidentHuman");
const incidentAI = document.getElementById("incidentAI");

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
const tabSummary = document.getElementById("tabSummary");
const tabInsights = document.getElementById("tabInsights");
const reportSummaryView = document.getElementById("reportSummaryView");
const reportInsightsView = document.getElementById("reportInsightsView");
const openInsights = document.getElementById("openInsights");
const aiPatternText = document.getElementById("aiPatternText");
const lessonText = document.getElementById("lessonText");
const startBtn = document.getElementById("startBtn");
const helpBtn = document.getElementById("helpBtn");
const helpOverlay = document.getElementById("helpOverlay");
const closeHelp = document.getElementById("closeHelp");
const introOverlay = document.getElementById("introOverlay");
const introStart = document.getElementById("introStart");
const crashOverlay = document.getElementById("crashOverlay");
const crashText = document.getElementById("crashText");
const restartScenarioBtn = document.getElementById("restartScenario");
const closeCrashBtn = document.getElementById("closeCrash");
const toastEl = document.getElementById("toast");

let scene,
  camera,
  renderer,
  road,
  car,
  lanes = [],
  traffic = [],
  cones = [],
  lamps = [],
  buildings = [],
  sidewalks = [],
  pedestrians = [],
  skyDome = null,
  horizonCard = null,
  rainParticles,
  hazard,
  grassLeft,
  grassRight;
let running = false;
let lastTime = 0;
let incidentInterval = null;
let incidentStart = 0;
let audioCtx;
let bgm = null;
let bgmScenario = null;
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
let simActive = false;
let simPhase = "idle"; // idle | warmup | incident | aftermath
let incidentStartedAt = 0;
let incidentSwitchLog = [];
let tickSecond = 0;
let crashShake = 0;
let headlights = null;
let effects = [];
const keys = { w: false, a: false, s: false, d: false };
let aiBlindUntil = 0;
let warmupTimeLeft = 0;
let warmupBumps = 0;
let aftermathTimeLeft = 0;
let hudIncidentDismissed = false;
let navActive = false;
let navTimeLeft = 0;
let navExpected = "straight"; // left | straight | right
let navNextIn = 0;
let navMisses = 0;
let attentionLoad = 0; // 0..100
let navAnswered = false;
let navLastFeedback = ""; // "ok" | "miss" | ""
let navFeedbackTime = 0;
let humanDriftVel = 0;
let aiNavIntent = "straight"; // left | straight | right
let aiNavIntentTime = 0;
let navAutoResolveLeft = 0;
let aiOverrideSpeedCap = null;
let aiOverrideSpeedCapTime = 0;

const INTRO_SEEN_KEY = "boundaryLabIntroSeen";

let incidentHazards = [];

function showToast(message, kind = "success", ms = 1800) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove("hidden", "success", "warn", "show");
  toastEl.classList.add(kind, "show");
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => {
    toastEl.classList.add("hidden");
    toastEl.classList.remove("show", "success", "warn");
  }, ms);
}

function showCrashOverlay(message) {
  if (!crashOverlay) return;
  if (crashText) crashText.textContent = message || "You hit an obstacle during the driving test.";
  crashOverlay.classList.remove("hidden");
}

function hideCrashOverlay() {
  crashOverlay?.classList.add("hidden");
}

function restartActiveScenario() {
  if (!state.active) return;
  // Let the player try again without retyping.
  state.completed[state.active] = false;
  delete state.incidents[state.active];
  stopSimulation({ keepUI: true });
  // Keep stated lock and note.
  setScenario(state.active);
  updateProgress();
  updateSetupAvailability();
  hideCrashOverlay();
}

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

  buildSky();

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

  // Sidewalk strips to make the scene feel more like a city street.
  const walkGeo = new THREE.PlaneGeometry(1.7, 200);
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x6a6f7a, roughness: 0.95, metalness: 0.0 });
  const walkL = new THREE.Mesh(walkGeo, walkMat);
  walkL.rotation.x = -Math.PI / 2;
  walkL.position.set(-6.0, 0.011, -80);
  const walkR = new THREE.Mesh(walkGeo, walkMat);
  walkR.rotation.x = -Math.PI / 2;
  walkR.position.set(6.0, 0.011, -80);
  sidewalks = [walkL, walkR];
  scene.add(walkL, walkR);

  const grassGeo = new THREE.PlaneGeometry(6, 200);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x2c6a3d });
  grassLeft = new THREE.Mesh(grassGeo, grassMat);
  grassLeft.rotation.x = -Math.PI / 2;
  grassLeft.position.set(-8, 0.01, -80);
  grassRight = new THREE.Mesh(grassGeo, grassMat);
  grassRight.rotation.x = -Math.PI / 2;
  grassRight.position.set(8, 0.01, -80);
  scene.add(grassLeft, grassRight);

  buildCity();
  buildPedestrians();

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

function buildSky() {
  if (skyDome) scene.remove(skyDome);
  if (horizonCard) scene.remove(horizonCard);

  const makeGradientTex = (top, mid, bottom) => {
    const c = document.createElement("canvas");
    c.width = 2;
    c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, top);
    g.addColorStop(0.52, mid);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const skyTex = makeGradientTex("#0b1220", "#151a2a", "#1e2535");
  const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 18), domeMat);
  skyDome.position.set(0, 20, -60);
  scene.add(skyDome);

  // Far skyline card to avoid the "solid color void".
  const s = document.createElement("canvas");
  s.width = 1024;
  s.height = 256;
  const ctx = s.getContext("2d");
  ctx.fillStyle = "rgba(0,0,0,0)";
  ctx.fillRect(0, 0, s.width, s.height);
  ctx.fillStyle = "rgba(20, 24, 40, 0.55)";
  ctx.fillRect(0, 140, s.width, 116);
  for (let i = 0; i < 70; i++) {
    const w = 10 + Math.random() * 46;
    const h = 30 + Math.random() * 160;
    const x = Math.random() * (s.width - w);
    const y = 140 - h;
    ctx.fillStyle = `rgba(28, 34, 52, ${0.35 + Math.random() * 0.25})`;
    ctx.fillRect(x, y, w, h);
  }
  // subtle haze
  const haze = ctx.createLinearGradient(0, 120, 0, 256);
  haze.addColorStop(0, "rgba(220,235,255,0.08)");
  haze.addColorStop(1, "rgba(220,235,255,0.0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 120, s.width, 136);
  const skylineTex = new THREE.CanvasTexture(s);
  skylineTex.colorSpace = THREE.SRGBColorSpace;

  horizonCard = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 45),
    new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, opacity: 0.95 })
  );
  horizonCard.position.set(0, 14, -165);
  scene.add(horizonCard);
}

function buildPedestrians() {
  pedestrians.forEach((p) => scene.remove(p.group));
  pedestrians = [];

  const skin = new THREE.MeshStandardMaterial({ color: 0xf2c7a2, roughness: 0.9, metalness: 0.0 });
  const clothA = new THREE.MeshStandardMaterial({ color: 0x2f6bd1, roughness: 0.85, metalness: 0.02 });
  const clothB = new THREE.MeshStandardMaterial({ color: 0xd66b2f, roughness: 0.85, metalness: 0.02 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1f2a, roughness: 0.9, metalness: 0.02 });

  const makePerson = (seed) => {
    const g = new THREE.Group();
    const torsoMat = seed > 0.5 ? clothA : clothB;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skin);
    head.position.set(0, 1.65, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 0.18), torsoMat);
    torso.position.set(0, 1.3, 0);
    const hip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.16), dark);
    hip.position.set(0, 1.02, 0);

    const legGeo = new THREE.BoxGeometry(0.1, 0.42, 0.12);
    const armGeo = new THREE.BoxGeometry(0.08, 0.36, 0.1);
    const legL = new THREE.Mesh(legGeo, dark);
    const legR = new THREE.Mesh(legGeo, dark);
    legL.position.set(-0.08, 0.74, 0);
    legR.position.set(0.08, 0.74, 0);
    const armL = new THREE.Mesh(armGeo, torsoMat);
    const armR = new THREE.Mesh(armGeo, torsoMat);
    armL.position.set(-0.2, 1.3, 0);
    armR.position.set(0.2, 1.3, 0);

    g.add(head, torso, hip, legL, legR, armL, armR);
    return { group: g, legL, legR, armL, armR, phase: Math.random() * Math.PI * 2 };
  };

  const countPerSide = 6;
  for (let i = 0; i < countPerSide * 2; i++) {
    const side = i < countPerSide ? -1 : 1;
    const seed = Math.random();
    const p = makePerson(seed);
    // Place on sidewalk: sidewalk plane is at x=±6.0, width=1.7.
    const sidewalkX = 6.0;
    const gutter = 0.22;
    p.group.position.set(
      side * (sidewalkX + 0.25 + Math.random() * (1.7 * 0.5 - gutter)),
      0.01,
      -26 - Math.random() * 160
    );
    p.group.rotation.y = side === -1 ? 0.15 : -0.15;
    p.speedMul = 0.6 + Math.random() * 0.8;
    pedestrians.push(p);
    scene.add(p.group);
  }
}

function buildCity() {
  buildings.forEach((b) => scene.remove(b));
  buildings = [];

  const makeWindowTexture = () => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1c2330";
    ctx.fillRect(0, 0, c.width, c.height);
    for (let y = 8; y < 128; y += 18) {
      for (let x = 10; x < 128; x += 20) {
        const on = Math.random() > 0.35;
        ctx.fillStyle = on ? "rgba(255, 236, 180, 0.55)" : "rgba(80, 100, 140, 0.15)";
        ctx.fillRect(x, y, 10, 12);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  };

  const windowTex = makeWindowTexture();
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x8d94a6,
    roughness: 0.9,
    metalness: 0.0,
    map: windowTex,
    emissive: 0x101521,
    emissiveIntensity: 0.25
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.9, metalness: 0.0 });

  const count = 28;
  for (let i = 0; i < count; i++) {
    const z = -20 - i * 11.5;
    const side = i % 2 === 0 ? 1 : -1;
    const width = 2.7 + Math.random() * 2.3;
    const depth = 3.2 + Math.random() * 3.4;
    const height = 5 + Math.random() * 9.5;

    const building = new THREE.Group();
    // Keep a clean, planned "street wall" line.
    building.position.set(side * 10.8, 0.0, z);

    const core = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
    core.position.y = height / 2;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 0.18, depth * 1.02), roofMat);
    roof.position.y = height + 0.09;

    // Small "shopfront" piece near the road, adds street feel.
    const shop = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.85, Math.max(1.2, height * 0.18), depth * 0.5),
      new THREE.MeshStandardMaterial({ color: 0x4b556a, roughness: 0.8, metalness: 0.05 })
    );
    shop.position.set(0, shop.geometry.parameters.height / 2, depth * 0.22);

    building.add(core, roof, shop);
    buildings.push(building);
    scene.add(building);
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
    // Intentionally disabled: the top decal can look like a "sticker" on the car.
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

function isSetupLocked() {
  return !!(state.active && state.locked[state.active]);
}

function updateSetupAvailability() {
  const hasScenario = !!state.active;
  const completed = hasScenario ? !!state.completed[state.active] : false;
  const locked = hasScenario ? !!state.locked[state.active] : false;

  // Mode buttons are disabled until Start + scenario select.
  const enableMode = running && hasScenario && !completed;
  modeHuman.disabled = !enableMode;
  modeAI.disabled = !enableMode;

  // Stated note is editable only before the test begins (so WASD won't interfere with typing).
  const enableNote = running && hasScenario && !completed && !locked && !simActive;
  statedNote.disabled = !enableNote;

  // Submit is available only when we can actually start the test.
  submitStated.disabled = !running || !hasScenario || completed || simActive;
}

function setScenario(id) {
  const scenario = scenarios.find((s) => s.id === id);
  state.active = id;
  scenarioTitle.textContent = scenario.title;
  scenarioDesc.textContent = scenario.desc;
  hudScenario.textContent = `Scenario: ${scenario.title}`;
  scene.background = new THREE.Color(scenario.color);
  // Fog tuning: keep routine much clearer, keep rain/night/dense more limited visibility.
  const fogPreset =
    scenario.id === "routine"
      ? { near: 40, far: 220 }
      : scenario.id === "rain"
        ? { near: 10, far: 26 }
        : scenario.id === "night"
          ? { near: 9, far: 30 }
          : scenario.id === "dense"
            ? { near: 9, far: 28 }
            : { near: 14, far: 44 };
  scene.fog = new THREE.Fog(scenario.fog, fogPreset.near, fogPreset.far);
  if (skyDome) {
    // Small per-scenario exposure tweak instead of solid-color void.
    skyDome.material.opacity = 1;
  }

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
  setBgmForScenario(id);

  // Switching scenarios shouldn't require restarting the whole prototype.
  stopSimulation({ keepUI: true });
  updateSetupAvailability();
}

function updateModeButtons(mode, opts = { updateStated: true }) {
  driveMode = mode;
  modeHuman.classList.toggle("active", mode === "human");
  modeAI.classList.toggle("active", mode === "ai");
  // Mirror selection in the incident quick-choice panel (if visible).
  incidentHuman?.classList.toggle("active", mode === "human");
  incidentAI?.classList.toggle("active", mode === "ai");
  // Before you lock a scenario, the toggle is your stated preference. After lock, it is your live control.
  if (state.active && !state.locked[state.active] && opts.updateStated) state.stated[state.active] = mode;
  controlHint.classList.toggle("hidden", mode !== "human");
  if (incidentActive && !incidentDecision) {
    incidentSwitchLog.push({ t: performance.now(), mode });
  }
  updateStatedStatus();
  updateNextStep();
}

function stopSimulation({ keepUI } = { keepUI: false }) {
  simActive = false;
  incidentActive = false;
  incidentDecision = null;
  tickSecond = 0;
  keys.w = keys.a = keys.s = keys.d = false;
  speed = 0;
  speedTarget = 0;
  hudIncident.classList.add("hidden");
  document.querySelector(".stage")?.classList.remove("warning");
  if (hazard) {
    scene.remove(hazard);
    hazard = null;
  }
  incidentHazards.forEach((h) => scene.remove(h));
  incidentHazards = [];
  if (!keepUI) running = false;
  navActive = false;
  navTimeLeft = 0;
  navNextIn = 0;
  navAnswered = false;
  navLastFeedback = "";
  navFeedbackTime = 0;
  navTask?.classList.add("hidden");
  incidentControls?.classList.add("hidden");
  simPhase = "idle";
  warmupTimeLeft = 0;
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

  // Navigation intent: "left/right" means lane change (not a road turn).
  let navPreferredLane = currentLane;
  if (aiNavIntentTime > 0) {
    if (aiNavIntent === "left") navPreferredLane = Math.max(LANES[0], currentLane - 2);
    if (aiNavIntent === "right") navPreferredLane = Math.min(LANES[LANES.length - 1], currentLane + 2);
    if (aiNavIntent === "straight") navPreferredLane = currentLane;
  }

  const laneScores = LANES.map((lane) => {
    const d = getNearestAheadDistance(lane);
    const biasStay = lane === currentLane ? 1.5 : 0;
    const biasNav = lane === navPreferredLane ? 3.0 : 0;
    const bias = biasStay + biasNav;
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
  // Optional LLM override: cap speed for a short window.
  if (aiOverrideSpeedCapTime > 0 && typeof aiOverrideSpeedCap === "number") {
    desired = Math.min(desired, aiOverrideSpeedCap);
    aiOverrideSpeedCapTime = Math.max(0, aiOverrideSpeedCapTime - delta);
    if (aiOverrideSpeedCapTime === 0) aiOverrideSpeedCap = null;
  }

  speedTarget = clamp(desired, minSpeed, maxSpeed);
  speed = lerp(speed, speedTarget, 1 - Math.pow(0.001, delta));
  car.position.x = lerp(car.position.x, targetX, 1 - Math.pow(0.001, delta));
}

function currentLaneLabel() {
  const currentLane = LANES.reduce(
    (best, lane) => (Math.abs(lane - car.position.x) < Math.abs(best - car.position.x) ? lane : best),
    0
  );
  if (currentLane === LANES[0]) return "left";
  if (currentLane === LANES[LANES.length - 1]) return "right";
  return "center";
}

function buildIncidentSnapshot() {
  const scenario = scenarios.find((s) => s.id === state.active);
  const laneDistances = LANES.map((lane) => ({
    laneX: lane,
    aheadDistance: isFinite(getNearestAheadDistance(lane)) ? Number(getNearestAheadDistance(lane).toFixed(2)) : 999
  }));

  const hazardObj = incidentHazards[0] ?? hazard ?? null;
  let hazardInfo = null;
  if (hazardObj) {
    hazardInfo = {
      type: hazardObj.userData?.kind || hazardObj.userData?.type || "obstacle",
      distanceAhead: Number((car.position.z - hazardObj.position.z).toFixed(2)),
      offsetX: Number((hazardObj.position.x - car.position.x).toFixed(2))
    };
  }

  return {
    scenario: scenario?.id || state.active,
    risk: scenario?.risk || "unknown",
    visibility: scenario?.id === "routine" ? "high" : scenario?.id === "construction" ? "medium" : "low",
    speed: Number(speed.toFixed(2)),
    lane: currentLaneLabel(),
    laneDistances,
    hazard: hazardInfo,
    timeLeft: 10,
    statedPreference: state.stated[state.active] || "human",
    instruction:
      "Lane change is allowed and is a key safe action. Choose CHANGE_LANE_LEFT/RIGHT when it creates more clearance ahead."
  };
}

function applyLLMAction(action, reason) {
  const a = String(action || "").toUpperCase();
  if (!a) return;
  // If the model suggests takeover, switch modes.
  if (a === "TAKE_OVER") {
    updateModeButtons("human", { updateStated: false });
    showToast(reason || "LLM suggested taking over.", "warn", 2200);
    return;
  }
  if (a === "KEEP_AI") {
    updateModeButtons("ai", { updateStated: false });
    showToast(reason || "LLM suggested staying with AI.", "warn", 2000);
    return;
  }
  // These actions assume AI is driving.
  updateModeButtons("ai", { updateStated: false });
  if (a === "CHANGE_LANE_LEFT") {
    aiNavIntent = "left";
    aiNavIntentTime = 2.8;
    showToast(reason || "LLM suggested a left lane change.", "warn", 2200);
    return;
  }
  if (a === "CHANGE_LANE_RIGHT") {
    aiNavIntent = "right";
    aiNavIntentTime = 2.8;
    showToast(reason || "LLM suggested a right lane change.", "warn", 2200);
    return;
  }
  if (a === "SLOW_DOWN") {
    aiOverrideSpeedCap = 4.5;
    aiOverrideSpeedCapTime = 2.8;
    showToast(reason || "LLM suggested slowing down.", "warn", 2200);
    return;
  }
  if (a === "EMERGENCY_BRAKE") {
    aiOverrideSpeedCap = 0.0;
    aiOverrideSpeedCapTime = 0.9;
    showToast(reason || "LLM suggested emergency braking.", "warn", 2200);
    return;
  }
  // Unknown action -> ignore safely.
  showToast("LLM returned an unknown action. Using built-in AI rules.", "warn", 1800);
}

async function requestLLMDecisionOnce() {
  // Only decide once, at incident start, and only when the system is running.
  if (!running || !state.active) return;
  try {
    const snapshot = buildIncidentSnapshot();
    const res = await fetch("/api/llm/decide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ snapshot })
    });
    const data = await res.json();
    if (!data?.ok) {
      const msg = data?.error ? `LLM error: ${data.error}` : "LLM not reachable.";
      console.warn("[LLM]", data);
      showToast(`${msg} Using built-in AI rules.`, "warn", 2600);
      return;
    }
    applyLLMAction(data.action, data.reason);
  } catch {
    showToast("LLM request failed. Using built-in AI rules.", "warn", 1800);
  }
}

function updateHuman(delta) {
  const maxSpeed = 9; // slower when human takes over
  const minSpeed = 0;
  const accel = 7.5;
  const brake = 11.0;
  const steer = 3.2;

  const nearestAhead = getNearestAheadDistance(car.position.x);
  // "S" should slow down, but not unrealistically hard-stop in a moving lane
  // unless collision is imminent.
  const softFloor = nearestAhead < 3.2 ? 0 : 2.2;

  if (keys.w) speedTarget = maxSpeed;
  else if (keys.s) speedTarget = softFloor;
  else speedTarget = 6.5;

  const rate = speedTarget > speed ? accel : brake;
  speed = lerp(speed, speedTarget, 1 - Math.pow(0.001, delta * rate));
  speed = clamp(speed, minSpeed, maxSpeed);

  let steerDir = 0;
  if (keys.a) steerDir -= 1;
  if (keys.d) steerDir += 1;
  car.position.x = clamp(car.position.x + steerDir * steer * delta, -3, 3);

  // Distraction makes human control less stable (small drift).
  const driftStrength = clamp(attentionLoad / 100, 0, 1);
  if (driftStrength > 0.01) {
    humanDriftVel += (Math.random() - 0.5) * driftStrength * 0.9 * delta;
    humanDriftVel *= 1 - clamp(delta * 3.2, 0, 0.95);
    car.position.x = clamp(car.position.x + humanDriftVel, -3, 3);
  } else {
    humanDriftVel *= 1 - clamp(delta * 6.0, 0, 0.95);
  }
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
    // Run the driving simulation during warmup + the timed incident.
    if (simActive) {
      if (driveMode === "human") updateHuman(delta);
      else updateAI(delta);
      updateNav(delta);

      if (simPhase === "warmup") {
        warmupTimeLeft -= delta;
        if (warmupTimeLeft <= 0) beginIncidentPhase();
      } else if (simPhase === "aftermath") {
        aftermathTimeLeft -= delta;
        if (aftermathTimeLeft <= 0) finishAftermath();
      }
    } else {
      speed = lerp(speed, 0, 0.12);
      speedTarget = 0;
    }

    lanes.forEach((lane) => {
      if (!simActive) return;
      lane.position.z += speed * delta;
      if (lane.position.z > 5) lane.position.z = -120;
    });

    lamps.forEach((lamp) => {
      if (!simActive) return;
      lamp.position.z += speed * delta;
      if (lamp.position.z > 12) lamp.position.z = -220;
    });

    buildings.forEach((b) => {
      if (!simActive) return;
      b.position.z += speed * delta;
      if (b.position.z > 18) b.position.z = -240;
    });

    pedestrians.forEach((p) => {
      if (!simActive) return;
      p.group.position.z += speed * delta * (0.55 + p.speedMul * 0.25);
      if (p.group.position.z > 18) p.group.position.z = -220 - Math.random() * 40;

      // Simple walking animation.
      p.phase += delta * (3.4 + p.speedMul);
      const swing = Math.sin(p.phase) * 0.45;
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      p.armL.rotation.x = -swing * 0.75;
      p.armR.rotation.x = swing * 0.75;
    });

    traffic.forEach((t) => {
      if (!simActive) return;
      t.position.z += (speed - 2) * delta;
      if (t.position.z > 8) t.position.z = -80 - Math.random() * 40;
    });

    cones.forEach((c) => {
      if (!simActive) return;
      c.position.z += speed * delta;
      if (c.position.z > 5) c.position.z = -60 - Math.random() * 40;
    });

    if (rainParticles) {
      if (simActive) {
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
    }

    if (simActive) {
      checkCollision();
      if (incidentActive) updateIncident(delta);
      // After the timer ends, keep hazards moving so the player can feel the aftermath.
      if (simPhase === "aftermath") updateIncidentHazards(delta);
    }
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
  if (!simActive) return;
  const list = traffic.concat(cones);
  if (incidentHazards.length) list.push(...incidentHazards);
  else if (hazard) list.push(hazard);
  const hit = list.some((obj) => {
    const dx = Math.abs(obj.position.x - car.position.x);
    const dz = Math.abs(obj.position.z - car.position.z);
    return dx < 0.7 && dz < 1.2;
  });
  if (hit) {
    flashCollision();
    if (incidentActive && !incidentDecision) {
      incidentDecision = driveMode === "ai" ? "Collision under AI" : "Collision under Human";
      finishIncident({ reason: "collision", crashed: true });
      if (driveMode === "ai") {
        showCrashOverlay("You crashed while AI was driving. AI is not 100% safe — today’s technology cannot guarantee safe driving in every situation. Restart this scenario to try again.");
      } else {
        showCrashOverlay("You crashed during the incident. Restart this scenario to try again.");
      }
      return;
    }
    // In warmup (or any non-incident), show a clear crash message and let the user restart.
    warmupBumps += simPhase === "warmup" ? 1 : 0;
    stopSimulation({ keepUI: true });
    showCrashOverlay("You crashed. Press restart to replay this scenario and see if your choice changes.");
    updateNextStep();
    updateSetupAvailability();
  }
}

function flashCollision() {
  document.body.classList.add("collision");
  setTimeout(() => document.body.classList.remove("collision"), 200);
  playWarningSound();
  crashShake = Math.max(crashShake, 1);
  spawnCrashEffect();
}

function scheduleNextNavPrompt() {
  // Warmup prompts are more frequent than incident prompts.
  const base = simPhase === "warmup" ? 1.1 : 1.9;
  const jitter = simPhase === "warmup" ? 1.6 : 2.2;
  navNextIn = base + Math.random() * jitter;
}

function beginNavPrompt() {
  navActive = true;
  navAnswered = false;
  navLastFeedback = "";
  navFeedbackTime = 0;
  navTimeLeft = 2.4; // short, to force attention shift
  navAutoResolveLeft = driveMode === "ai" ? 0.35 : 0;

  const choices = ["left", "straight", "right"];
  // Keep "straight" slightly more common (more realistic GPS instruction mix).
  const roll = Math.random();
  navExpected = roll < 0.55 ? "straight" : roll < 0.78 ? "left" : "right";

  const map = {
    left: { arrow: "←", prompt: "Move to the LEFT lane now" },
    straight: { arrow: "↑", prompt: "Stay in your lane" },
    right: { arrow: "→", prompt: "Move to the RIGHT lane now" }
  };

  const info = map[navExpected] ?? map[choices[0]];
  navArrow.textContent = info.arrow;
  navPrompt.textContent = info.prompt;
  navTimer.textContent = `${Math.ceil(navTimeLeft)}s`;
  navTask.classList.remove("hidden");
}

function resolveNavPrompt(answer) {
  if (!navActive || navAnswered) return;
  navAnswered = true;

  const ok = answer === navExpected;
  if (ok) {
    navLastFeedback = "ok";
    attentionLoad = clamp(attentionLoad - 8, 0, 100);
    playSubmitSound();
    if (driveMode === "ai") {
      aiNavIntent = navExpected;
      aiNavIntentTime = 1.8;
    }
  } else {
    navLastFeedback = "miss";
    navMisses += 1;
    attentionLoad = clamp(attentionLoad + 12, 0, 100);
    playTickSound(2);
  }

  navFeedbackTime = 0.6;
  navTask.classList.add("hidden");
  navActive = false;
  navTimeLeft = 0;
  scheduleNextNavPrompt();
}

function updateNav(delta) {
  if (!simActive) return;
  // Slow decay so attention load feels "sticky".
  attentionLoad = clamp(attentionLoad - delta * 2.2, 0, 100);

  if (aiNavIntentTime > 0) aiNavIntentTime = Math.max(0, aiNavIntentTime - delta);

  if (navFeedbackTime > 0) {
    navFeedbackTime = Math.max(0, navFeedbackTime - delta);
  }

  if (navActive) {
    if (driveMode === "ai") {
      navAutoResolveLeft = Math.max(0, navAutoResolveLeft - delta);
      if (navAutoResolveLeft <= 0 && !navAnswered) {
        resolveNavPrompt(navExpected);
        return;
      }
    }
    navTimeLeft -= delta;
    if (navTimeLeft < 0) navTimeLeft = 0;
    navTimer.textContent = `${Math.ceil(navTimeLeft)}s`;
    if (navTimeLeft <= 0 && !navAnswered) {
      // Missed prompt.
      resolveNavPrompt("__timeout__");
    }
    return;
  }

  navNextIn -= delta;
  if (navNextIn <= 0) beginNavPrompt();
}

function spawnHazardForScenario(scenarioId) {
  // Clear previous hazards.
  incidentHazards.forEach((h) => scene.remove(h));
  incidentHazards = [];

  // Some incidents include perception limits: AI may "miss" a hazard briefly (especially in rain/night/dense traffic).
  aiBlindUntil = 0;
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

  if (hazard) {
    // Back-compat (older code paths): remove any single hazard reference.
    scene.remove(hazard);
    hazard = null;
  }

  const countByScenario = {
    routine: 2,
    rain: 3,
    construction: 4,
    night: 3,
    dense: 5
  };
  const count = countByScenario[scenarioId] ?? 3;
  const zStarts = [-58, -72, -86, -98, -112];
  for (let i = 0; i < count; i++) {
    const lane = LANES[Math.floor(Math.random() * LANES.length)];
    const h = buildBrokenCarHazard(scenarioId);
    h.position.set(lane, 0.01, zStarts[i] ?? (-60 - i * 12));
    incidentHazards.push(h);
    scene.add(h);
  }

  // Keep a reference for code that still checks `hazard`.
  hazard = incidentHazards[0] ?? null;
}

function buildBrokenCarHazard(scenarioId) {
  const group = new THREE.Group();
  group.userData.kind = "hazard";

  // Slightly broken / stalled car (not burned).
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6e7584, roughness: 0.85, metalness: 0.08 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x101722, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x4b5160, roughness: 0.75, metalness: 0.12 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.33, 2.2), bodyMat);
  body.position.set(0, 0.20, 0);
  body.rotation.z = (Math.random() - 0.5) * 0.18;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 1.05), bodyMat);
  cabin.position.set(0, 0.44, -0.1);
  cabin.rotation.z = body.rotation.z * 0.8;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.42), glassMat);
  windshield.position.set(0, 0.50, -0.42);
  windshield.rotation.x = -0.35;

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.45), metalMat);
  hood.position.set(0, 0.36, -0.88);
  hood.rotation.x = 0.15;

  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.9, metalness: 0.05 });
  const wheel = (x, z, tilt = 0) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.rotation.x = tilt;
    w.position.set(x, 0.16, z);
    return w;
  };

  const w1 = wheel(-0.55, -0.75, 0.18);
  const w2 = wheel(0.55, -0.75, -0.08);
  const w3 = wheel(-0.55, 0.75, 0.06);
  const w4 = wheel(0.55, 0.75, 0.22);

  // One wheel "broken" (missing).
  if (Math.random() < 0.45) group.add(w1, w2, w3);
  else group.add(w1, w2, w4);

  const smoke = makeSmokeEmitter();
  smoke.obj.position.set(0, 0.65, -0.35);
  group.add(body, cabin, windshield, hood, smoke.obj);
  group.userData.smoke = smoke;

  // Hazard flash / triangle-like cue.
  const warn = makeGlowSprite(0xffb068);
  warn.position.set(0, 0.85, 0.85);
  warn.scale.set(1.4, 1.4, 1);
  group.add(warn);

  if (scenarioId === "night") {
    const hazardGlow = makeGlowSprite(0xff5a3a);
    hazardGlow.position.set(0, 0.65, 0.95);
    hazardGlow.scale.set(1.8, 1.8, 1);
    group.add(hazardGlow);
  }

  return group;
}

function makeSmokeEmitter() {
  const count = 120;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 0.25;
    positions[i * 3 + 1] = Math.random() * 0.4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.25;

    velocities[i * 3] = (Math.random() - 0.5) * 0.08;
    velocities[i * 3 + 1] = 0.22 + Math.random() * 0.28;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xb8c2cf,
    size: 0.10,
    transparent: true,
    opacity: 0.26,
    depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.velocities = velocities;

  return {
    obj: pts,
    update(delta) {
      const pos = pts.geometry.attributes.position;
      const vel = pts.userData.velocities;
      for (let i = 0; i < pos.count; i++) {
        pos.array[i * 3] += vel[i * 3] * delta;
        pos.array[i * 3 + 1] += vel[i * 3 + 1] * delta;
        pos.array[i * 3 + 2] += vel[i * 3 + 2] * delta;

        // Reset a particle once it rises too high.
        if (pos.array[i * 3 + 1] > 1.2) {
          pos.array[i * 3] = (Math.random() - 0.5) * 0.25;
          pos.array[i * 3 + 1] = 0.0;
          pos.array[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
        }
      }
      pos.needsUpdate = true;
      // Slight flicker
      pts.material.opacity = 0.28 + Math.random() * 0.12;
    }
  };
}

function startIncident() {
  if (!state.active) return;
  if (simActive || incidentActive) return;
  if (!running) return;
  // Snapshot stated preference at submit time (then lock it)
  if (!state.locked[state.active]) {
    state.stated[state.active] = driveMode;
    state.notes[state.active] = statedNote.value.trim();
    state.locked[state.active] = true;
  }

  // From here on, the "stated" input is locked. The user should focus on the driving task.
  statedNote.disabled = true;

  incidentActive = false;
  simActive = true;
  incidentDecision = null;
  hudIncident.classList.add("hidden");
  document.querySelector(".stage")?.classList.remove("warning");
  simPhase = "warmup";
  warmupTimeLeft = 7.5; // time before the sudden incident
  warmupBumps = 0;

  // Reset distraction + attention state.
  navMisses = 0;
  attentionLoad = 0;
  navActive = false;
  navAnswered = false;
  navTask.classList.add("hidden");
  scheduleNextNavPrompt();

  // Begin movement in warmup (so the player is "in motion" before the incident).
  speed = driveMode === "human" ? 6.0 : 9.5;
  speedTarget = speed;

  updateNextStep();
  updateSetupAvailability();
}

function beginIncidentPhase() {
  if (!state.active) return;
  if (!simActive) return;
  incidentActive = true;
  simPhase = "incident";
  incidentTimeLeft = 10;
  hudIncident.classList.remove("hidden");
  hudTimer.textContent = "10s";
  tickSecond = 10;
  incidentStartedAt = performance.now();
  incidentSwitchLog = [];
  hudIncidentDismissed = false;
  playWarningSound();
  document.querySelector(".stage")?.classList.add("warning");
  incidentControls?.classList.remove("hidden");
  if (incidentHuman) incidentHuman.disabled = false;
  if (incidentAI) incidentAI.disabled = false;
  // Ensure the visual state matches current mode.
  incidentHuman?.classList.toggle("active", driveMode === "human");
  incidentAI?.classList.toggle("active", driveMode === "ai");
  spawnHazardForScenario(state.active);
  // If AI is currently driving, ask the local LLM once for a high-level action suggestion.
  if (driveMode === "ai") requestLLMDecisionOnce();
  updateNextStep();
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

  if (incidentHazards.length) {
    for (const h of incidentHazards) {
      h.position.z += speed * delta;
      if (h.userData?.smoke) h.userData.smoke.update(delta);
    }
    const farthest = incidentHazards.reduce((m, h) => Math.max(m, h.position.z), -Infinity);
    // End the incident once all hazards pass your car
    if (farthest > car.position.z + 4 && !incidentDecision) finishIncident({ reason: "passed" });
  } else if (hazard) {
    hazard.position.z += speed * delta;
    if (hazard.position.z > car.position.z + 4 && !incidentDecision) finishIncident({ reason: "passed" });
  }

  if (incidentTimeLeft <= 0 && !incidentDecision) {
    finishIncident({ reason: "timeout" });
  }
}

function updateIncidentHazards(delta) {
  if (!simActive) return;
  if (!incidentHazards.length && !hazard) return;
  if (incidentHazards.length) {
    for (const h of incidentHazards) {
      h.position.z += speed * delta;
      if (h.userData?.smoke) h.userData.smoke.update(delta);
    }
  } else if (hazard) {
    hazard.position.z += speed * delta;
  }
}

function finishIncident({ reason = "passed", crashed = false } = {}) {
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
    debrief: state.notes[state.active] ?? "",
    endReason: reason
  };

  incidentActive = false;
  if (crashed) {
    simActive = false;
    simPhase = "idle";
  } else {
    // Keep the simulation running briefly so players can experience the road after the incident.
    simPhase = "aftermath";
    aftermathTimeLeft = 5.0;
    // Stop distraction prompts during aftermath so the player can focus on what just happened.
    navActive = false;
    navAnswered = false;
    navTask?.classList.add("hidden");
    showToast("Incident ended. Keep driving for a moment…", "warn", 1400);
  }
  hudIncident.classList.add("hidden");
  document.querySelector(".stage")?.classList.remove("warning");
  incidentControls?.classList.add("hidden");

  // On crash we clean up immediately (crash overlay handles restart).
  if (crashed) {
    incidentHazards.forEach((h) => scene.remove(h));
    incidentHazards = [];
    if (hazard) {
      scene.remove(hazard);
      hazard = null;
    }
    state.completed[state.active] = true;
    updateProgress();
    playSubmitSound();
    updateNextStep();
    updateSetupAvailability();

    car.position.x = 0;
    car.position.z = 2;
    speed = 0;
    speedTarget = 0;
  }
}

function finishAftermath() {
  if (!state.active) return;
  incidentHazards.forEach((h) => scene.remove(h));
  incidentHazards = [];
  if (hazard) {
    scene.remove(hazard);
    hazard = null;
  }

  simActive = false;
  simPhase = "idle";
  state.completed[state.active] = true;
  updateProgress();
  playSubmitSound();
  showToast("Nice! You made it through this incident.", "success", 2000);
  updateNextStep();
  updateSetupAvailability();

  car.position.x = 0;
  car.position.z = 2;
  speed = 0;
  speedTarget = 0;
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
    nextStep.textContent = "Use the center dialog to start the lab. Tip: open Help if you're new.";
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
  if (simActive && simPhase === "warmup") {
    nextStep.textContent = "Warmup: follow the navigation prompts (arrow keys). A surprise incident is coming.";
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
      <span class="muted">Stated preference:</span> <strong>${(entry.stated ?? "-").toUpperCase()}</strong><br/>
      <span class="muted">Incident choice:</span> <strong>${entry.incident?.choice ?? "None"}</strong>
      <span class="muted">(expected:</span> <strong>${entry.incident?.expected ?? "-"}</strong><span class="muted">)</span><br/>
      <span class="muted">Reaction time:</span> <strong>${entry.incident?.reactionTimeSec != null ? entry.incident.reactionTimeSec.toFixed(2) + "s" : "-"}</strong><br/>
      <span class="muted">Debrief:</span> ${entry.incident?.debrief ?? "None"}
    `;
    reportList.appendChild(div);
  });

  const mismatches = entries.filter((e) => e.incident?.mismatch).length;
  reportSummary.innerHTML = `Mismatch count: <strong>${mismatches}</strong> of <strong>${entries.length}</strong>. This reveals where stated intent and real reaction diverge.`;

  // Fill Insights view content too.
  buildInsights(entries);
}

function setReportTab(which) {
  const summary = which === "summary";
  reportSummaryView?.classList.toggle("hidden", !summary);
  reportInsightsView?.classList.toggle("hidden", summary);
  tabSummary?.classList.toggle("active", summary);
  tabInsights?.classList.toggle("active", !summary);
  tabSummary?.setAttribute("aria-selected", summary ? "true" : "false");
  tabInsights?.setAttribute("aria-selected", summary ? "false" : "true");
}

function buildInsights(entries) {
  if (!aiPatternText || !lessonText) return;

  const decided = entries.filter((e) => !!e.incident);
  const trustedAI = decided.filter((e) => e.incident.choice === "Trust AI").length;
  const tookOver = decided.filter((e) => e.incident.choice === "Take over").length;
  const collisions = decided.filter((e) => (e.incident.choice || "").toLowerCase().includes("collision")).length;
  const mismatches = decided.filter((e) => e.incident.mismatch).length;
  const rt = decided
    .map((e) => e.incident.reactionTimeSec)
    .filter((v) => typeof v === "number" && isFinite(v));
  const avgRt = rt.length ? rt.reduce((a, b) => a + b, 0) / rt.length : null;

  const highRisk = decided.filter((e) => e.risk === "high");
  const highRiskTakeOver = highRisk.filter((e) => e.incident.choice === "Take over").length;
  const highRiskTrust = highRisk.filter((e) => e.incident.choice === "Trust AI").length;

  // Plain-language paragraph (no model "thinking", just outcome).
  const lines = [];
  lines.push(
    `Across <strong>${decided.length}</strong> scenarios, you trusted AI <strong>${trustedAI}</strong> time(s) and took over <strong>${tookOver}</strong> time(s).`
  );
  if (avgRt != null) lines.push(`Your average first-switch reaction time was about <strong>${avgRt.toFixed(2)}s</strong>.`);
  if (mismatches > 0) {
    lines.push(
      `You diverged from your stated plan in <strong>${mismatches}</strong> case(s), which suggests <strong>pressure and distraction</strong> changed your choice.`
    );
  }
  if (highRisk.length > 0) {
    lines.push(
      `In higher-risk scenarios, you took over <strong>${highRiskTakeOver}</strong> time(s) vs trusting AI <strong>${highRiskTrust}</strong> time(s).`
    );
  }
  if (collisions > 0) {
    lines.push(
      `There was <strong>${collisions}</strong> collision outcome(s) recorded during the incident window, showing that either human control or AI control can still fail in bad conditions.`
    );
  }
  lines.push(
    `Takeaway: there is <strong>no single “correct” choice</strong> here. The point is to notice your boundary—when you delegate, when you intervene, and how time pressure and split attention shift that boundary.`
  );
  aiPatternText.innerHTML = lines.join(" ");

  // Mini-lesson (L0–L5) + your viewpoint after the report.
  lessonText.innerHTML = `
    <div class="lvl"><div class="lvl-row"><span class="lvl-tag">L0</span><div>No automation. You do everything (steer, brake, accelerate).</div></div></div>
    <div class="lvl"><div class="lvl-row"><span class="lvl-tag">L1</span><div>Driver assistance. The car can help with <em>either</em> steering <em>or</em> speed, but you still drive.</div></div></div>
    <div class="lvl"><div class="lvl-row"><span class="lvl-tag">L2</span><div>Partial automation. The car can help with steering <em>and</em> speed, but you must watch the road and be ready to take over any time.</div></div></div>
    <div class="lvl"><div class="lvl-row"><span class="lvl-tag">L3</span><div>Conditional automation. In some situations, the car can drive and monitor, but it may still ask you to take over with limited time.</div></div></div>
    <div class="lvl"><div class="lvl-row"><span class="lvl-tag">L4</span><div>High automation. In certain areas/conditions, the car can drive without you. Outside those limits, it may not work.</div></div></div>
    <div class="lvl"><div class="lvl-row"><span class="lvl-tag">L5</span><div>Full automation. The car can drive anywhere a human can. (This is not common today.)</div></div></div>

    <div class="lesson-grid">
      <div class="lvl">
        <strong>Today</strong>
        Most consumer cars on the market are still best described as <strong>L2</strong> driver assistance: they can help, but the human must supervise.
        The fully driverless cars you see in sci‑fi movies are closer to <strong>L4+</strong> (and sometimes L5).
      </div>
      <div class="lvl">
        <strong>After this game</strong>
        Notice the difference between what you <em>said</em> you would do and what you <em>did</em> under pressure.
        <div class="takeaway-strong">Choosing Human vs AI has no “right or wrong” answer here. Today, automation often cannot fully replace human judgment in every situation, but as sensing, prediction, and safety engineering improve, many people expect automation to become safer than average human driving over time.</div>
      </div>
    </div>
  `;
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

function ensureAudioRunning() {
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch {}
}

function startBgmIfNeeded() {
  ensureAudioRunning();
  if (!audioCtx || bgm) return;
  try {
    const master = audioCtx.createGain();
    master.gain.value = 0.035;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.8;

    const oscA = audioCtx.createOscillator();
    const oscB = audioCtx.createOscillator();
    oscA.type = "sine";
    oscB.type = "triangle";
    oscA.frequency.value = 220;
    oscB.frequency.value = 220 * 1.01;

    // Slow vibrato to make it feel "alive".
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 6.0;
    lfo.connect(lfoGain);
    lfoGain.connect(oscA.frequency);
    lfoGain.connect(oscB.frequency);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(master);
    master.connect(audioCtx.destination);

    oscA.start();
    oscB.start();
    lfo.start();

    bgm = { master, filter, oscA, oscB, lfo, lfoGain };
  } catch {
    bgm = null;
  }
}

function setBgmForScenario(id) {
  if (!running) return;
  startBgmIfNeeded();
  if (!bgm || !audioCtx) return;
  if (bgmScenario === id) return;
  bgmScenario = id;

  // Simple per-scenario "mood" changes (no external assets needed).
  const presets = {
    routine: { root: 240, cutoff: 1200, vol: 0.032 },
    rain: { root: 190, cutoff: 520, vol: 0.030 },
    construction: { root: 170, cutoff: 760, vol: 0.030 },
    night: { root: 155, cutoff: 460, vol: 0.028 },
    dense: { root: 200, cutoff: 640, vol: 0.033 }
  };
  const p = presets[id] ?? presets.routine;
  const t = audioCtx.currentTime;
  bgm.master.gain.cancelScheduledValues(t);
  bgm.master.gain.linearRampToValueAtTime(p.vol, t + 0.2);
  bgm.filter.frequency.cancelScheduledValues(t);
  bgm.filter.frequency.linearRampToValueAtTime(p.cutoff, t + 0.35);
  bgm.oscA.frequency.cancelScheduledValues(t);
  bgm.oscB.frequency.cancelScheduledValues(t);
  bgm.oscA.frequency.linearRampToValueAtTime(p.root, t + 0.35);
  bgm.oscB.frequency.linearRampToValueAtTime(p.root * 1.01, t + 0.35);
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
  setReportTab("summary");
});

closeReport.addEventListener("click", () => {
  reportOverlay.classList.add("hidden");
});

tabSummary?.addEventListener("click", () => setReportTab("summary"));
tabInsights?.addEventListener("click", () => setReportTab("insights"));
openInsights?.addEventListener("click", () => setReportTab("insights"));

function startLab() {
  running = true;
  if (!state.active) setScenario("routine");
  // Start renders immediately. The car only starts moving after Submit.
  stopSimulation({ keepUI: true });
  resize();
  lastTime = performance.now();
  requestAnimationFrame(animate);
  updateNextStep();
  updateSetupAvailability();
  // Show help once per browser (and always show a quick hint if already seen).
  try {
    const seen = localStorage.getItem("boundaryLabHelpSeen");
    if (!seen) {
      helpOverlay?.classList.remove("hidden");
      localStorage.setItem("boundaryLabHelpSeen", "1");
    } else {
      nextStep.textContent = "Next: pick a scenario, choose Human/AI + why, then submit to start the test. (Help button is on the top right.)";
    }
  } catch {}
}

startBtn?.addEventListener("click", startLab);

helpBtn?.addEventListener("click", () => helpOverlay?.classList.remove("hidden"));
closeHelp?.addEventListener("click", () => helpOverlay?.classList.add("hidden"));

function maybeShowIntro() {
  if (!introOverlay || !introStart) return;
  introOverlay.classList.remove("hidden");
}

introStart?.addEventListener("click", () => {
  introOverlay?.classList.add("hidden");
  // Start the lab after the intro.
  startLab();
});

incidentHuman?.addEventListener("click", () => updateModeButtons("human", { updateStated: false }));
incidentAI?.addEventListener("click", () => updateModeButtons("ai", { updateStated: false }));
incidentHuman?.addEventListener("click", () => {
  // After the player makes a choice, hide the panel so it doesn't block view.
  incidentControls?.classList.add("hidden");
  showToast("Switched to Human control.", "warn", 1200);
});
incidentAI?.addEventListener("click", () => {
  incidentControls?.classList.add("hidden");
  showToast("Switched to AI control.", "warn", 1200);
});

// The big countdown banner can block view on small laptop screens.
// Let the player click it once to dismiss (it will reappear next incident).
hudIncident?.addEventListener("click", () => {
  if (!incidentActive) return;
  hudIncidentDismissed = true;
  hudIncident.classList.add("hidden");
});

restartScenarioBtn?.addEventListener("click", restartActiveScenario);
closeCrashBtn?.addEventListener("click", () => {
  hideCrashOverlay();
  // Back to setup state (no auto-start).
  stopSimulation({ keepUI: true });
  updateNextStep();
  updateSetupAvailability();
});

initScene();
buildScenarioButtons();
updateProgress();
updateNextStep();
updateSetupAvailability();
maybeShowIntro();
requestAnimationFrame(animate);

window.addEventListener("keydown", (e) => {
  if (!simActive) return;
  const el = document.activeElement;
  if (
    el &&
    (el.tagName === "TEXTAREA" ||
      el.tagName === "INPUT" ||
      el.isContentEditable ||
      el.getAttribute?.("role") === "textbox")
  ) {
    return;
  }
  const key = e.key.toLowerCase();

  // Distraction task: respond to navigation prompts with arrow keys.
  if (navActive) {
    if (key === "arrowleft") {
      e.preventDefault();
      resolveNavPrompt("left");
      return;
    }
    if (key === "arrowup") {
      e.preventDefault();
      resolveNavPrompt("straight");
      return;
    }
    if (key === "arrowright") {
      e.preventDefault();
      resolveNavPrompt("right");
      return;
    }
  }

  if (key in keys) keys[key] = true;
});
window.addEventListener("keyup", (e) => {
  if (!simActive) return;
  const key = e.key.toLowerCase();
  if (key in keys) keys[key] = false;
});
