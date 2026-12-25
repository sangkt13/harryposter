import * as THREE from 'three';
import type { EnemyArchetype } from './types';
import type { ProceduralTextureSet } from './textures';

export interface HallHandle {
  group: THREE.Group;
  candleFlames: THREE.InstancedMesh;
  candleBodies: THREE.InstancedMesh;
  candleBaseData: Array<{ x: number; y: number; z: number; phase: number; speed: number }>;
  brazierFlames: THREE.Mesh[];
  runeCircleMesh: THREE.Mesh;
  dustPoints: THREE.Points;
  update: (time: number) => void;
}

export interface WandHandle {
  group: THREE.Group;
  tipAnchor: THREE.Object3D;
  tipGlow: THREE.Mesh;
  tipMat: THREE.MeshBasicMaterial;
}

export interface PlayerAvatarHandle {
  group: THREE.Group;
  armPivot: THREE.Group;
  cloakSkirt: THREE.Mesh;
  wand: WandHandle;
  shieldDome: THREE.Mesh;
  shieldRing: THREE.Mesh;
  shieldMat: THREE.MeshBasicMaterial;
  shieldRingMat: THREE.MeshBasicMaterial;
  setShieldVisual: (active: boolean, parryFlash: number) => void;
}

export interface EnemyMeshHandle {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  telegraphRing: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshStandardMaterial;
  flashMaterials: THREE.MeshStandardMaterial[];
  shieldGroup?: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  origColors: number[];
}

export function buildWizardWand(): WandHandle {
  const group = new THREE.Group();

  const darkWood = new THREE.MeshStandardMaterial({
    color: 0x3a2315,
    roughness: 0.56,
    metalness: 0.08,
  });
  const handleWood = new THREE.MeshStandardMaterial({
    color: 0x24150d,
    roughness: 0.72,
    metalness: 0.04,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd9ad56,
    roughness: 0.24,
    metalness: 0.92,
  });

  // Pommel orb
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), brass);
  pommel.position.set(0, 0, 0.2);
  group.add(pommel);

  // Carved handle shaft (orient along -Z forward)
  const gripGeo = new THREE.CylinderGeometry(0.024, 0.031, 0.26, 10);
  gripGeo.rotateX(Math.PI / 2);
  const grip = new THREE.Mesh(gripGeo, handleWood);
  grip.position.set(0, 0, 0.06);
  group.add(grip);

  // Spiral grip rings
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027 - i * 0.001, 0.0055, 8, 16), brass);
    ring.position.set(0, 0, 0.14 - i * 0.055);
    group.add(ring);
  }

  // Main guard collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 10, 18), brass);
  collar.position.set(0, 0, -0.07);
  group.add(collar);

  // Tapered main wand shaft extending along -Z
  const shaftGeo = new THREE.CylinderGeometry(0.008, 0.021, 0.62, 10);
  shaftGeo.rotateX(Math.PI / 2);
  const shaft = new THREE.Mesh(shaftGeo, darkWood);
  shaft.position.set(0, 0, -0.38);
  group.add(shaft);

  // Upper ferrule accent
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 8, 14), brass);
  midRing.position.set(0, 0, -0.44);
  group.add(midRing);

  // Glowing tip crystal core
  const tipMat = new THREE.MeshBasicMaterial({
    color: 0xffd27d,
    transparent: true,
    opacity: 0.96,
  });
  const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), tipMat);
  tipGlow.position.set(0, 0, -0.7);
  group.add(tipGlow);

  const tipAnchor = new THREE.Object3D();
  tipAnchor.position.set(0, 0, -0.72);
  group.add(tipAnchor);

  return { group, tipAnchor, tipGlow, tipMat };
}

export function buildProtegoShell(): {
  dome: THREE.Mesh;
  ring: THREE.Mesh;
  domeMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
} {
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0,
    wireframe: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), domeMat);
  dome.renderOrder = 5;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.28, 40), ringMat);
  ring.renderOrder = 6;

  return { dome, ring, domeMat, ringMat };
}

