# Relatório Final — Fase 7 (Refinamento Final, Polimento e Auditoria)

**Projeto:** City Stories: Vice Rio City (`metadata.json`: `"City Stories: Vice Rio"`)  
**Escopo:** Correção crítica do bloqueio de progressão da Missão 1 (Depósito do Zé) + polimento final, integração obrigatória de 56 modelos 3D reais de NPCs, expansão/detalhamento de mapa, colecionáveis, ciclo dia/noite em 5 períodos, áudio espacial/contínuo, Save v7, testes unitários e revisão em duas passagens no navegador.

---

## 1. Resumo Executivo

A Fase 7 preservou 100% dos sistemas funcionais das Fases 1 a 6 e elevou a qualidade técnica, visual e de jogabilidade do projeto para estado estável de lançamento em navegador:

- **Bloqueio da Missão 1 eliminado:** o anel da porta do Depósito do Zé foi afastado da fachada e separado de Seu Valdir das Docas (`>= 5,5 m`), com hierarquia de prompt revisada para que objetivos ativos (`mission_objective`) tenham prioridade absoluta sobre NPCs próximos.
- **56 modelos 3D reais integrados localmente:** todos os `.glb` exigidos (1 Poly Molly Detective + 31 *cast* + 24 *crowd* do pacote kkyqr) foram salvos em `/public/assets/models/characters/` (zero dependência de CDN em tempo de execução), carregados via `GLTFLoader` + `SkeletonUtils.clone` + `AnimationMixer` com `crossFadeTo` suave, `timeScale` sincronizado à velocidade, recolorização de paleta (`detective`, `pmvr`, `ceo`) e alvos morfológicos faciais (`boca`, `sorriso`, `sobrancelha`, `franze`).
- **Mundo mais vivo e legível:** 6 pórticos rodoviários, `Túnel da Serra`, guarda-corpos em pontes/viadutos, 3 novos destinos cênicos (*Mirante da Reserva da Floresta*, *Forte do Boleto*, *Pátio da Cervejaria Carioca 1928*), mobiliário urbano extra e **20 Boletos Dourados** colecionáveis persistidos no Save v7.
- **Iluminação e visuais refinados:** ciclo suave de 5 períodos (`Manhã`, `Meio-dia`, `Tarde`, `Pôr do sol`, `Noite`) com ciclo automático opcional, atenuação de IBL (`RoomEnvironment`) à noite, campo de estrelas, disco lunar, halos quentes instanciados sob postes, vitrines/faróis/Cristo/Maracanã emissivos, oceano reativo (`uNightFactor`, `uSunDir`) e carrocerias chanfradas em `ExtrudeGeometry`.
- **Qualidade validada:** 78/78 testes unitários aprovados (27 arquivos), build e lint limpos e auditoria visual/interativa em 2 passagens no navegador (0 erros e 0 avisos de console).

---

## 2. Causa Raiz e Correção do Bloqueio na Missão

**Sintoma reportado:** na Missão 1 (*Um Favor Nada Favorável*), o jogador não conseguia avançar ao chegar ao Depósito do Zé — o anel amarelo da porta aparecia meio enterrado na parede e Seu Valdir das Docas permanecia diretamente sobre ele, interceptando o prompt de interação `[E]`.

**Causas raiz identificadas:**
1. Coordenada `z` de `WORLD_POIS.depotDoor` muito colada à fachada norte do galpão, cortando o anel visual.
2. `STORY_CHARACTERS.valdir` posicionado em cima do gatilho da porta do depósito.
3. Prompts de NPCs de história (`story_npc`) competindo com a porta de interior (`interior_enter`) mesmo quando o contato não era o objetivo ativo da etapa atual.

**Correções aplicadas:**
- **Reposicionamento e raios seguros:**
  - `WORLD_POIS.depotDoor` ajustado para `(-102, -13.2)` com raio `3.6 m`.
  - `WORLD_POIS.barDoor` em `(15.5, -18.2)` com raio `3.2 m` e `missionContact` (Toninho) em `(25.2, -22.5)`.
  - `SECOND_CITY_POIS.cafeDoor` em `z = -60.6` com raio `3.4 m`.
  - `STORY_CHARACTERS.valdir` movido para `(-95.2, -12.8)` e `STORY_CHARACTERS.bia` deslocada `(+6.0, +0.8)` da porta do coworking.
