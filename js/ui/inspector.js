/**
 * "Under The Hood" Math & Decision Inspector
 * Visualizes the inner mathematical mechanics: ΔE, T, P = exp(ΔE/T),
 * dice roll r, and interactive formula playground.
 */

export class InspectorController {
  constructor(elements) {
    this.elements = elements;
    this.logs = [];
    this.maxLogs = 60;
    this.currentFilter = 'all';

    this.initFormulaSandbox();
  }

  reset() {
    this.logs = [];
    if (this.elements.logContainer) {
      this.elements.logContainer.innerHTML = '<div class="text-xs text-slate-500 italic p-3 text-center">Execution log will stream here...</div>';
    }
  }

  update(stepData, algorithm) {
    if (!stepData) return;

    // 1. Update Algorithm State Badges
    if (this.elements.statusBadge) {
      let badgeColor = 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      let statusText = stepData.status || 'running';

      if (stepData.status === 'stuck') {
        badgeColor = 'bg-rose-500/20 text-rose-400 border-rose-500/30';
        statusText = 'Trapped in Local Optimum';
      } else if (stepData.status === 'frozen') {
        badgeColor = 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
        statusText = 'Frozen (T ≤ Tmin)';
      } else if (stepData.status === 'restarting') {
        badgeColor = 'bg-amber-500/20 text-amber-400 border-amber-500/30';
        statusText = 'Random Restarting';
      } else if (stepData.moveType === 'worse_accepted') {
        badgeColor = 'bg-amber-500/20 text-amber-400 border-amber-500/30';
        statusText = 'Escaping Trap (Downhill Leap)';
      } else if (stepData.status === 'climbing' || stepData.status === 'exploring') {
        badgeColor = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
        statusText = 'Ascending Landscape';
      }

      this.elements.statusBadge.className = `px-2.5 py-1 rounded-full text-xs font-semibold border ${badgeColor}`;
      this.elements.statusBadge.textContent = statusText;
    }

    // 2. Update Math Breakdown Card
    if (algorithm === 'simulatedAnnealing') {
      if (this.elements.mathContainer) {
        this.renderSimulatedAnnealingMath(stepData);
      }
    } else {
      if (this.elements.mathContainer) {
        this.renderHillClimbingMath(stepData);
      }
    }

    // 3. Add to Step Log
    if (stepData.reason) {
      this.addLogEntry({
        step: stepData.iteration || (this.logs.length + 1),
        status: stepData.status,
        moveType: stepData.moveType || (stepData.acceptedMove ? 'better' : 'stuck'),
        reason: stepData.reason,
        delta: stepData.delta,
        temp: stepData.temp
      });
    }
  }

