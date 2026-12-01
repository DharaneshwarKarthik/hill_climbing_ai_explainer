/**
 * Race Manager: Orchestrates side-by-side competition between
 * Hill Climbing and Simulated Annealing on the identical landscape and starting point.
 */

import { HillClimbingOptimizer } from './hillClimbing.js';
import { SimulatedAnnealingOptimizer } from './simulatedAnnealing.js';

export class RaceManager {
  constructor(options = {}) {
    this.landscape = options.landscape;
    this.startPos = options.startPos || this.landscape.defaultStart;
    this.hcOptions = options.hcOptions || {};
    this.saOptions = options.saOptions || {};

    this.hc = new HillClimbingOptimizer({
      landscape: this.landscape,
      startPos: this.startPos,
      ...this.hcOptions
    });

    this.sa = new SimulatedAnnealingOptimizer({
      landscape: this.landscape,
      startPos: this.startPos,
      ...this.saOptions
    });

    this.iteration = 0;
    this.isFinished = false;
    this.winner = null;
  }

  setLandscape(landscape, startPos = null) {
    this.landscape = landscape;
    this.startPos = startPos || landscape.defaultStart;
    this.reset();
  }

  setStartPos(pos) {
    this.startPos = pos;
    this.reset();
  }

  reset() {
    this.iteration = 0;
    this.isFinished = false;
    this.winner = null;

    this.hc.landscape = this.landscape;
    this.hc.init(this.startPos);

    this.sa.landscape = this.landscape;
    this.sa.init(this.startPos);
  }

  step() {
    if (this.isFinished) return null;

    this.iteration++;
    const hcResult = this.hc.step();
    const saResult = this.sa.step();

    const hcDone = this.hc.status === 'stuck' || this.hc.status === 'converged';
    const saDone = this.sa.status === 'frozen';

    if (hcDone && saDone) {
      this.isFinished = true;
      if (Math.abs(this.sa.bestSoFar.z - this.hc.bestSoFar.z) < 0.1) {
        this.winner = 'tie';
      } else if (this.sa.bestSoFar.z > this.hc.bestSoFar.z) {
        this.winner = 'sa';
      } else {
        this.winner = 'hc';
      }
    }

    return {
      iteration: this.iteration,
      hc: {
        current: this.hc.current,
        bestSoFar: this.hc.bestSoFar,
        status: this.hc.status,
        result: hcResult
      },
      sa: {
        current: this.sa.current,
        bestSoFar: this.sa.bestSoFar,
        status: this.sa.status,
        temp: this.sa.temp,
        result: saResult
      },
      isFinished: this.isFinished,
      winner: this.winner
    };
  }
}

