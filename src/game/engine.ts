import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArcaneAudio } from './audio';
import { JoyConController } from './joycon';
import {
  buildEnemyMesh,
  buildGothicHall,
  buildPlayerWizard,
  buildProtegoShell,
  buildWizardWand,
  type EnemyMeshHandle,
  type HallHandle,
  type PlayerAvatarHandle,
  type WandHandle,
} from './models';
import {
  COMBO_DURATION_SEC,
  ENEMY_STATS,
  MANA_REGEN_PER_SEC,
  PLAYER_MAX_HP,
  PLAYER_MAX_MANA,
  PLAYER_Z,
  SHIELD_DRAIN_PER_SEC,
  SHIELD_MAX_ENERGY,
  SHIELD_REGEN_PER_SEC,
  SPELLS,
  SPELL_ORDER,
  TOTAL_WAVES,
  calculateHitDamage,
  calculateScoreGain,
  canCastSpell,
  clampDt,
  clampPlayerX,
  classifyWandGesture,
  computeAccuracy,
  evaluateShieldHit,
  getWaveConfig,
  loadBestScore,
  saveBestScore,
} from './rules';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  CameraMode,
  EnemyArchetype,
  EnemyState,
  GamePhase,
  GestureResult,
  HudSnapshot,
  MotionSource,
  Point2D,
  RunSummary,
  SpellId,
} from './types';

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  spellId: SpellId;
  damage: number;
  speed: number;
  radius: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  mesh: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface ActiveEnemy {
  state: EnemyState;
  handle: EnemyMeshHandle;
}

export interface GameEngineOptions {
  container: HTMLElement;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnd: (summary: RunSummary) => void;
  onToast?: (msg: string) => void;
  autostart?: boolean;
}

