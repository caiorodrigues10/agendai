import { useEffect, useState } from 'react';
import type { Dispatch } from 'react';
import { postsApi, type DesignCatalog } from '../../infra/postsApi';
import { ApiError } from '../../infra/apiClient';
import { getErrorMessage } from '../../utils/errorMessage';
import type { DesignAction } from './designReducer';

/**
 * Catálogo exclusivo do Design v3 (`GET /api/posts/designs`).
 *
 * O catálogo é carregado também ao editar posts antigos. Uma falha — inclusive
 * 404, erro de rede ou 5xx — vira um estado recuperável com retry; nunca abre
 * um editor alternativo nem descarta o rascunho de design.
 */
export function useDesignCatalog(args: {
  barbershopId: string;
  savedDesignKey: string | undefined;
  savedDesignVersion: number | undefined;
  dispatchDesign: Dispatch<DesignAction>;
}) {
  const {
    barbershopId, savedDesignKey, savedDesignVersion, dispatchDesign,
  } = args;

  const [designCatalog, setDesignCatalog] = useState<DesignCatalog | null>(null);
  const [designCatalogError, setDesignCatalogError] = useState<string | null>(null);
  const [designCatalogLoading, setDesignCatalogLoading] = useState(true);
  const [designCatalogRetry, setDesignCatalogRetry] = useState(0);

  useEffect(() => {
    if (!barbershopId) {
      setDesignCatalogLoading(false);
      setDesignCatalogError('Não foi possível identificar o salão.');
      return;
    }

    let cancelled = false;
    setDesignCatalogLoading(true);
    setDesignCatalogError(null);

    postsApi.listDesigns(barbershopId)
      .then(catalog => {
        if (cancelled) return;
        if (!catalog.designs.length) {
          setDesignCatalog(null);
          setDesignCatalogError('Nenhum estilo está disponível para este salão.');
          return;
        }

        setDesignCatalog(catalog);
        const saved = savedDesignKey
          ? catalog.designs.find(design => design.key === savedDesignKey)
          : undefined;
        const selected = saved ?? catalog.designs[0];
        const version = saved && savedDesignVersion
          ? savedDesignVersion
          : selected.version;
        dispatchDesign({
          type: 'select-design',
          designKey: selected.key,
          designVersion: version,
        });
      })
      .catch(error => {
        if (cancelled) return;
        setDesignCatalog(null);
        const message = error instanceof ApiError && error.statusCode === 404
          ? 'Não foi possível carregar os estilos.'
          : getErrorMessage(error, 'Não foi possível carregar os estilos.');
        setDesignCatalogError(message);
      })
      .finally(() => {
        if (!cancelled) setDesignCatalogLoading(false);
      });

    return () => { cancelled = true; };
  }, [
    barbershopId,
    savedDesignKey,
    savedDesignVersion,
    dispatchDesign,
    designCatalogRetry,
  ]);

  /** Retry: limpa o erro e repete a carga do catálogo. */
  const retryDesignCatalog = () => {
    setDesignCatalogError(null);
    setDesignCatalogRetry(value => value + 1);
  };

  return {
    designCatalog,
    designCatalogError,
    designCatalogLoading,
    retryDesignCatalog,
  };
}
