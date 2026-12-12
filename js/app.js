import { ParticleUniverse } from './universe.js';
import { HandVisionEngine } from './vision.js';
import { SpatialSynth } from './audio.js';

const universeCanvas = document.getElementById('universe-canvas');
const webcamVideo = document.getElementById('webcam-video');
const visionOverlay = document.getElementById('vision-overlay');
const visionPip = document.getElementById('vision-pip');
const spectrumCanvas = document.getElementById('audio-spectrum');

const btnCamera = document.getElementById('btn-camera');
const btnAudio = document.getElementById('btn-audio');
const modeSelect = document.getElementById('mode-select');
const scaleSelect = document.getElementById('scale-select');
const btnPulse = document.getElementById('btn-pulse');
const statusMsg = document.getElementById('status-msg');

const statMode = document.getElementById('stat-mode');
const statHands = document.getElementById('stat-hands');
const statGesture = document.getElementById('stat-gesture');
const statNote = document.getElementById('stat-note');
const statFps = document.getElementById('stat-fps');

const universe = new ParticleUniverse(universeCanvas);
const vision = new HandVisionEngine(webcamVideo, visionOverlay);
const synth = new SpatialSynth();

const pointerState = {
  active: false,
  down: false,
  x: 0.5,
  y: 0.5
};

universeCanvas.addEventListener('pointermove', (e) => {
  pointerState.active = true;
  pointerState.x = e.clientX / window.innerWidth;
  pointerState.y = e.clientY / window.innerHeight;
});

universeCanvas.addEventListener('pointerdown', (e) => {
  pointerState.active = true;
  pointerState.down = true;
  pointerState.x = e.clientX / window.innerWidth;
  pointerState.y = e.clientY / window.innerHeight;
});

window.addEventListener('pointerup', () => { pointerState.down = false; });
universeCanvas.addEventListener('pointerleave', () => {
  pointerState.active = false;
  pointerState.down = false;
});

btnCamera.addEventListener('click', async () => {
  if (vision.active) {
    vision.stop();
    visionPip.classList.add('hidden');
    btnCamera.textContent = 'Activar Cámara AI';
    btnCamera.classList.remove('active');
    btnCamera.classList.add('primary');
    statMode.textContent = 'Mouse / Táctil';
    statHands.textContent = '0';
    statGesture.textContent = 'Libre';
    statusMsg.textContent = 'Cámara detenida. Control devuelto al cursor.';
    return;
  }

  btnCamera.disabled = true;
  try {
    await vision.start((msg) => { statusMsg.textContent = msg; });
    visionPip.classList.remove('hidden');
    btnCamera.textContent = 'Desactivar Cámara AI';
    btnCamera.classList.remove('primary');
    btnCamera.classList.add('active');
    statMode.textContent = 'Visión AI';
    statusMsg.textContent = 'Mueve tu mano arriba/abajo para cambiar nota · Pinza = abrir filtro brillante';
  } catch (err) {
    statusMsg.textContent = `No se pudo iniciar la cámara AI: ${err.message}`;
  } finally {
    btnCamera.disabled = false;
  }
});

btnAudio.addEventListener('click', async () => {
  const isOn = await synth.toggle();
  btnAudio.classList.toggle('audio-on', isOn);
  btnAudio.textContent = isOn ? 'Audio Espacial: ON' : 'Audio Espacial: OFF';
  btnAudio.setAttribute('aria-pressed', String(isOn));
  if (!isOn) statNote.textContent = '—';
});

modeSelect.addEventListener('change', (e) => {
  universe.setMode(e.target.value, false);
});

scaleSelect.addEventListener('change', (e) => {
  synth.setScale(e.target.value);
});

btnPulse.addEventListener('click', () => {
  universe.triggerPulse();
  synth.triggerPulseChord();
});

window.addEventListener('resize', () => universe.resize());

let lastTime = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  fpsAcc += dt;
  fpsFrames++;
  if (fpsAcc >= 0.5) {
    statFps.textContent = String(Math.round(fpsFrames / fpsAcc));
    fpsAcc = 0;
    fpsFrames = 0;
  }

  let attractors = [];

  if (vision.active) {
    const hands = vision.processFrame();
    statHands.textContent = String(hands.length);
    if (hands.length > 0) {
      statGesture.textContent = hands.map((h) => h.gesture.toUpperCase()).join(' · ');
      attractors = hands;
    } else {
      statGesture.textContent = 'Buscando mano...';
    }
  } else if (pointerState.active) {
    const g = pointerState.down ? 'pinch' : 'open';
    statGesture.textContent = pointerState.down ? 'PINZA (CLIC)' : 'VÓRTICE';
    attractors = [{ x: pointerState.x, y: pointerState.y, gesture: g }];
  }

  const audioFeedback = synth.update(attractors);
  if (synth.enabled) {
    statNote.textContent = audioFeedback.note;
  }
  synth.drawSpectrum(spectrumCanvas);

  universe.update(dt, now / 1000, attractors, audioFeedback.energy);
}

requestAnimationFrame(animate);