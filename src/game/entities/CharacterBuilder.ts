import * as THREE from 'three';
import { mulberry32 } from '../core/random';
import { MaterialLibrary } from '../rendering/MaterialLibrary';

export type HairStyle =
  | 'short'
  | 'curly'
  | 'bun'
  | 'fade'
  | 'bald'
  | 'afro'
  | 'ponytail'
  | 'bob'
  | 'long';

export type ShirtStyle =
  | 'openTropical'
  | 'tee'
  | 'tank'
  | 'polo'
  | 'uniform'
  | 'jersey'
  | 'jacket';

export type BottomStyle = 'shorts' | 'pants' | 'skirt';
export type ShoeStyle = 'flipflops' | 'sneakers' | 'boots';
export type CharacterAccessory =
  | 'sunglasses'
  | 'cap'
  | 'chain'
  | 'backpack'
  | 'badge'
  | 'sunhat'
  | 'handbag'
  | 'headphones';

export type NpcDistrictBias = 'orla' | 'centro' | 'camelodromo' | 'vila' | 'porto' | 'morro';

export interface CharacterProportions {
  heightScale: number;
  shoulderScale: number;
  torsoWidth: number;
}

export interface CharacterConfig {
  id: string;
  displayName: string;
  role: 'protagonist' | 'morador' | 'comerciante' | 'motorista' | 'policial' | 'missao' | 'organizacao';
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  shirtStyle: ShirtStyle;
  shirtColor: string;
  shirtSecondary?: string;
  undershirtColor?: string;
  bottomStyle: BottomStyle;
  bottomColor: string;
  shoeStyle: ShoeStyle;
  shoeColor: string;
  accentColor?: string;
  accessories: CharacterAccessory[];
  proportions: CharacterProportions;
}

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  contactShadow: THREE.Mesh;
  phoneMesh?: THREE.Object3D;
  /** Secondary small meshes hidden automatically at medium NPC LOD to save draw calls. */
  detailParts: THREE.Object3D[];
  baseHipY: number;
  config: CharacterConfig;
}

