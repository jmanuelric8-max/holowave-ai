# HoloWave AI — Hand-Controlled 3D Universe & Spatial Synthesizer

**HoloWave AI** merges real-time client-side Computer Vision (**MediaPipe HandLandmarker**), a **3,500-particle Three.js WebGL universe**, and a **Web Audio API spatial synthesizer**. Raise your hands in front of your webcam—no server or video upload required—to sculpt 3D galaxies and perform harmonic electronic music in mid-air (with seamless mouse/touch fallback).

**Live Demo:** [https://jmanuelric8-max.github.io/holowave-ai/](https://jmanuelric8-max.github.io/holowave-ai/)

## Engineering Highlights

- **On-Device Neural Hand Tracking (`js/vision.js`):** Runs Google MediaPipe `@mediapipe/tasks-vision` (WebAssembly + GPU/CPU delegate) to track 21 3D landmarks per hand, mirror coordinates naturally, apply exponential smoothing, and classify gestures (`pinch`, `fist`, `open`).
- **3,500-Particle Physics & Morphing (`js/universe.js`):** Smoothly morphs between a **Spiral Galaxy**, **Fibonacci Dyson Sphere**, and live **Quantum Wave** while reacting to gesture forces and real-time audio energy.
- **Harmonic Spatial Synthesizer (`js/audio.js`):** Dual detuned oscillators + sub-bass + resonant `BiquadFilter` + feedback delay quantized to musical scales (`C Minor Pentatonic`, `D Dorian`, `F Lydian`) with live FFT spectrum bars.
- **Zero-Egress Privacy:** All camera frames are processed strictly inside browser memory.

## Project Structure

```text
holowave-ai/
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    ├── vision.js
    ├── universe.js
    ├── audio.js
    └── app.js