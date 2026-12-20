# CITY STORIES: VICE RIO CITY — Relatório da Fase 6

## Resumo Executivo
A Fase 6 expandiu **City Stories: Vice Rio City** em escala territorial, resposta policial ativa, arquitetura do Estádio Maracanã, comportamento de NPCs e campanha principal completa, preservando todos os sistemas funcionais das Fases 1 a 5 (movimentação, câmera, Pointer Lock, combate, lojas, imóveis, garagens, oficinas, interiores, trânsito, economia, rádio/áudio e save local).

---

## Sistemas Implementados

### 1. Expansão Massiva do Mapa (~4,68 km²)
- **Território total**: `2600 × 1800 m` (`x: -950..1650`, `z: -900..900`), mantendo intactas as coordenadas originais de **Vice Rio City** e **São Carioca / Niterói do Pix**.
- **Regiões adicionadas (14 áreas nomeadas, 13 principais)**: Barra da Esperança (com lagoa), Jacaré Velho, Alto da Cruz, Serra do Boleto, Hotel Fantasma da Serra (subárea), Vale da Roça · Vila do Sapo, Usina Desativada do Norte, Porto Velho, Gamboa, Lapa & Santa Teresa, Aeroporto Internacional (pista 09/27), Vila do Povo, Praia do Povo e Ilha do Sol (com farol e ponte costeira). O total de distritos/regiões principais passou de **20** para **33**.
- **Malha viária**: 22 trechos de rodovias, estradas de terra e viadutos elevados (os viadutos usam segmentos inclinados acompanhando `groundHeightAt` e pilares ajustados à altura do terreno), além de 4 novos postos de combustível rodoviários.
- **Streaming e renderização**: `ChunkManager(128, 2)`, distância de corte da câmera ajustada por qualidade (`480 / 760 / 1080 m`) e atualização dos limites de perseguição policial no trânsito para o mapa expandido.
- **Mapas (Oficial e Tático)**:
  - Banner do **Mapa Oficial** atualizado para refletir todas as regiões jogáveis e contador `X/33`.
  - **Mapa Tático** redimensionado para `1080 × 700` com enquadramento ajustado ao mundo inteiro, grade náutica sutil, rosa dos ventos (`N`), barra de escala (`500 m · Mapa 2,6 × 1,8 km`), rótulos legíveis e sem sobreposição para as 13 regiões principais, cabeçalhos dourados de Vice Rio City e São Carioca e marcadores de pontos icônicos (Maracanã, Cristo, Hotel Fantasma e Farol).

### 2. Reconstrução do Estádio Maracanã
- Materiais configurados com `DoubleSide` e cascas duplas de arquibancada/anel.
- Faixa inferior externa/interna (`y = 0..7,6 m`), base e anel inferior divididos em 4 quadrantes em arco com **4 túneis de entrada genuinamente abertos (Norte, Sul, Leste e Oeste)** alinhados aos colisores AABB segmentados.
- Anel superior contínuo (`y = 7,6..16,5 m`) e faixa envidraçada (`y = 10,2 m`) elevados acima dos portais.
- 12 contrafortes radiais deslocados em `+π/12` para não obstruírem nenhum dos 4 túneis.
- Gramado com faixas aparadas, marcações em `PlaneGeometry` com `polygonOffset` (evitando *z-fighting*), áreas, pequenas áreas, gols 3D com redes translúcidas, 4 bandeirinhas de escanteio e 2 bancos de reservas.

### 3. Sistema Policial Ativo (PMVR e Chamados 190)
- **Testemunhas 190**: NPCs próximos elegíveis acionam a PMVR diante de disparos ou roubo de veículos, respeitando alcance visual e intervalo mínimo entre chamados, elevando o calor de procurado e exibindo aviso quando o nível de estrelas sobe.
- **Resposta e desembarque**: viaturas da PMVR se aproximam e desaceleram/estacionam próximas ao alvo procurado; policiais fardados desembarcam fisicamente, empunham armas, perseguem, flanqueiam em arcos táticos, verificam linha de visão (LOS) antes de disparar traçantes, sofrem dano/nocaute e retornam/saem de cena quando o nível de procurado zera.
- **Escalonamento**: de 0 a 5 estrelas (0 a 8 policiais simultâneos), com ocultação limpa em interiores, marcadores no mapa e limpeza ao reiniciar posição.

### 4. Reformulação de NPCs e Correção de Diálogos
- NPCs **nunca** abrem diálogo automaticamente apenas por proximidade; a interação exige pressionar `E` (ou acionar o prompt).
- Diálogos ativos de NPCs e da campanha permanecem travados abertos até o jogador encerrá-los manualmente (`E`, `Esc` ou botão de fechar), impedindo que boletins/toasts aleatórios os sobrescrevam ou fechem.
- **Hierarquia do `Esc`**: fecha primeiro o modal de escolha narrativa → modal de loja/imóvel → diálogo ou aviso ativo → e somente então abre o menu de Pausa.
- **Prioridade de interação**: contatos de campanha, história e missão têm prioridade sobre objetivos secundários, veículos, NPCs genéricos, lojas e pontos de interesse.
- Adicionados os 5 contatos adicionais do elenco da campanha (`inspetor-braga`, `roberto-valenca`, `kiko-turbinado`, `seu-joao`, `marisa-bonde`), removido NPC duplicado na região da Vila do Sapo e adicionado marcador losangular amarelo giratório animado nos contatos de missão.

