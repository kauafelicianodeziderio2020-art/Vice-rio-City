# CITY STORIES: VICE RIO CITY — RELATÓRIO DA FASE 4

**Segunda Cidade, Expansão Massiva, Auditoria de Colisões e Refinamento de Câmera/Mira**

---

## 1. Segunda Cidade: Nome e Identidade

- **Nome oficial:** **Niterói do Pix**
- **Identidade:** Contraponto satírico e moderno a Vice Rio City do outro lado da **Baía de Guanabarata**. Enquanto Vice Rio City traz o calçadão clássico, favelas, subúrbio e zona portuária, **Niterói do Pix** mistura torres de vidro de startups ("Vale do Pix"), orla modernista ("Orla Icaraí Fake"), estádio futurista ("Arena do Vôlei Furado"), parque com lagoa ("Parque da Laje Verde"), distrito petroquímico ("Refinaria Pix Energia") e um circuito de corridas ("Autódromo Improvisado").
- **Conexão contínua no mesmo mundo 3D:** Ligada diretamente por **duas pontes dirigíveis**, sem tela de carregamento:
  - **Ponte do Boleto Longo** (`z = -4`, `14 m` de largura, arco com crista de `6,2 m`, dois pilones amarelos estaiados, cabos instanciados e pórticos `"PEDÁGIO EMOCIONAL · R$ 0,00"` / `"BEM-VINDO A VICE RIO CITY"`).
  - **Via Expressa da Baía** (`z = -128`, `12 m` de largura, arco com crista de `3,4 m`), oferecendo rota alternativa norte.

---

## 2. Escala Total e Regiões

| Cidade / Área | Grade de Vias | Cruzamentos | Quadras | Bairros Descobríveis |
|---|---:|---:|---:|---:|
| **Vice Rio City** (Oeste) | `7 × 4` | `28` | `18` | `12` |
| **Niterói do Pix** (Leste) | `6 × 5` | `30` | `20` | `8` |
| **Total do Mundo** | `964 × 226 m` | `58` | `38` | **`20` bairros** |

- **Área jogável total:** `~218.000 m²` (`x: -198..766`, `z: -192..34`), além da área de água da **Baía de Guanabarata** (`x: 194..386` fora das pontes) e do Oceano Atlântico estendido.
- **8 novos bairros de Niterói do Pix:** `Orla Icaraí Fake`, `Vale do Pix`, `Arena do Vôlei Furado`, `Parque da Laje Verde`, `Jardim Boteco`, `Polo Petroquímico Pix`, `Autódromo Improvisado` e `Vila dos Estagiários`.

---

## 3. Novos Sistemas e Conteúdos Integrados

- **Terceiro interior explorável:** `Coworking do Pix` (`coworking-pix`), construído com piso terrazzo, tapete, balcão de café, tela de pitch, mesas com notebooks, puffs e saída demarcada.
- **Novos serviços na segunda cidade:**
  - `Garagem do Estagiário` (segunda garagem integrada ao sistema de até 4 vagas).
  - `Oficina Martelo Digital` (segunda oficina de reparo de veículos).
  - `Posto Pix Turbo` (posto de abastecimento e ponto de referência).
- **Horário Dinâmico (`TimeOfDayPreset`):** Quatro predefinições instantâneas acessíveis no menu **Pausa → Horário** (`Amanhecer`, `Dia`, `Tarde`, `Noite`), ajustando céu, luz solar, ambiente e neblina em tempo real.
- **Novas atividades e eventos:**
  - **Corrida da Ponte** (`6` checkpoints cruzando as duas pontes e chegando à Arena, prêmio **R$ 800**, tempo limite `75 s`).
  - **Entrega Expresso do Pix** (`4` checkpoints até o Posto Ouro Líquido, prêmio **R$ 650**, tempo limite `65 s`).
  - **Eventos aleatórios satíricos:** 5 boletins urbanos da cidade (rádio e alertas de trânsito/orla).
- **Trânsito e NPCs em duas cidades:** Adicionados `6` veículos estacionados e `10` NPCs ambientes em Niterói do Pix, além da elevação real sobre pontes (`getBridgeElevationAt`) e inclinação da carroceria ao subir/descer os arcos em `TrafficManager`.

---

## 4. Auditoria e Correções de Colisão

- **Banca do Fofoca (`StreetProps.ts`):** Caixa de colisão ajustada aos limites reais do móvel (`±1.36`, `-0.94..1.06`).
- **Guindaste Portuário (`StreetProps.ts`):** Bloco sólido substituído por **4 colisores individuais** nas pernas rotacionadas (`0.42 m` de meia-extensão), permitindo atravessar sob o arco.
- **Quadra de Futsal (`StreetProps.ts`):** Parede sólida do gol substituída por **2 postes finos** (`0.14 m` de meia-extensão) por baliza, tornando a boca do gol transitável.
- **Posto Ouro Líquido (`BuildingBuilder.ts`):** Colisores da cobertura reduzidos exclusivamente às colunas (`±0.30 m`).
- **Bancos e Contêineres (`UrbanDetailsBuilder.ts`):** AABBs dos bancos passaram a respeitar rotação, e contêineres ganharam IDs únicos (`container-${s.x}-${s.z}-${idx}`).
- **Pontes (`BridgeBuilder.ts`):** Barreiras laterais finas longitudinais preservando toda a faixa dirigível (`12–14 m`), com proteção contra queda na água (`isInBayWater`).

---