- **Priorização e gating por contato ativo (`activeContactId`):**
  - `NpcLogic.ts` passou a priorizar `mission_objective` (`112`) e `campaign_objective` (`110`) acima de `story_npc`, `interior_enter`, `vehicle` e `npc`, com desempate por menor distância.
  - `GameEngine.ts` promove `door-depot` para `mission_objective` durante `go_to_depot` / `enter_depot` da Missão 1 e rebaixa contatos inativos para `npc` (mantendo seus diálogos de espera e de campanha em `triggerInteract()`).

---

## 3. Auditoria das Missões M1–M32

- Validação automatizada criada em `src/game/missions/MissionAudit.test.ts` cobrindo todas as **32 missões** dos 5 atos:
  - IDs únicos e sequenciais (`1..32`), títulos/objetivos não vazios, recompensas positivas e raios `>= 5 m`.
  - Todos os contatos (`toninho`, `bia`, `valdir`, `braga`, `valenca`, `kiko`, `joao`, `marisa`) e alvos dentro de `MEGA_WORLD_BOUNDS` (`2600 × 1800 m`).
  - Mapeamento completo de `resolveContactIdFromPrompt` para todos os 8 membros do elenco.
  - Distância mínima validada entre portas de interiores e contatos (`>= 5,5 m` para Valdir/Depósito e Bia/Coworking; `>= 5,0 m` para Toninho/Boteco; `>= 4,5 m` para todo o elenco).
- **Alinhamento de metadados:** `CampaignData.ts`, `GameEngine.ts` e `PauseModal.tsx` alinhados para M1 (`Um Favor Nada Favorável`, recompensa `R$ 1.500`) e M2 (`Reunião que Virou B.O.`), em sincronia com `MissionSystem.ts` e `StorySystem.ts`.

---

## 4. Integração dos 56 Modelos 3D Reais de NPCs

Todos os arquivos `.glb` estão em `/public/assets/models/characters/` e verificados como glTF binários válidos (cabeçalho `glTF`) por `CharacterModelCatalog.test.ts`:

| Origem | Pasta | Quantidade | Licença / Crédito |
|---|---|---:|---|
| `polymolly.dev/characters/detective` | `polymolly/` | 1 | `LICENSE-polymolly.txt` |
| `kkyqr.itch.io/low-poly-characters-rigged-animated` (Cast) | `cast/` | 31 | CC0 1.0 (`LICENSE-kkyqr-CC0.txt`, `CITATION-kkyqr.cff`) |
| `kkyqr.itch.io/low-poly-characters-rigged-animated` (Crowd) | `crowd/` | 24 | CC0 1.0 (`LICENSE-kkyqr-CC0.txt`, `kkyqr-catalog.json`) |
| **Total** | | **56** | **100% local / offline** |

**Nota honesta sobre o modelo Poly Molly Detective:** o pacote *"All animations"* do site exigia autenticação gratuita (HTTP `403` no download direto). Por isso, foi baixada e integrada a versão pública gratuita **Basic animations (25 clipes)**, cobrindo todos os estados canônicos de locomoção, fala, aceno, impacto, soco, interação, salto, sentar e queda (`death`), conforme documentado em `LICENSE-polymolly.txt`.

