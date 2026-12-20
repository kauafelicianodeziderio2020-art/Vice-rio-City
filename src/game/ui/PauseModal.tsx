import { useEffect, useState } from 'react';
import {
  formatKeyCode,
  KEYBIND_LABELS,
  type KeybindAction,
  type KeybindConfig,
} from '../core/controls';
import type { ControlModePreference } from '../core/device';
import type { EconomyTransaction } from '../economy/EconomySystem';
import type { CampaignSummaryView, GraphicsQuality, PauseStats, TimeOfDayPreset } from '../core/types';

interface PauseModalProps {
  stats: PauseStats;
  quality: GraphicsQuality;
  timeOfDay: TimeOfDayPreset;
  autoCycleTime: boolean;
  musicEnabled: boolean;
  keybinds: KeybindConfig;
  mouseSensitivity: number;
  controlMode: ControlModePreference;
  detectedMobile: boolean;
  storyChapter: number;
  campaignSummary: CampaignSummaryView;
  transactions: EconomyTransaction[];
  activitiesCompleted: number;
  onQualityChange: (quality: GraphicsQuality) => void;
  onTimeOfDayChange: (timeOfDay: TimeOfDayPreset) => void;
  onAutoCycleTimeChange: (enabled: boolean) => void;
  onToggleMusic: () => void;
  onMouseSensitivityChange: (value: number) => void;
  onControlModeChange: (mode: ControlModePreference) => void;
  onSetKeybind: (action: KeybindAction, code: string) => void;
  onResetKeybinds: () => void;
  onManualSave: () => boolean;
  onNewGame: () => void;
  onResume: () => void;
  onReset: () => void;
  onReturnTitle: () => void;
}

const QUALITY_OPTIONS: { value: GraphicsQuality; label: string }[] = [
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Alta' },
];

const TIME_OPTIONS: { value: TimeOfDayPreset; label: string }[] = [
  { value: 'dawn', label: 'Manhã' },
  { value: 'noon', label: 'Meio-dia' },
  { value: 'afternoon', label: 'Tarde' },
  { value: 'sunset', label: 'Pôr do sol' },
  { value: 'night', label: 'Noite' },
];

const BIND_ACTIONS = Object.keys(KEYBIND_LABELS) as KeybindAction[];

function storyChapterLabel(chapter: number): string {
  if (chapter <= 1) return 'Cap. 1 · Um Favor Nada Favorável';
  if (chapter === 2) return 'Cap. 2 · Reunião que Virou B.O.';
  if (chapter === 3) return 'Cap. 3 · O Último Trem do Porto';
  return 'Arco principal concluído';
}

