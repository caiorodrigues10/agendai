import React, { useMemo, useState } from 'react';
import { LuLoaderCircle as Loader2 } from 'react-icons/lu';
import { ComboForm } from './ComboForm';
import { ComboList } from './OfferLists';
import { OffersToolbar } from './OffersToolbar';
import { useOffersCatalog } from './useOffersCatalog';
import { ServiceCombo } from '../../infra/catalogApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { useBarbershop } from '../../contexts/BarbershopContext';

/**
 * Painel "Promoções" (dono).
 *
 * O painel **não calcula preço**: ele cadastra as ofertas (ids de serviços) e
 * mostra o que o servidor devolveu. O preço final do agendamento é sempre
 * recalculado no servidor.
 */
export const OffersManager: React.FC = () => {
  const { barbershopId } = useBarbershopFilters();
  const { services } = useBarbershop();

  const [comboFormOpen, setComboFormOpen] = useState(false);
  const [editingCombo, setEditingCombo] = useState<ServiceCombo | null>(null);

  const catalog = useOffersCatalog({ barbershopId, tab: 'combos' });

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
        onCreate={() => {
          setEditingCombo(null);
          setComboFormOpen(true);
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
      ) : (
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
      )}

      <ComboForm
        open={comboFormOpen}
        barbershopId={barbershopId}
        services={activeServices}
        combo={editingCombo}
        onClose={() => setComboFormOpen(false)}
        onSaved={() => catalog.loadCombos()}
      />
    </div>
  );
};