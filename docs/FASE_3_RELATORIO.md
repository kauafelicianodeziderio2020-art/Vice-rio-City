# City Stories: Vice Rio City — Relatório de Desenvolvimento (Fase 3)

**Data:** 18/12/2026  
**Escopo:** Fase 3 — Expansão, Combate e Gameplay (100% offline, Three.js + React 19 + Vite 8 + Tailwind CSS v4 + WebGL 2)

---

## 1. Sistemas Implementados na Fase 3

### 1.1 Expansão da Cidade
- Grade viária ampliada para **7×4** (`PLAYABLE_BOUNDS: minX = -198, maxX = 198, minZ = -163, maxZ = 26.8`).
- **28 cruzamentos** (9 semaforizados com fases semafóricas exclusivas EW/NS e intervalo *all-red*).
- **18 quarteirões urbanos** posicionados estritamente dentro dos limites viários, sem sobreposição de asfalto.
- **12 bairros principais** (`MAJOR_DISTRICT_IDS`): `copabacana-calcadao`, `zona-portuaria`, `polo-industrial`, `camelodromo-zap`, `centro-praca`, `vila-ipes`, `jardim-carioca`, `leme-boletos`, `distrito-automotivo`, `suburbio-laje`, `santa-gambiarra` e `morro-mirante`.
- **Polo Industrial** (`IndustrialDistrictBuilder`), novos edifícios comerciais/residenciais, **21 grupos de chunks** gerenciados pelo `ChunkManager`, calçadas, becos, praças e encostas com morros integrados ao relevo (`Terrain.ts`).

### 1.2 Mira Travada, Combate e Armas
- Sistema de mira travada inspirado em GTA (`CombatLogic.ts`):
  - Travamento automático no alvo mais próximo/centralizado.
  - Alternância entre alvos (`Tab`).
  - Indicador 3D em losango giratório sobre o alvo travado (`buildTargetIndicator`).
  - Câmera sobre o ombro durante mira (`Botão Dir.` ou `V`).
  - Linha de visão (LOS) ocluída por paredes via `raycastSegment2D`.
- Arsenal fictício com modelos 3D, animações, munição, recarga (`R`), clarão de disparo, pool de traçadores sem alocação por frame (`TracerPool`) e SFX procedural via Web Audio (`SoundEffects.ts`):
  - `1` — **Mãos Livres**
  - `2` — **Pistola Caneta 9**
  - `3` — **Sub Rajadinha 38**
  - `4` — **Escopeta Tira-Teima 12**
- **8 ações reconfiguráveis** na aba `Controles` da pausa (`E`, `F`, `V`, `J`, `Tab`, `R`, `H`, `M`) com persistência em `localStorage` e botão `Restaurar teclas padrão`.

### 1.3 Roubo de Veículos, Direção e Garagem
- Entrada e saída animadas (`F`), sem teletransporte instantâneo para dentro do veículo.
- Roubo de veículos estacionados e ocupados (com ejeção do motorista NPC, reações variadas, identificação `ROUBADO` e aumento do nível de procurado).
- Buzina/sirene (`H`).
- **8 arquétipos de veículos** (`popular`, `taxi`, `sedan`, `van`, `pickup`, `sports`, `moto`, `police`).
- **Garagem do Chinelão** com **4 vagas persistentes** em `localStorage` (com deduplicação por ID).
- **Oficina Martelinho de Ouro** para reparo de veículos (`R$ 150`).

### 1.4 Interiores Acessíveis e Missão Jogável
- **2 interiores mobiliados e caminháveis** (`InteriorBuilder.ts`): `galpao-do-ze` (**Depósito do Zé**) e `bar-ze-boleto` (**Boteco do Zé Boleto**), com colisores sólidos e tapetes de saída.
- Missão completa **"Um Favor Nada Favorável"** (`MissionSystem.ts`):
  1. Encontrar **Toninho do Pix** no beco ao lado do Boteco.
  2. Entrar no Depósito do Zé.
  3. Enfrentar os capangas **Cléber** e **Valdir**.
  4. Pegar a **Maleta do Caderninho** (aciona perseguição policial de 2 estrelas).
  5. Despistar a PMVR e entregar a maleta para receber **`R$ 1.500`**.

### 1.5 IA de NPCs e Sistema Policial (PMVR)
- **35 NPCs externos** + **Toninho do Pix** + **2 capangas internos** + motoristas ejetados dinâmicos.
- Personalidades (`calmo`, `medroso`, `esquentado`, `corajoso`) e reações temporárias (`flee`, `cower`, `aiming`, `ko`) com retorno automático à rotina.
- Sistema de procurado de **0 a 5 estrelas** (`WantedSystem.ts`) com escalada, estado de evasão quando fora de visão e resfriamento gradual até 0.
- Viaturas **PMVR** ativas com giroflex piscante e pulsos de sirene.

