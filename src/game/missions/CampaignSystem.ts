import type { CampaignChoiceModal, CampaignSummaryView, MissionHudSnapshot } from '../core/types';
import {
  CAMPAIGN_ACTS,
  CAMPAIGN_CAST,
  CAMPAIGN_ENDINGS,
  CAMPAIGN_MISSIONS,
  CAMPAIGN_TITLE,
  type CampaignChoiceId,
  type CampaignContactId,
  type CampaignEndingId,
  type CampaignMissionDef,
} from './CampaignData';

export type CampaignStage = 'talk_contact' | 'go_target' | 'await_choice' | 'completed';

export interface CampaignState {
  /** Currently active mission id (1..32), or 33 when all 32 are finished. */
  currentMissionId: number;
  stage: CampaignStage;
  completedIds: number[];
  choices: Partial<Record<CampaignChoiceId, string>>;
  endingId: CampaignEndingId | null;
}

export function createInitialCampaignState(): CampaignState {
  return {
    currentMissionId: 1,
    stage: 'talk_contact',
    completedIds: [],
    choices: {},
    endingId: null,
  };
}

export function getMissionById(id: number): CampaignMissionDef | null {
  return CAMPAIGN_MISSIONS.find((m) => m.id === id) ?? null;
}

export function getCurrentCampaignMission(state: CampaignState): CampaignMissionDef | null {
  if (state.stage === 'completed') return null;
  return getMissionById(state.currentMissionId);
}

/**
 * Keeps Missions 1–3 synchronized with the preserved legacy MissionSystem (M1)
 * and StorySystem (M2–M3). Once chaptersCompleted >= 3, CampaignSystem owns M4–M32.
 */
export function syncCampaignWithLegacy(state: CampaignState, chaptersCompleted: number): void {
  const safeDone = Math.max(0, Math.min(3, Math.floor(chaptersCompleted)));
  for (let id = 1; id <= safeDone; id++) {
    if (!state.completedIds.includes(id)) {
      state.completedIds.push(id);
    }
  }
  state.completedIds.sort((a, b) => a - b);
  if (state.currentMissionId <= safeDone && state.stage !== 'completed') {
    state.currentMissionId = safeDone + 1;
    state.stage = 'talk_contact';
  }
}

export function getCampaignMarker(
  state: CampaignState,
): { x: number; z: number; label: string; kind: 'mission' } | null {
  if (state.stage === 'completed' || state.currentMissionId < 4) return null;
  const mission = getCurrentCampaignMission(state);
  if (!mission) return null;
  if (state.stage === 'talk_contact') {
    const contact = CAMPAIGN_CAST[mission.contactId];
    return {
      x: contact.x,
      z: contact.z,
      label: `M${mission.id} · ${contact.name}`,
      kind: 'mission',
    };
  }
  return {
    x: mission.targetX,
    z: mission.targetZ,
    label: `M${mission.id} · ${mission.targetLabel}`,
    kind: 'mission',
  };
}

export function toCampaignHudSnapshot(state: CampaignState): MissionHudSnapshot | null {
  if (state.stage === 'completed' || state.currentMissionId < 4) return null;
  const mission = getCurrentCampaignMission(state);
  if (!mission) return null;
  const totalSteps = mission.choice ? 3 : 2;
  const stepIndex = state.stage === 'talk_contact' ? 1 : state.stage === 'go_target' ? 2 : 3;
  const objective =
    state.stage === 'talk_contact'
      ? mission.objectiveTalk
      : state.stage === 'go_target'
        ? mission.objectiveGo
        : `Tome sua decisão em ${mission.choice?.title ?? mission.title}.`;
  return {
    id: `campaign-${mission.id}`,
    title: `M${mission.id}/32 · ${mission.title}`,
    objective,
    stepIndex,
    totalSteps,
    rewardCash: mission.rewardCash,
  };
}

