/**
 * Interactive Tutorial and Educational Tour Manager
 */

export class TutorialManager {
  constructor() {
    this.modal = document.getElementById('tutorialModal');
    this.stepIndex = 0;
    this.steps = [
      {
        title: "Welcome to AI Explainer: Optimization Playground",
        content: `
          <p class="mb-3">
            In Artificial Intelligence and Machine Learning, finding the optimal solution in high-dimensional, complex problem spaces is a fundamental challenge.
          </p>
          <p class="mb-3">
            Just like training neural networks or routing delivery trucks, algorithms must navigate rugged mathematical landscapes full of false peaks, deep valleys, and flat plateaus.
          </p>
          <div class="p-3 bg-sky-950/40 border border-sky-800/60 rounded-lg text-sky-200 text-sm">
            💡 <b>Goal:</b> This interactive playground lets you peer under the hood of heuristic search: watch <b>Hill Climbing</b> and <b>Simulated Annealing</b> explore, make decisions, and battle tricky local traps!
          </div>
        `
      },
      {
        title: "Hill Climbing: The Greedy Mountain Rover",
        content: `
          <p class="mb-3">
            Imagine our <b>Rover / Hiker</b> placed on a mountain in dense fog. Its only driving rule is:
            <i>"Probe ahead and behind; if a step goes uphill, drive into it!"</i>
          </p>
          <div class="space-y-2 text-sm text-slate-300 mb-3">
            <div class="flex items-start gap-2">
              <span class="text-emerald-400 font-bold">✓ Strength:</span>
              <span>Fast, simple, and naturally ascends the nearest slope.</span>
            </div>
            <div class="flex items-start gap-2">
              <span class="text-rose-400 font-bold">✕ Fatal Flaw:</span>
              <span><b>The False Summit Trap (Local Optima).</b> When the car reaches the top of the first hill (450m), both directions lead downhill into the valley. Hill Climbing strictly forbids going downhill, so it gets <b>permanently stuck</b>!</span>
            </div>
          </div>
          <div class="p-2.5 bg-rose-950/40 border border-rose-800/60 rounded text-rose-300 text-xs">
            🛑 Try Chapter 1 in the top bar: watch the Rover climb up and get stuck at the False Summit!
          </div>
        `
      },
      {
        title: "Simulated Annealing: Heating the Engine to Escape!",
        content: `
          <p class="mb-3">
            To reach the true <b>Everest Global Summit (880m)</b>, the rover MUST cross the dark <b>Valley of Doubt</b>. That means temporarily accepting worse, downhill moves!
          </p>
          <p class="mb-3">
            <b>Simulated Annealing</b> gives the rover thermal energy (Temperature $T$):
          </p>
          <ul class="list-disc list-inside space-y-1.5 text-xs text-slate-300 mb-3 font-mono">
            <li>When <b>HOT 🔥 (T = 80°)</b>: High chance to plunge into the valley!</li>
            <li>When <b>COOLING ❄️ (T &rarr; 0°)</b>: Freezes into greedy ascent right up to the Global Summit!</li>
          </ul>
          <div class="p-3 bg-amber-950/40 border border-amber-800/60 rounded-lg text-amber-200 text-xs font-mono">
            Acceptance Rule: P(accept downhill) = exp(ΔE / T)
          </div>
        `
      },
      {
        title: "The Metropolis Acceptance Formula",
        content: `
          <p class="mb-3 text-sm">
            Every step, a random neighbor candidate is proposed with altitude change $\\Delta E$:
          </p>
          <ul class="list-disc list-inside space-y-2 text-sm text-slate-300 mb-3">
            <li><b>If $\\Delta E &gt; 0$ (Uphill):</b> Always accepted immediately ($P = 1.0$).</li>
            <li><b>If $\\Delta E \\le 0$ (Downhill):</b> Accepted with probability:
              <div class="my-2 p-2 bg-slate-900 border border-slate-700 rounded font-mono text-center text-amber-300 font-bold">
                P = e<sup>ΔE / T</sup>
              </div>
            </li>
          </ul>
          <p class="text-xs text-slate-400">
            When <b>T is High</b>: $e^{\\Delta E / T} \\approx 1.0$ (Free exploration, easily crossing valleys).<br/>
            When <b>T cools down</b>: $e^{\\Delta E / T} \\approx 0.0$ (Acts like pure Hill Climbing to hone in on the summit).
          </p>
        `
      },
      {
        title: "Try the Head-to-Head Race Mode!",
        content: `
          <p class="mb-3 text-sm">
            Select <b>"Race Mode (HC vs SA)"</b> at the top of the playground.
          </p>
          <p class="mb-3 text-sm">
            Both algorithms start from the exact same coordinate on the <i>Twin Peaks (Local Trap)</i> landscape:
          </p>
          <div class="grid grid-cols-2 gap-2 text-xs mb-3">
            <div class="p-2 bg-sky-950/40 border border-sky-800 rounded">
              <span class="text-sky-400 font-bold block mb-1">🟦 Hill Climbing (Agent A)</span>
              <span>Rushes up the nearest hill and gets stuck forever at height ~7.6.</span>
            </div>
            <div class="p-2 bg-amber-950/40 border border-amber-800 rounded">
              <span class="text-amber-400 font-bold block mb-1">🟧 Simulated Annealing (Agent B)</span>
              <span>Jumps out of the false summit, crosses the valley, and claims the global peak at height ~11.4!</span>
            </div>
          </div>
          <p class="text-xs text-slate-400">
            Click anywhere on the 3D surface or 2D map to place starting locations!
          </p>
        `
      }
    ];

    this.initEvents();
  }

