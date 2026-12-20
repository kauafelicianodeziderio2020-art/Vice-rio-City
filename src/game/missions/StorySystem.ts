import type { MissionHudSnapshot } from '../core/types';
import { WORLD_POIS } from '../world/CityLayout';
import { RIO_HALF_ISLAND_POIS } from '../world/RioGeography';
import { SECOND_CITY_POIS } from '../world/SecondCityLayout';

export type StoryChapter = 1 | 2 | 3 | 4; // 4 = arc completed

export interface StoryCharacter {
  id: 'toninho' | 'bia' | 'valdir';
  name: string;
  role: string;
  x: number;
  z: number;
  shirtColor: string;
}

export const STORY_CHARACTERS: Record<StoryCharacter['id'], StoryCharacter> = {
  toninho: {
    id: 'toninho',
    name: 'Toninho do Pix',
    role: 'Contato do Bairro',
    x: WORLD_POIS.missionContact.x,
    z: WORLD_POIS.missionContact.z,
    shirtColor: '#f5b841',
  },
  bia: {
    id: 'bia',
    name: 'Dra. Bia Startup',
    role: 'Fundadora no Coworking',
    x: SECOND_CITY_POIS.cafeDoor.x + 6.0,
    z: SECOND_CITY_POIS.cafeDoor.z + 0.8,
    shirtColor: '#36c2b4',
  },
  valdir: {
    id: 'valdir',
    name: 'Seu Valdir das Docas',
    role: 'Mestre do Porto Velho',
    x: -95.2,
    z: -12.8,
    shirtColor: '#c95c3f',
  },
};

export interface StoryState {
  chapter: StoryChapter; // starts at 2 once Mission 1 completes
  ch2Stage: 'talk_bia' | 'get_spreadsheet' | 'return_bia' | 'done';
  ch3Stage: 'talk_valdir' | 'drive_cristo' | 'done';
  chaptersCompleted: number;
}

export function createInitialStoryState(): StoryState {
  return {
    chapter: 1,
    ch2Stage: 'talk_bia',
    ch3Stage: 'talk_valdir',
    chaptersCompleted: 0,
  };
}

export function advanceAfterChapter1(state: StoryState): void {
  if (state.chapter === 1) {
    state.chapter = 2;
    state.chaptersCompleted = Math.max(state.chaptersCompleted, 1);
  }
}

export function getStoryMarker(state: StoryState): {
  x: number;
  z: number;
  label: string;
  kind: 'mission';
} | null {
  if (state.chapter === 2) {
    if (state.ch2Stage === 'talk_bia' || state.ch2Stage === 'return_bia') {
      return {
        x: STORY_CHARACTERS.bia.x,
        z: STORY_CHARACTERS.bia.z,
        label: state.ch2Stage === 'talk_bia' ? 'Dra. Bia Startup' : 'Entregar planilha à Bia',
        kind: 'mission',
      };
    }
    if (state.ch2Stage === 'get_spreadsheet') {
      return {
        x: RIO_HALF_ISLAND_POIS.maracana.x,
        z: RIO_HALF_ISLAND_POIS.maracana.z + 48,
        label: 'Planilha no Maracanã',
        kind: 'mission',
      };
    }
  }

  if (state.chapter === 3) {
    if (state.ch3Stage === 'talk_valdir') {
      return {
        x: STORY_CHARACTERS.valdir.x,
        z: STORY_CHARACTERS.valdir.z,
        label: 'Seu Valdir das Docas',
        kind: 'mission',
      };
    }
    if (state.ch3Stage === 'drive_cristo') {
      return {
        x: RIO_HALF_ISLAND_POIS.cristo.x,
        z: RIO_HALF_ISLAND_POIS.cristo.z + 18,
        label: 'Mirante do Cristo da Esperança',
        kind: 'mission',
      };
    }
  }
  return null;
}

