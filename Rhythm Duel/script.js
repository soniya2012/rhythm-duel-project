const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

if (!context) {
  throw new Error("Unable to initialize the canvas 2D rendering context.");
}

const GAME_STATES = {
  READY: "ready",
  PLAYING: "playing",
  PAUSED: "paused",
  GAME_OVER: "game over",
  TUTORIAL: "tutorial",
  LEVEL_COMPLETE: "level complete",
};

const MIN_BPM = 60;
const MAX_BPM = 180;
const BPM_STEP = 5;
const MAX_HEALTH = 100;
const PLAYER_REWARDS = {
  PERFECT: { damage: 12, points: 150 },
  GOOD: { damage: 7, points: 80 },
};
const LEVEL1_START_BPM = 90;
const LEVEL1_END_BPM = 135;
const LEVEL1_STAGE_DURATION = 15;
const LEVEL2_START_BPM = 120;
const LEVEL2_END_BPM = 165;
const LEVEL2_STAGE_DURATION = 12;
const LEVEL2_TEMPO_SWING = [0, 6, -3, 9];
const DIFFICULTY_PROFILES = {
  easy: {
    label: "EASY",
    tempoMultiplier: 0.85,
    timingMultiplier: 1.25,
    scoreMultiplier: 0.8,
    attackDamageMultiplier: 0.85,
  },
  medium: {
    label: "MEDIUM",
    tempoMultiplier: 1,
    timingMultiplier: 1,
    scoreMultiplier: 1,
    attackDamageMultiplier: 1,
  },
  hard: {
    label: "HARD",
    tempoMultiplier: 1.12,
    timingMultiplier: 0.8,
    scoreMultiplier: 1.5,
    attackDamageMultiplier: 1.15,
  },
};
const attackPatternTemplates = [
  { steps: [1], type: "QUICK", damage: 6 },
  { steps: [2], type: "CHARGED", damage: 8 },
  { steps: [1, 3], type: "DOUBLE", damage: 4 },
  { steps: [2, 3], type: "DOUBLE", damage: 4 },
  { steps: [1, 2, 3], type: "RUSH", damage: 3 },
];
const level2AttackPatterns = [
  { steps: [0, 2, 4, 6], lanes: [0, 1, 2, 3, 0, 1, 2, 3], type: "ALTERNATE", hazard: "sweep", damage: 4 },
  { steps: [0, 3, 4, 7], lanes: [0, 1, 3, 2, 1, 0, 2, 3], type: "OFFBEAT SWEEP", hazard: "sweep", damage: 5 },
  { steps: [1, 4, 6], lanes: [1, 3, 0, 2, 3, 1, 0, 2], type: "SYNCOPATION", hazard: "pulse", damage: 5 },
  { steps: [0, 2, 3, 5, 6], lanes: [2, 0, 3, 1, 0, 2, 1, 3], type: "CROSS RHYTHM", hazard: "cross", damage: 4 },
  { steps: [0, 1, 4, 5, 7], lanes: [3, 0, 2, 1, 0, 3, 1, 2], type: "BROKEN BEAT", hazard: "pulse", damage: 4 },
  { steps: [0, 1, 3, 4, 6, 7], lanes: [0, 2, 1, 3, 2, 0, 3, 1], type: "RUSH SYNC", hazard: "cross", damage: 3 },
];
const rhythmKeyMap = new Map([
  ["a", { lane: 0, label: "A / LEFT" }],
  ["arrowleft", { lane: 0, label: "A / LEFT" }],
  ["s", { lane: 1, label: "S / DOWN" }],
  ["arrowdown", { lane: 1, label: "S / DOWN" }],
  ["w", { lane: 2, label: "W / UP" }],
  ["arrowup", { lane: 2, label: "W / UP" }],
  ["d", { lane: 3, label: "D / RIGHT" }],
  ["arrowright", { lane: 3, label: "D / RIGHT" }],
]);

const colors = {
  cyan: "#56f6ff",
  violet: "#b06cff",
  pink: "#ff55d9",
  white: "#f4f7ff",
  muted: "#94a5c5",
};

const matchState = {
  player: { health: MAX_HEALTH, score: 0, color: colors.cyan },
  opponent: { health: MAX_HEALTH, score: 0, color: colors.pink },
  elapsed: 0,
  bpm: 120,
  beatPosition: 0,
  beatTimes: [],
  barBpms: [],
  levelStage: 1,
  performance: {
    attempts: 0,
    successful: 0,
    perfect: 0,
    combo: 0,
    bestCombo: 0,
    missed: 0,
  },
  attackPatterns: new Map(),
  pendingAttacks: [],
  playerProjectiles: [],
  defendedBeats: new Map(),
  missedBeatIndices: new Set(),
  lastInput: null,
  lastPlayerStrike: null,
  lastDefense: null,
  lastCollision: null,
  comboCelebration: null,
  levelResult: null,
};

let selectedBpm = 120;
let selectedDifficulty = "medium";
const roundDuration = 60;
const particles = Array.from({ length: 72 }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: Math.random() * 1.8 + 0.5,
  speed: Math.random() * 0.018 + 0.006,
  phase: Math.random() * Math.PI * 2,
  color: Math.random() > 0.5 ? colors.cyan : colors.violet,
}));
const impactParticles = [];

let width = 0;
let height = 0;
let pixelRatio = 1;
let previousTime = 0;
let gameState = GAME_STATES.READY;
const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
let audioAvailable = Boolean(AudioContextConstructor);
let audioContext = null;
let masterGain = null;
let gameplayGain = null;
let interfaceGain = null;
let audioCompressor = null;
let audioMuted = false;
let audioVolume = 0.45;
let audioPaused = false;
let stateTransition = {
  from: GAME_STATES.READY,
  to: GAME_STATES.READY,
  fromLevel: 1,
  toLevel: 1,
  startedAt: 0,
  label: null,
};
let uiButtons = [];
let pointerPosition = { x: -1, y: -1 };
let showHitboxes = false;
let currentLevel = 1;
let levelProgress = {
  level1Complete: false,
  level2Unlocked: false,
  level2Complete: false,
};

try {
  const savedProgress = JSON.parse(localStorage.getItem("rhythm-duel-progress") || "{}");
  levelProgress.level1Complete = Boolean(savedProgress.level1Complete);
  levelProgress.level2Complete = Boolean(savedProgress.level2Complete);
  levelProgress.level2Unlocked = levelProgress.level1Complete;
} catch (error) {
  levelProgress = {
    level1Complete: false,
    level2Unlocked: false,
    level2Complete: false,
  };
}

let highScore = 0;
try {
  const savedHighScore = localStorage.getItem("rhythm-duel-high-score");
  if (savedHighScore !== null) {
    const parsedHighScore = Number(savedHighScore);
    if (Number.isSafeInteger(parsedHighScore) && parsedHighScore >= 0) {
      highScore = parsedHighScore;
    } else {
      console.warn("Ignoring invalid Rhythm Duel high score in local storage.");
    }
  }
} catch (error) {
  console.error("Unable to load the Rhythm Duel high score.", error);
}

const playerProfile = {
  name: "PLAYER 01",
  gamesPlayed: 0,
  highestScore: highScore,
  totalWins: 0,
};
let profileOpen = false;
let profileEditing = false;
let profileDraft = "";
try {
  const savedProfile = JSON.parse(localStorage.getItem("rhythm-duel-profile") || "{}");
  if (typeof savedProfile.name === "string" && savedProfile.name.trim()) {
    playerProfile.name = savedProfile.name.trim().slice(0, 16);
  }
  if (Number.isSafeInteger(savedProfile.gamesPlayed) && savedProfile.gamesPlayed >= 0) {
    playerProfile.gamesPlayed = savedProfile.gamesPlayed;
  }
  if (Number.isSafeInteger(savedProfile.totalWins) && savedProfile.totalWins >= 0) {
    playerProfile.totalWins = savedProfile.totalWins;
  }
  if (Number.isSafeInteger(savedProfile.highestScore) && savedProfile.highestScore >= 0) {
    highScore = Math.max(highScore, savedProfile.highestScore);
  }
  playerProfile.highestScore = highScore;
} catch (error) {
  console.error("Unable to load the Rhythm Duel player profile.", error);
}

const tutorialState = {
  step: 0,
  elapsed: 0,
  hits: 0,
  lastInput: null,
  completed: false,
};

const tutorialSteps = [
  {
    title: "1 · FEEL THE BEAT",
    instruction: "Press SPACE on each glowing beat",
    detail: "Four beats: follow the bright pulse",
    required: 4,
    type: "space",
  },
  {
    title: "2 · CHOOSE A LANE",
    instruction: "Press A, S, W, D in order",
    detail: "LEFT  ·  DOWN  ·  UP  ·  RIGHT",
    required: 4,
    type: "sequence",
  },
  {
    title: "3 · MATCH THE RHYTHM",
    instruction: "When the target lane glows, press that key",
    detail: "Watch the highlighted lane",
    required: 4,
    type: "target",
  },
  {
    title: "4 · PRACTICE A DUEL",
    instruction: "Alternate LEFT and RIGHT on the beat",
    detail: "A  ·  D  ·  A  ·  D",
    required: 4,
    type: "duel",
  },
];

function ensureAudioContext() {
  if (!audioAvailable) {
    return false;
  }

  if (!audioContext) {
    try {
      audioContext = new AudioContextConstructor();
      masterGain = audioContext.createGain();
      masterGain.gain.value = audioMuted ? 0 : audioVolume;
      audioCompressor = audioContext.createDynamicsCompressor();
      audioCompressor.threshold.value = -18;
      audioCompressor.knee.value = 12;
      audioCompressor.ratio.value = 4;
      audioCompressor.attack.value = 0.003;
      audioCompressor.release.value = 0.16;
      masterGain.connect(audioCompressor);
      audioCompressor.connect(audioContext.destination);
      gameplayGain = audioContext.createGain();
      gameplayGain.gain.value = audioPaused ? 0 : 1;
      gameplayGain.connect(masterGain);
      interfaceGain = audioContext.createGain();
      interfaceGain.gain.value = 1;
      interfaceGain.connect(masterGain);
    } catch (error) {
      audioAvailable = false;
      console.error("Unable to initialize sound effects.", error);
      return false;
    }
  }

  if (audioContext.state === "suspended") {
    const resumeRequest = audioContext.resume();
    if (resumeRequest && typeof resumeRequest.catch === "function") {
      resumeRequest.catch((error) => {
        console.error("Unable to resume sound effects.", error);
      });
    }
  }
  return true;
}

function updateAudioGain() {
  if (!masterGain || !audioContext) {
    return;
  }
  masterGain.gain.setTargetAtTime(
    audioMuted ? 0 : audioVolume,
    audioContext.currentTime,
    0.02,
  );
}

function updateAudioPause() {
  if (!gameplayGain || !audioContext) {
    return;
  }
  gameplayGain.gain.cancelScheduledValues(audioContext.currentTime);
  gameplayGain.gain.setTargetAtTime(
    audioPaused ? 0 : 1,
    audioContext.currentTime,
    0.008,
  );
}

function toggleAudioMute() {
  if (!audioAvailable) {
    return;
  }
  audioMuted = !audioMuted;
  if (!audioMuted) {
    ensureAudioContext();
  }
  updateAudioGain();
}

function adjustAudioVolume(amount) {
  audioVolume = Math.max(0, Math.min(1, Math.round((audioVolume + amount) * 100) / 100));
  if (audioAvailable && !audioMuted) {
    ensureAudioContext();
  }
  updateAudioGain();
}

function playTone(frequency, duration, waveform, peak, endFrequency, delay, output = "gameplay") {
  if (audioMuted || !ensureAudioContext()) {
    return;
  }

  const outputGain = output === "interface" ? interfaceGain : gameplayGain;
  const startTime = audioContext.currentTime + (delay || 0);
  const oscillator = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
  }
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.exponentialRampToValueAtTime(peak, startTime + 0.008);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(envelope);
  envelope.connect(outputGain);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
  };
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.02);
}

function playBeatSound(downbeat, offbeat) {
  if (offbeat) {
    playTone(1040, 0.045, "sine", 0.075);
  } else {
    playTone(downbeat ? 880 : 660, 0.065, "triangle", downbeat ? 0.12 : 0.085);
  }
}

function playCounterSound(grade) {
  const perfect = grade === "PERFECT";
  playTone(perfect ? 790 : 610, 0.11, "triangle", perfect ? 0.15 : 0.11);
  if (perfect) {
    playTone(1180, 0.09, "sine", 0.07, 0, 0.065);
  }
}

function playMissSound() {
  playTone(210, 0.15, "sawtooth", 0.09, 115);
}

function playComboSound(combo) {
  const pitch = Math.min(1.4, 1 + Math.floor(combo / 5) * 0.08);
  playTone(920 * pitch, 0.09, "sine", 0.09);
  playTone(1380 * pitch, 0.12, "triangle", 0.065, 0, 0.055);
}

function playButtonSound() {
  playTone(520, 0.045, "sine", 0.045, 760, 0, "interface");
}

function playGameOverSound() {
  playTone(390, 0.22, "triangle", 0.09, 260, 0, "interface");
  playTone(260, 0.3, "sine", 0.065, 150, 0.12, "interface");
}

function setGameState(nextState, transitionLabel) {
  if (gameState === nextState) {
    return;
  }
  stateTransition = {
    from: gameState,
    to: nextState,
    fromLevel: stateTransition.toLevel,
    toLevel: currentLevel,
    startedAt: performance.now(),
    label: transitionLabel || null,
  };
  gameState = nextState;
  audioPaused = [
    GAME_STATES.READY,
    GAME_STATES.PAUSED,
    GAME_STATES.GAME_OVER,
    GAME_STATES.LEVEL_COMPLETE,
  ].includes(nextState);
  updateAudioPause();
  if (nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.TUTORIAL) {
    ensureAudioContext();
  }
}

function getStateTransitionProgress(time) {
  const progress = (time - stateTransition.startedAt) / 240;
  const clamped = Math.max(0, Math.min(1, progress));
  return clamped * clamped * (3 - 2 * clamped);
}

function drawStateTransition(time) {
  const returningToMenu = stateTransition.to === GAME_STATES.READY
    && [
      GAME_STATES.PAUSED,
      GAME_STATES.GAME_OVER,
      GAME_STATES.LEVEL_COMPLETE,
    ].includes(stateTransition.from);
  const enteringGameplay = stateTransition.to === GAME_STATES.PLAYING
    && stateTransition.from !== GAME_STATES.PLAYING;
  const finishingLevel = stateTransition.from === GAME_STATES.PLAYING
    && [GAME_STATES.GAME_OVER, GAME_STATES.LEVEL_COMPLETE].includes(stateTransition.to);
  if (!returningToMenu && !enteringGameplay && !finishingLevel) {
    return;
  }

  const progress = getStateTransitionProgress(time);
  if (progress >= 1) {
    return;
  }

  context.save();
  context.globalAlpha = (1 - progress) * 0.72;
  context.fillStyle = "rgba(5, 7, 18, 0.9)";
  context.fillRect(0, 0, width, height);
  if (progress < 0.7) {
    const label = stateTransition.label || (returningToMenu
      ? "MAIN MENU"
      : finishingLevel
        ? stateTransition.to === GAME_STATES.LEVEL_COMPLETE ? "LEVEL COMPLETE" : "ROUND OVER"
        : stateTransition.from === GAME_STATES.PAUSED ? "RESUMING" : "STARTING LEVEL");
    context.globalAlpha = (1 - progress) * 0.9;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = colors.cyan;
    context.shadowColor = colors.cyan;
    context.shadowBlur = 18;
    context.font = "800 10px system-ui, sans-serif";
    context.letterSpacing = "3px";
    context.fillText(label, width / 2, height / 2);
  }
  context.restore();
}

