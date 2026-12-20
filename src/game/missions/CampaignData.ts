import { WORLD_POIS } from '../world/CityLayout';
import { MEGA_POIS } from '../world/MegaWorldLayout';
import { RIO_HALF_ISLAND_POIS } from '../world/RioGeography';
import { SECOND_CITY_POIS } from '../world/SecondCityLayout';
import { STORY_CHARACTERS } from './StorySystem';

export type CampaignActNumber = 1 | 2 | 3 | 4 | 5;

export type CampaignContactId =
  | 'toninho'
  | 'bia'
  | 'valdir'
  | 'braga'
  | 'valenca'
  | 'kiko'
  | 'joao'
  | 'marisa';

export type CampaignChoiceId =
  | 'divida-ou-prova'
  | 'chave-do-porto'
  | 'preco-do-silencio'
  | 'destino-vice-rio';

export type CampaignEndingId = 'vice-rio-livre' | 'novo-dono-ponte';

export interface CampaignCastMember {
  id: CampaignContactId;
  name: string;
  role: string;
  x: number;
  z: number;
  idleLine: string;
}

export interface CampaignChoiceOption {
  id: string;
  label: string;
  hint: string;
  outcomeText: string;
  bonusCash: number;
  bonusRep: number;
  /** Optional wanted star adjustment ('clear' drops to 0; positive number raises minimum stars). */
  wantedEffect?: 'clear' | 2 | 3 | 4;
  endingId?: CampaignEndingId;
}

export interface CampaignChoiceDef {
  id: CampaignChoiceId;
  title: string;
  prompt: string;
  options: [CampaignChoiceOption, CampaignChoiceOption];
}

export interface CampaignMissionDef {
  id: number;
  act: CampaignActNumber;
  title: string;
  contactId: CampaignContactId;
  districtLabel: string;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  targetRadius: number;
  objectiveTalk: string;
  objectiveGo: string;
  briefing: string;
  completion: string;
  rewardCash: number;
  repBonus: number;
  /** Optional minimum wanted stars applied when starting the mission run. */
  wantedOnStart?: 1 | 2 | 3 | 4;
  choice?: CampaignChoiceDef;
}

export const CAMPAIGN_TITLE = 'A Cidade Não Esquece';

export const CAMPAIGN_ACTS: readonly { act: CampaignActNumber; title: string; subtitle: string }[] = [
  { act: 1, title: 'Ato I · De Volta ao Caos', subtitle: 'Missões 1–6 · Copabacana, Porto & Serra' },
  { act: 2, title: 'Ato II · Negócios da Cidade', subtitle: 'Missões 7–13 · São Carioca, Roça & Lapa' },
  { act: 3, title: 'Ato III · Tudo Tem um Preço', subtitle: 'Missões 14–20 · Ruínas, Usina & Maracanã' },
  { act: 4, title: 'Ato IV · A Cidade em Guerra', subtitle: 'Missões 21–27 · Cerco da PMVR & Aeroporto' },
  { act: 5, title: 'Ato V · O Preço da Vitória', subtitle: 'Missões 28–32 · Clímax & Escolha Final' },
];

export const CAMPAIGN_ENDINGS: Record<CampaignEndingId, { title: string; summary: string }> = {
  'vice-rio-livre': {
    title: 'Final A · Vice Rio Livre',
    summary:
      'Você transmitiu os arquivos do Grupo Atlântico ao vivo e entregou Roberto Valença ao Inspetor Braga. A cidade celebrou do calçadão à Ilha do Sol.',
  },
  'novo-dono-ponte': {
    title: 'Final B · O Novo Dono da Ponte',
    summary:
      'Você derrubou Valença e assumiu os ativos comunitários ao lado de Dra. Bia e Seu Valdir, mantendo os bairros de pé com caixa reforçado.',
  },
};

