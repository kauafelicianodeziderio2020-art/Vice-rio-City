# City Stories: Vice Rio City — Fase 1 (Fundação 3D e Personagem)

## 1. Arquitetura Geral

A arquitetura separa simulação pura, renderização Three.js, construção de mundo e interface React para garantir manutenção simples, testabilidade e desempenho estável (meta: 30+ FPS em hardware modesto, 100% offline).

- **Core (`src/game/core/`)**: Orquestração (`GameEngine`), máquina de estados (`title`, `playing`, `paused`), loop com sub-passos fixos (`GameLoop`) e pacing seguro para software WebGL (`afterDraw`), entrada unificada (`InputManager`) e áudio procedural leve (`SoundEffects`).
- **Rendering (`src/game/rendering/`)**: Configuração WebGL 2 com detecção de software WebGL (`Renderer`), iluminação quente/fria com `RoomEnvironment` e céu procedural (`Lighting`), gerador de texturas offline em Canvas 2D (`TextureFactory`), biblioteca compartilhada de materiais e geometrias (`MaterialLibrary`) e câmera top-down inclinada com zoom suave e recuo contra obstruções (`CameraController`).
- **Physics (`src/game/physics/`)**: Módulos puros (sem dependência de DOM/Three.js) para colisão círculo-vs-AABB com deslizamento e limites do mundo (`CollisionSystem`) e locomoção com aceleração, corrida, fôlego e pulo (`Movement`).
- **Entities (`src/game/entities/`)**: Construtor modular de personagens procedurais (`CharacterBuilder`), animador sincronizado à distância percorrida (`CharacterAnimator`) e entidade do protagonista (`Player`).
- **Chunks (`src/game/chunks/`)**: Gerenciador espacial por grade de chunks (`ChunkManager`) pronto para carregamento/descarregamento dinâmico na Fase 2.
- **World (`src/game/world/`)**: Zonas fictícias e placas satíricas (`Districts`), função pura de relevo e superfície (`Terrain`), construtores de edificações e mobiliário carioca (`LandmarkProps`) e montagem da primeira região jogável (`FirstDistrictBuilder`).
- **UI (`src/game/ui/`)**: Casca React desacoplada do loop de 60 Hz — tela inicial (`TitleOverlay`), HUD leve com mini-radar em canvas (`GameHud`), painel de diagnóstico real ligado ao `renderer.info` (`PerformancePanel`) e menu de pausa (`PauseModal`).

## 2. Organização dos Arquivos (Fase 1)

Não foram criados arquivos vazios ou stubs das fases futuras. Os módulos de **Vehicles** (Fase 3), **NPCs / AI / Police** (Fase 4), **Missions / Economy** (Fase 5) e **Save Manager / Rádio** (Fase 6) serão adicionados nas respectivas fases sem quebrar as interfaces atuais.

## 3. Direção Visual

- **Atmosfera**: Final de tarde carioca ("sol das 16h30") com luz direcional dourada, preenchimento hemisférico azul-celeste/areia e neblina quente fundindo o horizonte.
- **Identidade Rio satírica desde o dia 1**: Calçadão de pedras portuguesas onduladas em preto e branco, ciclovia terracota, edifícios Art Déco e modernistas em tons creme, menta e coral, **Posto Ouro Líquido** (gasolina a R$ 9,99¾), **Boteco do Zé Boleto**, **Banca do Fofoca**, **Quiosque Água de Coco**, **Posto 6¾**, orelhão e a silhueta distante do **Morro do Wi-Fi Fraco** e do **Morro do Pão de Queijo**.
- **Otimização**: `InstancedMesh` para coqueiros, guarda-sóis, postes, casas distantes na encosta, vegetação e balizadores; materiais compartilhados; texturas leves potência de 2 geradas localmente.

## 4. Personagens Procedurais Modulares

`CharacterBuilder` monta um `THREE.Group` com pivô no centro da base (`y = 0`) composto por pivôs articulados independentes: cabeça, cabelo (5 estilos), acessórios (óculos escuros, boné, corrente, mochila, distintivo), tronco, camisa (5 estilos + textura floral), braços esquerdo/direito, pernas esquerda/direita e calçados (chinelos, tênis, botas), além de proporções e materiais configuráveis. A Fase 1 instancia o protagonista **Caio "Chinelão"**; os presets de moradores, comerciantes, motoristas, policiais e organizações já ficam registrados para a Fase 4.

## 5. Riscos Técnicos e Mitigações

1. **Draw calls altos em cenários urbanos**: mitigado com `InstancedMesh`, reaproveitamento de materiais/geometrias e monitoração no painel de diagnóstico (`F3`).
2. **Quedas de FPS / renderização por software**: detecção automática de `isSoftwareGl` para ajustar pixel ratio, sombras e ritmo de quadros via `fenceSync` (`afterDraw`), preservando conteúdo e lógica idênticos.
3. **Atravessamento de paredes (tunneling) em saltos de frame**: integração em sub-passos fixos (`1/60s`, teto de `0.12s` por quadro) e resolução iterativa de colisões AABB.
4. **Re-renderização excessiva da UI React**: `<canvas>` montado em container isolado (`useRef`), mini-radar atualizado diretamente via canvas/ref e estado React atualizado apenas em mudanças discretas ou taxa reduzida no diagnóstico.
5. **Dependências externas / modo offline**: zero URLs remotas; texturas, áudio e fontes (`@fontsource/*`) empacotados localmente pelo Vite.

## 6. Registro de Alterações

- **Fase 1 (inicial)**: Renomeação inicial para *City Stories: Vice Rio* (atualizada para *City Stories: Vice Rio City* na Fase 2), implementação completa da fundação 3D, protagonista modular animado, câmera inclinada com zoom, região inicial de **Praia de Copabacana / Av. Atlântida**, 6 pontos satíricos inspecionáveis (`E`), mini-radar, HUD, menu de pausa, painel de diagnóstico (`F3`) e testes unitários da lógica pura.
- **Fase 2**: Consulte `docs/FASE_2_RELATORIO.md` para o relatório completo de auditoria, expansão em 6 regiões, introdução 3D, câmera GTA, NPCs, trânsito e inclusão da **Fase 7 — Refinamento e Polimento**.
