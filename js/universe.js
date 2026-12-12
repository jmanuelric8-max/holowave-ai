import * as THREE from 'three';

const PARTICLE_COUNT = 3500;

function createGlowTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(186, 230, 253, 0.85)');
  grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.2)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export class ParticleUniverse {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = 'galaxy';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#020307');

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    this.camera.position.set(0, 4, 33);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.positions = new Float32Array(PARTICLE_COUNT * 3);
    this.velocities = new Float32Array(PARTICLE_COUNT * 3);
    this.homePositions = new Float32Array(PARTICLE_COUNT * 3);
    this.colors = new Float32Array(PARTICLE_COUNT * 3);

    this.#initParticles();
    this.#initHandBeacons();
  }

  #initParticles() {
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.material = new THREE.PointsMaterial({
      size: 0.42,
      map: createGlowTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.scene.add(this.points);

    this.setMode('galaxy', true);
  }

  setMode(mode, immediate = false) {
    this.mode = mode;
    const temp = new THREE.Color();

    if (mode === 'sphere') {
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const c1 = new THREE.Color('#facc15');
      const c2 = new THREE.Color('#22d3ee');
      const radius = 10.5;

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const yNorm = 1 - (i / (PARTICLE_COUNT - 1)) * 2;
        const rSlice = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
        const theta = goldenAngle * i;

        const idx = i * 3;
        this.homePositions[idx] = Math.cos(theta) * rSlice * radius;
        this.homePositions[idx + 1] = yNorm * radius;
        this.homePositions[idx + 2] = Math.sin(theta) * rSlice * radius;

        temp.copy(c1).lerp(c2, (yNorm + 1) * 0.5);
        this.colors[idx] = temp.r;
        this.colors[idx + 1] = temp.g;
        this.colors[idx + 2] = temp.b;
      }
    } else if (mode === 'wave') {
      const cols = 70;
      const rows = 50;
      const c1 = new THREE.Color('#10b981');
      const c2 = new THREE.Color('#38bdf8');
      const c3 = new THREE.Color('#818cf8');

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = (col - (cols - 1) / 2) * 0.52;
        const z = (row - (rows - 1) / 2) * 0.52;

        const idx = i * 3;
        this.homePositions[idx] = x;
        this.homePositions[idx + 1] = 0;
        this.homePositions[idx + 2] = z;

        const t = row / rows;
        temp.copy(c1).lerp(t < 0.5 ? c2 : c3, t);
        this.colors[idx] = temp.r;
        this.colors[idx + 1] = temp.g;
        this.colors[idx + 2] = temp.b;
      }
    } else {
      // Modo Galaxia Espiral
      const c1 = new THREE.Color('#22d3ee');
      const c2 = new THREE.Color('#818cf8');
      const c3 = new THREE.Color('#f472b6');

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const angle = Math.random() * Math.PI * 2;
        const arm = (i % 3) * ((Math.PI * 2) / 3);
        const radius = 2 + Math.pow(Math.random(), 0.75) * 16;
        const swirl = radius * 0.35 + angle * 0.25 + arm;

        const idx = i * 3;
        this.homePositions[idx] = Math.cos(swirl) * radius + (Math.random() - 0.5) * 1.8;
        this.homePositions[idx + 1] = (Math.random() - 0.5) * (4.5 - radius * 0.15);
        this.homePositions[idx + 2] = Math.sin(swirl) * radius + (Math.random() - 0.5) * 1.8;

        const t = radius / 18;
        temp.copy(c1).lerp(t < 0.5 ? c2 : c3, t);
        this.colors[idx] = temp.r;
        this.colors[idx + 1] = temp.g;
        this.colors[idx + 2] = temp.b;
      }
    }

    if (immediate) {
      this.positions.set(this.homePositions);
      this.geometry.attributes.position.needsUpdate = true;
    }
    this.geometry.attributes.color.needsUpdate = true;
  }

  #initHandBeacons() {
    this.beacons = [0, 1].map(() => {
      const group = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 20, 20),
        new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.9 })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.04, 12, 40),
        new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.75 })
      );
      group.add(core, ring);
      group.visible = false;
      this.scene.add(group);
      return { group, core, ring };
    });
  }

  triggerPulse() {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      const x = this.positions[idx];
      const y = this.positions[idx + 1];
      const z = this.positions[idx + 2];
      const len = Math.hypot(x, y, z) + 0.001;
      const speed = 12 + Math.random() * 14;
      this.velocities[idx] += (x / len) * speed;
      this.velocities[idx + 1] += (y / len) * speed;
      this.velocities[idx + 2] += (z / len) * speed;
    }
  }

  update(dt, elapsedSec, attractors, audioEnergy = 0) {
    this.material.size = 0.42 + audioEnergy * 0.34;
    this.points.rotation.y = elapsedSec * (this.mode === 'wave' ? 0.04 : 0.08 + audioEnergy * 0.14);

    const invRot = -this.points.rotation.y;
    const cosR = Math.cos(invRot);
    const sinR = Math.sin(invRot);

    const localAttractors = attractors.map((a, idx) => {
      const worldX = (a.x - 0.5) * 34;
      const worldY = (0.5 - a.y) * 20;
      const worldZ = 0;

      const beacon = this.beacons[idx];
      if (beacon) {
        beacon.group.visible = true;
        beacon.group.position.set(worldX, worldY, worldZ);
        beacon.ring.rotation.x = elapsedSec * 2.2;
        beacon.ring.rotation.y = elapsedSec * 1.6;
        const beaconColor =
          a.gesture === 'pinch' ? '#facc15' : a.gesture === 'fist' ? '#f43f5e' : '#22d3ee';
        beacon.core.material.color.set(beaconColor);
        beacon.group.scale.setScalar((a.gesture === 'pinch' ? 1.35 : 1.0) + audioEnergy * 0.3);
      }

      return {
        lx: worldX * cosR - worldZ * sinR,
        ly: worldY,
        lz: worldX * sinR + worldZ * cosR,
        gesture: a.gesture
      };
    });

    for (let i = attractors.length; i < this.beacons.length; i++) {
      this.beacons[i].group.visible = false;
    }

    const springStiffness = this.mode === 'wave' ? 2.4 : 1.35;
    const pulseScale = 1 + audioEnergy * 0.14;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      const px = this.positions[idx];
      const py = this.positions[idx + 1];
      const pz = this.positions[idx + 2];

      let vx = this.velocities[idx];
      let vy = this.velocities[idx + 1];
      let vz = this.velocities[idx + 2];

      const hx = this.homePositions[idx];
      const hz = this.homePositions[idx + 2];
      let hy = this.homePositions[idx + 1];

      if (this.mode === 'wave') {
        const dist = Math.hypot(hx, hz);
        hy = Math.sin(dist * 0.6 - elapsedSec * 2.8) * (1.8 + audioEnergy * 2.6);
      }

      vx += (hx * pulseScale - px) * springStiffness * dt;
      vy += (hy * pulseScale - py) * springStiffness * dt;
      vz += (hz * pulseScale - pz) * springStiffness * dt;

      for (const att of localAttractors) {
        const dx = att.lx - px;
        const dy = att.ly - py;
        const dz = att.lz - pz;
        const distSq = dx * dx + dy * dy + dz * dz + 0.8;

        if (distSq < 260) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;

          if (att.gesture === 'pinch') {
            const pull = (46 / distSq) * dt;
            vx += nx * pull - nz * pull * 0.7;
            vy += ny * pull;
            vz += nz * pull + nx * pull * 0.7;
          } else if (att.gesture === 'fist') {
            const push = (55 / distSq) * dt;
            vx -= nx * push;
            vy -= ny * push;
            vz -= nz * push;
          } else {
            const swirl = (26 / distSq) * dt;
            vx += nx * swirl * 0.5 - nz * swirl * 0.8;
            vy += ny * swirl * 0.5;
            vz += nz * swirl * 0.5 + nx * swirl * 0.8;
          }
        }
      }

      const damp = Math.pow(0.08, dt);
      vx *= damp;
      vy *= damp;
      vz *= damp;

      this.positions[idx] = px + vx * dt;
      this.positions[idx + 1] = py + vy * dt;
      this.positions[idx + 2] = pz + vz * dt;

      this.velocities[idx] = vx;
      this.velocities[idx + 1] = vy;
      this.velocities[idx + 2] = vz;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}