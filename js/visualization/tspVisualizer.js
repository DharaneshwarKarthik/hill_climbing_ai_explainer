/**
 * Discrete TSP (Traveling Salesperson Problem) Visualizer
 * Shows combinatorial optimization using 2-opt swaps with Hill Climbing vs Simulated Annealing.
 */

export class TSPVisualizer {
  constructor(canvasElement, tspProblem) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.tsp = tspProblem;

    this.currentTour = [...this.tsp.initialTour];
    this.bestTour = [...this.currentTour];
    this.bestDistance = this.tsp.calculateTourLength(this.bestTour);
    this.currentDistance = this.bestDistance;

    this.lastCandidate = null;
    this.iteration = 0;
  }

  setProblem(tspProblem) {
    this.tsp = tspProblem;
    this.currentTour = [...this.tsp.initialTour];
    this.bestTour = [...this.currentTour];
    this.bestDistance = this.tsp.calculateTourLength(this.bestTour);
    this.currentDistance = this.bestDistance;
    this.lastCandidate = null;
    this.iteration = 0;
    this.render();
  }

  stepHillClimbing() {
    this.iteration++;
    const neighborTour = this.tsp.generateNeighbor(this.currentTour);
    const neighborDist = this.tsp.calculateTourLength(neighborTour);
    const delta = neighborDist - this.currentDistance; // For minimization: delta < 0 is improvement

    let accepted = false;
    let reason = '';

    if (delta < -0.001) {
      accepted = true;
      this.currentTour = neighborTour;
      this.currentDistance = neighborDist;
      if (neighborDist < this.bestDistance) {
        this.bestTour = [...neighborTour];
        this.bestDistance = neighborDist;
      }
      reason = `Shorter tour found (ΔL = ${delta.toFixed(1)} px). Accepted!`;
    } else {
      reason = `Tour is longer by +${delta.toFixed(1)} px. Hill Climbing strictly rejects.`;
    }

    this.lastCandidate = {
      tour: neighborTour,
      distance: neighborDist,
      accepted,
      delta
    };

    this.render();
    return {
      iteration: this.iteration,
      currentDistance: this.currentDistance,
      bestDistance: this.bestDistance,
      accepted,
      delta,
      reason
    };
  }

  stepSimulatedAnnealing(temp) {
    this.iteration++;
    const neighborTour = this.tsp.generateNeighbor(this.currentTour);
    const neighborDist = this.tsp.calculateTourLength(neighborTour);
    const delta = neighborDist - this.currentDistance; // Minimization: negative is improvement

    let accepted = false;
    let acceptanceProb = 1.0;
    const roll = Math.random();
    let reason = '';

    if (delta < 0) {
      accepted = true;
      reason = `Shorter tour found (ΔL = ${delta.toFixed(1)} px). Accepted (P = 100%).`;
    } else {
      // Minimization: P = exp(-delta / T)
      acceptanceProb = Math.exp(-delta / Math.max(0.1, temp * 15));
      if (roll < acceptanceProb) {
        accepted = true;
        reason = `Longer tour (+${delta.toFixed(1)} px) accepted via Boltzmann probability (P = ${(acceptanceProb * 100).toFixed(1)}%, Roll = ${(roll * 100).toFixed(1)}%) to untangle path!`;
      } else {
        accepted = false;
        reason = `Longer tour rejected (P = ${(acceptanceProb * 100).toFixed(1)}%, Roll = ${(roll * 100).toFixed(1)}%).`;
      }
    }

    if (accepted) {
      this.currentTour = neighborTour;
      this.currentDistance = neighborDist;
      if (neighborDist < this.bestDistance) {
        this.bestTour = [...neighborTour];
        this.bestDistance = neighborDist;
      }
    }

    this.lastCandidate = {
      tour: neighborTour,
      distance: neighborDist,
      accepted,
      delta,
      acceptanceProb,
      roll
    };

    this.render();
    return {
      iteration: this.iteration,
      currentDistance: this.currentDistance,
      bestDistance: this.bestDistance,
      accepted,
      delta,
      acceptanceProb,
      roll,
      reason
    };
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cities = this.tsp.cities;

    // Dark sleek background
    ctx.fillStyle = '#0c0f17';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 1. Draw proposed candidate path in dashed line if rejected
    if (this.lastCandidate && !this.lastCandidate.accepted) {
      ctx.beginPath();
      const candTour = this.lastCandidate.tour;
      for (let i = 0; i < candTour.length; i++) {
        const c1 = cities[candTour[i]];
        const c2 = cities[candTour[(i + 1) % candTour.length]];
        if (i === 0) ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
      }
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)'; // Red dashed
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Draw current tour path
    if (this.currentTour.length > 0) {
      ctx.beginPath();
      for (let i = 0; i < this.currentTour.length; i++) {
        const c1 = cities[this.currentTour[i]];
        const c2 = cities[this.currentTour[(i + 1) % this.currentTour.length]];
        if (i === 0) ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
      }
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // 3. Draw Cities
    for (let i = 0; i < cities.length; i++) {
      const c = cities[i];
      // Outer glow
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, 2 * Math.PI);
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Inner dot
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Index label
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = '9px monospace';
      ctx.fillText(i.toString(), c.x + 8, c.y - 6);
    }

    // 4. Distance Overlay Badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.fillRect(15, 15, 220, 55);
    ctx.strokeRect(15, 15, 220, 55);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    ctx.fillText('CURRENT TOUR LENGTH', 25, 32);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`${this.currentDistance.toFixed(1)} px`, 25, 54);

    ctx.fillStyle = '#10b981';
    ctx.font = '11px monospace';
    ctx.fillText(`Best: ${this.bestDistance.toFixed(1)} px`, 125, 54);
  }
}

