import * as THREE from 'three';
import { RESTAURANTS } from '@shared/recipes.js';
import { getLevelById } from '@shared/levels.js';
import { createFoodMesh } from './FoodModels.js';
import { createStationObject } from './StationModels.js';
import { createChefModel, syncChefHeldMeshes } from './ChefModels.js';
import { createCustomerModel } from './CustomerModels.js';
import { ParticleSystem } from './Particles.js';

function createCheckerTexture(colA, colB) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = colB;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  // Subtle grout lines
  ctx.strokeStyle = 'rgba(60, 40, 25, 0.08)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 2, 124, 124);
  ctx.strokeRect(2, 130, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(title, subtitle, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#241c19';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 112, 24);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = '#fff9ee';
  ctx.font = '900 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 50, 452);

  ctx.fillStyle = '#ffd147';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 256, 92, 444);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SceneManager {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f7e6cf');

    this.camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.5, 90);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Warm restaurant lighting rig
    this.hemiLight = new THREE.HemisphereLight('#fffaf0', '#d8a57a', 1.1);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff5e0', 1.35);
    this.dirLight.position.set(10, 18, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 48;
    const d = 16;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    const fillLight = new THREE.DirectionalLight('#d8f0ff', 0.42);
    fillLight.position.set(-12, 10, -8);
    this.scene.add(fillLight);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.particles = new ParticleSystem(this.scene);

    // Runtime visual maps
    this.stationObjs = new Map();  // stationId -> StationObj
    this.chefObjs = new Map();     // chefId -> ChefObj
    this.customerObjs = new Map(); // customerId -> CustomerObj
    this.pickMeshes = [];          // meshes for raycasting

    // Hover ring + Action queue path indicator
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd147', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.position.y = 0.96;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    this.queueLineGroup = new THREE.Group();
    this.scene.add(this.queueLineGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-10, -10);
    this.hoveredTarget = null; // { type: 'station'|'customer', id, x, y }

    this.currentLayoutKey = null;
    this.latestState = null;
    this.localPlayerId = null;
    this.shakeTimer = 0;
    this.smokeAccum = 0;
    this.isPreviewMode = true;
    this.previewAngle = 0;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const getPointerHit = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickMeshes, true);
      if (hits.length === 0) return null;
      let obj = hits[0].object;
      while (obj && !obj.userData?.stationId && !obj.userData?.customerId) {
        obj = obj.parent;
      }
      if (!obj) return null;
      if (obj.userData.customerId) {
        return { type: 'customer', id: obj.userData.customerId, root: obj };
      }
      if (obj.userData.stationId && obj.userData.stationType !== 'divider' && obj.userData.stationType !== 'pillar') {
        return { type: 'station', id: obj.userData.stationId, root: obj };
      }
      return null;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isPreviewMode) {
        this.hoverRing.visible = false;
        this.hoveredTarget = null;
        return;
      }
      const hit = getPointerHit(e.clientX, e.clientY);
      this.hoveredTarget = hit;
      if (hit) {
        this.canvas.style.cursor = 'pointer';
        this.hoverRing.visible = true;
        this.hoverRing.position.set(hit.root.position.x, hit.type === 'customer' ? 0.05 : 0.94, hit.root.position.z);
        this.cb.onHoverTarget?.(hit);
      } else {
        this.canvas.style.cursor = 'default';
        this.hoverRing.visible = false;
        this.cb.onHoverTarget?.(null);
      }
    });

    const getFloorHit = (clientX, clientY) => {
      if (!this.floorMesh) return null;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObject(this.floorMesh, false);
      if (hits.length === 0) return null;
      const pt = hits[0].point;
      return { type: 'floor', x: Math.floor(pt.x), y: Math.floor(pt.z) };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.isPreviewMode) return;
      if (e.button === 2) {
        this.cb.onRightClick?.();
        return;
      }
      if (e.button !== 0) return;
      const hit = getPointerHit(e.clientX, e.clientY);
      if (hit) {
        this.cb.onClickTarget?.(hit, e.shiftKey);
      } else {
        const floorHit = getFloorHit(e.clientX, e.clientY);
        if (floorHit) this.cb.onClickTarget?.(floorHit, e.shiftKey);
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (!this.isPreviewMode) e.preventDefault();
    });
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.latestState) {
      this._positionCamera(this.latestState);
    }
  }

  triggerShake(duration = 0.25) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  setPreviewRestaurant(restaurantId, stationsList, previewChefs = [], levelId = null) {
    this.isPreviewMode = true;
    this.hoverRing.visible = false;
    const fakeState = {
      restaurantId,
      levelId,
      isVersus: false,
      width: 11,
      height: 7,
      phase: 'preview',
      stations: stationsList,
      chefs: previewChefs,
      teams: { coop: { customers: [] } },
    };
    this._rebuildWorld(restaurantId, false, stationsList, levelId);
    this.latestState = fakeState;
    this._syncChefs(previewChefs, 0.016);
    this._positionCamera(fakeState);
  }

  _rebuildWorld(restaurantId, isVersus, stationsList, levelId = null) {
    const layoutKey = `${restaurantId}_${levelId || 'default'}_${isVersus ? 'vs' : 'coop'}`;
    if (this.currentLayoutKey === layoutKey && stationsList && this.stationObjs.size === stationsList.length) {
      return;
    }
    this.currentLayoutKey = layoutKey;

    // Clear previous world objects
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.stationObjs.clear();
    this.chefObjs.clear();
    this.customerObjs.clear();
    this.pickMeshes = [];
    this.particles.clear();

    const theme = RESTAURANTS[restaurantId] || RESTAURANTS.burger_diner;
    const level = levelId ? getLevelById(levelId) : null;
    const width = isVersus ? 23 : 11;
    const height = 7;

    // Warm restaurant backdrop
    const bgHex = restaurantId === 'waffle_bistro' ? '#e7f5ee'
      : restaurantId === 'sushi_bar' ? '#efe7d8'
      : restaurantId === 'taco_cantina' ? '#fce8cc'
      : restaurantId === 'pizzeria' ? '#f3e2cf'
      : restaurantId === 'ramen_house' ? '#f4e3ce'
      : restaurantId === 'donut_bakery' ? '#fce8f0'
      : restaurantId === 'bbq_smokehouse' ? '#eedec9'
      : restaurantId === 'dim_sum' ? '#f5e4d0'
      : restaurantId === 'gelato_parlor' ? '#e1f5f8'
      : '#fae9d4';
    this.scene.background = new THREE.Color(bgHex);

    // Checkered kitchen floor (with per-level subtle floor tint variation!)
    const floorA = level?.floorTint?.floorA || theme.floorA;
    const floorB = level?.floorTint?.floorB || theme.floorB;
    const floorTex = createCheckerTexture(floorA, floorB);
    floorTex.repeat.set(width / 2, height / 2);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(width / 2, 0, height / 2);
    floor.receiveShadow = true;
    this.floorMesh = floor;
    this.worldGroup.add(floor);

    // Outer wooden dining room / customer boardwalk (front of serving counter: z = -2.4..0)
    const diningFloor = new THREE.Mesh(
      new THREE.BoxGeometry(width + 3, 0.16, 3.2),
      new THREE.MeshStandardMaterial({ color: '#c99768', roughness: 0.78 })
    );
    diningFloor.position.set(width / 2, -0.09, -1.6);
    diningFloor.receiveShadow = true;
    this.worldGroup.add(diningFloor);

    // Decorative back wall / skirt framing the kitchen nicely
    const foundation = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.6, 0.4, height + 0.6),
      new THREE.MeshStandardMaterial({ color: '#47362e', roughness: 0.85 })
    );
    foundation.position.set(width / 2, -0.21, height / 2);
    this.worldGroup.add(foundation);

    // Cute hanging restaurant awning + marquee sign behind customers (z = -2.8)
    const signTitle = level ? `LV ${level.number} • ${level.name}` : theme.name;
    const signSub = level ? `${theme.name} • ${level.mapTag}` : theme.subtitle;
    const signTex = createSignTexture(signTitle, signSub, theme.accent);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(isVersus ? 7.2 : 5.4, 1.35, 0.18),
      [
        new THREE.MeshStandardMaterial({ color: '#241c19' }),
        new THREE.MeshStandardMaterial({ color: '#241c19' }),
        new THREE.MeshStandardMaterial({ color: '#241c19' }),
        new THREE.MeshStandardMaterial({ color: '#241c19' }),
        new THREE.MeshBasicMaterial({ map: signTex }),
        new THREE.MeshStandardMaterial({ color: '#241c19' }),
      ]
    );
    if (isVersus) {
      signBoard.position.set(width / 2, 1.85, -2.25);
    } else {
      signBoard.scale.set(0.76, 0.76, 1);
      signBoard.position.set(width / 2, 0.28, -2.18);
      signBoard.rotation.x = -0.95;
    }
    signBoard.castShadow = true;
    this.worldGroup.add(signBoard);

    // Support pillars & potted herbs framing the restaurant entrance!
    const potPositions = isVersus
      ? [[-0.6, -1.6], [11.5, -1.8], [width + 0.6, -1.6]]
      : [[-0.7, -1.4], [width + 0.7, -1.4]];
    for (const [px, pz] of potPositions) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.24, 0.46, 10),
        new THREE.MeshStandardMaterial({ color: '#c45e3e', roughness: 0.7 })
      );
      pot.position.set(px, 0.23, pz);
      pot.castShadow = true;
      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({ color: '#4caf50', roughness: 0.75 })
      );
      bush.position.set(px, 0.72, pz);
      bush.castShadow = true;
      this.worldGroup.add(pot, bush);
    }

    // Build all kitchen stations
    if (stationsList) {
      for (const st of stationsList) {
        const obj = createStationObject(st, theme);
        this.worldGroup.add(obj.root);
        this.stationObjs.set(st.id, obj);
        if (st.type !== 'divider' && st.type !== 'pillar') {
          this.pickMeshes.push(obj.root);
        }
      }
    }
  }

  _positionCamera(state) {
    const w = state.width || 11;
    const h = state.height || 7;
    const aspect = this.camera.aspect;

    let focusX = w / 2;
    let span = state.isVersus ? 24.4 : 13.6;

    // In Versus mode on narrow screens, gently bias toward player's team side while keeping both kitchens visible
    if (state.isVersus && this.localPlayerId && state.chefs) {
      const me = state.chefs.find((c) => c.id === this.localPlayerId);
      if (me && aspect < 1.35) {
        focusX = me.team === 'red' ? 7.5 : 15.5;
        span = 17.5;
      }
    }

    const fovRad = (this.camera.fov * Math.PI) / 180;
    const horizDist = (span / 2) / (Math.tan(fovRad / 2) * Math.max(0.7, aspect));
    const dist = Math.max(state.isVersus ? 18.2 : 12.6, horizDist * 1.04);

    this.baseCamPos = new THREE.Vector3(focusX, dist * 0.88, h / 2 + dist * 0.70);
    this.baseCamTarget = new THREE.Vector3(focusX, 0.25, h / 2 - 0.15);

    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamTarget);
  }

  syncState(state, localPlayerId) {
    this.isPreviewMode = false;
    this.localPlayerId = localPlayerId;
    this.latestState = state;

    const nextKey = `${state.restaurantId}_${state.levelId || 'default'}_${state.isVersus ? 'vs' : 'coop'}`;
    const needsCamera = this.currentLayoutKey !== nextKey;
    this._rebuildWorld(state.restaurantId, state.isVersus, state.stations, state.levelId);
    if (needsCamera) {
      this._positionCamera(state);
    }

    // Sync stations items, glow, and fires
    for (const st of state.stations) {
      const obj = this.stationObjs.get(st.id);
      if (!obj) continue;

      // Sync item mesh on station
      if (obj.itemAnchor && obj.currentItemId !== st.item) {
        obj.currentItemId = st.item;
        while (obj.itemAnchor.children.length > 0) {
          obj.itemAnchor.remove(obj.itemAnchor.children[0]);
        }
        if (st.item) {
          const mesh = createFoodMesh(st.item);
          mesh.scale.setScalar(1.08);
          obj.itemAnchor.add(mesh);
        }
      }

      // Glow intensity when cooking / brewing / burning
      if (obj.glowMesh) {
        if (st.state === 'cooking' || st.state === 'brewing') {
          if (obj.glowMesh.material.opacity !== undefined) {
            obj.glowMesh.material.opacity = 0.75;
          }
        } else if (st.state === 'done' && st.burnProgress > 0.5) {
          if (obj.glowMesh.material.opacity !== undefined) {
            obj.glowMesh.material.opacity = 0.9;
          }
        } else if (obj.glowMesh.material.transparent) {
          obj.glowMesh.material.opacity = st.type === 'pizza_oven' ? 0.25 : 0.0;
        }
      }

      // Fire visibility
      if (obj.fireGroup) {
        obj.fireGroup.visible = Boolean(st.onFire);
      }
      obj.lastState = st;
    }

    // Sync customers across all teams
    const allCustomers = [];
    for (const t of Object.values(state.teams || {})) {
      if (t.customers) allCustomers.push(...t.customers);
    }
    const activeCustIds = new Set(allCustomers.map((c) => c.id));
    for (const [cid, cObj] of this.customerObjs.entries()) {
      if (!activeCustIds.has(cid)) {
        this.worldGroup.remove(cObj.root);
        const idx = this.pickMeshes.indexOf(cObj.root);
        if (idx !== -1) this.pickMeshes.splice(idx, 1);
        this.customerObjs.delete(cid);
      }
    }
    for (const cust of allCustomers) {
      let cObj = this.customerObjs.get(cust.id);
      if (!cObj) {
        cObj = createCustomerModel(cust);
        this.worldGroup.add(cObj.root);
        this.pickMeshes.push(cObj.root);
        this.customerObjs.set(cust.id, cObj);
      }
      cObj.data = cust;
    }

    // Sync local player's Action Queue floor line!
    this._syncQueueVisual(state);
  }

  _syncChefs(chefs, dt) {
    const activeIds = new Set(chefs.map((c) => c.id));
    for (const [id, obj] of this.chefObjs.entries()) {
      if (!activeIds.has(id)) {
        this.worldGroup.remove(obj.root);
        this.chefObjs.delete(id);
      }
    }

    for (const c of chefs) {
      let obj = this.chefObjs.get(c.id);
      if (!obj || obj.species !== c.species || obj.hat !== c.hat || obj.apronColor !== c.apronColor) {
        if (obj) this.worldGroup.remove(obj.root);
        obj = createChefModel(c);
        obj.root.position.set(c.x, 0, c.y);
        obj.root.rotation.y = c.facing || 0;
        this.worldGroup.add(obj.root);
        this.chefObjs.set(c.id, obj);
      }

      // Smooth interpolation toward authoritative position
      const lerp = Math.min(1, dt * 18);
      obj.root.position.x += (c.x - obj.root.position.x) * lerp;
      obj.root.position.z += (c.y - obj.root.position.z) * lerp;

      // Smooth shortest-angle facing interpolation
      let diff = (c.facing || 0) - obj.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      obj.root.rotation.y += diff * Math.min(1, dt * 16);

      // Sync held items in Left & Right hands
      syncChefHeldMeshes(obj, c.hands || [null, null]);

      // Procedural walk bounce, dash lean, and chopping arm animation!
      const speed = Math.hypot(c.vx || 0, c.vy || 0);
      const isWorking = Boolean(c.workingStationId);
      if (speed > 0.25) {
        obj.animPhase += dt * (c.dashTimer > 0 ? 20 : 13);
        const swing = Math.sin(obj.animPhase);
        obj.bodyGroup.position.y = Math.abs(swing) * 0.085;
        obj.footL.position.z = swing * 0.12;
        obj.footR.position.z = -swing * 0.12;
        obj.bodyGroup.rotation.x = c.dashTimer > 0 ? 0.18 : 0.07;
      } else {
        obj.animPhase += dt * 3.5;
        obj.bodyGroup.position.y = Math.sin(obj.animPhase) * 0.02;
        obj.footL.position.z *= 0.8;
        obj.footR.position.z *= 0.8;
        obj.bodyGroup.rotation.x *= 0.8;
      }

      // Arm posing: raised when holding items, rapid chop when chopping!
      const holdingL = Boolean(c.hands?.[0]);
      const holdingR = Boolean(c.hands?.[1]);
      if (isWorking && c.workType === 'chop') {
        const chop = Math.sin(performance.now() * 0.032);
        obj.armR.rotation.x = -1.1 + chop * 0.55;
        obj.armL.rotation.x = -0.6;
      } else if (isWorking && c.workType === 'extinguish') {
        obj.armL.rotation.x = -1.2;
        obj.armR.rotation.x = -1.2;
      } else {
        obj.armL.rotation.x = holdingL ? -1.15 : Math.sin(obj.animPhase) * (speed > 0.25 ? 0.45 : 0.05);
        obj.armR.rotation.x = holdingR ? -1.15 : -Math.sin(obj.animPhase) * (speed > 0.25 ? 0.45 : 0.05);
      }
    }
  }

  _syncQueueVisual(state) {
    while (this.queueLineGroup.children.length > 0) {
      const ch = this.queueLineGroup.children[0];
      this.queueLineGroup.remove(ch);
      ch.geometry?.dispose();
      ch.material?.dispose();
    }
    const me = state.chefs?.find((c) => c.id === this.localPlayerId);
    if (!me || !me.queue || me.queue.length === 0) return;

    const pts = [new THREE.Vector3(me.x, 0.08, me.y)];
    for (const q of me.queue) {
      if (q.path && q.path.length > 0) {
        for (const wp of q.path) {
          pts.push(new THREE.Vector3(wp.x + 0.5, 0.08, wp.y + 0.5));
        }
      }
      pts.push(new THREE.Vector3(q.x + 0.5, 0.14, q.y + 0.5));
    }

    if (pts.length >= 2) {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: '#ffd147', transparent: true, opacity: 0.9 })
      );
      this.queueLineGroup.add(line);
    }

    // Small glowing ring on each queued station or walked floor tile
    for (const q of me.queue) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.45, 20),
        new THREE.MeshBasicMaterial({
          color: q.walkOnly ? '#ffd147' : '#34c759',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(q.x + 0.5, q.walkOnly ? 0.06 : 0.95, q.y + 0.5);
      this.queueLineGroup.add(ring);
    }
  }

  handleEvents(events) {
    for (const ev of events) {
      const x = ev.x ?? 5.5;
      const z = ev.y ?? 3.5;
      if (ev.type === 'order_completed') {
        this.particles.burst({ x, y: 1.3, z, count: 16, color: [0xffd147, 0x34c759, 0xff7043, 0x42a5f5], speed: 2.8, rise: 2.6, life: 0.95, confetti: true });
      } else if (ev.type === 'double_serve') {
        this.particles.burst({ x, y: 1.5, z, count: 22, color: [0xffd147, 0xfff176, 0x34c759], speed: 3.4, rise: 3.0, life: 1.1, confetti: true });
      } else if (ev.type === 'showtime_fever') {
        const cx = ev.team === 'blue' ? 17.5 : 5.5;
        this.particles.burst({ x: cx, y: 2.2, z: 3.2, count: 36, color: [0xffd147, 0xff9f1c, 0xfff59d, 0xff5252], speed: 4.2, rise: 3.2, life: 1.5, confetti: true });
        this.triggerShake(0.24);
      } else if (ev.type === 'dish_served') {
        this.particles.burst({ x, y: 1.2, z, count: 8, color: 0xffd147, speed: 1.8, rise: 1.8, life: 0.65 });
      } else if (ev.type === 'item_combined') {
        this.particles.burst({ x, y: 1.15, z, count: 7, color: 0x66e088, speed: 1.4, rise: 1.5, life: 0.5 });
      } else if (ev.type === 'chop_done') {
        this.particles.burst({ x, y: 1.1, z, count: 8, color: 0x81d47e, speed: 1.5, rise: 1.4, life: 0.5 });
      } else if (ev.type === 'cook_done') {
        this.particles.burst({ x, y: 1.2, z, count: 6, color: 0xfff176, speed: 1.2, rise: 1.6, life: 0.55 });
      } else if (ev.type === 'food_burnt' || ev.type === 'kitchen_fire') {
        this.particles.burst({ x, y: 1.25, z, count: 12, color: [0xff5722, 0x262222, 0xffca28], speed: 2.0, rise: 2.2, life: 0.85 });
        if (ev.type === 'kitchen_fire') this.triggerShake(0.35);
      } else if (ev.type === 'fire_extinguished') {
        this.particles.burst({ x, y: 1.2, z, count: 16, color: [0xffffff, 0xb3e5fc], speed: 2.6, rise: 2.0, life: 0.75 });
      } else if (ev.type === 'chef_dash') {
        this.particles.burst({ x, y: 0.25, z, count: 5, color: 0xffffff, speed: 1.1, rise: 0.6, life: 0.35 });
      } else if (ev.type === 'rush_hour') {
        this.triggerShake(0.28);
      } else if (ev.type === 'match_finished') {
        const w = this.latestState?.width || 11;
        this.particles.burst({ x: w / 2, y: 2.5, z: 3, count: 40, color: [0xffd147, 0xe6493a, 0x2d8cf0, 0x34c759], speed: 4.5, rise: 3.2, life: 1.8, confetti: true });
      }
    }
  }

  project(worldX, worldY, worldZ) {
    const v = new THREE.Vector3(worldX, worldY, worldZ);
    v.project(this.camera);
    if (v.z > 1) return null;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    return { x, y };
  }

  render(dt) {
    const now = performance.now() * 0.001;

    if (this.latestState?.chefs) {
      this._syncChefs(this.latestState.chefs, dt);
    }

    // Animate stations (chopping knife, flames, cooking steam, burn smoke)
    this.smokeAccum += dt;
    const emitSmoke = this.smokeAccum > 0.16;
    if (emitSmoke) this.smokeAccum = 0;

    for (const obj of this.stationObjs.values()) {
      const st = obj.lastState;
      if (!st) continue;

      if (obj.knife) {
        if (st.state === 'chopping') {
          obj.knife.position.y = 0.99 + Math.abs(Math.sin(now * 28)) * 0.16;
          obj.knife.rotation.x = Math.sin(now * 28) * 0.25;
        } else {
          obj.knife.position.y = 0.96;
          obj.knife.rotation.x = 0;
        }
      }

      if (obj.fireGroup && st.onFire) {
        const flicker = 0.85 + Math.sin(now * 22 + st.x) * 0.22;
        obj.fireGroup.scale.set(1, flicker, 1);
        obj.fireGroup.rotation.y = now * 3;
      }

      if (emitSmoke) {
        if (st.onFire || st.state === 'burnt' || (st.state === 'done' && st.burnProgress > 0.55)) {
          this.particles.puffSmoke(st.x + 0.5, st.y + 0.5, true);
        } else if (st.state === 'cooking') {
          this.particles.puffSmoke(st.x + 0.5, st.y + 0.5, false);
        }
      }
    }

    // Animate customers (happy bounce vs impatient angry wiggle!)
    for (const cObj of this.customerObjs.values()) {
      const cust = cObj.data;
      if (!cust) continue;
      const ratio = cust.patience / Math.max(1, cust.maxPatience);
      if (ratio < 0.3) {
        cObj.body.position.y = Math.abs(Math.sin(now * 16 + cObj.phase)) * 0.12;
        cObj.head.rotation.z = Math.sin(now * 24 + cObj.phase) * 0.14;
      } else {
        cObj.body.position.y = Math.sin(now * 3.5 + cObj.phase) * 0.035;
        cObj.head.rotation.z = Math.sin(now * 2 + cObj.phase) * 0.04;
      }
    }

    // Subtle idle lobby orbit or gameplay screen shake
    if (this.isPreviewMode && this.baseCamPos && this.baseCamTarget) {
      this.previewAngle += dt * 0.22;
      this.camera.position.set(
        this.baseCamPos.x + Math.sin(this.previewAngle) * 1.4,
        this.baseCamPos.y + Math.cos(this.previewAngle * 0.7) * 0.25,
        this.baseCamPos.z
      );
      this.camera.lookAt(this.baseCamTarget);
    } else if (this.baseCamPos && this.baseCamTarget) {
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        const mag = this.shakeTimer * 0.32;
        this.camera.position.set(
          this.baseCamPos.x + (Math.random() - 0.5) * mag,
          this.baseCamPos.y + (Math.random() - 0.5) * mag,
          this.baseCamPos.z
        );
      } else {
        this.camera.position.copy(this.baseCamPos);
      }
      this.camera.lookAt(this.baseCamTarget);
    }

    // Pulse hover ring gently
    if (this.hoverRing.visible) {
      const s = 1 + Math.sin(now * 8) * 0.06;
      this.hoverRing.scale.set(s, s, 1);
    }

    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
