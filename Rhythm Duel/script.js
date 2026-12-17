const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

if (!context) {
  throw new Error("Unable to initialize the canvas 2D rendering context.");
}

const colors = {
  cyan: "#56f6ff",
  violet: "#b06cff",
  pink: "#ff55d9",
  white: "#f4f7ff",
  muted: "#94a5c5",
};

const particles = Array.from({ length: 72 }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: Math.random() * 1.8 + 0.5,
  speed: Math.random() * 0.018 + 0.006,
  phase: Math.random() * Math.PI * 2,
  color: Math.random() > 0.5 ? colors.cyan : colors.violet,
}));

let width = 0;
let height = 0;
let pixelRatio = 1;
let previousTime = 0;

function drawBackground(time) {
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#10152c");
  background.addColorStop(0.52, "#0b1021");
  background.addColorStop(1, "#080a15");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(
    width / 2,
    height * 0.52,
    0,
    width / 2,
    height * 0.52,
    Math.max(width, height) * 0.65,
  );
  glow.addColorStop(0, "rgba(55, 46, 112, 0.24)");
  glow.addColorStop(1, "rgba(8, 10, 21, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  drawGrid(time);
}

function drawGrid(time) {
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
    context.strokeStyle = line === 0
      ? "rgba(86, 246, 255, 0.2)"
      : "rgba(86, 246, 255, 0.105)";
    context.beginPath();
    context.moveTo(centerX, horizon);
    context.lineTo(bottomX, gridBottom);
    context.stroke();
  }

  for (let row = 0; row < 18; row += 1) {
    const progress = ((row / 18 + drift) % 1);
    const y = horizon + Math.pow(progress, 2) * (gridBottom - horizon);
    const alpha = 0.04 + progress * 0.16;
    context.strokeStyle = `rgba(86, 246, 255, ${alpha})`;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  context.restore();

  const horizonGlow = context.createLinearGradient(0, horizon - 24, 0, horizon + 38);
  horizonGlow.addColorStop(0, "rgba(176, 108, 255, 0)");
  horizonGlow.addColorStop(0.5, "rgba(176, 108, 255, 0.16)");
  horizonGlow.addColorStop(1, "rgba(176, 108, 255, 0)");
  context.fillStyle = horizonGlow;
  context.fillRect(0, horizon - 24, width, 62);
}

function drawParticles(delta) {
  for (const particle of particles) {
    particle.y -= particle.speed * delta;
    if (particle.y < -0.02) {
      particle.y = 1.02;
      particle.x = Math.random();
    }

    const x = particle.x * width;
    const y = particle.y * height;
    const alpha = 0.35 + (Math.sin(particle.phase + performance.now() * 0.0015) + 1) * 0.3;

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

function drawPlatform(x, y, radius, color, label, title, time, index) {
  const pulse = 1 + Math.sin(time * 0.0025 + index * 1.8) * 0.045;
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

  if (!compact) {
    context.textAlign = "right";
    context.fillStyle = "rgba(86, 246, 255, 0.9)";
    context.font = "600 10px system-ui, sans-serif";
    context.fillText("●  ARENA ONLINE", width - padding, 34);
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
  const titleY = height * (height < 600 ? 0.23 : 0.25);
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

function drawArena(time, delta) {
  drawBackground(time);
  drawParticles(delta);
  drawHeader();
  drawWelcome(time);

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
      time,
      index,
    );
  });

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "rgba(148, 165, 197, 0.8)";
  context.font = "600 9px system-ui, sans-serif";
  context.letterSpacing = "2px";
  context.fillText("SYNC  •  STRIKE  •  SURVIVE", width / 2, height * 0.91);
  context.letterSpacing = "0px";
}

function animate(time) {
  const delta = previousTime ? Math.min((time - previousTime) / 16.67, 3) : 1;
  previousTime = time;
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

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
window.requestAnimationFrame(animate);
