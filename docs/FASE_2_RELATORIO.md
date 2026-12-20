# City Stories: Vice Rio City — Fase 2 (Expansão da Cidade, Organização e Polimento de Base)

> Documento de registro da **Fase 2**, cobrindo a análise prévia da Fase 1 (Etapa 1), o planejamento modular (Etapa 2), as entregas realizadas, as métricas medidas e a atualização do roadmap oficial do projeto (com a inclusão da **Fase 7 — Refinamento e Polimento**).

---

## 1. Análise e Contexto da Fase 1 (Antes das Alterações)

Antes de editar o projeto, foi realizada uma auditoria completa da base da Fase 1 (**6.855 linhas** distribuídas em **39 arquivos**):

- **O que já funcionava**:
  - Loop de simulação com passo fixo (`1/60s`) e adaptação segura para renderização em software WebGL (`afterDraw` / `fenceSync`).
  - Renderizador WebGL 2, iluminação "sol das 16h30", texturas procedurais em Canvas 2D e áudio procedural via Web Audio API (100% offline).
  - Locomoção do protagonista **Caio "Chinelão"** com caminhada, corrida, fôlego e pulo, além de colisão círculo-vs-AABB com deslizamento.
  - Trecho inicial da **Praia de Copabacana / Av. Atlântida** (`96 × 68 m`), 6 marcos satíricos inspecionáveis (`E`), mini-radar em canvas, HUD desacoplado de re-renders a 60 Hz, menu de pausa, painel de diagnóstico (`F3`) e testes unitários da lógica pura.
- **O que estava incompleto**:
  - `ChunkManager` apenas contabilizava chunks ativos (9), sem ocultar ou exibir grupos reais da cena.
  - Câmera inclinada de yaw fixo (estilo top-down), sem órbita 360°, presets ou acompanhamento estilo GTA.
  - Construções detalhadas principalmente na fachada frontal, com laterais e fundos lisos/sem janelas.
- **O que ainda não existia**:
  - Sequência introdutória animada.
  - NPCs/pedestres com rotina, variedade visual e interação.
  - **Veículos** (a Fase 1 não possuía nenhum modelo de veículo), trânsito funcional e semáforos.
  - Seletor de qualidade gráfica (`Baixa` / `Média` / `Alta`).
  - Os demais bairros (Porto, Camelódromo, Centro & Praça, Vila dos Ipês/Jardim Carioca e acesso caminhável ao Morro).
- **Problemas de organização, desempenho e visual identificados**:
  - Arquivos monolíticos concentrando múltiplas responsabilidades (`FirstDistrictBuilder.ts` com 1.061 linhas e `LandmarkProps.ts` com 893 linhas).
  - Gerador pseudoaleatório `mulberry32` duplicado e geometria viária dispersa entre terreno, minimapa e construtor.
  - Visual do protagonista ainda blocão/angular; postes retos sem braço curvo nem fiação aérea; silhueta do morro distante em cone liso; obstruções de primeiro plano na câmera da tela inicial (cobertura de quiosque e poste cruzando o botão principal).
  - Linha de base medida na Fase 1: **208 draw calls**, **32.222 triângulos**, **157 geometrias**, **22 texturas**, **0 NPCs**, **0 veículos**.
- **Estratégia de preservação**:
  - A origem exata da Fase 1 foi mantida (`Av. Atlântida` em `z = -4`, `Rua do Boleto` em `x = 0`, ponto inicial em `(0, 6.4)`), bem como os contratos públicos de `Movement`, `CollisionSystem`, `GameLoop` e os 6 marcos satíricos originais.

---

## 2. Planejamento Modular e Organização da Fase 2

- **Identidade oficial**: Todas as referências visíveis ao usuário (título da página, emblema SVG, tela inicial, introdução, menu de pausa, diálogos satíricos e documentação) foram unificadas para **City Stories: Vice Rio City**.
- **Refatoração estrutural**:
  - `FirstDistrictBuilder.ts` e `LandmarkProps.ts` foram removidos e substituídos por módulos coesos em `src/game/world/`: `CityLayout.ts` (fonte única da malha viária, interseções e quadras), `BuildingBuilder.ts`, `StreetProps.ts`, `FoliageBuilder.ts`, `UrbanDetailsBuilder.ts` e `CityBuilder.ts`.
  - `mulberry32` foi centralizado em `src/game/core/random.ts`.
  - Novos módulos puros e testáveis foram criados sem stubs vazios de fases futuras: `introSequence.ts`, `CameraMath.ts`, `NpcLogic.ts`, `TrafficLogic.ts` e `CityLayout.ts`.

---

## 3. Sistemas Implementados na Fase 2

