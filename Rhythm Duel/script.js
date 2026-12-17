const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

if (!context) {
  throw new Error("Unable to initialize the canvas 2D rendering context.");
}

function drawArena() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelRatio = window.devicePixelRatio || 1;

  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#111a2b");
  background.addColorStop(1, "#080b14");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.38;

  context.strokeStyle = "rgba(89, 215, 255, 0.12)";
  context.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring += 1) {
    context.beginPath();
    context.arc(centerX, centerY, (radius * ring) / 4, 0, Math.PI * 2);
    context.stroke();
  }

  context.strokeStyle = "rgba(89, 215, 255, 0.08)";
  context.beginPath();
  context.moveTo(centerX - radius, centerY);
  context.lineTo(centerX + radius, centerY);
  context.moveTo(centerX, centerY - radius);
  context.lineTo(centerX, centerY + radius);
  context.stroke();

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#f4f7ff";
  context.font = `700 ${Math.min(42, Math.max(28, width * 0.055))}px system-ui, sans-serif`;
  context.fillText("RHYTHM DUEL", centerX, centerY - 18);

  context.fillStyle = "#9caec8";
  context.font = "16px system-ui, sans-serif";
  context.fillText("Your arena awaits", centerX, centerY + 24);
}

window.addEventListener("resize", drawArena);
drawArena();