## 5. Correção Definitiva de Câmera (GTA V) e Mira

- **Causa raiz corrigida em `GameEngine.ts`:** `emitHudSnapshot` anteriormente reatribuía `this.combat.aiming = isAiming`, travando a mira permanentemente ligada após segurar o botão direito. O estado de mira alternada (`aimToggled`) agora é isolado e limpo ao trocar de arma, correr, entrar em veículo, pausar, abrir o mapa ou voltar às mãos livres.
- **Separação estrita entre arma equipada e mira (`CombatLogic.ts`):** `selectWeapon` sempre redefine `aiming = false` e `lockedTargetId = null`. Arma equipada sem mira usa postura relaxada (`CharacterAnimator.ts`) e **não exibe retículo**.
- **Enquadramento GTA V (`CameraMath.ts` / `CameraController.ts`):**
  - Exploração padrão (`preset [0] = 0.06`): câmera próxima atrás do protagonista com leve deslocamento de ombro direito (`shoulderOffset: 0.58 m`, `distance: 4.1 m`, `fov: 56°`), destacando rua, tráfego e horizonte.
  - Mira sobre o ombro (`aiming`): aproxima para `3.15 m`, `pitchDeg: 7.2°`, `targetHeight: 1.66 m`, `shoulderOffset: 0.78 m`, `fov: 46°`, exibindo **retículo branco central limpo** (`GameHud.tsx`) com pequenos cantos dourados sutis apenas quando há alvo travado (`Tab` alterna, `X` solta a trava).
  - Prevenção contra atravessamento de paredes via raycast de câmera com fallback 2D por AABB (`raycastWall2D`) e `camera.far = 760`.

---

## 6. Minimapa, Mapa Completo e HUD

- **Minimapa local (`MinimapRenderer.ts`):** Passou a desenhar a água da Baía de Guanabarata, as duas pontes, as quadras/ruas de Niterói do Pix, lagoa do parque, Arena e os novos POIs.
- **Mapa Completo (`WorldMapModal.tsx`):** Reprojetado para `WORLD_BOUNDS` completo (`-198..766 × -192..34`), exibindo ambas as cidades, Baía de Guanabarata unificada com o oceano (sem emenda escura sob a ponte), ambas as pontes nomeadas, `20` bairros com nevoeiro (`???` até descobrir), legenda atualizada (`Garagens (2)`, `Oficinas (2)`, `Interiores (3)`, `Corrida`, `Entrega`, `PMVR`, `Você`) e contador `X/20`.
- **HUD (`GameHud.tsx`):** Novo retículo branco central exclusivo da mira, placa compacta de corrida/entrega (`race-hud`) com checkpoint e cronômetro regressivo, e ajuste limpo para mobile (`390×844`).

---

## 7. Otimizações

- **Chunk streaming (`ChunkManager(64, 2)`):** Niterói do Pix foi organizada em 11 grupos de distrito registrados por chunks.
- **Mesclagem de geometria estática:** `mergeStaticMeshesByMaterial` e `InstancedMesh` para faixas, cabos estaiados, palmeiras, árvores e postes.
- **Desativação por distância:** NPCs e veículos distantes (`> 145 m`) entram em modo econômico automaticamente.
- **Fog ampliado:** Distâncias de neblina ajustadas (`185..440` no perfil médio) para melhor visibilidade da travessia da baía sem perder performance.

---

## 8. Resultados de Testes e Verificação

- **Compilação (`compile_applet`):** Aprovada sem erros.
- **Checagem TypeScript (`lint_applet` / `tsc --noEmit`):** Aprovada sem erros.
- **Testes unitários (`npx --yes tsx --test` — 16 arquivos):** **`45/45` aprovados** (incluindo os novos `SecondCityLayout.test.ts` e `ActivitiesSystem.test.ts`, além dos testes atualizados de `CameraMath.test.ts` e `CombatLogic.test.ts`).
- **Verificação visual ao vivo em Chromium headless (SwiftShader):**
  - `1440×900`: confirmada exploração em 3ª pessoa com pistola equipada em postura relaxada e **sem mira**; alternância de mira (`V`) com **retículo branco central** sobre o ombro e alvo travado; **Mapa Completo (`M`)** exibindo Vice Rio City, Baía de Guanabarata, ambas as pontes e Niterói do Pix (`1/20 bairros descobertos`) com oceano contínuo; troca instantânea de **Horário → Noite** pela Pausa (`Esc`).
  - `390×844`: HUD, minimapa (`M · 1/20`), botões superiores e seletor 2×2 de armas renderizados sem estouro ou sobreposição.
  - **Console do navegador:** `0` erros e `0` avisos.

---

## 9. Limitações Conhecidas e Próximos Passos

- **Desempenho em renderização por software (SwiftShader):** No ambiente headless sem GPU dedicada, a taxa de quadros gira em torno de ~1 FPS; por isso, a travessia completa de carro de Vice Rio até Niterói do Pix foi validada matematicamente pelos testes unitários de elevação/água/distritos e visualmente pelo Mapa Completo, não por uma volta manual completa em tempo real no navegador headless.
- **Detalhamento de fachada e tráfego contínuo nas pontes:** Em uma próxima fase, vale adicionar tráfego NPC cruzando autonomamente as duas pontes entre as cidades e luzes dinâmicas nos postes e janelas no modo `Noite`.
- **Sombras e acabamento de personagem:** O modelo de cabeça/cabelo do protagonista pode receber geometria mais suave em closes de mira em uma fase futura de arte.