export const CHARACTER_PRESETS: Record<CharacterConfig['role'], CharacterConfig> = {
  protagonist: {
    id: 'caio-chinelao',
    displayName: 'Caio "Chinelão"',
    role: 'protagonist',
    skinColor: '#c68657',
    hairColor: '#1f1916',
    hairStyle: 'curly',
    shirtStyle: 'openTropical',
    shirtColor: '#128f98',
    undershirtColor: '#fff8ec',
    bottomStyle: 'shorts',
    bottomColor: '#1f2b3d',
    shoeStyle: 'flipflops',
    shoeColor: '#fff6e5',
    accentColor: '#f5b841',
    accessories: ['sunglasses', 'chain'],
    proportions: { heightScale: 1.06, shoulderScale: 1.06, torsoWidth: 0.54 },
  },
  morador: {
    id: 'morador-base',
    displayName: 'Morador da Orla',
    role: 'morador',
    skinColor: '#b97a4f',
    hairColor: '#231b18',
    hairStyle: 'bun',
    shirtStyle: 'tank',
    shirtColor: '#f2c14e',
    bottomStyle: 'shorts',
    bottomColor: '#3b6ea5',
    shoeStyle: 'flipflops',
    shoeColor: '#e74c3c',
    accessories: ['sunglasses'],
    proportions: { heightScale: 0.98, shoulderScale: 0.94, torsoWidth: 0.46 },
  },
  comerciante: {
    id: 'comerciante-base',
    displayName: 'Comerciante',
    role: 'comerciante',
    skinColor: '#d49a70',
    hairColor: '#4c4643',
    hairStyle: 'bald',
    shirtStyle: 'polo',
    shirtColor: '#f4efe6',
    bottomStyle: 'pants',
    bottomColor: '#3a3f47',
    shoeStyle: 'sneakers',
    shoeColor: '#222428',
    accentColor: '#d64541',
    accessories: [],
    proportions: { heightScale: 0.97, shoulderScale: 1.08, torsoWidth: 0.58 },
  },
  motorista: {
    id: 'motorista-base',
    displayName: 'Motorista',
    role: 'motorista',
    skinColor: '#8f5a38',
    hairColor: '#181412',
    hairStyle: 'short',
    shirtStyle: 'tee',
    shirtColor: '#e67e22',
    bottomStyle: 'pants',
    bottomColor: '#2c3e50',
    shoeStyle: 'sneakers',
    shoeColor: '#ecf0f1',
    accentColor: '#1e8449',
    accessories: ['cap'],
    proportions: { heightScale: 1.0, shoulderScale: 1.04, torsoWidth: 0.54 },
  },
  policial: {
    id: 'policial-base',
    displayName: 'Guarda de Vice Rio City',
    role: 'policial',
    skinColor: '#a86d46',
    hairColor: '#191615',
    hairStyle: 'fade',
    shirtStyle: 'uniform',
    shirtColor: '#2a4d69',
    bottomStyle: 'pants',
    bottomColor: '#1b2f40',
    shoeStyle: 'boots',
    shoeColor: '#15171a',
    accentColor: '#f2c94c',
    accessories: ['cap', 'sunglasses', 'badge'],
    proportions: { heightScale: 1.05, shoulderScale: 1.08, torsoWidth: 0.56 },
  },
  missao: {
    id: 'contato-base',
    displayName: 'Contato Misterioso',
    role: 'missao',
    skinColor: '#75462c',
    hairColor: '#1b1615',
    hairStyle: 'fade',
    shirtStyle: 'openTropical',
    shirtColor: '#9b2c4e',
    undershirtColor: '#1d1b1a',
    bottomStyle: 'pants',
    bottomColor: '#efe7d8',
    shoeStyle: 'sneakers',
    shoeColor: '#f5b841',
    accentColor: '#f5b841',
    accessories: ['sunglasses', 'chain'],
    proportions: { heightScale: 1.04, shoulderScale: 1.02, torsoWidth: 0.5 },
  },
  organizacao: {
    id: 'faccao-base',
    displayName: 'Sindicato do Sinal',
    role: 'organizacao',
    skinColor: '#c28558',
    hairColor: '#1c1714',
    hairStyle: 'short',
    shirtStyle: 'tee',
    shirtColor: '#2d3142',
    bottomStyle: 'shorts',
    bottomColor: '#5c2c2c',
    shoeStyle: 'sneakers',
    shoeColor: '#111214',
    accentColor: '#e76f51',
    accessories: ['backpack', 'cap'],
    proportions: { heightScale: 1.02, shoulderScale: 1.05, torsoWidth: 0.53 },
  },
};

const patternedMatCache = new WeakMap<MaterialLibrary, Map<string, THREE.MeshStandardMaterial>>();

function getPatternedShirtMat(
  lib: MaterialLibrary,
  key: string,
  create: () => THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  let map = patternedMatCache.get(lib);
  if (!map) {
    map = new Map();
    patternedMatCache.set(lib, map);
  }
  const hit = map.get(key);
  if (hit) return hit;
  const mat = lib.trackMat(create());
  map.set(key, mat);
  return mat;
}

const SKIN_TONES = ['#e2b492', '#d49a70', '#c68657', '#a86b42', '#8a5332', '#683c24', '#4d2b18'];
const HAIR_COLORS = ['#181412', '#2b1f18', '#423025', '#5b432e', '#76706b', '#8d5b34', '#221b20'];
const SHIRT_COLORS = [
  '#e05a3e',
  '#f0b93b',
  '#1f8a70',
  '#2d6fa3',
  '#d84c6b',
  '#f4ede1',
  '#e47b2c',
  '#5d6c7c',
  '#3c7a47',
  '#7e4b8b',
  '#274463',
  '#c84232',
];
const JERSEY_PAIRS: [string, string, boolean][] = [
  ['#c92a2a', '#1b1d21', false],
  ['#1d1f23', '#f4f2ec', true],
  ['#0f6b47', '#8f2438', true],
  ['#f2c12e', '#176b3a', false],
  ['#1b5c9e', '#f5f5f5', true],
];
const BOTTOM_COLORS = ['#233245', '#2f343a', '#4a607a', '#b99f78', '#3c4d3f', '#5a3a31', '#e8dfd0', '#1f2329'];
const SHOE_COLORS = ['#f4efe6', '#23262b', '#c94332', '#2a5f8f', '#d49b35', '#4b3b30'];
const ACCENT_COLORS = ['#f2b72b', '#e05a3e', '#1c8a6e', '#2e6da4', '#d84c6b', '#f2e8d5'];

