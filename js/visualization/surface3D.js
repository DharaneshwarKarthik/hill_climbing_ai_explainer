/**
 * 3D Terrain Visualizer using Three.js and WebGL
 * Renders optimization landscapes, agent orbs, trajectory trails,
 * candidate evaluation probes, and supports interactive click-to-place.
 */

export class Surface3DVisualizer {
  constructor(containerElement, onUserClickPosition = null) {
    this.container = containerElement;
    this.onUserClickPosition = onUserClickPosition;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.terrainMesh = null;
    this.wireframeMesh = null;
    this.landscape = null;

    // Agent visual meshes
    this.agentMeshes = {
      primary: null,
      primaryLight: null,
      primaryTrail: null,
      primaryTrailGeo: null,
      primaryTrailPoints: [],

      secondary: null, // For Race Mode (Simulated Annealing)
      secondaryLight: null,
      secondaryTrail: null,
      secondaryTrailGeo: null,
      secondaryTrailPoints: []
    };

    // Candidate probe markers
    this.candidateGroup = null;

    this.animationFrameId = null;
    this.raycaster = null;
    this.mouse = null;
    this.gridResolution = 100; // 100x100 mesh resolution for silky smooth terrain

    this.init();
  }

  init() {
    const THREE = window.THREE;
    if (!THREE) {
      console.error('Three.js not loaded!');
      this.container.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center p-6 text-center text-slate-400">
          <p class="text-sm font-semibold text-rose-400 mb-1">Three.js library is not yet loaded.</p>
          <p class="text-xs text-slate-500">Switching to 2D Topographic Heatmap view.</p>
        </div>
      `;
      return;
    }

    // Verify WebGL context availability
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
      if (!gl) {
        throw new Error('WebGL not supported');
      }
    } catch (e) {
      this.container.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center p-6 text-center text-slate-400">
          <p class="text-sm font-semibold text-amber-400 mb-1">WebGL is disabled or not supported in this browser.</p>
          <p class="text-xs text-slate-500">Please switch to the 2D Topographic Map view above for full interactive visualization.</p>
        </div>
      `;
      return;
    }

    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 500;

    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0f17); // Sleek deep space dark
    this.scene.fog = new THREE.FogExp2(0x0c0f17, 0.025);

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    this.camera.position.set(0, 18, 22);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 4. OrbitControls
    if (window.THREE.OrbitControls) {
      this.controls = new window.THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.02; // Prevent going below horizon
      this.controls.minDistance = 6;
      this.controls.maxDistance = 50;
      this.controls.target.set(0, 1.5, 0);
    }

    // 5. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
    dirLight.position.set(15, 25, 15);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    this.scene.add(dirLight);

    const accentLight = new THREE.DirectionalLight(0x38bdf8, 0.4);
    accentLight.position.set(-15, 10, -15);
    this.scene.add(accentLight);

    // 6. Candidate Probe Group
    this.candidateGroup = new THREE.Group();
    this.scene.add(this.candidateGroup);

    // 7. Raycasting for interactive click-to-place
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      this.pointerDownTime = Date.now();
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      // Check if it was a click rather than a drag rotate
      const dist = Math.hypot(e.clientX - (this.pointerDownPos?.x || 0), e.clientY - (this.pointerDownPos?.y || 0));
      const duration = Date.now() - (this.pointerDownTime || 0);

