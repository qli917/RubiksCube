import * as THREE from 'three';

const BODY_COLOR = 0x070a10;
const FACE_COLORS = {
  right: 0xe31e43,
  left: 0xff7200,
  top: 0xf4f5f0,
  bottom: 0xffd500,
  front: 0x00a85a,
  back: 0x1559e8,
};

const hash = (seed) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return value - Math.floor(value);
};

const makeSticker = (geometry, color, position, rotation) => {
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.055,
    roughness: 0.24,
    metalness: 0.04,
  });
  const sticker = new THREE.Mesh(geometry, material);
  sticker.position.set(...position);
  sticker.rotation.set(...rotation);
  sticker.castShadow = true;
  sticker.receiveShadow = true;
  return sticker;
};

export class RubikCube {
  constructor(scene, effects) {
    this.scene = scene;
    this.effects = effects;
    this.group = new THREE.Group();
    this.group.quaternion.identity();
    scene.add(this.group);

    this.state = 'idle';
    this.paused = false;
    this.autoRotate = true;
    this.progress = 0;
    this.target = 0;
    this.velocity = 0;
    this.cubelets = [];
    this.#createCubelets();
  }

  #createCubelets() {
    const bodyGeometry = new THREE.BoxGeometry(0.92, 0.92, 0.92, 2, 2, 2);
    const stickerGeometry = new THREE.BoxGeometry(0.72, 0.72, 0.025);
    const edgeGeometry = new THREE.EdgesGeometry(bodyGeometry, 24);
    const transforms = [
      {position: [0.466, 0, 0], rotation: [0, Math.PI / 2, 0]},
      {position: [-0.466, 0, 0], rotation: [0, -Math.PI / 2, 0]},
      {position: [0, 0.466, 0], rotation: [-Math.PI / 2, 0, 0]},
      {position: [0, -0.466, 0], rotation: [Math.PI / 2, 0, 0]},
      {position: [0, 0, 0.466], rotation: [0, 0, 0]},
      {position: [0, 0, -0.466], rotation: [0, Math.PI, 0]},
    ];

