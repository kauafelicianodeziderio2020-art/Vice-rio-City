import type { MissionHudSnapshot, WorldMapMarker } from '../core/types';
import { WORLD_POIS } from '../world/CityLayout';

export type MissionStage =
  | 'find_contact'
  | 'go_to_depot'
  | 'enter_depot'
  | 'grab_briefcase'
  | 'escape_police'
  | 'return_to_contact'
  | 'completed';

export interface MissionState {
  id: string;
  title: string;
  stage: MissionStage;
  rewardCash: number;
  briefcaseCollected: boolean;
  missionsCompleted: number;
}

export function createInitialMission(): MissionState {
  return {
    id: 'favor-nada-favoravel',
    title: 'Um Favor Nada Favorável',
    stage: 'find_contact',
    rewardCash: 1500,
    briefcaseCollected: false,
    missionsCompleted: 0,
  };
}

export function resetMission(state: MissionState): void {
  state.stage = 'find_contact';
  state.briefcaseCollected = false;
}

export interface MissionMarker {
  x: number;
  z: number;
  label: string;
  kind: WorldMapMarker['kind'];
  insideDepot: boolean;
}

export function getActiveMissionMarker(state: MissionState): MissionMarker | null {
  switch (state.stage) {
    case 'find_contact':
    case 'return_to_contact':
      return {
        x: WORLD_POIS.missionContact.x,
        z: WORLD_POIS.missionContact.z,
        label: state.stage === 'find_contact' ? 'Toninho do Pix' : 'Entregar ao Toninho',
        kind: 'mission',
        insideDepot: false,
      };
    case 'go_to_depot':
    case 'enter_depot':
      return {
        x: WORLD_POIS.depotDoor.x,
        z: WORLD_POIS.depotDoor.z,
        label: 'Depósito do Zé',
        kind: 'mission',
        insideDepot: false,
      };
    case 'grab_briefcase':
      return {
        x: 0,
        z: -7.0,
        label: 'Maleta do Caderninho',
        kind: 'mission',
        insideDepot: true,
      };
    case 'escape_police':
    case 'completed':
      return null;
  }
}

export function toMissionHudSnapshot(state: MissionState): MissionHudSnapshot | null {
  if (state.stage === 'completed') return null;

  switch (state.stage) {
    case 'find_contact':
      return {
        id: state.id,
        title: state.title,
        objective: 'Fale com Toninho do Pix no beco ao lado do Boteco.',
        stepIndex: 1,
        totalSteps: 5,
        rewardCash: state.rewardCash,
      };
    case 'go_to_depot':
      return {
        id: state.id,
        title: state.title,
        objective: 'Vá até o Depósito do Zé na Zona Portuária.',
        stepIndex: 2,
        totalSteps: 5,
        rewardCash: state.rewardCash,
      };
    case 'enter_depot':
      return {
        id: state.id,
        title: state.title,
        objective: 'Entre no Depósito do Zé pela porta iluminada.',
        stepIndex: 2,
        totalSteps: 5,
        rewardCash: state.rewardCash,
      };
    case 'grab_briefcase':
      return {
        id: state.id,
        title: state.title,
        objective: 'Enfrente os capangas e pegue a Maleta do Caderninho.',
        stepIndex: 3,
        totalSteps: 5,
        rewardCash: state.rewardCash,
      };
    case 'escape_police':
      return {
        id: state.id,
        title: state.title,
        objective: 'Saia do depósito e despiste a perseguição da PMVR!',
        stepIndex: 4,
        totalSteps: 5,
        rewardCash: state.rewardCash,
      };
    case 'return_to_contact':
      return {
        id: state.id,
        title: state.title,
        objective: 'Entregue a maleta ao Toninho do Pix em Copabacana.',
        stepIndex: 5,
        totalSteps: 5,
        rewardCash: state.rewardCash,
      };
  }
}

export function onTalkToMissionContact(state: MissionState): { advanced: boolean; message: string; reward: number } {
  if (state.stage === 'find_contact') {
    state.stage = 'go_to_depot';
    return {
      advanced: true,
      message:
        '“Fala, Caio! Esqueci meu caderninho de fiado no Depósito do Zé lá na Zona Portuária. Traz a maleta dourada pra mim que o pix de R$ 1.500 cai na hora!”',
      reward: 0,
    };
  }
  if (state.stage === 'return_to_contact') {
    state.stage = 'completed';
    state.missionsCompleted++;
    return {
      advanced: true,
      message:
        '“Boa demais, patrão! O bairro inteiro te agradece (menos os devedores). R$ 1.500 na conta e passe livre na Garagem do Chinelão!”',
      reward: state.rewardCash,
    };
  }
  if (state.stage === 'completed') {
    return {
      advanced: false,
      message: '“Por hoje tá suave, Caio! Curte a cidade, pilota uns carrões e fica longe da PMVR.”',
      reward: 0,
    };
  }
  return {
    advanced: false,
    message: '“Corre lá no Depósito do Zé no Porto Sul e traz a maleta dourada!”',
    reward: 0,
  };
}

export function onEnterDepotInterior(state: MissionState): boolean {
  if (state.stage === 'go_to_depot' || state.stage === 'enter_depot') {
    state.stage = 'grab_briefcase';
    return true;
  }
  return false;
}

export function onPickupBriefcase(state: MissionState): boolean {
  if (state.stage === 'grab_briefcase') {
    state.briefcaseCollected = true;
    state.stage = 'escape_police';
    return true;
  }
  return false;
}

export function stepMissionProximity(
  state: MissionState,
  playerX: number,
  playerZ: number,
  insideInterior: boolean,
  wantedStars: number,
): boolean {
  if (state.stage === 'go_to_depot' && !insideInterior) {
    const d = Math.hypot(playerX - WORLD_POIS.depotDoor.x, playerZ - WORLD_POIS.depotDoor.z);
    if (d < 16) {
      state.stage = 'enter_depot';
      return true;
    }
  }
  if (state.stage === 'escape_police' && !insideInterior && wantedStars === 0) {
    state.stage = 'return_to_contact';
    return true;
  }
  return false;
}