  initEvents() {
    const openBtn = document.getElementById('btnOpenTutorial');
    const closeBtn = document.getElementById('btnCloseTutorial');
    const prevBtn = document.getElementById('btnTutorialPrev');
    const nextBtn = document.getElementById('btnTutorialNext');

    if (openBtn) {
      openBtn.addEventListener('click', () => this.open());
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.close());
    }
    if (prevBtn) {
      prevBtn.addEventListener('click', () => this.prev());
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => this.next());
    }
  }

  open() {
    if (!this.modal) return;
    this.stepIndex = 0;
    this.render();
    this.modal.classList.remove('hidden');
    this.modal.classList.add('flex');
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.add('hidden');
    this.modal.classList.remove('flex');
  }

  prev() {
    if (this.stepIndex > 0) {
      this.stepIndex--;
      this.render();
    }
  }

  next() {
    if (this.stepIndex < this.steps.length - 1) {
      this.stepIndex++;
      this.render();
    } else {
      this.close();
    }
  }

  render() {
    const step = this.steps[this.stepIndex];
    const titleEl = document.getElementById('tutorialTitle');
    const contentEl = document.getElementById('tutorialContent');
    const counterEl = document.getElementById('tutorialStepCounter');
    const prevBtn = document.getElementById('btnTutorialPrev');
    const nextBtn = document.getElementById('btnTutorialNext');

    if (titleEl) titleEl.textContent = step.title;
    if (contentEl) contentEl.innerHTML = step.content;
    if (counterEl) counterEl.textContent = `${this.stepIndex + 1} / ${this.steps.length}`;

    if (prevBtn) {
      prevBtn.disabled = this.stepIndex === 0;
      prevBtn.className = this.stepIndex === 0
        ? 'px-3 py-1.5 rounded text-xs text-slate-500 bg-slate-800/40 cursor-not-allowed'
        : 'px-3 py-1.5 rounded text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer';
    }

    if (nextBtn) {
      nextBtn.textContent = this.stepIndex === this.steps.length - 1 ? 'Finish & Explore 🚀' : 'Next →';
    }
  }
}