1. **Animação Introdutória em Tempo Real (`introSequence.ts`, `IntroOverlay.tsx`)**:
   - Sequência cinematográfica leve em 4 planos (~15,4 s) renderizada diretamente sobre a cidade viva (com trânsito, pedestres, ondas e semáforos em movimento), transições suaves em tom basalto quente, barras panorâmicas e revelação do emblema **City Stories: Vice Rio City** no plano final.
   - Pode ser pulada a qualquer momento (botão `Pular intro`, `Enter`, `Space` ou `Esc`) e reassistida pela tela inicial (`Ver introdução`).
   - Parâmetros de entrada suportados: `?skipintro=1` (abre direto na tela inicial) e `?autostart=1` (entra direto no jogo).

2. **Câmera Estilo GTA (`CameraMath.ts`, `CameraController.ts`)**:
   - Perspectiva em terceira pessoa baixa atrás do personagem, com suavização exponencial, alinhamento automático sutil (sem girar bruscamente ao andar de ré), órbita livre de 360° arrastando o mouse, alternância de 3 presets (`C`), recentralização (`Q`/`R`), zoom fino (`Scroll` ou `+`/`-`), recuo contra obstáculos via 3 raios, limite contra o piso e leve abertura de FOV ao correr.
   - Perfil `driving` já calibrado na matemática da câmera para integração na Fase 3.