function drawBackground(time) {
  const palette = getBackgroundPalette(time);
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, palette.top);
  background.addColorStop(0.52, palette.middle);
  background.addColorStop(1, palette.bottom);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const drift = time * 0.00022;
  const glowX = width * (0.5 + Math.sin(drift) * 0.16);
  const glowY = height * (0.48 + Math.cos(drift * 0.72) * 0.08);
  const glow = context.createRadialGradient(
    glowX,
    glowY,
    0,
    glowX,
    glowY,
    Math.max(width, height) * 0.65,
  );
  glow.addColorStop(0, rgbaColor(palette.glow, 0.24));
  glow.addColorStop(1, "rgba(8, 10, 21, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  drawGrid(time, palette.accent);
}

function getBackgroundPalette(time) {
  const paletteForState = (state, level) => {
    if (state === GAME_STATES.PLAYING) {
      return level === 2
        ? { top: [35, 16, 48], middle: [18, 12, 34], bottom: [8, 9, 22], glow: [148, 48, 132], accent: [255, 85, 217] }
        : { top: [13, 27, 47], middle: [10, 17, 35], bottom: [7, 9, 21], glow: [28, 91, 126], accent: [86, 246, 255] };
    }
    if (state === GAME_STATES.TUTORIAL) {
      return { top: [9, 28, 43], middle: [9, 17, 34], bottom: [7, 10, 22], glow: [25, 117, 139], accent: [86, 246, 255] };
    }
    if (state === GAME_STATES.PAUSED) {
      return { top: [25, 22, 46], middle: [15, 13, 31], bottom: [8, 9, 21], glow: [91, 61, 133], accent: [176, 108, 255] };
    }
    if (state === GAME_STATES.GAME_OVER) {
      return { top: [45, 16, 41], middle: [23, 12, 31], bottom: [9, 8, 20], glow: [144, 35, 85], accent: [255, 85, 217] };
    }
    if (state === GAME_STATES.LEVEL_COMPLETE) {
      return { top: [11, 39, 49], middle: [9, 22, 36], bottom: [7, 10, 21], glow: [27, 126, 128], accent: [86, 246, 255] };
    }
    return { top: [16, 21, 44], middle: [11, 16, 33], bottom: [8, 10, 21], glow: [55, 46, 112], accent: [86, 246, 255] };
  };
  const from = paletteForState(stateTransition.from, stateTransition.fromLevel);
  const to = paletteForState(stateTransition.to, stateTransition.toLevel);
  const progress = Math.max(0, Math.min(1, (time - stateTransition.startedAt) / 700));
  const eased = progress * progress * (3 - 2 * progress);
  const mix = (start, end) => start.map((value, index) => (
    Math.round(value + (end[index] - value) * eased)
  ));
  return {
    top: rgbColor(mix(from.top, to.top)),
    middle: rgbColor(mix(from.middle, to.middle)),
    bottom: rgbColor(mix(from.bottom, to.bottom)),
    glow: mix(from.glow, to.glow),
    accent: mix(from.accent, to.accent),
  };
}

