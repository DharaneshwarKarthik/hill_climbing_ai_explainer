/**
 * Mountain Rover & Climber Visualizer
 * Renders an animated mountain landscape with a car/hiker,
 * signposts for Local Minima/Maxima and Global Optimum,
 * dynamic thought bubbles, slope sensors, and particle effects.
 */

export class MountainRoverVisualizer {
  constructor(canvasElement, options = {}) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.options = options;

    this.characterType = 'rover'; // 'rover' or 'climber'
    this.currentX = 180; // Default start at base of local hill
    this.targetX = 180;
    this.carAngle = 0;
    this.wheelRotation = 0;

    // Dual Race Mode Support
    this.raceMode = false;
    this.secondaryX = 180;
    this.targetSecondaryX = 180;
    this.secondaryAngle = 0;
    this.secondaryWheelRotation = 0;
    this.secondaryThoughtText = "Simulated Annealing ready!";
    this.secondaryThoughtEmoji = "🔥";
    this.secondaryThoughtType = "hot";

    // Simulation state
    this.isStuck = false;
    this.thoughtText = "Ready to start climbing!";
    this.thoughtEmoji = "🚗";
    this.thoughtSubtext = "Click 'Play' or 'Step' to begin.";
    this.thoughtType = "neutral"; // 'neutral', 'happy', 'stuck', 'hot', 'success'

    // Probing sensors (left and right evaluations)
    this.sensorProbes = null; // { left: {x, y, delta}, right: {x, y, delta} }

    // Particles (exhaust / thermal flame sparks / victory confetti)
    this.particles = [];
    this.flagWave = 0;

    // Dragging state
    this.isDragging = false;
    this.onUserReposition = options.onUserReposition || null;

    // Parallax clouds
    this.clouds = [
      { x: 50, y: 40, scale: 0.9, speed: 0.15 },
      { x: 280, y: 70, scale: 0.6, speed: 0.08 },
      { x: 520, y: 30, scale: 1.1, speed: 0.2 },
      { x: 780, y: 60, scale: 0.75, speed: 0.12 }
    ];

