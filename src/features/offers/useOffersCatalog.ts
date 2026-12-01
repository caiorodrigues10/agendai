import { useCallback, useEffect, useState } from 'react';
import { catalogApi, ServiceCombo } from '../../infra/catalogApi';
import { offersApi, Promotion, PromotionStatus, PromotionUsage } from '../../infra/offersApi';
import { getErrorMessage } from '../../utils/errorMessage';

/**
 * Estado e ações das listas de ofertas (combos e promoções) do painel.
 *
 * Fica num hook próprio para manter o `OffersManager` (que é só apresentação)
 * dentro do limite de linhas do lint do painel.
 */

export interface OffersCatalog {
  combos: ServiceCombo[];
  promotions: Promotion[];
  loading: boolean;
  error: string;
  statusFilter: PromotionStatus | '';
  setStatusFilter: (status: PromotionStatus | '') => void;
  setError: (message: string) => void;
  loadCombos: () => void;
  loadPromotions: () => void;
  toggleCombo: (combo: ServiceCombo) => Promise<void>;
  duplicateCombo: (combo: ServiceCombo) => Promise<void>;
  deleteCombo: (combo: ServiceCombo) => Promise<void>;
  togglePromotion: (promotion: Promotion) => Promise<void>;
  duplicatePromotion: (promotion: Promotion) => Promise<void>;
  deletePromotion: (promotion: Promotion) => Promise<void>;
}

export interface UseOffersCatalogOptions {
  barbershopId?: string | null;
  /** Carrega a lista quando a aba muda. */
  tab: 'combos' | 'promocoes';
}

export function useOffersCatalog({
  barbershopId,
  tab,
}: UseOffersCatalogOptions): OffersCatalog {
  const [combos, setCombos] = useState<ServiceCombo[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<PromotionStatus | ''>('');

  const loadCombos = useCallback(() => {
    if (!barbershopId) return;
    setLoading(true);
    setError('');
    catalogApi
      .listCombos(barbershopId)
      .then(rows => setCombos(Array.isArray(rows) ? rows : []))
      .catch(err => setError(getErrorMessage(err, 'Erro ao carregar os combos.')))
      .finally(() => setLoading(false));
  }, [barbershopId]);

  const loadPromotions = useCallback(() => {
    if (!barbershopId) return;
    setLoading(true);
    setError('');
    offersApi
      .listPromotions(barbershopId, statusFilter ? { status: statusFilter } : undefined)
      .then(rows => setPromotions(Array.isArray(rows) ? rows : []))
      .catch(err => setError(getErrorMessage(err, 'Erro ao carregar as promoções.')))
      .finally(() => setLoading(false));
  }, [barbershopId, statusFilter]);

  useEffect(() => {
    if (!barbershopId) return;
    // Carga da aba atual — o setState acontece dentro do then/catch da API.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial das listas do painel
    if (tab === 'combos') loadCombos();
    else loadPromotions();
  }, [tab, barbershopId, loadCombos, loadPromotions]);

  const toggleCombo = useCallback(
    async (combo: ServiceCombo) => {
      if (!barbershopId) return;
      setError('');
      try {
        const updated = await catalogApi.updateCombo(barbershopId, combo.id, {
          isActive: !combo.isActive,
        });
        setCombos(prev => prev.map(item => (item.id === updated.id ? updated : item)));
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao atualizar o combo.'));
      }
    },
    [barbershopId]
  );

  const duplicateCombo = useCallback(
    async (combo: ServiceCombo) => {
      if (!barbershopId) return;
      setError('');
      try {
        await catalogApi.duplicateCombo(barbershopId, combo.id);
        loadCombos();
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao duplicar o combo.'));
      }
    },
    [barbershopId, loadCombos]
  );

  const deleteCombo = useCallback(
    async (combo: ServiceCombo) => {
      if (!barbershopId) return;
      setError('');
      try {
        await catalogApi.deleteCombo(barbershopId, combo.id);
        setCombos(prev => prev.filter(item => item.id !== combo.id));
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao remover o combo.'));
      }
    },
    [barbershopId]
  );

  const togglePromotion = useCallback(
    async (promotion: Promotion) => {
      if (!barbershopId) return;
      setError('');
      try {
        const updated =
          promotion.status === 'ACTIVE'
            ? await offersApi.pausePromotion(barbershopId, promotion.id)
            : await offersApi.activatePromotion(barbershopId, promotion.id);
        setPromotions(prev => prev.map(item => (item.id === updated.id ? updated : item)));
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao atualizar a promoção.'));
      }
    },
    [barbershopId]
  );

  const duplicatePromotion = useCallback(
    async (promotion: Promotion) => {
      if (!barbershopId) return;
      setError('');
      try {
        await offersApi.duplicatePromotion(barbershopId, promotion.id);
        loadPromotions();
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao duplicar a promoção.'));
      }
    },
    [barbershopId, loadPromotions]
  );

  const deletePromotion = useCallback(
    async (promotion: Promotion) => {
      if (!barbershopId) return;
      setError('');
      try {
        await offersApi.deletePromotion(barbershopId, promotion.id);
        setPromotions(prev => prev.filter(item => item.id !== promotion.id));
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao remover a promoção.'));
      }
    },
    [barbershopId]
  );

  return {
    combos,
    promotions,
    loading,
    error,
    statusFilter,
    setStatusFilter,
    setError,
    loadCombos,
    loadPromotions,
    toggleCombo,
    duplicateCombo,
    deleteCombo,
    togglePromotion,
    duplicatePromotion,
    deletePromotion,
  };
}

/** Estado e ações do relatório de descontos de uma promoção. */
export interface UsePromotionReport {
  promotion: Promotion | null;
  usages: PromotionUsage[];
  loading: boolean;
  open: (promotion: Promotion) => Promise<void>;
  close: () => void;
}

export function usePromotionReport(barbershopId?: string | null): UsePromotionReport {
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  const [usages, setUsages] = useState<PromotionUsage[]>([]);
  const [loading, setLoading] = useState(false);

  const open = useCallback(
    async (target: Promotion) => {
      if (!barbershopId) return;
      setPromotion(target);
      setLoading(true);
      try {
        const rows = await offersApi.listPromotionUsages(barbershopId, target.id);
        setUsages(Array.isArray(rows) ? rows : []);
      } catch {
        setUsages([]);
      } finally {
        setLoading(false);
      }
    },
    [barbershopId]
  );

  const close = useCallback(() => setPromotion(null), []);

  return { promotion, usages, loading, open, close };
}
