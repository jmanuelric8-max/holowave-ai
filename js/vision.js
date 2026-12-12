import {
  FilesetResolver,
  HandLandmarker
} from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';

const WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';

// Topología oficial de 21 articulaciones de la mano
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Pulgar
  [0, 5], [5, 6], [6, 7], [7, 8],       // Índice
  [0, 9], [9, 10], [10, 11], [11, 12],  // Medio
  [0, 13], [13, 14], [14, 15], [15, 16],// Anular
  [0, 17], [17, 18], [18, 19], [19, 20],// Meñique
  [5, 9], [9, 13], [13, 17]             // Palma
];

export class HandVisionEngine {
  constructor(videoEl, overlayCanvas) {
    this.video = videoEl;
    this.overlay = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');
    this.landmarker = null;
    this.stream = null;
    this.active = false;
    this.lastVideoTime = -1;
    this.smoothedHands = [];
  }

  async start(onStatus) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Tu navegador no permite acceso a la cámara.');
    }

    onStatus('Cargando runtime WebAssembly...');
    if (!this.landmarker) {
      const vision = await FilesetResolver.forVisionTasks(WASM_ROOT);
      onStatus('Descargando red neuronal HandLandmarker (~7.5 MB)...');
      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55
        });
      } catch {
        // Fallback automático a CPU si el navegador no soporta delegate GPU
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2
        });
      }
    }

    onStatus('Solicitando permiso de cámara...');
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
      audio: false
    });

    this.video.srcObject = this.stream;
    await this.video.play();
    this.lastVideoTime = -1;
    this.active = true;
  }

  stop() {
    this.active = false;
    this.smoothedHands = [];
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
    this.ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
  }

  processFrame() {
    if (!this.active || this.video.readyState < 2) return this.smoothedHands;

    const w = this.overlay.width;
    const h = this.overlay.height;

    // Dibujar video en modo espejo para que izquierda/derecha coincidan con tus movimientos
    this.ctx.save();
    this.ctx.translate(w, 0);
    this.ctx.scale(-1, 1);
    this.ctx.drawImage(this.video, 0, 0, w, h);
    this.ctx.restore();

    if (this.video.currentTime === this.lastVideoTime) {
      this.#drawLandmarks(this.lastRawLandmarks || []);
      return this.smoothedHands;
    }

    this.lastVideoTime = this.video.currentTime;
    const results = this.landmarker.detectForVideo(this.video, performance.now());
    const rawHands = results.landmarks || [];
    this.lastRawLandmarks = rawHands;

    this.#drawLandmarks(rawHands);

    // Extraer gestos y suavizar coordenadas (EMA)
    const nextHands = rawHands.map((lm, idx) => {
      const wrist = lm[0];
      const thumbTip = lm[4];
      const indexTip = lm[8];
      const middleTip = lm[12];
      const ringTip = lm[16];
      const pinkyTip = lm[20];
      const palmCenter = lm[9];

      // Tamaño de referencia de la palma para normalizar distancias sin importar cuán cerca estés
      const palmScale = Math.max(
        0.05,
        Math.hypot(palmCenter.x - wrist.x, palmCenter.y - wrist.y)
      );

      const pinchDist = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y) / palmScale;
      const isPinching = pinchDist < 0.42;

      const avgTipDist =
        (Math.hypot(indexTip.x - wrist.x, indexTip.y - wrist.y) +
          Math.hypot(middleTip.x - wrist.x, middleTip.y - wrist.y) +
          Math.hypot(ringTip.x - wrist.x, ringTip.y - wrist.y) +
          Math.hypot(pinkyTip.x - wrist.x, pinkyTip.y - wrist.y)) /
        (4 * palmScale);

      const gesture = isPinching ? 'pinch' : avgTipDist < 1.15 ? 'fist' : 'open';

      // Coordenada espejada normalizada [0..1] usando el punto medio entre índice y pulgar o palma
      const rawX = 1.0 - (isPinching ? (thumbTip.x + indexTip.x) * 0.5 : palmCenter.x);
      const rawY = isPinching ? (thumbTip.y + indexTip.y) * 0.5 : palmCenter.y;

      const prev = this.smoothedHands[idx];
      const alpha = 0.35;
      const x = prev ? prev.x + (rawX - prev.x) * alpha : rawX;
      const y = prev ? prev.y + (rawY - prev.y) * alpha : rawY;

      return {
        x,
        y,
        gesture,
        pinchStrength: Math.max(0, Math.min(1, 1 - pinchDist)),
        openness: Math.max(0, Math.min(1, (avgTipDist - 0.9) / 1.1))
      };
    });

    this.smoothedHands = nextHands;
    return this.smoothedHands;
  }

  #drawLandmarks(rawHands) {
    const w = this.overlay.width;
    const h = this.overlay.height;

    for (const lm of rawHands) {
      // Conexiones óseas cibernéticas
      this.ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      this.ctx.lineWidth = 1.8;
      this.ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const ax = (1 - lm[a].x) * w;
        const ay = lm[a].y * h;
        const bx = (1 - lm[b].x) * w;
        const by = lm[b].y * h;
        this.ctx.moveTo(ax, ay);
        this.ctx.lineTo(bx, by);
      }
      this.ctx.stroke();

      // Puntos articulares
      for (let i = 0; i < lm.length; i++) {
        const px = (1 - lm[i].x) * w;
        const py = lm[i].y * h;
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        this.ctx.beginPath();
        this.ctx.arc(px, py, isTip ? 3.2 : 2.0, 0, Math.PI * 2);
        this.ctx.fillStyle = isTip ? '#facc15' : '#f8fafc';
        this.ctx.fill();
      }
    }
  }
}