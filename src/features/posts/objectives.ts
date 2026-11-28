export type PostType = 'haircut' | 'beard' | 'announcement';

export const OBJECTIVES = [
  { id: 'promote-service', label: 'Divulgar serviço', description: 'Destaque um serviço e seu preço', type: 'haircut' as PostType },
  { id: 'fill-slots', label: 'Preencher horários', description: 'Mostre que ainda há vagas', type: 'announcement' as PostType },
  { id: 'show-result', label: 'Mostrar resultado', description: 'Antes e depois do cliente', type: 'haircut' as PostType },
  { id: 'highlight-staff', label: 'Destacar profissional', description: 'Apresente sua equipe', type: 'haircut' as PostType },
  { id: 'share-review', label: 'Compartilhar depoimento', description: 'Experiência de clientes', type: 'announcement' as PostType },
  { id: 'announce', label: 'Comunicar novidade', description: 'Aviso, promoção ou lançamento', type: 'announcement' as PostType },
] as const;

export type ObjectiveId = (typeof OBJECTIVES)[number]['id'];