export function toStoryHudSnapshot(state: StoryState): MissionHudSnapshot | null {
  if (state.chapter === 2) {
    if (state.ch2Stage === 'talk_bia') {
      return {
        id: 'cap-2-reuniao',
        title: 'Cap. 2 · Reunião que Virou B.O.',
        objective: 'Fale com Dra. Bia Startup perto do Coworking do Pix (atravesse a Ponte).',
        stepIndex: 1,
        totalSteps: 3,
        rewardCash: 2200,
      };
    }
    if (state.ch2Stage === 'get_spreadsheet') {
      return {
        id: 'cap-2-reuniao',
        title: 'Cap. 2 · Reunião que Virou B.O.',
        objective: 'Recupere a Planilha do Boleto na esplanada do Estádio Maracanã.',
        stepIndex: 2,
        totalSteps: 3,
        rewardCash: 2200,
      };
    }
    if (state.ch2Stage === 'return_bia') {
      return {
        id: 'cap-2-reuniao',
        title: 'Cap. 2 · Reunião que Virou B.O.',
        objective: 'Leve a planilha de volta para Dra. Bia no Coworking do Pix.',
        stepIndex: 3,
        totalSteps: 3,
        rewardCash: 2200,
      };
    }
  }

  if (state.chapter === 3) {
    if (state.ch3Stage === 'talk_valdir') {
      return {
        id: 'cap-3-cristo',
        title: 'Cap. 3 · O Último Trem do Porto',
        objective: 'Encontre Seu Valdir na Zona Portuária.',
        stepIndex: 1,
        totalSteps: 2,
        rewardCash: 3500,
      };
    }
    if (state.ch3Stage === 'drive_cristo') {
      return {
        id: 'cap-3-cristo',
        title: 'Cap. 3 · O Último Trem do Porto',
        objective: 'Suba até o mirante do Cristo da Esperança para encontrar o contato final.',
        stepIndex: 2,
        totalSteps: 2,
        rewardCash: 3500,
      };
    }
  }

  return null;
}

export function onTalkToStoryCharacter(
  state: StoryState,
  charId: 'bia' | 'valdir',
): { advanced: boolean; message: string; rewardCash: number; repBonus: number; completedChapter?: number } {
  if (charId === 'bia' && state.chapter === 2) {
    if (state.ch2Stage === 'talk_bia') {
      state.ch2Stage = 'get_spreadsheet';
      return {
        advanced: true,
        message:
          '“Caio! Toninho disse que você resolve tudo sem chorar no Slack. Perdemos a Planilha do Boleto perto da esplanada do Maracanã. Traz ela que eu te pago R$ 2.200 no Pix!”',
        rewardCash: 0,
        repBonus: 25,
      };
    }
    if (state.ch2Stage === 'return_bia') {
      state.ch2Stage = 'done';
      state.chapter = 3;
      state.chaptersCompleted = Math.max(state.chaptersCompleted, 2);
      return {
        advanced: true,
        message:
          '“Salvou o trimestre e o café da firma! R$ 2.200 na conta. Seu Valdir lá nas docas quer falar contigo sobre um assunto sério da cidade.”',
        rewardCash: 2200,
        repBonus: 180,
        completedChapter: 2,
      };
    }
    return {
      advanced: false,
      message: '“Corre lá no Maracanã! Sem aquela planilha o departamento vira meme.”',
      rewardCash: 0,
      repBonus: 0,
    };
  }

  if (charId === 'valdir' && state.chapter === 3 && state.ch3Stage === 'talk_valdir') {
    state.ch3Stage = 'drive_cristo';
    return {
      advanced: true,
      message:
        '“Escuta bem, garoto: o porto tá quieto demais hoje. Antes de escolher um lado em Vice Rio City, sobe até o Cristo da Esperança e olha a cidade de cima. Te pago R$ 3.500 quando concluir a entrega.”',
      rewardCash: 0,
      repBonus: 35,
    };
  }

  return {
    advanced: false,
    message: '“Segue firme no corre, Caio. Vice Rio não espera ninguém.”',
    rewardCash: 0,
    repBonus: 0,
  };
}

export function stepStoryProximity(
  state: StoryState,
  x: number,
  z: number,
): { event: 'spreadsheet' | 'cristo_done' | null; message: string; rewardCash: number; repBonus: number } {
  if (state.chapter === 2 && state.ch2Stage === 'get_spreadsheet') {
    const mx = RIO_HALF_ISLAND_POIS.maracana.x;
    const mz = RIO_HALF_ISLAND_POIS.maracana.z + 48;
    if (Math.hypot(x - mx, z - mz) <= 12) {
      state.ch2Stage = 'return_bia';
      return {
        event: 'spreadsheet',
        message: 'Planilha do Boleto recuperada na esplanada do Maracanã! Volte para Dra. Bia no Coworking.',
        rewardCash: 0,
        repBonus: 40,
      };
    }
  }
  if (state.chapter === 3 && state.ch3Stage === 'drive_cristo') {
    const cx = RIO_HALF_ISLAND_POIS.cristo.x;
    const cz = RIO_HALF_ISLAND_POIS.cristo.z + 18;
    if (Math.hypot(x - cx, z - cz) <= 16) {
      state.ch3Stage = 'done';
      state.chapter = 4;
      state.chaptersCompleted = 3;
      return {
        event: 'cristo_done',
        message:
          'Do alto do Cristo da Esperança você domina Copacabana, Ipanemão, Lebrão e o Maracanã! História inicial concluída (+R$ 3.500 e +300 Rep).',
        rewardCash: 3500,
        repBonus: 300,
      };
    }
  }
  return { event: null, message: '', rewardCash: 0, repBonus: 0 };
}
