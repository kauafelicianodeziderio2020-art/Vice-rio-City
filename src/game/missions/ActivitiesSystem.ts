import type { RaceHudSnapshot } from '../core/types';

export interface ActivityCheckpoint {
  x: number;
  z: number;
  label: string;
}

export interface ActivityDef {
  id: 'corrida-ponte' | 'entrega-pix' | 'desafio-orla' | 'frete-porto' | 'subida-cristo';
  title: string;
  rewardCash: number;
  repBonus: number;
  timeLimitSec: number;
  checkpoints: readonly ActivityCheckpoint[];
}

export const PHASE4_ACTIVITIES: Record<ActivityDef['id'], ActivityDef> = {
  'corrida-ponte': {
    id: 'corrida-ponte',
    title: 'Corrida da Ponte',
    rewardCash: 800,
    repBonus: 80,
    timeLimitSec: 75,
    checkpoints: [
      { x: 356, z: -4, label: 'Saída de São Carioca' },
      { x: 291, z: -4, label: 'Topo da Ponte do Boleto Longo' },
      { x: 182, z: -4, label: 'Chegada em Vice Rio' },
      { x: 182, z: -128, label: 'Acesso da Via Expressa' },
      { x: 291, z: -128, label: 'Via Expressa da Baía' },
      { x: 568, z: -4, label: 'Arena do Vôlei Furado' },
    ],
  },
  'entrega-pix': {
    id: 'entrega-pix',
    title: 'Entrega Expresso do Pix',
    rewardCash: 650,
    repBonus: 65,
    timeLimitSec: 65,
    checkpoints: [
      { x: 398, z: -4, label: 'Cabeça da Ponte' },
      { x: 246, z: -4, label: 'Pilar Oeste' },
      { x: 60, z: -4, label: 'Copacabana do Sul' },
      { x: -16, z: -14, label: 'Posto Ouro Líquido' },
    ],
  },
  'desafio-orla': {
    id: 'desafio-orla',
    title: 'Desafio da Orla',
    rewardCash: 950,
    repBonus: 95,
    timeLimitSec: 70,
    checkpoints: [
      { x: 24, z: 22, label: 'Curva Copacabana do Sul' },
      { x: 12, z: 68, label: 'Praia de Ipanemão' },
      { x: -18, z: 118, label: 'Ponta do Lebrão' },
      { x: -46, z: 72, label: 'Orla Oeste' },
    ],
  },
  'frete-porto': {
    id: 'frete-porto',
    title: 'Frete do Porto',
    rewardCash: 750,
    repBonus: 75,
    timeLimitSec: 65,
    checkpoints: [
      { x: -96, z: -22, label: 'Armazém Cais 01' },
      { x: -128, z: -158, label: 'Esplanada Maracanã' },
      { x: -16, z: -14, label: 'Posto Ouro Líquido' },
    ],
  },
  'subida-cristo': {
    id: 'subida-cristo',
    title: 'Subida ao Cristo',
    rewardCash: 1100,
    repBonus: 110,
    timeLimitSec: 80,
    checkpoints: [
      { x: 38, z: -132, label: 'Pé do Morro' },
      { x: 52, z: -176, label: 'Curva da Encosta' },
      { x: 52, z: -210, label: 'Mirante Cristo da Esperança' },
    ],
  },
};

export interface RandomCityEvent {
  id: string;
  title: string;
  message: string;
}

export const RANDOM_CITY_EVENTS: readonly RandomCityEvent[] = [
  {
    id: 'evt-uno-escada',
    title: 'Rádio Vice Rio News',
    message: 'Atenção: um Uno com escada acabou de quebrar a barreira do som na Ponte do Boleto Longo.',
  },
  {
    id: 'evt-greve-semaforo',
    title: 'Boletim do Trânsito',
    message: 'Semáforo da Avenida Fintech resolveu entrar em modo "só quando der vontade". Dirija com fé.',
  },
  {
    id: 'evt-pix-fora',
    title: 'Plantão Niterói do Pix',
    message: 'Sistema de Pix do Coworking caiu por 3 minutos. Pânico generalizado entre os fundadores.',
  },
  {
    id: 'evt-gaivota',
    title: 'Alerta da Orla',
    message: 'Uma gaivota audaciosa furtou um pastel na Orla Icaraí Fake e voou rumo a Copabacana.',
  },
  {
    id: 'evt-autodromo',
    title: 'Radar da Baía',
    message: 'Desafio aberto no Autódromo Improvisado! Tente bater o recorde do Uno de firma (0:41.2).',
  },
];

export interface ActiveActivityState {
  id: ActivityDef['id'];
  checkpointIndex: number;
  remainingSec: number;
}

export function startActivity(id: ActivityDef['id']): ActiveActivityState {
  const def = PHASE4_ACTIVITIES[id];
  return {
    id,
    checkpointIndex: 0,
    remainingSec: def.timeLimitSec,
  };
}

export function getActiveCheckpoint(state: ActiveActivityState | null): ActivityCheckpoint | null {
  if (!state) return null;
  const def = PHASE4_ACTIVITIES[state.id];
  return def.checkpoints[state.checkpointIndex] ?? null;
}

export interface ActivityTickResult {
  status: 'active' | 'completed' | 'failed';
  checkpointAdvanced: boolean;
  rewardCash: number;
  title: string;
}

export function stepActivity(
  state: ActiveActivityState,
  dt: number,
  playerX: number,
  playerZ: number,
  checkpointRadius = 9.5,
): ActivityTickResult {
  const def = PHASE4_ACTIVITIES[state.id];
  state.remainingSec = Math.max(0, state.remainingSec - dt);
  if (state.remainingSec <= 0) {
    return { status: 'failed', checkpointAdvanced: false, rewardCash: 0, title: def.title };
  }
  const cp = def.checkpoints[state.checkpointIndex];
  if (!cp) {
    return { status: 'completed', checkpointAdvanced: false, rewardCash: def.rewardCash, title: def.title };
  }
  const distSq = (playerX - cp.x) ** 2 + (playerZ - cp.z) ** 2;
  if (distSq <= checkpointRadius * checkpointRadius) {
    state.checkpointIndex++;
    if (state.checkpointIndex >= def.checkpoints.length) {
      return { status: 'completed', checkpointAdvanced: true, rewardCash: def.rewardCash, title: def.title };
    }
    return { status: 'active', checkpointAdvanced: true, rewardCash: 0, title: def.title };
  }
  return { status: 'active', checkpointAdvanced: false, rewardCash: 0, title: def.title };
}

export function toRaceHudSnapshot(state: ActiveActivityState | null): RaceHudSnapshot | null {
  if (!state) return null;
  const def = PHASE4_ACTIVITIES[state.id];
  return {
    id: state.id,
    title: def.title,
    checkpoint: Math.min(def.checkpoints.length, state.checkpointIndex + 1),
    totalCheckpoints: def.checkpoints.length,
    remainingSec: state.remainingSec,
    rewardCash: def.rewardCash,
  };
}