export function PauseModal({
  stats,
  quality,
  timeOfDay,
  autoCycleTime,
  musicEnabled,
  keybinds,
  mouseSensitivity,
  controlMode,
  detectedMobile,
  storyChapter,
  campaignSummary,
  transactions,
  activitiesCompleted,
  onQualityChange,
  onTimeOfDayChange,
  onAutoCycleTimeChange,
  onToggleMusic,
  onMouseSensitivityChange,
  onControlModeChange,
  onSetKeybind,
  onResetKeybinds,
  onManualSave,
  onNewGame,
  onResume,
  onReset,
  onReturnTitle,
}: PauseModalProps) {
  const [tab, setTab] = useState<'resumo' | 'campanha' | 'progresso' | 'controles'>('resumo');
  const activeAct =
    campaignSummary.acts.find((a) => a.missions.some((m) => m.status === 'active'))?.act ?? 1;
  const [expandedAct, setExpandedAct] = useState<number>(activeAct);
  const [listening, setListening] = useState<KeybindAction | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        onSetKeybind(listening, e.code);
      }
      setListening(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listening, onSetKeybind]);

  const handleSaveClick = () => {
    const ok = onManualSave();
    setSaveFeedback(ok ? 'Progresso salvo no navegador!' : 'Não foi possível salvar.');
    window.setTimeout(() => setSaveFeedback(null), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#14110f]/82 px-4 py-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-lg rounded-[3px] bg-[#1a1614] border-2 border-[#f5e7cf]/30 shadow-[0_14px_40px_rgba(0,0,0,0.65)] p-4 sm:p-5 text-[#fff7ea]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#f5e7cf]/15 pb-3">
          <h2
            id="pause-title"
            className="font-display font-extrabold text-2xl sm:text-3xl tracking-wider uppercase text-[#f5b841] leading-none"
          >
            Pausa
          </h2>
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Seções do menu de pausa">
            {(['resumo', 'campanha', 'progresso', 'controles'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`px-2 py-1 text-[10px] sm:text-[11px] font-bold uppercase rounded-[2px] cursor-pointer ${
                  tab === t ? 'bg-[#f5b841] text-[#171310]' : 'bg-[#2a2420] text-[#d6cbb8]'
                }`}
              >
                {t === 'resumo'
                  ? 'Resumo'
                  : t === 'campanha'
                    ? 'Campanha'
                    : t === 'progresso'
                      ? 'Progresso'
                      : 'Controles'}
              </button>
            ))}
          </div>
        </div>

        {tab === 'resumo' && (
          <>
            <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 py-3.5 border-b border-[#f5e7cf]/15 tabular-nums">
              <div className="col-span-2">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Local</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea] truncate">
                  {stats.districtName}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Dinheiro</p>
                <p className="mt-0.5 text-sm font-semibold text-[#67e097]">
                  R$ {stats.cash.toLocaleString('pt-BR')}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Bairros</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea]">
                  {stats.discoveredDistricts}/{stats.totalDistricts}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Missões</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea]">
                  {stats.missionsDone}/{campaignSummary.totalCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Garagem</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea]">
                  {stats.garageCount}/{stats.garageMax}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Distância</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea]">{stats.distanceMeters} m</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">NPCs</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea]">{stats.npcsActive}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Veículos</p>
                <p className="mt-0.5 text-sm font-semibold text-[#fff7ea]">{stats.vehiclesActive}</p>
              </div>
            </div>

            <div className="py-3.5 border-b border-[#f5e7cf]/15 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#d6cbb8]">
                  Qualidade gráfica
                </span>
                <div className="inline-flex rounded-[3px] border border-[#f5e7cf]/25 overflow-hidden">
                  {QUALITY_OPTIONS.map((opt) => {
                    const active = quality === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onQualityChange(opt.value);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#f5b841] text-[#171310]'
                            : 'bg-[#241f1c] text-[#e7dcc9] hover:bg-[#322b26]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#d6cbb8]">
                  Horário
                </span>
                <div className="inline-flex flex-wrap rounded-[3px] border border-[#f5e7cf]/25 overflow-hidden">
                  {TIME_OPTIONS.map((opt) => {
                    const active = timeOfDay === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onTimeOfDayChange(opt.value);
                        }}
                        className={`px-2 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#f5b841] text-[#171310]'
                            : 'bg-[#241f1c] text-[#e7dcc9] hover:bg-[#322b26]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  aria-pressed={autoCycleTime}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onAutoCycleTimeChange(!autoCycleTime);
                  }}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] border text-[11px] font-semibold cursor-pointer ${
                    autoCycleTime
                      ? 'bg-[#f5b841]/20 border-[#f5b841] text-[#ffd659]'
                      : 'bg-[#241f1c] border-[#f5e7cf]/20 text-[#d6cbb8] hover:bg-[#322b26]'
                  }`}
                >
                  <span>Ciclo automático</span>
                  <span className="font-mono text-[10px] uppercase">
                    {autoCycleTime ? 'On' : 'Off'}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={musicEnabled}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMusic();
                  }}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] border text-[11px] font-semibold cursor-pointer ${
                    musicEnabled
                      ? 'bg-[#f5b841]/20 border-[#f5b841] text-[#ffd659]'
                      : 'bg-[#241f1c] border-[#f5e7cf]/20 text-[#d6cbb8] hover:bg-[#322b26]'
                  }`}
                >
                  <span>Música ambiente</span>
                  <span className="font-mono text-[10px] uppercase">
                    {musicEnabled ? 'On' : 'Off'}
                  </span>
                </button>
              </div>
            </div>
            <p className="pt-2.5 text-[11px] text-[#c7bca8] leading-snug">
              Dica: <span className="text-[#f5b841] font-mono">1–4</span> troca armas · <span className="text-[#f5b841] font-mono">Botão Dir./V</span> mira · <span className="text-[#f5b841] font-mono">M</span> abre Mapa Oficial e Tático.
            </p>
          </>
        )}

        {tab === 'campanha' && (
          <div className="py-3 border-b border-[#f5e7cf]/15 space-y-2.5" data-testid="pause-campaign-panel">
            <div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wide text-[#f5b841]">
                  {campaignSummary.title}
                </span>
                <span className="font-mono text-[#67e097] font-bold tabular-nums">
                  {campaignSummary.completedCount}/{campaignSummary.totalCount} missões
                </span>
              </div>
              <div className="mt-1 h-2 w-full rounded-[2px] bg-[#0e0c0a] border border-[#f5e7cf]/20 overflow-hidden">
                <div
                  className="h-full bg-[#67e097]"
                  style={{
                    width: `${Math.round((campaignSummary.completedCount / Math.max(1, campaignSummary.totalCount)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {campaignSummary.endingTitle ? (
              <div className="rounded-[2px] bg-[#213024] border border-[#67e097]/50 p-2.5 text-xs">
                <p className="font-bold text-[#67e097] uppercase">{campaignSummary.endingTitle}</p>
                <p className="mt-0.5 text-[11px] text-[#e6f5ea] leading-snug">
                  {campaignSummary.endingSummary}
                </p>
              </div>
            ) : (
              <div className="rounded-[2px] bg-[#241f1b] border-l-2 border-[#f5b841] p-2 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Missão atual</p>
                <p className="font-bold text-[#fff7ea]">{campaignSummary.activeMissionTitle}</p>
                <p className="mt-0.5 text-[11px] text-[#d6cbb8] leading-snug">
                  {campaignSummary.activeObjective}
                </p>
              </div>
            )}

            <div className="max-h-52 sm:max-h-64 overflow-y-auto pr-1 space-y-1.5">
              {campaignSummary.acts.map((act) => {
                const isOpen = expandedAct === act.act;
                return (
                  <div key={act.act} className="rounded-[2px] border border-[#f5e7cf]/15 bg-[#201c19]">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setExpandedAct(isOpen ? 0 : act.act)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs font-bold text-[#fff7ea] hover:bg-[#2a2420] cursor-pointer"
                    >
                      <span className="truncate">{act.title}</span>
                      <span className="font-mono text-[10px] text-[#f5b841] tabular-nums whitespace-nowrap">
                        {act.completed}/{act.total}
                      </span>
                    </button>
                    {isOpen && (
                      <ul className="border-t border-[#f5e7cf]/10 px-2.5 py-1.5 space-y-1 text-[11px]">
                        {act.missions.map((m) => (
                          <li key={m.id} className="flex items-start justify-between gap-2">
                            <span
                              className={
                                m.status === 'completed'
                                  ? 'text-[#67e097] line-through'
                                  : m.status === 'active'
                                    ? 'text-[#f5b841] font-bold'
                                    : 'text-[#9b9080]'
                              }
                            >
                              {m.status === 'completed' ? '✓ ' : m.status === 'active' ? '▶ ' : '• '}
                              M{m.id}. {m.title}
                            </span>
                            <span className="text-[10px] text-[#b7ac9a] whitespace-nowrap">
                              {m.hasChoice ? 'Escolha · ' : ''}
                              {m.districtLabel.split('/')[0].trim()}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {campaignSummary.choicesMade.length > 0 && (
              <div className="text-[11px] space-y-0.5 pt-1 border-t border-[#f5e7cf]/10">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Decisões tomadas</p>
                {campaignSummary.choicesMade.map((c) => (
                  <p key={c.missionId} className="text-[#e2d7c5] truncate">
                    <span className="text-[#f5b841] font-semibold">M{c.missionId}:</span> {c.optionLabel}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'progresso' && (
          <div className="py-3 border-b border-[#f5e7cf]/15 space-y-3">
            <div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-bold text-[#f5b841]">{stats.rankTitle}</span>
                <span className="font-mono text-[#e6dac6] tabular-nums">{stats.reputation} Rep</span>
              </div>
              <div className="mt-1 h-2 w-full rounded-[2px] bg-[#0e0c0a] border border-[#f5e7cf]/20 overflow-hidden">
                <div
                  className="h-full bg-[#f5b841]"
                  style={{ width: `${Math.round(stats.rankProgress * 100)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="rounded-[2px] bg-[#241f1b] border border-[#f5e7cf]/15 p-2">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">História</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#fff7ea] leading-snug">
                  {storyChapterLabel(storyChapter)}
                </p>
              </div>
              <div className="rounded-[2px] bg-[#241f1b] border border-[#f5e7cf]/15 p-2">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Imóveis &amp; Garagem</p>
                <p className="mt-0.5 text-xs font-semibold text-[#67e097]">
                  {stats.propertiesOwned}/{stats.propertiesTotal} imóveis · {stats.garageCount}/{stats.garageMax} vagas
                </p>
              </div>
              <div className="rounded-[2px] bg-[#241f1b] border border-[#f5e7cf]/15 p-2">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Ganhos / Gastos</p>
                <p className="mt-0.5 font-mono text-[11px] text-[#fff7ea]">
                  <span className="text-[#67e097]">+{stats.totalEarned.toLocaleString('pt-BR')}</span>
                  {' / '}
                  <span className="text-[#ef6854]">-{stats.totalSpent.toLocaleString('pt-BR')}</span>
                </p>
              </div>
              <div className="rounded-[2px] bg-[#241f1b] border border-[#f5e7cf]/15 p-2">
                <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a]">Atividades</p>
                <p className="mt-0.5 font-mono text-xs text-[#fff7ea]">{activitiesCompleted} concluídas</p>
              </div>
              <div className="col-span-2 rounded-[2px] bg-[#241f1b] border border-[#f5b841]/30 p-2 flex items-center justify-between">
                <p className="text-[10px] uppercase tracking-wider text-[#ffd659]">Boletos Dourados</p>
                <p className="font-mono text-xs font-bold text-[#ffd659]">
                  {stats.collectiblesFound}/{stats.collectiblesTotal}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#b7ac9a] mb-1">
                Últimas movimentações
              </p>
              {transactions.length === 0 ? (
                <p className="text-[11px] text-[#9b9080] italic">Nenhuma transação ainda.</p>
              ) : (
                <ul className="space-y-1 max-h-28 overflow-y-auto pr-1 text-[11px]">
                  {transactions.map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between gap-2 text-[#e2d7c5]">
                      <span className="truncate">{tx.label}</span>
                      <span
                        className={`font-mono font-bold tabular-nums whitespace-nowrap ${
                          tx.amount >= 0 ? 'text-[#67e097]' : 'text-[#ef6854]'
                        }`}
                      >
                        {tx.amount >= 0 ? '+' : ''}R$ {tx.amount.toLocaleString('pt-BR')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSaveClick}
                className="py-1.5 text-xs font-bold rounded-[2px] bg-[#2ecc71] text-[#102016] hover:bg-[#3ad97d] cursor-pointer"
              >
                Salvar agora
              </button>
              <button
                type="button"
                onClick={onNewGame}
                className="py-1.5 text-xs font-semibold rounded-[2px] bg-[#3a2220] text-[#ffb3a8] border border-[#e64b3c]/40 hover:bg-[#4a2b28] cursor-pointer"
              >
                Novo jogo
              </button>
            </div>
            {saveFeedback && (
              <p className="text-center text-[11px] font-semibold text-[#67e097]">{saveFeedback}</p>
            )}
          </div>
        )}

        {tab === 'controles' && (
          <div className="py-3 border-b border-[#f5e7cf]/15 space-y-3">
            <div className="rounded-[2px] bg-[#241f1b] border border-[#f5e7cf]/15 p-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#fff7ea]">Modo de controle</span>
                <div
                  className="inline-flex rounded-[3px] border border-[#f5e7cf]/25 overflow-hidden"
                  role="group"
                  aria-label="Modo de controle"
                >
                  {(
                    [
                      { value: 'auto', label: 'Auto' },
                      { value: 'desktop', label: 'Desktop' },
                      { value: 'mobile', label: 'Celular' },
                    ] as const
                  ).map((opt) => {
                    const active = controlMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        data-testid={`control-mode-${opt.value}`}
                        onClick={() => onControlModeChange(opt.value)}
                        className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-[#f5b841] text-[#171310]'
                            : 'bg-[#1a1614] text-[#e7dcc9] hover:bg-[#322b26]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-1 text-[10px] text-[#c7bca8] leading-snug">
                Detectado automaticamente:{' '}
                <span className="font-semibold text-[#f5b841]">
                  {detectedMobile ? 'Celular (Toque)' : 'Desktop (Teclado e Mouse)'}
                </span>
              </p>
            </div>

            <div className="rounded-[2px] bg-[#241f1b] border border-[#f5e7cf]/15 p-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="mouse-sens-slider" className="font-semibold text-[#fff7ea]">
                  Sensibilidade da câmera
                </label>
                <span className="font-mono text-[#f5b841] tabular-nums">
                  {mouseSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                id="mouse-sens-slider"
                type="range"
                min={0.25}
                max={2.5}
                step={0.05}
                value={mouseSensitivity}
                onChange={(e) => onMouseSensitivityChange(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#f5b841] cursor-pointer"
              />
              {controlMode === 'mobile' || (controlMode === 'auto' && detectedMobile) ? (
                <p className="mt-1 text-[10px] text-[#c7bca8] leading-snug">
                  Use o analógico esquerdo para andar e deslize o dedo no lado direito da tela para girar a câmera.
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-[#c7bca8] leading-snug">
                  Clique na tela durante o jogo para travar o mouse (Pointer Lock) e girar a câmera livremente sem bordas. Pressione <span className="font-mono text-[#f5b841]">Esc</span> para liberar o cursor.
                </p>
              )}
            </div>

            {!(controlMode === 'mobile' || (controlMode === 'auto' && detectedMobile)) && (
              <>
                <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1 text-xs">
                  {BIND_ACTIONS.map((action) => (
                    <li key={action} className="flex items-center justify-between gap-3">
                      <span className="text-[#e2d7c5]">{KEYBIND_LABELS[action]}</span>
                      <button
                        type="button"
                        onClick={() => setListening(action)}
                        className={`min-w-20 px-2 py-1 rounded-[2px] border font-mono text-[11px] font-bold cursor-pointer ${
                          listening === action
                            ? 'border-[#ffd026] bg-[#ffd026] text-[#14110f]'
                            : 'border-[#f5e7cf]/25 bg-[#241f1c] text-[#f5b841] hover:bg-[#322b26]'
                        }`}
                      >
                        {listening === action ? 'Tecle...' : formatKeyCode(keybinds[action])}
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={onResetKeybinds}
                  className="w-full py-1.5 text-[11px] font-semibold text-[#e6dac6] bg-[#2a2420] hover:bg-[#38302b] rounded-[2px] border border-[#f5e7cf]/20 cursor-pointer"
                >
                  Restaurar teclas padrão
                </button>
              </>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full py-2.5 px-4 bg-[#f5b841] hover:bg-[#ffca5c] text-[#171310] font-display font-extrabold text-xl tracking-widest uppercase rounded-[3px] border border-[#171310] cursor-pointer"
          >
            Continuar
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReset();
              }}
              className="py-2 px-3 bg-[#2a2420] hover:bg-[#38302b] text-[#fff4e2] text-xs font-medium rounded-[3px] border border-[#f5e7cf]/20 cursor-pointer"
            >
              Reiniciar posição
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="py-2 px-3 bg-[#2a2420] hover:bg-[#38302b] text-[#fff4e2] text-xs font-medium rounded-[3px] border border-[#f5e7cf]/20 cursor-pointer"
            >
              Tela inicial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