export const CAMPAIGN_CAST: Record<CampaignContactId, CampaignCastMember> = {
  toninho: {
    id: 'toninho',
    name: 'Toninho do Pix',
    role: 'Contato do Bairro',
    x: WORLD_POIS.missionContact.x,
    z: WORLD_POIS.missionContact.z,
    idleLine: '“Tô segurando o celular com 4% de bateria aqui, Caio. Assim que pintar serviço eu te grito!”',
  },
  bia: {
    id: 'bia',
    name: 'Dra. Bia Startup',
    role: 'Executiva do Coworking',
    x: STORY_CHARACTERS.bia.x,
    z: STORY_CHARACTERS.bia.z,
    idleLine: '“Reunião atrás de reunião, Caio. Quando precisar de acesso ao Grupo Atlântico, passa aqui.”',
  },
  valdir: {
    id: 'valdir',
    name: 'Seu Valdir das Docas',
    role: 'Veterano do Porto',
    x: STORY_CHARACTERS.valdir.x,
    z: STORY_CHARACTERS.valdir.z,
    idleLine: '“Fico de olho nos contêineres, garoto. Nada entra nessa baía sem o velho saber.”',
  },
  braga: {
    id: 'braga',
    name: 'Inspetor Braga',
    role: 'Investigador PMVR',
    x: 28,
    z: -66,
    idleLine: '“Café requentado e papelada suspeita. Feche as pendências do bairro primeiro que a gente conversa sério.”',
  },
  valenca: {
    id: 'valenca',
    name: 'Roberto Valença',
    role: 'CEO Grupo Atlântico',
    x: -560,
    z: -26,
    idleLine: '“Admiro sua energia operacional, Caio, mas ainda não está na minha agenda do trimestre.”',
  },
  kiko: {
    id: 'kiko',
    name: 'Kiko Turbinado',
    role: 'Piloto do Aeroporto',
    x: 1188,
    z: -180,
    idleLine: '“Bimotora revisada no arame e na fé. Quando a fuga apertar, você sabe onde me achar.”',
  },
  joao: {
    id: 'joao',
    name: 'Seu João da Roça',
    role: 'Produtor Rural',
    x: -332,
    z: -738,
    idleLine: '“Aqui na Vila do Sapo a terra é de quem planta, não de quem imprime boleto.”',
  },
  marisa: {
    id: 'marisa',
    name: 'Marisa do Bonde',
    role: 'Líder Comunitária da Lapa',
    x: 874,
    z: -26,
    idleLine: '“Os arcos estão de pé há séculos e não vai ser construtora de LED que vai derrubar.”',
  },
};

export function resolveContactIdFromPrompt(promptId: string): CampaignContactId | null {
  switch (promptId) {
    case 'toninho-do-pix':
      return 'toninho';
    case 'story-bia':
      return 'bia';
    case 'story-valdir':
      return 'valdir';
    case 'inspetor-braga':
      return 'braga';
    case 'roberto-valenca':
      return 'valenca';
    case 'kiko-turbinado':
      return 'kiko';
    case 'seu-joao':
      return 'joao';
    case 'marisa-bonde':
      return 'marisa';
    default:
      return null;
  }
}

