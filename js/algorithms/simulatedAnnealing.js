/**
 * Simulated Annealing Algorithm Implementation
 * Incorporates:
 * - Configurable initial temperature T0 and minimum temperature Tmin
 * - Multiple cooling schedules (Exponential, Linear, Logarithmic, Cauchy)
 * - Metropolis-Hastings acceptance criterion: P = exp(ΔE / T)
 * - Full telemetry: ΔE, T, P(accept), random roll r, acceptance reason
 */

export class SimulatedAnnealingOptimizer {
  constructor(options = {}) {
    this.landscape = options.landscape;
    this.initialTemp = options.initialTemp !== undefined ? options.initialTemp : 20.0;
    this.minTemp = options.minTemp !== undefined ? options.minTemp : 0.01;
    this.coolingRate = options.coolingRate !== undefined ? options.coolingRate : 0.96;
    this.coolingSchedule = options.coolingSchedule || 'exponential'; // 'exponential', 'linear', 'logarithmic', 'fast'
    this.stepSize = options.stepSize || 0.45;
    this.adaptiveStep = options.adaptiveStep !== undefined ? options.adaptiveStep : true;

    this.temp = this.initialTemp;
    this.iteration = 0;
    this.evaluations = 0;
    this.acceptedWorseCount = 0;
    this.acceptedBetterCount = 0;
    this.rejectedCount = 0;

    this.status = 'ready'; // 'ready', 'exploring', 'cooling', 'frozen'
    this.current = null;
    this.bestSoFar = null;
    this.history = [];

    // Rolling acceptance rate window (last 20 steps)
    this.recentDecisions = [];

    if (options.startPos) {
      this.init(options.startPos);
    }
  }

  init(pos) {
    const z = this.landscape.fn(pos.x, pos.y);
    this.current = { x: pos.x, y: pos.y, z };
    this.bestSoFar = { ...this.current };
    this.temp = this.initialTemp;
    this.iteration = 0;
    this.evaluations = 1;
    this.acceptedWorseCount = 0;
    this.acceptedBetterCount = 0;
    this.rejectedCount = 0;
    this.status = 'exploring';
    this.recentDecisions = [];
    this.history = [{ ...this.current, temp: this.temp, step: 0, status: 'start' }];
  }

  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  computeNextTemperature() {
    switch (this.coolingSchedule) {
      case 'linear':
        const deltaT = (this.initialTemp - this.minTemp) / 300;
        return Math.max(this.minTemp, this.temp - deltaT);

      case 'logarithmic':
        return Math.max(this.minTemp, this.initialTemp / Math.log(this.iteration + 2));

      case 'fast':
        return Math.max(this.minTemp, this.initialTemp / (1 + 0.05 * this.iteration));

      case 'exponential':
      default:
        return Math.max(this.minTemp, this.temp * this.coolingRate);
    }
  }

  // Generates a candidate neighbor state
  generateNeighbor() {
    // If adaptiveStep is enabled, neighborhood radius shrinks slightly as system cools
    let effectiveStep = this.stepSize;
    if (this.adaptiveStep) {
      const tempRatio = Math.max(0.2, this.temp / this.initialTemp);
      effectiveStep = this.stepSize * (0.4 + 0.6 * tempRatio);
    }

    const angle = Math.random() * 2 * Math.PI;
    const r = (Math.random() * 0.7 + 0.3) * effectiveStep;
    const { xMin, xMax, yMin, yMax } = this.landscape.domain;
    const x = this.clamp(this.current.x + r * Math.cos(angle), xMin, xMax);
    const y = this.clamp(this.current.y + r * Math.sin(angle), yMin, yMax);
    const z = this.landscape.fn(x, y);
    this.evaluations++;
    return { x, y, z };
  }

  step() {
    if (!this.current) return null;

    if (this.temp <= this.minTemp) {
      this.status = 'frozen';
      return {
        status: 'frozen',
        current: this.current,
        bestSoFar: this.bestSoFar,
        temp: this.temp,
        acceptanceProb: 0,
        candidates: [],
        reason: `System has frozen (T ≤ ${this.minTemp}). Optimization finished! Best summit reached: ${this.bestSoFar.z.toFixed(3)}.`
      };
    }

    this.iteration++;

    // 1. Propose neighbor state
    const candidate = this.generateNeighbor();
    const deltaE = candidate.z - this.current.z; // For maximization: positive is better

    let accepted = false;
    let acceptanceProb = 1.0;
    const randomRoll = Math.random();
    let moveType = '';
    let reason = '';

    // 2. Metropolis-Hastings Acceptance Criterion
    if (deltaE > 0) {
      // Strictly better move: unconditionally accepted
      accepted = true;
      acceptanceProb = 1.0;
      moveType = 'better';
      this.acceptedBetterCount++;
      reason = `ΔE = +${deltaE.toFixed(3)} (higher altitude). Deterministically accepted (P = 100%).`;
    } else {
      // Worse move: Metropolis acceptance with probability exp(ΔE / T)
      // Because deltaE <= 0, deltaE / T <= 0, so exp(deltaE / T) in (0, 1]
      acceptanceProb = Math.exp(deltaE / Math.max(0.00001, this.temp));
      if (randomRoll < acceptanceProb) {
        accepted = true;
        moveType = 'worse_accepted';
        this.acceptedWorseCount++;
        reason = `ΔE = ${deltaE.toFixed(3)} (lower altitude). At T = ${this.temp.toFixed(2)}, P = ${(acceptanceProb * 100).toFixed(1)}%. Dice rolled ${(randomRoll * 100).toFixed(1)}% < P → ACCEPTED worse state to escape local trap!`;
      } else {
        accepted = false;
        moveType = 'worse_rejected';
        this.rejectedCount++;
        reason = `ΔE = ${deltaE.toFixed(3)} (lower altitude). At T = ${this.temp.toFixed(2)}, P = ${(acceptanceProb * 100).toFixed(1)}%. Dice rolled ${(randomRoll * 100).toFixed(1)}% ≥ P → REJECTED.`;
      }
    }

    // Track rolling decision history for acceptance rate
    this.recentDecisions.push(accepted ? 1 : 0);
    if (this.recentDecisions.length > 20) {
      this.recentDecisions.shift();
    }

    // 3. Update state if accepted
    const candidateReport = {
      ...candidate,
      delta: deltaE,
      accepted,
      status: moveType,
      acceptanceProb,
      randomRoll
    };

    if (accepted) {
      this.current = { x: candidate.x, y: candidate.y, z: candidate.z };
      this.history.push({
        ...this.current,
        temp: this.temp,
        step: this.iteration,
        status: moveType
      });
      if (this.current.z > this.bestSoFar.z) {
        this.bestSoFar = { ...this.current };
      }
    }

    // 4. Cool down temperature according to schedule
    const prevTemp = this.temp;
    this.temp = this.computeNextTemperature();

    this.status = this.temp <= this.minTemp ? 'frozen' : (this.temp < this.initialTemp * 0.3 ? 'cooling' : 'exploring');

    const acceptanceRate = (this.recentDecisions.reduce((a, b) => a + b, 0) / this.recentDecisions.length) * 100;

    return {
      current: this.current,
      bestSoFar: this.bestSoFar,
      candidate: candidateReport,
      candidates: [candidateReport],
      accepted,
      delta: deltaE,
      temp: this.temp,
      prevTemp,
      acceptanceProb,
      randomRoll,
      moveType,
      status: this.status,
      acceptanceRate,
      reason
    };
  }
}

