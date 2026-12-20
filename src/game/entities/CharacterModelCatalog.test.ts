import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATALOG_BY_ID,
  CHARACTER_MODEL_CATALOG,
  NAMED_NPC_SPECS,
  assignNamedModel,
  assignNpcModel,
  assignPoliceModel,
  assignProtagonistModel,
  computeAnimTimeScale,
  resolveClipForState,
  type CanonicalAnimState,
} from './CharacterModelCatalog';
import { NPC_SPAWNS } from '../npcs/NpcManager';

const MODELS_ROOT = path.resolve(process.cwd(), 'public/assets/models/characters');

test('all 56 mandatory 3D character GLB files exist on disk and are valid binary glTF', () => {
  assert.equal(CHARACTER_MODEL_CATALOG.length, 56);
  const polymolly = CHARACTER_MODEL_CATALOG.filter((e) => e.category === 'polymolly');
  const cast = CHARACTER_MODEL_CATALOG.filter((e) => e.category === 'cast');
  const crowd = CHARACTER_MODEL_CATALOG.filter((e) => e.category === 'crowd');
  assert.equal(polymolly.length, 1);
  assert.equal(cast.length, 31);
  assert.equal(crowd.length, 24);

  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const entry of CHARACTER_MODEL_CATALOG) {
    assert.equal(ids.has(entry.id), false, `duplicate catalog id ${entry.id}`);
    assert.equal(paths.has(entry.relativePath), false, `duplicate path ${entry.relativePath}`);
    ids.add(entry.id);
    paths.add(entry.relativePath);
    assert.ok(entry.url.startsWith('/assets/models/characters/'));

    const fullPath = path.join(MODELS_ROOT, entry.relativePath);
    assert.equal(fs.existsSync(fullPath), true, `missing GLB file ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 1024, `GLB file unexpectedly small: ${entry.relativePath} (${stat.size} bytes)`);

    const fd = fs.openSync(fullPath, 'r');
    const header = Buffer.alloc(4);
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    assert.equal(header.toString('ascii'), 'glTF', `invalid GLB magic header in ${entry.relativePath}`);
  }
});

test('56 sequential ambient assignments and exterior NPC_SPAWNS cover all 56 unique GLBs', () => {
  const coveredSeq = new Set<string>();
  for (let i = 0; i < 56; i += 1) {
    const a = assignNpcModel(`citizen-${i}`, i);
    coveredSeq.add(a.modelId);
    assert.ok(a.scaleJitter >= 0.96 && a.scaleJitter <= 1.04);
  }
  assert.equal(coveredSeq.size, 56);

  assert.equal(NPC_SPAWNS.length, 80);
  const coveredWorld = new Set<string>();
  let ambientIdx = 0;
  for (let i = 0; i < NPC_SPAWNS.length; i += 1) {
    const spawn = NPC_SPAWNS[i];
    const isContact = spawn.role === 'contact';
    const a = assignNpcModel(spawn.id ?? `npc-${i}`, isContact ? 0 : ambientIdx++);
    coveredWorld.add(a.modelId);
  }
  assert.equal(coveredWorld.size, 56, `exterior NPC spawns must cover all 56 GLBs, covered ${coveredWorld.size}`);
});

test('named NPC specs, protagonist, and police assignments resolve cleanly to valid catalog entries', () => {
  for (const [npcId, spec] of Object.entries(NAMED_NPC_SPECS)) {
    assert.ok(CATALOG_BY_ID.has(spec.modelId), `named NPC ${npcId} references unknown model ${spec.modelId}`);
    const assigned = assignNamedModel(npcId);
    assert.ok(assigned !== null);
  }
  assert.equal(assignNamedModel('capanga-cleber')?.modelId, 'co_driver_caetano');
  assert.equal(assignNamedModel('capanga-valdir')?.modelId, 'co_driver_cody');
  assert.equal(assignNamedModel('inspetor-braga')?.variant, 'detective');
  assert.equal(assignNamedModel('roberto-valenca')?.variant, 'ceo');

  const protagonist = assignProtagonistModel();
  assert.equal(protagonist.pack, 'polymolly');
  assert.equal(protagonist.variant, 'protagonist');

  const officer0 = assignPoliceModel(0);
  const officer1 = assignPoliceModel(1);
  assert.equal(officer0.pack, 'polymolly');
  assert.equal(officer0.variant, 'pmvr');
  assert.equal(officer1.variant, 'pmvr');
});

test('clip resolver maps all canonical animation states for both packs and timeScale clamps sanely', () => {
  const states: CanonicalAnimState[] = [
    'idle',
    'walk',
    'run',
    'talk',
    'wave',
    'react',
    'threaten',
    'combat',
    'aim',
    'sit',
    'drive',
    'jump',
    'interact',
    'ko',
  ];
  for (const state of states) {
    const pm = resolveClipForState('polymolly', state);
    const kk = resolveClipForState('kkyqr', state);
    assert.ok(pm.clip.length > 0);
    assert.ok(kk.clip.length > 0);
  }
  assert.equal(resolveClipForState('kkyqr', 'ko').tiltKoFallback, true);
  assert.equal(resolveClipForState('polymolly', 'ko').clip, 'death');
  assert.equal(resolveClipForState('polymolly', 'drive').clip, 'drive_low');
  assert.notEqual(resolveClipForState('kkyqr', 'react').clip, 'torcer');

  assert.equal(computeAnimTimeScale('kkyqr', 'walk', 100), 1.9);
  assert.equal(computeAnimTimeScale('kkyqr', 'walk', 0.1), 0.55);
  assert.equal(computeAnimTimeScale('polymolly', 'run', Number.NaN), 1.0);
  assert.ok(computeAnimTimeScale('polymolly', 'walk', 1.45) === 1.0);
});
