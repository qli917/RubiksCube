import * as THREE from 'three';

const hash = (seed) => {
  const value = Math.sin(seed * 91.73 + 17.19) * 43758.5453;
  return value - Math.floor(value);
};

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.impact = 0;
    this.implosion = 0;
    this.shake = 0;
    this.rings = [];
    this.#createCore();
    this.#createRings();
    this.#createBurst();
  }

  #createCore() {
    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0xe8fdff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.scene.add(this.core);
    this.coreLight = new THREE.PointLight(0xd9fbff, 0, 28, 1.5);
    this.scene.add(this.coreLight);
  }

  #createRings() {
    for (let i = 0; i < 3; i += 1) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.2 + i * 0.45, 0.025, 10, 96),
        new THREE.MeshBasicMaterial({
          color: i === 1 ? 0x8844ff : 0x48eaff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2 + i * 0.13;
      this.scene.add(ring);
      this.rings.push(ring);
    }
  }

  #createBurst() {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.burstDirections = [];
    for (let i = 0; i < count; i += 1) {
      const direction = new THREE.Vector3(
        hash(i + 1) - 0.5,
        hash(i + 101) - 0.5,
        hash(i + 201) - 0.5,
      ).normalize();
      this.burstDirections.push(direction.multiplyScalar(2.5 + hash(i + 301) * 6));
      const color = new THREE.Color(i % 7 === 0 ? 0xff265f : 0x45e8ff);
      colors.set([color.r, color.g, color.b], i * 3);
    }
    this.burstGeometry = new THREE.BufferGeometry();
    this.burstGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.burstGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.burst = new THREE.Points(
      this.burstGeometry,
      new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.scene.add(this.burst);
  }

  triggerExplosion() {
    this.impact = 1;
    this.shake = 1;
    this.#flash();
  }

  triggerImplosion() {
    this.implosion = 1;
    this.#flash(0.55);
  }

  #flash(strength = 1) {
    const element = document.querySelector('#flash');
    element.style.setProperty('--flash-strength', strength);
    element.classList.remove('active');
    void element.offsetWidth;
    element.classList.add('active');
  }

  update(delta, elapsed) {
    this.impact *= Math.exp(-4.8 * delta);
    this.implosion *= Math.exp(-5.5 * delta);
    this.shake *= Math.exp(-7.5 * delta);

    const energy = Math.max(this.impact, this.implosion);
    this.core.scale.setScalar(0.5 + energy * 7);
    this.core.material.opacity = energy * 0.72;
    this.coreLight.intensity = energy * 105;

    this.rings.forEach((ring, i) => {
      const progress = 1 - Math.pow(this.impact, 0.24 + i * 0.03);
      ring.scale.setScalar(0.3 + progress * (4.2 + i * 0.7));
      ring.material.opacity = this.impact * (0.65 - i * 0.1);
      ring.rotation.z = elapsed * (0.28 + i * 0.08) * (i % 2 ? -1 : 1);
    });

    const positions = this.burstGeometry.attributes.position.array;
    const burstProgress = 1 - Math.pow(this.impact, 0.3);
    this.burstDirections.forEach((direction, i) => {
      positions[i * 3] = direction.x * burstProgress;
      positions[i * 3 + 1] = direction.y * burstProgress;
      positions[i * 3 + 2] = direction.z * burstProgress;
    });
    this.burstGeometry.attributes.position.needsUpdate = true;
    this.burst.material.opacity = this.impact * 0.95;
  }
}
