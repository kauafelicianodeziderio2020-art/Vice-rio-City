# City Stories: Vice Rio City — Relatório da Fase 5

**Fase:** 5 — Progressão, Economia, História, Pointer Lock e Metade Leste/Sul Orgânica da Ilha 1  
**Nome oficial do projeto:** `City Stories: Vice Rio`  
**Status:** Concluída, compilada, testada e verificada visualmente no navegador.

---

## 1. Resumo e Arquitetura Preservada

A Fase 5 transformou o mundo aberto das Fases 1–4 em uma experiência contínua com **progresso salvo**, **economia ativa**, **imóveis compráveis**, **reputação**, **arco de história de 3 capítulos**, **captura real do mouse via Pointer Lock API** e a **metade Leste/Sul em escala orgânica da Ilha 1 (Vice Rio City)** integrada ao mapa oficial.

Todos os sistemas anteriores permaneceram preservados e compatíveis:
- Personagens, missões iniciais e estabelecimentos (`Toninho do Pix`, `Boteco do Zé Boleto`, `Depósito`, `Coworking do Pix`, `Garagens`, `Oficinas`).
- Segunda cidade (`São Carioca / Niterói do Pix`) e as duas pontes sobre a baía.
- Sistema de trânsito, combate, mira travada, polícia (`PMVR`), minimapa e alternância de veículos.

---

## 2. Mouse e Câmera (Pointer Lock API)

Foram corrigidos o comportamento do cursor e o controle de câmera em terceira pessoa (`/src/game/core/InputManager.ts`, `/src/game/rendering/CameraController.ts` e `/src/App.tsx`):
- Captura real via **Pointer Lock API**, ocultando o ponteiro durante o gameplay (`cursor-none`).
- Rotação horizontal e vertical contínua a partir de `movementX`/`movementY`, com limite vertical confortável e sem travar nas bordas da tela.
- Desbloqueio imediato ao pressionar **`ESC`**, abrir modais, menus ou focar campos de entrada; aviso discreto (`Clique na tela para girar câmera com mouse · Esc libera`) quando destravado.
- **Controle de sensibilidade** (`0.25x` a `2.50x`) na aba **Controles** do menu de pausa, salvo automaticamente em `localStorage`.
- Fallback de rotação por arrasto (*drag-orbit*) mantido para dispositivos ou navegadores sem suporte ao bloqueio do ponteiro.

> **Observação de verificação:** No navegador headless Chromium usado na validação automatizada, `document.pointerLockElement` não ativa sem gesto real do usuário no cursor do sistema operacional; portanto, foram validados ao vivo o aviso de mouse destravado, os handlers de clique/ESC, a renderização da câmera em terceira pessoa e o controle de sensibilidade.

---

## 3. Mapeamento Geográfico (Metade Leste/Sul Orgânica da Ilha 1)

O cenário 3D (`/src/game/world/OrganicIslandBuilder.ts`, `/src/game/world/Terrain.ts`, `/src/game/world/Districts.ts`, `/src/game/world/CityBuilder.ts`) e o mapa oficial (`/assets/aistudio/image_93416030.png`) compartilham as coordenadas de `/src/game/world/RioGeography.ts`:

| Cidade / Setor | Referência Real | Regiões Fictícias | Estado |
| --- | --- | --- | --- |
| **Vice Rio City** (Ilha Oeste — Metade Leste/Sul) | Zona Sul + Centro Histórico + Maracanã/Tijuca/Corcovado | Copacabana do Sul, Ipanemão, Lebrão, Largo da Garapa, Escadaria do Wi-Fi, Estádio Maracanã, Cristo da Esperança, Maciço da Tijuca | **Construída** (escala orgânica com enseadas, encostas e 4 ilhotas) |
| **Vice Rio City** (Ilha Oeste — Metade Oeste) | Barra da Tijuca / Jacarepaguá / Alto da Boa Vista | Barra da Esperança, Jacaré Velho, Alto da Cruz | **Prevista para Fase 6** (exibida no Mapa Oficial) |
| **São Carioca** (Ilha Leste / Niterói do Pix) | Zona Portuária (Gamboa/Saúde) + Lapa + Santa Teresa + Ilha/Aeroporto | Porto Velho, Gamboa, Lapa, Santa Teresa, Vila do Povo, Praia do Povo, Ilha do Sol, Aeroporto Internacional | **Conectada pelas 2 pontes** (expansão orgânica prevista) |

Marcos 3D adicionados na Ilha 1:
- **Cristo da Esperança** `(52, -228, elevação 44)` no topo do pico norte com iluminação própria.
- **Estádio Maracanã** `(-128, -206)` em formato oval com gramado e anel de arquibancada.
- **Maciço da Tijuca** `(-206, -195)` e **enseadas curvas de Ipanemão e Lebrão** com torre da `Cobertura Lebrão`.

O **Mapa Completo (`M`)** agora possui dois modos: **`Mapa Oficial`** (imagem de referência com pinos projetados em tempo real e legenda responsiva abaixo do mapa em telas móveis) e **`Mapa Tático`** (vetor atualizado com Maracanã, Cristo, Ipanemão, Lebrão, lojas, imóveis, pontes e névoa de bairros).

---

## 4. Economia, Imóveis e Progressão

### 4.1 Economia e Lojas (`/src/game/economy/EconomySystem.ts`)
- Controle de saldo, ganhos totais, gastos totais e histórico limitado às últimas **30 transações**.
- **3 lojas interativas** no mundo 3D com modal próprio (`/src/game/ui/ShopPropertyModal.tsx`):
  1. **Boteco do Zé Boleto** — Coxinha de Vento (`R$ 25`, +35 Vida), Litrinho Trincando (`R$ 45`, +65 Vida), Café Turbo do Zé (`R$ 30`, fôlego 100%).
  2. **Farmácia Dose Certa** — Curativo Express (`R$ 80`, cura total), Colete de Espuma Reforçada (`R$ 320`, +25 Vida máxima e cura total).
  3. **Camelódromo do Zap** — Munição Caneta 9 (`R$ 120`, +24), Rajada (`R$ 210`, +60), Tira-12 (`R$ 240`, +12).

