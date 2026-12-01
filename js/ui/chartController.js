/**
 * Real-time Convergence and Metric Chart Controller
 * Draws real-time convergence trajectories: Altitude vs Iteration,
 * Temperature decay, and comparison curves in Race Mode.
 */

export class ConvergenceChartController {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');

    this.dataPoints = {
      primary: [],     // { iter, val, bestVal, temp, accepted, isWorseAccepted }
      secondary: []    // for race mode
    };

    this.maxPoints = 200;
  }

  reset() {
    this.dataPoints.primary = [];
    this.dataPoints.secondary = [];
    this.render();
  }

  addDataPoint(mode, point) {
    if (mode === 'race') {
      if (point.hc) {
        this.dataPoints.primary.push({
          iter: point.iteration,
          val: point.hc.current.z,
          bestVal: point.hc.bestSoFar.z
        });
      }
      if (point.sa) {
        this.dataPoints.secondary.push({
          iter: point.iteration,
          val: point.sa.current.z,
          bestVal: point.sa.bestSoFar.z,
          temp: point.sa.temp
        });
      }
    } else {
      this.dataPoints.primary.push({
        iter: point.iteration,
        val: point.current.z,
        bestVal: point.bestSoFar.z,
        temp: point.temp,
        accepted: point.accepted,
        isWorseAccepted: point.moveType === 'worse_accepted'
      });
    }

    if (this.dataPoints.primary.length > this.maxPoints) {
      this.dataPoints.primary.shift();
    }
    if (this.dataPoints.secondary.length > this.maxPoints) {
      this.dataPoints.secondary.shift();
    }

    this.render(mode);
  }

  render(mode = 'single') {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const padding = { top: 20, right: 35, bottom: 25, left: 45 };

    ctx.clearRect(0, 0, w, h);

    // Dark sleek background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    const plotW = w - padding.left - padding.right;
    const plotH = h - padding.top - padding.bottom;

    // Draw grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (i / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.stroke();
    }

    const primary = this.dataPoints.primary;
    const secondary = this.dataPoints.secondary;
    if (primary.length < 2 && secondary.length < 2) {
      // Empty state prompt
      ctx.fillStyle = '#64748b';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Real-time altitude & convergence curve will plot here...', w / 2, h / 2);
      return;
    }

    // Determine min and max values for auto-scaling
    let minVal = Infinity;
    let maxVal = -Infinity;

    primary.forEach(p => {
      if (p.val < minVal) minVal = p.val;
      if (p.bestVal > maxVal) maxVal = p.bestVal;
    });
    secondary.forEach(p => {
      if (p.val < minVal) minVal = p.val;
      if (p.bestVal > maxVal) maxVal = p.bestVal;
    });

    if (minVal === Infinity) minVal = 0;
    if (maxVal === -Infinity) maxVal = 10;
    const range = Math.max(0.5, maxVal - minVal);
    minVal -= range * 0.1;
    maxVal += range * 0.1;
    const fullRange = maxVal - minVal;

    const valToY = (v) => padding.top + plotH - ((v - minVal) / fullRange) * plotH;
    const indexToX = (idx, total) => padding.left + (idx / Math.max(1, total - 1)) * plotW;

    // Y Axis Labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(maxVal.toFixed(1), padding.left - 6, padding.top + 8);
    ctx.fillText(((maxVal + minVal) / 2).toFixed(1), padding.left - 6, padding.top + plotH / 2);
    ctx.fillText(minVal.toFixed(1), padding.left - 6, padding.top + plotH);

    // 1. Draw Primary Series (Hill Climbing or Single Agent)
    if (primary.length >= 2) {
      // Draw Best-so-far line (dashed green)
      ctx.beginPath();
      for (let i = 0; i < primary.length; i++) {
        const x = indexToX(i, primary.length);
        const y = valToY(primary[i].bestVal);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Current Altitude line (solid cyan)
      ctx.beginPath();
      for (let i = 0; i < primary.length; i++) {
        const x = indexToX(i, primary.length);
        const y = valToY(primary[i].val);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = mode === 'race' ? '#00f0ff' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 2. Draw Secondary Series (Simulated Annealing in Race Mode)
    if (mode === 'race' && secondary.length >= 2) {
      // Draw SA Best-so-far line (dashed gold)
      ctx.beginPath();
      for (let i = 0; i < secondary.length; i++) {
        const x = indexToX(i, secondary.length);
        const y = valToY(secondary[i].bestVal);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw SA Current Altitude line (solid orange)
      ctx.beginPath();
      for (let i = 0; i < secondary.length; i++) {
        const x = indexToX(i, secondary.length);
        const y = valToY(secondary[i].val);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#ff9900';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Legend
    ctx.textAlign = 'left';
    ctx.font = '10px sans-serif';
    if (mode === 'race') {
      ctx.fillStyle = '#00f0ff';
      ctx.fillText('■ Hill Climbing', padding.left + 10, padding.top + 12);
      ctx.fillStyle = '#ff9900';
      ctx.fillText('■ Simulated Annealing', padding.left + 110, padding.top + 12);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('■ Current Height f(x, y)', padding.left + 10, padding.top + 12);
      ctx.fillStyle = '#22c55e';
      ctx.fillText('--- Best Found', padding.left + 140, padding.top + 12);
    }
  }
}

