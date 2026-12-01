# 🏔️ AI Explainer: Heuristic Search & Mountain Rover Playground

An interactive, visual AI Explainer inspired by the famous *TensorFlow Neural Network Playground*. This application brings heuristic search algorithms to life with an interactive **Mountain Rover & Hiker** simulation, demonstrating how **Hill Climbing** and **Simulated Annealing** navigate complex optimization landscapes, why greedy algorithms get trapped in local optima (the "False Summit"), and how thermal annealing enables the rover to cross the "Valley of Doubt" and conquer the true "Everest Global Summit".

Built with **HTML5 Canvas (2.5D Animated Mountain & Discrete TSP)**, **Three.js (WebGL 3D)**, modern ES Modules, and zero build dependencies.

---

## 🌟 Key Features

### 1. 🚙 Mountain Rover & Climber Simulation (Hero Experience)
- **Animated Mountain Range**: Cross-section featuring a **False Summit (Local Optimum at 450m)**, the **Valley of Doubt (Downhill Barrier at 200m)**, and the towering **Everest Peak (Global Optimum at 880m)** with an animated waving flag.
- **Dynamic Character**: Switch between the **🚙 Mountain Rover** (with spinning wheels, suspension tilting to slope angles, headlights beam, and thermal thrusters) and the **🧗 Hiker** (with animated walking poles and backpack).
- **AI Thought Bubbles**: Real-time dialog balloons above the character explaining its decisions in plain English (*"Trapped! Both sides lead downhill!"* or *"Temperature is 65°! Plunging into valley to escape trap!"*).
- **Interactive Drag-and-Drop**: Click and drag the car/hiker anywhere on the mountain with your mouse to test any starting position!
- **Interactive Story Chapters**: 1-click guided chapters:
  - *Chapter 1: The Greedy Trap* (watch Hill Climbing get trapped at the False Summit)
  - *Chapter 2: Heat Up!* (Simulated Annealing activates thermal boost and crosses the valley)
  - *Chapter 3: Everest Summit* (cools down to freeze triumphantly at the Global Peak)

### 2. 🤖 Algorithms Included
- **Hill Climbing**:
  - **Steepest-Ascent Hill Climbing**: Evaluates all neighboring directions and strictly chooses the steepest uphill move.
  - **Simple (First-Choice) Hill Climbing**: Evaluates candidates sequentially and accepts the first uphill move found.
  - **Stochastic Hill Climbing**: Selects probabilistically among uphill moves proportional to their slope.
  - **Random Restart Hill Climbing**: Detects local traps and restarts the search from a random new location across the domain.
- **Simulated Annealing**:
  - **Metropolis-Hastings Criterion**: Accepts uphill moves unconditionally ($P=1.0$), and accepts downhill moves with probability $P = \exp(\Delta E / T)$.
  - **Cooling Schedules**:
    - *Exponential*: $T_{k+1} = \alpha \cdot T_k$
    - *Linear*: $T_{k+1} = T_0 - k \cdot \beta$
    - *Logarithmic*: $T_k = T_0 / \ln(1 + k)$
    - *Fast Cauchy*: $T_k = T_0 / (1 + k)$
  - Dynamic cooling temperature gauge, rolling acceptance rate, and adaptive search neighborhood.

### 3. ⚔️ Head-to-Head Race Mode (Hill Climbing vs Simulated Annealing)
- Race both algorithms side-by-side simultaneously from the **exact same starting coordinate** on the exact same terrain!
- Watch Hill Climbing rush up and get stuck in the nearest false peak within steps, while Simulated Annealing shakes out of the local trap and ascends the true global summit.

### 4. 🚚 Discrete Combinatorial Optimization (Traveling Salesperson Problem / TSP)
- Switch views to the 24-city **Traveling Salesperson Problem (TSP)**!
- Explains how continuous heuristic ideas translate to discrete NP-hard problems using **2-opt edge swaps**.
- Watch Simulated Annealing untangle intersecting roads while Hill Climbing gets stuck with knots.

