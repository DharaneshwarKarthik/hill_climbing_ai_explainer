/**
 * Optimization Landscapes and Benchmark Functions
 * Provides continuous mathematical landscapes for 3D/2D visualization,
 * as well as discrete optimization benchmarks (TSP).
 */

export const LANDSCAPES = {
  twinPeaks: {
    id: 'twinPeaks',
    name: 'Twin Peaks (Local Trap)',
    category: 'continuous',
    description: 'A classic local-optima trap with a deceptive local summit and a true global peak separated by a deep valley. The ultimate test for escaping local optima!',
    formulaText: 'f(x, y) = 8 e^{-(x+2)^2 - (y+2)^2} + 12 e^{-0.6((x-2.5)^2 + (y-2.5)^2)} - 0.05(x^2 + y^2)',
    domain: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
    defaultStart: { x: -2.3, y: -2.3 },
    globalOptimum: { x: 2.5, y: 2.5, z: 11.37 },
    localOptima: [{ x: -2.0, y: -2.0, z: 7.6 }],
    type: 'maximize',
    zScale: 0.8,
    fn: (x, y) => {
      const peak1 = 8 * Math.exp(-Math.pow(x + 2, 2) - Math.pow(y + 2, 2)); // Local peak (~8)
      const peak2 = 12 * Math.exp(-0.6 * (Math.pow(x - 2.5, 2) + Math.pow(y - 2.5, 2))); // Global peak (~12)
      const slope = -0.05 * (x * x + y * y);
      return peak1 + peak2 + slope;
    },
    gradient: (x, y) => {
      const eps = 0.001;
      const fn = LANDSCAPES.twinPeaks.fn;
      return {
        dx: (fn(x + eps, y) - fn(x - eps, y)) / (2 * eps),
        dy: (fn(x, y + eps) - fn(x, y - eps)) / (2 * eps)
      };
    }
  },

  rastrigin: {
    id: 'rastrigin',
    name: 'Rastrigin Function',
    category: 'continuous',
    description: 'A treacherous grid of dozens of local peaks created by sinusoidal ripples. Greedy hill climbing almost always gets stuck immediately.',
    formulaText: 'f(x, y) = 30 - [x^2 - 6\\cos(2\\pi x) + y^2 - 6\\cos(2\\pi y)]',
    domain: { xMin: -4, xMax: 4, yMin: -4, yMax: 4 },
    defaultStart: { x: -3.2, y: 2.8 },
    globalOptimum: { x: 0, y: 0, z: 42 },
    type: 'maximize',
    zScale: 0.28,
    fn: (x, y) => {
      // Inverted Rastrigin for maximization (summit at 0,0)
      const val = 30 - (x * x - 6 * Math.cos(2 * Math.PI * x) + y * y - 6 * Math.cos(2 * Math.PI * y));
      return val;
    },
    gradient: (x, y) => {
      const eps = 0.001;
      const fn = LANDSCAPES.rastrigin.fn;
      return {
        dx: (fn(x + eps, y) - fn(x - eps, y)) / (2 * eps),
        dy: (fn(x, y + eps) - fn(x, y - eps)) / (2 * eps)
      };
    }
  },

  ackley: {
    id: 'ackley',
    name: 'Ackley Funnel',
    category: 'continuous',
    description: 'A nearly flat outer region with modulated waves leading into an extremely steep central peak.',
    formulaText: 'f(x, y) = 20 e^{-0.2\\sqrt{0.5(x^2+y^2)}} + e^{0.5(\\cos(2\\pi x)+\\cos(2\\pi y))} - e',
    domain: { xMin: -4, xMax: 4, yMin: -4, yMax: 4 },
    defaultStart: { x: 3.1, y: -2.9 },
    globalOptimum: { x: 0, y: 0, z: 20 },
    type: 'maximize',
    zScale: 0.45,
    fn: (x, y) => {
      const term1 = 20 * Math.exp(-0.2 * Math.sqrt(0.5 * (x * x + y * y)));
      const term2 = Math.exp(0.5 * (Math.cos(2 * Math.PI * x) + Math.cos(2 * Math.PI * y)));
      return term1 + term2 - Math.E;
    },
    gradient: (x, y) => {
      const eps = 0.001;
      const fn = LANDSCAPES.ackley.fn;
      return {
        dx: (fn(x + eps, y) - fn(x - eps, y)) / (2 * eps),
        dy: (fn(x, y + eps) - fn(x, y - eps)) / (2 * eps)
      };
    }
  },

  rosenbrock: {
    id: 'rosenbrock',
    name: 'Rosenbrock Valley (Banana)',
    category: 'continuous',
    description: 'The famous curved parabolic valley. Falling into the valley is easy, but ascending along the curved path to the global summit requires navigating a narrow ridge.',
    formulaText: 'f(x, y) = 25 - [0.1(1-x)^2 + (y - x^2)^2]',
    domain: { xMin: -2.5, xMax: 2.5, yMin: -1.5, yMax: 3.5 },
    defaultStart: { x: -1.8, y: 2.5 },
    globalOptimum: { x: 1.0, y: 1.0, z: 25.0 },
    type: 'maximize',
    zScale: 0.35,
    fn: (x, y) => {
      const val = 25 - (0.1 * Math.pow(1 - x, 2) + Math.pow(y - x * x, 2));
      return Math.max(-5, val);
    },
    gradient: (x, y) => {
      const eps = 0.001;
      const fn = LANDSCAPES.rosenbrock.fn;
      return {
        dx: (fn(x + eps, y) - fn(x - eps, y)) / (2 * eps),
        dy: (fn(x, y + eps) - fn(x, y - eps)) / (2 * eps)
      };
    }
  },

  plateauSaddle: {
    id: 'plateauSaddle',
    name: 'Plateau & Saddle Pass',
    category: 'continuous',
    description: 'A broad flat plateau where gradients vanish (zero slope) and a mountain pass (saddle point). Demonstrates the Plateau Problem in Hill Climbing.',
    formulaText: 'f(x, y) = 5 \\tanh(x + y) + 2(x^2 - y^2) e^{-0.2(x^2+y^2)} + 5',
    domain: { xMin: -4, xMax: 4, yMin: -4, yMax: 4 },
    defaultStart: { x: -3.0, y: -2.5 },
    globalOptimum: { x: 2.8, y: 2.8, z: 12.0 },
    type: 'maximize',
    zScale: 0.6,
    fn: (x, y) => {
      const p = 5 * Math.tanh(0.7 * (x + y));
      const s = 2 * (x * x - y * y) * Math.exp(-0.25 * (x * x + y * y));
      return p + s + 5;
    },
    gradient: (x, y) => {
      const eps = 0.001;
      const fn = LANDSCAPES.plateauSaddle.fn;
      return {
        dx: (fn(x + eps, y) - fn(x - eps, y)) / (2 * eps),
        dy: (fn(x, y + eps) - fn(x, y - eps)) / (2 * eps)
      };
    }
  },

  sphere: {
    id: 'sphere',
    name: 'Convex Dome (Baseline)',
    category: 'continuous',
    description: 'A smooth, unimodal quadratic dome with exactly one peak. Both Hill Climbing and Simulated Annealing easily succeed here.',
    formulaText: 'f(x, y) = 15 - (x^2 + y^2)',
    domain: { xMin: -4, xMax: 4, yMin: -4, yMax: 4 },
    defaultStart: { x: -3.2, y: -3.2 },
    globalOptimum: { x: 0, y: 0, z: 15.0 },
    type: 'maximize',
    zScale: 0.5,
    fn: (x, y) => {
      return 15 - (x * x + y * y);
    },
    gradient: (x, y) => {
      return { dx: -2 * x, dy: -2 * y };
    }
  }
};

