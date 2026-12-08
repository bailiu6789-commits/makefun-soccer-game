// FLOODLIGHT CUP 3D — Champions-League nocturnal Three.js 3D stadium, SpotLights, capsule athletes, instanced crowd & billowing nets.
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
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x060b16, 0.0036);

    this.camera = new THREE.PerspectiveCamera(35, STAGE.width / STAGE.height, 1, 500);
    this.baseCamPos = new THREE.Vector3(0, 70, 110);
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
    this.hemiLight = new THREE.HemisphereLight(0xbfe0ff, 0x0e3b1e, 0.68);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff8e8, 1.95);
    this.sunLight.position.set(-18, 72, 42);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -74;
    this.sunLight.shadow.camera.right = 74;
    this.sunLight.shadow.camera.top = 52;
    this.sunLight.shadow.camera.bottom = -52;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 190;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Real stadium SpotLights creating warm dramatic pools across the nocturnal pitch
    this.spotLeft = new THREE.SpotLight(0xfff3cc, 140, 190, Math.PI / 3.2, 0.65, 1.1);
    this.spotLeft.position.set(-48, 42, -32);
    this.spotLeft.target.position.set(-18, 0, 2);
    this.scene.add(this.spotLeft, this.spotLeft.target);

    this.spotRight = new THREE.SpotLight(0xfff3cc, 140, 190, Math.PI / 3.2, 0.65, 1.1);
    this.spotRight.position.set(48, 42, -32);
    this.spotRight.target.position.set(18, 0, 2);
    this.scene.add(this.spotRight, this.spotRight.target);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.45);
    this.rimLight.position.set(35, 36, -45);
    this.scene.add(this.rimLight);
  }

  initSkyBackdrop() {
    this.skyTexCanvas = document.createElement('canvas');
    this.skyTexCanvas.width = 64;
    this.skyTexCanvas.height = 256;
    this.skyTexture = new THREE.CanvasTexture(this.skyTexCanvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.skyTexture;
  }

  updateSkyTheme(stadiumSkin) {
    const ctx = this.skyTexCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, stadiumSkin.skyTop);
    g.addColorStop(0.55, stadiumSkin.skyMid);
    g.addColorStop(1, '#040812');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    this.skyTexture.needsUpdate = true;

    const isSunset = stadiumSkin.id === 'sunset';
    const isFrost = stadiumSkin.id === 'frost';
    this.scene.fog.color.set(isSunset ? 0x1a0b16 : isFrost ? 0x051324 : 0x060b16);
    this.sunLight.color.set(isSunset ? 0xffcb7d : isFrost ? 0xd4f1ff : 0xfff7e0);
    this.spotLeft.color.set(isSunset ? 0xffb36b : isFrost ? 0xa5f3fc : 0xfff3cc);
    this.spotRight.color.set(isSunset ? 0xffb36b : isFrost ? 0xa5f3fc : 0xfff3cc);
    this.hemiLight.color.set(isSunset ? 0xfda4af : isFrost ? 0xbae6fd : 0x93c5fd);
  }

  initPitch() {
    const apronGeo = new THREE.PlaneGeometry(196, 136);
    this.apronMat = new THREE.MeshStandardMaterial({ color: 0x083319, roughness: 0.94 });
    const apron = new THREE.Mesh(apronGeo, this.apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.06;
    apron.receiveShadow = true;
    this.scene.add(apron);

    this.pitchCanvas = document.createElement('canvas');
    this.pitchCanvas.width = 2048;
    this.pitchCanvas.height = 1280;
    this.pitchTexture = new THREE.CanvasTexture(this.pitchCanvas);
    this.pitchTexture.colorSpace = THREE.SRGBColorSpace;
    this.pitchTexture.anisotropy = 8;

    const pitchGeo = new THREE.PlaneGeometry(FIELD_L + 4, FIELD_W + 4);
    const pitchMat = new THREE.MeshStandardMaterial({ map: this.pitchTexture, roughness: 0.88, metalness: 0.03 });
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

    // Rich deep nocturnal emerald mowed stripes
    const stripes = 14;
    const sw = pw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? stadiumSkin.turfA : stadiumSkin.turfB;
      ctx.fillRect(padX + i * sw, padY, sw + 1, ph);
    }

    // Subtle cross-cut checkerboard mowing sheen
    const bands = 6;
    for (let j = 0; j < bands; j += 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.028)';
      ctx.fillRect(padX, padY + (j * ph) / bands, pw, ph / bands);
    }

    // Wembley-style concentric center-circle mow sheen
    ctx.save();
    for (let r = 120; r <= 780; r += 110) {
      ctx.strokeStyle = 'rgba(255,255,255,0.032)';
      ctx.lineWidth = 42;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Warm golden floodlight pools baked softly onto the turf
    for (const [lx, ly] of [[W * 0.28, H * 0.45], [W * 0.72, H * 0.45], [W * 0.5, H * 0.52]]) {
      const pool = ctx.createRadialGradient(lx, ly, 40, lx, ly, 560);
      pool.addColorStop(0, 'rgba(255,246,195,0.11)');
      pool.addColorStop(0.6, 'rgba(255,246,195,0.03)');
      pool.addColorStop(1, 'rgba(255,246,195,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(padX, padY, pw, ph);
    }

    // Fine procedural grass grain
    const rng = createSeededRandom(3141);
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(padX + rng() * pw, padY + rng() * ph, 3, 2);
    }

    // Subtle cinema radial vignette so center pitch glows richly under floodlights
    const vig = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 1220);
    vig.addColorStop(0, 'rgba(255,255,255,0.04)');
    vig.addColorStop(0.72, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Goalmouth turf wear
    for (const gx of [padX + 46, W - padX - 46]) {
      const wear = ctx.createRadialGradient(gx, H / 2, 12, gx, H / 2, 110);
      wear.addColorStop(0, 'rgba(138,110,64,0.34)');
      wear.addColorStop(1, 'rgba(138,110,64,0)');
      ctx.fillStyle = wear;
      ctx.beginPath();
      ctx.ellipse(gx, H / 2, 65, 115, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Razor-sharp bright white chalk markings
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.lineWidth = 7.5;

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

    ctx.strokeRect(padX, (H - penH) / 2, penW, penH);
    ctx.strokeRect(padX, (H - boxH) / 2, boxW, boxH);
    ctx.beginPath(); ctx.arc(padX + spotOff, H / 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(padX + spotOff, H / 2, 138, -0.74, 0.74); ctx.stroke();

    ctx.strokeRect(W - padX - penW, (H - penH) / 2, penW, penH);
    ctx.strokeRect(W - padX - boxW, (H - boxH) / 2, boxW, boxH);
    ctx.beginPath(); ctx.arc(W - padX - spotOff, H / 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W - padX - spotOff, H / 2, 138, Math.PI - 0.74, Math.PI + 0.74); ctx.stroke();

    ctx.beginPath(); ctx.arc(padX, padY, 38, 0, Math.PI * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - padX, padY, 38, Math.PI * 0.5, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - padX, H - padY, 38, Math.PI, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(padX, H - padY, 38, Math.PI * 1.5, Math.PI * 2); ctx.stroke();

    this.pitchTexture.needsUpdate = true;
  }

  createGlowSpriteTexture(innerColor, outerColor) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.35, outerColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const bTex = new THREE.CanvasTexture(c);
    bTex.colorSpace = THREE.SRGBColorSpace;
    return bTex;
  }

  initStadiumArchitecture() {
    const tierMat = new THREE.MeshStandardMaterial({ color: 0x0d1626, roughness: 0.9 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x09101d, roughness: 0.5, metalness: 0.6 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x111c30, roughness: 0.6, metalness: 0.4 });
    const goldStripMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // North multi-tier grandstand in sleek dark charcoal-navy
    for (let t = 0; t < 5; t++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(124, 2.1, 3.6), tierMat);
      step.position.set(0, 1.05 + t * 2.05, -41.5 - t * 3.5);
      step.receiveShadow = true;
      this.scene.add(step);
    }
    const northBack = new THREE.Mesh(new THREE.BoxGeometry(126, 15, 1.5), steelMat);
    northBack.position.set(0, 8.5, -59.5);
    this.scene.add(northBack);

    const northRoof = new THREE.Mesh(new THREE.BoxGeometry(128, 0.85, 19), roofMat);
    northRoof.position.set(0, 17.8, -50);
    northRoof.rotation.x = 0.08;
    this.scene.add(northRoof);

    // Sleek glowing horizontal tier & roof fascia LED accent strips (Gold Home / Cyan Away!)
    const fasciaL = new THREE.Mesh(new THREE.BoxGeometry(62, 0.32, 0.3), goldStripMat);
    fasciaL.position.set(-31.5, 17.2, -40.5);
    const fasciaR = new THREE.Mesh(new THREE.BoxGeometry(62, 0.32, 0.3), cyanStripMat);
    fasciaR.position.set(31.5, 17.2, -40.5);
    const midL = new THREE.Mesh(new THREE.BoxGeometry(62, 0.22, 0.2), goldStripMat);
    midL.position.set(-31.5, 6.2, -48.3);
    const midR = new THREE.Mesh(new THREE.BoxGeometry(62, 0.22, 0.2), cyanStripMat);
    midR.position.set(31.5, 6.2, -48.3);
    this.scene.add(fasciaL, fasciaR, midL, midR);

    // West & East behind-goal stands with side glow strips
    for (const dir of [-1, 1]) {
      for (let t = 0; t < 4; t++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.0, 78), tierMat);
        step.position.set(dir * (62 + t * 3.4), 1.0 + t * 1.95, 0);
        step.receiveShadow = true;
        this.scene.add(step);
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 80), steelMat);
      wall.position.set(dir * 75.5, 6.5, 0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 76), dir === -1 ? goldStripMat : cyanStripMat);
      strip.position.set(dir * 60.2, 2.1, 0);
      this.scene.add(wall, strip);
    }

    // 2 Team Dugouts along far touchline
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.2 });
    for (const dx of [-18, 18]) {
      const shelter = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 2.2), glassMat);
      shelter.position.set(dx, 1.2, -38.0);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.28, 2.5), steelMat);
      frame.position.set(dx, 2.45, -38.0);
      this.scene.add(shelter, frame);
    }

    // Warm night-horizon stadium skyglow behind north roof canopy
    const horizonTex = this.createGlowSpriteTexture('rgba(255,214,130,0.34)', 'rgba(56,189,248,0.14)');
    const horizonMat = new THREE.SpriteMaterial({ map: horizonTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    for (const hx of [-34, 0, 34]) {
      const hg = new THREE.Sprite(horizonMat);
      hg.position.set(hx, 21, -60);
      hg.scale.set(56, 22, 1);
      this.scene.add(hg);
    }

    // 4 Visible Corner Floodlight Lamp Racks (positioned clearly below top HUD) + Star/Halo Glows
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfffff2 });
    const haloTex = this.createGlowSpriteTexture('rgba(255,252,220,0.96)', 'rgba(255,222,130,0.42)');
    const haloMat = new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });

    const towerCoords = [
      [-57, -38.5, 0, 0, 20.8],
      [57, -38.5, 0, 0, 20.8],
      [-61, 38, 0, 0, 22.0],
      [61, 38, 0, 0, 22.0],
    ];
    for (const [tx, tz, aimX, aimZ, th] of towerCoords) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, th, 10), steelMat);
      pole.position.set(tx, th * 0.5, tz);
      this.scene.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.6, 1.2), steelMat);
      head.position.set(tx, th + 0.5, tz);
      head.lookAt(aimX, 0, aimZ);
      this.scene.add(head);

      // Multi-bulb 4x2 bright LED lamp array
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const bulb = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.05), bulbMat);
          bulb.position.set(-2.45 + c * 1.63, -0.7 + r * 1.4, 0.68);
          head.add(bulb);
        }
      }

      const halo = new THREE.Sprite(haloMat);
      halo.position.set(tx, th + 0.6, tz);
      halo.scale.set(24, 24, 1);
      this.scene.add(halo);
    }
  }

  initLedBoards() {
    this.ledCanvas = document.createElement('canvas');
    this.ledCanvas.width = 1536;
    this.ledCanvas.height = 96;
    this.ledTexture = new THREE.CanvasTexture(this.ledCanvas);
    this.ledTexture.colorSpace = THREE.SRGBColorSpace;
    this.ledTexture.anisotropy = 8;
    this.ledMat = new THREE.MeshBasicMaterial({ map: this.ledTexture });

    // Crisp vertical front-facing PlaneGeometry facing the camera (zero text stretching!)
    const northBoard = new THREE.Mesh(new THREE.PlaneGeometry(108, 2.5), this.ledMat);
    northBoard.position.set(0, 1.35, -35.8);
    this.scene.add(northBoard);

    for (const dir of [-1, 1]) {
      const sb1 = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.0), this.ledMat);
      sb1.position.set(dir * 57.6, 1.05, -21);
      sb1.rotation.y = dir === -1 ? Math.PI / 2 : -Math.PI / 2;
      const sb2 = sb1.clone();
      sb2.position.z = 21;
      this.scene.add(sb1, sb2);
    }
    this.updateLedTexture(false);
  }

  updateLedTexture(isGoal) {
    if (this.lastLedGoal === isGoal) return;
    this.lastLedGoal = isGoal;
    const ctx = this.ledCanvas.getContext('2d');
    const segs = 6;
    const w = 1536 / segs;
    ctx.font = '900 38px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labels = ['FLOODLIGHT CUP', 'SOLARIS ARENA', 'NIGHT DERBY', 'PLAY CLEAN', 'FLOODLIGHT CUP', 'CUP SEMIFINAL'];
    for (let i = 0; i < segs; i++) {
      if (isGoal) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f59e0b';
        ctx.fillRect(i * w, 0, w, 96);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 5;
        ctx.strokeRect(i * w + 3, 3, w - 6, 90);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#0b1120';
        ctx.fillText('>>> GOAL!!! <<<', i * w + w * 0.5, 50);
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#070e1a' : '#0f1c30';
        ctx.fillRect(i * w, 0, w, 96);
        ctx.strokeStyle = i % 2 === 0 ? '#f5b700' : '#38bdf8';
        ctx.lineWidth = 4;
        ctx.strokeRect(i * w + 3, 3, w - 6, 90);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e2e8f0';
        ctx.fillText(labels[i], i * w + w * 0.5, 50);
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
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 5;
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
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.18 });
    const netTex = this.createNetTexture();
    const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false });
    this.goalBackNets = {};

    for (const side of ['left', 'right']) {
      const dir = side === 'left' ? -1 : 1;
      const gx = dir * (FIELD_L * 0.5);
      const group = new THREE.Group();

      const postGeo = new THREE.CylinderGeometry(0.3, 0.3, GOAL_H, 10);
      const p1 = new THREE.Mesh(postGeo, postMat);
      p1.position.set(gx, GOAL_H / 2, -GOAL_W / 2);
      p1.castShadow = true;
      const p2 = p1.clone();
      p2.position.z = GOAL_W / 2;

      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, GOAL_W + 0.5, 10), postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(gx, GOAL_H, 0);
      bar.castShadow = true;

      const backX = gx + dir * GOAL_D;
      const bp1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, GOAL_H, 8), postMat);
      bp1.position.set(backX, GOAL_H / 2, -GOAL_W / 2);
      const bp2 = bp1.clone();
      bp2.position.z = GOAL_W / 2;
      const bBar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, GOAL_W, 8), postMat);
      bBar.rotation.x = Math.PI / 2;
      bBar.position.set(backX, GOAL_H, 0);

      const backNetGeo = new THREE.PlaneGeometry(GOAL_W, GOAL_H, 12, 6);
      const backNet = new THREE.Mesh(backNetGeo, netMat);
      backNet.position.set(backX, GOAL_H / 2, 0);
      backNet.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      backNet.userData.baseZ = Float32Array.from(backNetGeo.attributes.position.array);
      this.goalBackNets[side] = { mesh: backNet, dir };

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
        const bulge = -ripple * 3.1 * falloff;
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

    // Tighter-packed atmospheric North tiers with upper-row depth darkening
    for (let t = 0; t < 5; t++) {
      const seats = 82;
      const shade = 1.0 - t * 0.11;
      for (let s = 0; s < seats; s++) {
        if (s % 18 === 9 || rng() < 0.06) continue;
        const frac = s / (seats - 1);
        this.crowdData.push({
          x: -58 + frac * 116 + (rng() - 0.5) * 0.45,
          y: 2.35 + t * 2.05,
          z: -41.5 - t * 3.5,
          side: frac < 0.5 ? 'home' : 'away',
          pick: rng(),
          shade,
          skin: skins[Math.floor(rng() * skins.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
    // West & East tiers
    for (const dir of [-1, 1]) {
      for (let t = 0; t < 4; t++) {
        const seats = 36;
        const shade = 1.0 - t * 0.11;
        for (let s = 0; s < seats; s++) {
          if (s % 10 === 5 || rng() < 0.08) continue;
          const frac = s / (seats - 1);
          this.crowdData.push({
            x: dir * (62 + t * 3.4),
            y: 2.25 + t * 1.95,
            z: -35 + frac * 70,
            side: dir === -1 ? 'home' : 'away',
            pick: rng(),
            shade,
            skin: skins[Math.floor(rng() * skins.length)],
            phase: rng() * Math.PI * 2,
          });
        }
      }
    }

    const count = this.crowdData.length;
    const torsoGeo = new THREE.CapsuleGeometry(0.38, 0.58, 4, 6);
    const headGeo = new THREE.SphereGeometry(0.34, 6, 6);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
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
      const col = f.pick < 0.46 ? club.crowdA : f.pick < 0.74 ? club.crowdB : '#94a3b8';
      this.tmpColor.set(col).multiplyScalar(f.shade);
      this.crowdTorsos.setColorAt(i, this.tmpColor);
      this.tmpColor.setHex(f.skin).multiplyScalar(f.shade);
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
    const amp = isGoal ? 1.4 : 0.22 + match.crowdExcitement * 0.5;
    for (let i = 0; i < this.crowdData.length; i++) {
      const f = this.crowdData[i];
      const cel = isGoal && (!match.lastGoal || match.lastGoal.team === f.side);
      const bob = Math.abs(Math.sin(match.elapsed * waveSpd + f.phase + f.x * 0.12)) * (cel ? amp : amp * 0.35);
      this.tmpDummy.position.set(f.x, f.y + bob, f.z);
      this.tmpDummy.scale.set(1, cel ? 1.15 : 1, 1);
      this.tmpDummy.updateMatrix();
      this.crowdTorsos.setMatrixAt(i, this.tmpDummy.matrix);

      this.tmpDummy.position.set(f.x, f.y + 0.92 + bob, f.z);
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
        ctx.moveTo(ox + 16, 0);
        ctx.lineTo(ox + 54, 0);
        ctx.lineTo(ox + 114, 128);
        ctx.lineTo(ox + 76, 128);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.font = '900 80px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#070d17';
    ctx.fillStyle = isKeeper ? '#0f172a' : (t.numberColor ?? '#ffffff');
    for (const cx of [64, 192]) {
      ctx.strokeText(String(num), cx, 54);
      ctx.fillText(String(num), cx, 54);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.jerseyTexCache.set(key, tex);
    return tex;
  }

  createAthleteMesh(p, kitSkin) {
    const group = new THREE.Group();
    const baseTeam = TEAMS[p.team];
    const ov = p.team === 'home' && kitSkin?.override ? kitSkin.override : null;
    const team = ov ? { ...baseTeam, ...ov } : baseTeam;
    const isKeeper = p.role === 'GK';

    const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.8 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: team.shorts, roughness: 0.78 });
    const sockMat = new THREE.MeshStandardMaterial({ color: team.socks ?? team.jersey, roughness: 0.7 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.45 });
    const jerseyTex = this.createJerseyTexture(baseTeam, p.num, isKeeper, ov);
    const torsoMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.58 });

    const body = new THREE.Group();
    group.add(body);

    // Smooth chunky CapsuleGeometry legs & cleats
    const makeLeg = (sx) => {
      const leg = new THREE.Group();
      leg.position.set(sx, 1.55, 0);
      const sock = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.92, 4, 8), sockMat);
      sock.position.y = -0.68;
      sock.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.82), bootMat);
      boot.position.set(0, -1.42, 0.16);
      boot.castShadow = true;
      leg.add(sock, boot);
      return leg;
    };
    const leftLeg = makeLeg(-0.44);
    const rightLeg = makeLeg(0.44);

    // Athletic shorts
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.82, 12), shortsMat);
    shorts.position.y = 1.72;
    shorts.castShadow = true;

    // Stylized chunky CapsuleGeometry torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.82, 0.95, 6, 14), torsoMat);
    torso.position.y = 2.92;
    torso.castShadow = true;

    // Smooth CapsuleGeometry arms with crisp jersey sleeve & cuff
    const sleeveMat = new THREE.MeshStandardMaterial({ color: isKeeper ? team.keeper : team.jersey, roughness: 0.6 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const makeArm = (sx) => {
      const arm = new THREE.Group();
      arm.position.set(sx, 3.48, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.46, 8), sleeveMat);
      sleeve.position.y = -0.18;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 8), cuffMat);
      cuff.position.y = -0.44;
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.88, 4, 8), skinMat);
      limb.position.y = -0.66;
      limb.castShadow = true;
      arm.add(sleeve, cuff, limb);
      if (isKeeper) {
        const glove = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.4 })
        );
        glove.position.y = -1.28;
        arm.add(glove);
      }
      return arm;
    };
    const leftArm = makeArm(-1.05);
    const rightArm = makeArm(1.05);

    // Crisp white jersey collar + expressive Head with back-tilted Hair Cap so face/forehead reads clearly
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.09, 6, 14), cuffMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 3.84;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 12), skinMat);
    head.position.y = 4.48;
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.74, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.43), hairMat);
    hair.position.set(0, 4.58, -0.08);
    hair.rotation.x = -0.24;

    // Subtle team-colored ground ring under boots so formations pop even at thumbnail scale
    const teamRing = new THREE.Mesh(
      new THREE.RingGeometry(1.12, 1.46, 20),
      new THREE.MeshBasicMaterial({
        color: p.team === 'home' ? 0xfbbf24 : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    teamRing.rotation.x = -Math.PI / 2;
    teamRing.position.y = 0.06;

    body.add(leftLeg, rightLeg, shorts, torso, collar, leftArm, rightArm, head, hair);
    group.add(teamRing);
    group.scale.setScalar(1.18);
    group.userData = { body, leftLeg, rightLeg, leftArm, rightArm };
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
      const swing = spd > 14 ? Math.sin(p.stridePhase) * 0.78 : 0;
      const kick = p.kickAnim > 0 ? Math.sin((p.kickAnim / 0.32) * Math.PI) * 1.2 : 0;

      if (p.role === 'GK' && p.diveTimer > 0) {
        ud.body.position.set(0, 1.55, 0);
        ud.body.rotation.set(0, 0, p.diveDirY * 1.38);
        ud.leftArm.rotation.x = -2.65;
        ud.rightArm.rotation.x = -2.65;
      } else if (p.tackleTimer > 0) {
        ud.body.position.set(0, 0.5, 0);
        ud.body.rotation.set(-0.95, 0, 0);
      } else {
        ud.body.position.set(0, 0, 0);
        ud.body.rotation.set(Math.min(0.24, spd * 0.0008), 0, 0);
        ud.leftLeg.rotation.x = swing;
        ud.rightLeg.rotation.x = -swing - kick;
        ud.leftArm.rotation.x = -swing * 0.8;
        ud.rightArm.rotation.x = swing * 0.8;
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
        if (i === 0) ctx.moveTo(px + Math.cos(a) * 18, py + Math.sin(a) * 18);
        else ctx.lineTo(px + Math.cos(a) * 18, py + Math.sin(a) * 18);
      }
      ctx.closePath();
      ctx.fill();
    }
    const bTex = new THREE.CanvasTexture(c);
    bTex.colorSpace = THREE.SRGBColorSpace;
    return bTex;
  }

  initBallAndTrail() {
    this.ballMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.14 });
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1.18, 20, 16), this.ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.32, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.52, depthWrite: false })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.05;
    this.scene.add(this.ballShadow);

    this.trailGeo = new THREE.BufferGeometry();
    this.trailPositions = new Float32Array(26 * 2 * 3);
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    const idx = [];
    for (let i = 0; i < 25; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.trailGeo.setIndex(idx);
    this.trailMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.scene.add(this.trailMesh);

    this.projLineGeo = new THREE.BufferGeometry();
    this.projLinePos = new Float32Array(26 * 3);
    this.projLineGeo.setAttribute('position', new THREE.BufferAttribute(this.projLinePos, 3));
    this.projLine = new THREE.Line(this.projLineGeo, new THREE.LineBasicMaterial({ color: 0x050a12, transparent: true, opacity: 0.65 }));
    this.scene.add(this.projLine);

    // Glowing orb nodes along lofted pass / rising shot 3D arc
    this.arcOrbs = [];
    const orbGeo = new THREE.SphereGeometry(0.42, 8, 8);
    this.arcOrbMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 6; i++) {
      const orb = new THREE.Mesh(orbGeo, this.arcOrbMat);
      orb.visible = false;
      this.scene.add(orb);
      this.arcOrbs.push(orb);
    }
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
    this.ballMesh.position.set(p.x, Math.max(1.18, p.y + 1.18), p.z);
    this.ballMesh.rotation.z = -ball.rollAngle;
    this.ballMesh.rotation.x = ball.rollAngle * 0.6;

    this.ballShadow.position.set(p.x, 0.05, p.z);
    const sc = Math.max(0.55, 1.05 - ball.z / 120);
    this.ballShadow.scale.set(sc, sc, 1);

    const n = Math.min(26, ball.trail.length);
    if (n < 2) {
      this.trailMesh.visible = false;
      this.projLine.visible = false;
      for (const orb of this.arcOrbs) orb.visible = false;
      return;
    }
    this.trailMesh.visible = true;
    this.projLine.visible = ball.trail.some((pt) => pt.z > 5);
    const isShot = ball.trail[n - 1].shot;
    const colHex = isShot
      ? (ballSkin.id === 'plasma' ? 0xa78bfa : ballSkin.id === 'comet' ? 0xfb7185 : 0xfde047)
      : (ballSkin.id === 'solar' ? 0xfde047 : 0x7dd3fc);
    this.trailMat.color.setHex(colHex);
    this.arcOrbMat.color.setHex(isShot ? 0xfef08a : 0xe0f2fe);

    for (let i = 0; i < n; i++) {
      const tp = worldTo3D(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
      const frac = i / (n - 1);
      const hw = (isShot ? 1.25 : 0.88) * frac;
      const y3 = Math.max(0.48, tp.y + 0.85);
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
    for (let k = 0; k < this.arcOrbs.length; k++) {
      const idx = Math.floor(((k + 1) / (this.arcOrbs.length + 1)) * (n - 1));
      const pt = ball.trail[idx];
      if (pt && n >= 6) {
        const tp = worldTo3D(pt.x, pt.y, pt.z);
        this.arcOrbs[k].visible = true;
        this.arcOrbs[k].position.set(tp.x, Math.max(0.55, tp.y + 0.85), tp.z);
        const s = 0.55 + (k / this.arcOrbs.length) * 0.75;
        this.arcOrbs[k].scale.setScalar(s);
      } else {
        this.arcOrbs[k].visible = false;
      }
    }
    this.trailGeo.setDrawRange(0, (n - 1) * 6);
    this.trailGeo.attributes.position.needsUpdate = true;
    this.projLineGeo.setDrawRange(0, n);
    this.projLineGeo.attributes.position.needsUpdate = true;
  }

  initTacticalOverlays() {
    this.activeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.35, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false })
    );
    this.activeRing.rotation.x = -Math.PI / 2;
    this.activeRing.position.y = 0.1;
    this.scene.add(this.activeRing);

    this.staminaArcMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false });
    this.staminaArc = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.05, 24, 1, 0, Math.PI), this.staminaArcMat);
    this.staminaArc.rotation.x = -Math.PI / 2;
    this.staminaArc.position.y = 0.11;
    this.scene.add(this.staminaArc);

    this.chargeArcMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false });
    this.chargeArc = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.75, 24, 1, 0, Math.PI), this.chargeArcMat);
    this.chargeArc.rotation.x = -Math.PI / 2;
    this.chargeArc.position.y = 0.12;
    this.scene.add(this.chargeArc);

    this.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
    );
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 0.1;
    this.scene.add(this.targetRing);

    this.pressRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.05, 24),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.pressRing.rotation.x = -Math.PI / 2;
    this.pressRing.position.y = 0.1;
    this.scene.add(this.pressRing);

    this.passLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 })
    );
    this.pressLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.78 })
    );
    this.flowLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.88 })
    );
    this.flowTriGeo = new THREE.BufferGeometry();
    this.flowTriPos = new Float32Array(9);
    this.flowTriGeo.setAttribute('position', new THREE.BufferAttribute(this.flowTriPos, 3));
    this.flowTriMesh = new THREE.Mesh(
      this.flowTriGeo,
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
    );
    this.flowTriMesh.visible = false;
    this.passDashes = [];
    const dashGeo = new THREE.PlaneGeometry(1.4, 0.42);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const dm = new THREE.Mesh(dashGeo, dashMat);
      dm.rotation.x = -Math.PI / 2;
      dm.visible = false;
      this.scene.add(dm);
      this.passDashes.push(dm);
    }
    this.scene.add(this.passLine, this.pressLine, this.flowLine, this.flowTriMesh);

    this.nameCanvas = document.createElement('canvas');
    this.nameCanvas.width = 192;
    this.nameCanvas.height = 48;
    this.nameTex = new THREE.CanvasTexture(this.nameCanvas);
    this.nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthTest: false }));
    this.nameSprite.scale.set(7.8, 1.95, 1);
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
    this.staminaArc.geometry = new THREE.RingGeometry(2.5, 3.05, 20, 1, 0, Math.PI * stamFrac);
    this.staminaArcMat.color.set(stamFrac > 0.5 ? 0x22c55e : stamFrac > 0.25 ? 0xf59e0b : 0xef4444);

    if (controlled.chargingShot && controlled.shotCharge > 0.03) {
      this.chargeArc.visible = true;
      this.chargeArc.position.set(cp.x, 0.12, cp.z);
      this.chargeArc.geometry.dispose();
      this.chargeArc.geometry = new THREE.RingGeometry(3.15, 3.75, 20, 1, Math.PI, Math.PI * controlled.shotCharge);
      this.chargeArcMat.color.set(controlled.shotCharge > 0.76 ? 0xef4444 : 0xf59e0b);
    } else {
      this.chargeArc.visible = false;
    }

    if (this.lastNameText !== controlled.name) {
      this.lastNameText = controlled.name;
      const ctx = this.nameCanvas.getContext('2d');
      ctx.clearRect(0, 0, 192, 48);
      ctx.fillStyle = 'rgba(7, 13, 24, 0.92)';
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
    this.nameSprite.position.set(cp.x, 7.1, cp.z);

    const target = match.phase === 'play' && match.passTargetId
      ? match.players.find((p) => p.id === match.passTargetId)
      : null;
    if (target) {
      const tp = worldTo3D(target.x, target.y, 0);
      this.targetRing.visible = true;
      this.targetRing.position.set(tp.x, 0.1, tp.z);
      this.passLine.visible = true;
      this.passLine.geometry.setFromPoints([new THREE.Vector3(cp.x, 0.22, cp.z), new THREE.Vector3(tp.x, 0.22, tp.z)]);
      const ang = Math.atan2(tp.z - cp.z, tp.x - cp.x);
      for (let i = 0; i < this.passDashes.length; i++) {
        const t = (i + 1) / (this.passDashes.length + 1);
        const dm = this.passDashes[i];
        dm.visible = true;
        dm.position.set(cp.x + (tp.x - cp.x) * t, 0.16, cp.z + (tp.z - cp.z) * t);
        dm.rotation.z = -ang;
      }
    } else {
      this.targetRing.visible = false;
      this.passLine.visible = false;
      for (const dm of this.passDashes) dm.visible = false;
    }

    const presser = match.phase === 'play' && match.pressingAllyId
      ? match.players.find((p) => p.id === match.pressingAllyId)
      : null;
    if (presser) {
      const pp = worldTo3D(presser.x, presser.y, 0);
      const bp = worldTo3D(match.ball.x, match.ball.y, 0);
      this.pressRing.visible = true;
      this.pressRing.position.set(pp.x, 0.1, pp.z);
      this.pressLine.visible = true;
      this.pressLine.geometry.setFromPoints([new THREE.Vector3(pp.x, 0.2, pp.z), new THREE.Vector3(bp.x, 0.2, bp.z)]);
    } else {
      this.pressRing.visible = false;
      this.pressLine.visible = false;
    }

    if (match.phase === 'play' && match.passHistory && match.passHistory.length >= 2) {
      this.flowLine.visible = true;
      const pts = match.passHistory.map((h) => {
        const p = worldTo3D(h.x, h.y, 0);
        return new THREE.Vector3(p.x, 0.18, p.z);
      });
      this.flowLine.geometry.setFromPoints(pts);
      if (pts.length >= 3) {
        const last3 = pts.slice(-3);
        for (let i = 0; i < 3; i++) {
          this.flowTriPos[i * 3 + 0] = last3[i].x;
          this.flowTriPos[i * 3 + 1] = 0.09;
          this.flowTriPos[i * 3 + 2] = last3[i].z;
        }
        this.flowTriGeo.attributes.position.needsUpdate = true;
        this.flowTriMesh.visible = true;
      } else {
        this.flowTriMesh.visible = false;
      }
    } else {
      this.flowLine.visible = false;
      this.flowTriMesh.visible = false;
    }
  }

  initFxPools() {
    const cGeo = new THREE.PlaneGeometry(1.35, 0.78);
    const cMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.confettiMesh = new THREE.InstancedMesh(cGeo, cMat, 90);
    this.confettiMesh.count = 0;
    this.scene.add(this.confettiMesh);

    // Bright golden 3D net-impact starburst ring + glow sprite on goals
    this.goalBurstRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.3, 32),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    this.goalBurstRing.visible = false;
    this.scene.add(this.goalBurstRing);

    this.goalBurstSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.createGlowSpriteTexture('rgba(255,255,235,1)', 'rgba(250,204,21,0.72)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    this.goalBurstSprite.visible = false;
    this.scene.add(this.goalBurstSprite);

    this.bootShockRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    this.bootShockRing.rotation.x = -Math.PI / 2;
    this.bootShockRing.visible = false;
    this.scene.add(this.bootShockRing);

    this.flareTex = this.createGlowSpriteTexture('rgba(255,255,255,1)', 'rgba(255,200,90,0.85)');
    this.flareSprites = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flareTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      sp.visible = false;
      this.scene.add(sp);
      this.flareSprites.push(sp);
    }

    // Sparkling white stadium camera flash sprites in the stands
    this.flashTex = this.createGlowSpriteTexture('rgba(255,255,255,1)', 'rgba(220,240,255,0.55)');
    this.flashSprites = [];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      sp.visible = false;
      this.scene.add(sp);
      this.flashSprites.push(sp);
    }

    this.shockRings = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.0, 28),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      this.shockRings.push(m);
    }
  }

  updateFx(match) {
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

    for (let i = 0; i < this.flareSprites.length; i++) {
      const sp = this.flareSprites[i];
      const f = match.flares?.[i];
      if (f) {
        const p = worldTo3D(f.x, f.y, 26);
        const pulse = 11 + Math.sin(match.elapsed * 9 + f.phase) * 2.4;
        sp.visible = true;
        sp.position.set(p.x, p.y + 3, p.z);
        sp.scale.set(pulse, pulse, 1);
        sp.material.color.set(f.color);
      } else {
        sp.visible = false;
      }
    }

    // Sparkling crowd camera flashes during goals & high excitement
    const showFlashes = match.phase === PHASE_GOAL || match.crowdExcitement > 0.55;
    const flashCount = match.phase === PHASE_GOAL ? 14 : 6;
    for (let i = 0; i < this.flashSprites.length; i++) {
      const sp = this.flashSprites[i];
      if (showFlashes && i < flashCount && this.crowdData.length > 0) {
        const idx = Math.floor((Math.sin(match.elapsed * 16.7 + i * 31.3) * 0.5 + 0.5) * this.crowdData.length);
        const fan = this.crowdData[idx % this.crowdData.length];
        sp.visible = true;
        sp.position.set(fan.x, fan.y + 1.8, fan.z);
        const s = 3.2 + (i % 3) * 1.4;
        sp.scale.set(s, s, 1);
      } else {
        sp.visible = false;
      }
    }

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

    if (match.phase === PHASE_GOAL) {
      const bp = worldTo3D(match.ball.x, match.ball.y, match.ball.z);
      const pulse = 1.0 + Math.sin(match.elapsed * 14) * 0.14;
      this.goalBurstRing.visible = true;
      this.goalBurstRing.position.set(bp.x, Math.max(1.8, bp.y + 1.18), bp.z);
      this.goalBurstRing.rotation.y = Math.PI / 2;
      this.goalBurstRing.scale.setScalar(pulse);
      this.goalBurstSprite.visible = true;
      this.goalBurstSprite.position.set(bp.x, Math.max(1.8, bp.y + 1.18), bp.z);
      this.goalBurstSprite.scale.set(11 * pulse, 11 * pulse, 1);

      const scorer = match.players.find((p) => p.name === match.lastGoal?.scorerName) ?? match.getControlledPlayer();
      if (scorer) {
        const sp = worldTo3D(scorer.x, scorer.y, 0);
        this.bootShockRing.visible = true;
        this.bootShockRing.position.set(sp.x, 0.16, sp.z);
        this.bootShockRing.scale.setScalar(1.0 + Math.sin(match.elapsed * 10) * 0.12);
      } else {
        this.bootShockRing.visible = false;
      }
    } else {
      this.goalBurstRing.visible = false;
      this.goalBurstSprite.visible = false;
      this.bootShockRing.visible = false;
    }
  }

  render(match, cosmetics, dt = 1 / 60) {
    if (this.cachedStadiumId !== cosmetics.stadium.id) {
      this.cachedStadiumId = cosmetics.stadium.id;
      this.paintPitchTexture(cosmetics.stadium);
      this.updateSkyTheme(cosmetics.stadium);
    }

    const isGoal = match.phase === PHASE_GOAL;
    const goalSide = match.lastGoal?.team === 'home' ? 1 : -1;
    const targetPos = isGoal
      ? new THREE.Vector3(goalSide * 6, 66, 104)
      : this.baseCamPos;
    const targetLook = isGoal
      ? new THREE.Vector3(goalSide * 5, -1, -2)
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