function rgbColor(color) {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function rgbaColor(color, alpha) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function drawGrid(time, accent) {
  const horizon = height * 0.47;
  const centerX = width / 2;
  const gridBottom = height * 1.08;
  const drift = (time * 0.000035) % 1;

  context.save();
  context.beginPath();
  context.rect(0, horizon, width, height - horizon);
  context.clip();
  context.lineWidth = 1;

  for (let line = -10; line <= 10; line += 1) {
    const bottomX = centerX + (line * width) / 10;
    context.strokeStyle = rgbaColor(accent, line === 0 ? 0.2 : 0.105);
    context.beginPath();
    context.moveTo(centerX, horizon);
    context.lineTo(bottomX, gridBottom);
    context.stroke();
  }

  for (let row = 0; row < 18; row += 1) {
    const progress = ((row / 18 + drift) % 1);
    const y = horizon + Math.pow(progress, 2) * (gridBottom - horizon);
    const alpha = 0.04 + progress * 0.16;
    context.strokeStyle = rgbaColor(accent, alpha);
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  context.restore();

  const horizonGlow = context.createLinearGradient(0, horizon - 24, 0, horizon + 38);
  horizonGlow.addColorStop(0, rgbaColor(accent, 0));
  horizonGlow.addColorStop(0.5, rgbaColor(accent, 0.16));
  horizonGlow.addColorStop(1, rgbaColor(accent, 0));
  context.fillStyle = horizonGlow;
  context.fillRect(0, horizon - 24, width, 62);
}

function drawParticles(delta, time) {
  for (const particle of particles) {
    particle.y -= particle.speed * delta;
    if (particle.y < -0.02) {
      particle.y = 1.02;
      particle.x = Math.random();
    }

    const x = particle.x * width;
    const y = particle.y * height;
    const alpha = 0.35 + (Math.sin(particle.phase + time * 0.0015) + 1) * 0.3;

    context.beginPath();
    context.fillStyle = particle.color;
    context.globalAlpha = alpha;
    context.shadowColor = particle.color;
    context.shadowBlur = 12;
    context.arc(x, y, particle.size, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    context.shadowBlur = 0;
  }
}

function drawPlatform(x, y, radius, color, label, title, time, index, beatPulse) {
  const pulse = 1 + Math.sin(time * 0.0025 + index * 1.8) * 0.025 + beatPulse * 0.035;
  const size = radius * pulse;

  context.save();
  context.translate(x, y);
  context.shadowColor = color;
  context.shadowBlur = 28;

  const halo = context.createRadialGradient(0, 0, size * 0.15, 0, 0, size * 1.8);
  halo.addColorStop(0, `${color}35`);
  halo.addColorStop(1, `${color}00`);
  context.fillStyle = halo;
  context.beginPath();
  context.ellipse(0, size * 0.28, size * 1.8, size * 0.82, 0, 0, Math.PI * 2);
  context.fill();

  context.shadowBlur = 16;
  context.fillStyle = "rgba(13, 19, 40, 0.88)";
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(0, 0, size, size * 0.72, 0, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.shadowBlur = 20;
  context.fillStyle = color;
  context.globalAlpha = 0.18 + (Math.sin(time * 0.003 + index) + 1) * 0.1;
  context.beginPath();
  context.ellipse(0, 0, size * 0.72, size * 0.49, 0, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;
  context.shadowBlur = 0;

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = color;
  context.font = `700 ${Math.max(10, size * 0.22)}px system-ui, sans-serif`;
  context.fillText(label, 0, -size * 0.13);
  context.fillStyle = colors.white;
  context.font = `600 ${Math.max(9, size * 0.16)}px system-ui, sans-serif`;
  context.fillText(title, 0, size * 0.17);
  context.restore();
}

function drawLimb(points, color, thickness) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#141a30";
  context.lineWidth = thickness;
  context.stroke();
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.stroke();
  context.shadowBlur = 0;
}

function drawFighter(x, footY, size, color, accent, facing, time, isOpponent, beatPulse) {
  const scale = size / 124;
  const bob = Math.sin(time * 0.003 + (isOpponent ? 1.8 : 0)) * 2 + beatPulse * 3;
  const name = isOpponent ? "OPPONENT" : "PLAYER 01";
  const tagWidth = Math.min(108, width * 0.3);
  const tagY = footY - size - 35;

  context.save();
  context.translate(x, footY + bob);
  context.scale(scale * facing, scale);

  const floorGlow = context.createRadialGradient(0, 0, 3, 0, 0, 48);
  floorGlow.addColorStop(0, `${color}4a`);
  floorGlow.addColorStop(1, `${color}00`);
  context.fillStyle = floorGlow;
  context.beginPath();
  context.ellipse(0, -1, 46, 12, 0, 0, Math.PI * 2);
  context.fill();

  drawLimb([[-10, -37], [-16, -18], [-22, -5]], color, 12);
  drawLimb([[10, -37], [15, -18], [22, -5]], color, 12);
  drawLimb([[-14, -77], [-27, -64], [-25, -48]], color, 11);
  drawLimb([[14, -77], [27, -65], [31, -52]], accent, 11);

  context.fillStyle = "#141a30";
  context.strokeStyle = color;
  context.lineWidth = 2.5;
  context.shadowColor = color;
  context.shadowBlur = 15;
  context.beginPath();
  context.moveTo(-16, -83);
  context.lineTo(11, -86);
  context.lineTo(20, -69);
  context.lineTo(16, -43);
  context.lineTo(9, -36);
  context.lineTo(-11, -36);
  context.lineTo(-19, -48);
  context.closePath();
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  context.fillStyle = `${color}30`;
  context.beginPath();
  context.moveTo(-10, -76);
  context.lineTo(9, -78);
  context.lineTo(13, -60);
  context.lineTo(-12, -60);
  context.closePath();
  context.fill();
  context.strokeStyle = accent;
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-10, -55);
  context.lineTo(10, -55);
  context.stroke();

  context.fillStyle = "#141a30";
  context.strokeStyle = color;
  context.lineWidth = 2.5;
  context.shadowColor = color;
  context.shadowBlur = 15;
  context.beginPath();
  context.moveTo(-13, -105);
  context.quadraticCurveTo(-13, -116, -3, -119);
  context.lineTo(7, -118);
  context.quadraticCurveTo(17, -114, 16, -102);
  context.lineTo(12, -91);
  context.lineTo(-9, -91);
  context.closePath();
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.beginPath();
  context.moveTo(2, -110);
  context.lineTo(13, -107);
  context.lineTo(11, -99);
  context.lineTo(1, -101);
  context.closePath();
  context.fill();
  context.shadowBlur = 0;

  if (isOpponent) {
    context.strokeStyle = accent;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-8, -115);
    context.lineTo(-17, -126);
    context.lineTo(-4, -121);
    context.moveTo(8, -116);
    context.lineTo(15, -125);
    context.stroke();
  } else {
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-7, -117);
    context.lineTo(-11, -130);
    context.lineTo(-1, -122);
    context.stroke();
    context.fillStyle = accent;
    context.beginPath();
    context.arc(-11, -130, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "#18213a";
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(-27, -8, 15, 8, 3);
  context.roundRect(13, -8, 17, 8, 3);
  context.fill();
  context.stroke();
  context.restore();

  context.save();
  context.fillStyle = "rgba(10, 14, 29, 0.82)";
  context.strokeStyle = `${color}a8`;
  context.lineWidth = 1;
  context.fillRect(x - tagWidth / 2, tagY, tagWidth, 22);
  context.strokeRect(x - tagWidth / 2, tagY, tagWidth, 22);
  context.fillStyle = color;
  context.beginPath();
  context.arc(x - tagWidth / 2 + 10, tagY + 11, 3, 0, Math.PI * 2);
  context.fill();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.white;
  context.font = "700 9px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText(name, x + 5, tagY + 11);
  context.letterSpacing = "0px";
  context.restore();
}

function drawHudPanel(x, y, panelWidth, name, fighter, time, alignRight, beatPulse, showScoreboard = false) {
  const scoreboardColumns = panelWidth >= 270 ? 4 : 2;
  const panelHeight = showScoreboard
    ? scoreboardColumns === 4 ? 96 : 118
    : 64;
  const pad = 10;
  const healthColor = fighter.health <= 30 ? colors.pink : fighter.color;
  const healthWidth = panelWidth - 68;
  const barX = x + 32;
  const barY = y + 40;
  const barHeight = 7;
  const scorePulse = 0.76 + (Math.sin(time * 0.004) + 1) * 0.08 + beatPulse * 0.16;

  context.save();
  context.shadowColor = fighter.color;
  context.shadowBlur = 14 + beatPulse * 9;
  context.fillStyle = "rgba(10, 15, 32, 0.88)";
  context.strokeStyle = `${fighter.color}8a`;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(x, y, panelWidth, panelHeight, 7);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  context.textBaseline = "middle";
  context.textAlign = alignRight ? "right" : "left";
  context.fillStyle = fighter.color;
  context.font = "700 9px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText(name, alignRight ? x + panelWidth - pad : x + pad, y + 21);
  context.letterSpacing = "0px";

  context.textAlign = alignRight ? "left" : "right";
  context.fillStyle = colors.muted;
  context.font = "600 7px system-ui, sans-serif";
  context.fillText(
    "SCORE",
    alignRight ? x + pad : x + panelWidth - pad,
    y + 10,
  );
  context.globalAlpha = scorePulse;
  context.fillStyle = colors.white;
  context.shadowColor = fighter.color;
  context.shadowBlur = 8;
  context.font = "800 12px ui-monospace, SFMono-Regular, Consolas, monospace";
  context.fillText(
    String(fighter.score).padStart(5, "0"),
    alignRight ? x + pad : x + panelWidth - pad,
    y + 23,
  );
  context.globalAlpha = 1;
  context.shadowBlur = 0;

  context.textAlign = "left";
  context.fillStyle = colors.muted;
  context.font = "700 7px system-ui, sans-serif";
  context.fillText("HP", x + pad, barY + barHeight / 2);

  context.fillStyle = "rgba(148, 165, 197, 0.18)";
  context.beginPath();
  context.roundRect(barX, barY, healthWidth, barHeight, 3);
  context.fill();

  const currentHealth = Math.max(0, Math.min(MAX_HEALTH, fighter.health));
  const fillWidth = healthWidth * currentHealth / MAX_HEALTH;
  context.save();
  context.beginPath();
  context.roundRect(barX, barY, healthWidth, barHeight, 3);
  context.clip();
  context.shadowColor = healthColor;
  context.shadowBlur = 10;
  context.fillStyle = healthColor;
  context.fillRect(barX, barY, fillWidth, barHeight);
  const shimmerX = barX + ((time * 0.12) % Math.max(fillWidth, 1));
  const shimmer = context.createLinearGradient(shimmerX - 10, 0, shimmerX + 10, 0);
  shimmer.addColorStop(0, "rgba(255, 255, 255, 0)");
  shimmer.addColorStop(0.5, "rgba(255, 255, 255, 0.75)");
  shimmer.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = shimmer;
  context.fillRect(barX, barY, fillWidth, barHeight);
  context.restore();

  context.textAlign = "right";
  context.fillStyle = colors.white;
  context.font = "700 8px system-ui, sans-serif";
  context.fillText(`${Math.round(currentHealth)}%`, x + panelWidth - pad, barY + 3);

  if (showScoreboard) {
    drawPlayerScoreboard(x, y, panelWidth, scoreboardColumns);
  }
  context.restore();
}

function drawPlayerScoreboard(x, y, panelWidth, columns) {
  const metrics = [
    { label: "COMBO / BEST", value: `${matchState.performance.combo} / ${matchState.performance.bestCombo}`, color: colors.cyan },
    { label: "ACCURACY", value: `${getTrackedAccuracy()}%`, color: colors.violet },
    { label: "PERFECT", value: String(matchState.performance.perfect), color: colors.cyan },
    { label: "MISSED NOTES", value: String(matchState.performance.missed), color: colors.pink },
  ];
  const gap = 4;
  const gridX = x + 8;
  const gridY = y + 62;
  const cellWidth = (panelWidth - 16 - gap * (columns - 1)) / columns;
  const cellHeight = 22;

  context.strokeStyle = "rgba(148, 165, 197, 0.18)";
  context.beginPath();
  context.moveTo(x + 8, gridY - 5);
  context.lineTo(x + panelWidth - 8, gridY - 5);
  context.stroke();

  metrics.forEach((metric, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const cellX = gridX + column * (cellWidth + gap);
    const cellY = gridY + row * (cellHeight + gap);

    context.fillStyle = "rgba(255, 255, 255, 0.035)";
    context.strokeStyle = `${metric.color}4d`;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(cellX, cellY, cellWidth, cellHeight, 4);
    context.fill();
    context.stroke();

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = colors.muted;
    context.font = "700 5.5px system-ui, sans-serif";
    context.fillText(metric.label, cellX + cellWidth / 2, cellY + 6);
    context.fillStyle = metric.color;
    context.font = "800 9px ui-monospace, SFMono-Regular, Consolas, monospace";
    context.fillText(metric.value, cellX + cellWidth / 2, cellY + 16);
  });
}

function drawHud(time, beatPulse) {
  const padding = Math.max(14, Math.min(24, width * 0.04));
  const panelWidth = Math.min(290, (width - padding * 2 - 20) / 2);
  const panelY = 76;
  const rightX = width - padding - panelWidth;

  drawHudPanel(
    padding,
    panelY,
    panelWidth,
    "PLAYER 01",
    matchState.player,
    time,
    false,
    beatPulse,
    [GAME_STATES.PLAYING, GAME_STATES.PAUSED, GAME_STATES.GAME_OVER, GAME_STATES.LEVEL_COMPLETE].includes(gameState),
  );
  drawHudPanel(
    rightX,
    panelY,
    panelWidth,
    "OPPONENT",
    matchState.opponent,
    time,
    true,
    beatPulse,
  );

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.white;
  context.shadowColor = colors.violet;
  context.shadowBlur = 10;
  context.font = "900 9px system-ui, sans-serif";
  context.fillText("VS", width / 2, panelY + 31);
  context.shadowBlur = 0;
}

function getLevel2DifficultyShift() {
  if (matchState.performance.attempts < 6) {
    return 0;
  }
  const performanceRate = getPlayerPerformanceRate();
  return performanceRate >= 0.75 ? 1 : performanceRate < 0.45 ? -1 : 0;
}

function getLevel2HazardLeadBeats() {
  const performanceShift = getLevel2DifficultyShift();
  return Math.max(
    1.55,
    2.8 - (matchState.levelStage - 1) * 0.22 - performanceShift * 0.3,
  );
}

function getAttackPattern(barIndex) {
  if (!matchState.attackPatterns.has(barIndex)) {
    const stage = Math.max(1, matchState.levelStage);
    const performanceRate = getPlayerPerformanceRate();
    const challengeShift = currentLevel === 2
      ? getLevel2DifficultyShift()
      : matchState.performance.attempts >= 6
        ? performanceRate >= 0.75
          ? 1
          : performanceRate < 0.45
            ? -1
            : 0
        : 0;
    const challengeLevel = Math.max(1, Math.min(4, stage + challengeShift));
    const pools = [
      [0, 2],
      [0, 1, 2, 3],
      [0, 1, 2, 3, 4],
      [1, 2, 3, 4, 4],
    ];
    const level2Pools = [
      [0, 1, 2],
      [0, 1, 2, 3],
      [1, 2, 3, 4],
      [2, 3, 4, 5, 5],
    ];
    const pool = currentLevel === 2
      ? level2Pools[challengeLevel - 1]
      : pools[challengeLevel - 1];
    const index = pool[(barIndex + Math.floor(barIndex / 2)) % pool.length];
    const template = currentLevel === 2
      ? level2AttackPatterns[index]
      : attackPatternTemplates[index];
    const profile = getDifficultyProfile();
    const subdivisions = currentLevel === 2 ? 8 : 4;
    let steps = [...template.steps];

    if (selectedDifficulty === "easy") {
      steps = steps.slice(0, 1);
    } else if (selectedDifficulty === "hard" && steps.length < subdivisions) {
      for (let offset = 0; offset < subdivisions; offset += 1) {
        const extraStep = (barIndex + offset) % subdivisions;
        if (!steps.includes(extraStep)) {
          steps.push(extraStep);
          break;
        }
      }
    }

    matchState.attackPatterns.set(barIndex, {
      ...template,
      steps: steps.sort((left, right) => left - right),
      damage: Math.max(1, Math.round(template.damage * profile.attackDamageMultiplier)),
    });
  }
  return matchState.attackPatterns.get(barIndex);
}

function getDifficultyProfile() {
  return DIFFICULTY_PROFILES[selectedDifficulty];
}

function buildLevel2BeatTimeline(startBarIndex) {
  const beatTimes = matchState.beatTimes.slice(0, startBarIndex * 8 + 1);
  const barBpms = matchState.barBpms.slice(0, startBarIndex);
  let barStart = startBarIndex === 0 ? 0 : beatTimes[startBarIndex * 8];
  let barIndex = startBarIndex;

  while (barStart <= roundDuration + 4) {
    const progress = Math.min(1, barStart / roundDuration);
    const tempoMultiplier = getDifficultyProfile().tempoMultiplier;
    const rampBpm = LEVEL2_START_BPM
      + (LEVEL2_END_BPM - LEVEL2_START_BPM) * progress;
    const bpm = Math.max(
      Math.round(LEVEL2_START_BPM * tempoMultiplier),
      Math.min(
        MAX_BPM,
        Math.round(
          rampBpm * tempoMultiplier
          + LEVEL2_TEMPO_SWING[barIndex % 4]
          + getLevel2DifficultyShift() * 5,
        ),
      ),
    );
    const subdivisionLength = 30 / bpm;
    barBpms.push(bpm);

    for (let subdivision = 1; subdivision <= 8; subdivision += 1) {
      beatTimes[barIndex * 8 + subdivision] = barStart + subdivision * subdivisionLength;
    }

    barStart += 4 * 60 / bpm;
    barIndex += 1;
  }

  matchState.beatTimes = beatTimes;
  matchState.barBpms = barBpms;
}

function prepareLevel2Bar(barIndex) {
  if (currentLevel !== 2 || barIndex === 0) {
    return;
  }

  buildLevel2BeatTimeline(barIndex);
  for (const cachedBar of matchState.attackPatterns.keys()) {
    if (cachedBar > barIndex) {
      matchState.attackPatterns.delete(cachedBar);
    }
  }
  getAttackPattern(barIndex + 1);
}

function getCurrentTick(time) {
  if (currentLevel !== 2 || matchState.beatTimes.length < 2) {
    return Math.floor(time * matchState.bpm / 60);
  }

  let low = 0;
  let high = matchState.beatTimes.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (matchState.beatTimes[middle] <= time) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

function getTickTime(tickIndex) {
  if (currentLevel === 2 && matchState.beatTimes[tickIndex] !== undefined) {
    return matchState.beatTimes[tickIndex];
  }
  return tickIndex * 60 / matchState.bpm;
}

function getBeatPositionAtTime(time) {
  if (currentLevel !== 2 || matchState.beatTimes.length < 2) {
    return time * matchState.bpm / 60;
  }

  const tickIndex = getCurrentTick(time);
  const tickStart = matchState.beatTimes[tickIndex];
  const tickEnd = matchState.beatTimes[Math.min(tickIndex + 1, matchState.beatTimes.length - 1)];
  const progress = tickEnd > tickStart
    ? Math.max(0, Math.min(1, (time - tickStart) / (tickEnd - tickStart)))
    : 0;
  return (tickIndex + progress) / 2;
}

function getPatternStep(tickIndex) {
  const subdivisionsPerBar = currentLevel === 2 ? 8 : 4;
  return {
    barIndex: Math.floor(tickIndex / subdivisionsPerBar),
    stepInBar: tickIndex % subdivisionsPerBar,
  };
}

function getPlayerPerformanceRate() {
  if (matchState.performance.attempts === 0) {
    return 0.5;
  }
  return matchState.performance.successful / matchState.performance.attempts;
}

function getTrackedAccuracy() {
  const countedNotes = matchState.performance.successful + matchState.performance.missed;
  return countedNotes
    ? Math.round(matchState.performance.successful / countedNotes * 100)
    : 0;
}

function saveLevelProgress() {
  try {
    localStorage.setItem("rhythm-duel-progress", JSON.stringify(levelProgress));
  } catch (error) {
    // Progress still works for the current session if storage is unavailable.
  }
}

function updateHighScore(score) {
  if (score <= playerProfile.highestScore) {
    return;
  }

  highScore = score;
  playerProfile.highestScore = score;
  savePlayerProfile();
}

function savePlayerProfile() {
  try {
    localStorage.setItem("rhythm-duel-high-score", String(highScore));
    localStorage.setItem("rhythm-duel-profile", JSON.stringify(playerProfile));
  } catch (error) {
    console.error("Unable to save the Rhythm Duel player profile.", error);
  }
}

function saveProfileName() {
  const name = profileDraft.trim().slice(0, 16);
  if (name) {
    playerProfile.name = name;
    savePlayerProfile();
  }
  profileDraft = "";
  profileEditing = false;
}

function recordGameStarted() {
  playerProfile.gamesPlayed += 1;
  savePlayerProfile();
}

function finalizeLevel() {
  if (
    gameState !== GAME_STATES.PLAYING
    && gameState !== GAME_STATES.LEVEL_COMPLETE
  ) {
    return;
  }

  const performanceRate = getPlayerPerformanceRate();
  const victory = matchState.player.health > 0 && (
    matchState.opponent.health <= 0
    || (
        matchState.elapsed >= roundDuration
        && (
          matchState.player.health > matchState.opponent.health
          || (
            matchState.player.health === matchState.opponent.health
            && matchState.player.score >= matchState.opponent.score
          )
        )
      )
  );

  if (!victory && matchState.player.health > 0 && matchState.elapsed < roundDuration) {
    return;
  }

  let rating = "C";
  if (victory) {
    if (performanceRate >= 0.85 && matchState.player.health >= 70) {
      rating = "S";
    } else if (performanceRate >= 0.65 && matchState.player.health >= 45) {
      rating = "A";
    } else if (performanceRate >= 0.45) {
      rating = "B";
    }
  }

  const scoreBonus = currentLevel === 2 && victory
    ? {
      accuracy: Math.round(performanceRate * 1000 * getDifficultyProfile().scoreMultiplier),
      perfect: Math.round(matchState.performance.perfect * 50 * getDifficultyProfile().scoreMultiplier),
      health: Math.round(matchState.player.health * 10 * getDifficultyProfile().scoreMultiplier),
      clear: Math.round(1500 * getDifficultyProfile().scoreMultiplier),
    }
    : null;
  const bonusTotal = scoreBonus
    ? scoreBonus.accuracy + scoreBonus.perfect + scoreBonus.health + scoreBonus.clear
    : 0;
  const baseScore = matchState.player.score;

  matchState.levelResult = {
    victory,
    rating,
    difficulty: selectedDifficulty,
    score: baseScore + bonusTotal,
    baseScore,
    scoreBonus,
    accuracy: Math.round(performanceRate * 100),
    perfect: matchState.performance.perfect,
    successful: matchState.performance.successful,
    attempts: matchState.performance.attempts,
    playerHealth: Math.round(matchState.player.health),
    opponentHealth: Math.round(matchState.opponent.health),
    completedAt: performance.now(),
  };
  updateHighScore(matchState.levelResult.score);
  if (victory && currentLevel === 1) {
    levelProgress.level1Complete = true;
    levelProgress.level2Unlocked = true;
  } else if (victory && currentLevel === 2) {
    levelProgress.level2Complete = true;
  }
  if (victory) {
    playerProfile.totalWins += 1;
    savePlayerProfile();
    saveLevelProgress();
  }
  if (!victory) {
    playGameOverSound();
  }
  setGameState(victory ? GAME_STATES.LEVEL_COMPLETE : GAME_STATES.GAME_OVER);
}

function getLevelProgress() {
  const progress = Math.max(0, Math.min(1, matchState.elapsed / roundDuration));
  const isLevel2 = currentLevel === 2;
  const startBpm = isLevel2 ? LEVEL2_START_BPM : LEVEL1_START_BPM;
  const endBpm = isLevel2 ? LEVEL2_END_BPM : LEVEL1_END_BPM;
  const stageDuration = isLevel2 ? LEVEL2_STAGE_DURATION : LEVEL1_STAGE_DURATION;
  const bpm = Math.max(
    MIN_BPM,
    Math.min(
      MAX_BPM,
      Math.round(
        (startBpm + (endBpm - startBpm) * progress)
        * getDifficultyProfile().tempoMultiplier,
      ),
    ),
  );
  const activeBpm = isLevel2 && matchState.beatTimes.length
    ? matchState.barBpms[Math.min(
      Math.floor(getCurrentTick(matchState.elapsed) / 8),
      matchState.barBpms.length - 1,
    )]
    : bpm;
  const stage = Math.min(
    4,
    Math.floor(matchState.elapsed / stageDuration) + 1,
  );
  return { progress, bpm: activeBpm, stage };
}

function resetMatch() {
  matchState.player.health = MAX_HEALTH;
  matchState.player.score = 0;
  matchState.opponent.health = MAX_HEALTH;
  matchState.opponent.score = 0;
  matchState.elapsed = 0;
  matchState.bpm = Math.round(
    (currentLevel === 2 ? LEVEL2_START_BPM : LEVEL1_START_BPM)
    * getDifficultyProfile().tempoMultiplier,
  );
  matchState.beatPosition = 0;
  matchState.levelStage = 1;
  matchState.performance.attempts = 0;
  matchState.performance.successful = 0;
  matchState.performance.perfect = 0;
  matchState.performance.combo = 0;
  matchState.performance.bestCombo = 0;
  matchState.performance.missed = 0;
  matchState.levelResult = null;
  matchState.attackPatterns.clear();
  matchState.pendingAttacks = [];
  matchState.playerProjectiles = [];
  matchState.defendedBeats.clear();
  matchState.missedBeatIndices.clear();
  matchState.lastInput = null;
  matchState.lastPlayerStrike = null;
  matchState.lastDefense = null;
  matchState.lastCollision = null;
  matchState.comboCelebration = null;
  impactParticles.length = 0;
  matchState.beatTimes = [];
  matchState.barBpms = [];
  if (currentLevel === 2) {
    buildLevel2BeatTimeline(0);
    matchState.bpm = matchState.barBpms[0];
  }
  getAttackPattern(0);
  getAttackPattern(1);
}

function startTutorial() {
  ensureAudioContext();
  playBeatSound(true, false);
  tutorialState.step = 0;
  tutorialState.elapsed = 0;
  tutorialState.hits = 0;
  tutorialState.lastInput = null;
  tutorialState.completed = false;
  setGameState(GAME_STATES.TUTORIAL);
}

function finishTutorialStep() {
  if (tutorialState.step < tutorialSteps.length - 1) {
    tutorialState.step += 1;
    tutorialState.hits = 0;
  } else {
    tutorialState.completed = true;
  }
  tutorialState.lastInput = null;
}

function registerTutorialHit(lane, label) {
  if (gameState !== GAME_STATES.TUTORIAL || tutorialState.completed) {
    return;
  }

  const step = tutorialSteps[tutorialState.step];
  const sequence = [0, 1, 2, 3];
  const duelSequence = [0, 3, 0, 3];
  let correct = false;

  if (step.type === "space") {
    correct = lane === -1;
  } else if (step.type === "sequence") {
    correct = lane === sequence[tutorialState.hits % sequence.length];
  } else if (step.type === "target") {
    correct = lane === sequence[tutorialState.hits % sequence.length];
  } else if (step.type === "duel") {
    correct = lane === duelSequence[tutorialState.hits % duelSequence.length];
  }

  tutorialState.lastInput = {
    lane,
    label,
    correct,
    time: tutorialState.elapsed,
  };

  if (correct) {
    tutorialState.hits += 1;
    if (tutorialState.hits >= step.required) {
      finishTutorialStep();
    }
  }
}

function startGame() {
  startLevel(1);
}

function restartCurrentLevel(transitionLabel) {
  ensureAudioContext();
  recordGameStarted();
  resetMatch();
  previousTime = 0;
  if (currentLevel === 1) {
    playBeatSound(true, false);
  }
  setGameState(GAME_STATES.PLAYING, transitionLabel || "RESTARTING LEVEL");
}

function startLevel(level) {
  if ((level !== 1 && level !== 2) || (level === 2 && !levelProgress.level2Unlocked)) {
    return;
  }
  currentLevel = level;
  restartCurrentLevel("STARTING LEVEL");
}

function startCurrentLevel() {
  restartCurrentLevel();
}

function returnToMenu() {
  resetMatch();
  previousTime = 0;
  setGameState(GAME_STATES.READY, "MAIN MENU");
}

function getTimingWindows() {
  const beatLength = 60 / matchState.bpm;
  const timingMultiplier = getDifficultyProfile().timingMultiplier;
  return {
    perfect: Math.min(0.09 * timingMultiplier, beatLength * 0.18 * timingMultiplier),
    good: Math.min(0.18 * timingMultiplier, beatLength * 0.36 * timingMultiplier),
  };
}

function applyDamage(fighter, amount) {
  fighter.health = Math.max(0, fighter.health - amount);
}

function advanceGame(deltaSeconds) {
  if (gameState === GAME_STATES.TUTORIAL && !tutorialState.completed) {
    const previousTutorialBeat = Math.floor(tutorialState.elapsed * 80 / 60);
    tutorialState.elapsed += deltaSeconds;
    const currentTutorialBeat = Math.floor(tutorialState.elapsed * 80 / 60);
    for (let beat = previousTutorialBeat + 1; beat <= currentTutorialBeat; beat += 1) {
      playBeatSound(beat % 4 === 0, false);
    }
  }
  if (gameState !== GAME_STATES.PLAYING) {
    return;
  }

  const previousBeat = currentLevel === 2
    ? matchState.elapsed === 0
      ? -1
      : getCurrentTick(matchState.elapsed)
    : Math.floor(matchState.elapsed * matchState.bpm / 60);
  matchState.elapsed += deltaSeconds;
  const stageDuration = currentLevel === 2 ? LEVEL2_STAGE_DURATION : LEVEL1_STAGE_DURATION;
  matchState.levelStage = Math.min(4, Math.floor(matchState.elapsed / stageDuration) + 1);
  if (currentLevel === 2) {
    let nextBar = Math.max(1, Math.ceil((previousBeat + 1) / 8));
    let crossedThrough = getCurrentTick(matchState.elapsed);
    while (nextBar <= Math.floor(crossedThrough / 8)) {
      prepareLevel2Bar(nextBar);
      nextBar += 1;
      crossedThrough = getCurrentTick(matchState.elapsed);
    }
  }
  const progress = getLevelProgress();
  matchState.bpm = progress.bpm;
  matchState.levelStage = progress.stage;
  const currentBeat = currentLevel === 2
    ? getCurrentTick(matchState.elapsed)
    : Math.floor(matchState.elapsed * matchState.bpm / 60);
  for (let beatIndex = previousBeat + 1; beatIndex <= currentBeat; beatIndex += 1) {
    const { barIndex, stepInBar } = getPatternStep(beatIndex);
    const pattern = getAttackPattern(barIndex);

    if (currentLevel === 2) {
      if (stepInBar % 2 === 0) {
        playBeatSound(stepInBar === 0, false);
      } else if (pattern.steps.includes(stepInBar)) {
        playBeatSound(false, true);
      }
    } else {
      playBeatSound(stepInBar === 0, false);
    }

    if (pattern.steps.includes(stepInBar)) {
      const attackTime = getTickTime(beatIndex);
      const defense = matchState.defendedBeats.get(beatIndex);
      matchState.defendedBeats.delete(beatIndex);
      matchState.pendingAttacks.push({
        beatIndex,
        time: attackTime,
        type: pattern.type,
        hazard: pattern.hazard || null,
        lane: currentLevel === 2 ? pattern.lanes[stepInBar] : null,
        damage: pattern.damage,
        defended: Boolean(defense),
        defenseGrade: defense ? defense.grade : null,
        defenseLane: defense ? defense.lane : null,
        position: null,
        resolved: false,
      });
    }

    if (stepInBar === 0) {
      getAttackPattern(barIndex + 1);
    }

  }
  matchState.beatPosition = getBeatPositionAtTime(matchState.elapsed);

  if (
    matchState.player.health <= 0
    || matchState.opponent.health <= 0
    || matchState.elapsed >= roundDuration
  ) {
    finalizeLevel();
  }
}

function findNearestOpponentBeat(inputTime) {
  const currentBeat = getCurrentTick(inputTime);
  const firstBeat = currentLevel === 2
    ? Math.max(0, currentBeat - 8)
    : Math.max(1, currentBeat - 4);
  const lastBeat = currentBeat + (currentLevel === 2 ? 16 : 8);
  let nearest = null;

  for (let beatIndex = firstBeat; beatIndex <= lastBeat; beatIndex += 1) {
    const { barIndex, stepInBar } = getPatternStep(beatIndex);
    const pattern = getAttackPattern(barIndex);
    if (!pattern.steps.includes(stepInBar)) {
      continue;
    }

    const time = getTickTime(beatIndex);
    const offset = inputTime - time;
    if (!nearest || Math.abs(offset) < Math.abs(nearest.offset)) {
      nearest = {
        beatIndex,
        time,
        offset,
        requiredLane: currentLevel === 2 ? pattern.lanes[stepInBar] : null,
        hazard: pattern.hazard || null,
      };
    }
  }

  return nearest;
}

function registerPlayerHit(lane, label) {
  if (gameState !== GAME_STATES.PLAYING) {
    return;
  }

  matchState.performance.attempts += 1;
  matchState.lastDefense = null;
  matchState.lastPlayerStrike = null;
  const nearestBeat = findNearestOpponentBeat(matchState.elapsed);
  const timingOffset = nearestBeat ? Math.abs(nearestBeat.offset) : Infinity;
  const windows = getTimingWindows();
  const laneMatches = currentLevel !== 2
    || (nearestBeat && lane === nearestBeat.requiredLane);
  const grade = !laneMatches
    ? "MISS"
    : timingOffset <= windows.perfect
    ? "PERFECT"
    : timingOffset <= windows.good
      ? "GOOD"
      : "MISS";
  const pendingAttack = nearestBeat
    ? matchState.pendingAttacks.find((attack) => attack.beatIndex === nearestBeat.beatIndex)
    : null;
  const alreadyDefended = Boolean(
    nearestBeat
    && (matchState.defendedBeats.has(nearestBeat.beatIndex) || pendingAttack?.defended),
  );
  const successful = grade !== "MISS" && !alreadyDefended;
  if (successful) {
    playCounterSound(grade);
    spawnImpactParticles(
      width * 0.25,
      height * 0.54,
      grade === "PERFECT" ? colors.cyan : "#8dffdc",
      grade === "PERFECT" ? 14 : 9,
    );
    matchState.performance.combo += 1;
    matchState.performance.bestCombo = Math.max(
      matchState.performance.bestCombo,
      matchState.performance.combo,
    );
    if (matchState.performance.combo % 5 === 0) {
      playComboSound(matchState.performance.combo);
      matchState.comboCelebration = {
        combo: matchState.performance.combo,
        time: matchState.elapsed,
      };
      spawnImpactParticles(width * 0.25, height * 0.52, colors.cyan, 30);
    }
  } else {
    playMissSound();
    spawnImpactParticles(width * 0.25, height * 0.54, colors.pink, 8);
    matchState.performance.combo = 0;
    matchState.performance.missed += 1;
    if (
      nearestBeat
      && timingOffset <= windows.good
      && !alreadyDefended
    ) {
      matchState.missedBeatIndices.add(nearestBeat.beatIndex);
    }
  }
  const reward = successful ? PLAYER_REWARDS[grade] : null;
  const points = reward
    ? Math.round(reward.points * getDifficultyProfile().scoreMultiplier)
    : 0;
  const damage = reward ? reward.damage : 0;

  if (successful && nearestBeat) {
    matchState.performance.successful += 1;
    if (grade === "PERFECT") {
      matchState.performance.perfect += 1;
    }
    if (pendingAttack) {
      pendingAttack.defended = true;
      pendingAttack.defenseGrade = grade;
      pendingAttack.defenseLane = lane;
    } else {
      matchState.defendedBeats.set(nearestBeat.beatIndex, { grade, lane });
    }
    matchState.playerProjectiles.push({
      time: matchState.elapsed,
      lane,
      grade,
      damage,
      points,
      position: null,
      resolved: false,
    });
    matchState.lastDefense = {
      time: matchState.elapsed,
      grade,
      lane,
    };
  }
  matchState.lastInput = {
    lane,
    label,
    grade,
    successful,
    requiredLane: nearestBeat?.requiredLane ?? null,
    offsetMs: nearestBeat ? Math.round(nearestBeat.offset * 1000) : null,
    time: matchState.elapsed,
  };
  matchState.lastPlayerStrike = grade === "MISS"
    ? { lane, grade, time: matchState.elapsed, successful: false }
    : null;
}

function changeTempo(amount) {
  selectedBpm = Math.max(MIN_BPM, Math.min(MAX_BPM, selectedBpm + amount));
}

function getBeatInfo(time) {
  const previewing = gameState === GAME_STATES.READY;
  const tutorialing = gameState === GAME_STATES.TUTORIAL;
  const bpm = previewing ? selectedBpm : tutorialing ? 80 : matchState.bpm;
  const seconds = previewing ? time / 1000 : tutorialing ? tutorialState.elapsed : matchState.elapsed;
  const beatPosition = !previewing && !tutorialing && currentLevel === 2
    ? getBeatPositionAtTime(seconds)
    : seconds * bpm / 60;
  const beatIndex = Math.floor(beatPosition);
  const phase = beatPosition - beatIndex;

  return {
    bpm,
    beat: beatIndex % 4,
    phase,
    pulse: Math.pow(1 - phase, 3),
  };
}

function getNextAttackCue() {
  if (gameState !== GAME_STATES.PLAYING) {
    return null;
  }

  const currentBeat = getCurrentTick(matchState.elapsed);
  const lookahead = currentLevel === 2 ? 16 : 8;
  for (let beatIndex = currentBeat + 1; beatIndex <= currentBeat + lookahead; beatIndex += 1) {
    const { barIndex, stepInBar } = getPatternStep(beatIndex);
    const pattern = getAttackPattern(barIndex);
    if (pattern.steps.includes(stepInBar)) {
      const attackTime = getTickTime(beatIndex);
      return {
        type: pattern.type,
        hazard: pattern.hazard || null,
        lane: currentLevel === 2 ? pattern.lanes[stepInBar] : null,
        syncopated: currentLevel === 2 && stepInBar % 2 === 1,
        attackTime,
        tickIndex: beatIndex,
        beatsUntil: Math.max(0, (attackTime - matchState.elapsed) * matchState.bpm / 60),
      };
    }
  }

  return null;
}

function getFighterHitbox(x, footY, size, time, isOpponent, beatPulse) {
  const scale = size / 124;
  const bob = Math.sin(time * 0.003 + (isOpponent ? 1.8 : 0)) * 2 + beatPulse * 3;
  return {
    left: x - 38 * scale,
    right: x + 38 * scale,
    top: footY + bob - 132 * scale,
    bottom: footY + bob + 2,
  };
}

function circleIntersectsRect(x, y, radius, rect) {
  const closestX = Math.max(rect.left, Math.min(x, rect.right));
  const closestY = Math.max(rect.top, Math.min(y, rect.bottom));
  const distanceX = x - closestX;
  const distanceY = y - closestY;
  return distanceX * distanceX + distanceY * distanceY <= radius * radius;
}

function updateProjectilePosition(projectile, source, target, direction, duration) {
  const age = matchState.elapsed - projectile.time;
  const progress = Math.max(0, Math.min(age / duration, 1));
  const laneOffset = Number.isInteger(projectile.lane) && projectile.lane >= 0
    ? (projectile.lane - 1.5) * 5
    : 0;
  const startX = direction > 0 ? source.right : source.left;
  const endX = direction > 0 ? target.left : target.right;
  const startY = source.top + (source.bottom - source.top) * 0.52 + laneOffset;
  const endY = target.top + (target.bottom - target.top) * 0.52 + laneOffset;

  projectile.position = {
    x: startX + (endX - startX) * progress,
    y: startY + (endY - startY) * progress,
    startX,
    startY,
    progress,
    age,
  };
  return projectile.position;
}

function setCollisionFeedback(label, x, y, color) {
  matchState.lastCollision = {
    label,
    x,
    y,
    color,
    time: matchState.elapsed,
  };
}

function spawnImpactParticles(x, y, color, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 3.2;
    impactParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.5 + Math.random() * 3,
      life: 22 + Math.random() * 20,
      maxLife: 42,
      color,
    });
  }
  if (impactParticles.length > 180) {
    impactParticles.splice(0, impactParticles.length - 180);
  }
}

function drawImpactParticles(delta) {
  for (let index = impactParticles.length - 1; index >= 0; index -= 1) {
    const particle = impactParticles[index];
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vx *= Math.pow(0.96, delta);
    particle.vy *= Math.pow(0.96, delta);
    particle.life -= delta;
    if (particle.life <= 0) {
      impactParticles.splice(index, 1);
      continue;
    }

    const fade = particle.life / particle.maxLife;
    context.save();
    context.globalAlpha = fade;
    context.fillStyle = particle.color;
    context.shadowColor = particle.color;
    context.shadowBlur = 8 * fade;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size * (0.55 + fade * 0.45), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function drawComboCelebration() {
  const celebration = matchState.comboCelebration;
  if (!celebration) {
    return;
  }

  const age = matchState.elapsed - celebration.time;
  const duration = 1.2;
  if (age < 0 || age > duration) {
    return;
  }

  const progress = age / duration;
  const x = width * 0.25;
  const y = height * 0.52 - progress * 24;
  const color = celebration.combo >= 15 ? colors.pink : colors.cyan;
  context.save();
  context.globalAlpha = 1 - progress;
  context.strokeStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 16;
  context.lineWidth = 2.5;
  for (let ring = 0; ring < 2; ring += 1) {
    const radius = 22 + progress * 68 + ring * 14;
    context.beginPath();
    context.arc(x, y + progress * 24, radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.white;
  context.font = `900 ${Math.max(14, 24 - progress * 7)}px system-ui, sans-serif`;
  context.fillText(`${celebration.combo} HIT COMBO!`, x, y - 28);
  context.restore();
}

function processBattleCollisions(playerHitbox, opponentHitbox) {
  if (gameState !== GAME_STATES.PLAYING) {
    return;
  }

  const activePlayerProjectiles = [];
  for (const projectile of matchState.playerProjectiles) {
    const position = updateProjectilePosition(
      projectile,
      playerHitbox,
      opponentHitbox,
      1,
      0.24,
    );
    const hit = circleIntersectsRect(position.x, position.y, 7, opponentHitbox);

    if (hit) {
      applyDamage(matchState.opponent, projectile.damage);
      matchState.player.score += projectile.points;
      spawnImpactParticles(
        position.x,
        position.y,
        projectile.grade === "PERFECT" ? colors.cyan : "#8dffdc",
        projectile.grade === "PERFECT" ? 18 : 12,
      );
      setCollisionFeedback(
        projectile.grade === "PERFECT" ? "PERFECT HIT" : "COUNTER HIT",
        position.x,
        position.y,
        colors.cyan,
      );
      projectile.resolved = true;
    } else if (position.age >= 0.24) {
      setCollisionFeedback("WHIFF", position.x, position.y, colors.muted);
      projectile.resolved = true;
    } else {
      activePlayerProjectiles.push(projectile);
    }
  }
  matchState.playerProjectiles = activePlayerProjectiles;

  const activeOpponentAttacks = [];
  for (const attack of matchState.pendingAttacks) {
    const attackDuration = 0.28 / getDifficultyProfile().tempoMultiplier;
    const position = updateProjectilePosition(
      attack,
      opponentHitbox,
      playerHitbox,
      -1,
      attackDuration,
    );
    const hit = circleIntersectsRect(position.x, position.y, attack.type === "CHARGED" ? 8 : 6, playerHitbox);

    if (hit) {
      if (attack.defended) {
        spawnImpactParticles(position.x, position.y, colors.cyan, 14);
        matchState.lastDefense = {
          time: matchState.elapsed,
          grade: attack.defenseGrade || "GOOD",
          lane: attack.defenseLane,
        };
        setCollisionFeedback("BLOCKED", position.x, position.y, colors.cyan);
      } else {
        applyDamage(matchState.player, attack.damage);
        matchState.opponent.score += 75;
        spawnImpactParticles(position.x, position.y, colors.pink, 18);
        const alreadyCountedAsMiss = matchState.missedBeatIndices.has(attack.beatIndex);
        if (!alreadyCountedAsMiss) {
          matchState.performance.missed += 1;
          playMissSound();
        }
        matchState.performance.combo = 0;
        setCollisionFeedback("PLAYER HIT", position.x, position.y, colors.pink);
      }
      matchState.missedBeatIndices.delete(attack.beatIndex);
      attack.resolved = true;
    } else if (position.age >= attackDuration) {
      setCollisionFeedback("WHIFF", position.x, position.y, colors.muted);
      attack.resolved = true;
    } else {
      activeOpponentAttacks.push(attack);
    }
  }
  matchState.pendingAttacks = activeOpponentAttacks;

  if (
    matchState.player.health <= 0
    || matchState.opponent.health <= 0
    || matchState.elapsed >= roundDuration
  ) {
    finalizeLevel();
  }
}

function drawAttackCue(cue, footY, fighterSize, beatPulse) {
  if (!cue) {
    return;
  }

  const x = width * 0.75;
  const tagY = footY - fighterSize - 35;
  const cueY = tagY - 26;
  const warningLead = currentLevel === 2 ? getLevel2HazardLeadBeats() : 2.5;
  const urgency = Math.max(0, Math.min(1, 1 - cue.beatsUntil / warningLead));
  const pulse = 0.58 + urgency * 0.3 + beatPulse * 0.12;
  const beatsUntil = Math.ceil(cue.beatsUntil);
  const laneNames = ["A / LEFT", "S / DOWN", "W / UP", "D / RIGHT"];
  const laneWarning = currentLevel === 2 && Number.isInteger(cue.lane)
    ? `  ·  ${laneNames[cue.lane]}`
    : "";
  const timingWarning = cue.syncopated ? "  ·  AND" : "";
  const label = `${cue.type}${timingWarning}${laneWarning}  ·  ${beatsUntil}`;
  const cueWidth = currentLevel === 2 ? 160 : 108;

  context.save();
  context.globalAlpha = pulse;
  context.shadowColor = cue.hazard ? "#ffb36b" : colors.pink;
  context.shadowBlur = 8 + urgency * 12;
  context.fillStyle = "rgba(45, 12, 42, 0.9)";
  context.strokeStyle = cue.hazard ? "#ffb36b" : colors.pink;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(x - cueWidth / 2, cueY - 9, cueWidth, 18, 5);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;
  context.fillStyle = "#ffe4fa";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "700 7px system-ui, sans-serif";
  context.letterSpacing = "0.5px";
  context.fillText(label, x, cueY);
  context.restore();
}

function drawLevel2Hazards(cue) {
  if (gameState !== GAME_STATES.PLAYING || currentLevel !== 2 || !cue?.hazard) {
    return;
  }

  const centerX = width / 2;
  const centerY = height * 0.565;
  const laneX = width * (0.27 + (cue.lane || 0) * 0.153);
  const beatPosition = getBeatPositionAtTime(matchState.elapsed) * 2;
  const subdivisionPhase = beatPosition - Math.floor(beatPosition);
  const rhythmicPulse = (1 + Math.cos(subdivisionPhase * Math.PI * 2)) / 2;
  const secondsToAttack = Math.max(0, cue.attackTime - matchState.elapsed);
  const difficultyShift = getLevel2DifficultyShift();
  const hazardSpeed = 1 + (matchState.levelStage - 1) * 0.14 + difficultyShift * 0.1;
  const leadIn = getLevel2HazardLeadBeats() * 60 / matchState.bpm;
  const approach = Math.max(0, Math.min(1, 1 - secondsToAttack / leadIn));
  const easedApproach = approach * approach * (3 - 2 * approach);
  const motionProgress = Math.pow(easedApproach, 1 / hazardSpeed);
  const urgency = 0.28 + approach * 0.52 + rhythmicPulse * 0.2;
  const hazardColor = cue.hazard === "pulse"
    ? colors.pink
    : cue.hazard === "cross"
      ? colors.violet
      : "#ffb36b";
  const glowRadius = 46 + approach * 54;
  const glow = context.createRadialGradient(laneX, centerY, 2, laneX, centerY, glowRadius);
  glow.addColorStop(0, `${hazardColor}55`);
  glow.addColorStop(0.45, `${hazardColor}24`);
  glow.addColorStop(1, `${hazardColor}00`);

  context.save();
  context.globalAlpha = 0.28 + approach * 0.46;
  context.fillStyle = glow;
  context.fillRect(laneX - glowRadius, centerY - glowRadius, glowRadius * 2, glowRadius * 2);
  context.strokeStyle = hazardColor;
  context.fillStyle = `${hazardColor}22`;
  context.shadowColor = hazardColor;
  context.shadowBlur = 16 + approach * 24 + rhythmicPulse * 8;
  context.lineCap = "round";
  context.lineJoin = "round";

  if (cue.hazard === "sweep") {
    const sweepX = width * 0.78 + (laneX - width * 0.78) * motionProgress;
    const beamHalfWidth = 18 + motionProgress * 12;
    context.lineWidth = 7 + rhythmicPulse * 3;
    context.beginPath();
    context.moveTo(sweepX - beamHalfWidth, centerY + 36);
    context.lineTo(sweepX + beamHalfWidth, centerY - 36);
    context.stroke();
    context.globalAlpha *= 0.55;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(sweepX - beamHalfWidth * 1.8, centerY + 40);
    context.lineTo(sweepX + beamHalfWidth * 1.8, centerY - 40);
    context.stroke();
  } else if (cue.hazard === "pulse") {
    const radius = 16 + motionProgress * 76 + rhythmicPulse * 8;
    context.lineWidth = 3 + rhythmicPulse * 2;
    context.beginPath();
    context.arc(laneX, centerY, radius, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha *= 0.68;
    context.beginPath();
    context.arc(laneX, centerY, radius * 0.66, 0, Math.PI * 2);
    context.stroke();
  } else {
    const extent = 24 + motionProgress * 34;
    const angle = motionProgress * Math.PI / 4 + subdivisionPhase * 0.12;
    context.lineWidth = 5 + rhythmicPulse * 2;
    context.beginPath();
    context.moveTo(laneX - Math.cos(angle) * extent, centerY - Math.sin(angle) * extent);
    context.lineTo(laneX + Math.cos(angle) * extent, centerY + Math.sin(angle) * extent);
    context.moveTo(laneX + Math.sin(angle) * extent, centerY - Math.cos(angle) * extent);
    context.lineTo(laneX - Math.sin(angle) * extent, centerY + Math.cos(angle) * extent);
    context.stroke();
  }

  for (let spark = 0; spark < 4; spark += 1) {
    const angle = subdivisionPhase * Math.PI * 2 + spark * Math.PI / 2;
    const orbit = 18 + approach * 22;
    context.globalAlpha = 0.35 + rhythmicPulse * 0.55;
    context.beginPath();
    context.arc(
      laneX + Math.cos(angle) * orbit,
      centerY + Math.sin(angle) * orbit * 0.58,
      1.5 + rhythmicPulse * 1.5,
      0,
      Math.PI * 2,
    );
    context.fill();
  }

  const signalY = centerY + 62;
  const laneName = ["A", "S", "W", "D"][cue.lane] || "!";
  context.globalAlpha = 0.65 + urgency * 0.35;
  context.fillStyle = "rgba(20, 13, 26, 0.94)";
  context.strokeStyle = hazardColor;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(laneX - 42, signalY - 10, 84, 20, 5);
  context.fill();
  context.stroke();
  context.fillStyle = colors.white;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "800 7px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText(
    `${cue.syncopated ? "OFFBEAT" : "INCOMING"}  ·  ${laneName}`,
    laneX,
    signalY,
  );
  context.restore();
}

function drawOpponentStrike() {
  if (gameState !== GAME_STATES.PLAYING) {
    return;
  }

  for (const attack of matchState.pendingAttacks) {
    if (!attack.position) {
      continue;
    }

    const position = attack.position;
    const strikeColor = attack.defended
      ? colors.cyan
      : attack.hazard
        ? "#ffb36b"
        : colors.pink;
    context.save();
    context.globalAlpha = 1 - position.progress * 0.25;
    context.strokeStyle = strikeColor;
    context.lineWidth = attack.type === "RUSH" ? 3 : 5;
    context.lineCap = "round";
    context.shadowColor = strikeColor;
    context.shadowBlur = 18;
    context.beginPath();
    context.moveTo(position.startX, position.startY);
    context.lineTo(position.x, position.y);
    context.stroke();
    context.fillStyle = "#fff1fb";
    context.beginPath();
    context.arc(position.x, position.y, attack.type === "CHARGED" ? 7 : 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function drawPlayerStrike(playerHitbox) {
  if (gameState !== GAME_STATES.PLAYING) {
    return;
  }

  const laneColors = [colors.cyan, "#8dffdc", colors.violet, colors.pink];
  for (const projectile of matchState.playerProjectiles) {
    if (!projectile.position) {
      continue;
    }

    const position = projectile.position;
    const strikeColor = projectile.lane < 0 ? colors.cyan : laneColors[projectile.lane];
    context.save();
    context.globalAlpha = 1 - position.progress * 0.35;
    context.strokeStyle = strikeColor;
    context.lineWidth = projectile.grade === "PERFECT" ? 5 : 3;
    context.lineCap = "round";
    context.shadowColor = strikeColor;
    context.shadowBlur = 18;
    context.beginPath();
    context.moveTo(position.startX, position.startY);
    context.lineTo(position.x, position.y);
    context.stroke();
    context.fillStyle = colors.white;
    context.beginPath();
    context.arc(position.x, position.y, projectile.grade === "PERFECT" ? 6 : 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  const miss = matchState.lastPlayerStrike;
  if (!miss || miss.grade !== "MISS") {
    return;
  }
  const age = matchState.elapsed - miss.time;
  if (age < 0 || age > 0.24) {
    return;
  }
  const centerX = (playerHitbox.left + playerHitbox.right) / 2;
  const centerY = playerHitbox.top + (playerHitbox.bottom - playerHitbox.top) * 0.52;
  context.save();
  context.globalAlpha = 1 - age / 0.24;
  context.strokeStyle = colors.pink;
  context.lineWidth = 3;
  context.shadowColor = colors.pink;
  context.shadowBlur = 12;
  context.beginPath();
  context.moveTo(centerX - 6, centerY - 6);
  context.lineTo(centerX + 6, centerY + 6);
  context.moveTo(centerX + 6, centerY - 6);
  context.lineTo(centerX - 6, centerY + 6);
  context.stroke();
  context.restore();
}

function drawPlayerDefense(playerHitbox) {
  if (gameState !== GAME_STATES.PLAYING || !matchState.lastDefense) {
    return;
  }

  const age = matchState.elapsed - matchState.lastDefense.time;
  const duration = 0.42;
  if (age < 0 || age > duration) {
    return;
  }

  const progress = age / duration;
  const centerX = (playerHitbox.left + playerHitbox.right) / 2;
  const centerY = playerHitbox.top + (playerHitbox.bottom - playerHitbox.top) * 0.52;
  const radius = (playerHitbox.right - playerHitbox.left) * (0.42 + progress * 0.18);
  const shieldColor = matchState.lastDefense.grade === "PERFECT" ? colors.cyan : "#8dffdc";

  context.save();
  context.globalAlpha = 1 - progress;
  context.fillStyle = matchState.lastDefense.grade === "PERFECT"
    ? "rgba(86, 246, 255, 0.14)"
    : "rgba(141, 255, 220, 0.12)";
  context.strokeStyle = shieldColor;
  context.lineWidth = 2.5;
  context.shadowColor = shieldColor;
  context.shadowBlur = 20;
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.lineWidth = 1;
  context.beginPath();
  context.arc(centerX, centerY, radius * 0.72, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawCollisionFeedback() {
  const collision = matchState.lastCollision;
  if (!collision) {
    return;
  }

  const age = matchState.elapsed - collision.time;
  const duration = 0.55;
  if (age < 0 || age > duration) {
    return;
  }

  const progress = age / duration;
  context.save();
  context.globalAlpha = 1 - progress;
  context.strokeStyle = collision.color;
  context.lineWidth = 2;
  context.shadowColor = collision.color;
  context.shadowBlur = 16;
  context.beginPath();
  context.arc(collision.x, collision.y, 7 + progress * 24, 0, Math.PI * 2);
  context.stroke();
  context.textAlign = "center";
  context.textBaseline = "bottom";
  context.fillStyle = colors.white;
  context.font = "800 9px system-ui, sans-serif";
  context.fillText(collision.label, collision.x, collision.y - 10 - progress * 8);
  context.restore();
}

function drawHitboxDebug(hitbox, color, label) {
  if (!showHitboxes) {
    return;
  }

  context.save();
  context.fillStyle = `${color}14`;
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.setLineDash([4, 3]);
  context.fillRect(hitbox.left, hitbox.top, hitbox.right - hitbox.left, hitbox.bottom - hitbox.top);
  context.strokeRect(hitbox.left, hitbox.top, hitbox.right - hitbox.left, hitbox.bottom - hitbox.top);
  context.setLineDash([]);
  context.textAlign = "center";
  context.textBaseline = "bottom";
  context.fillStyle = color;
  context.font = "700 7px system-ui, sans-serif";
  context.fillText(label, (hitbox.left + hitbox.right) / 2, hitbox.top - 3);
  context.restore();
}

function drawRhythmLanes() {
  if (gameState === GAME_STATES.READY) {
    return;
  }

  const laneLabels = ["A / LEFT", "S / DOWN", "W / UP", "D / RIGHT"];
  const laneColors = [colors.cyan, "#8dffdc", colors.violet, colors.pink];
  const tileWidth = Math.min(64, width * 0.16);
  const tileHeight = 28;
  const gap = Math.min(10, width * 0.024);
  const totalWidth = tileWidth * laneLabels.length + gap * (laneLabels.length - 1);
  const startX = (width - totalWidth) / 2;
  const centerY = height * 0.84;
  const lastInput = matchState.lastInput;
  const inputAge = lastInput ? matchState.elapsed - lastInput.time : Infinity;
  const attackCue = currentLevel === 2 ? getNextAttackCue() : null;
  const beatPhase = matchState.beatPosition % 1;
  const beatGlow = Math.pow(1 - beatPhase, 3);

  laneLabels.forEach((label, lane) => {
    const x = startX + lane * (tileWidth + gap);
    const active = lastInput?.lane === lane && inputAge < 0.45;
    const target = attackCue?.lane === lane;
    const fade = active ? Math.max(0, 1 - inputAge / 0.45) : 0;
    const laneText = active
      ? lastInput.successful
        ? "PARRY"
        : lastInput.grade === "MISS"
          ? "MISS"
          : "USED"
      : target
        ? `HIT ${label.split(" / ")[0]}`
      : label;

    context.save();
    context.shadowColor = target ? "#ffb36b" : laneColors[lane];
    context.shadowBlur = Math.max(
      fade * 18,
      target ? 14 + beatGlow * 18 : active ? 5 : 0,
    );
    context.fillStyle = active
      ? `rgba(20, 52, 75, ${0.72 + fade * 0.2})`
      : target
        ? `rgba(80, 43, 20, ${0.72 + beatGlow * 0.22})`
      : "rgba(10, 15, 32, 0.78)";
    context.strokeStyle = active ? laneColors[lane] : target ? "#ffb36b" : "rgba(148, 165, 197, 0.3)";
    context.lineWidth = active || target ? 1.5 : 1;
    context.beginPath();
    context.roundRect(x, centerY - tileHeight / 2, tileWidth, tileHeight, 5);
    context.fill();
    context.stroke();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = active || target ? colors.white : colors.muted;
    context.font = "700 7px system-ui, sans-serif";
    context.fillText(laneText, x + tileWidth / 2, centerY);
    context.restore();

    if (active) {
      context.save();
      context.globalAlpha = fade;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = lastInput.grade === "PERFECT"
        ? colors.cyan
        : lastInput.grade === "GOOD"
          ? "#8dffdc"
          : colors.pink;
      context.font = "800 7px system-ui, sans-serif";
      const offset = lastInput.offsetMs === null
        ? ""
        : `${lastInput.offsetMs > 0 ? "+" : ""}${lastInput.offsetMs}ms`;
      const requiredKey = Number.isInteger(lastInput.requiredLane)
        ? `  ·  USE ${laneLabels[lastInput.requiredLane].split(" / ")[0]}`
        : "";
      context.fillText(
        `${lastInput.grade} ${offset}${requiredKey}`,
        x + tileWidth / 2,
        centerY - 21,
      );
      context.restore();
    }
  });

  if (lastInput?.lane === -1 && inputAge < 0.45) {
    context.save();
    context.globalAlpha = Math.max(0, 1 - inputAge / 0.45);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = lastInput.grade === "MISS" ? colors.pink : colors.cyan;
    context.font = "800 9px system-ui, sans-serif";
    const offset = lastInput.offsetMs === null
      ? ""
      : `${lastInput.offsetMs > 0 ? "+" : ""}${lastInput.offsetMs}ms`;
    context.fillText(`SPACE  ${lastInput.grade}  ${offset}`, width / 2, centerY - 23);
    context.restore();
  }
}

function drawButton(label, centerX, centerY, buttonWidth, buttonHeight, action, secondary) {
  const left = centerX - buttonWidth / 2;
  const top = centerY - buttonHeight / 2;
  const hovered = pointerPosition.x >= left
    && pointerPosition.x <= left + buttonWidth
    && pointerPosition.y >= top
    && pointerPosition.y <= top + buttonHeight;

  context.save();
  context.shadowColor = secondary ? colors.violet : colors.cyan;
  context.shadowBlur = hovered ? 24 : 14;
  context.fillStyle = secondary
    ? "rgba(25, 23, 50, 0.96)"
    : hovered
      ? "rgba(29, 90, 112, 0.98)"
      : "rgba(15, 54, 75, 0.96)";
  context.strokeStyle = secondary ? colors.violet : colors.cyan;
  context.lineWidth = hovered ? 2 : 1.5;
  context.beginPath();
  context.roundRect(left, top, buttonWidth, buttonHeight, 8);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.white;
  context.font = "800 12px system-ui, sans-serif";
  context.letterSpacing = "2px";
  context.fillText(label, centerX, centerY + 1);
  context.letterSpacing = "0px";
  context.restore();

  uiButtons.push({
    left,
    top,
    right: left + buttonWidth,
    bottom: top + buttonHeight,
    action: () => {
      playButtonSound();
      action();
    },
  });
}

function drawBeatIndicator(centerX, y, beatInfo, compact) {
  context.save();
  if (compact) {
    for (let beat = 0; beat < 4; beat += 1) {
      const active = beat === beatInfo.beat;
      const beatColor = beat === 0 ? colors.pink : colors.cyan;
      context.beginPath();
      context.fillStyle = active ? beatColor : "rgba(148, 165, 197, 0.3)";
      context.shadowColor = beatColor;
      context.shadowBlur = active ? 8 + beatInfo.pulse * 14 : 0;
      context.arc(centerX - 18 + beat * 12, y, active ? 3 + beatInfo.pulse : 2, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    return;
  }

  context.textBaseline = "middle";
  context.textAlign = "right";
  context.fillStyle = colors.muted;
  context.font = "700 8px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText("BEAT", centerX - 43, y);

  for (let beat = 0; beat < 4; beat += 1) {
    const active = beat === beatInfo.beat;
    const radius = active ? 4 + beatInfo.pulse * 2 : 3;
    const beatColor = beat === 0 ? colors.pink : colors.cyan;
    context.beginPath();
    context.fillStyle = active ? beatColor : "rgba(148, 165, 197, 0.3)";
    context.shadowColor = beatColor;
    context.shadowBlur = active ? 8 + beatInfo.pulse * 14 : 0;
    context.arc(centerX - 21 + beat * 14, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  context.shadowBlur = 0;
  context.textAlign = "left";
  context.fillStyle = colors.muted;
  context.font = "600 8px system-ui, sans-serif";
  context.letterSpacing = "0px";
  context.fillText(`${String(beatInfo.beat + 1).padStart(2, "0")} / 04`, centerX + 43, y);
  context.restore();
}

function drawTempoSelector(beatInfo) {
  const centerX = width / 2;
  const centerY = height * 0.55;
  const compact = width < 520;
  const panelWidth = compact ? 64 : Math.min(210, width * 0.7);
  const panelHeight = compact ? 52 : 46;

  context.save();
  context.fillStyle = "rgba(10, 15, 32, 0.84)";
  context.strokeStyle = "rgba(86, 246, 255, 0.38)";
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(centerX - panelWidth / 2, centerY - panelHeight / 2, panelWidth, panelHeight, 8);
  context.fill();
  context.stroke();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.muted;
  context.font = "700 7px system-ui, sans-serif";
  context.letterSpacing = "2px";
  context.fillText(compact ? "BPM" : "TEMPO", centerX, centerY - (compact ? 12 : 9));
  context.fillStyle = colors.white;
  context.font = `800 ${compact ? 11 : 14}px ui-monospace, SFMono-Regular, Consolas, monospace`;
  context.letterSpacing = "1px";
  context.fillText(compact ? String(selectedBpm) : `${selectedBpm} BPM`, centerX, centerY + (compact ? 1 : 9));
  context.restore();

  if (compact) {
    drawButton("-", centerX - 15, centerY + 17, 20, 18, () => changeTempo(-BPM_STEP), true);
    drawButton("+", centerX + 15, centerY + 17, 20, 18, () => changeTempo(BPM_STEP), true);
  } else {
    drawButton("-", centerX - 73, centerY, 32, 30, () => changeTempo(-BPM_STEP), true);
    drawButton("+", centerX + 73, centerY, 32, 30, () => changeTempo(BPM_STEP), true);
  }
  drawBeatIndicator(centerX, centerY + 39, beatInfo, compact);
}

function drawGameBanner(beatInfo) {
  const centerX = width / 2;
  const titleY = height * (height < 600 ? 0.34 : 0.31);
  const remaining = Math.max(0, Math.ceil(roundDuration - matchState.elapsed));
  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, "0");
  const performanceRate = getPlayerPerformanceRate();
  const adaptiveLabel = matchState.performance.attempts >= 6
    ? performanceRate >= 0.75
      ? "CHALLENGE UP"
      : performanceRate < 0.45
        ? "SUPPORT MODE"
        : "STEADY MODE"
    : "LEARNING";

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.cyan;
  context.font = `${width < 520 ? 8 : 10}px system-ui, sans-serif`;
  context.letterSpacing = width < 520 ? "1px" : "2px";
  context.fillText(
    `LEVEL ${currentLevel}  ·  ${getDifficultyProfile().label}  ·  STAGE ${matchState.levelStage}/4  ·  ${minutes}:${seconds}  ·  ${beatInfo.bpm} BPM`,
    centerX,
    titleY - 38,
  );
  context.letterSpacing = "0px";

  const titleGradient = context.createLinearGradient(centerX - 160, 0, centerX + 160, 0);
  titleGradient.addColorStop(0, colors.cyan);
  titleGradient.addColorStop(0.5, colors.white);
  titleGradient.addColorStop(1, colors.pink);
  context.fillStyle = titleGradient;
  context.shadowColor = colors.violet;
  context.shadowBlur = 18;
  context.font = `900 ${Math.min(width < 520 ? 32 : 44, width * 0.085)}px system-ui, sans-serif`;
  context.fillText("DUEL IN PROGRESS", centerX, titleY);
  context.shadowBlur = 0;

  context.fillStyle = colors.muted;
  context.font = "11px system-ui, sans-serif";
  context.fillText(
    `A/S/W/D OR ARROWS  ·  ${adaptiveLabel}  ·  ${matchState.performance.successful}/${matchState.performance.attempts} HITS`,
    centerX,
    titleY + 34,
  );

  drawBeatIndicator(centerX, titleY + 59, beatInfo, width < 520);
}

function drawLevelVictoryAnimation(time) {
  const result = matchState.levelResult;
  if (!result) {
    return;
  }

  const centerX = width / 2;
  const centerY = height / 2;
  const age = Math.max(0, (time - result.completedAt) / 1000);
  const burst = Math.min(1, age / 1.4);
  const maxRadius = Math.max(width, height) * 0.62;

  context.save();
  if (age < 1.8) {
    context.globalAlpha = (1 - age / 1.8) * 0.38;
    context.strokeStyle = colors.cyan;
    context.shadowColor = colors.cyan;
    context.shadowBlur = 18;
    context.lineWidth = 2;
    for (let ray = 0; ray < 20; ray += 1) {
      const angle = ray * Math.PI * 2 / 20;
      const innerRadius = 26 + burst * 24;
      const outerRadius = innerRadius + burst * maxRadius * (0.32 + (ray % 4) * 0.09);
      context.beginPath();
      context.moveTo(
        centerX + Math.cos(angle) * innerRadius,
        centerY + Math.sin(angle) * innerRadius,
      );
      context.lineTo(
        centerX + Math.cos(angle) * outerRadius,
        centerY + Math.sin(angle) * outerRadius,
      );
      context.stroke();
    }

    for (let ring = 0; ring < 2; ring += 1) {
      const ringAge = Math.max(0, age - ring * 0.16);
      const radius = 24 + Math.min(1, ringAge / 1.35) * maxRadius * 0.48;
      context.globalAlpha = Math.max(0, 1 - ringAge / 1.35) * 0.5;
      context.lineWidth = 2 + (1 - Math.min(1, ringAge / 1.35)) * 3;
      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      context.stroke();
    }
  }

  for (let spark = 0; spark < 28; spark += 1) {
    const phase = (age * 0.3 + spark / 28) % 1;
    const angle = spark * 2.399 + age * 0.18;
    const radius = 42 + phase * maxRadius * 0.62;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius * 0.72;
    const twinkle = 0.55 + (Math.sin(time * 0.006 + spark * 1.7) + 1) * 0.22;
    context.globalAlpha = (1 - phase) * twinkle * 0.72;
    context.fillStyle = spark % 3 === 0 ? colors.white : spark % 2 === 0 ? colors.cyan : colors.violet;
    context.shadowColor = context.fillStyle;
    context.shadowBlur = 8;
    context.beginPath();
    context.arc(x, y, 1.5 + twinkle * 1.8, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawLevelCompleteOverlay(time) {
  const result = matchState.levelResult;
  if (!result) {
    return;
  }

  context.fillStyle = "rgba(5, 7, 18, 0.78)";
  context.fillRect(0, 0, width, height);
  if (result.victory) {
    drawLevelVictoryAnimation(time);
  }

  const compact = width < 520;
  const panelWidth = Math.min(compact ? 390 : 520, width * 0.88);
  const panelHeight = currentLevel === 2
    ? compact ? 370 : 350
    : compact ? 330 : 310;
  const panelX = (width - panelWidth) / 2;
  const panelY = (height - panelHeight) / 2;
  const centerX = width / 2;

  context.save();
  context.shadowColor = colors.cyan;
  context.shadowBlur = 30;
  context.fillStyle = "rgba(12, 16, 36, 0.98)";
  context.strokeStyle = "rgba(86, 246, 255, 0.72)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.roundRect(panelX, panelY, panelWidth, panelHeight, 14);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;
  context.textAlign = "center";
  context.textBaseline = "middle";

  const ratingColor = result.rating === "S"
    ? colors.cyan
    : result.rating === "A"
      ? "#8dffdc"
      : result.rating === "B"
        ? colors.violet
        : colors.pink;
  context.fillStyle = ratingColor;
  context.font = "700 9px system-ui, sans-serif";
  context.letterSpacing = "3px";
  context.fillText(
    currentLevel === 2
      ? `LEVEL 2  ·  ${DIFFICULTY_PROFILES[result.difficulty].label}  ·  RHYTHM MASTERED`
      : `LEVEL 1  ·  ${DIFFICULTY_PROFILES[result.difficulty].label}  ·  STAGE 4 COMPLETE`,
    centerX,
    panelY + 32,
  );
  context.letterSpacing = "0px";
  context.fillStyle = colors.white;
  context.font = `900 ${compact ? 24 : 30}px system-ui, sans-serif`;
  context.fillText("VICTORY!", centerX, panelY + 72);

  context.fillStyle = ratingColor;
  context.shadowColor = ratingColor;
  context.shadowBlur = 18;
  context.font = "900 54px ui-monospace, SFMono-Regular, Consolas, monospace";
  context.fillText(result.rating, centerX, panelY + 128);
  context.shadowBlur = 0;
  context.fillStyle = colors.muted;
  context.font = "700 8px system-ui, sans-serif";
  context.fillText("PERFORMANCE RATING", centerX, panelY + 160);

  const summaryY = panelY + 195;
  const summary = [
    ["FINAL SCORE", String(result.score).padStart(5, "0")],
    ["ACCURACY", `${result.accuracy}%`],
    ["PERFECT HITS", String(result.perfect)],
  ];
  const columnWidth = panelWidth / 3;
  summary.forEach(([label, value], index) => {
    const x = panelX + columnWidth * (index + 0.5);
    context.fillStyle = colors.white;
    context.font = "800 13px ui-monospace, SFMono-Regular, Consolas, monospace";
    context.fillText(value, x, summaryY);
    context.fillStyle = colors.muted;
    context.font = "700 7px system-ui, sans-serif";
    context.fillText(label, x, summaryY + 20);
  });

  if (currentLevel === 2 && result.scoreBonus) {
    const { accuracy, perfect, health, clear } = result.scoreBonus;
    context.fillStyle = colors.muted;
    context.font = "700 7px system-ui, sans-serif";
    context.fillText(
      `BASE ${result.baseScore}  +  ACC ${accuracy}  +  PERFECT ${perfect}  +  HP ${health}  +  CLEAR ${clear}`,
      centerX,
      panelY + 242,
    );
    context.fillStyle = colors.cyan;
    context.font = "700 8px system-ui, sans-serif";
    context.fillText(
      levelProgress.level2Complete ? "LEVEL 2 COMPLETE  ·  PROGRESSION SAVED" : "LEVEL 2 CLEARED",
      centerX,
      panelY + 263,
    );
  }

  drawButton(
    currentLevel === 2 ? "REPLAY LEVEL 2" : "PLAY AGAIN",
    centerX - (compact ? 80 : 105),
    panelY + panelHeight - 48,
    compact ? 150 : 190,
    38,
    startCurrentLevel,
    false,
  );
  drawButton(
    currentLevel === 1 && levelProgress.level2Unlocked ? "PLAY LEVEL 2" : "MAIN MENU",
    centerX + (compact ? 80 : 105),
    panelY + panelHeight - 48,
    compact ? 150 : 190,
    38,
    currentLevel === 1 && levelProgress.level2Unlocked
      ? () => startLevel(2)
      : returnToMenu,
    true,
  );
  context.restore();
}

function drawGameOverlay(time) {
  const isPaused = gameState === GAME_STATES.PAUSED;
  const isGameOver = gameState === GAME_STATES.GAME_OVER;
  const compact = width < 520;
  const transitionProgress = isPaused ? getStateTransitionProgress(time) : 1;
  const panelScale = isPaused ? 0.96 + transitionProgress * 0.04 : 1;

  context.save();
  context.globalAlpha = isPaused ? transitionProgress : 1;
  context.fillStyle = "rgba(5, 7, 18, 0.74)";
  context.fillRect(0, 0, width, height);
  context.restore();

  const panelWidth = isGameOver
    ? Math.min(440, width * 0.9)
    : Math.min(350, width * 0.88);
  const panelHeight = isGameOver
    ? Math.min(compact ? 340 : 360, height - 24)
    : 246;
  const panelX = (width - panelWidth) / 2;
  const panelY = (height - panelHeight) / 2;

  context.save();
  context.globalAlpha = transitionProgress;
  if (isPaused) {
    context.translate(width / 2, height / 2);
    context.scale(panelScale, panelScale);
    context.translate(-width / 2, -height / 2);
  }
  context.shadowColor = isGameOver ? colors.pink : colors.violet;
  context.shadowBlur = 28;
  context.fillStyle = "rgba(12, 16, 36, 0.97)";
  context.strokeStyle = isGameOver ? `${colors.pink}a8` : `${colors.violet}a8`;
  context.lineWidth = 1.5;
  context.beginPath();
  context.roundRect(panelX, panelY, panelWidth, panelHeight, 14);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  const centerX = width / 2;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = isGameOver ? colors.pink : colors.violet;
  context.font = "900 27px system-ui, sans-serif";
  context.letterSpacing = "3px";
  context.fillText(
    isGameOver ? "GAME OVER" : "PAUSED",
    centerX,
    panelY + 42,
  );
  context.letterSpacing = "0px";

  if (isGameOver) {
    const result = matchState.levelResult;
    const winner = result.victory ? "PLAYER WINS" : "OPPONENT WINS";
    context.fillStyle = colors.pink;
    context.font = "800 11px system-ui, sans-serif";
    context.fillText(
      `${winner}  ·  LEVEL ${currentLevel}  ·  ${getDifficultyProfile().label}`,
      centerX,
      panelY + 78,
    );
    const stats = [
      { label: "FINAL SCORE", value: String(result.score), color: colors.cyan },
      { label: "ACCURACY", value: `${getTrackedAccuracy()}%`, color: colors.violet },
      { label: "BEST COMBO", value: `x${matchState.performance.bestCombo}`, color: colors.pink },
    ];
    const statGap = 8;
    const statX = panelX + 12;
    const statY = panelY + 111;
    const statWidth = (panelWidth - 24 - statGap * 2) / stats.length;
    const statHeight = 72;
    stats.forEach((stat, index) => {
      const x = statX + index * (statWidth + statGap);
      context.fillStyle = "rgba(255, 255, 255, 0.045)";
      context.strokeStyle = `${stat.color}75`;
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(x, statY, statWidth, statHeight, 8);
      context.fill();
      context.stroke();
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = colors.muted;
      context.font = "700 7px system-ui, sans-serif";
      context.fillText(stat.label, x + statWidth / 2, statY + 21);
      context.fillStyle = stat.color;
      context.shadowColor = stat.color;
      context.shadowBlur = 9;
      const valueFontSize = Math.min(18, statWidth / Math.max(stat.value.length * 0.62, 1));
      context.font = `900 ${valueFontSize}px ui-monospace, SFMono-Regular, Consolas, monospace`;
      context.fillText(stat.value, x + statWidth / 2, statY + 47);
      context.shadowBlur = 0;
    });

    context.fillStyle = colors.muted;
    context.font = "10px system-ui, sans-serif";
    context.fillText(
      `PLAYER ${matchState.player.score}  ·  OPPONENT ${matchState.opponent.score}`,
      centerX,
      panelY + 204,
    );
    const buttonWidth = Math.min(176, (panelWidth - 44) / 2);
    const buttonOffset = buttonWidth / 2 + 6;
    drawButton(
      "RETRY",
      centerX - buttonOffset,
      panelY + panelHeight - 39,
      buttonWidth,
      40,
      startCurrentLevel,
      false,
    );
    drawButton(
      "MAIN MENU",
      centerX + buttonOffset,
      panelY + panelHeight - 39,
      buttonWidth,
      40,
      returnToMenu,
      true,
    );
  } else {
    context.fillStyle = colors.cyan;
    context.font = "700 9px system-ui, sans-serif";
    context.letterSpacing = "1px";
    context.fillText(
      `LEVEL ${currentLevel}  ·  ${getDifficultyProfile().label}  ·  STAGE ${matchState.levelStage}/4  ·  ${matchState.bpm} BPM`,
      centerX,
      panelY + 78,
    );
    context.letterSpacing = "0px";
    context.fillStyle = colors.muted;
    context.font = "11px system-ui, sans-serif";
    context.fillText("Rhythm, timer, and sound are frozen.", centerX, panelY + 101);
    context.font = "700 8px system-ui, sans-serif";
    context.fillText("P / ESC / ENTER RESUME  ·  R RESTART", centerX, panelY + 122);
    drawButton("RESUME", centerX, panelY + 155, Math.min(220, panelWidth - 40), 36, () => {
      setGameState(GAME_STATES.PLAYING);
    }, false);
    drawButton(
      `RESTART LEVEL ${currentLevel}`,
      centerX,
      panelY + 195,
      Math.min(220, panelWidth - 40),
      28,
      () => restartCurrentLevel(),
      true,
    );
    drawButton(
      "MAIN MENU",
      centerX,
      panelY + 225,
      Math.min(220, panelWidth - 40),
      28,
      returnToMenu,
      true,
    );
  }

  context.restore();
}

function drawGameFooter() {
  const hints = {
    [GAME_STATES.READY]: "SELECT A LEVEL  ·  ENTER STARTS LEVEL 1",
    [GAME_STATES.TUTORIAL]: "FOLLOW THE TARGETS  ·  ESC TO EXIT",
    [GAME_STATES.PLAYING]: "A S W D / ARROWS  ·  SPACE  ·  P PAUSE",
    [GAME_STATES.PAUSED]: "P / ESC / ENTER RESUME  ·  R RESTART",
    [GAME_STATES.GAME_OVER]: "ENTER / R RESTART LEVEL  ·  M MENU",
    [GAME_STATES.LEVEL_COMPLETE]: "ENTER / R REPLAY LEVEL  ·  M MENU",
  };
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "rgba(148, 165, 197, 0.85)";
  context.font = "600 9px system-ui, sans-serif";
  context.letterSpacing = "2px";
  const hint = showHitboxes && gameState === GAME_STATES.PLAYING
    ? `${hints[gameState]}  ·  H HITBOXES`
    : hints[gameState];
  context.fillText(hint, width / 2, height * 0.91);
  context.letterSpacing = "0px";
}

function drawHeader() {
  const padding = Math.max(22, Math.min(54, width * 0.055));
  const compact = width < 520;

  context.textBaseline = "middle";
  context.textAlign = "left";
  context.fillStyle = colors.white;
  context.font = `800 ${compact ? 14 : 16}px system-ui, sans-serif`;
  context.fillText("RHYTHM", padding, 34);
  context.fillStyle = colors.cyan;
  context.fillText(" / DUEL", padding + (compact ? 62 : 75), 34);

  const controlsRight = width - padding;
  const controlsLeft = controlsRight - 132;
  const audioLabel = !audioAvailable
    ? "SFX N/A"
    : audioMuted
      ? "SFX OFF"
      : `SFX ${Math.round(audioVolume * 100)}%`;
  drawButton("-", controlsLeft + 12, 34, 24, 24, () => adjustAudioVolume(-0.1), true);
  drawButton(
    audioLabel,
    controlsLeft + 66,
    34,
    74,
    24,
    toggleAudioMute,
    audioMuted || !audioAvailable,
  );
  drawButton("+", controlsLeft + 120, 34, 24, 24, () => adjustAudioVolume(0.1), true);
  if (gameState === GAME_STATES.READY && !profileOpen && !compact) {
    drawButton(
      "PROFILE",
      width / 2,
      34,
      88,
      24,
      () => {
        profileOpen = true;
      },
      true,
    );
  }

  context.strokeStyle = "rgba(148, 165, 197, 0.16)";
  context.beginPath();
  context.moveTo(padding, 61);
  context.lineTo(width - padding, 61);
  context.stroke();
}

function drawWelcome(time) {
  const centerX = width / 2;
  const compact = width < 520;
  const titleY = height * (height < 600 ? 0.34 : 0.31);
  const titleSize = Math.min(compact ? 35 : 60, width * (compact ? 0.09 : 0.075));

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.cyan;
  context.font = `700 ${compact ? 9 : 11}px system-ui, sans-serif`;
  context.letterSpacing = "3px";
  context.fillText("WELCOME TO THE ARENA", centerX, titleY - titleSize * 0.85);

  const titleGradient = context.createLinearGradient(
    centerX - titleSize * 3,
    titleY,
    centerX + titleSize * 3,
    titleY,
  );
  titleGradient.addColorStop(0, colors.cyan);
  titleGradient.addColorStop(0.52, colors.white);
  titleGradient.addColorStop(1, colors.pink);
  context.fillStyle = titleGradient;
  context.font = `900 ${titleSize}px system-ui, sans-serif`;
  context.letterSpacing = compact ? "1px" : "4px";
  context.shadowColor = colors.violet;
  context.shadowBlur = 24;
  context.fillText("RHYTHM DUEL", centerX, titleY);
  context.shadowBlur = 0;
  context.letterSpacing = "0px";

  context.fillStyle = colors.muted;
  context.font = `${compact ? 11 : 13}px system-ui, sans-serif`;
  context.fillText("FEEL THE BEAT. OWN THE BATTLE.", centerX, titleY + titleSize * 0.75);

  const lineWidth = 42 + (Math.sin(time * 0.002) + 1) * 16;
  const lineY = titleY + titleSize * 1.28;
  const lineGradient = context.createLinearGradient(centerX - lineWidth, lineY, centerX + lineWidth, lineY);
  lineGradient.addColorStop(0, "rgba(86, 246, 255, 0)");
  lineGradient.addColorStop(0.5, colors.cyan);
  lineGradient.addColorStop(1, "rgba(255, 85, 217, 0)");
  context.strokeStyle = lineGradient;
  context.beginPath();
  context.moveTo(centerX - lineWidth, lineY);
  context.lineTo(centerX + lineWidth, lineY);
  context.stroke();
}

function drawTutorialPanel(beatInfo) {
  const panelWidth = Math.min(520, width * 0.88);
  const compact = width < 520;
  const panelHeight = tutorialState.completed ? (compact ? 250 : 220) : (compact ? 210 : 190);
  const panelX = (width - panelWidth) / 2;
  const panelY = height * (compact ? 0.18 : 0.2);

  context.save();
  context.shadowColor = colors.cyan;
  context.shadowBlur = 22;
  context.fillStyle = "rgba(10, 15, 32, 0.94)";
  context.strokeStyle = "rgba(86, 246, 255, 0.55)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.roundRect(panelX, panelY, panelWidth, panelHeight, 12);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  const centerX = width / 2;
  context.textAlign = "center";
  context.textBaseline = "middle";

  context.fillStyle = colors.cyan;
  context.font = "700 9px system-ui, sans-serif";
  context.letterSpacing = "2px";
  context.fillText("LEVEL 1  ·  BEGINNER TUTORIAL", centerX, panelY + 24);
  context.letterSpacing = "0px";

  if (tutorialState.completed) {
    context.fillStyle = colors.cyan;
    context.font = "900 26px system-ui, sans-serif";
    context.fillText("TUTORIAL COMPLETE", centerX, panelY + 68);
    context.fillStyle = colors.white;
    context.font = "700 12px system-ui, sans-serif";
    context.fillText("You are ready for the duel!", centerX, panelY + 105);

    for (let index = 0; index < tutorialSteps.length; index += 1) {
      const dotX = centerX - 42 + index * 28;
      context.beginPath();
      context.fillStyle = colors.cyan;
      context.shadowColor = colors.cyan;
      context.shadowBlur = 10;
      context.arc(dotX, panelY + 142, 7, 0, Math.PI * 2);
      context.fill();
    }
    context.shadowBlur = 0;
    drawButton(
      "START LEVEL 1",
      centerX,
      panelY + 188,
      Math.min(210, panelWidth - 40),
      42,
      startGame,
      false,
    );
    context.restore();
    return;
  }

  const step = tutorialSteps[tutorialState.step];
  context.fillStyle = colors.white;
  context.font = `900 ${compact ? 20 : 24}px system-ui, sans-serif`;
  context.fillText(step.title, centerX, panelY + 58);
  context.fillStyle = colors.muted;
  context.font = `${compact ? 10 : 12}px system-ui, sans-serif`;
  context.fillText(step.instruction, centerX, panelY + 88);
  context.fillStyle = colors.cyan;
  context.font = "700 9px system-ui, sans-serif";
  context.fillText(step.detail, centerX, panelY + 112);

  const progressY = panelY + 145;
  for (let index = 0; index < step.required; index += 1) {
    const dotX = centerX - 42 + index * 28;
    const active = index < tutorialState.hits;
    context.beginPath();
    context.fillStyle = active ? colors.cyan : "rgba(148, 165, 197, 0.28)";
    context.shadowColor = colors.cyan;
    context.shadowBlur = active ? 12 : 0;
    context.arc(dotX, progressY, 7, 0, Math.PI * 2);
    context.fill();
  }
  context.shadowBlur = 0;

  context.fillStyle = colors.muted;
  context.font = "700 8px system-ui, sans-serif";
  context.fillText(
    `STEP ${tutorialState.step + 1} OF ${tutorialSteps.length}  ·  ${tutorialState.hits}/${step.required} BEATS`,
    centerX,
    progressY + 28,
  );

  const laneLabels = ["A / LEFT", "S / DOWN", "W / UP", "D / RIGHT"];
  const laneColors = [colors.cyan, "#8dffdc", colors.violet, colors.pink];
  const tileWidth = compact ? 58 : 68;
  const gap = 8;
  const laneStart = centerX - (tileWidth * 4 + gap * 3) / 2;
  const laneY = progressY + 52;
  let targetLane = -1;
  if (step.type === "sequence" || step.type === "target") {
    targetLane = [0, 1, 2, 3][tutorialState.hits % 4];
  } else if (step.type === "duel") {
    targetLane = [0, 3, 0, 3][tutorialState.hits % 4];
  }

  laneLabels.forEach((label, lane) => {
    const x = laneStart + lane * (tileWidth + gap);
    const target = lane === targetLane;
    const recent = tutorialState.lastInput?.lane === lane
      && tutorialState.elapsed - tutorialState.lastInput.time < 0.35;
    context.fillStyle = target
      ? "rgba(86, 246, 255, 0.28)"
      : recent && tutorialState.lastInput.correct
        ? "rgba(86, 246, 255, 0.18)"
        : "rgba(10, 15, 32, 0.9)";
    context.strokeStyle = target ? colors.cyan : laneColors[lane];
    context.lineWidth = target ? 2 : 1;
    context.beginPath();
    context.roundRect(x, laneY - 13, tileWidth, 26, 5);
    context.fill();
    context.stroke();
    context.fillStyle = target ? colors.white : laneColors[lane];
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "700 7px system-ui, sans-serif";
    context.fillText(label, x + tileWidth / 2, laneY);
  });

  drawBeatIndicator(centerX, panelY + panelHeight - 22, beatInfo, compact);
  context.restore();
}

function drawLevelSelection() {
  const compact = width < 520;
  const centerY = height * (height < 600 ? 0.43 : 0.42);
  const cardWidth = compact ? 142 : 180;
  const gap = compact ? 12 : 18;
  const cardOffset = Math.min(
    cardWidth + gap / 2,
    width / 2 - cardWidth / 2 - gap / 2,
  );
  const leftX = width / 2 - cardOffset;
  const rightX = width / 2 + cardOffset;

  drawButton(
    "LEVEL 1  ·  READY",
    leftX,
    centerY,
    cardWidth,
    48,
    () => startLevel(1),
    false,
  );

  const level2Label = levelProgress.level2Unlocked
    ? levelProgress.level2Complete
      ? "LEVEL 2  ·  COMPLETE"
      : "LEVEL 2  ·  UNLOCKED"
    : "LEVEL 2  ·  LOCKED";
  drawButton(
    level2Label,
    rightX,
    centerY,
    cardWidth,
    48,
    () => startLevel(2),
    levelProgress.level2Unlocked,
  );

  context.save();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = levelProgress.level2Unlocked ? colors.cyan : colors.muted;
  context.font = "700 8px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText(
    levelProgress.level2Unlocked
      ? "PROGRESSION: LEVEL 1 COMPLETE  ·  LEVEL 2 UNLOCKED"
      : "PROGRESSION: COMPLETE LEVEL 1 TO UNLOCK LEVEL 2",
    width / 2,
    centerY + 36,
  );
  context.textAlign = "center";
  context.fillStyle = colors.white;
  context.font = "700 8px system-ui, sans-serif";
  context.fillText("DIFFICULTY", width * 0.25, centerY + 55);
  context.fillStyle = colors.cyan;
  context.fillText(
    `HIGH SCORE  ${highScore.toLocaleString()}`,
    width * 0.75,
    centerY + 55,
  );
  context.letterSpacing = "0px";
  context.restore();

  const difficulties = [
    { id: "easy", label: "EASY" },
    { id: "medium", label: "MEDIUM" },
    { id: "hard", label: "HARD" },
  ];
  const difficultyButtonWidth = compact ? 80 : 112;
  const difficultyGap = compact ? 5 : 10;
  const difficultySpacing = difficultyButtonWidth + difficultyGap;
  difficulties.forEach((difficulty, index) => {
    drawButton(
      difficulty.label,
      width / 2 + (index - 1) * difficultySpacing,
      centerY + 78,
      difficultyButtonWidth,
      28,
      () => {
        selectedDifficulty = difficulty.id;
      },
      selectedDifficulty !== difficulty.id,
    );
  });

  const difficultyDescriptions = {
    easy: "LOWER TEMPO  ·  FEWER ATTACKS  ·  WIDER TIMING  ·  0.8x SCORE",
    medium: "STANDARD TEMPO  ·  STANDARD ATTACKS  ·  1x SCORE",
    hard: "HIGHER TEMPO  ·  MORE ATTACKS  ·  TIGHTER TIMING  ·  1.5x SCORE",
  };
  context.save();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.muted;
  context.font = "700 7px system-ui, sans-serif";
  context.fillText(
    difficultyDescriptions[selectedDifficulty],
    width / 2,
    centerY + 102,
  );
  context.restore();

  if (compact && !profileOpen) {
    drawButton(
      "PLAYER PROFILE",
      width / 2,
      centerY + 126,
      Math.min(170, width * 0.55),
      26,
      () => {
        profileOpen = true;
      },
      true,
    );
  }
}

function drawProfileOverlay(time) {
  const compact = width < 520;
  const panelWidth = Math.min(440, width * 0.9);
  const panelHeight = Math.min(compact ? 310 : 330, height - 24);
  const panelX = (width - panelWidth) / 2;
  const panelY = (height - panelHeight) / 2;
  const centerX = width / 2;

  uiButtons = [];
  context.save();
  context.fillStyle = "rgba(4, 7, 18, 0.78)";
  context.fillRect(0, 0, width, height);
  context.shadowColor = colors.violet;
  context.shadowBlur = 28;
  context.fillStyle = "rgba(12, 16, 36, 0.98)";
  context.strokeStyle = `${colors.cyan}9c`;
  context.lineWidth = 1.5;
  context.beginPath();
  context.roundRect(panelX, panelY, panelWidth, panelHeight, 14);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = colors.cyan;
  context.font = "800 9px system-ui, sans-serif";
  context.letterSpacing = "3px";
  context.fillText("PLAYER PROFILE", centerX, panelY + 31);
  context.letterSpacing = "0px";

  const nameBoxX = panelX + 18;
  const nameBoxY = panelY + 53;
  const nameBoxWidth = panelWidth - 36;
  context.fillStyle = "rgba(86, 246, 255, 0.07)";
  context.strokeStyle = profileEditing ? colors.cyan : "rgba(176, 108, 255, 0.55)";
  context.lineWidth = profileEditing ? 1.5 : 1;
  context.beginPath();
  context.roundRect(nameBoxX, nameBoxY, nameBoxWidth, 56, 8);
  context.fill();
  context.stroke();
  context.fillStyle = colors.muted;
  context.font = "700 7px system-ui, sans-serif";
  context.fillText("RHYTHM DUELIST", centerX, nameBoxY + 15);
  const visibleName = profileEditing ? profileDraft : playerProfile.name;
  const cursor = profileEditing && Math.floor(time / 450) % 2 === 0 ? "|" : "";
  context.fillStyle = colors.white;
  context.shadowColor = colors.cyan;
  context.shadowBlur = 10;
  context.font = `900 ${compact ? 17 : 20}px system-ui, sans-serif`;
  context.fillText(`${visibleName || " "} ${cursor}`, centerX, nameBoxY + 38);
  context.shadowBlur = 0;

  const stats = [
    { label: "GAMES PLAYED", value: playerProfile.gamesPlayed.toLocaleString(), color: colors.cyan },
    { label: "HIGH SCORE", value: playerProfile.highestScore.toLocaleString(), color: colors.violet },
    { label: "TOTAL WINS", value: playerProfile.totalWins.toLocaleString(), color: colors.pink },
  ];
  const statsY = panelY + 125;
  const gap = 7;
  const cardWidth = (panelWidth - 36 - gap * 2) / 3;
  stats.forEach((stat, index) => {
    const x = panelX + 18 + index * (cardWidth + gap);
    context.fillStyle = "rgba(255, 255, 255, 0.04)";
    context.strokeStyle = `${stat.color}66`;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, statsY, cardWidth, 68, 7);
    context.fill();
    context.stroke();
    context.fillStyle = colors.muted;
    context.font = `700 ${compact ? 5.5 : 6.5}px system-ui, sans-serif`;
    context.fillText(stat.label, x + cardWidth / 2, statsY + 20);
    context.fillStyle = stat.color;
    context.shadowColor = stat.color;
    context.shadowBlur = 8;
    context.font = `900 ${Math.min(16, cardWidth / Math.max(stat.value.length * 0.62, 1))}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    context.fillText(stat.value, x + cardWidth / 2, statsY + 45);
    context.shadowBlur = 0;
  });

  const buttonWidth = Math.min(170, (panelWidth - 42) / 2);
  const buttonY = panelY + panelHeight - 38;
  const buttonOffset = buttonWidth / 2 + 6;
  if (profileEditing) {
    context.fillStyle = colors.muted;
    context.font = "700 7px system-ui, sans-serif";
    context.fillText("TYPE A NAME  ·  ENTER TO SAVE  ·  ESC TO CANCEL", centerX, panelY + 211);
    drawButton(
      "SAVE NAME",
      centerX - buttonOffset,
      buttonY,
      buttonWidth,
      36,
      saveProfileName,
      false,
    );
    drawButton(
      "CANCEL",
      centerX + buttonOffset,
      buttonY,
      buttonWidth,
      36,
      () => {
        profileEditing = false;
        profileDraft = "";
      },
      true,
    );
  } else {
    context.fillStyle = colors.muted;
    context.font = "700 8px system-ui, sans-serif";
    context.fillText("YOUR PROGRESS IS SAVED ON THIS DEVICE", centerX, panelY + 211);
    drawButton(
      "EDIT NAME",
      centerX - buttonOffset,
      buttonY,
      buttonWidth,
      36,
      () => {
        profileDraft = playerProfile.name;
        profileEditing = true;
      },
      false,
    );
    drawButton(
      "CLOSE",
      centerX + buttonOffset,
      buttonY,
      buttonWidth,
      36,
      () => {
        profileOpen = false;
      },
      true,
    );
  }
  context.restore();
}

function drawArena(time, delta) {
  uiButtons = [];
  const sceneTime = gameState === GAME_STATES.PAUSED ? stateTransition.startedAt : time;
  const backgroundTime = gameState === GAME_STATES.PAUSED
    ? Math.min(time, stateTransition.startedAt + 700)
    : sceneTime;
  const beatInfo = getBeatInfo(time);
  const attackCue = getNextAttackCue();
  drawBackground(backgroundTime);
  drawParticles(gameState === GAME_STATES.PAUSED ? 0 : delta, sceneTime);
  drawHeader();
  if (gameState === GAME_STATES.READY) {
    drawWelcome(time);
  } else if (gameState === GAME_STATES.TUTORIAL) {
    drawTutorialPanel(beatInfo);
  } else if (gameState === GAME_STATES.PLAYING) {
    drawGameBanner(beatInfo);
  }

  const platformRadius = Math.min(width * 0.105, height * 0.105, 76);
  const platformY = height * (height < 600 ? 0.68 : 0.72);
  const spacing = Math.min(width * 0.29, platformRadius * 2.45);
  const platforms = [
    { color: colors.cyan, label: "01", title: "BEAT" },
    { color: colors.pink, label: "02", title: "FLOW" },
    { color: colors.violet, label: "03", title: "DUEL" },
  ];

  platforms.forEach((platform, index) => {
    drawPlatform(
      width / 2 + (index - 1) * spacing,
      platformY,
      platformRadius,
      platform.color,
      platform.label,
      platform.title,
      sceneTime,
      index,
      beatInfo.pulse,
    );
  });
  drawLevel2Hazards(attackCue);

  const fighterSize = Math.max(84, Math.min(width * 0.19, height * 0.19, 124));
  const fighterFootY = platformY - platformRadius * 0.2;
  const playerHitbox = getFighterHitbox(
    width * 0.25,
    fighterFootY,
    fighterSize,
    sceneTime,
    false,
    beatInfo.pulse,
  );
  const opponentHitbox = getFighterHitbox(
    width * 0.75,
    fighterFootY,
    fighterSize,
    sceneTime,
    true,
    beatInfo.pulse,
  );
  processBattleCollisions(playerHitbox, opponentHitbox);
  drawHud(sceneTime, beatInfo.pulse);

  drawFighter(
    width * 0.25,
    fighterFootY,
    fighterSize,
    colors.cyan,
    "#8dffdc",
    1,
    sceneTime,
    false,
    beatInfo.pulse,
  );
  drawFighter(
    width * 0.75,
    fighterFootY,
    fighterSize,
    colors.pink,
    colors.violet,
    -1,
    sceneTime,
    true,
    beatInfo.pulse,
  );

  drawAttackCue(attackCue, fighterFootY, fighterSize, beatInfo.pulse);
  drawOpponentStrike();
  drawPlayerDefense(playerHitbox);
  drawPlayerStrike(playerHitbox);
  drawHitboxDebug(playerHitbox, colors.cyan, "PLAYER HITBOX");
  drawHitboxDebug(opponentHitbox, colors.pink, "OPPONENT HITBOX");
  drawCollisionFeedback();
  drawImpactParticles(gameState === GAME_STATES.PAUSED ? 0 : delta);
  drawComboCelebration();
  drawRhythmLanes();
  drawGameFooter();

  if (gameState === GAME_STATES.READY) {
    drawLevelSelection();
    const tutorialButtonY = Math.min(
      height - 24,
      Math.max(height * 0.68, height * (height < 600 ? 0.43 : 0.42) + 168),
    );
    drawButton(
      "LEVEL 1 TUTORIAL",
      width / 2,
      tutorialButtonY,
      Math.min(210, width * 0.62),
      38,
      startTutorial,
      true,
    );
  } else if (gameState === GAME_STATES.PAUSED || gameState === GAME_STATES.GAME_OVER) {
    drawGameOverlay(time);
  } else if (gameState === GAME_STATES.LEVEL_COMPLETE) {
    drawLevelCompleteOverlay(time);
  }
  if (profileOpen) {
    drawProfileOverlay(time);
  }
  drawStateTransition(time);
}

function animate(time) {
  const elapsedMs = previousTime ? Math.max(0, time - previousTime) : 0;
  const delta = previousTime ? Math.min(elapsedMs / 16.67, 3) : 1;
  previousTime = time;
  advanceGame(elapsedMs / 1000);
  drawArena(time, delta);
  window.requestAnimationFrame(animate);
}

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function handleKeyDown(event) {
  if (event.repeat) {
    return;
  }

  const key = event.key.toLowerCase();
  if (profileOpen) {
    if (profileEditing) {
      if (key === "enter") {
        event.preventDefault();
        playButtonSound();
        saveProfileName();
      } else if (key === "escape") {
        event.preventDefault();
        profileDraft = "";
        profileEditing = false;
      } else if (key === "backspace") {
        event.preventDefault();
        profileDraft = Array.from(profileDraft).slice(0, -1).join("");
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        profileDraft = Array.from(profileDraft + event.key).slice(0, 16).join("");
      }
    } else if (key === "escape") {
      profileOpen = false;
    }
    return;
  }

  if (key === "v") {
    toggleAudioMute();
  } else if (key === "-" || key === "_" || key === "[") {
    event.preventDefault();
    adjustAudioVolume(-0.1);
  } else if (key === "=" || key === "+" || key === "]") {
    event.preventDefault();
    adjustAudioVolume(0.1);
  } else if (key === "h") {
    showHitboxes = !showHitboxes;
  } else if (gameState === GAME_STATES.READY && key === "enter") {
    startGame();
  } else if (gameState === GAME_STATES.TUTORIAL && key === "escape") {
    returnToMenu();
  } else if (gameState === GAME_STATES.TUTORIAL && rhythmKeyMap.has(key)) {
    event.preventDefault();
    const rhythmInput = rhythmKeyMap.get(key);
    registerTutorialHit(rhythmInput.lane, rhythmInput.label);
  } else if (gameState === GAME_STATES.TUTORIAL && event.code === "Space") {
    event.preventDefault();
    registerTutorialHit(-1, "SPACE");
  } else if (
    gameState === GAME_STATES.READY
    && (key === "arrowleft" || key === "arrowright")
  ) {
    event.preventDefault();
    changeTempo(key === "arrowright" ? BPM_STEP : -BPM_STEP);
  } else if (gameState === GAME_STATES.PLAYING && rhythmKeyMap.has(key)) {
    event.preventDefault();
    const rhythmInput = rhythmKeyMap.get(key);
    registerPlayerHit(rhythmInput.lane, rhythmInput.label);
  } else if (gameState === GAME_STATES.PLAYING && event.code === "Space") {
    event.preventDefault();
    registerPlayerHit(-1, "SPACE");
  } else if (
    gameState === GAME_STATES.PLAYING
    && (key === "p" || key === "escape")
  ) {
    event.preventDefault();
    setGameState(GAME_STATES.PAUSED);
  } else if (
    gameState === GAME_STATES.PAUSED
    && key === "r"
  ) {
    restartCurrentLevel();
  } else if (
    gameState === GAME_STATES.PAUSED
    && (key === "p" || key === "escape" || key === "enter")
  ) {
    event.preventDefault();
    setGameState(GAME_STATES.PLAYING);
  } else if (
    (gameState === GAME_STATES.GAME_OVER || gameState === GAME_STATES.LEVEL_COMPLETE)
    && (key === "enter" || key === "r")
  ) {
    startCurrentLevel();
  } else if (
    (gameState === GAME_STATES.GAME_OVER || gameState === GAME_STATES.LEVEL_COMPLETE)
    && key === "m"
  ) {
    returnToMenu();
  }
}

function handlePointerMove(event) {
  const bounds = canvas.getBoundingClientRect();
  pointerPosition = {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  };
  const overButton = uiButtons.some((button) => (
    pointerPosition.x >= button.left
    && pointerPosition.x <= button.right
    && pointerPosition.y >= button.top
    && pointerPosition.y <= button.bottom
  ));
  canvas.style.cursor = overButton ? "pointer" : "default";
}

function handlePointerUp(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  const button = uiButtons.find((item) => (
    x >= item.left
    && x <= item.right
    && y >= item.top
    && y <= item.bottom
  ));

  if (button) {
    button.action();
  }
}

window.addEventListener("keydown", handleKeyDown);
window.addEventListener("resize", resizeCanvas);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && gameState === GAME_STATES.PLAYING) {
    setGameState(GAME_STATES.PAUSED);
  }
  previousTime = 0;
});
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerleave", () => {
  pointerPosition = { x: -1, y: -1 };
  canvas.style.cursor = "default";
});
canvas.addEventListener("pointerdown", () => canvas.focus());
canvas.addEventListener("pointerup", handlePointerUp);
resizeCanvas();
window.requestAnimationFrame(animate);