/**
 * Discrete Traveling Salesperson Problem (TSP) benchmark generator
 */
export function createTSPProblem(cityCount = 24, seed = 42) {
  // Simple seeded pseudorandom generator for reproducible city maps
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  const cities = [];
  const width = 600;
  const height = 400;
  const padding = 40;

  for (let i = 0; i < cityCount; i++) {
    cities.push({
      id: i,
      x: padding + rand() * (width - 2 * padding),
      y: padding + rand() * (height - 2 * padding)
    });
  }

  // Calculate distance between two cities
  const dist = (c1, c2) => {
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // Calculate total tour length (closed loop)
  const calculateTourLength = (tour) => {
    let total = 0;
    for (let i = 0; i < tour.length; i++) {
      const from = cities[tour[i]];
      const to = cities[tour[(i + 1) % tour.length]];
      total += dist(from, to);
    }
    return total;
  };

  // Initial tour: sequential or shuffled
  const initialTour = Array.from({ length: cityCount }, (_, i) => i);
  // Shuffle to create a tangled initial tour
  for (let i = initialTour.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [initialTour[i], initialTour[j]] = [initialTour[j], initialTour[i]];
  }

  return {
    cities,
    width,
    height,
    dist,
    calculateTourLength,
    initialTour: [...initialTour],
    // 2-opt swap neighbor generator: reverses segment between i and k
    generateNeighbor: (currentTour) => {
      const n = currentTour.length;
      let i = Math.floor(Math.random() * n);
      let k = Math.floor(Math.random() * n);
      if (i > k) [i, k] = [k, i];
      if (i === k || (i === 0 && k === n - 1)) {
        k = (i + 1) % n;
      }
      
      const newTour = [...currentTour];
      // 2-opt segment reversal
      while (i < k) {
        [newTour[i], newTour[k]] = [newTour[k], newTour[i]];
        i++;
        k--;
      }
      return newTour;
    }
  };
}