### 1.6 Minimapa Local e Mapa Completo do Mundo
- Minimapa local GTA recortado em **92 m** (`MinimapRenderer.ts`), com indicador pulsante de missão, contador `M · X/12`, borda/ícones policiais piscantes.
- Modal expansível **Mapa de Vice Rio City** (`WorldMapModal.tsx`, tecla `M` ou clique no minimapa), com bairros não descobertos ocultos (`???`), legenda de POIs (Missão, Garagem do Chinelão, Oficina Martelinho, Interior acessível, Viatura PMVR, Você) e seta do jogador.

---

## 2. Problemas Estruturais e Bugs Corrigidos

### 2.1 Arquitetura e Tipagem (Compilação / Integração)
- Exportados `resetKeybinds`, `KEYBIND_LABELS` e `KeybindAction` em `/src/game/core/controls.ts`.
- Alinhado schema de `/src/game/core/types.ts` entre `GameEngine`, `GameHud`, `MissionSystem`, `WantedSystem`, `WorldMapModal` e `PerformancePanel`.
- Padronizados `InputManager.isHeld(...)`, `Player.maxHealth = 100`, assinatura e ordem de parâmetros de `TracerPool`, `buildTargetIndicator`, `player.getMuzzleWorldPos()` e `CharacterConfig.bottomColor`.
- Corrigida interpretação de retorno de `raycastSegment2D` (`!hit` para linha de visão livre) nos 3 pontos de chamada (`GameEngine.ts`, `NpcManager.ts`, `TrafficManager.ts`).
- Atualizados testes unitários de `CityLayout`, `Terrain` e `NpcLogic` para a grade 7×4 e atributos de combate/personalidade.

### 2.2 Correções Encontradas nas Verificações em Navegador (Rodadas 1 e 2)
1. **Banca do Fofoca (`StreetProps.ts`):** fileiras de revistas estavam afundadas no painel de fundo; suporte e revistas foram projetados para frente, exibindo as 10 capas coloridas com nitidez (verificado em `p3-r2-play.png`).
2. **IDs de bairros e posição do rótulo no Mapa (`WorldMapModal.tsx`):** `DISTRICT_LABELS` sincronizados com `MAJOR_DISTRICT_IDS` e rótulo `"Copabacana"` deslocado para fora do ícone da porta de interior (verificado em `p3-r2-worldmap.png`).
3. **Contagem inicial de bairros descobertos (`GameEngine.ts`):** semente inicial de `visitedDistricts` ajustada de `'copabacana-oeste'` para `'copabacana-calcadao'`, corrigindo o HUD inicial de `2/12` para `1/12` (verificado em `p3-r2-play.png` e `p3-r2-worldmap.png`).
4. **Sobreposição do HUD no mobile `390×844` (`GameHud.tsx`):** placa superior esquerda estreitada, barra horizontal de armas ocultada abaixo de `sm` e substituída por um dock compacto `2×2` no canto inferior direito (`sm:hidden`), eliminando qualquer sobreposição (verificado em `p3-r2b-mobile.png`).
5. **Bug crítico de soft-lock ao fechar o Mapa (`state.ts`):** `transitionGameState` não permitia transições `'resume'`, `'togglePause'` nem `'returnTitle'` a partir do estado `'map'`. Ao clicar em `Fechar`, o modal sumia mas `document.body.dataset.state` permanecia `'map'`, travando pausa e retomada. Corrigido em `/src/game/core/state.ts` e coberto por novos testes em `state.test.ts` (verificado ao vivo: `map -> playing -> paused -> playing`).

---

## 3. O Que Está Funcionando e O Que Foi Testado

### Testado Automaticamente
- **`compile_applet` (Vite build):** sucesso.
- **`lint_applet` (`tsc --noEmit`):** 0 erros.
- **Testes unitários (`tsx --test`):** **39/39 aprovados (0 falhas)** em 14 arquivos (`ChunkManager`, `CombatLogic`, `introSequence`, `state`, `MissionSystem`, `NpcLogic`, `CollisionSystem`, `Movement`, `WantedSystem`, `CameraMath`, `TrafficLogic`, `DrivingLogic`, `CityLayout`, `Terrain`).

