export type ControlAction =
  | 'interact'
  | 'vehicleEnter'
  | 'aimToggle'
  | 'fireKey'
  | 'nextTarget'
  | 'unlockTarget'
  | 'reload'
  | 'horn'
  | 'openMap'
  | 'cycleCamera'
  | 'recenterCamera'
  | 'toggleMute';

export type KeybindConfig = Record<ControlAction, string>;

export const CONTROL_ACTION_LABELS: Record<ControlAction, string> = {
  interact: 'Interagir / Conversar / Portas',
  vehicleEnter: 'Entrar / Roubar / Sair do veículo',
  aimToggle: 'Ativar / Desativar mira (ou segure Botão Dir.)',
  fireKey: 'Disparar (ou Botão Esq. armado)',
  nextTarget: 'Alternar alvo travado',
  unlockTarget: 'Destravar alvo (mira livre)',
  reload: 'Recarregar arma',
  horn: 'Buzina / Sirene (no veículo)',
  openMap: 'Abrir Mapa do Mundo',
  cycleCamera: 'Alternar distância da câmera',
  recenterCamera: 'Centralizar câmera atrás',
  toggleMute: 'Silenciar / Ativar áudio',
};

export const DEFAULT_KEYBINDS: KeybindConfig = {
  interact: 'KeyE',
  vehicleEnter: 'KeyF',
  aimToggle: 'KeyV',
  fireKey: 'KeyJ',
  nextTarget: 'Tab',
  unlockTarget: 'KeyX',
  reload: 'KeyR',
  horn: 'KeyH',
  openMap: 'KeyM',
  cycleCamera: 'KeyC',
  recenterCamera: 'KeyQ',
  toggleMute: 'KeyN',
};

const STORAGE_KEY = 'vice_rio_keybinds_v3';

export function loadKeybinds(): KeybindConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_KEYBINDS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEYBINDS };
    const parsed = JSON.parse(raw) as Partial<Record<ControlAction, string>>;
    const result: KeybindConfig = { ...DEFAULT_KEYBINDS };
    (Object.keys(DEFAULT_KEYBINDS) as ControlAction[]).forEach((action) => {
      const code = parsed[action];
      if (typeof code === 'string' && code.length > 0 && code.length < 24) {
        result[action] = code;
      }
    });
    return result;
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
}

export type KeybindAction = ControlAction;
export const KEYBIND_LABELS = CONTROL_ACTION_LABELS;

export function resetKeybinds(): KeybindConfig {
  return { ...DEFAULT_KEYBINDS };
}

export function saveKeybinds(config: KeybindConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota/private-mode errors
  }
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'Espaço';
  if (code === 'Escape') return 'Esc';
  if (code === 'Tab') return 'Tab';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code;
}
