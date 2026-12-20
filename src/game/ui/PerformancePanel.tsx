import type { GraphicsQuality, PerformanceSnapshot } from '../core/types';

interface PerformancePanelProps {
  data: PerformanceSnapshot;
}

const GAIT_LABELS: Record<PerformanceSnapshot['gait'], string> = {
  idle: 'Parado',
  walk: 'Andando',
  run: 'Correndo',
  air: 'No ar',
  driving: 'Dirigindo',
};

const SURFACE_LABELS: Record<PerformanceSnapshot['surface'], string> = {
  sand: 'Areia',
  boardwalk: 'Calçadão',
  asphalt: 'Asfalto',
  sidewalk: 'Passeio',
  slope: 'Encosta',
  cobble: 'Paralelepípedo',
  concrete: 'Concreto',
  interior: 'Interior',
};

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
};

export function PerformancePanel({ data }: PerformancePanelProps) {
  return (
    <aside
      aria-label="Diagnóstico de desempenho"
      data-testid="diagnostics-panel"
      className="pointer-events-auto mt-1 w-76 rounded-[3px] bg-[#171412]/94 border border-[#f5e7cf]/25 px-4 py-3 shadow-[0_6px_20px_rgba(10,8,6,0.55)] font-mono text-xs text-[#f6efe2] tabular-nums"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-[#f5e7cf]/15 pb-1.5 mb-2">
        <span className="font-sans font-semibold text-[11px] tracking-wider uppercase text-[#f5b841] whitespace-nowrap">
          Diagnóstico
        </span>
        <span className="text-[11px] text-[#d5cbb9] whitespace-nowrap">{data.rendererLabel}</span>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-y-1 gap-x-4 text-[11px]">
        <dt className="text-[#b8ae9c] whitespace-nowrap">FPS</dt>
        <dd className="text-right font-semibold text-[#fff7ea] whitespace-nowrap">{data.fps}</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Quadro</dt>
        <dd className="text-right whitespace-nowrap">{data.frameMs.toFixed(1)} ms</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Draw calls</dt>
        <dd className="text-right whitespace-nowrap">{data.drawCalls}</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Triângulos</dt>
        <dd className="text-right whitespace-nowrap">{data.triangles.toLocaleString('pt-BR')}</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Geometrias</dt>
        <dd className="text-right whitespace-nowrap">{data.geometries}</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Texturas</dt>
        <dd className="text-right whitespace-nowrap">{data.textures}</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Chunks ativos</dt>
        <dd className="text-right whitespace-nowrap">
          {data.activeChunks} ({data.loadedChunkGroups} grupos)
        </dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">NPCs (perto/méd)</dt>
        <dd className="text-right whitespace-nowrap">
          {data.npcsNear}/{data.npcsMid} de {data.npcsTotal}
        </dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Veículos / PMVR</dt>
        <dd className="text-right whitespace-nowrap">
          {data.vehiclesActive}/{data.vehiclesTotal} · {data.policeActive} pol.
        </dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Qualidade</dt>
        <dd className="text-right whitespace-nowrap">{QUALITY_LABELS[data.quality]}</dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Estado</dt>
        <dd className="text-right whitespace-nowrap">
          {GAIT_LABELS[data.gait]} · {SURFACE_LABELS[data.surface]}
        </dd>

        <dt className="text-[#b8ae9c] whitespace-nowrap">Posição</dt>
        <dd className="text-right whitespace-nowrap">
          {data.playerX.toFixed(1)}, {data.playerY.toFixed(1)}, {data.playerZ.toFixed(1)}
        </dd>
      </dl>
    </aside>
  );
}