export function buildChoiceModalForMission(mission: CampaignMissionDef): CampaignChoiceModal | null {
  if (!mission.choice) return null;
  return {
    missionId: mission.id,
    missionTitle: `M${mission.id} · ${mission.title}`,
    title: mission.choice.title,
    prompt: mission.choice.prompt,
    options: mission.choice.options.map((o) => ({
      id: o.id,
      label: o.label,
      hint: o.hint,
    })),
  };
}

export interface CampaignTalkResult {
  handled: boolean;
  advanced: boolean;
  speakerName: string;
  speakerRole: string;
  message: string;
  wantedOnStart?: 1 | 2 | 3 | 4;
  choiceModal?: CampaignChoiceModal;
}

export function onTalkToCampaignContact(
  state: CampaignState,
  contactId: CampaignContactId,
): CampaignTalkResult {
  const member = CAMPAIGN_CAST[contactId];
  const mission = getCurrentCampaignMission(state);

  if (mission && mission.id >= 4 && mission.contactId === contactId) {
    if (state.stage === 'talk_contact') {
      state.stage = 'go_target';
      return {
        handled: true,
        advanced: true,
        speakerName: member.name,
        speakerRole: `${member.role} · M${mission.id}/32`,
        message: mission.briefing,
        wantedOnStart: mission.wantedOnStart,
      };
    }
    if (state.stage === 'go_target') {
      return {
        handled: true,
        advanced: false,
        speakerName: member.name,
        speakerRole: `${member.role} · M${mission.id}/32`,
        message: `“${mission.objectiveGo}”`,
      };
    }
    if (state.stage === 'await_choice' && mission.choice) {
      return {
        handled: true,
        advanced: false,
        speakerName: member.name,
        speakerRole: `${member.role} · Decisão`,
        message: mission.choice.prompt,
        choiceModal: buildChoiceModalForMission(mission) ?? undefined,
      };
    }
  }

  return {
    handled: false,
    advanced: false,
    speakerName: member.name,
    speakerRole: member.role,
    message: member.idleLine,
  };
}

export interface CampaignProximityResult {
  event: 'none' | 'completed' | 'choice_ready';
  missionId?: number;
  title?: string;
  message?: string;
  rewardCash: number;
  repBonus: number;
  choiceModal?: CampaignChoiceModal;
}

function advanceAfterMission(state: CampaignState, completedId: number): void {
  if (!state.completedIds.includes(completedId)) {
    state.completedIds.push(completedId);
    state.completedIds.sort((a, b) => a - b);
  }
  if (completedId >= CAMPAIGN_MISSIONS.length) {
    state.currentMissionId = CAMPAIGN_MISSIONS.length + 1;
    state.stage = 'completed';
  } else {
    state.currentMissionId = completedId + 1;
    state.stage = 'talk_contact';
  }
}

export function stepCampaignProximity(
  state: CampaignState,
  x: number,
  z: number,
): CampaignProximityResult {
  if (state.currentMissionId < 4 || state.stage !== 'go_target') {
    return { event: 'none', rewardCash: 0, repBonus: 0 };
  }
  const mission = getCurrentCampaignMission(state);
  if (!mission) return { event: 'none', rewardCash: 0, repBonus: 0 };

  if (Math.hypot(x - mission.targetX, z - mission.targetZ) <= mission.targetRadius) {
    if (mission.choice) {
      state.stage = 'await_choice';
      return {
        event: 'choice_ready',
        missionId: mission.id,
        title: mission.choice.title,
        message: mission.choice.prompt,
        rewardCash: 0,
        repBonus: 0,
        choiceModal: buildChoiceModalForMission(mission) ?? undefined,
      };
    }
    advanceAfterMission(state, mission.id);
    return {
      event: 'completed',
      missionId: mission.id,
      title: `M${mission.id} Concluída · ${mission.title}`,
      message: `${mission.completion} (+R$ ${mission.rewardCash.toLocaleString('pt-BR')} · +${mission.repBonus} Rep)`,
      rewardCash: mission.rewardCash,
      repBonus: mission.repBonus,
    };
  }
  return { event: 'none', rewardCash: 0, repBonus: 0 };
}