3. **Expansão e Remodelagem da Cidade (`280 × 146 m` jogáveis)**:
   - Malha viária conectada **5 × 3** (3 vias leste-oeste, 5 vias norte-sul, 15 cruzamentos — 6 deles semaforizados — e 8 quadras urbanas).
   - **6 regiões inspiradas no Rio**:
     1. **Orla / Praia de Copabacana** (calçadão de pedras portuguesas, ciclovia, quiosques, Posto 6¾, guarda-sóis, Posto Ouro Líquido, Boteco do Zé Boleto, Banca do Fofoca).
     2. **Zona Portuária** (galpões, pátio de concreto, contêineres corrugados, guindastes, Oficina Martelinho de Ouro e Píer da Guanabara caminhável).
     3. **Camelódromo do Zap** (fileiras de barracas populares e comércio de rua).
     4. **Centro & Praça — Largo da Garapa** (praça com fonte, piso mosaico, torres de vidro e Cine Gambiarra).
     5. **Vila dos Ipês / Jardim Carioca** (sobrados coloniais, ipês amarelos/roxos, prédios residenciais e quadra de futsal).
     6. **Morro do Wi-Fi Fraco** (acesso caminhável pela **Escadaria do Wi-Fi** azulejada até o **Mirante do 1 Tracinho** e o **Bar da Laje**, cercado por 155 casas em encosta e picos de granito esculpidos com sinalizador).
   - Todos os edifícios possuem **4 faces texturizadas e detalhadas** (janelas, pilastras, varandas, aparelhos de ar-condicionado, toldos, letreiros e caixas-d'água azuis).
   - Mobiliário urbano com postes de braço curvo (pescoço de ganso), fiação aérea em catenária, 6 semáforos de 3 fases, lixeiras laranja, bancos, balizadores e hidrantes.

4. **Personagens Remodelados e Sistema de NPCs (`CharacterBuilder.ts`, `CharacterAnimator.ts`, `NpcManager.ts`, `NpcDialogues.ts`)**:
   - Corpos estilizados e arredondados (cápsulas, cilindros e esferas) com cache compartilhado de geometrias e materiais, 9 cortes de cabelo, 7 estilos de camisa, 3 tipos de calça/bermuda e 8 acessórios.
   - 32 pedestres distribuídos pelas 6 regiões com rotina (`walk`, `idle`, `chat`, `phone`, `wait`, `cross`, `reactHorn`, `reactPlayer`, `talkToPlayer`), espera em faixas de pedestres, separação entre pares, mais de 50 falas com humor carioca, diálogo via tecla `E`, até 2 balões ambientais atualizados diretamente no DOM (sem re-render a 60 Hz) e LOD por distância (`near`, `mid`, `far`).

5. **Veículos Remodelados e Trânsito Vivo (`VehicleBuilder.ts`, `TrafficManager.ts`, `TrafficLogic.ts`)**:
   - Como a Fase 1 não possuía veículos, foram criados **5 arquétipos procedurais** inspirados em modelos brasileiros: **Popular** (com opção de escada no teto), **Táxi Amarelinho**, **Sedã**, **Van/Kombi** e **Picape**, com rodas giratórias, vidros fumê, faróis, luzes de freio dinâmicas e placas Mercosul.
   - 15 veículos em circulação pela mão direita + 6 veículos estacionados com colisão, curvas suaves por Bézier quadrática nos cruzamentos, respeito aos semáforos, frenagem por distância/obstáculos, buzinas em dois tons via Web Audio (que provocam reação dos NPCs próximos), empurrão físico dinâmico contra o jogador e LOD.
   - A direção livre de veículos pelo jogador permanece reservada para a **Fase 3**.

6. **Desempenho e Qualidade Gráfica**:
   - `ChunkManager` com alternância real de visibilidade para os grupos registrados da cidade.
   - `InstancedMesh` para coqueiros, árvores, guarda-sóis, postes, casas da encosta, bancos, lixeiras, balizadores, hidrantes e sinalização viária.
   - `CollisionSystem` com grade de hash espacial (`16 m`) sem alocações por quadro.
   - Seletor interativo de **Qualidade gráfica** (`Baixa` / `Média` / `Alta`) no menu de pausa e painel `F3` atualizado com contagens de grupos visíveis, NPCs e veículos.

---

## 4. Comparativo de Métricas (Fase 1 × Fase 2)

| Indicador | Fase 1 (Baseline) | Fase 2 (Qualidade Média) |
| --- | ---: | ---: |
| Área jogável | `96 × 68 m` (~6.528 m²) | `280 × 146 m` (~40.880 m²) |
| Regiões / Bairros | 1 (Copabacana parcial) | 6 regiões conectadas |
| Marcos inspecionáveis | 6 | 14 |
| NPCs / Pedestres | 0 | 32 (com LOD e diálogos) |
| Veículos (trânsito + estacionados) | 0 | 21 (15 ativos + 6 estacionados) |
| Semáforos funcionais | 0 | 6 cruzamentos semaforizados |
| Chunks com culling real | Não (apenas contador) | Sim (12 grupos registrados) |
| Draw calls (ponto inicial) | 208 | 438 (`370` em qualidade Baixa) |
| Triângulos (ponto inicial) | 32.222 | 48.660 (`46.124` em qualidade Baixa) |
| Geometrias em memória | 157 | 262 |
| Texturas em memória | 22 | 58 |

---

## 5. Roadmap Oficial Atualizado (Incluindo Fase 7)

1. **Fase 1 — Fundação 3D e Personagem** *(Concluída)*: motor base, protagonista modular, movimento, câmera inicial, colisão, trecho inicial de Copabacana, HUD e diagnóstico.
2. **Fase 2 — Expansão e Construção da Cidade** *(Concluída)*: identidade **City Stories: Vice Rio City**, introdução animada 3D, organização modular, câmera estilo GTA, 6 regiões conectadas, NPCs, veículos/trânsito vivo, culling real de chunks e seletor de qualidade gráfica.
3. **Fase 3 — Sistema de Veículos Dirigíveis**: entrada/saída de carros (`F`/`E`), física arcade de direção, ré, freio de mão, danos/reparo na oficina, buzina controlada pelo jogador e câmera no perfil `driving`.
4. **Fase 4 — IA Avançada, Polícia e Organizações**: comportamentos reativos avançados, sistema de procurado (estrelas), viaturas/perseguições policiais, facções fictícias e eventos aleatórios urbanos.
5. **Fase 5 — Missões, Economia e Propriedades**: missões principais e secundárias satíricas, dinheiro, lojas, compra de veículos/propriedades e progressão de história.
6. **Fase 6 — Áudio, Rádio, Ciclo Dia/Noite e Save**: emissoras de rádio fictícias com locuções/anúncios satíricos, ciclo completo dia/noite com iluminação dinâmica de postes/faróis, clima e persistência local de progresso.
7. **Fase 7 — Refinamento e Polimento** *(Nova fase adicionada)*: revisão estética completa, equilíbrio de jogabilidade, correção de arestas e colisões finas, otimização final de desempenho/memória em diferentes dispositivos, acessibilidade, feedback sonoro/visual e validação integral antes do lançamento.

---

## 6. Ressalvas Conhecidas e Itens para a Fase 7

- Nenhuma imagem de referência visual foi recebida em anexo nesta etapa; a câmera estilo GTA foi calibrada com base no enquadramento clássico em terceira pessoa da franquia (baixa, atrás do personagem, com órbita 360° e 3 presets).
- Os veículos implementados circulam no trânsito ou ficam estacionados como cenário interativo; assumir o volante e dirigir livremente faz parte da **Fase 3**.
- Em renderização estritamente por software (sem aceleração de GPU), a taxa de quadros permanece limitada; em qualidade **Baixa**, o culling reduz automaticamente para `9` chunks (`5` grupos visíveis) e `370` draw calls.
- Pequenos ajustes estéticos registrados para a **Fase 7 — Refinamento e Polimento**: detalhar a vitrine de revistas da Banca do Fofoca, suavizar a lateral traseira do cabelo do protagonista e ajustar milimetricamente o alinhamento do semáforo em relação ao letreiro do Boteco na tela inicial.
