import React, { useEffect, useMemo, useState } from 'react';
import { LuLoaderCircle as Loader2 } from 'react-icons/lu';
import { ComboForm } from './ComboForm';
import { PromotionForm } from './PromotionForm';
import { ComboList, PromotionList } from './OfferLists';
import { OffersToolbar, OffersTab } from './OffersToolbar';
import { PromotionReport } from './PromotionReport';
import { useOffersCatalog, usePromotionReport } from './useOffersCatalog';
import { ServiceCombo } from '../../infra/catalogApi';
import { Promotion } from '../../infra/offersApi';
import { serviceCategoriesApi, Category } from '../../infra/categoriesApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { getErrorMessage } from '../../utils/errorMessage';

/**
 * Painel "Combos e Promoções" (dono).
 *
 * O painel **não calcula preço**: ele cadastra combos (ids de serviços) e
 * promoções (regras) e mostra o que o servidor devolveu. O preço final do
 * agendamento é sempre recalculado no servidor.
 */
export const OffersManager: React.FC = () => {
  const { barbershopId } = useBarbershopFilters();
  const { services } = useBarbershop();

  const [tab, setTab] = useState<OffersTab>('combos');
  const [categories, setCategories] = useState<Category[]>([]);
  const [comboFormOpen, setComboFormOpen] = useState(false);
  const [editingCombo, setEditingCombo] = useState<ServiceCombo | null>(null);
  const [promotionFormOpen, setPromotionFormOpen] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);

  const catalog = useOffersCatalog({ barbershopId, tab });
  const report = usePromotionReport(barbershopId);
  const { setError: setCatalogError } = catalog;

  useEffect(() => {
    if (!barbershopId) return;
    serviceCategoriesApi
      .list(barbershopId)
      .then(rows => setCategories(Array.isArray(rows) ? rows : []))
      .catch(err => setCatalogError(getErrorMessage(err, 'Erro ao carregar as categorias.')));
  }, [barbershopId, setCatalogError]);

  const activeServices = useMemo(
    () => services.filter(service => service.active !== false),
    [services]
  );

  /** Duração por serviço — o card deriva a duração do combo quando o servidor não manda. */
  const serviceDurations = useMemo(
    () => new Map(services.map(service => [service.id, service.avgTimeMinutes])),
    [services]
  );

  if (!barbershopId) return null;

  return (
    <div className="space-y-4">
      <OffersToolbar
        tab={tab}
        onTabChange={setTab}
        statusFilter={catalog.statusFilter}
        onStatusFilterChange={catalog.setStatusFilter}
        onCreate={() => {
          if (tab === 'combos') {
            setEditingCombo(null);
            setComboFormOpen(true);
          } else {
            setEditingPromotion(null);
            setPromotionFormOpen(true);
          }
        }}
      />

      {catalog.error && (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
          {catalog.error}
        </p>
      )}

      {catalog.loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="animate-spin text-accent" size={22} />
        </div>
      ) : tab === 'combos' ? (
        <ComboList
          combos={catalog.combos}
          serviceDurations={serviceDurations}
          onEdit={combo => {
            setEditingCombo(combo);
            setComboFormOpen(true);
          }}
          onToggle={combo => catalog.toggleCombo(combo)}
          onDuplicate={combo => void catalog.duplicateCombo(combo)}
          onDelete={combo => void catalog.deleteCombo(combo)}
        />
      ) : (
        <PromotionList
          promotions={catalog.promotions}
          onEdit={promotion => {
            setEditingPromotion(promotion);
            setPromotionFormOpen(true);
          }}
          onToggle={promotion => catalog.togglePromotion(promotion)}
          onDuplicate={promotion => void catalog.duplicatePromotion(promotion)}
          onReport={promotion => void report.open(promotion)}
          onDelete={promotion => void catalog.deletePromotion(promotion)}
        />
      )}

      <ComboForm
        open={comboFormOpen}
        barbershopId={barbershopId}
        services={activeServices}
        combo={editingCombo}
        onClose={() => setComboFormOpen(false)}
        onSaved={() => catalog.loadCombos()}
      />

      <PromotionForm
        open={promotionFormOpen}
        barbershopId={barbershopId}
        services={activeServices}
        categories={categories}
        combos={catalog.combos}
        promotion={editingPromotion}
        onClose={() => setPromotionFormOpen(false)}
        onSaved={() => catalog.loadPromotions()}
      />

      <PromotionReport
        promotion={report.promotion}
        usages={report.usages}
        loading={report.loading}
        onClose={report.close}
      />
    </div>
  );
};
