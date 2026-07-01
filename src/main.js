import './style.css';
import {RubikScene} from './RubikScene.js';
import {installControls} from './controls.js';

const app = document.querySelector('#app');
const hud = document.querySelector('#hud');
const mode = document.querySelector('#mode');
const cameraMode = document.querySelector('#camera-mode');
const controlMode = document.querySelector('#control-mode');
const tumbleMode = document.querySelector('#tumble-mode');
const inertiaMode = document.querySelector('#inertia-mode');
const orbitMode = document.querySelector('#orbit-mode');
const scene = new RubikScene(app);

installControls(scene, () => {
  document.body.classList.toggle('hud-hidden');
});

let lastTime = performance.now();
const animate = (now) => {
  const delta = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  scene.update(delta);
  mode.textContent = scene.rubik.paused ? `${scene.rubik.state} / paused` : scene.rubik.state;
  cameraMode.textContent = scene.cameraMode;
  controlMode.textContent = scene.manualCamera ? 'manual' : 'auto';
  tumbleMode.textContent = scene.infiniteTumbleEnabled ? 'on' : 'off';
  inertiaMode.textContent = scene.angularVelocity.lengthSq() > 0.0000005 ? 'on' : 'off';
  orbitMode.textContent = scene.orbitControlsEnabled ? 'on' : 'off';
  hud.dataset.state = scene.rubik.state;
  requestAnimationFrame(animate);
};

requestAnimationFrame(animate);
