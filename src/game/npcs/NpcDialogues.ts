export type DialogueCategory =
  | 'chat'
  | 'phone'
  | 'wait'
  | 'traffic'
  | 'horn'
  | 'bump'
  | 'greet'
  | 'vendor'
  | 'beach'
  | 'morro'
  | 'centro'
  | 'porto';

/**
 * Everyday Brazilian carioca dialogue pool balancing grounded neighborhood
 * chatter with the light satirical humor of City Stories: Vice Rio City.
 */
export const NPC_DIALOGUES: Record<DialogueCategory, readonly string[]> = {
  chat: [
    'E aí, passou no Zé Boleto hoje? O salgado subiu de novo.',
    'Cara, esse calor das quatro tá pedindo um mate gelado.',
    'Tentei resolver no banco, saí de lá com três protocolos e nenhuma resposta.',
    'A vista da praça ficou boa demais depois que reformaram a fonte.',
    'Ontem a linha 404 passou dois seguidos, hoje sumiu do mapa.',
    'Mandei áudio de quatro minutos e ele respondeu só "beleza".',
  ],
  phone: [
    'Tô chegando, já tô virando a esquina!',
    'Não ouvi nada, tá uma buzinação aqui na avenida.',
    'Espera aí que o sinal caiu pra um tracinho...',
    'Pode deixar que eu passo na padaria antes de subir.',
    'Manda no Pix que eu confirmo aqui na hora.',
  ],
  wait: [
    'Será que o 404 existe mesmo ou é lenda urbana?',
    'Vinte minutos no ponto e nada do ônibus apontar.',
    'Se demorar mais cinco, vou andando até o Centro.',
    'Pelo menos a brisa da praia ajuda a esperar.',
  ],
  traffic: [
    'Calma, motorista, deixa o pedestre atravessar em paz!',
    'Ninguém respeita a faixa nessa avenida hoje.',
    'Sinal fechou e o cara ainda acelera...',
    'Trânsito na Atlântida a essa hora é teste de paciência.',
  ],
  horn: [
    'Ei! Buzinar não vai fazer o carro voar não!',
    'Opa, susto! Calma aí, chefe!',
    'Todo dia essa sinfonia de buzina na esquina.',
    'Ô campeão, o sinal tá vermelho pra todo mundo!',
    'Que pressa é essa, meu consagrado?',
  ],
  bump: [
    'Opa, desculpa aí! Foi mal, chefe.',
    'Ei, calma! A calçada é larga pros dois.',
    'Passando na corrida, hein? Bom treino!',
    'Tranquilo, ninguém derrubou o chinelo.',
  ],
  greet: [
    'Fala, Caio! Tudo na paz por Copabacana?',
    'E aí, beleza? Aproveitando a tarde de sol?',
    'Boa tarde! Essa camisa florida dá pra ver lá do morro.',
    'Tudo certo? Se for pro Centro, prepara a perna.',
    'Fala, vizinho! Dizem que em breve a cidade libera carro pra dirigir.',
  ],
  vendor: [
    'Promoção relâmpago! Capinha, cabo turbo e guarda-chuva!',
    'Chega mais, freguês! No Pix tem aquele descontinho amigo.',
    'Carregador que carrega até a esperança, só hoje!',
    'Olha o preço justo, mais barato que o café do posto.',
    'Se levar dois, o terceiro sai pelo preço de três — brincadeira!',
  ],
  beach: [
    'A água tá gelada, mas vale a pena depois de caminhar.',
    'O coco tá caro, mas a vista da orla continua de graça.',
    'Nada melhor que fechar a tarde no calçadão.',
    'Cuidado com a areia quente perto da ciclovia.',
  ],
  morro: [
    'Aqui no mirante o vento é bom, só o Wi-Fi que tem um tracinho.',
    'A escadaria colorida cansa, mas a vista da cidade compensa demais.',
    'Dá pra ver do porto até a praia daqui de cima!',
    'Sobe com calma que no Bar da Laje sempre tem refresco.',
  ],
  centro: [
    'Saí do escritório só pra tomar um ar perto do Largo da Garapa.',
    'No Cine Gambiarra hoje tem sessão dupla de clássico nacional.',
    'Adoro quando o sol bate nos prédios espelhados do Centro.',
    'Se atravessar a Presidente Pix, já chega na Vila dos Ipês.',
  ],
  porto: [
    'Chegou lote novo de contêiner hoje cedo no cais.',
    'O guindaste tá firme desde as seis da manhã.',
    'Lá na Oficina Martelinho o pessoal faz milagre com para-choque.',
    'Cheiro de maresia misturado com diesel — cara da Zona Portuária.',
  ],
};

export function pickDialogue(category: DialogueCategory, seed: number): string {
  const list = NPC_DIALOGUES[category];
  const idx = Math.abs(Math.floor(seed)) % list.length;
  return list[idx];
}

/** Short ambient bubble snippets shown briefly above nearby pedestrians. */
export const AMBIENT_BUBBLES: Record<'chat' | 'phone' | 'wait' | 'horn' | 'vendor' | 'bump', readonly string[]> = {
  chat: ['Esse calor tá demais!', 'Passou no boteco?', 'Mandei áudio lá.', 'O 404 sumiu...'],
  phone: ['Já tô chegando!', 'Manda no Pix!', 'Tá sem sinal...', 'Alô? Tá ouvindo?'],
  wait: ['Cadê o 404?', 'Já faz 20 min...', 'Vou a pé mesmo.'],
  horn: ['Calma aí, chefe!', 'Ei! Que susto!', 'Sinal tá fechado!', 'Que pressa!'],
  vendor: ['Cabo turbo no Pix!', 'Promoção hoje!', 'Chega mais!'],
  bump: ['Opa, foi mal!', 'Calma aí, campeão!', 'Desculpa!'],
};

export function pickAmbientBubble(
  category: keyof typeof AMBIENT_BUBBLES,
  seed: number,
): string {
  const list = AMBIENT_BUBBLES[category];
  return list[Math.abs(Math.floor(seed)) % list.length];
}