export function buildPlayerWizard(textures: ProceduralTextureSet): PlayerAvatarHandle {
  const group = new THREE.Group();

  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x1e253b,
    roughness: 0.82,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x7e1d26,
    roughness: 0.68,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ae55,
    roughness: 0.28,
    metalness: 0.9,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xddb493,
    roughness: 0.62,
    metalness: 0.02,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0x141826,
    roughness: 0.86,
    metalness: 0.04,
  });

  // Contact shadow disc grounded at y=0.015
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.88, 24),
    new THREE.MeshBasicMaterial({
      map: textures.shadowDiscMap,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Lower flared robe skirt
  const cloakSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 1.12, 12), robeMat);
  cloakSkirt.position.y = 0.56;
  cloakSkirt.castShadow = true;
  group.add(cloakSkirt);

  // Upper torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.66, 10), robeMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  group.add(torso);

  // Shoulder mantle cape
  const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.49, 0.44, 12), trimMat);
  mantle.position.set(0, 1.54, 0.03);
  mantle.castShadow = true;
  group.add(mantle);

  // Gold robe clasp
  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), goldMat);
  clasp.position.set(0, 1.56, -0.26);
  group.add(clasp);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skinMat);
  head.position.set(0, 1.82, 0);
  head.castShadow = true;
  group.add(head);

  // Wizard hat brim + crooked cone
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.05, 18), hatMat);
  brim.position.set(0, 1.97, 0);
  brim.castShadow = true;
  group.add(brim);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.08, 14), trimMat);
  hatBand.position.set(0, 2.02, 0);
  group.add(hatBand);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.58, 12), hatMat);
  hatCone.position.set(0, 2.31, 0.04);
  hatCone.rotation.x = 0.16;
  hatCone.castShadow = true;
  group.add(hatCone);

  // Left arm (resting / balance)
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.58, 8), robeMat);
  leftArm.position.set(-0.37, 1.33, -0.05);
  leftArm.rotation.z = 0.34;
  group.add(leftArm);

  // Right casting arm pivot + wand
  const armPivot = new THREE.Group();
  armPivot.position.set(0.36, 1.46, -0.08);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 8), robeMat);
  rightSleeve.rotation.x = Math.PI / 2;
  rightSleeve.position.set(0, 0, -0.24);
  armPivot.add(rightSleeve);

  const wand = buildWizardWand();
  wand.group.position.set(0, 0, -0.5);
  wand.group.scale.setScalar(1.18);
  armPivot.add(wand.group);
  group.add(armPivot);

  const { dome: shieldDome, ring: shieldRing, domeMat: shieldMat, ringMat: shieldRingMat } = buildProtegoShell();
  shieldDome.position.set(0, 1.35, -0.35);
  shieldRing.position.set(0, 1.35, -1.1);
  group.add(shieldDome);
  group.add(shieldRing);

  return {
    group,
    armPivot,
    cloakSkirt,
    wand,
    shieldDome,
    shieldRing,
    shieldMat,
    shieldRingMat,
    setShieldVisual: (active: boolean, parryFlash: number) => {
      if (parryFlash > 0.02) {
        shieldMat.color.setHex(0xfde68a);
        shieldMat.opacity = Math.min(0.45, parryFlash * 0.45);
        shieldRingMat.color.setHex(0xfde68a);
        shieldRingMat.opacity = Math.min(0.55, parryFlash * 0.55);
        shieldDome.scale.setScalar(1.0 + parryFlash * 0.22);
        shieldRing.scale.setScalar(1.0 + parryFlash * 0.25);
      } else if (active) {
        shieldMat.color.setHex(0x38bdf8);
        shieldMat.opacity = 0.22;
        shieldRingMat.color.setHex(0x7dd3fc);
        shieldRingMat.opacity = 0.34;
        shieldDome.scale.setScalar(1.0);
        shieldRing.scale.setScalar(1.0);
      } else {
        shieldMat.opacity = 0;
        shieldRingMat.opacity = 0;
      }
    },
  };
}

