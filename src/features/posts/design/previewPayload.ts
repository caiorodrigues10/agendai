import type {
  DesignContent,
  DesignOverrides,
  PostFormat,
  PreviewDesignPayload,
} from '../../../infra/postsApi';
import { compactDesignContent, compactDesignOverrides } from '../designReducer';

/**
 * Payload de `POST /api/posts/designs/preview` — o MESMO que o editor envia.
 *
 * Fica isolado (função pura) para que o contrato possa ser testado sem
 * renderizar: o teste importa o schema real do backend e valida o corpo
 * gerado aqui. Regras:
 *
 *  - conteúdo/overrides vazios NÃO entram no corpo (`data`/`overrides` são
 *    omitidos): o bloco sem dado não renderiza e não ocupa espaço;
 *  - o corpo nunca carrega os campos legados removidos (`templateKey`,
 *    `paletteKey`, `designOptions`, `priceSplit`) — o backend recusa esses
 *    campos com 400;
 *  - `designKey`/`designVersion` são obrigatórios: sem estilo não há prévia.
 */
export interface PreviewPayloadInput {
  barbershopId: string;
  designKey?: string;
  designVersion?: number;
  format: PostFormat;
  designContent: DesignContent;
  designOverrides: DesignOverrides;
  /** Foto escolhida na biblioteca (ou a do próprio conteúdo de design). */
  photoUrl?: string | null;
}

export function buildPreviewPayload(input: PreviewPayloadInput): PreviewDesignPayload | null {
  if (!input.designKey || !input.designVersion) return null;
  const content = compactDesignContent(input.designContent);
  const overrides = compactDesignOverrides(input.designOverrides);
  const data = {
    ...(content ?? {}),
    ...(input.photoUrl ? { photoUrl: input.photoUrl } : {}),
  };
  return {
    barbershopId: input.barbershopId,
    designKey: input.designKey,
    designVersion: input.designVersion,
    format: input.format,
    ...(overrides ? { overrides } : {}),
    ...(Object.keys(data).length ? { data } : {}),
  };
}