### 5. 🔬 "Under The Hood" Live Math Inspector
- **Real-Time Formula Breakdown**: Live values for Current Height $E$, Neighbor Change $\Delta E$, Temperature $T$, and Acceptance Probability $P = \exp(\Delta E / T)$.
- **Dice Roll vs Probability Meter**: Visual comparison between the pseudo-random roll $r \in [0, 1)$ and acceptance threshold $P$.
- **Interactive Formula Sandbox**: Dedicated sliders for $T$ and $\Delta E$ to experiment and observe how temperature flattens or steepens the acceptance curve.
- **Step Decision Stream**: Live chronological feed of every decision made (uphill step, downhill leap, rejection, stuck).

### 6. 🔊 Procedural Sound Effects
- Pure Web Audio API synthesizer generates tactile acoustic feedback: ascending tones for climbing, vibrato chimes for escaping traps, low thuds for stalling, and summit fanfare upon convergence.

---

## ⛰️ Benchmark Landscapes

1. **Twin Peaks (Local Trap)**: Two summits (local peak at height ~7.6 and global peak at height ~11.4) separated by a deep valley. The definitive test for local optima escape.
2. **Rastrigin Function**: A sea of dozens of regularly spaced sinusoidal traps. Greedy hill climbing gets trapped almost instantly.
3. **Ackley Funnel**: A nearly flat outer basin with rippling waves leading into a sharp central funnel.
4. **Rosenbrock Banana Valley**: A curved parabolic valley where navigation to the global summit requires navigating a narrow ridge.
5. **Plateau & Saddle Pass**: Flat terrain with zero gradient slope, demonstrating the Plateau Problem.
6. **Convex Dome (Baseline)**: A smooth unimodal paraboloid where all algorithms succeed.

---

## 🚀 Running Locally

Because this project uses native modern ES Modules and standard browser APIs, **no build step, bundler, or `npm install` is required!**

### Option 1: Python HTTP Server (Recommended)
```bash
# From the repository root
python3 -m http.server 8000
```
Open [http://localhost:8000](http://localhost:8000) in your browser.

### Option 2: VS Code Live Server
Right-click `index.html` in VS Code and select **"Open with Live Server"**.

---

## 📦 Deploying to GitHub Pages

This repository is pre-configured with a GitHub Actions workflow (`.github/workflows/deploy.yml`) for automatic 1-click deployment to GitHub Pages.

### Step-by-Step GitHub Deployment:

1. **Create a new repository on GitHub** (e.g. `ai-explainer-playground`).
2. **Push your local code to GitHub**:
   ```bash
   git add .
   git commit -m "Initial commit: AI Explainer Playground"
   git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/ai-explainer-playground.git
   git push -u origin main
   ```
3. **Enable GitHub Pages in Repository Settings**:
   - Go to your repository on GitHub.
   - Click **Settings** ➔ **Pages** (in the left sidebar).
   - Under **Build and deployment** ➔ **Source**, select **GitHub Actions** (or select **Deploy from a branch** ➔ `main` / `root`).
4. **Your website is live!**
   GitHub will deploy your website to:
   ```
   https://<YOUR_GITHUB_USERNAME>.github.io/ai-explainer-playground/
   ```

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Toggle Play / Pause |
| <kbd>S</kbd> | Advance 1 Step |
| <kbd>R</kbd> | Reset Search |
| <kbd>M</kbd> | Toggle Sound Effects |

---

## 📐 Mathematical Formulation

### Hill Climbing
At step $k$ with current state $x_k$:
$$\text{Propose } x' \in \mathcal{N}(x_k)$$
$$x_{k+1} = \begin{cases} x' & \text{if } f(x') > f(x_k) \\ x_k & \text{otherwise} \end{cases}$$

### Simulated Annealing
At step $k$ with current state $x_k$ and temperature $T_k$:
$$\Delta E = f(x') - f(x_k)$$
$$P(\text{accept } x') = \begin{cases} 1.0 & \text{if } \Delta E > 0 \\ \exp\left(\frac{\Delta E}{T_k}\right) & \text{if } \Delta E \le 0 \end{cases}$$
Generate random roll $r \sim \mathcal{U}(0, 1)$:
$$x_{k+1} = \begin{cases} x' & \text{if } r < P(\text{accept } x') \\ x_k & \text{otherwise} \end{cases}$$

---

## 📄 License
MIT License. Free to use, modify, and learn from!

