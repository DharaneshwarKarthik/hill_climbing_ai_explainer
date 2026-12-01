/**
 * 2D Topographic Contour & Heatmap Visualizer
 * Renders color elevation heatmaps, contour lines, gradient vector fields,
 * search radius circles, and real-time agent trajectories.
 */

export class Contour2DVisualizer {
  constructor(canvasElement, onUserClickPosition = null) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.onUserClickPosition = onUserClickPosition;

    this.landscape = null;
    this.cachedHeatmap = null;
    this.showGradientField = true;
    this.showContours = true;

    this.agentTrails = {
      primary: [],
      secondary: []
    };

    this.initEvents();
  }

  initEvents() {
    this.canvas.addEventListener('click', (e) => {
      if (!this.landscape || !this.onUserClickPosition) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      const mathPos = this.pixelToMath(px, py);
      this.onUserClickPosition(mathPos);
    });
  }

  setLandscape(landscape) {
    this.landscape = landscape;
    this.clearTrails();
    this.generateHeatmapCache();
    this.render();
  }

  clearTrails() {
    this.agentTrails.primary = [];
    this.agentTrails.secondary = [];
  }

  mathToPixel(x, y) {
    const { xMin, xMax, yMin, yMax } = this.landscape.domain;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const px = ((x - xMin) / (xMax - xMin)) * w;
    const py = (1 - (y - yMin) / (yMax - yMin)) * h; // Invert Y
    return { px, py };
  }

  pixelToMath(px, py) {
    const { xMin, xMax, yMin, yMax } = this.landscape.domain;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const x = xMin + (px / w) * (xMax - xMin);
    const y = yMax - (py / h) * (yMax - yMin);
    return {
      x: Math.max(xMin, Math.min(xMax, x)),
      y: Math.max(yMin, Math.min(yMax, y))
    };
  }

  generateHeatmapCache() {
    if (!this.landscape) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const offCtx = offscreen.getContext('2d');
    const imgData = offCtx.createImageData(w, h);
    const data = imgData.data;

    const { xMin, xMax, yMin, yMax } = this.landscape.domain;

    // First find min and max z
    let minZ = Infinity;
    let maxZ = -Infinity;
    const sampleRes = 40;
    for (let i = 0; i <= sampleRes; i++) {
      for (let j = 0; j <= sampleRes; j++) {
        const x = xMin + (i / sampleRes) * (xMax - xMin);
        const y = yMin + (j / sampleRes) * (yMax - yMin);
        const z = this.landscape.fn(x, y);
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    const zRange = Math.max(0.0001, maxZ - minZ);

    // Compute pixel colors
    for (let py = 0; py < h; py += 2) {
      for (let px = 0; px < w; px += 2) {
        const x = xMin + (px / w) * (xMax - xMin);
        const y = yMax - (py / h) * (yMax - yMin);
        const z = this.landscape.fn(x, y);
        const norm = Math.max(0, Math.min(1, (z - minZ) / zRange));

        // HSL to RGB
        let r, g, b;
        if (norm < 0.25) {
          // Deep Indigo to Cyan
          const t = norm / 0.25;
          r = Math.floor(15 + t * 20);
          g = Math.floor(30 + t * 140);
          b = Math.floor(90 + t * 150);
        } else if (norm < 0.7) {
          // Cyan to Emerald to Amber
          const t = (norm - 0.25) / 0.45;
          r = Math.floor(35 + t * 200);
          g = Math.floor(170 + t * 40);
          b = Math.floor(240 - t * 200);
        } else {
          // Amber to Bright Crimson
          const t = (norm - 0.7) / 0.3;
          r = Math.floor(235 + t * 20);
          g = Math.floor(120 - t * 80);
          b = Math.floor(40 + t * 30);
        }

        // Apply 2x2 block
        for (let dy = 0; dy < 2 && py + dy < h; dy++) {
          for (let dx = 0; dx < 2 && px + dx < w; dx++) {
            const idx = ((py + dy) * w + (px + dx)) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 230; // Slight transparency
          }
        }
      }
    }

    offCtx.putImageData(imgData, 0, 0);
    this.cachedHeatmap = offscreen;
    this.minZ = minZ;
    this.maxZ = maxZ;
  }

  render(activeData = null, mode = 'single') {
    if (!this.landscape) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Draw cached elevation heatmap
    if (this.cachedHeatmap) {
      ctx.drawImage(this.cachedHeatmap, 0, 0);
    }

    // 2. Draw Topographic Iso-Contour Lines
    if (this.showContours) {
      this.drawContourLines();
    }

    // 3. Draw Gradient Vector Field
    if (this.showGradientField) {
      this.drawGradientVectors();
    }

    // 4. Draw Trails and Agents
    if (activeData) {
      if (mode === 'race') {
        if (activeData.hc && activeData.hc.current) {
          this.drawAgentTrajectory('primary', activeData.hc.current, '#00f0ff', 'HC');
        }
        if (activeData.sa && activeData.sa.current) {
          this.drawAgentTrajectory('secondary', activeData.sa.current, '#ff9900', 'SA');
        }
      } else {
        if (activeData.current) {
          const color = activeData.algorithm === 'simulatedAnnealing' ? '#ff9900' : '#00f0ff';
          this.drawAgentTrajectory('primary', activeData.current, color, 'Agent');

          // Draw search neighborhood radius
          if (activeData.stepSize) {
            const { px, py } = this.mathToPixel(activeData.current.x, activeData.current.y);
            const rPx = (activeData.stepSize / (this.landscape.domain.xMax - this.landscape.domain.xMin)) * w;
            ctx.beginPath();
            ctx.arc(px, py, rPx, 0, 2 * Math.PI);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }

      // 5. Draw Candidate Probe Points
      if (activeData.candidates && activeData.current) {
        this.drawCandidateProbes(activeData.candidates, activeData.current);
      }
    }
  }

  drawContourLines() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const numLevels = 10;
    const zStep = (this.maxZ - this.minZ) / numLevels;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;

    // Grid sampling to detect contour intersections (Marching squares simplified)
    const gridSize = 16;
    for (let gy = 0; gy < h; gy += gridSize) {
      for (let gx = 0; gx < w; gx += gridSize) {
        const m = this.pixelToMath(gx, gy);
        const z = this.landscape.fn(m.x, m.y);
        const level = Math.floor((z - this.minZ) / zStep);

        const mRight = this.pixelToMath(gx + gridSize, gy);
        const zRight = this.landscape.fn(mRight.x, mRight.y);
        const levelRight = Math.floor((zRight - this.minZ) / zStep);

        if (level !== levelRight) {
          ctx.beginPath();
          ctx.moveTo(gx + gridSize / 2, gy);
          ctx.lineTo(gx + gridSize / 2, gy + gridSize);
          ctx.stroke();
        }
      }
    }
  }

  drawGradientVectors() {
    if (!this.landscape.gradient) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const step = 32;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;

    for (let gy = step / 2; gy < h; gy += step) {
      for (let gx = step / 2; gx < w; gx += step) {
        const m = this.pixelToMath(gx, gy);
        const grad = this.landscape.gradient(m.x, m.y);
        const len = Math.hypot(grad.dx, grad.dy);

        if (len > 0.001) {
          const arrowLen = Math.min(10, Math.max(3, len * 4));
          const angle = Math.atan2(-grad.dy, grad.dx); // Math Y is inverted in pixels

          const endX = gx + Math.cos(angle) * arrowLen;
          const endY = gy + Math.sin(angle) * arrowLen;

          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // Small arrowhead
          ctx.beginPath();
          ctx.arc(endX, endY, 1.5, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
    }
  }

  drawAgentTrajectory(agentKey, pos, color, label) {
    const ctx = this.ctx;
    const trail = this.agentTrails[agentKey];
    const { px, py } = this.mathToPixel(pos.x, pos.y);

    trail.push({ px, py });
    if (trail.length > 500) trail.shift();

    // Draw trajectory trail line
    if (trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(trail[0].px, trail[0].py);
      for (let i = 1; i < trail.length; i++) {
        ctx.lineTo(trail[i].px, trail[i].py);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Draw Glowing Agent Head
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Label tag
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(label, px + 10, py - 6);
  }

  drawCandidateProbes(candidates, currentPos) {
    const ctx = this.ctx;
    const curPx = this.mathToPixel(currentPos.x, currentPos.y);

    candidates.forEach((cand) => {
      const candPx = this.mathToPixel(cand.x, cand.y);

      let color = '#ef4444'; // Red
      if (cand.status === 'better' || cand.status === 'selected') {
        color = '#22c55e'; // Green
      } else if (cand.status === 'worse_accepted') {
        color = '#f59e0b'; // Amber
      }

      // Connecting ray
      ctx.beginPath();
      ctx.moveTo(curPx.px, curPx.py);
      ctx.lineTo(candPx.px, candPx.py);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Candidate dot
      ctx.beginPath();
      ctx.arc(candPx.px, candPx.py, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    });
  }
}