**Detalhes de arquitetura:**
- `CharacterModelLibrary.ts` implementa fila com prioridade e limite de concorrência (`MAX_CONCURRENT_LOADS = 4`), cache de templates, `SkeletonUtils.clone`, variação de paleta `pm_palette` (`detective`, `pmvr` azul-marinho e `ceo`), controle de *blend* suave e `dispose()` completo.
- `NpcManager.ts` mantém **80 spawns exteriores** (6 contatos + 74 civis/ambiente), garantindo cobertura completa de todos os **56 `.glb` únicos** (além dos capangas do depósito `capanga-cleber` / `capanga-valdir` e motoristas ejetados). Ao anexar o GLB, `rig.bodyPivot` é ocultado preservando sombra de contato e indicador de missão.
- `PoliceManager.ts` instancia oficiais da PMVR usando a variante `pmvr` do modelo Poly Molly e modelos auxiliares, com prioridade de carregamento e limpeza de recursos em todos os caminhos de remoção.
- **Refinamento da Passagem 1 → 2:** `AMBIENT_COVERAGE_ORDER` foi reordenado para priorizar pedestres cotidianos (`crowd_spectator_*`) nas ruas iniciais de Copabacana, deslocando macacões de corrida e uniformes de pista para regiões posteriores sem perder nenhum dos 56 modelos únicos.

---

## 5. Mapa, Expansão, Detalhamento e Colecionáveis