const NPC_NAMES = [
  'Tiago', 'Camila', 'Rafael', 'Juliana', 'Bruno', 'Larissa', 'Diego', 'Fernanda',
  'Matheus', 'Beatriz', 'Rodrigo', 'Patrícia', 'Vitor', 'Renata', 'Lucas', 'Aline',
  'Marcelo', 'Vanessa', 'André', 'Priscila', 'Gustavo', 'Tainá', 'Leandro', 'Carla',
  'Fábio', 'Simone', 'Renan', 'Mônica', 'Danilo', 'Bianca', 'Sérgio', 'Duda',
  'Cláudio', 'Érica', 'Márcio', 'Helena',
];

function pick<T>(arr: readonly T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)];
}

/** Deterministic, culturally varied Rio pedestrian generator biased by district. */
export function generateNpcConfig(index: number, districtBias: NpcDistrictBias): CharacterConfig {
  const rand = mulberry32(4100 + index * 197 + districtBias.charCodeAt(0) * 13);
  const name = NPC_NAMES[index % NPC_NAMES.length];
  const isFeminine = rand() > 0.48;

  const hairPool: HairStyle[] = isFeminine
    ? ['bun', 'ponytail', 'bob', 'long', 'curly', 'afro']
    : ['short', 'fade', 'curly', 'afro', 'bald', 'short'];
  const hairStyle = pick(hairPool, rand);

  let shirtStyle: ShirtStyle = pick(['tee', 'tank', 'polo', 'jersey', 'openTropical'], rand);
  let bottomStyle: BottomStyle = isFeminine
    ? pick(['shorts', 'skirt', 'pants'], rand)
    : pick(['shorts', 'pants', 'shorts'], rand);
  let shoeStyle: ShoeStyle = pick(['flipflops', 'sneakers', 'sneakers'], rand);
  let role: CharacterConfig['role'] = 'morador';
  let roleLabel = 'Morador';
  const accessories: CharacterAccessory[] = [];

  if (districtBias === 'orla') {
    shirtStyle = pick(['tank', 'tee', 'openTropical', 'jersey'], rand);
    bottomStyle = isFeminine ? pick(['shorts', 'skirt'], rand) : 'shorts';
    shoeStyle = pick(['flipflops', 'flipflops', 'sneakers'], rand);
    roleLabel = rand() > 0.7 ? 'Banhista' : 'Morador da Orla';
    if (rand() > 0.45) accessories.push('sunglasses');
    if (isFeminine && rand() > 0.72) accessories.push('sunhat');
    else if (!isFeminine && rand() > 0.72) accessories.push('cap');
  } else if (districtBias === 'centro') {
    shirtStyle = pick(['polo', 'jacket', 'tee', 'polo'], rand);
    bottomStyle = isFeminine ? pick(['pants', 'skirt'], rand) : 'pants';
    shoeStyle = 'sneakers';
    roleLabel = rand() > 0.5 ? 'Trabalhador do Centro' : 'Comerciante';
    if (isFeminine && rand() > 0.4) accessories.push('handbag');
    else if (rand() > 0.5) accessories.push('backpack');
    if (rand() > 0.65) accessories.push('sunglasses');
  } else if (districtBias === 'camelodromo') {
    shirtStyle = pick(['tee', 'polo', 'jersey', 'tank'], rand);
    role = rand() > 0.55 ? 'comerciante' : 'morador';
    roleLabel = role === 'comerciante' ? 'Ambulante' : 'Cliente';
    if (rand() > 0.5) accessories.push('cap');
    if (rand() > 0.6) accessories.push('backpack');
  } else if (districtBias === 'porto') {
    shirtStyle = pick(['tee', 'tank', 'polo'], rand);
    bottomStyle = 'pants';
    shoeStyle = pick(['boots', 'sneakers'], rand);
    role = rand() > 0.5 ? 'motorista' : 'morador';
    roleLabel = role === 'motorista' ? 'Portuário' : 'Conferente';
    if (rand() > 0.35) accessories.push('cap');
  } else if (districtBias === 'morro') {
    shirtStyle = pick(['jersey', 'tee', 'tank'], rand);
    bottomStyle = 'shorts';
    shoeStyle = pick(['flipflops', 'sneakers'], rand);
    roleLabel = 'Morador do Morro';
    if (rand() > 0.55) accessories.push('headphones');
    else if (rand() > 0.6) accessories.push('cap');
  } else {
    // vila
    shirtStyle = pick(['tee', 'polo', 'openTropical', 'tank'], rand);
    bottomStyle = isFeminine ? pick(['skirt', 'pants', 'shorts'], rand) : pick(['shorts', 'pants'], rand);
    roleLabel = 'Morador da Vila';
    if (isFeminine && rand() > 0.5) accessories.push('handbag');
    if (rand() > 0.65) accessories.push('sunglasses');
  }

  let shirtColor = pick(SHIRT_COLORS, rand);
  let shirtSecondary: string | undefined;
  if (shirtStyle === 'jersey') {
    const [a, b, vert] = pick(JERSEY_PAIRS, rand);
    shirtColor = a;
    shirtSecondary = vert ? `${b}:v` : `${b}:h`;
  }

  // Distinct slim / average / sturdy silhouette proportions
  const bodyType = rand();
  const heightScale = (isFeminine ? 0.92 : 0.98) + rand() * 0.14;
  const torsoWidth = bodyType < 0.3 ? 0.44 : bodyType < 0.75 ? 0.5 : 0.58;
  const shoulderScale = bodyType < 0.3 ? 0.92 : bodyType < 0.75 ? 1.0 : 1.08;

  return {
    id: `npc-${districtBias}-${index}`,
    displayName: `${name} · ${roleLabel}`,
    role,
    skinColor: pick(SKIN_TONES, rand),
    hairColor: pick(HAIR_COLORS, rand),
    hairStyle,
    shirtStyle,
    shirtColor,
    shirtSecondary,
    undershirtColor: rand() > 0.3 ? '#fff7ea' : '#23262b',
    bottomStyle,
    bottomColor: pick(BOTTOM_COLORS, rand),
    shoeStyle,
    shoeColor: pick(SHOE_COLORS, rand),
    accentColor: pick(ACCENT_COLORS, rand),
    accessories,
    proportions: { heightScale, shoulderScale, torsoWidth },
  };
}

