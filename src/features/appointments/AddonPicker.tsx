import React, { useEffect, useMemo, useState } from 'react';
import { addonsApi, type ServiceAddonOption } from '../../infra/addonsApi';

/** Adicionais do serviço escolhido, com o que foi marcado e os totais. */
export function useServiceAddons(barbershopId: string | null | undefined, serviceId: string | undefined) {
  const [all, setAll] = useState<ServiceAddonOption[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);

  useEffect(() => {
    if (!barbershopId) return;
    let active = true;
    addonsApi
      .listPublic(barbershopId)
      .then(list => active && setAll(Array.isArray(list) ? list : []))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [barbershopId]);

  // Trocar de serviço descarta o que foi marcado no anterior.
  useEffect(() => setChosen([]), [serviceId]);

  const options = useMemo(() => all.filter(a => a.serviceId === serviceId), [all, serviceId]);
  const picked = options.filter(a => chosen.includes(a.addonId));
  return {
    options,
    ids: picked.map(a => a.addonId),
    minutes: picked.reduce((total, a) => total + a.durationMinutes, 0),
    price: picked.reduce((total, a) => total + a.unitPrice, 0),
    toggle: (id: string) =>
      setChosen(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])),
  };
}

export const AddonPicker: React.FC<{
  addons: ReturnType<typeof useServiceAddons>;
  hidePrices?: boolean;
  onChange?: () => void;
}> = ({ addons, hidePrices, onChange }) => {
  if (!addons.options.length) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-bold text-text-primary">Adicionais (opcional)</legend>
      {addons.options.map(a => (
        <label
          key={a.addonId}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border bg-bg px-3 py-2"
        >
          <input
            type="checkbox"
            checked={addons.ids.includes(a.addonId)}
            onChange={() => {
              addons.toggle(a.addonId);
              onChange?.();
            }}
          />
          <span className="min-w-0 flex-1 text-sm text-text-primary">
            {a.name}
            {a.durationMinutes > 0 && <span className="text-text-muted"> · +{a.durationMinutes} min</span>}
          </span>
          {!hidePrices && (
            <span className="shrink-0 text-sm font-bold text-text-primary">
              + {a.unitPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>
          )}
        </label>
      ))}
    </fieldset>
  );
};