const MAX_PARTICLES = 180;
const MAX_PROJECTILES = 36;
const PODIUM_Y = 0.22;

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ArcaneGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (s: HudSnapshot) => void;
  private onRunEnd: (summary: RunSummary) => void;
  private onToast?: (msg: string) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private hall: HallHandle;
  private playerAvatar: PlayerAvatarHandle;
  private fpWandPivot: THREE.Group;
  private fpWand: WandHandle;
  private fpShield: ReturnType<typeof buildProtegoShell>;
  private audio = new ArcaneAudio();
  public joycon: JoyConController;

  // Dynamic gameplay pools
  private enemies: ActiveEnemy[] = [];
  private nextEnemyId = 1;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;

  // Pre-allocated zero-GC scratch objects
  private _dummy = new THREE.Object3D();
  private _vecA = new THREE.Vector3();
  private _vecB = new THREE.Vector3();
  private _vecC = new THREE.Vector3();
  private _color = new THREE.Color();
  private _ndc = new THREE.Vector2();
  private _raycaster = new THREE.Raycaster();
  private _aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 6);

  // State machine
  private phase: GamePhase = 'title';
  private cameraMode: CameraMode = 'first';
  private motionSource: MotionSource = 'pointer';
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private simTime = 0;
  private worldTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private hudEmitAccum = 0;
  private waveClearDelay = 0;

  // Player state
  private playerX = 0;
  private playerVx = 0;
  private hp = PLAYER_MAX_HP;
  private ghostHp = PLAYER_MAX_HP;
  private mana = PLAYER_MAX_MANA;
  private shieldActive = false;
  private shieldHeld = false;
  private shieldElapsed = 0;
  private shieldEnergy = SHIELD_MAX_ENERGY;
  private parryFlashTimer = 0;
  private wandRecoil = 0;
  private selectedSpell: SpellId = 'stupefy';
  private spellCooldowns: Record<SpellId, number> = {
    stupefy: 0,
    expelliarmus: 0,
    incendio: 0,
    glacius: 0,
  };

  // Run stats
  private wave = 1;
  private score = 0;
  private bestScore = loadBestScore();
  private combo = 0;
  private comboTimer = 0;
  private parryCount = 0;
  private castsCount = 0;
  private hitsCount = 0;
  private damageTaken = 0;
  private elapsedTime = 0;
  private lastGesture = '';
  private lastSpellFlash = '';
  private bannerText = '';
  private bannerTimer = 0;
  private endBeatTimer = 0;
  private pendingOutcome: 'victory' | 'defeat' | null = null;

  // Input state
  private keys = new Set<string>();
  private pointerX = 0; // -1..1
  private pointerY = 0.08; // -1..1
  private smoothedAimX = 0;
  private smoothedAimY = 0.08;
  private pointerDown = false;
  private dragStroke: Point2D[] = [];
  private dragStartTime = 0;
  private cameraBlend = 0; // 0 = first-person, 1 = third-person
  private resizeObserver: ResizeObserver;
  private canvasRect: DOMRect;

  // Aim reticle 3D debug/feedback anchor
  private wandTipWorld = new THREE.Vector3(0, 1.8, 5);
  private aimWorld = new THREE.Vector3(0, 1.8, -6);

  // Trail line for wand gestures (visible in 3D world!)
  private trailLine: THREE.Line;
  private trailPositions: Float32Array;
  private trailCount = 0;

  constructor(options: GameEngineOptions) {
    this.container = options.container;
    this.onHudUpdate = options.onHudUpdate;
    this.onRunEnd = options.onRunEnd;
    this.onToast = options.onToast;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.container.appendChild(this.renderer.domElement);
    this.canvasRect = this.renderer.domElement.getBoundingClientRect();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1120);
    this.scene.fog = new THREE.FogExp2(0x0e1426, 0.022);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 95);
    this.camera.position.set(0, 3.2, 11.4);

    // Studio RoomEnvironment IBL for realistic brass & stone reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Lighting rig: dramatic warm torchlight key + cool moonlit hemisphere fill
    const hemi = new THREE.HemisphereLight(0x5274bd, 0x22160f, 0.62);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffd79e, 1.95);
    keyLight.position.set(8, 16, 10);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 18;
      keyLight.shadow.camera.bottom = -18;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6ea8ff, 1.15);
    rimLight.position.set(-7, 11, -16);
    this.scene.add(rimLight);

    const torchLeft = new THREE.PointLight(0xff9830, 22, 26, 1.4);
    torchLeft.position.set(-8.6, 3.6, 1);
    const torchRight = new THREE.PointLight(0xff9830, 22, 26, 1.4);
    torchRight.position.set(8.6, 3.6, 1);
    this.scene.add(torchLeft, torchRight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.hall = buildGothicHall(this.textures);
    this.scene.add(this.hall.group);

    // 3rd-person player avatar grounded on podium surface
    this.playerAvatar = buildPlayerWizard(this.textures);
    this.playerAvatar.group.position.set(0, PODIUM_Y, PLAYER_Z);
    this.scene.add(this.playerAvatar.group);

    // 1st-person wand mounted under camera space
    this.fpWandPivot = new THREE.Group();
    this.fpWand = buildWizardWand();
    this.fpWand.group.position.set(0.38, -0.32, -0.58);
    this.fpWand.group.scale.setScalar(1.0);
    this.fpWandPivot.add(this.fpWand.group);

    this.fpShield = buildProtegoShell();
    this.fpShield.ring.position.set(0, -0.02, -1.65);
    this.fpShield.ring.scale.setScalar(0.85);
    this.fpShield.dome.position.set(0, 0, -1.8);
    this.fpShield.dome.scale.setScalar(0.9);
    this.fpWandPivot.add(this.fpShield.ring, this.fpShield.dome);
    this.camera.add(this.fpWandPivot);
    this.scene.add(this.camera);

    // Particle pool (InstancedMesh zero-GC soft glowing sparks)
    const partGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const partMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleMesh);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -99, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      this._dummy.position.set(0, -99, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, this._color.setHex(0xffffff));
    }

    // Projectile pool
    const coreGeo = new THREE.SphereGeometry(0.24, 10, 10);
    const haloGeo = new THREE.SphereGeometry(0.52, 10, 10);
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const grp = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      grp.add(core, halo);
      grp.visible = false;
      this.scene.add(grp);
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        spellId: 'stupefy',
        damage: 20,
        speed: 30,
        radius: 0.4,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        mesh: grp,
        coreMat,
        haloMat,
      });
    }

    // Floating 3D spell gesture ribbon trail
    this.trailPositions = new Float32Array(32 * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.85,
    });
    this.trailLine = new THREE.Line(trailGeo, trailMat);
    this.trailLine.frustumCulled = false;
    this.scene.add(this.trailLine);

    // Joy-Con WebHID controller
    this.joycon = new JoyConController({
      onGesture: (g) => this.handleMotionGesture(g),
      onCastPress: () => {
        if (this.phase === 'playing') this.castSpell(this.selectedSpell);
      },
      onShieldChange: (active) => this.setShieldHeld(active),
      onToggleCamera: () => this.toggleCameraMode(),
      onSelectSpell: (sp) => this.selectSpell(sp),
      onStateChange: (connected) => {
        this.motionSource = connected ? 'joycon' : 'pointer';
        this.emitHud();
      },
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();

    // Seed decorative ambient enemies on title screen so the hall looks alive!
    this.spawnTitleShowcase();

    if (options.autostart) {
      this.startGame();
    } else {
      document.body.dataset.state = 'title';
      this.emitHud();
    }

    this.lastTime = performance.now();
    this.loop();
  }

  private spawnTitleShowcase(): void {
    this.clearEnemies();
    this.spawnEnemy('duelist', -3.6, -6.2);
    this.spawnEnemy('duelist', 3.6, -6.6);
    this.spawnEnemy('gargoyle', 0, -10.5);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.pointerDown = false;
    this.shieldHeld = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.pointerDown = false;
      this.shieldHeld = false;
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.canvasRect = this.renderer.domElement.getBoundingClientRect();
  }

  private updatePointerFromClient(clientX: number, clientY: number): void {
    const rect = this.canvasRect.width > 0 ? this.canvasRect : this.renderer.domElement.getBoundingClientRect();
    this.canvasRect = rect;
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    this.pointerX = Math.max(-0.98, Math.min(0.98, nx));
    this.pointerY = Math.max(-0.85, Math.min(0.85, ny));
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.motionSource === 'joycon' && this.joycon.state.connected) return;
    this.updatePointerFromClient(e.clientX, e.clientY);

    if (this.pointerDown && this.phase === 'playing') {
      this.dragStroke.push({ x: this.pointerX, y: -this.pointerY });
      if (this.dragStroke.length > 28) this.dragStroke.shift();
      this.pushTrailPoint();
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    this.updatePointerFromClient(e.clientX, e.clientY);

    if (e.button === 2) {
      this.setShieldHeld(true);
      return;
    }

    this.pointerDown = true;
    this.dragStartTime = performance.now();
    this.dragStroke = [{ x: this.pointerX, y: -this.pointerY }];
    this.trailCount = 0;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.setShieldHeld(false);
      return;
    }
    if (!this.pointerDown) return;
    this.pointerDown = false;
    if (this.phase !== 'playing') return;

    const elapsed = performance.now() - this.dragStartTime;
    if (this.dragStroke.length >= 4 && elapsed > 90) {
      const gesture = classifyWandGesture(this.dragStroke, 0);
      if (gesture.gesture) {
        this.handleMotionGesture(gesture);
        this.dragStroke = [];
        return;
      }
    }

    // Crisp tap/click casts currently selected spell directly toward wand aim
    this.castSpell(this.selectedSpell);
    this.dragStroke = [];
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    this.audio.unlock();

    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      this.startGame();
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') {
      if ((this.phase === 'victory' || this.phase === 'defeat') && e.code === 'Enter') {
        this.startGame();
      }
      return;
    }

    this.keys.add(e.code);

    if (e.code === 'KeyV') this.toggleCameraMode();
    else if (e.code === 'KeyR') this.startGame();
    else if (e.code === 'KeyC') {
      this.joycon.recenter();
      this.pointerX = 0;
      this.pointerY = 0.08;
      this.onToast?.('Đã cân chỉnh tâm đũa phép.');
    } else if (e.code === 'Digit1') this.selectSpell('stupefy');
    else if (e.code === 'Digit2') this.selectSpell('expelliarmus');
    else if (e.code === 'Digit3') this.selectSpell('incendio');
    else if (e.code === 'Digit4') this.selectSpell('glacius');
    else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.setShieldHeld(true);
    } else if (e.code === 'Space' && !e.repeat) {
      this.castSpell(this.selectedSpell);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.setShieldHeld(false);
    }
  };

  private handleMotionGesture(result: GestureResult): void {
    if (this.phase !== 'playing') return;
    if (result.gesture === 'shield') {
      this.lastGesture = 'Vẩy lên → Protego';
      this.setShieldHeld(true);
      window.setTimeout(() => {
        if (!this.keys.has('KeyE') && !this.joycon.state.shieldHeld) {
          this.setShieldHeld(false);
        }
      }, 650);
      this.emitHud();
      return;
    }
    if (result.spellId) {
      this.selectedSpell = result.spellId;
      const spell = SPELLS[result.spellId];
      this.lastGesture = `${spell.gestureLabel} → ${spell.latin}`;
      this.castSpell(result.spellId);
    }
  }

  public startGame(): void {
    this.audio.unlock();
    this.clearEnemies();
    this.clearProjectiles();
    this.keys.clear();
    this.pointerDown = false;
    this.shieldHeld = false;
    this.shieldActive = false;
    this.shieldElapsed = 0;
    this.shieldEnergy = SHIELD_MAX_ENERGY;
    this.parryFlashTimer = 0;

    this.playerX = 0;
    this.playerVx = 0;
    this.hp = PLAYER_MAX_HP;
    this.ghostHp = PLAYER_MAX_HP;
    this.mana = PLAYER_MAX_MANA;
    this.selectedSpell = 'stupefy';
    this.spellCooldowns = { stupefy: 0, expelliarmus: 0, incendio: 0, glacius: 0 };

    this.wave = 1;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.parryCount = 0;
    this.castsCount = 0;
    this.hitsCount = 0;
    this.damageTaken = 0;
    this.elapsedTime = 0;
    this.lastGesture = '';
    this.lastSpellFlash = '';
    this.waveClearDelay = 0;
    this.pendingOutcome = null;
    this.endBeatTimer = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;

    this.spawnWave(1);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.shieldHeld = false;
    document.body.dataset.state = 'paused';
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTime = performance.now();
    document.body.dataset.state = 'playing';
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.keys.clear();
    this.shieldHeld = false;
    this.shieldActive = false;
    this.clearProjectiles();
    this.spawnTitleShowcase();
    document.body.dataset.state = 'title';
    this.emitHud();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'first' ? 'third' : 'first';
    this.onToast?.(
      this.cameraMode === 'first' ? 'Góc nhìn thứ nhất (Đũa phép)' : 'Góc nhìn thứ ba (Phù thủy)',
    );
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitHud();
  }

  public selectSpell(spell: SpellId): void {
    this.selectedSpell = spell;
    const col = new THREE.Color(SPELLS[spell].color);
    this.fpWand.tipMat.color.copy(col);
    this.playerAvatar.wand.tipMat.color.copy(col);
    this.emitHud();
  }

  public setShieldHeld(active: boolean): void {
    if (active && !this.shieldHeld && this.shieldEnergy > 12 && this.phase === 'playing') {
      this.shieldElapsed = 0;
      this.audio.playShieldRaise();
    }
    this.shieldHeld = active;
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  public async connectJoyCon(): Promise<{ ok: boolean; message: string }> {
    const res = await this.joycon.connect();
    if (res.ok) {
      this.motionSource = 'joycon';
      this.emitHud();
    }
    this.onToast?.(res.message);
    return res;
  }

  public async disconnectJoyCon(): Promise<void> {
    await this.joycon.disconnect();
    this.motionSource = 'pointer';
    this.emitHud();
  }

  public recenterWand(): void {
    this.joycon.recenter();
    this.pointerX = 0;
    this.pointerY = 0.08;
    this.onToast?.('Đã cân chỉnh lại tâm đũa.');
  }

  public triggerSpellCast(spell?: SpellId): void {
    if (this.phase === 'playing') {
      this.castSpell(spell ?? this.selectedSpell);
    }
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.handle.group);
    }
    this.enemies = [];
  }

  private clearProjectiles(): void {
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  private spawnWave(waveNum: number): void {
    const cfg = getWaveConfig(waveNum);
    this.bannerText = cfg.title;
    this.bannerTimer = 2.4;

    const slots: Array<{ archetype: EnemyArchetype }> = [];
    for (const group of cfg.enemies) {
      for (let i = 0; i < group.count; i++) {
        slots.push({ archetype: group.archetype });
      }
    }

    const total = slots.length;
    slots.forEach((slot, idx) => {
      const spread = total <= 1 ? 0 : (idx / (total - 1) - 0.5) * 11.4;
      const depth = slot.archetype === 'gargoyle' ? -10.4 : slot.archetype === 'wraith' ? -6.8 - (idx % 2) * 2.2 : -8.2 - (idx % 2) * 1.4;
      this.spawnEnemy(slot.archetype, spread, depth);
    });
  }

  private spawnEnemy(archetype: EnemyArchetype, x: number, z: number): void {
    const stats = ENEMY_STATS[archetype];
    const handle = buildEnemyMesh(archetype, this.textures);
    const y = archetype === 'wraith' ? PODIUM_Y + 0.3 : PODIUM_Y;
    handle.group.position.set(x, y, z);
    this.scene.add(handle.group);

    this.enemies.push({
      handle,
      state: {
        id: this.nextEnemyId++,
        archetype,
        hp: stats.hp,
        maxHp: stats.hp,
        shieldHp: stats.shieldHp,
        maxShieldHp: stats.shieldHp,
        slowTimer: 0,
        hitFlashTimer: 0,
        telegraphTimer: 0,
        telegraphDuration: stats.telegraphDuration,
        attackCooldown: 1.1 + Math.random() * 1.4,
        hasToken: false,
        state: 'strafe',
        koTimer: 0,
        x,
        y,
        z,
        vx: (Math.random() > 0.5 ? 1 : -1) * stats.speed * 0.7,
        vz: 0,
        phaseOffset: Math.random() * Math.PI * 2,
      },
    });
  }

  private getFreeProjectile(): Projectile | null {
    for (const p of this.projectiles) {
      if (!p.active) return p;
    }
    return null;
  }

  private spawnParticles(pos: THREE.Vector3, colorHex: string | number, count: number, speed = 6.5): void {
    const col = this._color.set(colorHex);
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.copy(pos);
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.8);
      p.vel.set(Math.cos(theta) * Math.cos(phi) * spd, Math.sin(phi) * spd + 1.4, Math.sin(theta) * Math.cos(phi) * spd);
      p.maxLife = 0.25 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.scale = 0.55 + Math.random() * 0.72;
      p.color.copy(col);
      spawned++;
    }
  }

  private castSpell(spellId: SpellId): void {
    const spell = SPELLS[spellId];
    if (!canCastSpell(this.mana, this.spellCooldowns[spellId], spell)) {
      return;
    }

    const proj = this.getFreeProjectile();
    if (!proj) return;

    this.mana = Math.max(0, this.mana - spell.manaCost);
    this.spellCooldowns[spellId] = spell.cooldown;
    this.wandRecoil = 1.0;
    this.castsCount++;
    this.lastSpellFlash = spell.latin;

    const tipObj = this.cameraMode === 'first' ? this.fpWand.tipAnchor : this.playerAvatar.wand.tipAnchor;
    tipObj.getWorldPosition(this.wandTipWorld);

    // Subtle soft aim assist toward closest alive enemy near aim ray for joyous wand feel!
    this._vecA.copy(this.aimWorld);
    let bestSnapDist = 2.4;
    for (const e of this.enemies) {
      if (e.state.state === 'ko') continue;
      const ey = e.state.y + (e.state.archetype === 'gargoyle' ? 1.35 : 1.55);
      const d = Math.hypot(e.state.x - this._vecA.x, ey - this._vecA.y);
      if (d < bestSnapDist) {
        bestSnapDist = d;
        this._vecA.set(e.state.x, ey, e.state.z);
      }
    }

    this._vecB.subVectors(this._vecA, this.wandTipWorld).normalize();
    proj.active = true;
    proj.fromPlayer = true;
    proj.spellId = spellId;
    proj.damage = spell.damage;
    proj.speed = spell.speed;
    proj.radius = spell.radius;
    proj.life = 2.4;
    proj.pos.copy(this.wandTipWorld);
    proj.vel.copy(this._vecB).multiplyScalar(spell.speed);
    proj.coreMat.color.set(spell.coreColor);
    proj.haloMat.color.set(spell.color);
    proj.mesh.scale.setScalar(spellId === 'incendio' ? 1.45 : spellId === 'expelliarmus' ? 1.15 : 0.95);
    proj.mesh.position.copy(proj.pos);
    proj.mesh.visible = true;

    // Wand muzzle flash color
    this.fpWand.tipMat.color.set(spell.color);
    this.playerAvatar.wand.tipMat.color.set(spell.color);
    this.spawnParticles(this.wandTipWorld, spell.color, 7, 3.8);
    this.audio.playSpellCast(spellId);
    this.trauma = Math.min(1, this.trauma + (spellId === 'incendio' ? 0.24 : 0.1));
    this.emitHud();
  }

  private pushTrailPoint(): void {
    const worldPt = this._vecC;
    worldPt.copy(this.aimWorld).lerp(this.camera.position, 0.72);
    if (this.trailCount < 32) {
      this.trailPositions[this.trailCount * 3] = worldPt.x;
      this.trailPositions[this.trailCount * 3 + 1] = worldPt.y;
      this.trailPositions[this.trailCount * 3 + 2] = worldPt.z;
      this.trailCount++;
    } else {
      this.trailPositions.copyWithin(0, 3);
      this.trailPositions[31 * 3] = worldPt.x;
      this.trailPositions[31 * 3 + 1] = worldPt.y;
      this.trailPositions[31 * 3 + 2] = worldPt.z;
    }
    this.trailLine.geometry.setDrawRange(0, this.trailCount);
    this.trailLine.geometry.attributes.position.needsUpdate = true;
  }

  private loop = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clampDt(rawDt);

    this.stepFrame(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private scheduleAfterDraw(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(this.loop, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(this.loop, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepFrame(dt: number): void {
    this.worldTime += dt;
    this.hall.update(this.worldTime);

    // Decay trauma shake and wand recoil even during hitstop
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.wandRecoil = Math.max(0, this.wandRecoil - dt * 6.5);
    this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt * 2.8);

    // Update particles visually every frame
    this.updateParticles(dt);

    // Handle title screen live world tour camera
    if (this.phase === 'title') {
      const t = this.worldTime * 0.24;
      this.camera.position.set(Math.sin(t) * 4.4, 4.1 + Math.sin(t * 1.4) * 0.4, 12.2 + Math.cos(t) * 1.1);
      this.camera.lookAt(0, 2.8, -6.5);
      this.fpWandPivot.visible = false;
      this.playerAvatar.group.visible = true;
      this.playerAvatar.group.position.set(0, PODIUM_Y, 4.4);
      this.playerAvatar.armPivot.rotation.set(Math.sin(this.worldTime * 1.6) * 0.12, Math.cos(this.worldTime) * 0.15, 0);
      this.playerAvatar.setShieldVisual(false, 0);
      for (const e of this.enemies) {
        e.handle.bodyGroup.position.y = Math.sin(this.worldTime * 1.8 + e.state.phaseOffset) * 0.16;
        e.handle.hpBarGroup.visible = false;
      }
      this.trailLine.visible = false;
      return;
    }

    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeat') {
      this.updateCameraRig(dt);
      return;
    }

    // Handle defeat/victory brief final beat
    if (this.pendingOutcome) {
      this.endBeatTimer -= dt;
      this.updateCameraRig(dt);
      if (this.endBeatTimer <= 0) {
        this.finalizeRun(this.pendingOutcome);
      }
      return;
    }

    // Hitstop pauses gameplay simulation physics while rendering/particles keep humming
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraRig(dt);
      return;
    }

    this.simTime += dt;
    this.elapsedTime += dt;

    // Cooldowns, mana & ghost HP bar
    for (const key of SPELL_ORDER) {
      if (this.spellCooldowns[key] > 0) {
        this.spellCooldowns[key] = Math.max(0, this.spellCooldowns[key] - dt);
      }
    }
    this.mana = Math.min(PLAYER_MAX_MANA, this.mana + MANA_REGEN_PER_SEC * dt);
    this.ghostHp = THREE.MathUtils.damp(this.ghostHp, this.hp, 3.2, dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = '';
    }

    // Fade drag gesture trail gently when not drawing
    if (!this.pointerDown && this.trailCount > 0) {
      this.trailCount = Math.max(0, this.trailCount - 2);
      this.trailLine.geometry.setDrawRange(0, this.trailCount);
    }
    this.trailLine.visible = this.trailCount > 1;

    // Protego shield energy
    if (this.shieldHeld && this.shieldEnergy > 2) {
      this.shieldActive = true;
      this.shieldElapsed += dt;
      this.shieldEnergy = Math.max(0, this.shieldEnergy - SHIELD_DRAIN_PER_SEC * dt);
      if (this.shieldEnergy <= 0) this.shieldActive = false;
    } else {
      this.shieldActive = false;
      this.shieldElapsed = 0;
      this.shieldEnergy = Math.min(SHIELD_MAX_ENERGY, this.shieldEnergy + SHIELD_REGEN_PER_SEC * dt);
    }

    // Player lateral movement along raised dueling podium
    let moveInput = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveInput -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveInput += 1;
    if (this.joycon.state.connected && Math.abs(this.joycon.state.strafeX) > 0.1) {
      moveInput = this.joycon.state.strafeX;
    }

    const targetVx = moveInput * 7.8;
    this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, 11, dt);
    this.playerX = clampPlayerX(this.playerX + this.playerVx * dt);

    // Smooth aim tracking from Joy-Con or mouse
    const rawAimX = this.joycon.state.connected ? this.joycon.state.aimX : this.pointerX;
    const rawAimY = this.joycon.state.connected ? this.joycon.state.aimY : this.pointerY;
    this.smoothedAimX = THREE.MathUtils.damp(this.smoothedAimX, rawAimX, 16, dt);
    this.smoothedAimY = THREE.MathUtils.damp(this.smoothedAimY, rawAimY, 16, dt);

    this.updateCameraRig(dt);

    // Compute world aim point via ray-plane intersection
    this._ndc.set(this.smoothedAimX, this.smoothedAimY);
    this._raycaster.setFromCamera(this._ndc, this.camera);
    this._raycaster.ray.intersectPlane(this._aimPlane, this.aimWorld);
    this.aimWorld.y = Math.max(0.8, Math.min(6.4, this.aimWorld.y));

    // Update 3rd-person avatar and 1st-person wand visuals
    this.playerAvatar.group.position.set(this.playerX, PODIUM_Y, PLAYER_Z);
    this.playerAvatar.group.rotation.z = THREE.MathUtils.damp(
      this.playerAvatar.group.rotation.z,
      -this.playerVx * 0.025,
      10,
      dt,
    );
    this.playerAvatar.armPivot.rotation.set(
      this.smoothedAimY * 0.55 + this.wandRecoil * 0.35,
      -this.smoothedAimX * 0.65,
      0,
    );
    this.playerAvatar.setShieldVisual(this.shieldActive, this.parryFlashTimer);

    // 1st-person wand tracking + recoil kick
    this.fpWand.group.rotation.set(
      this.smoothedAimY * 0.42 + this.wandRecoil * 0.45,
      -this.smoothedAimX * 0.48,
      this.joycon.state.connected ? this.joycon.state.roll : -this.smoothedAimX * 0.14,
    );
    this.fpWand.group.position.set(
      0.38 + this.smoothedAimX * 0.24,
      -0.31 + this.smoothedAimY * 0.16,
      -0.58 + this.wandRecoil * 0.16,
    );
    const showFpShield = this.cameraMode === 'first' && (this.shieldActive || this.parryFlashTimer > 0.02);
    this.fpShield.domeMat.opacity = showFpShield
      ? this.parryFlashTimer > 0.02
        ? Math.min(0.45, this.parryFlashTimer * 0.45)
        : 0.16
      : 0;
    this.fpShield.ringMat.opacity = showFpShield
      ? this.parryFlashTimer > 0.02
        ? Math.min(0.8, this.parryFlashTimer * 0.8)
        : 0.45
      : 0;
    this.fpShield.ringMat.color.setHex(this.parryFlashTimer > 0.02 ? 0xfde68a : 0xbae6fd);
    this.fpShield.ring.rotation.z += dt * 1.4;

    // Update Enemies & Wave Progression
    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    // Check wave completion
    const aliveCount = this.enemies.filter((e) => e.state.state !== 'ko').length;
    if (aliveCount === 0 && this.enemies.length === 0) {
      if (this.wave >= TOTAL_WAVES) {
        this.audio.playVictory();
        this.pendingOutcome = 'victory';
        this.endBeatTimer = 0.55;
      } else {
        if (this.waveClearDelay <= 0) {
          this.audio.playWaveClear();
          this.bannerText = `Vượt qua Đợt ${this.wave}!`;
          this.bannerTimer = 1.6;
          this.waveClearDelay = 1.4;
          // Small breather heal between waves
          this.hp = Math.min(PLAYER_MAX_HP, this.hp + 18);
        } else {
          this.waveClearDelay -= dt;
          if (this.waveClearDelay <= 0) {
            this.wave++;
            this.spawnWave(this.wave);
          }
        }
      }
    }

    // Throttle React HUD updates to ~12Hz for smooth 60fps Canvas
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateCameraRig(dt: number): void {
    const targetBlend = this.cameraMode === 'third' ? 1 : 0;
    this.cameraBlend = THREE.MathUtils.damp(this.cameraBlend, targetBlend, 8, dt);

    // Camera visibility swap cleanly at midpoint
    this.fpWandPivot.visible = this.cameraBlend < 0.45 && this.phase !== 'title';
    this.playerAvatar.group.visible = this.cameraBlend >= 0.35 || this.phase === 'title';

    const fpX = this.playerX;
    const fpY = PODIUM_Y + 1.85;
    const fpZ = PLAYER_Z - 0.15;

    const tpX = this.playerX * 0.92;
    const tpY = PODIUM_Y + 3.4;
    const tpZ = PLAYER_Z + 5.1;

    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.42 * shake;
    const shakeY = (Math.random() - 0.5) * 0.34 * shake;

    const cx = THREE.MathUtils.lerp(fpX, tpX, this.cameraBlend) + shakeX;
    const cy = THREE.MathUtils.lerp(fpY, tpY, this.cameraBlend) + shakeY;
    const cz = THREE.MathUtils.lerp(fpZ, tpZ, this.cameraBlend);

    this.camera.position.set(cx, cy, cz);

    const lookX = this.playerX * 0.45 + this.smoothedAimX * 2.2;
    const lookY = 2.0 + this.smoothedAimY * 1.1;
    const lookZ = -7.2;
    this.camera.lookAt(lookX, lookY, lookZ);
  }

  private updateEnemies(dt: number): void {
    const cfg = getWaveConfig(this.wave);
    let activeTokens = this.enemies.filter((e) => e.state.hasToken && e.state.state !== 'ko').length;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const entry = this.enemies[i];
      const s = entry.state;
      const h = entry.handle;
      const stats = ENEMY_STATS[s.archetype];

      if (s.hitFlashTimer > 0) {
        s.hitFlashTimer -= dt;
        const flashing = s.hitFlashTimer > 0;
        for (let m = 0; m < h.flashMaterials.length; m++) {
          h.flashMaterials[m].emissive.setHex(flashing ? 0xffffff : h.origColors[m]);
          h.flashMaterials[m].emissiveIntensity = flashing ? 1.8 : 0.4;
        }
      }

      if (s.state === 'ko') {
        s.koTimer -= dt;
        h.bodyGroup.rotation.x += dt * 2.8;
        h.group.position.y -= dt * 1.4;
        h.hpBarGroup.visible = false;
        h.telegraphMat.opacity = 0;
        if (s.koTimer <= 0) {
          this.scene.remove(h.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const slowFactor = s.slowTimer > 0 ? 0.45 : 1.0;
      if (s.slowTimer > 0) s.slowTimer -= dt;

      // Movement policy unique to each archetype
      if (s.archetype === 'duelist') {
        // Lateral strafer on back dueling edge
        s.x += s.vx * cfg.enemySpeedMultiplier * slowFactor * dt;
        if (Math.abs(s.x) > 6.8) {
          s.vx = -Math.sign(s.x) * Math.abs(s.vx);
          s.x = Math.sign(s.x) * 6.8;
        }
        h.bodyGroup.position.y = Math.abs(Math.sin(this.simTime * 3.5 + s.phaseOffset)) * 0.08;
      } else if (s.archetype === 'wraith') {
        // Hovering flanker sweeping in figure-8 waves
        s.x += Math.sin(this.simTime * 1.8 + s.phaseOffset) * stats.speed * cfg.enemySpeedMultiplier * slowFactor * dt;
        s.x = Math.max(-7.2, Math.min(7.2, s.x));
        s.z = Math.min(-2.8, Math.max(-10.5, s.z + Math.cos(this.simTime * 0.9 + s.phaseOffset) * 1.1 * slowFactor * dt));
        h.bodyGroup.position.y = 0.45 + Math.sin(this.simTime * 3.1 + s.phaseOffset) * 0.35;
      } else {
        // Gargoyle slowly advances down center line while crystal shield floats
        s.x = THREE.MathUtils.damp(s.x, this.playerX * 0.45, 0.7 * slowFactor, dt);
        if (s.z < -4.2) {
          s.z += stats.speed * 0.42 * cfg.enemySpeedMultiplier * slowFactor * dt;
        }
        h.bodyGroup.position.y = Math.sin(this.simTime * 1.4 + s.phaseOffset) * 0.12;
        if (h.shieldGroup) {
          h.shieldGroup.visible = s.shieldHp > 0;
          h.shieldGroup.rotation.y += dt * 1.5;
        }
      }

      // Face player slightly
      h.group.position.set(s.x, s.y, s.z);
      const faceAngle = Math.atan2(this.playerX - s.x, PLAYER_Z - s.z);
      h.group.rotation.y = faceAngle;

      // Overhead HP bar facing camera
      h.hpBarGroup.visible = true;
      h.hpBarGroup.lookAt(this.camera.position);
      const hpRatio = Math.max(0.001, s.hp / s.maxHp);
      h.hpBarFill.scale.x = hpRatio;
      h.hpBarFill.position.x = -(1 - hpRatio) * 0.535;

      // Attack token & windup telegraph state machine
      if (s.state === 'strafe') {
        s.attackCooldown -= dt * cfg.castRateMultiplier * slowFactor;
        h.telegraphMat.opacity = 0;
        if (s.attackCooldown <= 0 && activeTokens < cfg.attackTokenLimit) {
          s.hasToken = true;
          activeTokens++;
          s.state = 'windup';
          s.telegraphTimer = stats.telegraphDuration;
          this.audio.playTelegraph();
        }
      } else if (s.state === 'windup') {
        s.telegraphTimer -= dt;
        const progress = 1 - Math.max(0, s.telegraphTimer / stats.telegraphDuration);
        h.telegraphMat.opacity = 0.25 + progress * 0.72;
        const ringScale = 1.65 - progress * 0.85;
        h.telegraphRing.scale.setScalar(ringScale);
        h.telegraphRing.rotation.z += dt * 5;
        if (s.telegraphTimer <= 0) {
          this.fireEnemyProjectile(s);
          s.hasToken = false;
          activeTokens = Math.max(0, activeTokens - 1);
          s.state = 'strafe';
          s.attackCooldown = stats.attackCooldown * (0.85 + Math.random() * 0.35);
          h.telegraphMat.opacity = 0;
        }
      }
    }
  }

  private fireEnemyProjectile(s: EnemyState): void {
    const proj = this.getFreeProjectile();
    if (!proj) return;
    const stats = ENEMY_STATS[s.archetype];
    const originY = s.y + (s.archetype === 'gargoyle' ? 1.45 : 1.55);

    this._vecA.set(s.x, originY, s.z + 0.6);
    this._vecB.set(this.playerX, PODIUM_Y + 1.45, PLAYER_Z).sub(this._vecA).normalize();

    proj.active = true;
    proj.fromPlayer = false;
    proj.spellId = s.archetype === 'wraith' ? 'glacius' : 'stupefy';
    proj.damage = stats.damage;
    proj.speed = stats.projectileSpeed;
    proj.radius = s.archetype === 'gargoyle' ? 0.56 : 0.4;
    proj.life = 3.6;
    proj.pos.copy(this._vecA);
    proj.vel.copy(this._vecB).multiplyScalar(stats.projectileSpeed);

    const col = s.archetype === 'wraith' ? 0x38bdf8 : s.archetype === 'gargoyle' ? 0xfbbf24 : 0xef4444;
    proj.coreMat.color.setHex(0xfff1f2);
    proj.haloMat.color.setHex(col);
    proj.mesh.scale.setScalar(s.archetype === 'gargoyle' ? 1.25 : 0.92);
    proj.mesh.position.copy(proj.pos);
    proj.mesh.visible = true;
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      if (p.fromPlayer) {
        // Check hit against alive enemies
        let hit = false;
        for (const e of this.enemies) {
          if (e.state.state === 'ko') continue;
          const stats = ENEMY_STATS[e.state.archetype];
          const ey = e.state.y + (e.state.archetype === 'gargoyle' ? 1.35 : 1.5);
          const dist = Math.hypot(p.pos.x - e.state.x, (p.pos.y - ey) * 0.72, p.pos.z - e.state.z);
          if (dist < stats.hitRadius + p.radius) {
            this.applyPlayerSpellHit(e, p.spellId, p.pos);
            hit = true;
            break;
          }
        }
        if (hit) {
          p.active = false;
          p.mesh.visible = false;
        }
      } else {
        // Enemy hex approaching player
        const dx = p.pos.x - this.playerX;
        const dz = p.pos.z - PLAYER_Z;
        if (Math.hypot(dx, dz) < 1.18 + p.radius && p.pos.z > PLAYER_Z - 1.35 && p.pos.z < PLAYER_Z + 1.2) {
          const evalRes = evaluateShieldHit(this.shieldActive, this.shieldElapsed, p.damage);
          if (evalRes.outcome === 'parry') {
            // Reflect spell back toward nearest enemy!
            p.fromPlayer = true;
            p.spellId = 'expelliarmus';
            p.speed = 32;
            p.damage = 44;
            this.parryCount++;
            this.combo++;
            this.comboTimer = COMBO_DURATION_SEC;
            this.score += calculateScoreGain(40, this.combo, true);
            this.parryFlashTimer = 1.0;
            this.hitstopTimer = 0.055;
            this.trauma = Math.min(1, this.trauma + 0.36);
            this.shieldEnergy = Math.max(0, this.shieldEnergy - evalRes.energyDrain);
            this.lastSpellFlash = 'Phản đòn Protego!';
            this.audio.playParry();
            this.spawnParticles(p.pos, 0xfde047, 18, 8.2);

            const target = this.enemies.find((en) => en.state.state !== 'ko');
            if (target) {
              this._vecA.set(target.state.x, target.state.y + 1.4, target.state.z).sub(p.pos).normalize();
              p.vel.copy(this._vecA).multiplyScalar(32);
            } else {
              p.vel.negate();
            }
            p.haloMat.color.setHex(0xfde047);
            this.emitHud();
          } else {
            p.active = false;
            p.mesh.visible = false;
            this.shieldEnergy = Math.max(0, this.shieldEnergy - evalRes.energyDrain);
            if (evalRes.outcome === 'block') {
              this.audio.playShieldRaise();
              this.spawnParticles(p.pos, 0x7dd3fc, 10, 5.2);
              this.trauma = Math.min(1, this.trauma + 0.14);
            } else {
              this.audio.playPlayerHurt();
              this.spawnParticles(p.pos, 0xef4444, 16, 6.4);
              this.trauma = Math.min(1, this.trauma + 0.45);
              this.combo = 0;
            }
            this.hp = Math.max(0, this.hp - evalRes.damageTaken);
            this.damageTaken += evalRes.damageTaken;
            if (this.hp <= 0) {
              this.audio.playDefeat();
              this.pendingOutcome = 'defeat';
              this.endBeatTimer = 0.65;
            }
            this.emitHud();
          }
        }
      }
    }
  }

  private applyPlayerSpellHit(primary: ActiveEnemy, spellId: SpellId, impactPos: THREE.Vector3): void {
    const spell = SPELLS[spellId];
    this.hitsCount++;
    this.combo++;
    this.comboTimer = COMBO_DURATION_SEC;

    const dealTo = (target: ActiveEnemy, isSplash = false) => {
      const s = target.state;
      if (s.state === 'ko') return;
      const stats = ENEMY_STATS[s.archetype];
      const modSpell = isSplash ? { ...spell, damage: Math.round(spell.damage * 0.6) } : spell;
      const res = calculateHitDamage(modSpell, s.hp, s.shieldHp);
      s.hp = res.newHp;
      s.shieldHp = res.newShieldHp;
      s.hitFlashTimer = 0.08;
      if (spell.slowDuration > 0) {
        s.slowTimer = Math.max(s.slowTimer, spell.slowDuration);
      }
      if (res.shieldBroken) {
        this.audio.playShieldBreak();
        this.spawnParticles(impactPos, 0x67e8f9, 22, 9);
        this.hitstopTimer = 0.06;
        this.lastSpellFlash = 'Vỡ khiên cổ tự!';
      }

      // Light knockback along Z
      if (s.z > -12.5) {
        s.z -= spell.knockback * 0.14;
      }

      if (s.hp <= 0) {
        s.state = 'ko';
        s.koTimer = 0.45;
        this.score += calculateScoreGain(stats.scoreValue, this.combo);
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          saveBestScore(this.bestScore);
        }
        this.audio.playEnemyKo();
        this.spawnParticles(new THREE.Vector3(s.x, s.y + 1.3, s.z), spell.color, 24, 8.6);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
        this.trauma = Math.min(1, this.trauma + 0.28);
      } else {
        this.score += calculateScoreGain(20, this.combo);
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
          saveBestScore(this.bestScore);
        }
      }
    };

    dealTo(primary, false);
    this.spawnParticles(impactPos, spell.color, spell.aoeRadius > 0 ? 22 : 12, spell.aoeRadius > 0 ? 8.5 : 5.8);
    this.audio.playHit(spell.aoeRadius > 0);
    if (spell.aoeRadius > 0) {
      this.trauma = Math.min(1, this.trauma + 0.3);
      for (const other of this.enemies) {
        if (other === primary || other.state.state === 'ko') continue;
        const d = Math.hypot(other.state.x - impactPos.x, other.state.z - impactPos.z);
        if (d <= spell.aoeRadius) {
          dealTo(other, true);
        }
      }
    }
    this.emitHud();
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -99, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vel.y -= 5.2 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this._dummy.scale.setScalar(p.scale * t);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private finalizeRun(outcome: 'victory' | 'defeat'): void {
    this.phase = outcome;
    document.body.dataset.state = 'gameover';
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }
    const remainingBossHp = this.enemies
      .filter((e) => e.state.state !== 'ko')
      .reduce((acc, e) => acc + e.state.hp + e.state.shieldHp, 0);

    this.onRunEnd({
      outcome,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      waveReached: this.wave,
      totalWaves: TOTAL_WAVES,
      elapsedTime: this.elapsedTime,
      parryCount: this.parryCount,
      damageTaken: Math.round(this.damageTaken),
      accuracy: computeAccuracy(this.hitsCount, this.castsCount),
      remainingBossHp: Math.round(remainingBossHp),
    });
    this.emitHud();
  }

  private emitHud(): void {
    const alive = this.enemies.filter((e) => e.state.state !== 'ko').length;
    const cfg = getWaveConfig(this.wave);
    this.onHudUpdate({
      phase: this.phase,
      cameraMode: this.cameraMode,
      hp: Math.round(this.hp),
      maxHp: PLAYER_MAX_HP,
      ghostHp: Math.round(this.ghostHp),
      mana: Math.round(this.mana),
      maxMana: PLAYER_MAX_MANA,
      shieldActive: this.shieldActive,
      shieldEnergy: Math.round(this.shieldEnergy),
      maxShieldEnergy: SHIELD_MAX_ENERGY,
      shieldParryReady: this.shieldActive && this.shieldElapsed <= 0.28,
      selectedSpell: this.selectedSpell,
      spellCooldowns: { ...this.spellCooldowns },
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      waveTitle: cfg.title,
      enemiesRemaining: alive,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      combo: this.combo,
      comboTimer: this.comboTimer,
      parryCount: this.parryCount,
      castsCount: this.castsCount,
      hitsCount: this.hitsCount,
      damageTaken: Math.round(this.damageTaken),
      elapsedTime: this.elapsedTime,
      motionSource: this.motionSource,
      joyconConnected: this.joycon.state.connected,
      joyconName: this.joycon.state.name,
      joyconBattery: this.joycon.state.battery,
      lastGesture: this.lastGesture,
      lastSpellFlash: this.lastSpellFlash,
      bannerText: this.bannerText,
      muted: this.audio.isMuted(),
      pointerX: this.smoothedAimX,
      pointerY: this.smoothedAimY,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    void this.joycon.disconnect();
    this.audio.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