/**
 * Builds a stylized, rounded composite 3D character using cached MaterialLibrary
 * geometries and materials so dozens of pedestrians share minimal GPU buffers.
 * Protagonist receives extra close-up silhouette detail; NPCs stay draw-call lean
 * and record secondary `detailParts` for automatic medium-distance LOD hiding.
 */
export function buildCharacter(config: CharacterConfig, lib: MaterialLibrary): CharacterRig {
  const isHero = config.role === 'protagonist';
  const root = new THREE.Group();
  root.name = `character-${config.id}`;
  const detailParts: THREE.Object3D[] = [];

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast: boolean,
    isDetail = false,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = isHero;
    parent.add(m);
    if (isDetail) detailParts.push(m);
    return m;
  };

  const skinMat = lib.standard(config.skinColor, 0.72, 0.02);
  const hairMat = lib.standard(config.hairColor, 0.68, 0.05);
  const bottomMat = lib.standard(config.bottomColor, 0.84, 0.02);
  const shoeMat = lib.standard(config.shoeColor, 0.74, 0.04);
  const accentMat = lib.standard(config.accentColor ?? '#f5b841', 0.42, 0.25);
  const darkMat = lib.standard('#1b1c1f', 0.62, 0.08);
  const whiteMat = lib.standard('#f3eee4', 0.82, 0.02);
  const glassMat = lib.standard('#101820', 0.1, 0.82);
  const goldMat = lib.standard('#f3c14b', 0.22, 0.88);
  const undershirtMat = lib.standard(config.undershirtColor ?? '#fff8ec', 0.88, 0.02);

  let shirtMat: THREE.MeshStandardMaterial;
  if (config.shirtStyle === 'openTropical') {
    const baseHex = config.shirtColor === '#128f98' ? '#128f98' : config.shirtColor;
    const leafHex = config.shirtColor === '#128f98' ? '#0c6870' : '#263338';
    shirtMat = getPatternedShirtMat(lib, `trop_${baseHex}_${leafHex}`, () => {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lib.textures.createTropicalShirtMap(baseHex, leafHex),
        roughness: 0.86,
        metalness: 0.02,
      });
    });
  } else if (config.shirtStyle === 'jersey') {
    const [sec, dir] = (config.shirtSecondary ?? '#1b1d21:h').split(':');
    const vert = dir === 'v';
    shirtMat = getPatternedShirtMat(lib, `jers_${config.shirtColor}_${sec}_${dir}`, () => {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lib.textures.createJerseyShirtMap(config.shirtColor, sec, vert),
        roughness: 0.82,
        metalness: 0.02,
      });
    });
  } else {
    shirtMat = lib.standard(config.shirtColor, config.shirtStyle === 'jacket' ? 0.68 : 0.86, 0.03);
  }

  // Soft radial contact shadow flush on the ground (always visible even at mid LOD)
  const contactShadow = lib.createContactShadow(0.46, 0.72);
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  const baseHipY = 0.79;
  bodyPivot.position.y = baseHipY;
  root.add(bodyPivot);

  // Quantize torsoWidth slightly so cached geometries are shared across NPCs
  const rawW = config.proportions.torsoWidth;
  const torsoWidth = Math.round(rawW * 20) / 20;
  const { shoulderScale, heightScale } = config.proportions;
  const torsoHeight = 0.56;
  const torsoDepth = 0.28;

  // Rounded pelvis / skirt
  if (config.bottomStyle === 'skirt') {
    const skirt = addMesh(
      bodyPivot,
      lib.cylinder(torsoWidth * 0.44, torsoWidth * 0.58, 0.4, 10),
      bottomMat,
      isHero,
    );
    skirt.scale.set(1, 1, 0.72);
    skirt.position.y = -0.14;
  } else {
    const pelvis = addMesh(
      bodyPivot,
      lib.cylinder(torsoWidth * 0.45, torsoWidth * 0.43, 0.19, 10),
      bottomMat,
      isHero,
    );
    pelvis.scale.set(1, 1, 0.7);
    pelvis.position.y = -0.02;
  }

  if (isHero || config.bottomStyle === 'pants') {
    const belt = addMesh(
      bodyPivot,
      lib.cylinder(torsoWidth * 0.47, torsoWidth * 0.47, 0.05, 10),
      config.shirtStyle === 'openTropical' ? undershirtMat : darkMat,
      false,
      !isHero,
    );
    belt.scale.set(1, 1, 0.72);
    belt.position.y = 0.068;
  }

  // Torso pivot (tapered rounded oval cylinder -> natural athletic silhouette, never a flat cube)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.08;
  bodyPivot.add(torsoPivot);

  const chestTopR = torsoWidth * 0.52;
  const chestBotR = torsoWidth * 0.42;

  if (isHero && config.shirtStyle === 'openTropical') {
    const chest = addMesh(
      torsoPivot,
      lib.cylinder(chestTopR * 1.04, chestBotR * 1.02, torsoHeight, 12),
      shirtMat,
      true,
    );
    chest.scale.set(1, 1, 0.68);
    chest.position.y = torsoHeight * 0.5;

    const inner = addMesh(
      torsoPivot,
      lib.cylinder(chestTopR * 0.46, chestBotR * 0.52, torsoHeight * 0.96, 10),
      undershirtMat,
      false,
    );
    inner.scale.set(1, 1, 0.58);
    inner.position.set(0, torsoHeight * 0.49, torsoDepth * 0.16);

    const collar = addMesh(
      torsoPivot,
      lib.cylinder(torsoWidth * 0.4, torsoWidth * 0.48, 0.08, 12),
      shirtMat,
      true,
    );
    collar.scale.set(1, 1, 0.68);
    collar.position.set(0, torsoHeight - 0.01, -0.015);
  } else {
    const chest = addMesh(
      torsoPivot,
      lib.cylinder(chestTopR, chestBotR, torsoHeight, 10),
      shirtMat,
      true,
    );
    chest.scale.set(1, 1, 0.64);
    chest.position.y = torsoHeight * 0.5;

    if (config.shirtStyle === 'jacket' || config.shirtStyle === 'openTropical') {
      const strip = addMesh(
        torsoPivot,
        lib.box(torsoWidth * 0.28, torsoHeight * 0.94, 0.04),
        undershirtMat,
        false,
        true,
      );
      strip.position.set(0, torsoHeight * 0.49, torsoDepth * 0.56);
    } else if (config.shirtStyle === 'polo' || config.shirtStyle === 'uniform') {
      const collar = addMesh(
        torsoPivot,
        lib.cylinder(torsoWidth * 0.34, torsoWidth * 0.4, 0.065, 8),
        shirtMat,
        false,
        true,
      );
      collar.scale.set(1, 1, 0.68);
      collar.position.y = torsoHeight - 0.01;
    }
  }

  // Torso accessories
  if (config.accessories.includes('chain')) {
    const chain = addMesh(
      torsoPivot,
      lib.box(0.18, 0.03, 0.03),
      goldMat,
      false,
      !isHero,
    );
    chain.position.set(0, torsoHeight - 0.08, torsoDepth * 0.54);
    if (isHero) {
      const pendant = addMesh(torsoPivot, lib.cylinder(0.028, 0.028, 0.018, 6), goldMat, false);
      pendant.rotation.x = Math.PI / 2;
      pendant.position.set(0, torsoHeight - 0.13, torsoDepth * 0.56);
    }
  }

  if (config.accessories.includes('badge')) {
    const badge = addMesh(torsoPivot, lib.cylinder(0.04, 0.04, 0.02, 6), goldMat, false, true);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-torsoWidth * 0.22, torsoHeight * 0.72, torsoDepth * 0.55);
  }

  if (config.accessories.includes('backpack')) {
    const pack = addMesh(
      torsoPivot,
      lib.box(torsoWidth * 0.7, torsoHeight * 0.72, 0.18),
      accentMat,
      isHero,
      true,
    );
    pack.position.set(0, torsoHeight * 0.52, -torsoDepth * 0.72);
  }

  // Head pivot — smooth sculpted oval sphere (not a cube!)
  const headPivot = new THREE.Group();
  headPivot.position.y = torsoHeight + 0.03;
  torsoPivot.add(headPivot);

  const neck = addMesh(headPivot, lib.cylinder(0.072, 0.088, 0.1, 8), skinMat, false, !isHero);
  neck.position.y = 0.035;

  const head = addMesh(headPivot, lib.sphere(0.185, 10, 9), skinMat, true);
  head.scale.set(0.92, 1.04, 0.94);
  head.position.y = 0.245;

  if (isHero) {
    const earL = addMesh(headPivot, lib.sphere(0.042, 6, 6), skinMat, false);
    earL.scale.set(0.65, 1.15, 0.8);
    earL.position.set(-0.17, 0.24, -0.01);
    const earR = addMesh(headPivot, lib.sphere(0.042, 6, 6), skinMat, false);
    earR.scale.set(0.65, 1.15, 0.8);
    earR.position.set(0.17, 0.24, -0.01);

    const nose = addMesh(headPivot, lib.sphere(0.03, 6, 5), skinMat, false);
    nose.scale.set(0.75, 1.1, 1.1);
    nose.position.set(0, 0.225, 0.172);
  }

  // Sunglasses or crisp minimalist brow/eyes bar (kept to 1–2 meshes for NPCs)
  if (config.accessories.includes('sunglasses')) {
    const visor = addMesh(headPivot, lib.box(0.32, 0.078, 0.055), glassMat, false, !isHero);
    visor.position.set(0, 0.26, 0.155);
  } else {
    const eyeGeo = lib.box(0.04, 0.038, 0.025);
    const eyeL = addMesh(headPivot, eyeGeo, darkMat, false, true);
    eyeL.position.set(-0.062, 0.26, 0.16);
    const eyeR = addMesh(headPivot, eyeGeo, darkMat, false, true);
    eyeR.position.set(0.062, 0.26, 0.16);
  }

  // Sculpted hairstyles (rounded spheres/capsules/cylinders)
  if (config.hairStyle !== 'bald') {
    if (config.hairStyle === 'afro') {
      const afro = addMesh(headPivot, lib.sphere(0.245, 10, 8), hairMat, true);
      afro.scale.set(1.06, 0.96, 1.04);
      afro.position.set(0, 0.36, -0.03);
    } else if (config.hairStyle === 'curly') {
      const crown = addMesh(headPivot, lib.sphere(0.195, 10, 8), hairMat, true);
      crown.scale.set(0.98, 0.72, 1.0);
      crown.position.set(0, 0.38, -0.015);
      if (isHero) {
        const tufts: [number, number, number][] = [
          [-0.1, 0.45, 0.06],
          [0, 0.48, 0.07],
          [0.1, 0.45, 0.05],
          [-0.08, 0.44, -0.09],
          [0.08, 0.44, -0.09],
        ];
        for (const [tx, ty, tz] of tufts) {
          const t = addMesh(headPivot, lib.sphere(0.082, 7, 6), hairMat, true);
          t.scale.set(1.1, 0.72, 1.0);
          t.position.set(tx, ty, tz);
        }
        const back = addMesh(headPivot, lib.box(0.3, 0.18, 0.1), hairMat, false);
        back.position.set(0, 0.27, -0.14);
      }
    } else if (config.hairStyle === 'bun') {
      const cap = addMesh(headPivot, lib.sphere(0.19, 9, 7), hairMat, false);
      cap.scale.set(0.96, 0.65, 0.98);
      cap.position.set(0, 0.355, -0.02);
      const bun = addMesh(headPivot, lib.sphere(0.095, 8, 7), hairMat, false, true);
      bun.position.set(0, 0.44, -0.16);
    } else if (config.hairStyle === 'ponytail') {
      const cap = addMesh(headPivot, lib.sphere(0.19, 9, 7), hairMat, false);
      cap.scale.set(0.96, 0.65, 0.98);
      cap.position.set(0, 0.355, -0.02);
      const tail = addMesh(headPivot, lib.capsule(0.052, 0.18, 3, 6), hairMat, false, true);
      tail.rotation.x = 0.35;
      tail.position.set(0, 0.26, -0.22);
    } else if (config.hairStyle === 'bob' || config.hairStyle === 'long') {
      const len = config.hairStyle === 'long' ? 0.32 : 0.18;
      const cap = addMesh(headPivot, lib.sphere(0.195, 9, 7), hairMat, false);
      cap.scale.set(1.0, 0.68, 1.0);
      cap.position.set(0, 0.355, -0.02);
      const drape = addMesh(headPivot, lib.cylinder(0.18, 0.2, len, 8), hairMat, false);
      drape.scale.set(1.02, 1, 0.68);
      drape.position.set(0, 0.27 - len * 0.42, -0.08);
    } else {
      // short / fade
      const cap = addMesh(headPivot, lib.sphere(0.188, 9, 7), hairMat, false);
      cap.scale.set(0.95, config.hairStyle === 'fade' ? 0.52 : 0.64, 0.96);
      cap.position.set(0, 0.365, -0.015);
    }
  }

  // Hats & headphones
  if (config.accessories.includes('cap')) {
    const crownMat = lib.standard(
      config.role === 'policial' ? '#1b2f40' : (config.accentColor ?? '#e76f51'),
      0.78,
      0.04,
    );
    const crown = addMesh(headPivot, lib.sphere(0.196, 9, 6), crownMat, false);
    crown.scale.set(0.98, 0.58, 1.02);
    crown.position.set(0, 0.37, 0);
    const brim = addMesh(headPivot, lib.box(0.28, 0.028, 0.18), darkMat, false, true);
    brim.position.set(0, 0.345, 0.2);
  } else if (config.accessories.includes('sunhat')) {
    const strawMat = lib.standard('#dec084', 0.92, 0.0);
    const brim = addMesh(headPivot, lib.cylinder(0.38, 0.4, 0.028, 12), strawMat, false);
    brim.position.set(0, 0.36, 0);
    const crown = addMesh(headPivot, lib.cylinder(0.14, 0.18, 0.12, 10), strawMat, false, true);
    crown.position.set(0, 0.43, 0);
  } else if (config.accessories.includes('headphones')) {
    const cupL = addMesh(headPivot, lib.cylinder(0.06, 0.06, 0.045, 8), accentMat, false, true);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.19, 0.25, 0);
    const cupR = addMesh(headPivot, lib.cylinder(0.06, 0.06, 0.045, 8), accentMat, false, true);
    cupR.rotation.z = Math.PI / 2;
    cupR.position.set(0.19, 0.25, 0);
  }

  // Rounded capsule arms
  const armOffsetX = (torsoWidth * 0.5 + 0.075) * shoulderScale;
  const sleeveMat = config.shirtStyle === 'tank' ? skinMat : shirtMat;
  let phoneMesh: THREE.Object3D | undefined;

  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * armOffsetX, torsoHeight - 0.1, 0);

    const upperLen = config.shirtStyle === 'tank' ? 0.14 : 0.2;
    if (isHero) {
      const cap = addMesh(pivot, lib.sphere(0.088, 8, 6), sleeveMat, true);
      cap.position.y = -0.01;
    }
    const upper = addMesh(pivot, lib.capsule(0.078, upperLen, 3, 7), sleeveMat, isHero);
    upper.position.y = -upperLen * 0.5 - 0.02;

    const forearm = addMesh(pivot, lib.capsule(0.062, 0.28, 3, 7), skinMat, isHero);
    forearm.position.y = -upperLen - 0.2;

    if (side === -1 && isHero) {
      const watch = addMesh(pivot, lib.cylinder(0.07, 0.07, 0.036, 8), goldMat, false);
      watch.position.y = -upperLen - 0.28;
    }

    if (side === -1 && config.accessories.includes('handbag')) {
      const bag = addMesh(pivot, lib.box(0.09, 0.2, 0.24), accentMat, false, true);
      bag.position.set(-0.07, -upperLen - 0.42, 0.02);
    }

    if (side === 1 && !isHero) {
      // Handheld smartphone toggled visible during 'phone' NPC behavior
      const phone = addMesh(pivot, lib.box(0.075, 0.135, 0.018), darkMat, false, true);
      phone.position.set(0, -upperLen - 0.36, 0.08);
      phone.rotation.x = -0.75;
      phone.visible = false;
      phoneMesh = phone;
    }

    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  torsoPivot.add(leftArmPivot, rightArmPivot);

  // Rounded capsule legs
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * torsoWidth * 0.24, -0.08, 0);

    if (config.bottomStyle === 'pants') {
      const leg = addMesh(pivot, lib.capsule(0.092, 0.44, 3, 7), bottomMat, isHero);
      leg.position.y = -0.3;
    } else if (config.bottomStyle === 'skirt') {
      const leg = addMesh(pivot, lib.capsule(0.072, 0.42, 3, 7), skinMat, isHero);
      leg.position.y = -0.32;
    } else {
      const thigh = addMesh(pivot, lib.cylinder(0.102, 0.092, 0.3, 8), bottomMat, isHero);
      thigh.position.y = -0.15;
      const calf = addMesh(pivot, lib.capsule(0.068, 0.22, 3, 7), skinMat, isHero);
      calf.position.y = -0.44;
    }

    if (config.shoeStyle === 'flipflops') {
      const sole = addMesh(pivot, lib.box(0.16, 0.04, 0.26), shoeMat, isHero, !isHero);
      sole.position.set(0, -0.66, 0.035);
      if (isHero) {
        const foot = addMesh(pivot, lib.box(0.13, 0.048, 0.2), skinMat, false);
        foot.position.set(0, -0.625, 0.03);
        const strap = addMesh(pivot, lib.box(0.155, 0.024, 0.055), accentMat, false);
        strap.position.set(0, -0.598, 0.055);
      }
    } else {
      const shoeH = config.shoeStyle === 'boots' ? 0.13 : 0.09;
      const shoe = addMesh(pivot, lib.box(0.165, shoeH, 0.26), shoeMat, isHero, !isHero);
      shoe.position.set(0, -0.68 + shoeH * 0.5, 0.035);
      if (isHero && config.shoeStyle === 'sneakers') {
        const sole = addMesh(pivot, lib.box(0.175, 0.026, 0.27), whiteMat, false);
        sole.position.set(0, -0.67, 0.035);
      }
    }

    return pivot;
  };

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  bodyPivot.scale.setScalar(heightScale);
  const scaledHipY = baseHipY * heightScale;
  bodyPivot.position.y = scaledHipY;

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    contactShadow,
    phoneMesh,
    detailParts,
    baseHipY: scaledHipY,
    config,
  };
}
