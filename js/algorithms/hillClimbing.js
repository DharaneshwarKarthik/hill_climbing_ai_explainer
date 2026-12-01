/**
 * Hill Climbing Algorithm Implementations
 * Variants:
 * 1. Simple (First-Choice) Hill Climbing
 * 2. Steepest-Ascent Hill Climbing (Greedy Best-Neighbor)
 * 3. Stochastic Hill Climbing
 * 4. Random Restart Hill Climbing
 */

export class HillClimbingOptimizer {
  constructor(options = {}) {
    this.landscape = options.landscape;
    this.variant = options.variant || 'steepest'; // 'simple', 'steepest', 'stochastic', 'random_restart'
    this.stepSize = options.stepSize || 0.35;
    this.numNeighbors = options.numNeighbors || 12; // for steepest ascent
    this.maxStagnantSteps = options.maxStagnantSteps || 15;
    this.maxRestarts = options.maxRestarts || 5;

    this.restartsCount = 0;
    this.stagnantCount = 0;
    this.iteration = 0;
    this.status = 'ready'; // 'ready', 'climbing', 'stuck', 'restarting', 'converged'
    
    this.current = null;
    this.bestSoFar = null;
    this.history = [];
    this.evaluations = 0;

    if (options.startPos) {
      this.init(options.startPos);
    }
  }

  init(pos) {
    const z = this.landscape.fn(pos.x, pos.y);
    this.current = { x: pos.x, y: pos.y, z };
    this.bestSoFar = { ...this.current };
    this.iteration = 0;
    this.evaluations = 1;
    this.stagnantCount = 0;
    this.restartsCount = 0;
    this.status = 'climbing';
    this.history = [{ ...this.current, step: 0, status: 'start' }];
  }

  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  // Generate random neighbor within stepSize radius
  sampleNeighbor(pos, customStepSize = this.stepSize) {
    const angle = Math.random() * 2 * Math.PI;
    const r = (Math.random() * 0.7 + 0.3) * customStepSize;
    const { xMin, xMax, yMin, yMax } = this.landscape.domain;
    const x = this.clamp(pos.x + r * Math.cos(angle), xMin, xMax);
    const y = this.clamp(pos.y + r * Math.sin(angle), yMin, yMax);
    const z = this.landscape.fn(x, y);
    this.evaluations++;
    return { x, y, z, dx: x - pos.x, dy: y - pos.y };
  }

  step() {
    if (!this.current) return null;
    if (this.status === 'converged' || (this.status === 'stuck' && this.variant !== 'random_restart')) {
      return {
        status: this.status,
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates: [],
        reason: 'Search terminated. Trapped at local peak; Hill Climbing never accepts worse moves.'
      };
    }

    this.iteration++;
    let result = null;

    switch (this.variant) {
      case 'simple':
        result = this.stepSimple();
        break;
      case 'stochastic':
        result = this.stepStochastic();
        break;
      case 'random_restart':
        result = this.stepRandomRestart();
        break;
      case 'steepest':
      default:
        result = this.stepSteepest();
        break;
    }

    if (this.current.z > this.bestSoFar.z) {
      this.bestSoFar = { ...this.current };
    }

    return result;
  }