    for (let id = 0; id < 27; id += 1) {
      const x = (id % 3) - 1;
      const y = 1 - (Math.floor(id / 3) % 3);
      const z = Math.floor(id / 9) - 1;
      const homePosition = new THREE.Vector3(x * 1.04, y * 1.04, z * 1.04);

      const direction = new THREE.Vector3(
        x * 1.2 + (hash(id + 1) - 0.5) * 0.75,
        y * 1.05 + (hash(id + 31) - 0.5) * 0.65,
        z * 1.25 + (hash(id + 61) - 0.5) * 1.1,
      );
      if (direction.lengthSq() < 0.15) {
        direction.set(hash(id + 91) - 0.5, hash(id + 121) - 0.5, hash(id + 151) - 0.4);
      }
      direction.normalize();
      const distance = 3.3 + hash(id + 181) * 2.2;
      const explodeOffset = direction.multiplyScalar(distance);
      explodeOffset.x *= 1.15;
      explodeOffset.y *= 0.78;
      explodeOffset.z += (hash(id + 211) - 0.5) * 4.2;

      const rotationAxis = new THREE.Vector3(
        hash(id + 241) - 0.5,
        hash(id + 271) - 0.5,
        hash(id + 301) - 0.5,
      ).normalize();

      const root = new THREE.Group();
      root.position.copy(homePosition);
      const body = new THREE.Mesh(
        bodyGeometry,
        new THREE.MeshStandardMaterial({
          color: BODY_COLOR,
          roughness: 0.35,
          metalness: 0.25,
        }),
      );
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      const faces = [
        x === 1 ? FACE_COLORS.right : null,
        x === -1 ? FACE_COLORS.left : null,
        y === 1 ? FACE_COLORS.top : null,
        y === -1 ? FACE_COLORS.bottom : null,
        z === 1 ? FACE_COLORS.front : null,
        z === -1 ? FACE_COLORS.back : null,
      ];
      faces.forEach((color, face) => {
        if (color !== null) {
          root.add(makeSticker(stickerGeometry, color, transforms[face].position, transforms[face].rotation));
        }
      });

      const outline = new THREE.LineSegments(
        edgeGeometry,
        new THREE.LineBasicMaterial({color: 0x000000, transparent: true, opacity: 1}),
      );
      outline.scale.setScalar(1.018);
      root.add(outline);

      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const trail = new THREE.Line(
        trailGeometry,
        new THREE.LineBasicMaterial({
          color: id % 5 === 0 ? 0xff245f : 0x28dcff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );

      this.group.add(trail);
      this.group.add(root);
      this.cubelets.push({
        id,
        root,
        trail,
        homePosition,
        explodeOffset,
        rotationAxis,
        spin: 2.5 + hash(id + 331) * 5.5,
        phase: hash(id + 361) * Math.PI * 2,
      });
    }
  }

  explode() {
    this.target = 1;
    this.state = 'explode';
    this.effects.triggerExplosion();
  }

  assemble() {
    this.target = 0;
    this.state = 'assemble';
    this.effects.triggerImplosion();
  }

  toggleRotation() {
    this.autoRotate = !this.autoRotate;
  }

  togglePaused() {
    this.paused = !this.paused;
  }

  reset() {
    this.state = 'reset';
    this.progress = 0;
    this.target = 0;
    this.velocity = 0;
    this.paused = false;
    this.group.quaternion.identity();
    for (const cubelet of this.cubelets) {
      cubelet.root.position.copy(cubelet.homePosition);
      cubelet.root.quaternion.identity();
      cubelet.root.scale.setScalar(1);
      cubelet.trail.material.opacity = 0;
    }
    this.state = 'idle';
  }

  update(delta, elapsed) {
    if (this.paused) return;

    const stiffness = this.target > this.progress ? 68 : 82;
    const damping = this.target > this.progress ? 10.5 : 13;
    this.velocity += (this.target - this.progress) * stiffness * delta;
    this.velocity *= Math.exp(-damping * delta);
    this.progress += this.velocity * delta;

    if (Math.abs(this.target - this.progress) < 0.002 && Math.abs(this.velocity) < 0.004) {
      this.progress = this.target;
      this.velocity = 0;
      this.state = this.target === 1 ? 'floating' : 'idle';
    }

    const separation = THREE.MathUtils.clamp(this.progress, 0, 1.06);
    const impact = this.effects.impact;
    for (const cubelet of this.cubelets) {
      const floatStrength = Math.max(0, separation - 0.78);
      const drift = new THREE.Vector3(
        Math.sin(elapsed * 0.9 + cubelet.phase) * 0.11,
        Math.cos(elapsed * 0.75 + cubelet.phase) * 0.14,
        Math.sin(elapsed * 0.65 + cubelet.phase) * 0.16,
      ).multiplyScalar(floatStrength);
      cubelet.root.position
        .copy(cubelet.homePosition)
        .addScaledVector(cubelet.explodeOffset, separation)
        .add(drift);
      cubelet.root.quaternion.setFromAxisAngle(
        cubelet.rotationAxis,
        separation * cubelet.spin + elapsed * 0.18 * floatStrength,
      );
      cubelet.root.scale.setScalar(1 + Math.max(0, cubelet.root.position.z) * 0.022 * separation);

      const trail = cubelet.trail.geometry.attributes.position.array;
      trail.set([
        cubelet.root.position.x,
        cubelet.root.position.y,
        cubelet.root.position.z,
        cubelet.root.position.x - cubelet.explodeOffset.x * 0.25 * impact,
        cubelet.root.position.y - cubelet.explodeOffset.y * 0.25 * impact,
        cubelet.root.position.z - cubelet.explodeOffset.z * 0.25 * impact,
      ]);
      cubelet.trail.geometry.attributes.position.needsUpdate = true;
      cubelet.trail.material.opacity = impact * 0.72;
    }

  }
}
