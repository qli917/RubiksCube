import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RubikCube} from './RubikCube.js';
import {Effects} from './effects.js';

const CAMERA_MODES = ['front', 'left', 'right', 'top', 'back', 'orbit', 'cinematic'];

export class RubikScene {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02040a);
    this.scene.fog = new THREE.FogExp2(0x020711, 0.032);
    this.camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
    this.camera.position.set(4, 3, 8);

    this.renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 18;
    this.controls.target.set(0, 0, 0);
    this.controls.mouseButtons.LEFT = null;
    this.controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    this.controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
    this.controls.update();
    this.controls.saveState();

    this.cameraMode = 'cinematic';
    this.manualCamera = false;
    this.isDraggingRubik = false;
    this.lastPointer = new THREE.Vector2();
    this.angularVelocity = new THREE.Vector2();
    this.infiniteTumbleEnabled = false;
    this.orbitControlsEnabled = true;
    this.elapsed = 0;
    this.#createLights();
    this.#createBackgroundParticles();
    this.#createShadowFloor();

    this.effects = new Effects(this.scene);
    this.rubik = new RubikCube(this.scene, this.effects);
    this.#bindInteraction();
    addEventListener('resize', () => this.resize());
  }

  #createLights() {
    this.scene.add(new THREE.AmbientLight(0x91a9d0, 0.42));
    const key = new THREE.DirectionalLight(0xffffff, 4.6);
    key.position.set(5, 6, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    this.scene.add(key);

    const cyan = new THREE.PointLight(0x17dfff, 46, 25, 1.8);
    cyan.position.set(-5, 3, 5);
    this.scene.add(cyan);
    const purple = new THREE.PointLight(0x8640ff, 42, 24, 1.8);
    purple.position.set(5, -2, -3);
    this.scene.add(purple);
    const back = new THREE.DirectionalLight(0x405cff, 3.4);
    back.position.set(0, 4, -6);
    this.scene.add(back);
  }

  #createBackgroundParticles() {
    const count = 520;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = i * 2.39996;
      const radius = 5 + ((i * 47) % 100) / 7;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (((i * 83) % 100) / 100 - 0.5) * 20;
      positions[i * 3 + 2] = Math.sin(angle) * radius - 4;
      const color = new THREE.Color(i % 11 === 0 ? 0xff265f : i % 7 === 0 ? 0x7941ff : 0x42dcff);
      colors.set([color.r, color.g, color.b], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.backgroundParticles = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.035,
        vertexColors: true,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.scene.add(this.backgroundParticles);
  }

  #createShadowFloor() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 18),
      new THREE.ShadowMaterial({color: 0x000000, opacity: 0.2}),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.8;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  #bindInteraction() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button === 0) {
        event.preventDefault();
        this.isDraggingRubik = true;
        this.lastPointer.set(event.clientX, event.clientY);
        this.angularVelocity.set(0, 0);
        this.controls.enableRotate = false;
        canvas.setPointerCapture(event.pointerId);
      } else if (event.button === 2 && this.orbitControlsEnabled) {
        this.manualCamera = true;
        this.cameraMode = 'manual';
      }
    }, {capture: true});
    canvas.addEventListener('pointermove', (event) => {
      if (!this.isDraggingRubik || (event.buttons & 1) === 0) return;
      event.preventDefault();
      const dx = event.clientX - this.lastPointer.x;
      const dy = event.clientY - this.lastPointer.y;
      this.lastPointer.set(event.clientX, event.clientY);
      const yaw = THREE.MathUtils.clamp(dx * 0.008, -0.16, 0.16);
      const pitch = THREE.MathUtils.clamp(dy * 0.008, -0.16, 0.16);
      this.#applyTumble(yaw, pitch);
      this.angularVelocity.set(yaw, pitch);
    }, {capture: true});
    const finishDrag = (event) => {
      if (!this.isDraggingRubik) return;
      this.isDraggingRubik = false;
      this.controls.enableRotate = this.orbitControlsEnabled;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    };
    canvas.addEventListener('pointerup', finishDrag, {capture: true});
    canvas.addEventListener('pointercancel', finishDrag, {capture: true});
    canvas.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaY) < 0.5) return;
      this.manualCamera = true;
      this.cameraMode = 'manual';
    }, {capture: true, passive: true});
    canvas.addEventListener('dblclick', () => {
      this.isDraggingRubik = false;
      this.reset();
    });
  }

  #applyTumble(yaw, pitch, roll = 0) {
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.rubik.group.quaternion.premultiply(qy);
    this.rubik.group.quaternion.premultiply(qx);
    if (roll !== 0) {
      const qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll);
      this.rubik.group.quaternion.premultiply(qz);
    }
    this.rubik.group.quaternion.normalize();
  }

  #updateTumble(delta) {
    if (this.rubik.paused) return;
    const frameScale = delta * 60;

    if (!this.isDraggingRubik && this.angularVelocity.lengthSq() > 0.0000005) {
      this.#applyTumble(
        this.angularVelocity.x * frameScale,
        this.angularVelocity.y * frameScale,
      );
      this.angularVelocity.multiplyScalar(Math.pow(0.96, frameScale));
      if (this.angularVelocity.lengthSq() < 0.0000005) {
        this.angularVelocity.set(0, 0);
      }
    }

    if (this.infiniteTumbleEnabled) {
      this.#applyTumble(0.01 * frameScale, 0.006 * frameScale, 0.004 * frameScale);
    }

    if (this.rubik.autoRotate) {
      this.#applyTumble(0.0032 * frameScale, 0, 0);
    }
  }

  toggleInfiniteTumble() {
    this.infiniteTumbleEnabled = !this.infiniteTumbleEnabled;
  }

  toggleOrbitControls() {
    this.orbitControlsEnabled = !this.orbitControlsEnabled;
    this.controls.enableRotate = this.orbitControlsEnabled && !this.isDraggingRubik;
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    this.manualCamera = mode === 'manual';
  }

  cycleCameraMode() {
    const index = CAMERA_MODES.indexOf(this.cameraMode);
    this.setCameraMode(CAMERA_MODES[(index + 1) % CAMERA_MODES.length]);
  }

  reset() {
    this.rubik.reset();
    this.rubik.group.quaternion.identity();
    this.angularVelocity.set(0, 0);
    this.infiniteTumbleEnabled = false;
    this.isDraggingRubik = false;
    this.orbitControlsEnabled = true;
    this.controls.enableRotate = true;
    this.camera.position.set(4, 3, 8);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.controls.saveState();
    this.cameraMode = 'cinematic';
    this.manualCamera = false;
  }

  setPaused(value) {
    this.rubik.paused = value;
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  }

  #updateCamera(delta) {
    if (this.manualCamera || this.cameraMode === 'manual') {
      this.controls.update();
      return;
    }

    const radius = 10 + this.rubik.progress * 2;
    const target = new THREE.Vector3();
    switch (this.cameraMode) {
      case 'front':
        target.set(0, 2.5, radius);
        break;
      case 'left':
        target.set(-radius, 2.5, 0.01);
        break;
      case 'right':
        target.set(radius, 2.5, 0.01);
        break;
      case 'top':
        target.set(0, radius, 0.1);
        break;
      case 'back':
        target.set(0, 2.5, -radius);
        break;
      case 'orbit': {
        const angle = this.elapsed * 0.34;
        target.set(
          Math.sin(angle) * radius,
          2.6 + Math.sin(this.elapsed * 0.7) * 0.55,
          Math.cos(angle) * radius,
        );
        break;
      }
      case 'cinematic':
      default: {
        const angle = 0.5 + Math.sin(this.elapsed * 0.32) * 0.35;
        const distance = radius + Math.sin(this.elapsed * 0.45) * 0.75;
        target.set(Math.sin(angle) * distance, 3.2 + Math.sin(this.elapsed * 0.28) * 0.45, Math.cos(angle) * distance);
        break;
      }
    }
    target.x += Math.sin(this.elapsed * 47) * this.effects.shake * 0.22;
    target.y += Math.cos(this.elapsed * 53) * this.effects.shake * 0.16;
    this.camera.position.lerp(target, 1 - Math.exp(-5 * delta));
    this.controls.target.set(0, 0, 0);
    this.camera.lookAt(0, 0, 0);
    this.controls.update();
  }

  update(delta) {
    if (!this.rubik.paused) {
      this.elapsed += delta;
      this.rubik.update(delta, this.elapsed);
      this.effects.update(delta, this.elapsed);
      this.backgroundParticles.rotation.y += delta * 0.012;
    }
    this.#updateTumble(delta);
    this.#updateCamera(delta);
    this.renderer.render(this.scene, this.camera);
  }
}