  /**
   * Steepest Ascent: Evaluates N neighbors, moves to the highest strictly better neighbor.
   */
  stepSteepest() {
    const candidates = [];
    let bestNeighbor = null;
    let maxDelta = 0;

    for (let i = 0; i < this.numNeighbors; i++) {
      const neighbor = this.sampleNeighbor(this.current);
      const delta = neighbor.z - this.current.z;
      const candidate = {
        ...neighbor,
        delta,
        accepted: false,
        status: delta > 0 ? 'better' : 'worse'
      };

      if (delta > maxDelta) {
        maxDelta = delta;
        bestNeighbor = candidate;
      }
      candidates.push(candidate);
    }

    if (bestNeighbor && maxDelta > 0.0001) {
      bestNeighbor.accepted = true;
      bestNeighbor.status = 'selected';
      this.current = { x: bestNeighbor.x, y: bestNeighbor.y, z: bestNeighbor.z };
      this.stagnantCount = 0;
      this.status = 'climbing';
      this.history.push({ ...this.current, step: this.iteration, status: 'accepted' });

      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates,
        acceptedMove: bestNeighbor,
        delta: maxDelta,
        status: 'climbing',
        reason: `Evaluated ${this.numNeighbors} directions. Found strictly better neighbor with ΔE = +${maxDelta.toFixed(3)}. Moved uphill!`
      };
    } else {
      this.stagnantCount++;
      this.status = 'stuck';
      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates,
        acceptedMove: null,
        delta: 0,
        status: 'stuck',
        reason: `All ${this.numNeighbors} neighboring points are lower (ΔE ≤ 0). Trapped at a local optimum! Greedy hill climbing cannot descend.`
      };
    }
  }

  /**
   * Simple (First Choice) Hill Climbing: Accepts first neighbor that is uphill.
   */
  stepSimple() {
    const candidates = [];
    let accepted = null;
    const maxTries = 15;

    for (let i = 0; i < maxTries; i++) {
      const neighbor = this.sampleNeighbor(this.current);
      const delta = neighbor.z - this.current.z;
      const candidate = {
        ...neighbor,
        delta,
        accepted: false,
        status: delta > 0 ? 'better' : 'worse'
      };
      candidates.push(candidate);

      if (delta > 0.0001) {
        candidate.accepted = true;
        candidate.status = 'selected';
        accepted = candidate;
        break;
      }
    }

    if (accepted) {
      this.current = { x: accepted.x, y: accepted.y, z: accepted.z };
      this.stagnantCount = 0;
      this.status = 'climbing';
      this.history.push({ ...this.current, step: this.iteration, status: 'accepted' });

      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates,
        acceptedMove: accepted,
        delta: accepted.delta,
        status: 'climbing',
        reason: `Found uphill neighbor on attempt #${candidates.length} with ΔE = +${accepted.delta.toFixed(3)}. Immediately accepted!`
      };
    } else {
      this.stagnantCount++;
      this.status = 'stuck';
      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates,
        acceptedMove: null,
        delta: 0,
        status: 'stuck',
        reason: `Sampled ${maxTries} neighbors; none were higher. Stuck at local summit.`
      };
    }
  }

  /**
   * Stochastic Hill Climbing: Picks randomly among uphill moves weighted by slope.
   */
  stepStochastic() {
    const candidates = [];
    const uphillCandidates = [];

    for (let i = 0; i < this.numNeighbors; i++) {
      const neighbor = this.sampleNeighbor(this.current);
      const delta = neighbor.z - this.current.z;
      const candidate = {
        ...neighbor,
        delta,
        accepted: false,
        status: delta > 0 ? 'better' : 'worse'
      };
      candidates.push(candidate);
      if (delta > 0.0001) {
        uphillCandidates.push(candidate);
      }
    }

    if (uphillCandidates.length > 0) {
      // Roulette wheel selection based on delta
      const totalDelta = uphillCandidates.reduce((acc, c) => acc + c.delta, 0);
      let rand = Math.random() * totalDelta;
      let chosen = uphillCandidates[0];
      for (const cand of uphillCandidates) {
        rand -= cand.delta;
        if (rand <= 0) {
          chosen = cand;
          break;
        }
      }

      chosen.accepted = true;
      chosen.status = 'selected';
      this.current = { x: chosen.x, y: chosen.y, z: chosen.z };
      this.stagnantCount = 0;
      this.status = 'climbing';
      this.history.push({ ...this.current, step: this.iteration, status: 'accepted' });

      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates,
        acceptedMove: chosen,
        delta: chosen.delta,
        status: 'climbing',
        reason: `Found ${uphillCandidates.length} uphill candidates. Stochastically selected neighbor with ΔE = +${chosen.delta.toFixed(3)}.`
      };
    } else {
      this.status = 'stuck';
      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates,
        acceptedMove: null,
        delta: 0,
        status: 'stuck',
        reason: `Zero uphill neighbors available out of ${this.numNeighbors}. Stuck at local peak.`
      };
    }
  }

  /**
   * Random Restart Hill Climbing: If stuck, re-initializes randomly across domain.
   */
  stepRandomRestart() {
    if (this.status === 'stuck') {
      if (this.restartsCount >= this.maxRestarts) {
        this.status = 'converged';
        return {
          current: this.current,
          bestSoFar: this.bestSoFar,
          candidates: [],
          status: 'converged',
          reason: `Max restarts (${this.maxRestarts}) reached. Best summit found has height ${this.bestSoFar.z.toFixed(3)}.`
        };
      }

      // Re-seed random start
      this.restartsCount++;
      const { xMin, xMax, yMin, yMax } = this.landscape.domain;
      const newX = xMin + Math.random() * (xMax - xMin);
      const newY = yMin + Math.random() * (yMax - yMin);
      const newZ = this.landscape.fn(newX, newY);
      this.current = { x: newX, y: newY, z: newZ };
      this.status = 'climbing';
      this.history.push({ ...this.current, step: this.iteration, status: 'restart' });

      return {
        current: this.current,
        bestSoFar: this.bestSoFar,
        candidates: [],
        acceptedMove: this.current,
        status: 'restarting',
        reason: `Stuck at local peak! Triggered Random Restart #${this.restartsCount}/${this.maxRestarts}. Teleported to new coordinates (${newX.toFixed(2)}, ${newY.toFixed(2)}).`
      };
    }

    return this.stepSteepest();
  }
}