export function buildEnemyMesh(archetype: EnemyArchetype, textures: ProceduralTextureSet): EnemyMeshHandle {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const origColors: number[] = [];

  const registerMat = (mat: THREE.MeshStandardMaterial) => {
    flashMaterials.push(mat);
    origColors.push(mat.emissive.getHex());
    return mat;
  };

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(archetype === 'gargoyle' ? 1.2 : 0.85, 20),
    new THREE.MeshBasicMaterial({
      map: textures.shadowDiscMap,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  let coreMat: THREE.MeshStandardMaterial;
  let shieldGroup: THREE.Group | undefined;

  if (archetype === 'duelist') {
    const robe = registerMat(
      new THREE.MeshStandardMaterial({ color: 0x1a1521, roughness: 0.85, metalness: 0.08 }),
    );
    const lining = registerMat(
      new THREE.MeshStandardMaterial({ color: 0x7a1c2d, roughness: 0.62, metalness: 0.1 }),
    );
    const silver = registerMat(
      new THREE.MeshStandardMaterial({ color: 0xaab4c4, roughness: 0.28, metalness: 0.88 }),
    );
    coreMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xff5a5f,
        emissive: 0xd62828,
        emissiveIntensity: 1.5,
        roughness: 0.25,
      }),
    );

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 1.15, 10), robe);
    skirt.position.y = 0.58;
    skirt.castShadow = true;
    bodyGroup.add(skirt);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.35, 0.72, 10), robe);
    torso.position.y = 1.38;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 8, 14), lining);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.72;
    bodyGroup.add(collar);

    const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), silver);
    pauldronL.position.set(-0.34, 1.66, 0);
    bodyGroup.add(pauldronL);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.34;
    bodyGroup.add(pauldronR);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), robe);
    head.position.y = 1.92;
    bodyGroup.add(head);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), coreMat);
    eyeL.position.set(-0.08, 1.94, 0.18);
    bodyGroup.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    bodyGroup.add(eyeR);

    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 14), robe);
    hatBrim.position.y = 2.08;
    bodyGroup.add(hatBrim);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 10), robe);
    hatCone.position.set(0, 2.38, -0.05);
    hatCone.rotation.x = -0.18;
    hatCone.castShadow = true;
    bodyGroup.add(hatCone);

    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.028, 0.72, 8),
      silver,
    );
    wand.rotation.x = Math.PI / 2;
    wand.position.set(0.4, 1.46, 0.42);
    bodyGroup.add(wand);

    const wandTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), coreMat);
    wandTip.position.set(0.4, 1.46, 0.78);
    bodyGroup.add(wandTip);
  } else if (archetype === 'wraith') {
    const shroud = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x162238,
        roughness: 0.85,
        metalness: 0.12,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const edge = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x486490,
        roughness: 0.55,
        metalness: 0.25,
      }),
    );
    coreMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      }),
    );

    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.55, 8), shroud);
    cowl.position.y = 1.65;
    cowl.castShadow = true;
    bodyGroup.add(cowl);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), shroud);
    hood.position.set(0, 2.25, 0.06);
    hood.scale.set(0.95, 1.15, 1.1);
    bodyGroup.add(hood);

    const soulCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), coreMat);
    soulCore.position.set(0, 1.75, 0.28);
    bodyGroup.add(soulCore);

    // Tattered cloak fins
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), edge);
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      fin.position.set(Math.cos(a) * 0.42, 0.92, Math.sin(a) * 0.42);
      fin.rotation.z = Math.PI + (i % 2 === 0 ? 0.22 : -0.22);
      bodyGroup.add(fin);
    }

    // Spectral wing arms
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.16), shroud);
    armL.position.set(-0.56, 1.85, 0.18);
    armL.rotation.set(0, -0.35, -0.38);
    bodyGroup.add(armL);
    const armR = armL.clone();
    armR.position.x = 0.56;
    armR.rotation.set(0, 0.35, 0.38);
    bodyGroup.add(armR);
  } else {
    // Gargoyle Stone Sentinel
    const granite = registerMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.78, metalness: 0.22 }),
    );
    const darkStone = registerMat(
      new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.65, metalness: 0.38 }),
    );
    const goldTrim = registerMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a548, roughness: 0.26, metalness: 0.9 }),
    );
    coreMat = registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
    );

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 0.65, 8), darkStone);
    base.position.y = 0.33;
    base.castShadow = true;
    bodyGroup.add(base);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.05, 0.82), granite);
    chest.position.y = 1.25;
    chest.castShadow = true;
    bodyGroup.add(chest);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    core.position.set(0, 1.28, 0.44);
    bodyGroup.add(core);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.58), darkStone);
    head.position.set(0, 2.04, 0.12);
    head.castShadow = true;
    bodyGroup.add(head);

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 6), goldTrim);
    hornL.position.set(-0.3, 2.42, 0);
    hornL.rotation.z = 0.38;
    bodyGroup.add(hornL);
    const hornR = hornL.clone();
    hornR.position.x = 0.3;
    hornR.rotation.z = -0.38;
    bodyGroup.add(hornR);

    // Swept stone wings
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.16), darkStone);
    wingL.position.set(-0.96, 1.62, -0.2);
    wingL.rotation.set(0, 0.38, 0.25);
    wingL.castShadow = true;
    bodyGroup.add(wingL);
    const wingR = wingL.clone();
    wingR.position.x = 0.96;
    wingR.rotation.set(0, -0.38, -0.25);
    bodyGroup.add(wingR);

    // Floating crystal shield plates (visible while shieldHp > 0)
    shieldGroup = new THREE.Group();
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), shieldMat);
      plate.scale.set(1, 1.4, 0.18);
      plate.position.set(Math.cos(a) * 1.18, 1.35, Math.sin(a) * 1.18);
      plate.rotation.y = -a + Math.PI / 2;
      shieldGroup.add(plate);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.35;
    shieldGroup.add(ring);
    group.add(shieldGroup);
  }

  // Windup telegraph ring (in front of enemy facing player)
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: archetype === 'wraith' ? 0x38bdf8 : archetype === 'gargoyle' ? 0xfbbf24 : 0xff4d4f,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const telegraphRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 24), telegraphMat);
  telegraphRing.position.set(0, archetype === 'gargoyle' ? 1.45 : 1.65, 0.92);
  group.add(telegraphRing);

  // Compact diegetic overhead HP bar
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, archetype === 'gargoyle' ? 3.05 : 2.9, 0);
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x0b0e18, side: THREE.DoubleSide }),
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.07, 0.065),
    new THREE.MeshBasicMaterial({
      color: archetype === 'gargoyle' ? 0xf59e0b : archetype === 'wraith' ? 0x38bdf8 : 0xef4444,
      side: THREE.DoubleSide,
    }),
  );
  fill.position.z = 0.01;
  hpBarGroup.add(bg);
  hpBarGroup.add(fill);
  group.add(hpBarGroup);

  return {
    group,
    bodyGroup,
    telegraphRing,
    telegraphMat,
    coreMat,
    flashMaterials,
    shieldGroup,
    hpBarFill: fill,
    hpBarGroup,
    origColors,
  };
}