### Testado em Navegador Real (`playwright-cli`, Chromium Headless)
- **Console:** 0 erros, 0 avisos (apenas log informativo do React DevTools).
- **Desktop `1440×900`:**
  - Cena inicial (`?autostart=1`) renderizada corretamente com `M · 1/12`, `Banca do Fofoca` nítida, `Posto Ouro Líquido`, `Boteco do Zé Boleto`, `Cine Gambiarra`, morros, calçadão, NPCs e card da missão.
  - Combate com arma equipada, câmera sobre o ombro, losango vermelho de mira travada, munição `11/60`, estrela policial piscante e NPCs reagindo (Rodada 1).
  - Mapa Completo (`1/12 bairros descobertos`, névoa `???`, POIs, rótulo `"Copabacana"` sem colisão).
  - Fluxo completo **`map -> Fechar -> playing -> Pausar -> paused -> Controles -> Continuar -> playing`**.
  - Modal de Pausa e aba **Controles** (8 teclas reconfiguráveis + botão de restauração).
- **Mobile `390×844`:** layout limpo sem colisões entre placa superior, botões de ação, minimapa e dock `2×2` de armas.

---

## 4. Limitações Atuais e Sistemas Parciais / Não Verificados ao Vivo

- **Taxa de quadros em WebGL por software (SwiftShader):** no ambiente headless sem GPU física, o jogo roda a ~`1 FPS`, o que limita testes longos de condução contínua, perseguições completas e conclusão ponta-a-ponta da missão em tempo real no navegador. (A lógica completa está coberta pelos 39 testes unitários e verificações de cena.)
- **Desempenho em cenas abertas:** com **487 draw calls**, hardware modesto pode sentir gargalo se o jogador ativar qualidade `Alta` sem instanciamento adicional.
- **Fluxos que ainda merecem validação manual em GPU real:**
  - Conclusão completa da missão **Um Favor Nada Favorável** (entrada/saída do Depósito do Zé, luta contra Cléber e Valdir, coleta da Maleta, fuga de 2 estrelas e pagamento de `R$ 1.500`).
  - Persistência da **Garagem do Chinelão** e reparo na **Oficina Martelinho de Ouro** entre recarregamentos de página.
  - Comportamento fino de colisões em alta velocidade com motocicletas (`moto`) e esportivos (`sports`).
- **Sistemas preparados para expansão futura (escopo reduzido na Fase 3):**
  - Apenas **1 missão narrativa completa** e **2 interiores acessíveis**.
  - Sem sistema de propriedades compráveis, lojas de roupas ou rádio automotivo ainda.
  - Nome descritivo de um teste antigo em `TrafficLogic.test.ts` ainda menciona `3x5 grid`, embora valide a lógica correta.

---

## 5. Métricas de Desempenho Medidas (WebGL 2 Software / SwiftShader, Qualidade Média)

| Métrica | Valor Medido (Diagnóstico ao vivo) |
| --- | --- |
| Renderer | Headless Chromium SwiftShader (software GL, sem GPU) |
| FPS (software GL) | ~1 FPS (`59.1 ms` de processamento do quadro JS/scene) |
| Draw calls | **487** |
| Triângulos | **57.348** |
| Geometrias | **310** |
| Texturas | **65** |
| Chunks ativos | **25** (17 grupos visíveis na câmera de diagnóstico) |
| NPCs | **35 externos** (13 ativos no spawn / 8 near + 5 mid no enquadramento de diagnóstico) |
| Veículos / PMVR | **27 ativos de 34** no tráfego + viaturas dinâmicas |

---

## 6. Recomendações para a Fase 4

1. **Otimização de Draw Calls (meta < 220):** aplicar `InstancedMesh` em postes, árvores, caixas, grades, bancos, mobiliário urbano repetitivo e edifícios modulares de fundo; combinar geometrias estáticas por chunk.
2. **Mais Missões e Economia Urbana:** adicionar 3–5 missões com personagens satíricos (Polo Industrial, Zona Portuária, Camelódromo Zap, Morro Mirante), propriedades compráveis e lojas de itens/vida.
3. **Expansão de Interiores e Garagem Visual:** tornar a **Garagem do Chinelão** um interior visitável exibindo os veículos salvos em 3D e adicionar a rádio carioca procedural (faixas sintéticas/locutor satírico).
4. **Refinamento de Combate e Direção em GPU Real:** calibrar recuo, dispersão por arma, drift/suspensão por arquétipo de veículo e cobertura automática básica durante tiroteios.
5. **Polimento de QA:** atualizar o título do teste legado em `TrafficLogic.test.ts` e executar bateria manual em navegador com aceleração de hardware (Chrome/Edge desktop e celular real).
