import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.geo = new THREE.SphereGeometry(0.06, 6, 6);
    this.boxGeo = new THREE.BoxGeometry(0.08, 0.08, 0.02);
  }

  burst({ x, y = 1.0, z, count = 10, color = 0xffd147, speed = 2.0, life = 0.7, rise = 1.6, confetti = false }) {
    const palette = Array.isArray(color) ? color : [color];
    for (let i = 0; i < count; i++) {
      const col = palette[i % palette.length];
      const mesh = new THREE.Mesh(
        confetti ? this.boxGeo : this.geo,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1 })
      );
      mesh.position.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      if (this.fxLayer != null) mesh.layers.set(this.fxLayer);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: rise * (0.6 + Math.random() * 0.7),
        vz: Math.sin(ang) * spd,
        gravity: confetti ? 2.5 : 3.4,
        age: 0,
        life: life * (0.75 + Math.random() * 0.45),
        spin: confetti ? (Math.random() - 0.5) * 10 : 0,
      });
    }
  }

  puffSmoke(x, z, dark = false) {
    const mesh = new THREE.Mesh(
      this.geo,
      new THREE.MeshBasicMaterial({
        color: dark ? 0x3a3535 : 0xffffff,
        transparent: true,
        opacity: dark ? 0.65 : 0.48,
      })
    );
    mesh.position.set(x + (Math.random() - 0.5) * 0.22, 1.08, z + (Math.random() - 0.5) * 0.22);
    mesh.scale.setScalar(0.9 + Math.random() * 0.7);
    if (this.fxLayer != null) mesh.layers.set(this.fxLayer);
      this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.35,
      vy: 1.0 + Math.random() * 0.5,
      vz: (Math.random() - 0.5) * 0.35,
      gravity: -0.2,
      age: 0,
      life: 0.65 + Math.random() * 0.3,
      spin: 0,
      grow: true,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.spin) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * 0.7 * dt;
      }
      const t = p.age / p.life;
      p.mesh.material.opacity = Math.max(0, 1 - t);
      if (p.grow) {
        p.mesh.scale.addScalar(dt * 1.4);
      } else {
        p.mesh.scale.setScalar(Math.max(0.15, 1 - t * 0.65));
      }
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles = [];
  }
}
