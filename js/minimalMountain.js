/**
 * Interactive Mountain Simulation Engine with "What-If" Predictions,
 * Timeline Scrubbing, Sensor HUD, and Cause-and-Effect Explanations.
 */

export class MountainExplainerEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = options;

    // Simulation state
    this.algorithm = 'sa'; // 'hc' (Hill Climbing), 'sa' (Simulated Annealing), or 'race'
    this.running = false;
    this.stepIndex = 0;
    this.frameCounter = 0;
    this.framesPerStep = 2; // Smooth pacing (~30 steps/sec at 60fps)

    // Annealing Parameters
    this.temperature = 75; // 0 to 100
    this.initialTemp = 75;
    this.coolingRate = 0.993;
    this.stepSize = 6.0;

    // Terrain Preset: 'classic' (1 trap), 'double' (2 traps), 'chasm' (deep canyon)
    this.terrainType = 'classic';

    // Timeline recording for the interactive scrubber
    this.history = [];

    // Primary Rover State (x = visual interpolated x, targetX = logical position)
    this.rover = {
      x: 120,
      targetX: 120,
      angle: 0,
      wheelRot: 0,
      status: 'ready' // 'ready', 'climbing', 'stuck', 'leaping', 'cooling', 'frozen', 'victory'
    };

    // Secondary Rover for Race Mode (Hill Climber)
    this.roverHC = {
      x: 120,
      targetX: 120,
      angle: 0,
      wheelRot: 0,
      status: 'ready'
    };

    // Current Decision Telemetry ("What is happening now")
    this.telemetry = {
      curAltitude: 100,
      leftDelta: 0,
      rightDelta: 0,
      temperature: 75,
      acceptanceProb: 1.0,
      diceRoll: 0,
      decision: 'ready',
      verdictText: 'Ready at the foothill',
      causeExplanation: 'Click a mode below, press Play, or click anywhere on the mountain to begin.',
      forecastText: 'Uphill slopes are ahead. The rover will ascend toward the False Summit.'
    };

    // Particles (flames, celebration confetti)
    this.particles = [];
    this.flagWave = 0;

    // Callbacks
    this.onTelemetryUpdate = options.onTelemetryUpdate || null;
    this.onTimelineUpdate = options.onTimelineUpdate || null;
    this.onRunningChange = options.onRunningChange || null;

    this.initEvents();
    this.recordInitialState();
    this.updateTelemetry();
    this.startRenderLoop();
  }

  getElevation(x) {
    const base = 70;

    if (this.terrainType === 'double') {
      // 2 False Peaks + 1 Global Everest
      const peak1 = 180 * Math.exp(-Math.pow((x - 255) / 55, 2));
      const dip1 = -40 * Math.exp(-Math.pow((x - 355) / 45, 2));
      const peak2 = 235 * Math.exp(-Math.pow((x - 465) / 60, 2));
      const dip2 = -50 * Math.exp(-Math.pow((x - 585) / 55, 2));
      const everest = 380 * Math.exp(-Math.pow((x - 775) / 95, 2));
      return base + peak1 + dip1 + peak2 + dip2 + everest;
    } else if (this.terrainType === 'chasm') {
      // Steep deep canyon
      const localPeak = 255 * Math.exp(-Math.pow((x - 295) / 70, 2));
      const deepCanyon = -115 * Math.exp(-Math.pow((x - 470) / 55, 2));
      const everest = 390 * Math.exp(-Math.pow((x - 765) / 105, 2));
      return base + localPeak + deepCanyon + everest;
    } else {
      // Classic: 1 False Summit at x=320, 1 Valley at x=475, Everest at x=760
      const localPeak = 240 * Math.exp(-Math.pow((x - 320) / 85, 2));
      const valleyDip = -60 * Math.exp(-Math.pow((x - 475) / 70, 2));
      const globalPeak = 390 * Math.exp(-Math.pow((x - 760) / 115, 2));
      const ripple = 10 * Math.sin(x * 0.015);
      return base + localPeak + valleyDip + globalPeak + ripple;
    }
  }

  getDisplayAltitude(x) {
    return this.getElevation(x) * 1.85;
  }

  getEverestX() {
    if (this.terrainType === 'double') return 775;
    if (this.terrainType === 'chasm') return 765;
    return 760;
  }

  getY(x) {
    const groundLevel = this.canvas.height - 50;
    return groundLevel - this.getElevation(x);
  }

  getSlope(x) {
    const dx = 1.0;
    return (this.getY(x + dx) - this.getY(x - dx)) / (2 * dx);
  }

  initEvents() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      const clampedX = Math.max(60, Math.min(this.canvas.width - 60, px));
      this.resetTo(clampedX);
    });
  }

  setRunning(isRunning) {
    this.running = isRunning;
    if (this.onRunningChange) {
      this.onRunningChange(this.running);
    }
  }

  resetTo(startX = 120) {
    this.setRunning(false);
    this.stepIndex = 0;
    this.frameCounter = 0;
    this.history = [];
    this.particles = [];
    this.temperature = this.initialTemp;

    this.rover.x = startX;
    this.rover.targetX = startX;
    this.rover.status = 'ready';

    this.roverHC.x = startX;
    this.roverHC.targetX = startX;
    this.roverHC.status = 'ready';

    this.recordInitialState();
    this.updateTelemetry({
      decision: 'ready',
      verdictText: startX === 120 ? 'Ready at the foothill' : `Placed at x = ${Math.round(startX)}m`,
      causeExplanation: 'Press Play, Step, or choose one of the 3 algorithm modes below.',
      forecastText: this.getForecastText(startX)
    });
  }

  setTerrain(type) {
    this.terrainType = type;
    this.resetTo(120);
  }

  setTemperature(temp) {
    const clamped = Math.max(0, Math.min(100, temp));
    this.temperature = clamped;
    this.initialTemp = clamped;
    this.updateTelemetry({
      forecastText: this.getForecastText(this.rover.targetX)
    });
  }

  getForecastText(x) {
    const everestX = this.getEverestX();
    if (x >= everestX - 20) {
      return 'At the Global Summit! Optimal solution reached.';
    }
    if (this.algorithm === 'hc') {
      return 'Hill Climbing will climb until the next peak, then freeze if both sides drop.';
    }
    if (this.temperature <= 5) {
      return 'Heat is near 0°! Without thermal energy, the rover will act greedy and freeze at the next false summit.';
    }
    if (this.temperature >= 70) {
      return `High heat (${this.temperature.toFixed(0)}°) gives plenty of energy to plunge across valleys toward Everest.`;
    }
    return `Warm heat (${this.temperature.toFixed(0)}°): moderate chance of escaping local traps before cooling down.`;
  }

  recordInitialState() {
    this.history = [{
      step: 0,
      x: this.rover.targetX,
      hcX: this.roverHC.targetX,
      elevation: this.getElevation(this.rover.targetX),
      temp: this.temperature,
      status: 'ready',
      hcStatus: 'ready',
      verdictText: 'Ready at the foothill',
      causeExplanation: 'Click a mode below or press Play to start.',
      forecastText: this.getForecastText(this.rover.targetX)
    }];
    if (this.onTimelineUpdate) {
      this.onTimelineUpdate(0, this.history.length);
    }
  }

  scrubToStep(stepIdx) {
    if (stepIdx < 0 || stepIdx >= this.history.length) return;
    this.setRunning(false);
    this.stepIndex = stepIdx;
    const snapshot = this.history[stepIdx];

    this.rover.x = snapshot.x;
    this.rover.targetX = snapshot.x;
    this.rover.status = snapshot.status;

    this.roverHC.x = snapshot.hcX !== undefined ? snapshot.hcX : snapshot.x;
    this.roverHC.targetX = this.roverHC.x;
    this.roverHC.status = snapshot.hcStatus || 'ready';

    this.temperature = snapshot.temp;

    this.updateTelemetry({
      decision: snapshot.status,
      verdictText: snapshot.verdictText,
      causeExplanation: snapshot.causeExplanation,
      forecastText: snapshot.forecastText
    });

    if (this.onTimelineUpdate) {
      this.onTimelineUpdate(stepIdx, this.history.length);
    }
  }

  startSimulation(algo = 'sa') {
    this.algorithm = algo;
    this.resetTo(120);
    this.setRunning(true);
  }

  step() {
    const everestX = this.getEverestX();

    // Stop if already completed
    if (
      this.rover.status === 'victory' ||
      (this.algorithm === 'hc' && this.rover.status === 'stuck') ||
      (this.algorithm === 'sa' && this.rover.status === 'frozen')
    ) {
      this.setRunning(false);
      return;
    }

    // If user scrubbed backward and hit Play/Step, trim future branch
    if (this.stepIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.stepIndex + 1);
    }

    this.stepIndex++;
    const curX = this.rover.targetX;
    const curElev = this.getElevation(curX);

    const stepDist = this.stepSize;
    const leftX = Math.max(50, curX - stepDist);
    const rightX = Math.min(this.canvas.width - 60, curX + stepDist);

    const deltaL = this.getElevation(leftX) - curElev;
    const deltaR = this.getElevation(rightX) - curElev;

    // Check Victory at Everest
    if (curX >= everestX - 10) {
      this.rover.status = 'victory';
      this.setRunning(false);
      this.spawnConfetti(everestX);
      const summitAlt = this.getDisplayAltitude(everestX).toFixed(0);
      const verdictText = `🏆 EVEREST CONQUERED! (${summitAlt}m)`;
      const causeExplanation =
        this.algorithm === 'race'
          ? 'Orange (Simulated Annealing) crossed the valley and reached Everest while Blue (Hill Climbing) stayed stuck!'
          : 'By accepting smart downhill steps while hot, Simulated Annealing escaped every local trap and reached the global summit!';
      const forecastText = 'Global optimum reached. Search converged successfully.';

      this.updateTelemetry({
        decision: 'victory',
        verdictText,
        causeExplanation,
        forecastText
      });
      this.pushHistory(verdictText, causeExplanation, forecastText);
      return;
    }

    let verdictText = '';
    let causeExplanation = '';
    let forecastText = '';

    if (this.algorithm === 'hc') {
      // Hill Climbing (Greedy)
      if (deltaR > 0.05 && deltaR >= deltaL) {
        this.rover.targetX = rightX;
        this.rover.status = 'climbing';
        verdictText = `Ascending slope (ΔE = +${(deltaR * 1.85).toFixed(1)}m)`;
        causeExplanation = 'Greedy rule: Right neighbor is higher, so it climbs forward.';
        forecastText = 'Will continue ascending until both sides go downhill.';
      } else if (deltaL > 0.05) {
        this.rover.targetX = leftX;
        this.rover.status = 'climbing';
        verdictText = `Ascending slope left (ΔE = +${(deltaL * 1.85).toFixed(1)}m)`;
        causeExplanation = 'Greedy rule: Left neighbor is higher, so it moves left.';
        forecastText = 'Approaching the local peak.';
      } else {
        this.rover.status = 'stuck';
        this.setRunning(false);
        const stuckAlt = this.getDisplayAltitude(curX).toFixed(0);
        verdictText = `🛑 TRAPPED AT FALSE SUMMIT! (${stuckAlt}m)`;
        causeExplanation =
          'Both left and right steps lose altitude. Because Hill Climbing strictly rejects downhill moves (ΔE ≤ 0), it is permanently stuck!';
        forecastText = 'It will NEVER cross the valley unless you switch to Simulated Annealing.';
      }
    } else if (this.algorithm === 'sa') {
      const res = this.stepSA(curX, rightX, deltaR);
      verdictText = res.verdictText;
      causeExplanation = res.causeExplanation;
      forecastText = res.forecastText;
    } else if (this.algorithm === 'race') {
      // Advance both Hill Climber and Simulated Annealing
      this.stepRaceHC();
      const res = this.stepSA(curX, rightX, deltaR);

      if (this.roverHC.status === 'stuck') {
        verdictText = `⚔️ HC Stuck at ${this.getDisplayAltitude(this.roverHC.targetX).toFixed(0)}m | SA at ${this.getDisplayAltitude(this.rover.targetX).toFixed(0)}m`;
        causeExplanation = `Blue (Hill Climbing) is paralyzed at the False Summit! ${res.causeExplanation}`;
        forecastText = 'Watch Orange cross the valley while Blue stays behind.';
      } else {
        verdictText = '⚔️ Neck-and-Neck Climb!';
        causeExplanation = 'Both rovers climb the first hill together because every step is uphill.';
        forecastText = 'Once they hit the False Summit, Blue will freeze while Orange leaps into the valley!';
      }
    }

    this.updateTelemetry({
      decision: this.rover.status,
      verdictText,
      causeExplanation,
      forecastText
    });

    this.pushHistory(verdictText, causeExplanation, forecastText);
  }

  stepSA(curX, rightX, deltaR) {
    if (deltaR > 0) {
      this.rover.targetX = rightX;
      this.rover.status = 'climbing';
      this.temperature = Math.max(0, this.temperature * this.coolingRate);
      return {
        verdictText: `Ascending uphill (ΔE = +${deltaR.toFixed(1)}m)`,
        causeExplanation: `Uphill move improves altitude. Accepted 100% (T cools to ${this.temperature.toFixed(0)}°).`,
        forecastText: this.getForecastText(rightX)
      };
    }

    // Downhill move: Metropolis rule
    const delta = deltaR;
    if (this.temperature < 1.5) {
      this.rover.status = 'frozen';
      this.setRunning(false);
      return {
        verdictText: `❄️ FROZEN AT FALSE SUMMIT! (T = ${this.temperature.toFixed(1)}°)`,
        causeExplanation:
          'Temperature is too cold to accept a downhill drop! Without heat, Simulated Annealing behaves just like greedy Hill Climbing.',
        forecastText: 'Raise the Heat slider (e.g. 75°+) or click "What if T = 95°?" to escape!'
      };
    }

    const scale = this.terrainType === 'chasm' ? 0.75 : 0.65;
    const prob = Math.exp(delta / Math.max(0.1, this.temperature * scale));
    const roll = Math.random();

    if (roll < prob) {
      this.rover.targetX = rightX;
      this.rover.status = 'leaping';
      this.spawnFlameSparks(curX, this.getY(curX));
      this.temperature = Math.max(0.5, this.temperature * this.coolingRate);

      return {
        verdictText: `🔥 Plunging into Valley! (P = ${(prob * 100).toFixed(0)}%)`,
        causeExplanation: `Downhill step (${(delta * 1.85).toFixed(1)}m) accepted! At T = ${this.temperature.toFixed(0)}°, roll ${(roll * 100).toFixed(0)}% < ${(prob * 100).toFixed(0)}%.`,
        forecastText: 'Crossing the dark valley to reach the giant Everest slope!'
      };
    } else {
      this.rover.status = 'cooling';
      this.temperature = Math.max(0.5, this.temperature * this.coolingRate);
      return {
        verdictText: `⏳ Hesitating at edge (P = ${(prob * 100).toFixed(0)}%)`,
        causeExplanation: `Roll ${(roll * 100).toFixed(0)}% ≥ ${(prob * 100).toFixed(0)}%, so this step was skipped while cooling to ${this.temperature.toFixed(0)}°.`,
        forecastText: 'Will try again on the next step unless temperature cools below 1.5°.'
      };
    }
  }

  stepRaceHC() {
    if (this.roverHC.status === 'stuck') return;
    const curElev = this.getElevation(this.roverHC.targetX);
    const nextX = Math.min(this.canvas.width - 60, this.roverHC.targetX + this.stepSize);
    const forwardElev = this.getElevation(nextX);
    if (forwardElev > curElev + 0.05) {
      this.roverHC.targetX = nextX;
      this.roverHC.status = 'climbing';
    } else {
      this.roverHC.status = 'stuck';
    }
  }

  pushHistory(verdictText, causeExplanation, forecastText) {
    this.history.push({
      step: this.stepIndex,
      x: this.rover.targetX,
      hcX: this.roverHC.targetX,
      elevation: this.getElevation(this.rover.targetX),
      temp: this.temperature,
      status: this.rover.status,
      hcStatus: this.roverHC.status,
      verdictText,
      causeExplanation,
      forecastText
    });

    if (this.onTimelineUpdate) {
      this.onTimelineUpdate(this.stepIndex, this.history.length);
    }
  }

  updateTelemetry(override = {}) {
    const curX = this.rover.targetX;
    const curElev = this.getDisplayAltitude(curX);
    const deltaL = this.getDisplayAltitude(Math.max(50, curX - this.stepSize)) - curElev;
    const deltaR = this.getDisplayAltitude(Math.min(this.canvas.width - 60, curX + this.stepSize)) - curElev;

    this.telemetry = {
      ...this.telemetry,
      curAltitude: curElev,
      leftDelta: deltaL,
      rightDelta: deltaR,
      temperature: this.temperature,
      decision: this.rover.status,
      ...override
    };

    if (this.onTelemetryUpdate) {
      this.onTelemetryUpdate(this.telemetry);
    }
  }

  spawnFlameSparks(x, y) {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 15,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 2 - 1.5,
        vy: -Math.random() * 2.5 - 1,
        life: 1.0,
        decay: 0.04,
        color: Math.random() > 0.3 ? '#ff6b00' : '#ffc000',
        size: Math.random() * 3.5 + 2
      });
    }
  }

  spawnConfetti(everestX = 760) {
    const colors = ['#00d2ff', '#00ff88', '#ffea00', '#ff3366', '#b026ff'];
    for (let i = 0; i < 55; i++) {
      this.particles.push({
        x: everestX + (Math.random() - 0.5) * 80,
        y: this.getY(everestX) - 20,
        vx: (Math.random() - 0.5) * 8,
        vy: -Math.random() * 7 - 3,
        life: 1.0,
        decay: 0.014,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 4 + 2
      });
    }
  }

  startRenderLoop() {
    const loop = () => {
      if (this.running) {
        this.frameCounter++;
        if (this.frameCounter >= this.framesPerStep) {
          this.frameCounter = 0;
          this.step();
        }
      }
      this.updatePhysics();
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  updatePhysics() {
    const dx = this.rover.targetX - this.rover.x;
    this.rover.x += dx * 0.25;
    if (Math.abs(dx) > 0.2) {
      this.rover.wheelRot += dx > 0 ? 0.25 : -0.25;
    }
    const slope = this.getSlope(this.rover.x);
    this.rover.angle += (Math.atan(slope) - this.rover.angle) * 0.25;

    if (this.algorithm === 'race') {
      const dxHC = this.roverHC.targetX - this.roverHC.x;
      this.roverHC.x += dxHC * 0.25;
      if (Math.abs(dxHC) > 0.2) {
        this.roverHC.wheelRot += dxHC > 0 ? 0.25 : -0.25;
      }
      const slopeHC = this.getSlope(this.roverHC.x);
      this.roverHC.angle += (Math.atan(slopeHC) - this.roverHC.angle) * 0.25;
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    this.flagWave += 0.09;
  }

  drawRoundRect(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#040711');
    sky.addColorStop(0.5, '#0a1022');
    sky.addColorStop(1, '#131b34');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Stars
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    [
      [80, 50, 1.2], [190, 80, 1.5], [310, 40, 1.0], [450, 70, 1.3],
      [580, 35, 1.6], [670, 90, 1.1], [820, 45, 1.4], [900, 75, 1.0]
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. Parallax Mountain Silhouette
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - 160);
    ctx.lineTo(200, h - 240);
    ctx.lineTo(400, h - 180);
    ctx.lineTo(600, h - 300);
    ctx.lineTo(760, h - 430);
    ctx.lineTo(w, h - 180);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 4. Main Foreground Mountain Body
    const mtnGrad = ctx.createLinearGradient(0, 50, 0, h);
    mtnGrad.addColorStop(0, '#1a243b');
    mtnGrad.addColorStop(0.4, '#0f172a');
    mtnGrad.addColorStop(1, '#060913');

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, this.getY(0));
    for (let x = 0; x <= w; x += 4) {
      ctx.lineTo(x, this.getY(x));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = mtnGrad;
    ctx.fill();

    // 5. Glowing Topographic Mountain Ridge
    ctx.beginPath();
    ctx.moveTo(0, this.getY(0));
    for (let x = 0; x <= w; x += 4) {
      ctx.lineTo(x, this.getY(x));
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Snowcap on Everest summit
    const everestX = this.getEverestX();
    ctx.beginPath();
    ctx.moveTo(everestX - 60, this.getY(everestX - 60));
    for (let x = everestX - 60; x <= everestX + 60; x += 4) {
      ctx.lineTo(x, this.getY(x));
    }
    ctx.lineTo(everestX + 60, this.getY(everestX + 60) + 25);
    ctx.lineTo(everestX, this.getY(everestX) + 40);
    ctx.lineTo(everestX - 60, this.getY(everestX - 60) + 25);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fill();

    // 6. Landmark Signposts adapted to terrain
    if (this.terrainType === 'double') {
      this.drawSignpost(255, this.getY(255), '⚠️ TRAP #1', 'False Peak 1', '#f59e0b');
      this.drawSignpost(465, this.getY(465), '⚠️ TRAP #2', 'False Peak 2', '#f59e0b');
    } else if (this.terrainType === 'chasm') {
      this.drawSignpost(295, this.getY(295), '⚠️ FALSE SUMMIT', 'Local Trap', '#f59e0b');
      this.drawSignpost(470, this.getY(470) + 12, '🕳️ DEEP CANYON', 'Steep Drop', '#ef4444');
    } else {
      this.drawSignpost(320, this.getY(320), '⚠️ FALSE SUMMIT', 'Local Trap', '#f59e0b');
      this.drawSignpost(475, this.getY(475) + 12, '📉 DARK VALLEY', 'Downhill Barrier', '#ef4444');
    }
    this.drawEverestFlag(everestX, this.getY(everestX));

    // 7. Sensor Ray Overlay
    this.drawSensorHUD();

    // 8. Render Rovers
    if (this.algorithm === 'race') {
      this.drawRover(this.roverHC.x, this.getY(this.roverHC.x), this.roverHC.angle, this.roverHC.wheelRot, '#00d2ff', false);
      this.drawBadge(
        this.roverHC.x,
        this.getY(this.roverHC.x) - 38,
        this.roverHC.status === 'stuck' ? '🛑 Stuck' : '🔵 HC',
        '#00d2ff'
      );

      this.drawRover(this.rover.x, this.getY(this.rover.x), this.rover.angle, this.rover.wheelRot, '#ff6b00', this.rover.status === 'leaping');
      this.drawBadge(
        this.rover.x,
        this.getY(this.rover.x) - 38,
        this.rover.status === 'victory' ? '🏆 Winner!' : '🔥 SA',
        '#ff6b00'
      );
    } else {
      const isHot = this.rover.status === 'leaping' || (this.algorithm === 'sa' && this.temperature > 40);
      const color = this.algorithm === 'hc' ? '#00d2ff' : '#ff6b00';
      this.drawRover(this.rover.x, this.getY(this.rover.x), this.rover.angle, this.rover.wheelRot, color, isHot);

      let badgeText = '';
      let badgeColor = color;
      if (this.rover.status === 'stuck') {
        badgeText = '🛑 TRAPPED AT FALSE SUMMIT';
        badgeColor = '#ef4444';
      } else if (this.rover.status === 'frozen') {
        badgeText = '❄️ FROZEN (NO HEAT LEFT)';
        badgeColor = '#38bdf8';
      } else if (this.rover.status === 'leaping') {
        badgeText = '🔥 PLUNGING INTO VALLEY';
        badgeColor = '#ff6b00';
      } else if (this.rover.status === 'victory') {
        badgeText = '🏆 EVEREST CONQUERED!';
        badgeColor = '#10b981';
      }

      if (badgeText) {
        this.drawBadge(this.rover.x, this.getY(this.rover.x) - 45, badgeText, badgeColor);
      }
    }

    // 9. Particles
    this.particles.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.fill();
      ctx.globalAlpha = 1.0;
    });
  }

  drawSensorHUD() {
    const ctx = this.ctx;
    const curX = this.rover.x;
    const curY = this.getY(curX);

    const leftX = Math.max(50, curX - 30);
    const leftY = this.getY(leftX);
    const deltaL = this.getElevation(leftX) - this.getElevation(curX);

    ctx.beginPath();
    ctx.moveTo(curX, curY - 12);
    ctx.lineTo(leftX, leftY);
    ctx.strokeStyle = deltaL > 0 ? 'rgba(34, 197, 94, 0.7)' : 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    const rightX = Math.min(this.canvas.width - 60, curX + 30);
    const rightY = this.getY(rightX);
    const deltaR = this.getElevation(rightX) - this.getElevation(curX);

    ctx.beginPath();
    ctx.moveTo(curX, curY - 12);
    ctx.lineTo(rightX, rightY);
    ctx.strokeStyle = deltaR > 0 ? 'rgba(34, 197, 94, 0.7)' : 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawRover(x, y, angle, wheelRot, color, isFlaming = false) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (isFlaming) {
      const glow = ctx.createRadialGradient(-10, -10, 5, -10, -10, 32);
      glow.addColorStop(0, 'rgba(255, 107, 0, 0.95)');
      glow.addColorStop(1, 'rgba(255, 107, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(-10, -10, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chassis
    ctx.fillStyle = color;
    this.drawRoundRect(ctx, -20, -16, 40, 11, 4);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cabin
    ctx.fillStyle = 'rgba(10, 15, 30, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(-4, -25);
    ctx.lineTo(10, -25);
    ctx.lineTo(15, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.stroke();

    // Headlight Beam
    const beam = ctx.createLinearGradient(18, -12, 60, -8);
    beam.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
    beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(18, -14);
    ctx.lineTo(65, -24);
    ctx.lineTo(70, 0);
    ctx.lineTo(18, -10);
    ctx.closePath();
    ctx.fill();

    // Wheels
    this.drawWheel(-12, -5, wheelRot);
    this.drawWheel(12, -5, wheelRot);

    ctx.restore();
  }

  drawWheel(wx, wy, rot) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(rot);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawSignpost(x, y, title, subtitle, color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x - 2, y, 4, 25);

    const w = 120;
    const h = 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    this.drawRoundRect(ctx, x - w / 2, y - h, w, h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, x, y - h + 13);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '8.5px sans-serif';
    ctx.fillText(subtitle, x, y - h + 24);
  }

  drawEverestFlag(x, y) {
    const ctx = this.ctx;
    const poleH = 45;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - 1.5, y - poleH, 3, poleH);

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, y - poleH, 4, 0, Math.PI * 2);
    ctx.fill();

    const wave = Math.sin(this.flagWave) * 4;
    ctx.beginPath();
    ctx.moveTo(x + 1.5, y - poleH);
    ctx.quadraticCurveTo(x + 22, y - poleH - 4 + wave, x + 40, y - poleH + 4 + wave);
    ctx.lineTo(x + 1.5, y - poleH + 20);
    ctx.closePath();

    ctx.fillStyle = '#10b981';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🚩 EVEREST (Global Peak)', x, y - poleH - 10);
  }

  drawBadge(x, y, text, color) {
    const ctx = this.ctx;
    ctx.font = 'bold 11px sans-serif';
    const textW = ctx.measureText(text).width;
    const pad = 10;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    this.drawRoundRect(ctx, x - (textW + pad * 2) / 2, y - 20, textW + pad * 2, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - 5);
  }
}
