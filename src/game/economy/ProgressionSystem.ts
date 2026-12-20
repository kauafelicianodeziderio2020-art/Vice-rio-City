export interface ReputationRank {
  level: number;
  title: string;
  minRep: number;
  unlockLabel: string;
}

export const REPUTATION_RANKS: readonly ReputationRank[] = [
  { level: 1, title: 'Novato do Calçadão', minRep: 0, unlockLabel: 'Acesso livre à cidade e missões iniciais' },
  { level: 2, title: 'Cria do Bairro', minRep: 120, unlockLabel: 'Desafio da Orla desbloqueado' },
  { level: 3, title: 'Corre Oficial', minRep: 300, unlockLabel: 'Frete do Porto desbloqueado' },
  { level: 4, title: 'Chefia da Orla', minRep: 560, unlockLabel: 'Subida ao Cristo desbloqueada' },
  { level: 5, title: 'Dono de Vice Rio', minRep: 900, unlockLabel: 'Prestígio máximo na região metropolitana' },
];

export interface ProgressionState {
  reputation: number;
  activitiesCompleted: number;
}

export function createProgressionState(): ProgressionState {
  return {
    reputation: 0,
    activitiesCompleted: 0,
  };
}

export function getRankForReputation(rep: number): {
  current: ReputationRank;
  next: ReputationRank | null;
  progress: number;
} {
  let idx = 0;
  for (let i = 0; i < REPUTATION_RANKS.length; i++) {
    if (rep >= REPUTATION_RANKS[i].minRep) {
      idx = i;
    }
  }
  const current = REPUTATION_RANKS[idx];
  const next = REPUTATION_RANKS[idx + 1] ?? null;
  if (!next) {
    return { current, next: null, progress: 1 };
  }
  const span = Math.max(1, next.minRep - current.minRep);
  const progress = Math.max(0, Math.min(1, (rep - current.minRep) / span));
  return { current, next, progress };
}

export function isActivityUnlocked(activityId: string, rep: number): boolean {
  if (activityId === 'corrida-ponte' || activityId === 'entrega-pix') return true;
  if (activityId === 'desafio-orla') return rep >= 120;
  if (activityId === 'frete-porto') return rep >= 300;
  if (activityId === 'subida-cristo') return rep >= 560;
  return true;
}

export function addReputation(state: ProgressionState, amount: number): {
  reputation: number;
  rankedUp: boolean;
  newRank: ReputationRank;
} {
  const before = getRankForReputation(state.reputation).current.level;
  state.reputation = Math.max(0, state.reputation + Math.round(amount));
  const after = getRankForReputation(state.reputation).current;
  return {
    reputation: state.reputation,
    rankedUp: after.level > before,
    newRank: after,
  };
}
