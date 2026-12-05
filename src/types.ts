export type TreeModel = 'classica' | 'nevada' | 'elegante' | 'rosa' | 'meia-noite' | 'dourada' | 'violeta' | 'aurora' | 'solar'
export type OrnamentType =
  | 'bola-rubi' | 'bola-ouro' | 'bola-gelo' | 'estrela' | 'sino'
  | 'meia' | 'presente' | 'panetone' | 'bengala' | 'boneco' | 'coracao'
  | 'biscoito' | 'rena' | 'pinguim' | 'anjo' | 'floco' | 'pinha'
  | 'vela' | 'azevinho' | 'caneca' | 'lua'

export type LightsKey = 'douradas' | 'brancas' | 'coloridas' | 'geladas' | 'vagalumes' | 'velinhas' | 'estrelinhas' | 'coracoes'
export type TopperKey = 'estrela' | 'laco' | 'floco' | 'anjo' | 'lua' | 'coroa' | 'gorro' | 'cometa' | 'passaro'
// Aparência definitiva da árvore (escolhida uma única vez na criação)
export type SceneKey = 'neve' | 'lareira' | 'floresta' | 'aurora' | 'praia' | 'doces' | 'vila' | 'espaco' | 'lanternas'
export type Look = { model: TreeModel; lights: LightsKey; topper: TopperKey; scene: SceneKey }

export type Gift = { id: string; kind: 'brilho' | 'misterioso'; from: string; createdAt: string; expiresAt: string | null; openedAt: string | null; color?: EnvelopeColor | null; slot?: number | null }   // color = cor da caixa do Presente Misterioso (null = cor do cenário); slot = posição da caixa no pé da árvore (0 a 4, escolhida por quem enviou)
// Envelope: presente da mesma categoria do Brilho Mágico e do Presente Misterioso. Traz uma imagem e uma legenda curta, que só existem no servidor até o dono abrir.
export type EnvelopeColor = 'rubi' | 'ouro' | 'esmeralda' | 'safira' | 'rosa' | 'ametista' | 'marfim' | 'prata'
export type Envelope = { id: string; from: string; color: EnvelopeColor; side: Side; slot: number; createdAt: string; openedAt: string | null }
export type Decor = { item: string; x: number; y: number }   // item = chave da decoração (ex.: 'gato'); x,y = pés do item no chão do cenário
export type Profile = { id?: string; username: string; name: string; hue: number; photo?: string; music?: string; frame?: string; effect?: string; about?: string; favoriteDate?: string }
// A mensagem nunca vem junto com o enfeite: ela só é buscada, carta por carta, pelas funções open_letter / read_letter (o servidor confere a permissão).
export type Side = 'frente' | 'verso'
export type Ornament = { id: string; type: OrnamentType; side: Side; slot: number; from: string; message?: string }
export type TreeData = { decor?: Decor[]; gifts?: Gift[]; envelopes?: Envelope[]; id?: string; revealedAt?: string | null; memoryPublic?: boolean; owner: Profile; model: TreeModel; lights?: LightsKey; topper?: TopperKey; scene?: SceneKey; ornaments: Ornament[] }
export type Memory = { participationId: string; eventSlug: string; isPublic: boolean; eventName?: string; year: number; model: TreeModel; lights?: LightsKey; topper?: TopperKey; scene?: SceneKey; ornaments: Ornament[]; envelopes?: Envelope[]; decor?: Decor[] }
export type FutureEvent = { slug: string; name: string; when: string; emoji: string; from: string; to: string; blurb: string }