export const CAMPAIGN_MISSIONS: readonly CampaignMissionDef[] = [
  // ---- ATO I (1–6) ---- (M1–M3 synced with preserved legacy MissionSystem + StorySystem)
  {
    id: 1,
    act: 1,
    title: 'Um Favor Nada Favorável',
    contactId: 'toninho',
    districtLabel: 'Copabacana / Depósito do Zé',
    targetX: WORLD_POIS.depotDoor.x,
    targetZ: WORLD_POIS.depotDoor.z,
    targetLabel: 'Depósito do Zé',
    targetRadius: 8,
    objectiveTalk: 'Fale com Toninho do Pix ao lado do Boteco do Zé.',
    objectiveGo: 'Recupere a maleta no Depósito do Zé e despiste a PMVR.',
    briefing: '“Pega o caderninho de fiado no Depósito do Zé antes que vire boleto em dobro.”',
    completion: 'Caderninho recuperado! Nele havia um código criptografado do Grupo Atlântico.',
    rewardCash: 1500,
    repBonus: 140,
  },
  {
    id: 2,
    act: 1,
    title: 'Reunião que Virou B.O.',
    contactId: 'bia',
    districtLabel: 'Coworking do Pix / Maracanã',
    targetX: RIO_HALF_ISLAND_POIS.maracana.x,
    targetZ: RIO_HALF_ISLAND_POIS.maracana.z + 48,
    targetLabel: 'Esplanada do Maracanã',
    targetRadius: 12,
    objectiveTalk: 'Fale com Dra. Bia Startup perto do Coworking do Pix.',
    objectiveGo: 'Recupere a planilha perdida na esplanada do Maracanã.',
    briefing: '“Traz a planilha do Maracanã antes que o conselho feche a firma.”',
    completion: 'Planilha entregue! Bia confirmou que os repasses suspeitos levam ao porto.',
    rewardCash: 2200,
    repBonus: 180,
  },
  {
    id: 3,
    act: 1,
    title: 'O Último Trem do Porto',
    contactId: 'valdir',
    districtLabel: 'Zona Portuária / Cristo da Esperança',
    targetX: RIO_HALF_ISLAND_POIS.cristo.x,
    targetZ: RIO_HALF_ISLAND_POIS.cristo.z + 18,
    targetLabel: 'Mirante do Cristo da Esperança',
    targetRadius: 16,
    objectiveTalk: 'Fale com Seu Valdir na Zona Portuária.',
    objectiveGo: 'Suba ao mirante do Cristo da Esperança para mapear a cidade.',
    briefing: '“Sobe até o Cristo e vê o tamanho do apetite do Grupo Atlântico.”',
    completion: 'De lá de cima ficou claro: o cerco cobre da Barra até a Ilha do Sol.',
    rewardCash: 3500,
    repBonus: 300,
  },
  {
    id: 4,
    act: 1,
    title: 'Entrega na Contracapa',
    contactId: 'toninho',
    districtLabel: 'Jacaré Velho',
    targetX: -520,
    targetZ: -260,
    targetLabel: 'Oficina de Jacaré Velho',
    targetRadius: 15,
    objectiveTalk: 'Fale com Toninho do Pix em Copabacana (Ato I · M4).',
    objectiveGo: 'Leve o HD de backups pelo corredor oeste até Jacaré Velho.',
    briefing:
      '“Caio! Copiei os recibos do caderninho num HD velho. Leva pela Estrada do Jacaré até a oficina do canal antes que bloqueiem meu CPF.”',
    completion: 'HD entregue na oficina de Jacaré Velho! O técnico começou a quebrar a senha.',
    rewardCash: 1600,
    repBonus: 120,
  },
  {
    id: 5,
    act: 1,
    title: 'Chá de Cadeira na Barra',
    contactId: 'bia',
    districtLabel: 'Barra da Esperança',
    targetX: MEGA_POIS.barraPlaza.x,
    targetZ: MEGA_POIS.barraPlaza.z - 12,
    targetLabel: 'Lote do Projeto Novo Horizonte',
    targetRadius: 16,
    objectiveTalk: 'Fale com Dra. Bia no Coworking do Pix (Ato I · M5).',
    objectiveGo: 'Vá até a Barra da Esperança e fotografe o lote da lagoa.',
    briefing:
      '“O Grupo Atlântico comprou meia lagoa na Barra sem licença. Passa lá perto dos condomínios novos e confirma as placas da obra.”',
    completion: 'Terreno confirmado na Barra da Esperança! As obras avançam direto sobre o canal.',
    rewardCash: 2100,
    repBonus: 140,
  },
  {
    id: 6,
    act: 1,
    title: 'Batismo na Serra',
    contactId: 'valdir',
    districtLabel: 'Serra do Boleto',
    targetX: -128,
    targetZ: -495,
    targetLabel: 'Curva do Posto da Serra',
    targetRadius: 16,
    objectiveTalk: 'Fale com Seu Valdir nas docas (Ato I · M6).',
    objectiveGo: 'Suba a Rodovia da Serra e intercepte os documentos dos moradores.',
    briefing:
      '“Um furgão de fiscalização privada levou as escrituras do pessoal subindo a Serra do Boleto. Corre atrás pela serra e recupera essa pasta!”',
    completion: 'Ato I concluído! As escrituras estão salvas e o Grupo Atlântico agora sabe seu nome.',
    rewardCash: 2800,
    repBonus: 180,
    wantedOnStart: 1,
  },

  // ---- ATO II (7–13) ----
  {
    id: 7,
    act: 2,
    title: 'Carga de Laranja',
    contactId: 'valdir',
    districtLabel: 'Porto Velho / Gamboa',
    targetX: MEGA_POIS.portoVelhoCrane.x,
    targetZ: MEGA_POIS.portoVelhoCrane.z + 16,
    targetLabel: 'Cais de Porto Velho',
    targetRadius: 16,
    objectiveTalk: 'Fale com Seu Valdir para iniciar o Ato II (M7).',
    objectiveGo: 'Inspecione o contêiner suspeito no cais de Porto Velho.',
    briefing:
      '“Chegou um lote inteiro declarado como suco de laranja no Porto Velho, mas pesa feito servidor bancário. Vai conferir o guindaste norte.”',
    completion: 'Bingo! Dentro do contêiner havia placas de pedágio e terminais da Ponte.',
    rewardCash: 2600,
    repBonus: 160,
  },
  {
    id: 8,
    act: 2,
    title: 'O Bonde Não Para',
    contactId: 'marisa',
    districtLabel: 'Lapa & Santa Teresa',
    targetX: MEGA_POIS.santaTeresa.x,
    targetZ: MEGA_POIS.santaTeresa.z,
    targetLabel: 'Estação do Bonde · Santa Teresa',
    targetRadius: 16,
    objectiveTalk: 'Procure Marisa do Bonde perto dos Arcos da Lapa (M8).',
    objectiveGo: 'Suba a ladeira de Santa Teresa e avise as testemunhas no bonde.',
    briefing:
      '“Bem-vindo à Lapa, Caio. Os fiscais querem lacrar a ladeira hoje. Passa lá no bonde de Santa Teresa e garante que as testemunhas guardem os vídeos.”',
    completion: 'Testemunhas protegidas! Santa Teresa inteira agora apoia sua investigação.',
    rewardCash: 2700,
    repBonus: 170,
  },
  {
    id: 9,
    act: 2,
    title: 'Um Café com o Inspetor',
    contactId: 'braga',
    districtLabel: 'Centro / Largo da Garapa',
    targetX: 28,
    targetZ: -44,
    targetLabel: 'Banca do Centro',
    targetRadius: 14,
    objectiveTalk: 'Encontre o Inspetor Braga no Largo da Garapa (M9).',
    objectiveGo: 'Recolha o envelope lacrado na banca central do quarteirão.',
    briefing:
      '“Chinelão. O código do caderninho do Zé bate com três contas-fantasma do Grupo Atlântico. Pega meu envelope na banca — sem fazer cena.”',
    completion: 'Braga virou aliado discreto. Você agora tem a lista de contratos manipulados.',
    rewardCash: 2400,
    repBonus: 190,
  },
  {
    id: 10,
    act: 2,
    title: 'A Fazenda do Seu João',
    contactId: 'joao',
    districtLabel: 'Vale da Roça · Vila do Sapo',
    targetX: MEGA_POIS.vilaDoSapo.x,
    targetZ: MEGA_POIS.vilaDoSapo.z,
    targetLabel: 'Praça da Vila do Sapo',
    targetRadius: 16,
    objectiveTalk: 'Visite Seu João no sítio do Vale da Roça (M10).',
    objectiveGo: 'Leve as peças pela estrada de terra até a Vila do Sapo.',
    briefing:
      '“Os engravatados querem cercar nossa estrada de terra, meu filho. Leva essas peças até o armazém da Vila do Sapo antes de anoitecer.”',
    completion: 'Suprimentos entregues na Vila do Sapo! Os produtores rurais fecharam com você.',
    rewardCash: 2900,
    repBonus: 180,
  },
  {
    id: 11,
    act: 2,
    title: 'Rádio Pirata do Alto',
    contactId: 'toninho',
    districtLabel: 'Alto da Cruz',
    targetX: MEGA_POIS.altoRadioTower.x + 12,
    targetZ: MEGA_POIS.altoRadioTower.z + 8,
    targetLabel: 'Torre da Rádio Pirata',
    targetRadius: 16,
    objectiveTalk: 'Fale com Toninho do Pix em Copabacana (M11).',
    objectiveGo: 'Suba ao Alto da Cruz e religue o repetidor da rádio comunitária.',
    briefing:
      '“Derrubaram o sinal do morro pra ninguém ver a matéria do porto! Sobe no Alto da Cruz e liga o repetidor da torre.”',
    completion: 'A rádio voltou no ar! A notícia da fraude já roda nos dois lados da baía.',
    rewardCash: 3100,
    repBonus: 200,
  },
  {
    id: 12,
    act: 2,
    title: 'Dívida ou Prova',
    contactId: 'bia',
    districtLabel: 'Vale do Pix · São Carioca',
    targetX: SECOND_CITY_POIS.cafeDoor.x + 18,
    targetZ: SECOND_CITY_POIS.cafeDoor.z - 16,
    targetLabel: 'Cofre do Vale do Pix',
    targetRadius: 14,
    objectiveTalk: 'Fale com Dra. Bia sobre o disco de faturamento (M12 · Escolha).',
    objectiveGo: 'Busque o disco de contabilidade dupla no cofre do Vale do Pix.',
    briefing:
      '“Consegui o disco original de faturamento do Valença. Quando pegar, você decide se entrega só pra mim ou manda cópia pro Inspetor Braga.”',
    completion: 'Decisão registrada! O equilíbrio entre dinheiro e justiça mudou em Vice Rio.',
    rewardCash: 2000,
    repBonus: 120,
    choice: {
      id: 'divida-ou-prova',
      title: 'Dívida ou Prova',
      prompt: 'Você está com o disco de contabilidade dupla do Grupo Atlântico. Qual caminho seguir?',
      options: [
        {
          id: 'bia-disco',
          label: 'Entregar à Dra. Bia',
          hint: '+R$ 4.500 extras · +120 Rep · reforça caixa rápido',
          outcomeText: 'Dra. Bia travou as dívidas da startup e transferiu um bônus gordo na hora.',
          bonusCash: 4500,
          bonusRep: 120,
        },
        {
          id: 'braga-copia',
          label: 'Enviar cópia ao Inspetor Braga',
          hint: '+R$ 2.000 · +240 Rep · zera alerta policial',
          outcomeText: 'Braga abriu inquérito reservado e abafou o alerta da PMVR contra você.',
          bonusCash: 2000,
          bonusRep: 240,
          wantedEffect: 'clear',
        },
      ],
    },
  },
  {
    id: 13,
    act: 2,
    title: 'Volta Rápida no Asfalto',
    contactId: 'kiko',
    districtLabel: 'Aeroporto Internacional',
    targetX: MEGA_POIS.aeroportoRunway.x,
    targetZ: MEGA_POIS.aeroportoRunway.z,
    targetLabel: 'Cabeceira da Pista 09/27',
    targetRadius: 18,
    objectiveTalk: 'Fale com Kiko Turbinado no terminal do Aeroporto (M13).',
    objectiveGo: 'Teste a rota de fuga até o centro da Pista 09/27.',
    briefing:
      '“Se a casa cair no Ato III, a gente precisa conhecer cada buraco da pista. Acelera lá na cabeceira 09/27 e marca o tempo.”',
    completion: 'Ato II concluído! Rota aérea e terrestre mapeada de ponta a ponta.',
    rewardCash: 3400,
    repBonus: 210,
  },

  // ---- ATO III (14–20) ----
  {
    id: 14,
    act: 3,
    title: 'Hóspede Sem Reserva',
    contactId: 'braga',
    districtLabel: 'Hotel Fantasma da Serra',
    targetX: MEGA_POIS.hotelFantasma.x,
    targetZ: MEGA_POIS.hotelFantasma.z + 20,
    targetLabel: 'Fachada do Hotel Fantasma',
    targetRadius: 16,
    objectiveTalk: 'Fale com o Inspetor Braga para abrir o Ato III (M14).',
    objectiveGo: 'Investigue o Hotel Fantasma da Serra no alto da rodovia.',
    briefing:
      '“Os topógrafos que sumiram deixaram o último sinal de celular no Hotel Fantasma da Serra. Vai lá e confere o saguão.”',
    completion: 'Cadernos de medição recuperados! As plantas revelam desvios milionários na usina.',
    rewardCash: 3600,
    repBonus: 220,
  },
  {
    id: 15,
    act: 3,
    title: 'Sinal Vermelho na Gamboa',
    contactId: 'valdir',
    districtLabel: 'Gamboa / Praia do Povo',
    targetX: MEGA_POIS.gamboaYard.x,
    targetZ: MEGA_POIS.gamboaYard.z,
    targetLabel: 'Pátio Ferroviário da Gamboa',
    targetRadius: 16,
    objectiveTalk: 'Fale com Seu Valdir nas docas (M15).',
    objectiveGo: 'Resgate o informante encurralado no pátio da Gamboa.',
    briefing:
      '“O vigia que abriu o bico tá escondido entre os galpões da Gamboa. Corre lá antes que a escolta privada ache ele.”',
    completion: 'Informante a salvo! Ele entregou o horário de troca da guarda na Usina do Norte.',
    rewardCash: 3900,
    repBonus: 230,
    wantedOnStart: 2,
  },
  {
    id: 16,
    act: 3,
    title: 'A Usina do Norte',
    contactId: 'bia',
    districtLabel: 'Usina Desativada do Norte',
    targetX: MEGA_POIS.usinaNorte.x,
    targetZ: MEGA_POIS.usinaNorte.z + 18,
    targetLabel: 'Pátio da Usina Desativada',
    targetRadius: 18,
    objectiveTalk: 'Fale com Dra. Bia no Coworking (M16).',
    objectiveGo: 'Infiltre-se na Usina Desativada do Norte e copie os logs.',
    briefing:
      '“Valença escondeu os servidores clandestinos dentro da Usina Desativada. Atravessa o Viaduto da Serra e copia o registro.”',
    completion: 'Logs copiados! As assinaturas digitais ligam tudo diretamente a Roberto Valença.',
    rewardCash: 4200,
    repBonus: 240,
  },
  {
    id: 17,
    act: 3,
    title: 'Noite de Clássico',
    contactId: 'toninho',
    districtLabel: 'Estádio Maracanã (Interior)',
    targetX: RIO_HALF_ISLAND_POIS.maracana.x,
    targetZ: RIO_HALF_ISLAND_POIS.maracana.z,
    targetLabel: 'Centro do Gramado do Maracanã',
    targetRadius: 15,
    objectiveTalk: 'Fale com Toninho do Pix (M17).',
    objectiveGo: 'Entre pelos túneis do Maracanã até o centro do gramado.',
    briefing:
      '“Um ex-contador marcou encontro bem no círculo central do Maracanã reformado! Entra pelo túnel sul e fica esperto com emboscada.”',
    completion: 'Você escapou da armadilha no Maracanã com o pen drive criptografado no bolso!',
    rewardCash: 4500,
    repBonus: 260,
    wantedOnStart: 2,
  },
  {
    id: 18,
    act: 3,
    title: 'Farol Apagado',
    contactId: 'valdir',
    districtLabel: 'Ilha do Sol',
    targetX: MEGA_POIS.ilhaDoSolLighthouse.x - 10,
    targetZ: MEGA_POIS.ilhaDoSolLighthouse.z,
    targetLabel: 'Farol da Ilha do Sol',
    targetRadius: 16,
    objectiveTalk: 'Fale com Seu Valdir nas docas (M18).',
    objectiveGo: 'Atravesse a Ponte da Ilha do Sol até o farol e pegue a caixa-preta.',
    briefing:
      '“O barco de cargas do Grupo Atlântico encalhou na Ilha do Sol. Atravessa a ponte costeira e pega a caixa-preta perto do farol.”',
    completion: 'Caixa-preta recuperada! A rota de fuga aérea de Valença está confirmada.',
    rewardCash: 4800,
    repBonus: 270,
  },
  {
    id: 19,
    act: 3,
    title: 'A Chave do Porto',
    contactId: 'valdir',
    districtLabel: 'Serra do Boleto / Usina',
    targetX: 120,
    targetZ: -510,
    targetLabel: 'Viaduto da Serra do Boleto',
    targetRadius: 18,
    objectiveTalk: 'Fale com Seu Valdir (M19 · Escolha).',
    objectiveGo: 'Alcance o Viaduto da Serra do Boleto antes do bloqueio.',
    briefing:
      '“O caminhão dos estivadores tá passando no viaduto ao mesmo tempo que o backup final sai da usina. Você só vai ter tempo pra um lado.”',
    completion: 'Escolha cravada na Serra! Seus aliados se reorganizam para o Ato IV.',
    rewardCash: 3000,
    repBonus: 180,
    choice: {
      id: 'chave-do-porto',
      title: 'A Chave do Porto',
      prompt: 'Duas emergências ao mesmo tempo no Viaduto da Serra. O que você prioriza?',
      options: [
        {
          id: 'proteger-valdir',
          label: 'Proteger o caminhão de Seu Valdir',
          hint: '+R$ 5.000 · +260 Rep · lealdade total do porto',
          outcomeText: 'Você escoltou os estivadores em segurança. Seu Valdir jurou fechar o porto por você.',
          bonusCash: 5000,
          bonusRep: 260,
        },
        {
          id: 'invadir-usina',
          label: 'Desviar para o servidor da Usina',
          hint: '+R$ 7.200 · +180 Rep · alerta policial sobe',
          outcomeText: 'Você tomou o servidor inteiro do Valença, mas a sirene tocou pela serra inteira!',
          bonusCash: 7200,
          bonusRep: 180,
          wantedEffect: 2,
        },
      ],
    },
  },
  {
    id: 20,
    act: 3,
    title: 'Dossiê Atlântico',
    contactId: 'braga',
    districtLabel: 'Santa Teresa / Lapa',
    targetX: MEGA_POIS.arcosDaLapa.x,
    targetZ: MEGA_POIS.arcosDaLapa.z + 18,
    targetLabel: 'Arcos da Lapa',
    targetRadius: 16,
    objectiveTalk: 'Fale com o Inspetor Braga (M20).',
    objectiveGo: 'Entregue a cópia do dossiê sob os Arcos da Lapa.',
    briefing:
      '“Juntamos quase tudo, Caio. Deixa o dossiê consolidado com meu contato nos Arcos da Lapa. Valença já comprou passagem pra sumir.”',
    completion: 'Ato III concluído! Valença declarou guerra aberta e colocou a cidade em alerta.',
    rewardCash: 5200,
    repBonus: 290,
  },

  // ---- ATO IV (21–27) ----
  {
    id: 21,
    act: 4,
    title: 'Alerta Geral',
    contactId: 'braga',
    districtLabel: 'Ponte do Boleto Longo',
    targetX: 290,
    targetZ: -4,
    targetLabel: 'Meio da Ponte do Boleto Longo',
    targetRadius: 20,
    objectiveTalk: 'Fale com o Inspetor Braga para iniciar o Ato IV (M21).',
    objectiveGo: 'Fure o cerco cruzando a Ponte do Boleto Longo sob perseguição.',
    briefing:
      '“A cúpula vendida mandou fechar a cidade atrás de você! Pega um carro rápido e cruza a Ponte do Boleto Longo com o sinalizador.”',
    completion: 'Bloqueio furado! Você atravessou a baía com a PMVR na cola.',
    rewardCash: 5500,
    repBonus: 300,
    wantedOnStart: 3,
  },
  {
    id: 22,
    act: 4,
    title: 'O Último Galpão',
    contactId: 'valdir',
    districtLabel: 'Porto Velho',
    targetX: 640,
    targetZ: -290,
    targetLabel: 'Armazém Leste · Porto Velho',
    targetRadius: 16,
    objectiveTalk: 'Fale com Seu Valdir (M22).',
    objectiveGo: 'Corra ao armazém leste de Porto Velho para salvar os arquivos.',
    briefing:
      '“Tão tentando queimar as caixas de nota fiscal no último galpão do Porto Velho! Chega lá rápido.”',
    completion: 'Arquivos salvos antes do fogo! A prova documental continua intacta.',
    rewardCash: 5600,
    repBonus: 300,
  },
  {
    id: 23,
    act: 4,
    title: 'Vila do Povo Resiste',
    contactId: 'bia',
    districtLabel: 'Vila do Povo',
    targetX: MEGA_POIS.vilaDoPovoPlaza.x,
    targetZ: MEGA_POIS.vilaDoPovoPlaza.z,
    targetLabel: 'Praça da Vila do Povo',
    targetRadius: 18,
    objectiveTalk: 'Fale com Dra. Bia (M23).',
    objectiveGo: 'Leve os geradores até a Praça da Vila do Povo.',
    briefing:
      '“Cortaram a luz da Vila do Povo pra assustar os moradores antes da votação. Entrega os geradores na praça central.”',
    completion: 'As luzes da Vila do Povo acenderam! Os moradores bloquearam os caminhões da empresa.',
    rewardCash: 5800,
    repBonus: 320,
  },
  {
    id: 24,
    act: 4,
    title: 'Desvio na Estrada da Roça',
    contactId: 'joao',
    districtLabel: 'Vale da Roça · Vila do Sapo',
    targetX: 240,
    targetZ: -760,
    targetLabel: 'Trevo Rural Leste',
    targetRadius: 18,
    objectiveTalk: 'Fale com Seu João da Roça (M24).',
    objectiveGo: 'Percorra a estrada de terra até o trevo rural leste.',
    briefing:
      '“Os fiscais estão subindo pelo lado leste pra cercar a Vila do Sapo. Voa pela estrada de terra e fecha a porteira do trevo!”',
    completion: 'Bairros do norte avisados a tempo! A zona rural inteira está blindada.',
    rewardCash: 6000,
    repBonus: 320,
  },
  {
    id: 25,
    act: 4,
    title: 'O Preço do Silêncio',
    contactId: 'valenca',
    districtLabel: 'Barra da Esperança',
    targetX: MEGA_POIS.barraPlaza.x + 28,
    targetZ: MEGA_POIS.barraPlaza.z,
    targetLabel: 'Mesa de Negociação · Barra',
    targetRadius: 14,
    objectiveTalk: 'Encare Roberto Valença na Barra da Esperança (M25 · Escolha).',
    objectiveGo: 'Aproxime-se da pasta de contrato na praça da Barra.',
    briefing:
      '“Chegamos longe, Caio. Todo mundo tem um preço de boleto. Assina o acordo e some rico, ou rasga e enfrenta a PMVR inteira.”',
    completion: 'O confronto cara a cara terminou! Agora não existe mais volta.',
    rewardCash: 4000,
    repBonus: 200,
    choice: {
      id: 'preco-do-silencio',
      title: 'O Preço do Silêncio',
      prompt: 'Roberto Valença estende um contrato milionário de silêncio. O que você faz?',
      options: [
        {
          id: 'aceitar-acordo',
          label: 'Fingir aceitar o acordo temporário',
          hint: '+R$ 15.000 · +100 Rep · ganha fôlego financeiro',
          outcomeText: 'Você embolsou o adiantamento para financiar a virada final no aeroporto.',
          bonusCash: 15000,
          bonusRep: 100,
        },
        {
          id: 'rasgar-contrato',
          label: 'Rasgar o contrato ao vivo',
          hint: '+R$ 4.000 · +420 Rep · perseguição imediata 4 estrelas',
          outcomeText: 'Você rasgou o papel na frente das câmeras! Valença acionou toda a força da PMVR!',
          bonusCash: 4000,
          bonusRep: 420,
          wantedEffect: 4,
        },
      ],
    },
  },
  {
    id: 26,
    act: 4,
    title: 'Pista Livre',
    contactId: 'kiko',
    districtLabel: 'Aeroporto Internacional',
    targetX: 1510,
    targetZ: -120,
    targetLabel: 'Hangar Leste · Aeroporto',
    targetRadius: 18,
    objectiveTalk: 'Fale com Kiko Turbinado no Aeroporto (M26).',
    objectiveGo: 'Corra pela pista principal e trave o jato de carga no hangar leste.',
    briefing:
      '“O avião de carga do Valença tá aquecendo turbina! Atravessa a pista 09/27 e corta o caminhão de combustível no hangar leste.”',
    completion: 'Aeronave travada no chão! Valença não sai da cidade voando.',
    rewardCash: 6800,
    repBonus: 360,
    wantedOnStart: 3,
  },
  {
    id: 27,
    act: 4,
    title: 'O Lado Certo da Farda',
    contactId: 'braga',
    districtLabel: 'Alto da Cruz / Serra',
    targetX: -520,
    targetZ: -610,
    targetLabel: 'Mirante do Alto da Cruz',
    targetRadius: 18,
    objectiveTalk: 'Fale com o Inspetor Braga (M27).',
    objectiveGo: 'Leve as gravações ao encontro do Tenente Ferraz no Alto da Cruz.',
    briefing:
      '“O Tenente Ferraz aceitou ouvir as gravações das ordens falsas lá no Alto da Cruz. Mostra a verdade pra ele e vira a corporação.”',
    completion: 'Ato IV concluído! Parte da PMVR recuou — hora do ato final.',
    rewardCash: 7000,
    repBonus: 380,
  },

  // ---- ATO V (28–32) ----
  {
    id: 28,
    act: 5,
    title: 'Todos os Bairros',
    contactId: 'toninho',
    districtLabel: 'Maracanã',
    targetX: RIO_HALF_ISLAND_POIS.maracana.x,
    targetZ: RIO_HALF_ISLAND_POIS.maracana.z + 52,
    targetLabel: 'Portão Sul do Maracanã',
    targetRadius: 18,
    objectiveTalk: 'Fale com Toninho do Pix para abrir o Ato V (M28).',
    objectiveGo: 'Reúna os líderes de bairro no Portão Sul do Maracanã.',
    briefing:
      '“É a reta final, irmão! Todo mundo — Copabacana, Lapa, Porto e Vila do Povo — tá esperando teu sinal na frente do Maracanã.”',
    completion: 'A coalizão dos bairros está fechada! O transmissor está pronto.',
    rewardCash: 7500,
    repBonus: 400,
  },
  {
    id: 29,
    act: 5,
    title: 'Caçada na Enseada',
    contactId: 'valdir',
    districtLabel: 'Ilha do Sol · Enseada Secreta',
    targetX: MEGA_POIS.enseadaSecreta.x,
    targetZ: MEGA_POIS.enseadaSecreta.z,
    targetLabel: 'Enseada Secreta · Ilha do Sol',
    targetRadius: 18,
    objectiveTalk: 'Fale com Seu Valdir (M29).',
    objectiveGo: 'Intercepte o veículo de apoio de Valença na Enseada Secreta.',
    briefing:
      '“Valença tentou esconder a chave-mestra numa enseada atrás da Ilha do Sol. Corre lá e corta a rota dele!”',
    completion: 'Chave-mestra nas suas mãos! Sem ela os cofres da empresa congelam.',
    rewardCash: 8200,
    repBonus: 420,
  },
  {
    id: 30,
    act: 5,
    title: 'Subida Sem Freio',
    contactId: 'bia',
    districtLabel: 'Cristo da Esperança',
    targetX: RIO_HALF_ISLAND_POIS.cristo.x,
    targetZ: RIO_HALF_ISLAND_POIS.cristo.z + 18,
    targetLabel: 'Antena no Cristo da Esperança',
    targetRadius: 18,
    objectiveTalk: 'Fale com Dra. Bia (M30).',
    objectiveGo: 'Leve o transmissor portátil até o Cristo da Esperança sob alerta.',
    briefing:
      '“O único ponto que cobre os 4,68 km² da cidade é o mirante do Cristo. Sobe com o transmissor — a escolta vai tentar te parar!”',
    completion: 'Transmissor instalado no Cristo! Falta apenas um clique para o sinal entrar no ar.',
    rewardCash: 9000,
    repBonus: 460,
    wantedOnStart: 4,
  },
  {
    id: 31,
    act: 5,
    title: 'Noite em Vice Rio',
    contactId: 'braga',
    districtLabel: 'Praia do Povo / Ponte Leste',
    targetX: MEGA_POIS.praiaDoPovoKiosk.x,
    targetZ: MEGA_POIS.praiaDoPovoKiosk.z - 22,
    targetLabel: 'Comboio na Praia do Povo',
    targetRadius: 20,
    objectiveTalk: 'Fale com o Inspetor Braga (M31).',
    objectiveGo: 'Desmonte a última escolta de Valença na orla da Praia do Povo.',
    briefing:
      '“A escolta final tá cruzando a Praia do Povo rumo à Ilha do Sol. Barra esse comboio que eu cerco a ponte atrás de você!”',
    completion: 'Escolta desmantelada! Roberto Valença está sozinho no Farol da Ilha do Sol.',
    rewardCash: 10500,
    repBonus: 500,
    wantedOnStart: 3,
  },
  {
    id: 32,
    act: 5,
    title: 'A Cidade Não Esquece',
    contactId: 'braga',
    districtLabel: 'Ilha do Sol · Final',
    targetX: MEGA_POIS.ilhaDoSolLighthouse.x,
    targetZ: MEGA_POIS.ilhaDoSolLighthouse.z,
    targetLabel: 'Farol da Ilha do Sol (Final)',
    targetRadius: 18,
    objectiveTalk: 'Fale com o Inspetor Braga para a missão final (M32 · Final).',
    objectiveGo: 'Vá até o Farol da Ilha do Sol e decida o futuro de Vice Rio City.',
    briefing:
      '“Valença tá esperando no farol com o sinal travado. O botão é seu, Caio. Decide como a cidade vai lembrar desta noite.”',
    completion: 'Campanha concluída! Todo o mapa gigante segue livre para você explorar.',
    rewardCash: 15000,
    repBonus: 600,
    choice: {
      id: 'destino-vice-rio',
      title: 'A Cidade Não Esquece — Decisão Final',
      prompt: 'Roberto Valença está encurralado e o transmissor no Cristo aguarda seu comando. Qual será o futuro de Vice Rio City?',
      options: [
        {
          id: 'final-vice-rio-livre',
          label: 'Vice Rio Livre (Publicar tudo)',
          hint: '+R$ 25.000 · +1.000 Rep · Justiça pública & festa na cidade',
          outcomeText:
            'Você transmitiu o dossiê inteiro ao vivo! Valença saiu algemado pelo Inspetor Braga e Vice Rio City explodiu em festa!',
          bonusCash: 25000,
          bonusRep: 1000,
          wantedEffect: 'clear',
          endingId: 'vice-rio-livre',
        },
        {
          id: 'final-novo-dono',
          label: 'O Novo Dono da Ponte',
          hint: '+R$ 60.000 · +600 Rep · Assume os ativos com Bia e Valdir',
          outcomeText:
            'Valença renunciou em silêncio e transferiu os contratos para o conselho comunitário liderado por você, Dra. Bia e Seu Valdir!',
          bonusCash: 60000,
          bonusRep: 600,
          wantedEffect: 'clear',
          endingId: 'novo-dono-ponte',
        },
      ],
    },
  },
];
