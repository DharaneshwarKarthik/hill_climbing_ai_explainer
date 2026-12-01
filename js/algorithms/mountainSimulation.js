/**
 * Mountain Simulation Engine
 * Controls the step-by-step logic for Hill Climbing and Simulated Annealing
 * on the 1D mountain landscape, generating real-time thought bubbles,
 * sensor probe telemetry, and educational explanations.
 */

export class MountainSimulationEngine {
  constructor(visualizer, options = {}) {
    this.vis = visualizer;
    this.algorithm = options.algorithm || 'hillClimbing'; // 'hillClimbing' or 'simulatedAnnealing'
    this.stepSize = options.stepSize || 18; // pixels step
    this.temp = options.initialTemp || 45.0;
    this.initialTemp = this.temp;
    this.coolingRate = options.coolingRate || 0.95;

    this.iteration = 0;
    this.status = 'ready'; // 'ready', 'climbing', 'stuck', 'escaping', 'cooled', 'victory'
    this.stuckCount = 0;

    this.onStepCallback = options.onStepCallback || null;
  }

  reset(startX = 160) {
    this.iteration = 0;
    this.status = 'ready';
    this.stuckCount = 0;
    this.temp = this.initialTemp;
    this.vis.setPosition(startX, true);
    this.vis.setSensorProbes(null);
    this.vis.setThought("Ready at the mountain base!", "🚗", "neutral", "Select an algorithm and click 'Play' or 'Step'.");
  }

  setAlgorithm(algo) {
    this.algorithm = algo;
  }

  setTemperature(t) {
    this.temp = t;
    this.initialTemp = t;
  }

  step() {
    this.iteration++;
    const curX = this.vis.currentX;
    const curElevation = this.vis.getElevation(curX);

    // Check if already at Global Summit (x ~ 750 to 800)
    if (Math.abs(curX - 770) < 15) {
      this.status = 'victory';
      this.vis.setThought(
        "🏆 GLOBAL SUMMIT CONQUERED!",
        "🎉",
        "success",
        `Reached the peak at 880m elevation in ${this.iteration} steps!`
      );
      this.vis.addCelebrationConfetti();
      return { status: 'victory', x: curX, elevation: curElevation, temp: this.temp };
    }

    // Evaluate left and right neighbor moves
    const leftX = Math.max(50, curX - this.stepSize);
    const rightX = Math.min(this.vis.canvas.width - 60, curX + this.stepSize);

    const leftElevation = this.vis.getElevation(leftX);
    const rightElevation = this.vis.getElevation(rightX);

    const deltaLeft = leftElevation - curElevation;
    const deltaRight = rightElevation - curElevation;

    // Send sensor probe beams to visualizer
    this.vis.setSensorProbes({
      left: { x: leftX, delta: deltaLeft },
      right: { x: rightX, delta: deltaRight }
    });

    let result = null;
    if (this.algorithm === 'hillClimbing') {
      result = this.stepHillClimbing(curX, curElevation, leftX, deltaLeft, rightX, deltaRight);
    } else {
      result = this.stepSimulatedAnnealing(curX, curElevation, leftX, deltaLeft, rightX, deltaRight);
    }

    if (this.onStepCallback) {
      this.onStepCallback(result);
    }

    return result;
  }

  stepHillClimbing(curX, curElev, leftX, deltaL, rightX, deltaR) {
    // Greedy rule: strictly pick the best positive delta
    if (deltaR > 0 && deltaR >= deltaL) {
      // Move right uphill
      this.status = 'climbing';
      this.vis.setPosition(rightX);
      this.vis.setThought(
        `Climbing uphill! (ΔE = +${deltaR.toFixed(1)})`,
        "🧗",
        "neutral",
        "Greedy rule: Right neighbor is higher, driving forward!"
      );
      return { status: 'climbing', x: rightX, delta: deltaR, temp: 0 };
    } else if (deltaL > 0 && deltaL > deltaR) {
      // Move left uphill
      this.status = 'climbing';
      this.vis.setPosition(leftX);
      this.vis.setThought(
        `Climbing uphill! (ΔE = +${deltaL.toFixed(1)})`,
        "🧗",
        "neutral",
        "Greedy rule: Left neighbor is higher, backing up!"
      );
      return { status: 'climbing', x: leftX, delta: deltaL, temp: 0 };
    } else {
      // TRAPPED! Both left and right are downhill (ΔE <= 0)
      this.stuckCount++;
      this.status = 'stuck';
      this.vis.setThought(
        "🛑 TRAPPED IN LOCAL OPTIMA!",
        "😭",
        "stuck",
        `Left is ${deltaL.toFixed(1)}m lower, Right is ${deltaR.toFixed(1)}m lower. Hill Climbing never accepts worse moves!`
      );
      return { status: 'stuck', x: curX, delta: 0, temp: 0 };
    }
  }

  stepSimulatedAnnealing(curX, curElev, leftX, deltaL, rightX, deltaR) {
    // If there is an obvious uphill move forward toward the goal, take it
    if (deltaR > 0) {
      this.status = 'climbing';
      this.vis.setPosition(rightX);
      this.vis.setThought(
        `Ascending uphill! (ΔE = +${deltaR.toFixed(1)})`,
        "🚀",
        "neutral",
        `Uphill move accepted with 100% certainty at T = ${this.temp.toFixed(1)}°`
      );
      this.coolDown();
      return { status: 'climbing', x: rightX, delta: deltaR, temp: this.temp, accepted: true };
    }

    // At the False Summit or facing downhill: deltaR is negative!
    // Downhill move requires Metropolis evaluation
    const delta = deltaR; // Proposing to plunge into the valley
    const prob = Math.exp(delta / Math.max(0.01, this.temp));
    const roll = Math.random();

    if (roll < prob) {
      // ACCEPTED DOWNHILL MOVE!
      this.status = 'escaping';
      this.vis.setPosition(rightX);
      this.vis.addThermalParticles(8);
      this.vis.setThought(
        "⚡ ESCAPING LOCAL TRAP!",
        "🔥",
        "hot",
        `ΔE = ${delta.toFixed(1)}m. At T=${this.temp.toFixed(1)}°, P=${(prob * 100).toFixed(0)}%. Roll ${(roll * 100).toFixed(0)}% < P → Plunging into valley!`
      );
      this.coolDown();
      return { status: 'escaping', x: rightX, delta: delta, temp: this.temp, prob, roll, accepted: true };
    } else {
      // REJECTED DOWNHILL MOVE
      this.vis.setThought(
        "🥶 Too cold to cross barrier",
        "🧊",
        "stuck",
        `ΔE = ${delta.toFixed(1)}m. At T=${this.temp.toFixed(1)}°, P=${(prob * 100).toFixed(0)}%. Roll ${(roll * 100).toFixed(0)}% ≥ P → Rejected.`
      );
      this.coolDown();
      return { status: 'cooling', x: curX, delta: delta, temp: this.temp, prob, roll, accepted: false };
    }
  }

  coolDown() {
    this.temp = Math.max(0.1, this.temp * this.coolingRate);
  }
}

