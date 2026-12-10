import React, { useEffect, useState } from 'react';
import {
  LuPlus as Plus,
  LuLoaderCircle as Loader2,
  LuPuzzle as Puzzle,
  LuLayers as Layers,
  LuTag as Tag,
} from 'react-icons/lu';
import { catalogApi, ServiceVariation, ServiceAddon } from '../../infra/catalogApi';
import { useBarbershopFilters } from '../../contexts/BarbershopFiltersContext';
import { useBarbershop } from '../../contexts/BarbershopContext';
import { getErrorMessage } from '../../utils/errorMessage';
import { SmartSelect } from '../../components/ui/SmartSelect';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { SectionSelect } from '../../components/patterns';
import { ModalShell } from '../../components/patterns/ModalShell';

type CatalogTab = 'variations' | 'addons';

export const CatalogManager: React.FC = () => {
  const { barbershopId } = useBarbershopFilters();
  const { services } = useBarbershop();
  const [activeTab, setActiveTab] = useState<CatalogTab>('variations');
  const [selectedServiceId, setSelectedServiceId] = useState(services[0]?.id || '');

  // Variations
  const [variations, setVariations] = useState<ServiceVariation[]>([]);
  const [loadingVars, setLoadingVars] = useState(false);
  const [varName, setVarName] = useState('');
  const [varPrice, setVarPrice] = useState('');
  const [varTime, setVarTime] = useState('');
  const [creatingVar, setCreatingVar] = useState(false);

  // Addons
  const [addons, setAddons] = useState<ServiceAddon[]>([]);
  const [loadingAddons, setLoadingAddons] = useState(false);
  const [addonName, setAddonName] = useState('');
  const [addonPrice, setAddonPrice] = useState('');
  const [addonTime, setAddonTime] = useState('');
  const [creatingAddon, setCreatingAddon] = useState(false);

  // Add modal: 'variations' | 'addons' | null
  const [addModal, setAddModal] = useState<CatalogTab | null>(null);

  const [error, setError] = useState('');
  const serviceOptions = services.map(service => ({
    value: service.id,
    label: service.name,
  }));

  // Load data when service changes
  useEffect(() => {
    if (!barbershopId || !selectedServiceId) return;
    if (activeTab === 'variations') {
      setLoadingVars(true);
      catalogApi
        .listVariations(barbershopId, { serviceId: selectedServiceId })
        .then(rows => setVariations(Array.isArray(rows) ? rows : []))
        .catch(() => setVariations([]))
        .finally(() => setLoadingVars(false));
    } else if (activeTab === 'addons') {
      setLoadingAddons(true);
      catalogApi
        .listAddons(barbershopId, { serviceId: selectedServiceId })
        .then(rows => setAddons(Array.isArray(rows) ? rows : []))
        .catch(() => setAddons([]))
        .finally(() => setLoadingAddons(false));
    }
  }, [barbershopId, selectedServiceId, activeTab]);

  useEffect(() => {
    if (!addModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAddModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addModal]);

  const handleCreateVariation = async () => {
    if (!barbershopId || !selectedServiceId || !varName.trim()) return;
    setCreatingVar(true);
    setError('');
    try {
      const v = await catalogApi.createVariation(barbershopId, {
        serviceId: selectedServiceId,
        name: varName.trim(),
        price: Number(varPrice) || 0,
        avgTimeMinutes: Number(varTime) || 0,
      });
      setVariations(prev => [...prev, v]);
      setAddModal(null);
      setVarName('');
      setVarPrice('');
      setVarTime('');
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao criar variação.'));
    } finally {
      setCreatingVar(false);
    }
  };

  const handleCreateAddon = async () => {
    if (!barbershopId || !selectedServiceId || !addonName.trim()) return;
    setCreatingAddon(true);
    setError('');
    try {
      const a = await catalogApi.createAddon(barbershopId, {
        serviceId: selectedServiceId,
        name: addonName.trim(),
        price: Number(addonPrice) || 0,
        avgTimeMinutes: Number(addonTime) || 0,
      });
      setAddons(prev => [...prev, a]);
      setAddModal(null);
      setAddonName('');
      setAddonPrice('');
      setAddonTime('');
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao criar addon.'));
    } finally {
      setCreatingAddon(false);
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-text-primary">Catálogo Avançado</h3>

      {error && <p className="text-xs text-error">{error}</p>}

      {/* Service selector */}
      <SmartSelect
        label="Serviço"
        value={selectedServiceId}
        onChange={setSelectedServiceId}
        options={serviceOptions}
        placeholder="Buscar serviço"
        searchable
      />

      <SectionSelect<CatalogTab>
        label="O que deseja configurar?"
        options={[
          {
            id: 'variations',
            label: 'Variações',
            description: 'Ofereça opções diferentes para o mesmo serviço.',
            icon: <Layers size={14} />,
          },
          {
            id: 'addons',
            label: 'Complementos',
            description: 'Adicione itens opcionais ao serviço.',
            icon: <Puzzle size={14} />,
          },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      {/* Variations */}
      {activeTab === 'variations' && (
        <div role="region" aria-label="Variações do serviço" className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-text-secondary">Variações do serviço selecionado</p>
            <button
              onClick={() => setAddModal('variations')}
              className="inline-flex items-center gap-1 rounded-lg bg-accent/12 px-3 py-1.5 text-xs font-bold text-accent"
            >
              <Plus size={14} /> Adicionar
            </button>
          </div>

          {loadingVars ? (
            <div className="flex justify-center py-6">
              <Loader2 className="animate-spin text-accent" size={20} />
            </div>
          ) : variations.length === 0 ? (
            <p className="py-4 text-center text-xs text-text-muted">Nenhuma variação.</p>
          ) : (
            variations.map(v => (
              <div
                key={v.id}
                className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5"
              >
                <div>
                  <p className="text-sm font-bold text-text-primary">{v.name}</p>
                  <p className="text-xs text-text-muted">
                    R$ {(v.price / 100).toFixed(2)} · {v.avgTimeMinutes}min
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Tag size={12} className={v.isPublic ? 'text-success' : 'text-text-muted'} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Addons */}
      {activeTab === 'addons' && (
        <div role="region" aria-label="Complementos do serviço" className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-text-secondary">Addons do serviço</p>
            <button
              onClick={() => setAddModal('addons')}
              className="inline-flex items-center gap-1 rounded-lg bg-accent/12 px-3 py-1.5 text-xs font-bold text-accent"
            >
              <Plus size={14} /> Adicionar
            </button>
          </div>

          {loadingAddons ? (
            <div className="flex justify-center py-6">
              <Loader2 className="animate-spin text-accent" size={20} />
            </div>
          ) : addons.length === 0 ? (
            <p className="py-4 text-center text-xs text-text-muted">Nenhum addon.</p>
          ) : (
            addons.map(a => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5"
              >
                <div>
                  <p className="text-sm font-bold text-text-primary">{a.name}</p>
                  <p className="text-xs text-text-muted">
                    R$ {(a.price / 100).toFixed(2)} · {a.avgTimeMinutes}min
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add modal (Variações / Addons) */}
      <ModalShell
        open={!!addModal}
        title={
          <>
            {addModal === 'variations' && 'Nova variação'}
            {addModal === 'addons' && 'Novo addon'}
          </>
        }
        titleId="catalog-add-modal-title"
        loading={creatingVar || creatingAddon}
        onClose={() => setAddModal(null)}
        className="max-h-[90dvh] overflow-y-auto"
      >
        <p className="mt-1 text-xs text-text-muted">
          Serviço: {services.find(s => s.id === selectedServiceId)?.name || '—'}
        </p>
        {error && <p className="mb-3 mt-3 text-xs text-error">{error}</p>}
        <div className="mt-3 space-y-3">
          {addModal === 'variations' && (
            <>
              <Field label="Nome">
                <input
                  type="text"
                  placeholder="Nome da variação"
                  value={varName}
                  onChange={e => setVarName(e.target.value)}
                  className={FIELD_CONTROL}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Preço (centavos)">
                  <input
                    type="number"
                    placeholder="0"
                    value={varPrice}
                    onChange={e => setVarPrice(e.target.value)}
                    className={FIELD_CONTROL}
                  />
                </Field>
                <Field label="Tempo (min)">
                  <input
                    type="number"
                    placeholder="0"
                    value={varTime}
                    onChange={e => setVarTime(e.target.value)}
                    className={FIELD_CONTROL}
                  />
                </Field>
              </div>
            </>
          )}

          {addModal === 'addons' && (
            <>
              <Field label="Nome">
                <input
                  type="text"
                  placeholder="Nome do addon"
                  value={addonName}
                  onChange={e => setAddonName(e.target.value)}
                  className={FIELD_CONTROL}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Preço (centavos)">
                  <input
                    type="number"
                    placeholder="0"
                    value={addonPrice}
                    onChange={e => setAddonPrice(e.target.value)}
                    className={FIELD_CONTROL}
                  />
                </Field>
                <Field label="Tempo (min)">
                  <input
                    type="number"
                    placeholder="0"
                    value={addonTime}
                    onChange={e => setAddonTime(e.target.value)}
                    className={FIELD_CONTROL}
                  />
                </Field>
              </div>
            </>
          )}
        </div>
        footer=
        {
          <>
            <button
              type="button"
              onClick={() =>
                addModal === 'variations' ? void handleCreateVariation() : void handleCreateAddon()
              }
              disabled={
                (addModal === 'variations' && (creatingVar || !varName.trim())) ||
                (addModal === 'addons' && (creatingAddon || !addonName.trim()))
              }
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-accent px-3 py-2.5 text-xs font-bold text-accent-fg disabled:opacity-50"
            >
              {creatingVar || creatingAddon ? (
                <Loader2 className="animate-spin" size={12} />
              ) : (
                <Plus size={12} />
              )}
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setAddModal(null)}
              className="rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-text-muted hover:text-text-secondary"
            >
              Cancelar
            </button>
          </>
        }
      </ModalShell>
    </div>
  );
};