- Mantidos os limites oficiais `MEGA_WORLD_BOUNDS` (`2600 × 1800 m` = `4,68 km²`) e 33 bairros/regiões sincronizados com o mapa oficial.
- `Phase7WorldPolish.ts` acrescentou:
  - 6 pórticos de sinalização rodoviária aérea.
  - `Túnel da Serra` com faixas luminosas internas.
  - Guarda-corpos em pontes e viadutos.
  - 3 novos destinos cênicos: *Mirante da Reserva da Floresta*, *Forte do Boleto* e *Pátio da Cervejaria Carioca 1928*.
  - Detalhamento urbano adicional (caixas d'água azuis, armários técnicos, bancos e árvores tropicais com variação tonal instanciada).
- **20 Boletos Dourados (`CollectiblesSystem.ts` / `CollectiblesVisuals.ts`):**
  - Distribuídos por Vice Rio City, São Carioca e regiões expandidas (incluindo os 3 novos destinos).
  - Recompensa por coleta (`R$ 350` + `40 Rep`) e bônus de conclusão 20/20 (`+R$ 5.000` + `+300 Rep`).
  - `boleto-11-forte` posicionado em `(-736, 126)`, fora do colisor `forte-boleto-base`, e `boleto-18-cervejaria` fora do colisor da cervejaria (garantido em teste unitário).

---

## 6. Refinamento Visual, Iluminação, Água e Veículos

- **Ciclo Dia/Noite de 5 períodos (`Lighting.ts` / `MaterialLibrary.ts`):** `Manhã` (`dawn`), `Meio-dia` (`noon`), `Tarde` (`afternoon`, padrão), `Pôr do sol` (`sunset`) e `Noite` (`night`), com ciclo automático opcional (`72 s` por período) e transição suave.
- **Noite atmosférica (ajustada na Passagem 2):** atenuação de `scene.environmentIntensity` (`0.28 → 0.03`) conforme `nightFactor`, redução das luzes direcional/hemisférica/rim noturnas para manter contraste real com boa legibilidade, campo de estrelas cintilantes, disco lunar visível acima dos morros ao norte e `InstancedMesh` de halos radiais quentes sob os postes (`UrbanDetailsBuilder.ts`).
- **Emissivos dinâmicos:** vitrines (`BuildingBuilder.ts`), luminárias de postes, Cristo da Esperança, refletores e faixas do Maracanã, faróis e fachos no chão de veículos, pórticos e faixas do túnel respondem ao `nightFactor`.
- **Água, veículos e Maracanã:** shader oceânico atualizado com `uNightFactor` e `uSunDir`; carrocerias chanfradas via `ExtrudeGeometry` (`VehicleBuilder.ts`); sinalização `PORTÃO SUL/NORTE/LESTE/OESTE`, faixas de túnel e placar no Maracanã.

---

## 7. Gameplay, Polícia, Trânsito e NPCs

- **Combate:** `hitstop` breve (`0,04 s`) ao nocautear NPCs ou oficiais PMVR; reações imediatas de pânico/fuga em NPCs ao som de disparos (verificadas visualmente em navegador com os modelos GLB).
- **Polícia (`PoliceManager.ts`):** direção lateral anti-travamento quando `stuckTimer > 0,9 s` e remoção segura de GLBs em `removeOfficerAt`.
- **Trânsito (`TrafficManager.ts`):** recuperação anti-travamento (`stoppedTimer > 7,5 s` com jogador a mais de `5,5 m`, sem zerar o temporizador ao buzinar) e desbloqueio em semáforo após `12 s`.

---

## 8. Interface, HUD e Mapas

- **HUD (`GameHud.tsx`):** compacto, sem `backdrop-blur`, com período atual e contador `Boletos X/20` (`[data-testid="hud-collectibles"]`). Em `1440×900`, **95%** da área de tela permanece livre.
- **Menu de Pausa (`PauseModal.tsx`):** seletor responsivo dos 5 períodos, alternadores `Ciclo automático` e `Música ambiente`, cartão `Boletos Dourados` na aba *Progresso* e título alinhado do Capítulo 1.
- **Mapa Mundial (`WorldMapModal.tsx`):** losangos dourados para os Boletos restantes, legenda `Boleto dourado`, subtítulo `Boletos X/20` e rótulos `Reserva Floresta`, `Forte do Boleto` e `Cervejaria 1928` (com `Forte do Boleto` deslocado para `(-748, 245)` na Passagem 2 para eliminar sobreposição com `Barra da Esperança`).
- **Responsividade:** layout móvel em `390×844` validado sem rolagem horizontal (`scrollWidth === 390`).

---

## 9. Áudio Espacial e Contínuo

`SoundEffects.ts` (Web Audio API 100% procedural) recebeu e teve conectado em `GameEngine.ts`:
- Panorâmica estéreo (`StereoPannerNode`) proporcional à orientação da câmera para buzinas, sirenes da PMVR, tiros de policiais e colisões.
- Motor contínuo escalado pela velocidade do veículo (incluindo diferenciação para motos).
- Cama sonora ambiente por bioma (`beach`, `city`, `forest`, `rural`, `interior`) e `nightFactor`.
- Música ambiente procedural suave ativável/desativável no menu de pausa.
- Novos efeitos `playCollectible()` e `playCollision(intensity, pan)`.
- Silenciamento automático de áudio contínuo (`silenceContinuous()`) em pausa, mapa, tela inicial, intro, modais e game over.

---

## 10. Save v7 e Persistência

- `SaveSystem.ts` atualizado para `vice_rio_save_v7` (`SAVE_SCHEMA_VERSION = 7`) com migração automática de saves `v6` e `v5`.
- Persiste `collectibles`, `autoCycleTime`, `musicEnabled` e `timeOfDay` (validado contra `TIME_CYCLE_ORDER`, com fallback `afternoon`).
- `Novo Jogo` reinicia os colecionáveis; `restartAfterGameOver` preserva os já coletados.

---

## 11. Otimização e Memória

- Limite de 4 downloads GLB simultâneos + streaming sob demanda para NPCs `near`/`mid` (e prioritário para contatos, policiais e capangas).
- Geometrias e materiais compartilhados e rastreados em `MaterialLibrary` (incluindo halos de postes instanciados, textura radial de luz, beacon de contato e armas dos policiais).
- `GameEngine.dispose()` encerra `npcs`, `police`, `modelLib`, `sound`, `lighting`, `materials` e `rendererBundle`.
- Mantido o caminho `isSoftwareGl` restrito a custo de renderização e o agendamento `afterDraw()` no `GameLoop`.

---

## 12. Testes Unitários e Auditoria em Duas Passagens

### Testes unitários (`npx --yes tsx --test`)
- **27 arquivos de teste** (24 existentes + 3 novos: `MissionAudit.test.ts`, `CharacterModelCatalog.test.ts`, `CollectiblesSystem.test.ts`).
- **Resultado:** **78/78 aprovados, 0 falhas**.
- **Build e Lint:** `compile_applet` e `lint_applet` executados e aprovados após a última alteração de código.

### Auditoria em navegador (`playwright-cli`, Chromium headless)
- **Passagem 1 (`1440×900` e `390×844`):**
  - Verificados `0` erros e `0` avisos de console, `glbLoadedModels: 18`, `glbActiveNpcs: 23`, `glbFailedModels: 0` (todos os `.glb` retornando HTTP `200 OK`), `95%` da tela livre, menu de pausa (5 horários, `Ciclo automático`, `Música ambiente`, aba *Progresso* com `Boletos Dourados 0/20`) e mobile `390×844` sem overflow horizontal.
  - **Defeitos encontrados e corrigidos:**
    1. *(Alto)* Iluminação noturna ainda muito clara devido ao `RoomEnvironment` IBL fixo (`0.28`) e intensidades noturnas altas; estrelas discretas. Corrigido em `Lighting.ts`, `UrbanDetailsBuilder.ts` e `BuildingBuilder.ts`.
    2. *(Médio)* Sobreposição do rótulo `Forte do Boleto` sobre `Barra da Esperança` no Mapa Tático. Corrigido em `WorldMapModal.tsx`.
    3. *(Médio)* Os dois primeiros NPCs visíveis fora do Boteco usavam macacão de corrida pela ordem inicial de `AMBIENT_COVERAGE_ORDER`. Corrigido em `CharacterModelCatalog.ts`.
- **Passagem 2 (`1440×900`):**
  - Confirmados pedestres casuais (camiseta azul, camiseta rosa, polo branca) na abertura em Copabacana, `0` requisições falhas, `0` erros/avisos de console.
  - Confirmada a atmosfera noturna (céu azul-escuro estrelado, lua cheia visível sobre os morros, vitrines acesas em dourado e calçadão sombreado) e o céu quente de `Pôr do sol`.
  - Confirmado `Forte do Boleto` limpo e sem sobreposição no Mapa Tático, com os losangos dourados e novos destinos legíveis.
  - Confirmada troca para `Sub Rajadinha 38` (`3`), disparo de 3 projéteis (`30 → 27/140`) e reação imediata de alarme/fuga nos modelos 3D reais próximos.

---

## 13. Escopo Verificado e Limitações Conhecidas

- **Verificado ao vivo no navegador:** abertura em Copabacana, streaming de 18 modelos GLB únicos / 23 instâncias ativas na área inicial, alternância de horários (`Tarde`, `Noite`, `Pôr do sol`), toggles de pausa e aba *Progresso*, Mapa Tático, responsividade `390×844`, disparo de SMG e reação animada dos NPCs.
- **Verificado por testes unitários (não percorrido ponta a ponta manualmente no navegador):** progressão completa M1–M32, coleta dos 20 Boletos Dourados, cobertura integral dos 56 `.glb` nos 80 spawns em todo o mapa de `4,68 km²`, escalonamento de estrelas de procurado (`WantedSystem.test.ts` / `PoliceDispatch.test.ts`) e migração/regras de trânsito/polícia.
- **Poly Molly Detective:** usa o conjunto gratuito **Basic (25 clipes)** por limitação de login do pacote completo no site original.
- **Áudio:** o sintetizador Web Audio foi conectado e validado contra erros em runtime, porém a saída acústica real não é audível em ambiente headless (recomenda-se testar com som ligado em navegador com áudio).
- **Detalhes menores preservados:** o disco lunar no shader noturno tem aspecto estilizado um pouco grande e as estrelas usam células quadradas discretas; o orelhão azul à direita do ponto inicial foi mantido na coordenada original para não quebrar o teste de marco `orelhao-orla`.

---

## 14. Como Rodar o Projeto

```bash
# Instalar dependências (se ainda não estiverem instaladas)
npm install

# Executar em modo desenvolvimento (porta 3000)
npm run dev

# Executar a suíte completa de testes unitários (27 arquivos / 78 testes)
npx --yes tsx --test $(find src -name "*.test.ts" | sort)

# Verificar lint e gerar build de produção
npm run lint
npm run build
```

Abra `http://localhost:3000` (ou `http://localhost:3000/?autostart=1` para pular direto para o gameplay em Copabacana).
