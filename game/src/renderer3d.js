// FLOODLIGHT CUP 3D — True Three.js WebGL 3D broadcast stadium, instanced crowd, 3D athletes, rising ball & billowing nets.
import * as THREE from '../vendor/three.module.min.js';
import { PITCH, STAGE, TEAMS, createSeededRandom } from './config.js';
import { PHASE_GOAL } from './match.js';

const FIELD_L = 105;
const FIELD_W = 68;
const GOAL_W = 15.2;
const GOAL_H = 5.6;
const GOAL_D = 4.6;

export function worldTo3D(wx, wy, wz = 0) {
  const x = ((wx - PITCH.centerX) / (PITCH.width * 0.5)) * (FIELD_L * 0.5);
  const z = ((wy - PITCH.centerY) / (PITCH.height * 0.5)) * (FIELD_W * 0.5);
  const y = wz * 0.135;
  return { x, y, z };
}

export function threeToWorld(x, z) {
  return {
    x: PITCH.centerX + (x / (FIELD_L * 0.5)) * (PITCH.width * 0.5),
    y: PITCH.centerY + (z / (FIELD_W * 0.5)) * (PITCH.height * 0.5),
  };
}

export class StadiumRenderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setSize(STAGE.width, STAGE.height, false);
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, STAGE.width / STAGE.height, 1, 500);
    this.baseCamPos = new THREE.Vector3(0, 69, 108);
    this.baseLookAt = new THREE.Vector3(0, -1, -2);
    this.camPos = this.baseCamPos.clone();
    this.camLook = this.baseLookAt.clone();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.cachedStadiumId = null;
    this.cachedBallId = null;
    this.cachedKitSig = '';
    this.lastCrowdUpdate = -10;
    this.lastLedGoal = null;
    this.playerMeshes = new Map();
    this.jerseyTexCache = new Map();

    this.initLights();
    this.initSkyBackdrop();
    this.initPitch();
    this.initStadiumArchitecture();
    this.initLedBoards();
    this.initGoals();
    this.initCornerFlags();
    this.initInstancedCrowd();
    this.initBallAndTrail();
    this.initTacticalOverlays();
    this.initFxPools();
  }

  unprojectScreen(sx, sy) {
    const ndc = new THREE.Vector2((sx / STAGE.width) * 2 - 1, -(sy / STAGE.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return threeToWorld(hit.x, hit.z);
    }
    return { x: PITCH.centerX, y: PITCH.centerY };
  }

  initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x0f3d21, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.38);
    this.sunLight.position.set(-22, 68, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -74;
    this.sunLight.shadow.camera.right = 74;
    this.sunLight.shadow.camera.top = 54;
    this.sunLight.shadow.camera.bottom = -54;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.fillLight.position.set(38, 42, -32);
    this.scene.add(this.fillLight);
  }

  initSkyBackdrop() {
    this.skyTexCanvas = document.createElement('canvas');
    this.skyTexCanvas.width = 64;
    this.skyTexCanvas.height = 256;
    this.skyTexture = new THREE.CanvasTexture(this.skyTexCanvas);
    this.scene.background = this.skyTexture;
  }

  updateSkyTheme(stadiumSkin) {
    const ctx = this.skyTexCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, stadiumSkin.skyTop);
    g.addColorStop(0.58, stadiumSkin.skyMid);
    g.addColorStop(1, '#07111d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    this.skyTexture.needsUpdate = true;

    const isSunset = stadiumSkin.id === 'sunset';
    const isFrost = stadiumSkin.id === 'frost';
    this.sunLight.color.set(isSunset ? 0xffd28a : isFrost ? 0xd8f3ff : 0xfffbeb);
    this.hemiLight.color.set(isSunset ? 0xfda4af : isFrost ? 0xbae6fd : 0xdbeafe);
    if (this.beamMat) {
      this.beamMat.color.set(isSunset ? 0xffc078 : isFrost ? 0x99f6e4 : 0xfff8cc);
    }
  }

  initPitch() {
    // Outer stadium apron floor
    const apronGeo = new THREE.PlaneGeometry(188, 128);
    this.apronMat = new THREE.MeshStandardMaterial({ color: 0x134e2a, roughness: 0.94 });
    const apron = new THREE.Mesh(apronGeo, this.apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.06;
    apron.receiveShadow = true;
    this.scene.add(apron);

    // High-res procedural turf + chalk lines texture
    this.pitchCanvas = document.createElement('canvas');
    this.pitchCanvas.width = 2048;
    this.pitchCanvas.height = 1280;
    this.pitchTexture = new THREE.CanvasTexture(this.pitchCanvas);
    this.pitchTexture.anisotropy = 8;

    const pitchGeo = new THREE.PlaneGeometry(FIELD_L + 4, FIELD_W + 4);
    const pitchMat = new THREE.MeshStandardMaterial({ map: this.pitchTexture, roughness: 0.86, metalness: 0.04 });
    const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.receiveShadow = true;
    this.scene.add(pitchMesh);
  }

  paintPitchTexture(stadiumSkin) {
    const ctx = this.pitchCanvas.getContext('2d');
    const W = 2048;
    const H = 1280;
    const padX = 40;
    const padY = 40;
    const pw = W - padX * 2;
    const ph = H - padY * 2;

    ctx.fillStyle = stadiumSkin.apron;
    ctx.fillRect(0, 0, W, H);
    this.apronMat.color.set(stadiumSkin.apron);

    // Alternating mowed stripes
    const stripes = 14;
    const sw = pw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? stadiumSkin.turfA : stadiumSkin.turfB;
      ctx.fillRect(padX + i * sw, padY, sw + 1, ph);
    }

    // Subtle cross-cut sheen
    const bands = 6;
    for (let j = 0; j < bands; j += 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      ctx.fillRect(padX, padY + (j * ph) / bands, pw, ph / bands);
    }

    // Fine grass grain
    const rng = createSeededRandom(3141);
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(padX + rng() * pw, padY + rng() * ph, 3, 2);
    }

    // Goalmouth turf wear
    for (const gx of [padX + 46, W - padX - 46]) {
      const wear = ctx.createRadialGradient(gx, H / 2, 12, gx, H / 2, 110);
      wear.addColorStop(0, 'rgba(148,120,72,0.34)');
      wear.addColorStop(1, 'rgba(148,120,72,0)');
      ctx.fillStyle = wear;
      ctx.beginPath();
      ctx.ellipse(gx, H / 2, 65, 115, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp white chalk lines
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 7;

    ctx.strokeRect(padX, padY, pw, ph);
    ctx.beginPath();
    ctx.moveTo(W / 2, padY);
    ctx.lineTo(W / 2, H - padY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 160, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 12, 0, Math.PI * 2);
    ctx.fill();

    const penW = 310;
    const penH = 660;
    const boxW = 122;
    const boxH = 380;
    const spotOff = 220;

    // Left penalty & 6-yd
    ctx.strokeRect(padX, (H - penH) / 2, penW, penH);
    ctx.strokeRect(padX, (H - boxH) / 2, boxW, boxH);
    ctx.beginPath();
    ctx.arc(padX + spotOff, H / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(padX + spotOff, H / 2, 138, -0.74, 0.74);
    ctx.stroke();

    // Right penalty & 6-yd
    ctx.strokeRect(W - padX - penW, (H - penH) / 2, penW, penH);
    ctx.strokeRect(W - padX - boxW, (H - boxH) / 2, boxW, boxH);
    ctx.beginPath();
    ctx.arc(W - padX - spotOff, H / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W - padX - spotOff, H / 2, 138, Math.PI - 0.74, Math.PI + 0.74);
    ctx.stroke();

    // Corner arcs
    ctx.beginPath(); ctx.arc(padX, padY, 38, 0, Math.PI * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - padX, padY, 38, Math.PI * 0.5, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - padX, H - padY, 38, Math.PI, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(padX, H - padY, 38, Math.PI * 1.5, Math.PI * 2); ctx.stroke();

    this.pitchTexture.needsUpdate = true;
  }

  initStadiumArchitecture() {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.35 });

    // North multi-tier grandstand (5 concrete steps + steel roof overhang)
    for (let t = 0; t < 5; t++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(122, 2.2, 3.6), concreteMat);
      step.position.set(0, 1.1 + t * 2.1, -41.5 - t * 3.5);
      step.receiveShadow = true;
      this.scene.add(step);
    }
    const northBack = new THREE.Mesh(new THREE.BoxGeometry(124, 14, 1.5), darkSteelMat);
    northBack.position.set(0, 8, -59);
    this.scene.add(northBack);

    const northRoof = new THREE.Mesh(new THREE.BoxGeometry(126, 0.8, 18), roofMat);
    northRoof.position.set(0, 17.5, -50);
    northRoof.rotation.x = 0.08;
    this.scene.add(northRoof);

    // West & East behind-goal stands (4 steps each)
    for (const dir of [-1, 1]) {
      for (let t = 0; t < 4; t++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.1, 78), concreteMat);
        step.position.set(dir * (62 + t * 3.4), 1.05 + t * 2.0, 0);
        step.receiveShadow = true;
        this.scene.add(step);
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 80), darkSteelMat);
      wall.position.set(dir * 75.5, 6.5, 0);
      this.scene.add(wall);
    }

    // 2 Team Dugouts along far touchline
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.42, roughness: 0.2 });
    for (const dx of [-18, 18]) {
      const shelter = new THREE.Mesh(new THREE.BoxGeometry(11, 2.6, 2.2), glassMat);
      shelter.position.set(dx, 1.3, -37.2);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.3, 2.5), darkSteelMat);
      frame.position.set(dx, 2.65, -37.2);
      this.scene.add(shelter, frame);
    }

    // 4 Towering 3D Corner Floodlight Pylons + Volumetric Cones
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff8cc,
      transparent: true,
      opacity: 0.042,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const towerCoords = [
      [-61, -41, -18, -10],
      [61, -41, 18, -10],
      [-62, 39, -20, 10],
      [62, 39, 20, 10],
    ];
    for (const [tx, tz, aimX, aimZ] of towerCoords) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 34, 8), darkSteelMat);
      pole.position.set(tx, 17, tz);
      this.scene.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 1.4), darkSteelMat);
      head.position.set(tx, 34.2, tz);
      head.lookAt(aimX, 0, aimZ);
      this.scene.add(head);

      const lamps = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2.9), lampMat);
      lamps.position.set(0, 0, 0.78);
      head.add(lamps);

      // Volumetric 3D light cone aiming onto pitch
      const start = new THREE.Vector3(tx, 33.5, tz);
      const target = new THREE.Vector3(aimX, 0, aimZ);
      const dist = start.distanceTo(target);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(16, dist, 16, 1, true), this.beamMat);
      cone.position.copy(start).lerp(target, 0.5);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), target.clone().sub(start).normalize());
      this.scene.add(cone);
    }
  }

  initLedBoards() {
    this.ledCanvas = document.createElement('canvas');
    this.ledCanvas.width = 1024;
    this.ledCanvas.height = 64;
    this.ledTexture = new THREE.CanvasTexture(this.ledCanvas);
    this.ledMat = new THREE.MeshBasicMaterial({ map: this.ledTexture });

    const northBoard = new THREE.Mesh(new THREE.PlaneGeometry(108, 2.4), this.ledMat);
    northBoard.position.set(0, 1.25, -35.8);
    northBoard.rotation.x = -0.32;
    this.scene.add(northBoard);

    for (const dir of [-1, 1]) {
      const sideBoard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 22), this.ledMat);
      sideBoard.position.set(dir * 57.5, 0.8, -22);
      const sideBoard2 = sideBoard.clone();
      sideBoard2.position.set(dir * 57.5, 0.8, 22);
      this.scene.add(sideBoard, sideBoard2);
    }
    this.updateLedTexture(false);
  }

  updateLedTexture(isGoal) {
    if (this.lastLedGoal === isGoal) return;
    this.lastLedGoal = isGoal;
    const ctx = this.ledCanvas.getContext('2d');
    const segs = 6;
    const w = 1024 / segs;
    ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = ['FLOODLIGHT CUP', 'SOLARIS ARENA', 'NIGHT DERBY', 'PLAY CLEAN', 'FLOODLIGHT CUP', 'CUP SEMIFINAL'];
    for (let i = 0; i < segs; i++) {
      if (isGoal) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f59e0b';
        ctx.fillRect(i * w, 0, w, 64);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillText('>>> GOAL!!! <<<', i * w + w * 0.5, 34);
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#0b1422' : '#16253b';
        ctx.fillRect(i * w, 0, w, 64);
        ctx.strokeStyle = i % 2 === 0 ? '#f5b700' : '#38bdf8';
        ctx.lineWidth = 4;
        ctx.strokeRect(i * w + 2, 2, w - 4, 60);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e2e8f0';
        ctx.fillText(labels[i], i * w + w * 0.5, 34);
      }
    }
    this.ledTexture.needsUpdate = true;
  }

  createNetTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(248,250,252,0.82)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 128; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }

  initGoals() {
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.2 });
    const netTex = this.createNetTexture();
    const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
    this.goalBackNets = {};

    for (const side of ['left', 'right']) {
      const dir = side === 'left' ? -1 : 1;
      const gx = dir * (FIELD_L * 0.5);
      const group = new THREE.Group();

      // Front posts & crossbar
      const postGeo = new THREE.CylinderGeometry(0.28, 0.28, GOAL_H, 10);
      const p1 = new THREE.Mesh(postGeo, postMat);
      p1.position.set(gx, GOAL_H / 2, -GOAL_W / 2);
      p1.castShadow = true;
      const p2 = p1.clone();
      p2.position.z = GOAL_W / 2;

      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, GOAL_W + 0.5, 10), postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(gx, GOAL_H, 0);
      bar.castShadow = true;

      // Rear stanchions
      const backX = gx + dir * GOAL_D;
      const bp1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, GOAL_H, 8), postMat);
      bp1.position.set(backX, GOAL_H / 2, -GOAL_W / 2);
      const bp2 = bp1.clone();
      bp2.position.z = GOAL_W / 2;
      const bBar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, GOAL_W, 8), postMat);
      bBar.rotation.x = Math.PI / 2;
      bBar.position.set(backX, GOAL_H, 0);

      // Subdivided vertex-billowing back net
      const backNetGeo = new THREE.PlaneGeometry(GOAL_W, GOAL_H, 12, 6);
      const backNet = new THREE.Mesh(backNetGeo, netMat);
      backNet.position.set(backX, GOAL_H / 2, 0);
      backNet.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      backNet.userData.baseZ = Float32Array.from(backNetGeo.attributes.position.array);
      this.goalBackNets[side] = { mesh: backNet, dir };

      // Roof & side nets
      const roofNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_D, GOAL_W), netMat);
      roofNet.rotation.x = Math.PI / 2;
      roofNet.position.set(gx + dir * (GOAL_D / 2), GOAL_H, 0);

      const sideNet1 = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_D, GOAL_H), netMat);
      sideNet1.position.set(gx + dir * (GOAL_D / 2), GOAL_H / 2, -GOAL_W / 2);
      const sideNet2 = sideNet1.clone();
      sideNet2.position.z = GOAL_W / 2;

      group.add(p1, p2, bar, bp1, bp2, bBar, backNet, roofNet, sideNet1, sideNet2);
      this.scene.add(group);
    }
  }

  updateBillowingNets(nets) {
    for (const side of ['left', 'right']) {
      const info = this.goalBackNets[side];
      const netState = nets[side];
      const pos = info.mesh.geometry.attributes.position;
      const base = info.mesh.userData.baseZ;
      const impact3d = worldTo3D(PITCH.centerX, netState.impactY, 0);
      const ripple = netState.ripple;

      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const dist = Math.hypot(bx - impact3d.z * info.dir, by - 0.5);
        const falloff = Math.max(0, 1 - dist / 9.5);
        const bulge = -ripple * 2.8 * falloff;
        pos.setZ(i, base[i * 3 + 2] + bulge);
      }
      pos.needsUpdate = true;
    }
  }

  initCornerFlags() {
    this.flagPennants = [];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xf5b700, side: THREE.DoubleSide });
    for (const [cx, cz] of [[-FIELD_L / 2, -FIELD_W / 2], [FIELD_L / 2, -FIELD_W / 2], [-FIELD_L / 2, FIELD_W / 2], [FIELD_L / 2, FIELD_W / 2]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), poleMat);
      pole.position.set(cx, 1.6, cz);
      pole.castShadow = true;
      const pen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), flagMat);
      pen.position.set(cx + 0.75, 2.75, cz);
      this.scene.add(pole, pen);
      this.flagPennants.push(pen);
    }
  }

  initInstancedCrowd() {
    const rng = createSeededRandom(7788);
    this.crowdData = [];
    const skins = [0xf5cfa0, 0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d];

    // North tiers
    for (let t = 0; t < 5; t++) {
      const seats = 64;
      for (let s = 0; s < seats; s++) {
        if (s % 16 === 8 || rng() < 0.08) continue;
        const frac = s / (seats - 1);
        this.crowdData.push({
          x: -57 + frac * 114 + (rng() - 0.5) * 0.6,
          y: 2.5 + t * 2.1,
          z: -41.5 - t * 3.5,
          side: frac < 0.5 ? 'home' : 'away',
          pick: rng(),
          skin: skins[Math.floor(rng() * skins.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
    // West & East tiers
    for (const dir of [-1, 1]) {
      for (let t = 0; t < 4; t++) {
        const seats = 28;
        for (let s = 0; s < seats; s++) {
          if (s % 9 === 4 || rng() < 0.1) continue;
          const frac = s / (seats - 1);
          this.crowdData.push({
            x: dir * (62 + t * 3.4),
            y: 2.4 + t * 2.0,
            z: -34 + frac * 68,
            side: dir === -1 ? 'home' : 'away',
            pick: rng(),
            skin: skins[Math.floor(rng() * skins.length)],
            phase: rng() * Math.PI * 2,
          });
        }
      }
    }

    const count = this.crowdData.length;
    const torsoGeo = new THREE.BoxGeometry(0.95, 1.35, 0.72);
    const headGeo = new THREE.SphereGeometry(0.42, 6, 6);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
    this.crowdTorsos = new THREE.InstancedMesh(torsoGeo, mat, count);
    this.crowdHeads = new THREE.InstancedMesh(headGeo, mat, count);
    this.scene.add(this.crowdTorsos, this.crowdHeads);
    this.tmpDummy = new THREE.Object3D();
    this.tmpColor = new THREE.Color();
    this.colorCrowd();
  }

  colorCrowd() {
    for (let i = 0; i < this.crowdData.length; i++) {
      const f = this.crowdData[i];
      const club = f.side === 'home' ? TEAMS.home : TEAMS.away;
      const col = f.pick < 0.48 ? club.crowdA : f.pick < 0.78 ? club.crowdB : '#cbd5e1';
      this.tmpColor.set(col);
      this.crowdTorsos.setColorAt(i, this.tmpColor);
      this.tmpColor.setHex(f.skin);
      this.crowdHeads.setColorAt(i, this.tmpColor);
    }
    this.crowdTorsos.instanceColor.needsUpdate = true;
    this.crowdHeads.instanceColor.needsUpdate = true;
  }

  updateCrowd(match) {
    const isGoal = match.phase === PHASE_GOAL;
    const interval = isGoal ? 0.05 : 0.1;
    if (this.lastCrowdUpdate >= 0 && Math.abs(match.elapsed - this.lastCrowdUpdate) < interval && !isGoal) return;
    this.lastCrowdUpdate = match.elapsed;

    const waveSpd = 3.6 + match.crowdExcitement * 8;
    const amp = isGoal ? 1.35 : 0.25 + match.crowdExcitement * 0.55;
    for (let i = 0; i < this.crowdData.length; i++) {
      const f = this.crowdData[i];
      const cel = isGoal && (!match.lastGoal || match.lastGoal.team === f.side);
      const bob = Math.abs(Math.sin(match.elapsed * waveSpd + f.phase + f.x * 0.12)) * (cel ? amp : amp * 0.4);
      this.tmpDummy.position.set(f.x, f.y + bob, f.z);
      this.tmpDummy.scale.set(1, cel ? 1.15 : 1, 1);
      this.tmpDummy.updateMatrix();
      this.crowdTorsos.setMatrixAt(i, this.tmpDummy.matrix);

      this.tmpDummy.position.set(f.x, f.y + 1.05 + bob, f.z);
      this.tmpDummy.scale.set(1, 1, 1);
      this.tmpDummy.updateMatrix();
      this.crowdHeads.setMatrixAt(i, this.tmpDummy.matrix);
    }
    this.crowdTorsos.instanceMatrix.needsUpdate = true;
    this.crowdHeads.instanceMatrix.needsUpdate = true;
  }

  createJerseyTexture(team, num, isKeeper, kitOverride) {
    const t = kitOverride ? { ...team, ...kitOverride } : team;
    const key = `${t.jersey}|${t.sash}|${t.keeper}|${num}|${isKeeper}`;
    if (this.jerseyTexCache.has(key)) return this.jerseyTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const baseCol = isKeeper ? t.keeper : t.jersey;
    ctx.fillStyle = baseCol;
    ctx.fillRect(0, 0, 256, 128);

    if (!isKeeper) {
      ctx.fillStyle = t.sash;
      for (const ox of [0, 128]) {
        ctx.beginPath();
        ctx.moveTo(ox + 18, 0);
        ctx.lineTo(ox + 54, 0);
        ctx.lineTo(ox + 114, 128);
        ctx.lineTo(ox + 78, 128);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Crisp large jersey number on both front & back faces
    ctx.font = '900 72px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#09111c';
    ctx.fillStyle = isKeeper ? '#0f172a' : (t.numberColor ?? '#ffffff');
    for (const cx of [64, 192]) {
      ctx.strokeText(String(num), cx, 66);
      ctx.fillText(String(num), cx, 66);
    }

    const tex = new THREE.CanvasTexture(c);
    this.jerseyTexCache.set(key, tex);
    return tex;
  }

  createAthleteMesh(p, kitSkin) {
    const group = new THREE.Group();
    const baseTeam = TEAMS[p.team];
    const ov = p.team === 'home' && kitSkin?.override ? kitSkin.override : null;
    const team = ov ? { ...baseTeam, ...ov } : baseTeam;
    const isKeeper = p.role === 'GK';

    const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.8 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: team.shorts, roughness: 0.8 });
    const sockMat = new THREE.MeshStandardMaterial({ color: team.socks ?? team.jersey, roughness: 0.75 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const jerseyTex = this.createJerseyTexture(baseTeam, p.num, isKeeper, ov);
    const torsoMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.65 });

    const body = new THREE.Group();
    group.add(body);

    // Legs
    const makeLeg = (sx) => {
      const leg = new THREE.Group();
      leg.position.set(sx, 1.55, 0);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 1.35, 8), sockMat);
      sock.position.y = -0.7;
      sock.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.76), bootMat);
      boot.position.set(0, -1.42, 0.14);
      boot.castShadow = true;
      leg.add(sock, boot);
      return leg;
    };
    const leftLeg = makeLeg(-0.42);
    const rightLeg = makeLeg(0.42);

    // Shorts
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.85, 10), shortsMat);
    shorts.position.y = 1.75;
    shorts.castShadow = true;

    // Sculpted Jersey Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.68, 1.75, 12), torsoMat);
    torso.position.y = 2.95;
    torso.castShadow = true;

    // Arms
    const makeArm = (sx) => {
      const arm = new THREE.Group();
      arm.position.set(sx, 3.55, 0);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 1.35, 8), skinMat);
      limb.position.y = -0.62;
      limb.castShadow = true;
      arm.add(limb);
      if (isKeeper) {
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.35 }));
        glove.position.y = -1.32;
        arm.add(glove);
      }
      return arm;
    };
    const leftArm = makeArm(-1.02);
    const rightArm = makeArm(1.02);

    // Head & Hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), skinMat);
    head.position.y = 4.35;
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.y = 4.44;

    body.add(leftLeg, rightLeg, shorts, torso, leftArm, rightArm, head, hair);
    group.scale.setScalar(1.12);
    group.userData = { body, leftLeg, rightLeg, leftArm, rightArm, torso, shorts, sockMat, baseTeamId: p.team, num: p.num, isKeeper };
    return group;
  }

  syncPlayers(match, cosmetics) {
    const kitSig = `${TEAMS.home.key}|${TEAMS.away.key}|${cosmetics.kit.id}|${match.players.length}`;
    if (this.cachedKitSig !== kitSig) {
      for (const m of this.playerMeshes.values()) this.scene.remove(m);
      this.playerMeshes.clear();
      this.cachedKitSig = kitSig;
      this.colorCrowd();
    }

    for (const p of match.players) {
      let mesh = this.playerMeshes.get(p.id);
      if (!mesh) {
        mesh = this.createAthleteMesh(p, cosmetics.kit);
        this.playerMeshes.set(p.id, mesh);
        this.scene.add(mesh);
      }
      const pos3 = worldTo3D(p.x, p.y, 0);
      mesh.position.set(pos3.x, 0, pos3.z);
      mesh.rotation.y = Math.atan2(Math.cos(p.facing), Math.sin(p.facing));

      const ud = mesh.userData;
      const spd = Math.hypot(p.vx, p.vy);
      const swing = spd > 14 ? Math.sin(p.stridePhase) * 0.72 : 0;
      const kick = p.kickAnim > 0 ? Math.sin((p.kickAnim / 0.32) * Math.PI) * 1.15 : 0;

      if (p.role === 'GK' && p.diveTimer > 0) {
        ud.body.position.set(0, 1.5, 0);
        ud.body.rotation.set(0, 0, p.diveDirY * 1.35);
        ud.leftArm.rotation.x = -2.6;
        ud.rightArm.rotation.x = -2.6;
      } else if (p.tackleTimer > 0) {
        ud.body.position.set(0, 0.5, 0);
        ud.body.rotation.set(-0.95, 0, 0);
      } else {
        ud.body.position.set(0, 0, 0);
        ud.body.rotation.set(Math.min(0.22, spd * 0.0007), 0, 0);
        ud.leftLeg.rotation.x = swing;
        ud.rightLeg.rotation.x = -swing - kick;
        ud.leftArm.rotation.x = -swing * 0.75;
        ud.rightArm.rotation.x = swing * 0.75;
      }
    }
  }

  createBallTexture(ballSkin) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = ballSkin.primary;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = ballSkin.panel;
    const pts = [[32, 32], [96, 32], [160, 32], [224, 32], [64, 92], [128, 92], [192, 92], [0, 92], [256, 92]];
    for (const [px, py] of pts) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const rx = px + Math.cos(a) * 18;
        const ry = py + Math.sin(a) * 18;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  initBallAndTrail() {
    this.ballMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.12 });
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1.12, 18, 14), this.ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.25, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.05;
    this.scene.add(this.ballShadow);

    // Dynamic 3D trajectory ribbon + ground projection line
    this.trailGeo = new THREE.BufferGeometry();
    this.trailPositions = new Float32Array(26 * 2 * 3);
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    const idx = [];
    for (let i = 0; i < 25; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.trailGeo.setIndex(idx);
    this.trailMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.scene.add(this.trailMesh);

    this.projLineGeo = new THREE.BufferGeometry();
    this.projLinePos = new Float32Array(26 * 3);
    this.projLineGeo.setAttribute('position', new THREE.BufferAttribute(this.projLinePos, 3));
    this.projLine = new THREE.Line(this.projLineGeo, new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55 }));
    this.scene.add(this.projLine);
  }

  updateBall(ball, ballSkin) {
    if (this.cachedBallId !== ballSkin.id) {
      this.cachedBallId = ballSkin.id;
      this.ballMat.map = this.createBallTexture(ballSkin);
      this.ballMat.metalness = ballSkin.id === 'solar' ? 0.55 : 0.14;
      this.ballMat.emissive.set(ballSkin.id === 'plasma' ? 0x0891b2 : ballSkin.id === 'comet' ? 0x9a3412 : 0x000000);
      this.ballMat.emissiveIntensity = ballSkin.id === 'plasma' || ballSkin.id === 'comet' ? 0.45 : 0;
      this.ballMat.needsUpdate = true;
    }

    const p = worldTo3D(ball.x, ball.y, ball.z);
    this.ballMesh.position.set(p.x, Math.max(1.12, p.y + 1.12), p.z);
    this.ballMesh.rotation.z = -ball.rollAngle;
    this.ballMesh.rotation.x = ball.rollAngle * 0.6;

    this.ballShadow.position.set(p.x, 0.05, p.z);
    const sc = Math.max(0.55, 1.05 - ball.z / 120);
    this.ballShadow.scale.set(sc, sc, 1);

    // Update 3D rising trajectory ribbon & ground shadow line
    const n = Math.min(26, ball.trail.length);
    if (n < 2) {
      this.trailMesh.visible = false;
      this.projLine.visible = false;
      return;
    }
    this.trailMesh.visible = true;
    this.projLine.visible = ball.trail.some((pt) => pt.z > 5);
    const isShot = ball.trail[n - 1].shot;
    const colHex = isShot
      ? (ballSkin.id === 'plasma' ? 0xa78bfa : ballSkin.id === 'comet' ? 0xfb7185 : 0xfde047)
      : (ballSkin.id === 'solar' ? 0xfde047 : 0x7dd3fc);
    this.trailMat.color.setHex(colHex);

    for (let i = 0; i < n; i++) {
      const tp = worldTo3D(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
      const frac = i / (n - 1);
      const hw = (isShot ? 1.05 : 0.65) * frac;
      const y3 = Math.max(0.45, tp.y + 0.8);
      this.trailPositions[i * 6 + 0] = tp.x;
      this.trailPositions[i * 6 + 1] = y3 + hw;
      this.trailPositions[i * 6 + 2] = tp.z;
      this.trailPositions[i * 6 + 3] = tp.x;
      this.trailPositions[i * 6 + 4] = Math.max(0.12, y3 - hw);
      this.trailPositions[i * 6 + 5] = tp.z;

      this.projLinePos[i * 3 + 0] = tp.x;
      this.projLinePos[i * 3 + 1] = 0.08;
      this.projLinePos[i * 3 + 2] = tp.z;
    }
    this.trailGeo.setDrawRange(0, (n - 1) * 6);
    this.trailGeo.attributes.position.needsUpdate = true;
    this.projLineGeo.setDrawRange(0, n);
    this.projLineGeo.attributes.position.needsUpdate = true;
  }

  initTacticalOverlays() {
    // Active player gold ring
    this.activeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.2, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
    );
    this.activeRing.rotation.x = -Math.PI / 2;
    this.activeRing.position.y = 0.1;
    this.scene.add(this.activeRing);

    // Active player Stamina Arc
    this.staminaArcMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false });
    this.staminaArc = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.85, 24, 1, 0, Math.PI), this.staminaArcMat);
    this.staminaArc.rotation.x = -Math.PI / 2;
    this.staminaArc.position.y = 0.11;
    this.scene.add(this.staminaArc);

    // Shot charge arc
    this.chargeArcMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false });
    this.chargeArc = new THREE.Mesh(new THREE.RingGeometry(2.95, 3.55, 24, 1, 0, Math.PI), this.chargeArcMat);
    this.chargeArc.rotation.x = -Math.PI / 2;
    this.chargeArc.position.y = 0.12;
    this.scene.add(this.chargeArc);

    // Target teammate ring + Press ring
    this.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.05, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 0.1;
    this.scene.add(this.targetRing);

    this.pressRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.9, 24),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false })
    );
    this.pressRing.rotation.x = -Math.PI / 2;
    this.pressRing.position.y = 0.1;
    this.scene.add(this.pressRing);

    // Pass-preview line & pressing lane line & Pass Flow chain line
    this.passLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
    );
    this.pressLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.72 })
    );
    this.flowLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    this.scene.add(this.passLine, this.pressLine, this.flowLine);

    // Floating 3D nameplate sprite for active player
    this.nameCanvas = document.createElement('canvas');
    this.nameCanvas.width = 192;
    this.nameCanvas.height = 48;
    this.nameTex = new THREE.CanvasTexture(this.nameCanvas);
    this.nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthTest: false }));
    this.nameSprite.scale.set(7.5, 1.85, 1);
    this.lastNameText = '';
    this.scene.add(this.nameSprite);
  }

  updateTacticalOverlays(match) {
    const controlled = match.getControlledPlayer();
    if (!controlled) return;
    const cp = worldTo3D(controlled.x, controlled.y, 0);

    this.activeRing.position.set(cp.x, 0.1, cp.z);
    this.staminaArc.position.set(cp.x, 0.11, cp.z);
    const stamFrac = Math.max(0.05, controlled.stamina / 100);
    this.staminaArc.geometry.dispose();
    this.staminaArc.geometry = new THREE.RingGeometry(2.35, 2.85, 20, 1, 0, Math.PI * stamFrac);
    this.staminaArcMat.color.set(stamFrac > 0.5 ? 0x22c55e : stamFrac > 0.25 ? 0xf59e0b : 0xef4444);

    if (controlled.chargingShot && controlled.shotCharge > 0.03) {
      this.chargeArc.visible = true;
      this.chargeArc.position.set(cp.x, 0.12, cp.z);
      this.chargeArc.geometry.dispose();
      this.chargeArc.geometry = new THREE.RingGeometry(3.0, 3.55, 20, 1, Math.PI, Math.PI * controlled.shotCharge);
      this.chargeArcMat.color.set(controlled.shotCharge > 0.76 ? 0xef4444 : 0xf59e0b);
    } else {
      this.chargeArc.visible = false;
    }

    // Active nameplate
    if (this.lastNameText !== controlled.name) {
      this.lastNameText = controlled.name;
      const ctx = this.nameCanvas.getContext('2d');
      ctx.clearRect(0, 0, 192, 48);
      ctx.fillStyle = 'rgba(8, 17, 29, 0.88)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(14, 6, 164, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(controlled.name, 96, 25);
      this.nameTex.needsUpdate = true;
    }
    this.nameSprite.position.set(cp.x, 6.4, cp.z);

    // Pass target preview (play phase only)
    const target = match.phase === 'play' && match.passTargetId
      ? match.players.find((p) => p.id === match.passTargetId)
      : null;
    if (target) {
      const tp = worldTo3D(target.x, target.y, 0);
      this.targetRing.visible = true;
      this.targetRing.position.set(tp.x, 0.1, tp.z);
      this.passLine.visible = true;
      this.passLine.geometry.setFromPoints([new THREE.Vector3(cp.x, 0.2, cp.z), new THREE.Vector3(tp.x, 0.2, tp.z)]);
    } else {
      this.targetRing.visible = false;
      this.passLine.visible = false;
    }

    // Pressing ally line
    const presser = match.phase === 'play' && match.pressingAllyId
      ? match.players.find((p) => p.id === match.pressingAllyId)
      : null;
    if (presser) {
      const pp = worldTo3D(presser.x, presser.y, 0);
      const bp = worldTo3D(match.ball.x, match.ball.y, 0);
      this.pressRing.visible = true;
      this.pressRing.position.set(pp.x, 0.1, pp.z);
      this.pressLine.visible = true;
      this.pressLine.geometry.setFromPoints([new THREE.Vector3(pp.x, 0.18, pp.z), new THREE.Vector3(bp.x, 0.18, bp.z)]);
    } else {
      this.pressRing.visible = false;
      this.pressLine.visible = false;
    }

    // Pass Flow chain
    if (match.phase === 'play' && match.passHistory && match.passHistory.length >= 2) {
      this.flowLine.visible = true;
      const pts = match.passHistory.map((h) => {
        const p = worldTo3D(h.x, h.y, 0);
        return new THREE.Vector3(p.x, 0.16, p.z);
      });
      this.flowLine.geometry.setFromPoints(pts);
    } else {
      this.flowLine.visible = false;
    }
  }

  initFxPools() {
    // Instanced 3D confetti ribbons
    const cGeo = new THREE.PlaneGeometry(0.95, 0.55);
    const cMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.confettiMesh = new THREE.InstancedMesh(cGeo, cMat, 90);
    this.confettiMesh.count = 0;
    this.scene.add(this.confettiMesh);

    // Glowing flare sprites behind goals
    const fc = document.createElement('canvas');
    fc.width = 64;
    fc.height = 64;
    const fctx = fc.getContext('2d');
    const g = fctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,220,120,0.85)');
    g.addColorStop(1, 'rgba(255,220,120,0)');
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, 64, 64);
    this.flareTex = new THREE.CanvasTexture(fc);
    this.flareSprites = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flareTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      sp.visible = false;
      this.scene.add(sp);
      this.flareSprites.push(sp);
    }

    // 3D Shockwave rings
    this.shockRings = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.0, 28),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      this.shockRings.push(m);
    }
  }

  updateFx(match) {
    // 3D Confetti
    const n = Math.min(90, match.confetti.length);
    this.confettiMesh.count = n;
    for (let i = 0; i < n; i++) {
      const c = match.confetti[i];
      const p = worldTo3D(c.x, c.y, c.z ?? 24);
      this.tmpDummy.position.set(p.x, Math.max(0.3, p.y), p.z);
      this.tmpDummy.rotation.set(c.rot, c.rot * 0.7, c.rot * 1.2);
      this.tmpDummy.scale.setScalar(1);
      this.tmpDummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this.tmpDummy.matrix);
      this.tmpColor.set(c.color);
      this.confettiMesh.setColorAt(i, this.tmpColor);
    }
    if (n > 0) {
      this.confettiMesh.instanceMatrix.needsUpdate = true;
      if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    }

    // 3D Flares behind scoring goal
    for (let i = 0; i < this.flareSprites.length; i++) {
      const sp = this.flareSprites[i];
      const f = match.flares?.[i];
      if (f) {
        const p = worldTo3D(f.x, f.y, 26);
        const pulse = 10 + Math.sin(match.elapsed * 9 + f.phase) * 2.2;
        sp.visible = true;
        sp.position.set(p.x, p.y + 3, p.z);
        sp.scale.set(pulse, pulse, 1);
        sp.material.color.set(f.color);
      } else {
        sp.visible = false;
      }
    }

    // 3D Kick/Tackle Shockwaves
    for (let i = 0; i < this.shockRings.length; i++) {
      const m = this.shockRings[i];
      const sw = match.shockwaves?.[i];
      if (sw) {
        const p = worldTo3D(sw.x, sw.y, sw.z ?? 4);
        const r = Math.max(0.5, sw.radius * 0.11);
        m.visible = true;
        m.position.set(p.x, Math.max(0.18, p.y), p.z);
        m.scale.set(r, r, 1);
        m.material.color.set(sw.color);
        m.material.opacity = Math.max(0, Math.min(0.9, sw.life / (sw.maxLife || 0.25)));
      } else {
        m.visible = false;
      }
    }
  }

  render(match, cosmetics, dt = 1 / 60) {
    if (this.cachedStadiumId !== cosmetics.stadium.id) {
      this.cachedStadiumId = cosmetics.stadium.id;
      this.paintPitchTexture(cosmetics.stadium);
      this.updateSkyTheme(cosmetics.stadium);
    }

    // Subtle broadcast camera pan + goal zoom + micro shake
    const isGoal = match.phase === PHASE_GOAL;
    const goalSide = match.lastGoal?.team === 'home' ? 1 : -1;
    const targetPos = isGoal
      ? new THREE.Vector3(goalSide * 10, 63, 100)
      : new THREE.Vector3(0, 69, 108);
    const targetLook = isGoal
      ? new THREE.Vector3(goalSide * 10, -1, -2)
      : this.baseLookAt;
    const rate = Math.min(1, dt * 4);
    this.camPos.lerp(targetPos, rate);
    this.camLook.lerp(targetLook, rate);

    const shakeX = match.screenShake > 0.2 ? Math.sin(match.elapsed * 68) * match.screenShake * 0.08 : 0;
    const shakeY = match.screenShake > 0.2 ? Math.cos(match.elapsed * 59) * match.screenShake * 0.08 : 0;
    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camLook);

    for (let i = 0; i < this.flagPennants.length; i++) {
      this.flagPennants[i].rotation.y = Math.sin(match.elapsed * 7 + i) * 0.35;
    }

    this.updateLedTexture(isGoal);
    this.updateBillowingNets(match.nets);
    this.updateCrowd(match);
    this.syncPlayers(match, cosmetics);
    this.updateBall(match.ball, cosmetics.ball);
    this.updateTacticalOverlays(match);
    this.updateFx(match);

    this.renderer.render(this.scene, this.camera);
  }
}