### 5. Campanha Principal — *"A Cidade Não Esquece"*
- **Estrutura**: 5 atos, **32 missões** estruturadas, 8 personagens de contato, **4 escolhas com consequências** (M12, M19, M25 e M32) e **2 finais** (*Vice Rio Livre* e *O Novo Dono da Ponte*), documentados em `docs/FASE_6_NARRATIVA.md`.
- **Integração com Fases anteriores**: M1–M3 permanecem sincronizadas com os sistemas legados de missão e história (preservando os passos originais no HUD); a partir da M4, o HUD exibe `M4/32` até `M32/32`, com marcadores no mapa, escalonamento policial opcional em missões-chave e modal opaco de decisão narrativa (sem `backdrop-blur`).
- **Interface no menu de Pausa**: nova aba **Campanha** com barra de progresso `X/32 missões`, cartão da missão atual (ou final alcançado), acordeão expansível dos Atos I–V listando todas as 32 missões e resumo das decisões tomadas.
- **Persistência (Save v6)**: esquema atualizado para `vice_rio_save_v6`, com migração automática a partir de `vice_rio_save_v5` e limpeza de ambas as chaves ao apagar o progresso.

---

## Verificação Realizada

### Testes Automatizados, Compilação e Checagem de Tipos
- **Testes unitários** (`npx --yes tsx --test`): **24 arquivos de teste, 68 testes executados, 68 aprovados, 0 falhas** (incluindo novas suítes para `MegaWorldLayout`, `CampaignSystem`, `PoliceDispatch` e extensões em `NpcLogic`, além do ajuste do contador esperado de distritos principais de 20 para 33 em `SecondCityLayout.test.ts`).
- **Build de produção** (`compile_applet`): concluído com sucesso após a última alteração de código.
- **Checagem de tipos** (`lint_applet` / `tsc --noEmit`): concluída com sucesso, sem erros.
- **Restrições preservadas**: nenhuma nova dependência instalada, sem CDN externa, sem Firebase, sem `backdrop-blur`/`backdrop-filter` em uso e nome original do projeto mantido em `metadata.json`.

### Verificação no Navegador (Chromium Headless)
- **Validado ao vivo em desktop (`1440×900`)**:
  - Carregamento inicial da cena 3D em Vice Rio City (`?autostart=1`), HUD legível, minimapa exibindo `M · 1/33`, zero erros/avisos de console e zero requisições com falha.
  - Estabilidade sem entrada: `dialogueOpen` permaneceu `0` após espera ociosa (sem abertura automática de diálogo).
  - **Mapa Oficial** carregado corretamente (`1672 × 941`) com banner atualizado e contador `1/33`.
  - **Mapa Tático** corrigido e validado visualmente após a 1ª rodada: enquadramento amplo (`1080 × 700`), grade náutica, rosa dos ventos, escala `500 m`, todas as 13 regiões principais, 2 cidades e 4 marcos visíveis e sem sobreposição de texto.
  - **Pausa → Campanha**: exibição de *A Cidade Não Esquece* (`0/32 missões`), missão ativa M1 e expansão do Ato V exibindo `M28` a `M32` (incluindo indicação de escolha em `M32`).
  - **Combate e procurado**: troca para `Sub Rajadinha 38` (`3`), disparos (`24/140`) e subida do nível de procurado para **1 estrela** (`wanted = 1`) sem erros.
- **Validado ao vivo em celular (`390×844`)**:
  - HUD ativo, menu de Pausa (aba Campanha com 4 abas em linha) e Mapa Tático sem transbordamento horizontal (`scrollWidth === 390`).

### Limitações Honestas da Verificação
- O **desembarque físico completo dos policiais PMVR**, perseguição a pé, flanqueamento, disparos com LOS e retorno à viatura não foram aguardados até a conclusão durante a janela curta pós-disparo em Chromium headless (`policeOfficers` permaneceu `0` ~1 s após atingir 1 estrela); toda essa máquina de estados foi validada pelos testes unitários de `PoliceDispatch` e revisão de código.
- A **travessia física em 3D** até as regiões distantes da expansão, a entrada pelos **4 túneis reconstruídos do Maracanã**, a conversa manual (`E`/`Esc`) junto a NPCs/contatos e o encerramento dos 2 finais da campanha (M4–M32) foram validados por testes unitários, projeção no mapa e inspeção de código, não tendo sido percorridos a pé em tempo real na sessão headless.
- Em telas móveis estreitas (`390 px`), os rótulos do Mapa Tático ficam naturalmente reduzidos ao exibir todo o mapa de `2,6 × 1,8 km` de uma vez (sem zoom interativo nesta fase); o Mapa Oficial e o minimapa seguem disponíveis.