export interface CampaignChoiceResult {
  applied: boolean;
  missionId: number;
  title: string;
  message: string;
  rewardCash: number;
  repBonus: number;
  wantedEffect?: 'clear' | 2 | 3 | 4;
  endingId?: CampaignEndingId;
}

export function applyCampaignChoice(
  state: CampaignState,
  missionId: number,
  optionId: string,
): CampaignChoiceResult {
  const mission = getCurrentCampaignMission(state);
  if (!mission || mission.id !== missionId || state.stage !== 'await_choice' || !mission.choice) {
    return { applied: false, missionId, title: '', message: '', rewardCash: 0, repBonus: 0 };
  }
  const option = mission.choice.options.find((o) => o.id === optionId);
  if (!option) {
    return { applied: false, missionId, title: '', message: '', rewardCash: 0, repBonus: 0 };
  }

  state.choices[mission.choice.id] = option.id;
  if (option.endingId) {
    state.endingId = option.endingId;
  }
  const totalCash = mission.rewardCash + option.bonusCash;
  const totalRep = mission.repBonus + option.bonusRep;
  advanceAfterMission(state, mission.id);

  return {
    applied: true,
    missionId: mission.id,
    title: option.endingId ? CAMPAIGN_ENDINGS[option.endingId].title : `M${mission.id} · ${option.label}`,
    message: `${option.outcomeText} (+R$ ${totalCash.toLocaleString('pt-BR')} · +${totalRep} Rep)`,
    rewardCash: totalCash,
    repBonus: totalRep,
    wantedEffect: option.wantedEffect,
    endingId: option.endingId,
  };
}

export function getCampaignSummary(state: CampaignState): CampaignSummaryView {
  const completedSet = new Set(state.completedIds);
  const active = getCurrentCampaignMission(state);
  const hud = toCampaignHudSnapshot(state);

  const acts = CAMPAIGN_ACTS.map((actDef) => {
    const missions = CAMPAIGN_MISSIONS.filter((m) => m.act === actDef.act).map((m) => ({
      id: m.id,
      title: m.title,
      districtLabel: m.districtLabel,
      status: completedSet.has(m.id)
        ? ('completed' as const)
        : active && active.id === m.id
          ? ('active' as const)
          : ('locked' as const),
      hasChoice: Boolean(m.choice),
    }));
    return {
      act: actDef.act,
      title: actDef.title,
      completed: missions.filter((m) => m.status === 'completed').length,
      total: missions.length,
      missions,
    };
  });

  const choicesMade: CampaignSummaryView['choicesMade'] = [];
  for (const m of CAMPAIGN_MISSIONS) {
    if (!m.choice) continue;
    const pickedId = state.choices[m.choice.id];
    if (!pickedId) continue;
    const opt = m.choice.options.find((o) => o.id === pickedId);
    if (opt) {
      choicesMade.push({ missionId: m.id, choiceTitle: m.choice.title, optionLabel: opt.label });
    }
  }

  const ending = state.endingId ? CAMPAIGN_ENDINGS[state.endingId] : null;
  let activeObjective = 'Explore todo o mapa livremente após o encerramento da campanha.';
  if (active) {
    if (hud) activeObjective = hud.objective;
    else activeObjective = active.objectiveTalk;
  }

  return {
    title: CAMPAIGN_TITLE,
    completedCount: completedSet.size,
    totalCount: CAMPAIGN_MISSIONS.length,
    activeMissionId: active?.id ?? null,
    activeMissionTitle: active ? `M${active.id} · ${active.title}` : null,
    activeObjective,
    endingTitle: ending?.title ?? null,
    endingSummary: ending?.summary ?? null,
    choicesMade,
    acts,
  };
}