    this.initEvents();
    this.startAnimationLoop();
  }

  /**
   * Continuous Mountain Elevation Profile:
   * Has:
   * 1. Start valley (x ~ 80)
   * 2. Local Peak / False Summit (x = 280, height ~ 220)
   * 3. Valley of Despair (x = 440, height ~ 110)
   * 4. The Plateau (x = 560, height ~ 140)
   * 5. The True Global Peak / Everest (x = 780, height ~ 340)
   * 6. Downhill descent (x > 850)
   */
  getElevation(x) {
    const base = 70;
    // Local peak at x = 280 (height ~ 160 above base)
    const localPeak = 160 * Math.exp(-Math.pow((x - 270) / 75, 2));
    // Valley dip between 360 and 480
    const valleyDip = -35 * Math.exp(-Math.pow((x - 410) / 60, 2));
    // Slight plateau around 520-580
    const plateau = 40 / (1 + Math.exp(-(x - 520) / 25)) - 40 / (1 + Math.exp(-(x - 600) / 25));
    // Giant Global Peak at x = 780 (height ~ 280 above base)
    const globalPeak = 275 * Math.exp(-Math.pow((x - 770) / 100, 2));
    // Natural undulating terrain
    const ripple = 8 * Math.sin(x * 0.025) * Math.cos(x * 0.012);

    return base + localPeak + valleyDip + plateau + globalPeak + ripple;
  }

  // Get mountain Y coordinate in canvas space (canvas Y is 0 at top)
  getY(x) {
    const groundBase = this.canvas.height - 40;
    return groundBase - this.getElevation(x);
  }

  // Numerical slope / gradient at x
  getSlope(x) {
    const dx = 1.0;
    return (this.getY(x + dx) - this.getY(x - dx)) / (2 * dx);
  }

  initEvents() {
    this.canvas.addEventListener('mousedown', (e) => this.handlePointerDown(e));
    window.addEventListener('mousemove', (e) => this.handlePointerMove(e));
    window.addEventListener('mouseup', () => this.handlePointerUp());

    this.canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) this.handlePointerDown(e.touches[0]);
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (this.isDragging && e.touches.length > 0) this.handlePointerMove(e.touches[0]);
    }, { passive: true });
    window.addEventListener('touchend', () => this.handlePointerUp());
  }

  handlePointerDown(e) {
    const rect = this.canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (this.canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (this.canvas.height / rect.height);

    const carY = this.getY(this.currentX);
    const dist = Math.hypot(px - this.currentX, py - carY);

    if (dist < 60) {
      this.isDragging = true;
    } else {
      // Direct click on mountain to reposition
      const clampedX = Math.max(50, Math.min(this.canvas.width - 60, px));
      this.setPosition(clampedX, true);
      if (this.onUserReposition) this.onUserReposition(clampedX);
    }
  }

  handlePointerMove(e) {
    if (!this.isDragging) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (this.canvas.width / rect.width);
    const clampedX = Math.max(50, Math.min(this.canvas.width - 60, px));
    this.setPosition(clampedX, false);
    if (this.onUserReposition) this.onUserReposition(clampedX);
  }

  handlePointerUp() {
    if (this.isDragging) {
      this.isDragging = false;
      this.targetX = this.currentX;
    }
  }

  setPosition(x, immediate = false) {
    this.targetX = Math.max(50, Math.min(this.canvas.width - 60, x));
    if (immediate) {
      this.currentX = this.targetX;
    }
  }

  setThought(text, emoji = "💭", type = "neutral", subtext = "") {
    this.thoughtText = text;
    this.thoughtEmoji = emoji;
    this.thoughtType = type;
    this.thoughtSubtext = subtext;
  }

  setSensorProbes(probes) {
    this.sensorProbes = probes;
  }

  setCharacterType(type) {
    this.characterType = type;
  }

  addThermalParticles(count = 3) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: this.currentX + (Math.random() - 0.5) * 20,
        y: this.getY(this.currentX) + (Math.random() - 0.5) * 15,
        vx: (Math.random() - 0.5) * 2,
        vy: -Math.random() * 2.5 - 1,
        life: 1.0,
        decay: 0.03 + Math.random() * 0.02,
        color: Math.random() > 0.4 ? '#ff7700' : '#ffcc00',
        size: Math.random() * 3 + 2
      });
    }
  }

  addCelebrationConfetti() {
    for (let i = 0; i < 40; i++) {
      const colors = ['#38bdf8', '#22c55e', '#eab308', '#ec4899', '#a855f7'];
      this.particles.push({
        x: 770 + (Math.random() - 0.5) * 60,
        y: this.getY(770) - 20,
        vx: (Math.random() - 0.5) * 6,
        vy: -Math.random() * 6 - 2,
        life: 1.0,
        decay: 0.015,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 4 + 2
      });
    }
  }

  startAnimationLoop() {
    const loop = () => {
      this.updatePhysics();
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  updatePhysics() {
    // Smooth easing toward target X
    const dx = this.targetX - this.currentX;
    this.currentX += dx * 0.12;

    if (Math.abs(dx) > 0.5) {
      this.wheelRotation += (dx > 0 ? 0.2 : -0.2);
    }

    // Car angle matches mountain slope tangent
    const slope = this.getSlope(this.currentX);
    const targetAngle = Math.atan(slope);
    this.carAngle += (targetAngle - this.carAngle) * 0.15;

    // Secondary Rover physics (for race mode)
    if (this.raceMode) {
      const dx2 = this.targetSecondaryX - this.secondaryX;
      this.secondaryX += dx2 * 0.12;
      if (Math.abs(dx2) > 0.5) {
        this.secondaryWheelRotation += (dx2 > 0 ? 0.2 : -0.2);
      }
      const slope2 = this.getSlope(this.secondaryX);
      const targetAngle2 = Math.atan(slope2);
      this.secondaryAngle += (targetAngle2 - this.secondaryAngle) * 0.15;
    }

    // Update clouds
    this.clouds.forEach(c => {
      c.x += c.speed;
      if (c.x > this.canvas.width + 100) c.x = -100;
    });

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    this.flagWave += 0.08;
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Sky Gradient (Atmospheric Deep Sky to Warm Horizon)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#070b16');
    skyGrad.addColorStop(0.5, '#0f172a');
    skyGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Distant Sun / Glow
    const sunGrad = ctx.createRadialGradient(w * 0.82, 90, 10, w * 0.82, 90, 180);
    sunGrad.addColorStop(0, 'rgba(245, 158, 11, 0.4)');
    sunGrad.addColorStop(0.5, 'rgba(234, 88, 12, 0.1)');
    sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.82, 90, 180, 0, Math.PI * 2);
    ctx.fill();

    // 3. Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    this.clouds.forEach(c => {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 20 * c.scale, 0, Math.PI * 2);
      ctx.arc(c.x + 18 * c.scale, c.y - 8 * c.scale, 25 * c.scale, 0, Math.PI * 2);
      ctx.arc(c.x + 38 * c.scale, c.y, 18 * c.scale, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. Background Mountains (Parallax Layer)
    this.drawBackgroundMountains();

    // 5. Main Mountain Surface
    this.drawMainMountain();

    // 6. Signposts and Landmarks
    this.drawLandmarkSignposts();

    // 7. Sensor Probe Beams
    if (this.sensorProbes) {
      this.drawSensorProbes();
    }

    // 8. Draw Character (Car or Hiker)
    this.drawCharacter();

    // 9. Thought Bubble
    this.drawThoughtBubble();

    // 10. Particles (Smoke, Sparks, Confetti)
    this.drawParticles();
  }

  drawBackgroundMountains() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Distant mountain silhouette
    ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - 180);
    ctx.lineTo(160, h - 260);
    ctx.lineTo(340, h - 190);
    ctx.lineTo(500, h - 280);
    ctx.lineTo(680, h - 220);
    ctx.lineTo(820, h - 390); // Distant peak behind Everest
    ctx.lineTo(w, h - 170);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  drawMainMountain() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Mountain Ground Gradient
    const mtnGrad = ctx.createLinearGradient(0, 80, 0, h);
    mtnGrad.addColorStop(0, '#1e293b');
    mtnGrad.addColorStop(0.3, '#0f172a');
    mtnGrad.addColorStop(0.8, '#090d16');
    mtnGrad.addColorStop(1, '#020617');

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, this.getY(0));

    const step = 4;
    for (let x = 0; x <= w; x += step) {
      ctx.lineTo(x, this.getY(x));
    }

    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = mtnGrad;
    ctx.fill();

    // Neon Ridge Stroke
    ctx.beginPath();
    ctx.moveTo(0, this.getY(0));
    for (let x = 0; x <= w; x += step) {
      ctx.lineTo(x, this.getY(x));
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Snow caps on Everest summit (x ~ 720 to 820)
    ctx.beginPath();
    ctx.moveTo(710, this.getY(710));
    for (let x = 710; x <= 820; x += 4) {
      ctx.lineTo(x, this.getY(x));
    }
    ctx.lineTo(820, this.getY(820) + 20);
    ctx.lineTo(770, this.getY(770) + 35);
    ctx.lineTo(710, this.getY(710) + 20);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fill();

    // Subtle grass highlight on low hills (x ~ 100 to 350)
    ctx.beginPath();
    ctx.moveTo(100, this.getY(100));
    for (let x = 100; x <= 350; x += 6) {
      ctx.lineTo(x, this.getY(x));
    }
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  drawLandmarkSignposts() {
    const ctx = this.ctx;

    // 1. Local Summit Sign (x = 270)
    const localX = 270;
    const localY = this.getY(localX);
    this.drawSignpost(localX - 30, localY - 5, "⚠️ FALSE SUMMIT", "Local Optimum Trap", "#f59e0b");

    // 2. Valley of Doubt Sign (x = 410)
    const valleyX = 410;
    const valleyY = this.getY(valleyX);
    this.drawSignpost(valleyX, valleyY + 12, "📉 THE VALLEY", "Downhill Barrier", "#ef4444");

    // 3. Everest Global Summit Flag (x = 770)
    const globalX = 770;
    const globalY = this.getY(globalX);
    this.drawSummitFlag(globalX, globalY);
  }

  drawSignpost(x, y, title, subtitle, color) {
    const ctx = this.ctx;
    // Wooden post
    ctx.fillStyle = '#475569';
    ctx.fillRect(x - 2, y, 4, 25);

    // Signboard
    const w = 115;
    const h = 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, x, y - h + 13);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '8px sans-serif';
    ctx.fillText(subtitle, x, y - h + 24);
  }

  drawSummitFlag(x, y) {
    const ctx = this.ctx;
    const poleH = 45;

    // Flagpole
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 1.5, y - poleH, 3, poleH);

    // Golden finial on top of flagpole
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(x, y - poleH, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Waving triangular/swallowtail flag
    const waveOffset = Math.sin(this.flagWave) * 4;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, y - poleH);
    ctx.quadraticCurveTo(x + 20, y - poleH - 4 + waveOffset, x + 38, y - poleH + 4 + waveOffset);
    ctx.lineTo(x + 1.5, y - poleH + 20);
    ctx.closePath();

    ctx.fillStyle = '#10b981'; // Vibrant emerald green
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Flag label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('GLOBAL', x + 5, y - poleH + 11);

    // Everest Altitude Tag
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🏆 GLOBAL SUMMIT (880m)', x, y - poleH - 10);
  }

  drawSensorProbes() {
    const ctx = this.ctx;
    const probes = this.sensorProbes;
    const curY = this.getY(this.currentX);

    // Left sensor probe
    if (probes.left) {
      const leftY = this.getY(probes.left.x);
      const isUphill = probes.left.delta > 0;
      const color = isUphill ? '#22c55e' : '#ef4444';

      ctx.beginPath();
      ctx.moveTo(this.currentX, curY - 10);
      ctx.lineTo(probes.left.x, leftY);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(probes.left.x, leftY, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Delta label
      ctx.fillStyle = color;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Δ: ${probes.left.delta >= 0 ? '+' : ''}${probes.left.delta.toFixed(1)}`, probes.left.x, leftY - 8);
    }

    // Right sensor probe
    if (probes.right) {
      const rightY = this.getY(probes.right.x);
      const isUphill = probes.right.delta > 0;
      const color = isUphill ? '#22c55e' : '#ef4444';

      ctx.beginPath();
      ctx.moveTo(this.currentX, curY - 10);
      ctx.lineTo(probes.right.x, rightY);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(probes.right.x, rightY, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Delta label
      ctx.fillStyle = color;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Δ: ${probes.right.delta >= 0 ? '+' : ''}${probes.right.delta.toFixed(1)}`, probes.right.x, rightY - 8);
    }
  }

  drawCharacter() {
    const ctx = this.ctx;

    if (this.raceMode) {
      // Draw Car 1: Hill Climber (Cyan)
      ctx.save();
      ctx.translate(this.currentX, this.getY(this.currentX));
      ctx.rotate(this.carAngle);
      this.drawRoverVehicle(ctx, '#0284c7', '#38bdf8', false);
      ctx.restore();

      // Draw Car 2: Simulated Annealing (Orange Fire)
      ctx.save();
      ctx.translate(this.secondaryX, this.getY(this.secondaryX));
      ctx.rotate(this.secondaryAngle);
      this.drawRoverVehicle(ctx, '#ea580c', '#f97316', true);
      ctx.restore();

      // Draw Race Leaderboard overlay
      this.drawRaceLeaderboard();
    } else {
      const x = this.currentX;
      const y = this.getY(x);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.carAngle);

      if (this.characterType === 'rover') {
        this.drawRoverVehicle(ctx, '#0284c7', '#38bdf8', this.thoughtType === 'hot');
      } else {
        this.drawClimberPerson(ctx);
      }

      ctx.restore();
    }
  }

  drawRoverVehicle(ctx, bodyColor = '#0284c7', trimColor = '#38bdf8', isHot = false) {
    // Thermal thruster glow when hot
    if (isHot) {
      const glow = ctx.createRadialGradient(0, -12, 5, 0, -12, 35);
      glow.addColorStop(0, 'rgba(255, 119, 0, 0.8)');
      glow.addColorStop(0.6, 'rgba(234, 88, 12, 0.3)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -12, 35, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Suspension & Chassis
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(-22, -18, 44, 12, 4);
    ctx.fill();
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 2. Cabin Roof & Windshield
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-12, -18);
    ctx.lineTo(-4, -28);
    ctx.lineTo(12, -28);
    ctx.lineTo(18, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trimColor;
    ctx.stroke();

    // Glass windshield
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(10, -26);
    ctx.lineTo(15, -19);
    ctx.lineTo(0, -19);
    ctx.closePath();
    ctx.fill();

    // 3. Headlights beam casting forward
    const beam = ctx.createLinearGradient(20, -14, 70, -8);
    beam.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
    beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(20, -16);
    ctx.lineTo(75, -28);
    ctx.lineTo(80, 0);
    ctx.lineTo(20, -12);
    ctx.closePath();
    ctx.fill();

    // 4. Wheels with spinning spokes
    this.drawWheel(ctx, -14, -6);
    this.drawWheel(ctx, 14, -6);
  }

  drawRaceLeaderboard() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const elev1 = this.getElevation(this.currentX);
    const elev2 = this.getElevation(this.secondaryX);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(w - 230, 42, 218, 62, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('🏁 HEAD-TO-HEAD MOUNTAIN RACE', w - 218, 56);

    // Rover 1
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`🚙 HC: ${elev1.toFixed(0)}m`, w - 218, 74);
    if (this.currentX > 250 && this.currentX < 290) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('(STUCK 🛑)', w - 135, 74);
    }

    // Rover 2
    ctx.fillStyle = '#ff7700';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`🔥 SA: ${elev2.toFixed(0)}m`, w - 218, 92);
    if (this.secondaryX >= 750) {
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('(WINNER 🏆)', w - 135, 92);
    }
  }

  drawWheel(ctx, wx, wy) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(this.wheelRotation);

    // Tire outer rim
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rim inner hub
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    // Spokes
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();

    ctx.restore();
  }

  drawClimberPerson(ctx) {
    // Climber legs, torso, head, backpack
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;

    // Legs
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-3, -12);
    ctx.lineTo(0, -18);
    ctx.lineTo(4, -12);
    ctx.lineTo(8, 0);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(2, -32);
    ctx.stroke();

    // Backpack
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-8, -30, 7, 12, 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(3, -37, 5, 0, Math.PI * 2);
    ctx.fill();

    // Hiking Stick
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, -25);
    ctx.lineTo(14, 0);
    ctx.stroke();
  }

  drawThoughtBubble() {
    const ctx = this.ctx;

    if (this.raceMode) {
      // Thought bubble for Rover 1 (Hill Climber)
      this.drawSingleBubble(
        this.currentX,
        this.thoughtText,
        this.thoughtEmoji,
        this.thoughtType,
        this.thoughtSubtext,
        -50
      );

      // Thought bubble for Rover 2 (Simulated Annealing)
      this.drawSingleBubble(
        this.secondaryX,
        this.secondaryThoughtText,
        this.secondaryThoughtEmoji,
        this.secondaryThoughtType,
        "Simulated Annealing Engine",
        50
      );
    } else {
      this.drawSingleBubble(
        this.currentX,
        this.thoughtText,
        this.thoughtEmoji,
        this.thoughtType,
        this.thoughtSubtext,
        0
      );
    }
  }

  drawSingleBubble(targetX, text, emoji, type, subtext, xShift = 0) {
    const ctx = this.ctx;
    const x = Math.max(120, Math.min(this.canvas.width - 130, targetX + xShift));
    const y = this.getY(targetX) - 65;

    const w = 210;
    const h = 46;
    const rx = x - w / 2;
    const ry = y - h;

    // Bubble pointer down to rover
    ctx.beginPath();
    ctx.moveTo(x - 6, ry + h);
    ctx.lineTo(targetX, this.getY(targetX) - 25);
    ctx.lineTo(x + 10, ry + h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.fill();

    // Bubble box styling based on thought type
    let borderColor = '#38bdf8';
    if (type === 'stuck') borderColor = '#ef4444';
    else if (type === 'hot') borderColor = '#ff7700';
    else if (type === 'success') borderColor = '#10b981';

    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(rx, ry, w, h, 7);
    ctx.fill();
    ctx.stroke();

    // Emoji icon
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(emoji, rx + 8, ry + 22);

    // Thought main text
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText(text, rx + 30, ry + 18);

    // Thought subtext / explanation
    ctx.fillStyle = '#94a3b8';
    ctx.font = '8.5px monospace';
    ctx.fillText(subtext, rx + 30, ry + 34);
  }

  drawParticles() {
    const ctx = this.ctx;
    this.particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.fill();
      ctx.globalAlpha = 1.0;
    });
  }
}