### 4.2 Imóveis Compráveis (`/src/game/economy/PropertySystem.ts`)
Cada imóvel serve como ponto de salvamento, recupera 100% da vida ao entrar e amplia as vagas da garagem (base: 4 vagas):
- **Quitinete do Beco** (Copacabana do Sul) — `R$ 1.200`, `+1 vaga`, `+60 Rep`.
- **Garagem da Laje** (Distrito Automotivo) — `R$ 1.800`, `+2 vagas`, `+90 Rep`.
- **Apê Vista do Poste** (Orla Icaraí Fake · São Carioca) — `R$ 2.500`, `+2 vagas`, `+120 Rep`.
- **Cobertura Lebrão** (Lebrão · Zona Sul) — `R$ 4.800`, `+3 vagas`, `+240 Rep`.

### 4.3 Níveis de Reputação (`/src/game/economy/ProgressionSystem.ts`)
| Nível | Título | Reputação Mínima | Desbloqueio |
| --- | --- | --- | --- |
| 1 | Novato do Calçadão | 0 Rep | Acesso livre e missões iniciais |
| 2 | Cria do Bairro | 120 Rep | Atividade **Desafio da Orla** |
| 3 | Corre Oficial | 300 Rep | Atividade **Frete do Porto** |
| 4 | Chefia da Orla | 560 Rep | Atividade **Subida ao Cristo** |
| 5 | Dono de Vice Rio | 900 Rep | Prestígio máximo na região metropolitana |

---

## 5. História (3 Capítulos) e Atividades

### Arco de História (`/src/game/missions/StorySystem.ts`)
- **Capítulo 1 — Um Favor Nada Favorável:** Missão introdutória com **Toninho do Pix** (preservada das fases anteriores).
- **Capítulo 2 — Reunião que Virou B.O. (`R$ 2.200`):** Fale com **Dra. Bia Startup** no Coworking do Pix, recupere a Planilha do Boleto na esplanada do **Estádio Maracanã** e entregue de volta.
- **Capítulo 3 — O Último Trem do Porto (`R$ 3.500`):** Encontre **Seu Valdir das Docas** na Zona Portuária e suba até o mirante do **Cristo da Esperança**.

### Atividades Disponíveis (`/src/game/missions/ActivitiesSystem.ts`)
1. **Corrida da Ponte** (`R$ 800`, `+80 Rep`, 75 s, 6 checkpoints)
2. **Entrega Expresso do Pix** (`R$ 650`, `+65 Rep`, 65 s, 4 checkpoints)
3. **Desafio da Orla** (`R$ 950`, `+95 Rep`, 70 s, 4 checkpoints — 120 Rep)
4. **Frete do Porto** (`R$ 750`, `+75 Rep`, 65 s, 3 checkpoints — 300 Rep)
5. **Subida ao Cristo** (`R$ 1.100`, `+110 Rep`, 80 s, 3 checkpoints — 560 Rep)

---

## 6. Salvamento (`localStorage`) e Interface

- **Save/Load completo** em `/src/game/core/SaveSystem.ts` usando a chave `vice_rio_save_v5`: auto-save em marcos, botão **Salvar agora** e reinício **Novo jogo** na aba **Progresso**.
- **HUD** (`/src/game/ui/GameHud.tsx`): exibe patente atual e reputação ao lado do saldo e o lembrete discreto de captura do mouse.
- **Menu de Pausa** (`/src/game/ui/PauseModal.tsx`): 3 abas (**Resumo**, **Progresso** com barra de reputação, capítulo, imóveis, vagas de garagem e últimas 10 transações, e **Controles** com slider de sensibilidade).

---

## 7. Verificação Técnica e Visual

- **Compilação (`compile_applet`):** Build concluído sem erros.
- **Checagem de tipos (`lint_applet` / `tsc --noEmit`):** 0 erros.
- **Testes unitários (`npx --yes tsx --test`):** 52/52 aprovados (45 anteriores + novas suítes de `EconomySystem`, `PropertySystem`, `ProgressionSystem`, `StorySystem` e `RioGeography`).
- **Verificação no navegador (`1440×900` e `390×844`):**
  - Console limpo: **0 erros e 0 avisos**.
  - Imagem oficial `/assets/aistudio/image_93416030.png` carregada corretamente (`1672×941`) com pinos ao vivo.
  - Salvamento confirmado em `localStorage.vice_rio_save_v5`.
  - Mobile `390×844` sem transbordamento horizontal (`scrollW === innerW === 390`).
  - **Ajustes finais aplicados após revisão visual:** separação dos rótulos `VICE RIO CITY` e `Cristo` no `Mapa Tático` e posicionamento responsivo da legenda do `Mapa Oficial` abaixo da imagem em telas estreitas para não encobrir `Ipanemão`, `Lebrão` e `Praia do Povo`.

---

## 8. Próximos Passos (Fase 6)

- Construir a **metade Oeste da Ilha 1** (`Barra da Esperança`, `Jacaré Velho`, `Alto da Cruz`) em escala orgânica.
- Expandir **São Carioca** em direção ao **Aeroporto Internacional de Vice Rio**, **Santa Teresa** e **Ilha do Sol**.
- Adicionar novos capítulos pós-Cristo e contratos recorrentes ligados aos imóveis comprados.