  renderSimulatedAnnealingMath(stepData) {
    const curZ = stepData.current ? stepData.current.z.toFixed(3) : '0.000';
    const delta = stepData.delta !== undefined ? stepData.delta : 0;
    const deltaStr = (delta >= 0 ? '+' : '') + delta.toFixed(3);
    const temp = stepData.temp !== undefined ? stepData.temp.toFixed(2) : '1.00';
    const prob = stepData.acceptanceProb !== undefined ? stepData.acceptanceProb : 1.0;
    const probPct = (prob * 100).toFixed(1);
    const roll = stepData.randomRoll !== undefined ? stepData.randomRoll : 0.5;
    const rollPct = (roll * 100).toFixed(1);

    const isUphill = delta >= 0;
    const isWorseAccepted = stepData.moveType === 'worse_accepted';
    const isRejected = stepData.moveType === 'worse_rejected';

    let verdictBadge = '';
    if (isUphill) {
      verdictBadge = `<span class="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded text-xs font-bold">✓ ACCEPTED (Uphill Improvement)</span>`;
    } else if (isWorseAccepted) {
      verdictBadge = `<span class="bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded text-xs font-bold">⚡ ACCEPTED (Metropolis Leap: Roll < P)</span>`;
    } else if (isRejected) {
      verdictBadge = `<span class="bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded text-xs font-bold">✕ REJECTED (Roll ≥ P)</span>`;
    } else {
      verdictBadge = `<span class="text-slate-400 text-xs">Ready</span>`;
    }

    this.elements.mathContainer.innerHTML = `
      <div class="space-y-3">
        <!-- Live Formula Variables -->
        <div class="grid grid-cols-3 gap-2 text-center text-xs">
          <div class="bg-slate-800/60 p-2 rounded border border-slate-700/60">
            <span class="text-slate-400 block text-[10px] uppercase font-mono">Current Height (E)</span>
            <span class="text-sky-400 font-mono font-bold text-sm">${curZ}</span>
          </div>
          <div class="bg-slate-800/60 p-2 rounded border border-slate-700/60">
            <span class="text-slate-400 block text-[10px] uppercase font-mono">Energy Change (ΔE)</span>
            <span class="font-mono font-bold text-sm ${delta >= 0 ? 'text-emerald-400' : 'text-amber-400'}">${deltaStr}</span>
          </div>
          <div class="bg-slate-800/60 p-2 rounded border border-slate-700/60">
            <span class="text-slate-400 block text-[10px] uppercase font-mono">Temperature (T)</span>
            <span class="text-amber-300 font-mono font-bold text-sm">🔥 ${temp}</span>
          </div>
        </div>

        <!-- Acceptance Formula Visualization -->
        <div class="bg-slate-900/80 p-3 rounded-lg border border-slate-700 font-mono text-xs space-y-2">
          <div class="flex items-center justify-between text-slate-300">
            <span>Metropolis Rule:</span>
            <span class="text-amber-400 font-bold">P(accept) = min(1, e<sup>ΔE / T</sup>)</span>
          </div>
          
          <div class="bg-slate-950 p-2 rounded text-slate-300 flex items-center justify-between">
            <span>e<sup>(${deltaStr} / ${temp})</sup></span>
            <span class="text-sky-300 font-bold">= ${probPct}% Acceptance Probability</span>
          </div>

          <!-- Probability vs Random Roll Meter -->
          ${!isUphill ? `
            <div class="space-y-1 pt-1">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-400">Random Roll: <b class="text-purple-300">${rollPct}%</b></span>
                <span class="text-slate-400">Threshold P: <b class="text-sky-300">${probPct}%</b></span>
              </div>
              <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden relative">
                <!-- Threshold marker -->
                <div class="absolute top-0 bottom-0 bg-sky-500/40 rounded-full" style="width: ${Math.min(100, prob * 100)}%"></div>
                <!-- Dice roll needle -->
                <div class="absolute top-0 bottom-0 w-1.5 ${isWorseAccepted ? 'bg-emerald-400' : 'bg-rose-500'}" style="left: ${Math.min(98, roll * 100)}%"></div>
              </div>
            </div>
          ` : ''}

          <div class="pt-1 flex items-center justify-between">
            <span class="text-slate-400 text-xs">Verdict:</span>
            ${verdictBadge}
          </div>
        </div>
      </div>
    `;
  }