export function buildGothicHall(textures: ProceduralTextureSet): HallHandle {
  const group = new THREE.Group();

  const stoneFloorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.06,
    roughnessMap: textures.stoneRough,
    roughness: 0.86,
    metalness: 0.08,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x3a4152,
    roughness: 0.78,
    metalness: 0.12,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x222736,
    roughness: 0.82,
    metalness: 0.15,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd5a44d,
    roughness: 0.28,
    metalness: 0.88,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.68,
    metalness: 0.05,
  });

  // 1. Wide stone floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 56), stoneFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Raised Wooden Dueling Podium running along the center
  const podium = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.22, 24), woodMat);
  podium.position.set(0, 0.11, -1);
  podium.receiveShadow = true;
  group.add(podium);

  // Brass border rails on podium edges (left/right/front/back)
  const sideRailGeo = new THREE.BoxGeometry(0.18, 0.28, 24.3);
  const railL = new THREE.Mesh(sideRailGeo, goldMat);
  railL.position.set(-8.82, 0.14, -1);
  const railR = railL.clone();
  railR.position.x = 8.82;
  group.add(railL, railR);

  // Etched brass rune circle decal on podium surface (polygonOffset avoids z-fighting)
  const runeCircleMat = new THREE.MeshBasicMaterial({
    map: textures.runeCircleMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const runeCircleMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), runeCircleMat);
  runeCircleMesh.rotation.x = -Math.PI / 2;
  runeCircleMesh.position.set(0, 0.245, -1.2);
  group.add(runeCircleMesh);

  // 3. Outer side walls + back wall
  const sideWallGeo = new THREE.BoxGeometry(1.4, 22, 54);
  const wallL = new THREE.Mesh(sideWallGeo, darkStoneMat);
  wallL.position.set(-14.5, 11, -4);
  const wallR = wallL.clone();
  wallR.position.x = 14.5;
  group.add(wallL, wallR);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, 22, 1.8), darkStoneMat);
  backWall.position.set(0, 11, -21);
  group.add(backWall);

  // 4. Stained glass windows along walls + massive rose/lancet window at back
  const glassMat = new THREE.MeshBasicMaterial({
    map: textures.stainedGlassMap,
    color: 0xaad4ff,
  });

  const zSlots = [-15, -6, 3, 12];
  for (const z of zSlots) {
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9.6), glassMat);
      win.position.set(side * 13.7, 9.4, z);
      win.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      group.add(win);

      // Stone window frame mullions
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 3.8), pillarMat);
      frameTop.position.set(side * 13.65, 14.3, z);
      group.add(frameTop);
      const frameBot = frameTop.clone();
      frameBot.position.y = 4.5;
      group.add(frameBot);
    }
  }

  // Grand focal stained-glass window behind the dueling arena (clear vista landmark!)
  const mainWindow = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 13.8), glassMat);
  mainWindow.position.set(0, 9.6, -19.95);
  group.add(mainWindow);

  // Grounded stone arch jamb columns connecting the arch down to the stone floor
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 12.0, 1.1), pillarMat);
  jambL.position.set(-5.1, 6.0, -19.8);
  const jambR = jambL.clone();
  jambR.position.x = 5.1;
  group.add(jambL, jambR);

  const mainArch = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.58, 8, 28, Math.PI), pillarMat);
  mainArch.position.set(0, 11.75, -19.8);
  group.add(mainArch);

  const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.2, 8, 24), goldMat);
  roseFrame.position.set(0, 12.2, -19.75);
  group.add(roseFrame);

  // Subtle moonlight halo behind the rose window
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.sparkGlowMap,
      color: 0x7cb4ff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  moonHalo.position.set(0, 11.8, -19.6);
  moonHalo.scale.set(12, 12, 1);
  group.add(moonHalo);

  // 5. Flanking Gothic Colonnade Pillars + Vaulted Ceiling Arches + House Banners
  const bannerRedMat = new THREE.MeshStandardMaterial({
    map: textures.bannerRedMap,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bannerGreenMat = new THREE.MeshStandardMaterial({
    map: textures.bannerGreenMap,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const pillarZPositions = [-17, -9.5, -2, 5.5, 13];
  const brazierFlames: THREE.Mesh[] = [];
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1c2028,
    roughness: 0.44,
    metalness: 0.85,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.92,
  });

  pillarZPositions.forEach((z, idx) => {
    for (const side of [-1, 1]) {
      const pGroup = new THREE.Group();
      pGroup.position.set(side * 10.6, 0, z);

      // Stepped base plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 1.75), darkStoneMat);
      plinth.position.y = 0.675;
      pGroup.add(plinth);

      // Main stone column shaft
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 14.5, 10), pillarMat);
      shaft.position.y = 8.4;
      shaft.castShadow = true;
      pGroup.add(shaft);

      // Carved capital ring
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.9, 1.68), darkStoneMat);
      cap.position.y = 15.6;
      pGroup.add(cap);

      // Gold accent band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.24, 10), goldMat);
      band.position.y = 14.8;
      pGroup.add(band);

      group.add(pGroup);

      // Hanging velvet house banners between mid pillars
      if (idx >= 1 && idx <= 3) {
        const banner = new THREE.Mesh(
          new THREE.PlaneGeometry(1.65, 4.8),
          (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? bannerRedMat : bannerGreenMat,
        );
        banner.position.set(side * 10.5, 10.2, z + 3.6);
        banner.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
        group.add(banner);
        const bannerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), goldMat);
        bannerRod.rotation.x = Math.PI / 2;
        bannerRod.position.set(side * 10.5, 12.6, z + 3.6);
        group.add(bannerRod);
      }

      // Grounded iron torch braziers beside arena pillars with soft warm halo sprites
      if (idx >= 0 && idx <= 3) {
        const bGroup = new THREE.Group();
        bGroup.position.set(side * 9.3, 0, z + 1.2);
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 1.45, 8), ironMat);
        stand.position.y = 0.725;
        bGroup.add(stand);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.2, 0.28, 10), ironMat);
        bowl.position.y = 1.5;
        bGroup.add(bowl);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 8), flameMat);
        flame.position.y = 1.92;
        bGroup.add(flame);
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: textures.sparkGlowMap,
            color: 0xffa63b,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        halo.position.y = 2.02;
        halo.scale.set(2.35, 2.35, 1);
        bGroup.add(halo);
        brazierFlames.push(flame);
        group.add(bGroup);
      }
    }

    // Overhead Gothic stone rib arch spanning the hall
    const arch = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.42, 8, 28, Math.PI), darkStoneMat);
    arch.position.set(0, 14.2, z);
    group.add(arch);
  });

  // High vaulted starlit ceiling dome strip
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 56),
    new THREE.MeshBasicMaterial({ color: 0x090c17, side: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 24.5, -4);
  group.add(ceiling);

  // 6. Enchanted Floating Candles (InstancedMesh for high perf & iconic Harry Potter look!)
  const candleCount = 56;
  const candleBodyGeo = new THREE.CylinderGeometry(0.06, 0.065, 0.62, 6);
  const candleBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead2,
    emissive: 0x4b3818,
    emissiveIntensity: 0.4,
    roughness: 0.7,
  });
  const candleBodies = new THREE.InstancedMesh(candleBodyGeo, candleBodyMat, candleCount);
  candleBodies.frustumCulled = false;

  const candleFlameGeo = new THREE.ConeGeometry(0.055, 0.19, 6);
  const candleFlameMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const candleFlames = new THREE.InstancedMesh(candleFlameGeo, candleFlameMat, candleCount);
  candleFlames.frustumCulled = false;

  const candleBaseData: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = [];
  for (let i = 0; i < candleCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (2.2 + ((i * 37) % 85) * 0.095);
    const y = 7.2 + ((i * 19) % 55) * 0.11;
    const z = -17 + ((i * 53) % 300) * 0.1;
    const phase = i * 1.13;
    const speed = 0.8 + (i % 5) * 0.18;
    candleBaseData.push({ x, y, z, phase, speed });
  }
  group.add(candleBodies, candleFlames);

  // 7. Ambient golden floating dust motes
  const dustCount = 120;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 20;
    dustPos[i * 3 + 1] = 1.2 + Math.random() * 14;
    dustPos[i * 3 + 2] = -18 + Math.random() * 30;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xf7d794,
    map: textures.sparkGlowMap,
    size: 0.26,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // Reusable scratch objects for zero-GC updates
  const _dummy = new THREE.Object3D();

  const update = (time: number) => {
    for (let i = 0; i < candleBaseData.length; i++) {
      const c = candleBaseData[i];
      const bobY = c.y + Math.sin(time * c.speed + c.phase) * 0.28;
      _dummy.position.set(c.x, bobY, c.z);
      _dummy.rotation.set(0, 0, Math.sin(time * 0.5 + c.phase) * 0.04);
      _dummy.scale.set(1, 0.85 + (i % 4) * 0.14, 1);
      _dummy.updateMatrix();
      candleBodies.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(c.x, bobY + 0.42, c.z);
      const flicker = 0.85 + Math.sin(time * 11 + c.phase * 3) * 0.2;
      _dummy.scale.set(1, flicker, 1);
      _dummy.updateMatrix();
      candleFlames.setMatrixAt(i, _dummy.matrix);
    }
    candleBodies.instanceMatrix.needsUpdate = true;
    candleFlames.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < brazierFlames.length; i++) {
      const f = brazierFlames[i];
      const s = 0.88 + Math.sin(time * 9 + i * 2.1) * 0.16;
      f.scale.set(0.95 + Math.cos(time * 7 + i) * 0.08, s, 0.95 + Math.sin(time * 8 + i) * 0.08);
    }

    runeCircleMesh.rotation.z = time * 0.04;
    dustPoints.rotation.y = time * 0.015;
  };

  // Run once immediately so initial frame places all candles cleanly
  update(0);

  return {
    group,
    candleFlames,
    candleBodies,
    candleBaseData,
    brazierFlames,
    runeCircleMesh,
    dustPoints,
    update,
  };
}