      if (dist < 5 && duration < 300) {
        this.handleClick(e);
      }
    });

    // Window resize observer
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(this.container);

    // 8. Agent Meshes
    this.createAgentMeshes();

    // 9. Start render loop
    this.animate = this.animate.bind(this);
    this.animate();
  }

  createAgentMeshes() {
    const THREE = window.THREE;
    if (!THREE) return;

    // Agent 1: Cyan / Primary (Hill Climbing or Single Agent)
    const sphereGeo1 = new THREE.SphereGeometry(0.35, 32, 32);
    const sphereMat1 = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00a3cc,
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.8
    });
    const agent1 = new THREE.Mesh(sphereGeo1, sphereMat1);
    agent1.castShadow = true;
    agent1.visible = false;
    this.scene.add(agent1);
    this.agentMeshes.primary = agent1;

    const light1 = new THREE.PointLight(0x00f0ff, 1.2, 5);
    agent1.add(light1);
    this.agentMeshes.primaryLight = light1;

    // Agent 1 Trail
    const maxTrailPoints = 1200;
    const trailGeo1 = new THREE.BufferGeometry();
    const positions1 = new Float32Array(maxTrailPoints * 3);
    trailGeo1.setAttribute('position', new THREE.BufferAttribute(positions1, 3));
    trailGeo1.setDrawRange(0, 0);

    const trailMat1 = new THREE.LineBasicMaterial({
      color: 0x00f0ff,
      linewidth: 2,
      transparent: true,
      opacity: 0.85
    });
    const trailLine1 = new THREE.Line(trailGeo1, trailMat1);
    this.scene.add(trailLine1);
    this.agentMeshes.primaryTrail = trailLine1;
    this.agentMeshes.primaryTrailGeo = trailGeo1;

    // Agent 2: Fiery Amber / Orange (Simulated Annealing in Race Mode)
    const sphereGeo2 = new THREE.SphereGeometry(0.35, 32, 32);
    const sphereMat2 = new THREE.MeshStandardMaterial({
      color: 0xff7700,
      emissive: 0xff4400,
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.8
    });
    const agent2 = new THREE.Mesh(sphereGeo2, sphereMat2);
    agent2.castShadow = true;
    agent2.visible = false;
    this.scene.add(agent2);
    this.agentMeshes.secondary = agent2;

    const light2 = new THREE.PointLight(0xff7700, 1.2, 5);
    agent2.add(light2);
    this.agentMeshes.secondaryLight = light2;

    // Agent 2 Trail
    const trailGeo2 = new THREE.BufferGeometry();
    const positions2 = new Float32Array(maxTrailPoints * 3);
    trailGeo2.setAttribute('position', new THREE.BufferAttribute(positions2, 3));
    trailGeo2.setDrawRange(0, 0);

    const trailMat2 = new THREE.LineBasicMaterial({
      color: 0xff9900,
      linewidth: 2,
      transparent: true,
      opacity: 0.85
    });
    const trailLine2 = new THREE.Line(trailGeo2, trailMat2);
    this.scene.add(trailLine2);
    this.agentMeshes.secondaryTrail = trailLine2;
    this.agentMeshes.secondaryTrailGeo = trailGeo2;
  }

  setLandscape(landscape) {
    const THREE = window.THREE;
    if (!THREE) return;

    this.landscape = landscape;

    // Remove old terrain mesh if exists
    if (this.terrainMesh) {
      this.scene.remove(this.terrainMesh);
      this.terrainMesh.geometry.dispose();
      this.terrainMesh.material.dispose();
    }
    if (this.wireframeMesh) {
      this.scene.remove(this.wireframeMesh);
      this.wireframeMesh.geometry.dispose();
      this.wireframeMesh.material.dispose();
    }

    const { xMin, xMax, yMin, yMax } = landscape.domain;
    const width = xMax - xMin;
    const depth = yMax - yMin;
    const segs = this.gridResolution;

    const geometry = new THREE.PlaneGeometry(width, depth, segs, segs);
    geometry.rotateX(-Math.PI / 2); // Lay flat on X-Z plane

    const pos = geometry.attributes.position;
    const colors = [];
    let minZ = Infinity;
    let maxZ = -Infinity;

    // First pass: compute heights and min/max
    const heights = [];
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = -pos.getZ(i); // Map Z to Y coordinate
      // Transform local plane coords to landscape domain
      const worldX = (u / width) * (xMax - xMin) + (xMin + xMax) / 2;
      const worldY = (v / depth) * (yMax - yMin) + (yMin + yMax) / 2;

      const zVal = landscape.fn(worldX, worldY);
      heights.push({ zVal, worldX, worldY });
      if (zVal < minZ) minZ = zVal;
      if (zVal > maxZ) maxZ = zVal;
    }

    const zRange = Math.max(0.001, maxZ - minZ);
    const zScale = landscape.zScale || 0.5;

    // Second pass: apply scaled elevation and elevation-based vertex colors
    const color = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const { zVal } = heights[i];
      const normalizedElevation = (zVal - minZ) / zRange;
      const elevatedY = (zVal - minZ) * zScale;
      pos.setY(i, elevatedY);

      // Gradient colormap:
      // Low: Deep Indigo/Blue (0.0) -> Cyan (0.3) -> Emerald (0.6) -> Warm Gold (0.85) -> Radiant Crimson Peak (1.0)
      if (normalizedElevation < 0.25) {
        color.setHSL(0.65 - normalizedElevation * 0.4, 0.85, 0.35 + normalizedElevation * 0.2);
      } else if (normalizedElevation < 0.7) {
        color.setHSL(0.55 - (normalizedElevation - 0.25) * 0.7, 0.9, 0.45);
      } else {
        color.setHSL(0.12 - (normalizedElevation - 0.7) * 0.4, 0.95, 0.52);
      }

      colors.push(color.r, color.g, color.b);
    }

    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    // Shaded surface material
    const terrainMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.2,
      flatShading: false,
      side: THREE.DoubleSide
    });

    this.terrainMesh = new THREE.Mesh(geometry, terrainMaterial);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);

    // Subtle cyber wireframe overlay
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.08
    });
    this.wireframeMesh = new THREE.Mesh(geometry, wireMat);
    this.wireframeMesh.position.y += 0.01;
    this.scene.add(this.wireframeMesh);

    this.minZ = minZ;
    this.zScale = zScale;
    this.clearTrails();
  }

  // Convert mathematical (x, y) to Three.js (X, Y, Z) space
  mathToWorld(x, y) {
    if (!this.landscape) return { x: 0, y: 0, z: 0 };
    const zVal = this.landscape.fn(x, y);
    const elevatedY = (zVal - (this.minZ || 0)) * (this.zScale || 0.5) + 0.35;
    return {
      x: x,
      y: elevatedY,
      z: -y // Three.js Z axis is negative mathematical Y
    };
  }

  // Convert Three.js intersection point back to mathematical (x, y)
  worldToMath(worldX, worldZ) {
    return {
      x: worldX,
      y: -worldZ
    };
  }

  updateAgent(data, mode = 'single') {
    if (!this.landscape) return;

    if (mode === 'race') {
      // Race mode: update both HC (Agent 1) and SA (Agent 2)
      if (data.hc && data.hc.current) {
        this.updateSingleAgent('primary', data.hc.current, 0x00f0ff);
      }
      if (data.sa && data.sa.current) {
        this.updateSingleAgent('secondary', data.sa.current, 0xff7700);
      }
      if (this.agentMeshes.secondary) {
        this.agentMeshes.secondary.visible = true;
      }
    } else {
      // Single algorithm mode
      if (data.current) {
        const color = data.algorithm === 'simulatedAnnealing' ? 0xff7700 : 0x00f0ff;
        this.updateSingleAgent('primary', data.current, color);
      }
      if (this.agentMeshes.secondary) {
        this.agentMeshes.secondary.visible = false;
      }
      if (this.agentMeshes.secondaryTrail) {
        this.agentMeshes.secondaryTrail.visible = false;
      }
    }

    // Render candidate probes (evaluated neighbor moves)
    this.renderCandidateProbes(data.candidates || [], data.current);
  }

  updateSingleAgent(agentKey, pos, colorHex) {
    const mesh = this.agentMeshes[agentKey];
    const light = this.agentMeshes[`${agentKey}Light`];
    const trail = this.agentMeshes[`${agentKey}Trail`];
    const trailGeo = this.agentMeshes[`${agentKey}TrailGeo`];
    const trailPoints = this.agentMeshes[`${agentKey}TrailPoints`];

    if (!mesh || !pos) return;

    const world = this.mathToWorld(pos.x, pos.y);
    mesh.position.set(world.x, world.y, world.z);
    mesh.visible = true;

    if (colorHex) {
      mesh.material.color.setHex(colorHex);
      mesh.material.emissive.setHex(colorHex);
      if (light) light.color.setHex(colorHex);
      if (trail) trail.material.color.setHex(colorHex);
    }

    // Add point to trail
    trailPoints.push(world);
    if (trailPoints.length > 1000) trailPoints.shift();

    const positions = trailGeo.attributes.position.array;
    for (let i = 0; i < trailPoints.length; i++) {
      positions[i * 3] = trailPoints[i].x;
      positions[i * 3 + 1] = trailPoints[i].y + 0.05;
      positions[i * 3 + 2] = trailPoints[i].z;
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.setDrawRange(0, trailPoints.length);
    trail.visible = true;
  }

  renderCandidateProbes(candidates, currentPos) {
    const THREE = window.THREE;
    if (!THREE || !this.candidateGroup) return;

    // Clean previous candidate markers
    while (this.candidateGroup.children.length > 0) {
      const child = this.candidateGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }

    if (!candidates || candidates.length === 0 || !currentPos) return;

    const curWorld = this.mathToWorld(currentPos.x, currentPos.y);

    candidates.forEach((cand) => {
      const candWorld = this.mathToWorld(cand.x, cand.y);

      // Color code based on move status
      let colorHex = 0xef4444; // Red: rejected
      if (cand.status === 'better' || cand.status === 'selected') {
        colorHex = 0x22c55e; // Green: uphill / accepted
      } else if (cand.status === 'worse_accepted') {
        colorHex = 0xf59e0b; // Amber: downhill accepted via Boltzmann probability!
      }

      // 1. Candidate sphere marker
      const sphereGeo = new THREE.SphereGeometry(0.12, 16, 16);
      const sphereMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      sphereMesh.position.set(candWorld.x, candWorld.y, candWorld.z);
      this.candidateGroup.add(sphereMesh);

      // 2. Connecting ray line from agent to candidate
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(curWorld.x, curWorld.y, curWorld.z),
        new THREE.Vector3(candWorld.x, candWorld.y, candWorld.z)
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.65
      });
      const line = new THREE.Line(lineGeo, lineMat);
      this.candidateGroup.add(line);
    });
  }

  clearTrails() {
    this.agentMeshes.primaryTrailPoints = [];
    if (this.agentMeshes.primaryTrailGeo) {
      this.agentMeshes.primaryTrailGeo.setDrawRange(0, 0);
    }
    this.agentMeshes.secondaryTrailPoints = [];
    if (this.agentMeshes.secondaryTrailGeo) {
      this.agentMeshes.secondaryTrailGeo.setDrawRange(0, 0);
    }
    if (this.candidateGroup) {
      while (this.candidateGroup.children.length > 0) {
        const c = this.candidateGroup.children.pop();
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      }
    }
  }

  handleClick(event) {
    if (!this.terrainMesh || !this.onUserClickPosition) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObject(this.terrainMesh);

    if (intersects.length > 0) {
      const hit = intersects[0].point;
      const mathCoord = this.worldToMath(hit.x, hit.z);
      // Clamp to domain
      const { xMin, xMax, yMin, yMax } = this.landscape.domain;
      const clampedX = Math.max(xMin, Math.min(xMax, mathCoord.x));
      const clampedY = Math.max(yMin, Math.min(yMax, mathCoord.y));

      this.onUserClickPosition({ x: clampedX, y: clampedY });
    }
  }

  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    this.animationFrameId = requestAnimationFrame(this.animate);
    if (this.controls) this.controls.update();
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  destroy() {
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.renderer && this.renderer.domElement) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