  renderHillClimbingMath(stepData) {
    const curZ = stepData.current ? stepData.current.z.toFixed(3) : '0.000';
    const numCandidates = stepData.candidates ? stepData.candidates.length : 0;
    const delta = stepData.delta !== undefined ? stepData.delta : 0;
    const deltaStr = (delta > 0 ? '+' : '') + delta.toFixed(3);
    const isStuck = stepData.status === 'stuck';

    this.elements.mathContainer.innerHTML = `
      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-2 text-center text-xs">
          <div class="bg-slate-800/60 p-2 rounded border border-slate-700/60">
            <span class="text-slate-400 block text-[10px] uppercase font-mono">Current Altitude</span>
            <span class="text-sky-400 font-mono font-bold text-sm">${curZ}</span>
          </div>
          <div class="bg-slate-800/60 p-2 rounded border border-slate-700/60">
            <span class="text-slate-400 block text-[10px] uppercase font-mono">Evaluated Neighbors</span>
            <span class="text-indigo-300 font-mono font-bold text-sm">${numCandidates} sampled</span>
          </div>
        </div>

        <div class="bg-slate-900/80 p-3 rounded-lg border border-slate-700 font-mono text-xs space-y-2">
          <div class="flex items-center justify-between text-slate-300">
            <span>Greedy Selection:</span>
            <span class="text-sky-400 font-bold">argmax ΔE &gt; 0</span>
          </div>
          
          <div class="bg-slate-950 p-2 rounded text-slate-300 flex items-center justify-between">
            <span>Best Neighbor ΔE:</span>
            <span class="font-bold ${delta > 0 ? 'text-emerald-400' : 'text-rose-400'}">${deltaStr}</span>
          </div>

          <div class="pt-1 flex items-center justify-between">
            <span class="text-slate-400 text-xs">Verdict:</span>
            ${isStuck ? `
              <span class="bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded text-xs font-bold">✕ TRAPPED (No uphill moves)</span>
            ` : `
              <span class="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded text-xs font-bold">✓ MOVE UPHILL (+${deltaStr})</span>
            `}
          </div>
        </div>
      </div>
    `;
  }

  addLogEntry(entry) {
    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.pop();
    }
    this.renderLogs();
  }

  renderLogs() {
    if (!this.elements.logContainer) return;

    const filtered = this.logs.filter(log => {
      if (this.currentFilter === 'accepted') return log.moveType === 'better' || log.moveType === 'worse_accepted';
      if (this.currentFilter === 'leaps') return log.moveType === 'worse_accepted';
      return true;
    });

    if (filtered.length === 0) {
      this.elements.logContainer.innerHTML = '<div class="text-xs text-slate-500 italic p-3 text-center">No matching log entries...</div>';
      return;
    }

    this.elements.logContainer.innerHTML = filtered.map(log => {
      let icon = '•';
      let tagColor = 'text-slate-400';
      if (log.moveType === 'better') {
        icon = '▲';
        tagColor = 'text-emerald-400';
      } else if (log.moveType === 'worse_accepted') {
        icon = '⚡';
        tagColor = 'text-amber-400 font-bold';
      } else if (log.moveType === 'worse_rejected') {
        icon = '✕';
        tagColor = 'text-rose-400';
      } else if (log.status === 'stuck') {
        icon = '🛑';
        tagColor = 'text-rose-500 font-bold';
      }

      return `
        <div class="py-1.5 px-2 border-b border-slate-800/80 hover:bg-slate-800/30 transition-colors flex items-start gap-2 text-[11px] font-mono leading-tight">
          <span class="text-slate-500 shrink-0">#${log.step}</span>
          <span class="${tagColor} shrink-0">${icon}</span>
          <span class="text-slate-300 flex-1">${log.reason}</span>
        </div>
      `;
    }).join('');
  }

  initFormulaSandbox() {
    const sliderT = document.getElementById('sandboxTempSlider');
    const sliderDelta = document.getElementById('sandboxDeltaSlider');
    const valT = document.getElementById('sandboxTempVal');
    const valDelta = document.getElementById('sandboxDeltaVal');
    const resultP = document.getElementById('sandboxProbResult');
    const barP = document.getElementById('sandboxProbBar');

    if (!sliderT || !sliderDelta) return;

    const updateSandbox = () => {
      const T = parseFloat(sliderT.value);
      const delta = parseFloat(sliderDelta.value);
      if (valT) valT.textContent = T.toFixed(1);
      if (valDelta) valDelta.textContent = (delta >= 0 ? '+' : '') + delta.toFixed(2);

      let prob = 1.0;
      if (delta < 0) {
        prob = Math.exp(delta / Math.max(0.001, T));
      }

      const probPct = (prob * 100).toFixed(1);
      if (resultP) resultP.textContent = `${probPct}%`;
      if (barP) barP.style.width = `${Math.min(100, prob * 100)}%`;
    };

    sliderT.addEventListener('input', updateSandbox);
    sliderDelta.addEventListener('input', updateSandbox);
    updateSandbox();
  }
}

