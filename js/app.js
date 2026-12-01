/**
 * Main Application Orchestrator
 * Connects UI controls, 3D/2D visualizers, optimization engines,
 * audio feedback, metrics, and keyboard shortcuts.
 */

import { LANDSCAPES, createTSPProblem } from './math/landscapes.js';
import { HillClimbingOptimizer } from './algorithms/hillClimbing.js';
import { SimulatedAnnealingOptimizer } from './algorithms/simulatedAnnealing.js';
import { RaceManager } from './algorithms/raceManager.js';
import { Surface3DVisualizer } from './visualization/surface3D.js';
import { Contour2DVisualizer } from './visualization/contour2D.js';
import { TSPVisualizer } from './visualization/tspVisualizer.js';
import { MountainRoverVisualizer } from './visualization/mountainRover.js';
import { MountainSimulationEngine } from './algorithms/mountainSimulation.js';
import { SoundFX } from './audio/soundFX.js';
import { ConvergenceChartController } from './ui/chartController.js';
import { InspectorController } from './ui/inspector.js';
import { TutorialManager } from './ui/tutorial.js';

class App {
  constructor() {
    this.mode = 'single'; // 'single', 'race'
    this.algorithm = 'simulatedAnnealing'; // 'hillClimbing', 'simulatedAnnealing'
    this.currentLandscapeKey = 'twinPeaks';
    this.landscape = LANDSCAPES[this.currentLandscapeKey];
    this.startPos = { ...this.landscape.defaultStart };

    this.isPlaying = false;
    this.speed = 10; // steps per second
    this.timerId = null;
    this.stepCount = 0;

    // Algorithm instances
    this.hc = null;
    this.sa = null;
    this.raceManager = null;
    this.tspVisualizer = null;
    this.mountainRover = null;
    this.mountainSim = null;

    // Audio & UI Controllers
    this.soundFX = new SoundFX();
    this.chart = null;
    this.inspector = null;
    this.tutorial = null;

    // Visualizers
    this.surface3D = null;
    this.contour2D = null;
    this.activeView = 'mountain'; // Default to Mountain Rover!

    this.init();
  }

  init() {
    // 1. Initialize Visualizers
    const container3D = document.getElementById('canvas3dContainer');
    const canvas2D = document.getElementById('canvas2d');
    const canvasTSP = document.getElementById('canvasTsp');
    const canvasMountain = document.getElementById('canvasMountain');
    const canvasChart = document.getElementById('chartCanvas');

    if (canvasMountain) {
      this.mountainRover = new MountainRoverVisualizer(canvasMountain, {
        onUserReposition: (x) => this.onMountainUserReposition(x)
      });
      this.mountainSim = new MountainSimulationEngine(this.mountainRover, {
        algorithm: this.algorithm,
        initialTemp: parseFloat(document.getElementById('tempInput')?.value || 45.0),
        coolingRate: parseFloat(document.getElementById('coolingRateInput')?.value || 0.95),
        onStepCallback: (res) => this.onMountainStep(res)
      });
    }

    if (container3D) {
      this.surface3D = new Surface3DVisualizer(container3D, (pos) => this.onUserSetPosition(pos));
      this.surface3D.setLandscape(this.landscape);
    }

    if (canvas2D) {
      this.contour2D = new Contour2DVisualizer(canvas2D, (pos) => this.onUserSetPosition(pos));
      this.contour2D.setLandscape(this.landscape);
    }

    if (canvasChart) {
      this.chart = new ConvergenceChartController(canvasChart);
    }

    if (canvasTSP) {
      const tspProblem = createTSPProblem(24);
      this.tspVisualizer = new TSPVisualizer(canvasTSP, tspProblem);
    }

    // 2. Initialize Inspector & Tutorial
    this.inspector = new InspectorController({
      statusBadge: document.getElementById('statusBadge'),
      mathContainer: document.getElementById('mathFormulaContainer'),
      logContainer: document.getElementById('decisionLogContainer')
    });

    this.tutorial = new TutorialManager();

    // 3. Initialize Algorithms
    this.updateAlgorithmOptionsVisibility();
    this.initAlgorithms();

    // 4. Bind UI DOM Event Listeners
    this.bindEvents();

    // 5. Initial UI Render
    this.updateUI();
  }

  initAlgorithms() {
    const hcVariant = document.getElementById('hcVariantSelect')?.value || 'steepest';
    const stepSize = parseFloat(document.getElementById('stepSizeInput')?.value || 0.4);
    const initialTemp = parseFloat(document.getElementById('tempInput')?.value || 25.0);
    const coolingRate = parseFloat(document.getElementById('coolingRateInput')?.value || 0.96);
    const coolingSchedule = document.getElementById('coolingScheduleSelect')?.value || 'exponential';

    this.hc = new HillClimbingOptimizer({
      landscape: this.landscape,
      startPos: this.startPos,
      variant: hcVariant,
      stepSize: stepSize
    });

    this.sa = new SimulatedAnnealingOptimizer({
      landscape: this.landscape,
      startPos: this.startPos,
      initialTemp: initialTemp,
      coolingRate: coolingRate,
      coolingSchedule: coolingSchedule,
      stepSize: stepSize
    });

    this.raceManager = new RaceManager({
      landscape: this.landscape,
      startPos: this.startPos,
      hcOptions: { variant: hcVariant, stepSize: stepSize },
      saOptions: { initialTemp: initialTemp, coolingRate: coolingRate, coolingSchedule: coolingSchedule, stepSize: stepSize }
    });

    this.stepCount = 0;
    if (this.chart) this.chart.reset();
    if (this.inspector) this.inspector.reset();
    if (this.surface3D) this.surface3D.clearTrails();
    if (this.contour2D) this.contour2D.clearTrails();

    // Initial render of agent marker at start position
    const initialPos = { ...this.startPos, z: this.landscape.fn(this.startPos.x, this.startPos.y) };
    if (this.mode === 'race') {
      this.surface3D?.updateAgent({ hc: { current: initialPos }, sa: { current: initialPos } }, 'race');
      this.contour2D?.render({ hc: { current: initialPos }, sa: { current: initialPos } }, 'race');
    } else {
      this.surface3D?.updateAgent({ current: initialPos, algorithm: this.algorithm }, 'single');
      this.contour2D?.render({ current: initialPos, algorithm: this.algorithm, stepSize: stepSize }, 'single');
      this.inspector?.update({
        current: initialPos,
        bestSoFar: initialPos,
        temp: initialTemp,
        status: 'ready',
        delta: 0,
        acceptanceProb: 1.0,
        reason: `Placed at starting coordinate (${this.startPos.x.toFixed(2)}, ${this.startPos.y.toFixed(2)}) with initial altitude ${initialPos.z.toFixed(2)}.`
      }, this.algorithm);
    }
  }

  onUserSetPosition(pos) {
    this.pause();
    this.startPos = { x: pos.x, y: pos.y };
    this.initAlgorithms();
    this.updateUI();
  }

  bindEvents() {
    // Play / Pause / Step / Reset
    document.getElementById('btnPlayPause')?.addEventListener('click', () => this.togglePlay());
    document.getElementById('btnStep')?.addEventListener('click', () => this.step());
    document.getElementById('btnReset')?.addEventListener('click', () => this.reset());

    // Speed Slider
    const speedSlider = document.getElementById('speedSlider');
    const speedValue = document.getElementById('speedValue');
    if (speedSlider) {
      speedSlider.addEventListener('input', (e) => {
        this.speed = parseInt(e.target.value, 10);
        if (speedValue) speedValue.textContent = `${this.speed}x`;
        if (this.isPlaying) {
          this.pause();
          this.play();
        }
      });
    }

    // View Switcher (Mountain vs 3D vs 2D vs TSP)
    document.getElementById('btnViewMountain')?.addEventListener('click', () => this.setView('mountain'));
    document.getElementById('btnView3D')?.addEventListener('click', () => this.setView('3d'));
    document.getElementById('btnView2D')?.addEventListener('click', () => this.setView('2d'));
    document.getElementById('btnViewTSP')?.addEventListener('click', () => this.setView('tsp'));

    // Character Switcher (Rover vs Hiker)
    const btnRover = document.getElementById('btnCharRover');
    const btnHiker = document.getElementById('btnCharHiker');
    btnRover?.addEventListener('click', () => {
      this.mountainRover?.setCharacterType('rover');
      btnRover.classList.add('bg-sky-600', 'text-white');
      btnRover.classList.remove('text-slate-400');
      btnHiker?.classList.remove('bg-sky-600', 'text-white');
      btnHiker?.classList.add('text-slate-400');
    });
    btnHiker?.addEventListener('click', () => {
      this.mountainRover?.setCharacterType('climber');
      btnHiker.classList.add('bg-sky-600', 'text-white');
      btnHiker.classList.remove('text-slate-400');
      btnRover?.classList.remove('bg-sky-600', 'text-white');
      btnRover?.classList.add('text-slate-400');
    });

    // Story Chapter Buttons
    document.getElementById('btnStoryCh1')?.addEventListener('click', () => this.playStoryChapter(1));
    document.getElementById('btnStoryCh2')?.addEventListener('click', () => this.playStoryChapter(2));
    document.getElementById('btnStoryCh3')?.addEventListener('click', () => this.playStoryChapter(3));

    // Mode Switcher (Single vs Race)
    document.getElementById('btnModeSingle')?.addEventListener('click', () => this.setMode('single'));
    document.getElementById('btnModeRace')?.addEventListener('click', () => this.setMode('race'));

    // Algorithm Switcher (in Single mode)
    document.getElementById('algorithmSelect')?.addEventListener('change', (e) => {
      this.algorithm = e.target.value;
      this.mountainSim?.setAlgorithm(this.algorithm);
      this.updateAlgorithmOptionsVisibility();
      this.reset();
    });

    // Landscape Selector
    document.querySelectorAll('.landscape-preset-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const key = btn.dataset.landscape;
        if (LANDSCAPES[key]) {
          this.setLandscape(key);
        }
      });
    });

    // Parameter inputs
    ['tempInput', 'coolingRateInput', 'coolingScheduleSelect', 'stepSizeInput', 'hcVariantSelect'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => {
        if (id === 'tempInput') {
          const t = parseFloat(document.getElementById('tempInput')?.value || 45.0);
          this.mountainSim?.setTemperature(t);
        }
        this.initAlgorithms();
        this.updateUI();
      });
    });

    // Sound Toggle Button
    const btnAudio = document.getElementById('btnToggleAudio');
    if (btnAudio) {
      btnAudio.addEventListener('click', () => {
        const enabled = this.soundFX.toggle();
        btnAudio.innerHTML = enabled
          ? `<span class="text-emerald-400">🔊 Sound: ON</span>`
          : `<span class="text-slate-400">🔇 Sound: OFF</span>`;
      });
    }

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePlay();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        this.step();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.reset();
      } else if (e.key === 'm' || e.key === 'M') {
        const btn = document.getElementById('btnToggleAudio');
        btn?.click();
      }
    });

    // TSP Reset / Scramble button
    document.getElementById('btnTspScramble')?.addEventListener('click', () => {
      if (this.tspVisualizer) {
        const newProblem = createTSPProblem(24, Math.floor(Math.random() * 10000));
        this.tspVisualizer.setProblem(newProblem);
      }
    });
  }

  setLandscape(key) {
    this.pause();
    this.currentLandscapeKey = key;
    this.landscape = LANDSCAPES[key];
    this.startPos = { ...this.landscape.defaultStart };

    // Update active preset button highlight
    document.querySelectorAll('.landscape-preset-btn').forEach(btn => {
      if (btn.dataset.landscape === key) {
        btn.classList.add('bg-sky-500/20', 'border-sky-500', 'text-sky-300');
        btn.classList.remove('bg-slate-800/60', 'border-slate-700/60', 'text-slate-400');
      } else {
        btn.classList.remove('bg-sky-500/20', 'border-sky-500', 'text-sky-300');
        btn.classList.add('bg-slate-800/60', 'border-slate-700/60', 'text-slate-400');
      }
    });

    // Update Landscape Info Card
    const nameEl = document.getElementById('landscapeNameDisplay');
    const descEl = document.getElementById('landscapeDescDisplay');
    const formulaEl = document.getElementById('landscapeFormulaDisplay');
    if (nameEl) nameEl.textContent = this.landscape.name;
    if (descEl) descEl.textContent = this.landscape.description;
    if (formulaEl) formulaEl.textContent = this.landscape.formulaText;

    if (this.surface3D) this.surface3D.setLandscape(this.landscape);
    if (this.contour2D) this.contour2D.setLandscape(this.landscape);

    this.initAlgorithms();
    this.updateUI();
  }

  setView(view) {
    this.activeView = view;
    const viewMountain = document.getElementById('viewMountainWrapper');
    const view3d = document.getElementById('view3dWrapper');
    const view2d = document.getElementById('view2dWrapper');
    const viewTSP = document.getElementById('viewTspWrapper');

    const btnMountain = document.getElementById('btnViewMountain');
    const btn3d = document.getElementById('btnView3D');
    const btn2d = document.getElementById('btnView2D');
    const btnTSP = document.getElementById('btnViewTSP');

    [btnMountain, btn3d, btn2d, btnTSP].forEach(btn => {
      btn?.classList.remove('bg-sky-500', 'text-white');
      btn?.classList.add('text-slate-400', 'hover:text-slate-200');
    });

    [viewMountain, view3d, view2d, viewTSP].forEach(el => el?.classList.add('hidden'));

    if (view === 'mountain') {
      viewMountain?.classList.remove('hidden');
      btnMountain?.classList.add('bg-sky-500', 'text-white');
    } else if (view === '3d') {
      view3d?.classList.remove('hidden');
      btn3d?.classList.add('bg-sky-500', 'text-white');
      this.surface3D?.onResize();
    } else if (view === '2d') {
      view2d?.classList.remove('hidden');
      btn2d?.classList.add('bg-sky-500', 'text-white');
      this.contour2D?.render();
    } else if (view === 'tsp') {
      viewTSP?.classList.remove('hidden');
      btnTSP?.classList.add('bg-sky-500', 'text-white');
      this.tspVisualizer?.render();
    }
  }

  setMode(mode) {
    this.pause();
    this.mode = mode;
    const btnSingle = document.getElementById('btnModeSingle');
    const btnRace = document.getElementById('btnModeRace');
    const singleAlgoControls = document.getElementById('singleAlgoSelectorWrap');
    const raceBanner = document.getElementById('raceModeBanner');

    if (mode === 'race') {
      btnRace?.classList.add('bg-indigo-600', 'text-white', 'shadow-indigo-500/25');
      btnSingle?.classList.remove('bg-indigo-600', 'text-white', 'shadow-indigo-500/25');
      btnSingle?.classList.add('text-slate-400');
      singleAlgoControls?.classList.add('hidden');
      raceBanner?.classList.remove('hidden');
    } else {
      btnSingle?.classList.add('bg-indigo-600', 'text-white', 'shadow-indigo-500/25');
      btnRace?.classList.remove('bg-indigo-600', 'text-white', 'shadow-indigo-500/25');
      btnRace?.classList.add('text-slate-400');
      singleAlgoControls?.classList.remove('hidden');
      raceBanner?.classList.add('hidden');
    }

    this.reset();
  }

  updateAlgorithmOptionsVisibility() {
    const saParams = document.getElementById('saParametersWrap');
    const hcParams = document.getElementById('hcParametersWrap');
    if (this.algorithm === 'simulatedAnnealing') {
      saParams?.classList.remove('hidden');
      hcParams?.classList.add('hidden');
    } else {
      saParams?.classList.add('hidden');
      hcParams?.classList.remove('hidden');
    }
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  play() {
    this.isPlaying = true;
    const btn = document.getElementById('btnPlayPause');
    if (btn) {
      btn.innerHTML = `<span class="flex items-center gap-1.5"><span>⏸</span> Pause</span>`;
      btn.classList.add('bg-amber-600', 'hover:bg-amber-500');
      btn.classList.remove('bg-emerald-600', 'hover:bg-emerald-500');
    }

    const interval = Math.max(16, Math.floor(1000 / this.speed));
    this.timerId = setInterval(() => {
      this.step();
    }, interval);
  }

  pause() {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    const btn = document.getElementById('btnPlayPause');
    if (btn) {
      btn.innerHTML = `<span class="flex items-center gap-1.5"><span>▶</span> Play</span>`;
      btn.classList.remove('bg-amber-600', 'hover:bg-amber-500');
      btn.classList.add('bg-emerald-600', 'hover:bg-emerald-500');
    }
  }

  reset() {
    this.pause();
    this.initAlgorithms();
    this.updateUI();
  }

  playStoryChapter(ch) {
    this.setView('mountain');
    this.pause();

    if (ch === 1) {
      // Chapter 1: The Greedy Trap (Hill Climbing gets stuck at False Summit)
      this.algorithm = 'hillClimbing';
      const select = document.getElementById('algorithmSelect');
      if (select) select.value = 'hillClimbing';
      this.updateAlgorithmOptionsVisibility();

      this.mountainSim.setAlgorithm('hillClimbing');
      this.mountainSim.reset(160);
      this.mountainRover.setThought(
        "Chapter 1: The Greedy Hiker",
        "🚗",
        "neutral",
        "Watch Hill Climbing climb up and get hopelessly trapped at the False Summit!"
      );
      setTimeout(() => this.play(), 600);
    } else if (ch === 2) {
      // Chapter 2: Heat Up! (Simulated Annealing escapes the trap)
      this.algorithm = 'simulatedAnnealing';
      const select = document.getElementById('algorithmSelect');
      if (select) select.value = 'simulatedAnnealing';
      this.updateAlgorithmOptionsVisibility();

      this.mountainSim.setAlgorithm('simulatedAnnealing');
      // Place right at the trapped local peak
      this.mountainRover.setPosition(270, true);
      this.mountainSim.setTemperature(65.0);
      this.mountainRover.setThought(
        "Chapter 2: Thermal Boost! (T = 65°)",
        "🔥",
        "hot",
        "Simulated Annealing activates! High temperature allows it to plunge into the valley!"
      );
      setTimeout(() => this.play(), 600);
    } else if (ch === 3) {
      // Chapter 3: Conquer Everest Summit!
      this.algorithm = 'simulatedAnnealing';
      this.mountainSim.setAlgorithm('simulatedAnnealing');
      this.mountainRover.setPosition(520, true);
      this.mountainSim.setTemperature(20.0);
      this.mountainRover.setThought(
        "Chapter 3: Ascending Everest",
        "🏔️",
        "neutral",
        "Cooling down to hone in stably onto the Global Summit at 880m!"
      );
      setTimeout(() => this.play(), 600);
    }
  }

  onMountainUserReposition(x) {
    this.pause();
    this.stepCount = 0;
    const elev = this.mountainRover.getElevation(x);
    this.mountainRover.setThought(
      `Repositioned at x=${x.toFixed(0)}m`,
      "📍",
      "neutral",
      `Altitude: ${elev.toFixed(1)}m. Click 'Play' or 'Step' to run from here!`
    );
  }

  onMountainStep(res) {
    if (!res) return;

    if (res.status === 'climbing') {
      this.soundFX.playStepUphill();
    } else if (res.status === 'escaping') {
      this.soundFX.playEscapingMove();
    } else if (res.status === 'stuck') {
      this.soundFX.playStuck();
      this.pause();
    } else if (res.status === 'victory') {
      this.soundFX.playSummitFanfare();
      this.pause();
    }

    // Update Telemetry Header
    const iterEl = document.getElementById('statIteration');
    const heightEl = document.getElementById('statHeight');
    const bestEl = document.getElementById('statBest');
    const tempEl = document.getElementById('statTemp');
    const acceptRateEl = document.getElementById('statAcceptRate');

    if (iterEl) iterEl.textContent = this.stepCount;
    if (heightEl) heightEl.textContent = `${this.mountainRover.getElevation(res.x || this.mountainRover.currentX).toFixed(1)}m`;
    if (bestEl) bestEl.textContent = "880.0m (Everest)";
    if (tempEl) tempEl.textContent = this.algorithm === 'simulatedAnnealing' ? `${(res.temp || this.mountainSim.temp).toFixed(1)}°` : 'N/A';
    if (acceptRateEl) acceptRateEl.textContent = res.status === 'stuck' ? '0%' : '100%';

    // Update Inspector
    if (this.inspector) {
      this.inspector.update({
        current: { x: res.x || this.mountainRover.currentX, y: 0, z: this.mountainRover.getElevation(res.x || this.mountainRover.currentX) },
        delta: res.delta || 0,
        temp: res.temp || this.mountainSim.temp,
        status: res.status,
        moveType: res.status === 'escaping' ? 'worse_accepted' : (res.status === 'climbing' ? 'better' : 'stuck'),
        acceptanceProb: res.prob !== undefined ? res.prob : (res.delta > 0 ? 1.0 : 0.0),
        randomRoll: res.roll !== undefined ? res.roll : 0.5,
        iteration: this.stepCount,
        reason: this.mountainRover.thoughtSubtext || this.mountainRover.thoughtText
      }, this.algorithm);
    }
  }

  step() {
    this.stepCount++;

    // 0. Handle Mountain & Rover Mode
    if (this.activeView === 'mountain' && this.mountainSim) {
      this.mountainSim.step();
      return;
    }

    // 1. Handle Discrete TSP Mode
    if (this.activeView === 'tsp' && this.tspVisualizer) {
      let result;
      if (this.algorithm === 'simulatedAnnealing') {
        const temp = Math.max(0.01, 20.0 * Math.pow(0.98, this.stepCount));
        result = this.tspVisualizer.stepSimulatedAnnealing(temp);
      } else {
        result = this.tspVisualizer.stepHillClimbing();
      }

      if (result.accepted) {
        if (result.delta < 0) this.soundFX.playStepUphill();
        else this.soundFX.playEscapingMove();
      }
      this.updateUI(result);
      return;
    }

    // 2. Handle Race Mode (Hill Climbing vs Simulated Annealing)
    if (this.mode === 'race') {
      const raceResult = this.raceManager.step();
      if (!raceResult) return;

      // Update Visualizers
      this.surface3D?.updateAgent(raceResult, 'race');
      this.contour2D?.render(raceResult, 'race');

      // Update Chart
      this.chart?.addDataPoint('race', raceResult);

      // Audio feedback
      if (raceResult.sa.result?.moveType === 'worse_accepted') {
        this.soundFX.playEscapingMove();
      } else if (raceResult.sa.result?.accepted) {
        this.soundFX.playStepUphill();
      }

      // Check Race Finish
      if (raceResult.isFinished) {
        this.pause();
        const banner = document.getElementById('raceResultBanner');
        if (banner) {
          banner.classList.remove('hidden');
          if (raceResult.winner === 'sa') {
            banner.innerHTML = `🏆 <b>Simulated Annealing Won!</b> Escaped local traps to reach altitude <b>${raceResult.sa.bestSoFar.z.toFixed(2)}</b> vs Hill Climbing's <b>${raceResult.hc.bestSoFar.z.toFixed(2)}</b>!`;
            banner.className = 'mt-3 p-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs font-semibold text-center';
            this.soundFX.playSummitFanfare();
          } else if (raceResult.winner === 'hc') {
            banner.innerHTML = `🏁 <b>Hill Climbing Won!</b> Reached height <b>${raceResult.hc.bestSoFar.z.toFixed(2)}</b> faster.`;
            banner.className = 'mt-3 p-3 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-200 text-xs font-semibold text-center';
          } else {
            banner.innerHTML = `🤝 <b>Dead Heat Tie!</b> Both algorithms reached identical height <b>${raceResult.sa.bestSoFar.z.toFixed(2)}</b>.`;
            banner.className = 'mt-3 p-3 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 text-xs font-semibold text-center';
          }
        }
      }

      this.updateRaceUI(raceResult);
      return;
    }

    // 3. Handle Single Algorithm Mode
    let stepResult = null;
    if (this.algorithm === 'simulatedAnnealing') {
      stepResult = this.sa.step();
      if (stepResult) {
        stepResult.iteration = this.stepCount;
        this.surface3D?.updateAgent({ current: stepResult.current, candidates: stepResult.candidates, algorithm: 'simulatedAnnealing' }, 'single');
        this.contour2D?.render({ current: stepResult.current, candidates: stepResult.candidates, algorithm: 'simulatedAnnealing' }, 'single');
        this.chart?.addDataPoint('single', stepResult);
        this.inspector?.update(stepResult, 'simulatedAnnealing');

        // Audio feedback
        if (stepResult.moveType === 'worse_accepted') {
          this.soundFX.playEscapingMove();
        } else if (stepResult.accepted) {
          this.soundFX.playStepUphill();
        } else if (stepResult.status === 'frozen') {
          this.soundFX.playSummitFanfare();
          this.pause();
        }
      }
    } else {
      // Hill Climbing
      stepResult = this.hc.step();
      if (stepResult) {
        stepResult.iteration = this.stepCount;
        this.surface3D?.updateAgent({ current: stepResult.current, candidates: stepResult.candidates, algorithm: 'hillClimbing' }, 'single');
        this.contour2D?.render({ current: stepResult.current, candidates: stepResult.candidates, algorithm: 'hillClimbing' }, 'single');
        this.chart?.addDataPoint('single', stepResult);
        this.inspector?.update(stepResult, 'hillClimbing');

        // Audio feedback
        if (stepResult.acceptedMove) {
          this.soundFX.playStepUphill();
        } else if (stepResult.status === 'stuck') {
          this.soundFX.playStuck();
          if (this.hc.variant !== 'random_restart') {
            this.pause();
          }
        }
      }
    }

    this.updateUI(stepResult);
  }

  updateUI(stepResult = null) {
    const iterEl = document.getElementById('statIteration');
    const heightEl = document.getElementById('statHeight');
    const bestEl = document.getElementById('statBest');
    const tempEl = document.getElementById('statTemp');
    const acceptRateEl = document.getElementById('statAcceptRate');

    if (iterEl) iterEl.textContent = this.stepCount;

    if (this.algorithm === 'simulatedAnnealing' && this.sa) {
      if (heightEl) heightEl.textContent = this.sa.current ? this.sa.current.z.toFixed(3) : '--';
      if (bestEl) bestEl.textContent = this.sa.bestSoFar ? this.sa.bestSoFar.z.toFixed(3) : '--';
      if (tempEl) tempEl.textContent = `${this.sa.temp.toFixed(2)}°`;
      if (acceptRateEl) {
        const rate = (this.sa.recentDecisions.length > 0)
          ? ((this.sa.recentDecisions.reduce((a, b) => a + b, 0) / this.sa.recentDecisions.length) * 100).toFixed(0)
          : '100';
        acceptRateEl.textContent = `${rate}%`;
      }
    } else if (this.hc) {
      if (heightEl) heightEl.textContent = this.hc.current ? this.hc.current.z.toFixed(3) : '--';
      if (bestEl) bestEl.textContent = this.hc.bestSoFar ? this.hc.bestSoFar.z.toFixed(3) : '--';
      if (tempEl) tempEl.textContent = 'N/A';
      if (acceptRateEl) acceptRateEl.textContent = this.hc.status === 'stuck' ? '0%' : '100%';
    }
  }

  updateRaceUI(raceResult) {
    const iterEl = document.getElementById('statIteration');
    const heightEl = document.getElementById('statHeight');
    const bestEl = document.getElementById('statBest');
    const tempEl = document.getElementById('statTemp');

    if (iterEl) iterEl.textContent = raceResult.iteration;
    if (heightEl) heightEl.textContent = `HC: ${raceResult.hc.current.z.toFixed(2)} | SA: ${raceResult.sa.current.z.toFixed(2)}`;
    if (bestEl) bestEl.textContent = `HC: ${raceResult.hc.bestSoFar.z.toFixed(2)} | SA: ${raceResult.sa.bestSoFar.z.toFixed(2)}`;
    if (tempEl) tempEl.textContent = `${raceResult.sa.temp.toFixed(2)}°`;
  }
}

// Instantiate when window DOM is fully loaded
window.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
