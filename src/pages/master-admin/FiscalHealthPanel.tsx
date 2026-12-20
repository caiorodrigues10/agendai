import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LuLoader } from 'react-icons/lu';
import { useAuth } from '../../contexts/AuthContext';
import { hasInternalPermission, INTERNAL_PERMISSIONS } from '../../utils/internalPermissions';
import { fiscalAdminApi, type FiscalShopHealth } from '../../infra/fiscalAdminApi';
import { Card, SectionError, StatCard } from '../../components/patterns';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FiscalProvisionDialog } from './FiscalProvisionDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDateBR, formatNumberBR } from '../../utils/formatters';

/** Código IBGE do município: exatamente 7 dígitos numéricos. */
export const isValidMunicipalityCode = (value: string): boolean => /^\d{7}$/.test(value.trim());

/** Volume (somente contagens) somado das unidades já carregadas. */
export function summarizeFiscalVolume(shops: FiscalShopHealth[]) {
  return shops.reduce(
    (acc, shop) => ({
      authorized: acc.authorized + shop.authorized,
      pending: acc.pending + shop.pending,
      errors: acc.errors + shop.errors,
      deliveryFailures: acc.deliveryFailures + shop.deliveryFailures,
    }),
    { authorized: 0, pending: 0, errors: 0, deliveryFailures: 0 }
  );
}

function environmentLabel(environment: string): string {
  const normalized = environment.trim().toLowerCase();
  if (!normalized) return '—';
  if (normalized.includes('homolog')) return 'Homologação';
  if (normalized.includes('prod')) return 'Produção';
  return environment;
}

function isHomologation(environment: string): boolean {
  return environment.trim().toLowerCase().includes('homolog');
}

function certificateState(
  certificateExpiresAt: string | null,
  now: Date = new Date()
): { expired: boolean; expiringSoon: boolean } {
  if (!certificateExpiresAt) return { expired: false, expiringSoon: false };
  const expiresAt = new Date(certificateExpiresAt);
  if (Number.isNaN(expiresAt.getTime())) return { expired: false, expiringSoon: false };
  const diffMs = expiresAt.getTime() - now.getTime();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return { expired: diffMs < 0, expiringSoon: diffMs >= 0 && diffMs <= thirtyDaysMs };
}

interface ShopRowProps {
  shop: FiscalShopHealth;
  onProvision?: (shop: FiscalShopHealth) => void;
}

const ShopRow: React.FC<ShopRowProps> = ({ shop, onProvision }) => {
  const certificate = certificateState(shop.certificateExpiresAt);
  const alreadyProvisioned = shop.projectId !== null;

  return (
    <tr className="border-b border-border align-top">
      <td className="p-3">
        <p className="font-medium text-text-primary">{shop.name}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <StatusBadge tone={shop.enabled ? 'success' : 'neutral'}>
            {shop.enabled ? 'Habilitada' : 'Desabilitada'}
          </StatusBadge>
          <StatusBadge tone={isHomologation(shop.environment) ? 'warning' : 'info'}>
            {environmentLabel(shop.environment)}
          </StatusBadge>
        </div>
      </td>
      <td className="p-3 text-text-secondary">{shop.provider || '—'}</td>
      <td className="p-3">
        {shop.projectId ? (
          <span
            className="block max-w-40 truncate font-mono text-xs text-text-secondary"
            title={shop.projectId}
          >
            {shop.projectId}
          </span>
        ) : (
          <span className="text-text-muted">Sem projeto</span>
        )}
      </td>
      <td className="p-3">
        {shop.certificateExpiresAt ? (
          <>
            <span className="text-text-primary">{formatDateBR(shop.certificateExpiresAt)}</span>
            {certificate.expired && (
              <span className="block text-xs font-bold text-danger">Certificado vencido</span>
            )}
            {!certificate.expired && certificate.expiringSoon && (
              <span className="block text-xs font-bold text-warning">Vence em até 30 dias</span>
            )}
          </>
        ) : (
          <span className="text-text-muted">—</span>
        )}
      </td>
      <td
        className={`p-3 text-right tabular-nums ${shop.errors > 0 ? 'font-bold text-danger' : 'text-text-primary'}`}
      >
        {formatNumberBR(shop.errors)}
      </td>
      <td className="p-3 text-right tabular-nums text-text-primary">
        {formatNumberBR(shop.pending)}
        {!!shop.overdue && (
          <small className="block text-danger">
            {shop.overdue} tarefa(s) aguardando há mais de 5 min
          </small>
        )}
      </td>
      <td className="p-3 text-right tabular-nums text-text-primary">
        {formatNumberBR(shop.authorized)}
        {shop.productionCount != null && (
          <small className="block text-text-secondary">{shop.productionCount} em produção</small>
        )}
        {shop.estimatedCostCents != null && (
          <small className="block text-text-secondary">
            Estimativa{' '}
            {(shop.estimatedCostCents / 100).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            })}
          </small>
        )}
      </td>
      <td
        className={`p-3 text-right tabular-nums ${
          shop.deliveryFailures > 0 ? 'font-bold text-danger' : 'text-text-primary'
        }`}
      >
        {formatNumberBR(shop.deliveryFailures)}
      </td>
      <td className="p-3">
        <Button
          size="sm"
          variant="secondary"
          disabled={alreadyProvisioned || !onProvision}
          title={alreadyProvisioned ? 'Unidade já possui projeto fiscal vinculado' : undefined}
          onClick={() => onProvision?.(shop)}
        >
          Provisionar homologação
        </Button>
        {alreadyProvisioned && (
          <span className="mt-1 block text-xs text-text-muted">Já possui projeto</span>
        )}
      </td>
    </tr>
  );
};

interface VolumeSummaryProps {
  volume: ReturnType<typeof summarizeFiscalVolume>;
}

const VolumeSummary: React.FC<VolumeSummaryProps> = ({ volume }) => (
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <StatCard
      label="Autorizadas (30 dias)"
      value={formatNumberBR(volume.authorized)}
      hint="nas unidades carregadas"
    />
    <StatCard
      label="Pendentes (30 dias)"
      value={formatNumberBR(volume.pending)}
      hint="nas unidades carregadas"
    />
    <StatCard
      label="Erros (30 dias)"
      value={formatNumberBR(volume.errors)}
      hint="nas unidades carregadas"
    />
    <StatCard
      label="Falhas de entrega (30 dias)"
      value={formatNumberBR(volume.deliveryFailures)}
      hint="nas unidades carregadas"
    />
  </div>
);

interface ShopsTableProps {
  shops: FiscalShopHealth[];
  nextCursor: string | null;
  loadingMore: boolean;
  loadMoreError: string | null;
  onProvision?: (shop: FiscalShopHealth) => void;
  onLoadMore: () => void;
}

const ShopsTable: React.FC<ShopsTableProps> = ({
  shops,
  nextCursor,
  loadingMore,
  loadMoreError,
  onProvision,
  onLoadMore,
}) => (
  <>
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-text-secondary">
            <th className="p-3 font-medium">Unidade</th>
            <th className="p-3 font-medium">Provedor</th>
            <th className="p-3 font-medium">Projeto</th>
            <th className="p-3 font-medium">Certificado</th>
            <th className="p-3 text-right font-medium">Erros</th>
            <th className="p-3 text-right font-medium">Pendentes</th>
            <th className="p-3 text-right font-medium">Autorizadas</th>
            <th className="p-3 text-right font-medium">Falhas de entrega</th>
            <th className="p-3 font-medium">Ação</th>
          </tr>
        </thead>
        <tbody>
          {shops.map(shop => (
            <ShopRow key={shop.barbershopId} shop={shop} onProvision={onProvision} />
          ))}
        </tbody>
      </table>
    </Card>

    {loadMoreError && (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-danger">
          {loadMoreError}
        </p>
        <Button size="sm" variant="secondary" disabled={loadingMore} onClick={onLoadMore}>
          Tentar de novo
        </Button>
      </div>
    )}

    {nextCursor ? (
      <Button variant="secondary" loading={loadingMore} disabled={loadingMore} onClick={onLoadMore}>
        Carregar mais unidades
      </Button>
    ) : (
      <p className="text-sm text-text-muted">Todas as unidades carregadas.</p>
    )}
  </>
);

function useFiscalProvision(onProvisioned: (shop: FiscalShopHealth) => Promise<void>) {
  const [provisionTarget, setProvisionTarget] = useState<FiscalShopHealth | null>(null);
  const [municipalityCode, setMunicipalityCode] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetFields = () => {
    setMunicipalityCode('');
    setConfirmed(false);
    setCodeError(null);
    setProvisionError(null);
  };

  const openProvision = (shop: FiscalShopHealth) => {
    setProvisionTarget(shop);
    resetFields();
  };

  const closeProvision = () => {
    if (submitting) return;
    setProvisionTarget(null);
    resetFields();
  };

  const handleCodeChange = (value: string) => {
    setMunicipalityCode(value);
    if (codeError) setCodeError(null);
  };

  const submitProvision = async () => {
    if (!provisionTarget || submitting) return;
    if (!isValidMunicipalityCode(municipalityCode)) {
      setCodeError('Informe o código IBGE do município com 7 dígitos.');
      return;
    }
    if (!confirmed) return;

    const target = provisionTarget;
    setSubmitting(true);
    setProvisionError(null);
    setCodeError(null);
    try {
      await fiscalAdminApi.provision(target.barbershopId, {
        municipalityCode: municipalityCode.trim(),
      });
      setProvisionTarget(null);
      resetFields();
      await onProvisioned(target);
    } catch (e) {
      setProvisionError(
        getErrorMessage(e, 'Não foi possível provisionar o projeto em homologação.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return {
    provisionTarget,
    municipalityCode,
    confirmed,
    codeError,
    provisionError,
    submitting,
    setConfirmed,
    openProvision,
    closeProvision,
    handleCodeChange,
    submitProvision,
  };
}

export const FiscalHealthPanel: React.FC<{ canProvision?: boolean }> = ({
  canProvision = true,
}) => {
  const [shops, setShops] = useState<FiscalShopHealth[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const requestRef = useRef(0);

  const loadFirst = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    setLoadMoreError(null);
    try {
      const res = await fiscalAdminApi.getHealth();
      if (requestRef.current !== requestId) return;
      setShops(res.data.shops);
      setNextCursor(res.data.nextCursor);
    } catch (e) {
      if (requestRef.current !== requestId) return;
      setError(getErrorMessage(e, 'Não foi possível carregar a saúde fiscal.'));
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, []);

  const {
    provisionTarget,
    municipalityCode,
    confirmed,
    codeError,
    provisionError,
    submitting,
    setConfirmed,
    openProvision: openProvisionDialog,
    closeProvision,
    handleCodeChange,
    submitProvision,
  } = useFiscalProvision(async shop => {
    setNotice(`Projeto em homologação criado para ${shop.name}.`);
    await loadFirst();
  });

  const openProvision = (shop: FiscalShopHealth) => {
    setNotice(null);
    openProvisionDialog(shop);
  };

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    const requestId = ++requestRef.current;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const res = await fiscalAdminApi.getHealth(nextCursor);
      if (requestRef.current !== requestId) return;
      setShops(current => {
        const seen = new Set(current.map(shop => shop.barbershopId));
        return [...current, ...res.data.shops.filter(shop => !seen.has(shop.barbershopId))];
      });
      setNextCursor(res.data.nextCursor);
    } catch (e) {
      if (requestRef.current !== requestId) return;
      setLoadMoreError(getErrorMessage(e, 'Não foi possível carregar mais unidades.'));
    } finally {
      if (requestRef.current === requestId) setLoadingMore(false);
    }
  }, [nextCursor, loadingMore]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      await loadFirst();
    })();
    return () => {
      active = false;
      requestRef.current += 1;
    };
  }, [loadFirst]);

  const volume = summarizeFiscalVolume(shops);

  if (loading && shops.length === 0 && !error) {
    return (
      <div className="space-y-4" aria-busy="true">
        <h2 className="text-xl font-bold text-text-primary">Saúde fiscal</h2>
        <p className="flex items-center gap-2 text-text-muted">
          <LuLoader className="animate-spin" aria-hidden="true" />
          Carregando saúde fiscal…
        </p>
      </div>
    );
  }

  if (error && shops.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-text-primary">Saúde fiscal</h2>
        <SectionError message={error} onRetry={() => void loadFirst()} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-text-primary">Saúde fiscal</h2>
          <p className="text-sm text-text-muted">
            Volume de notas por unidade nos últimos 30 dias. O provisionamento cria projeto somente
            em homologação.
          </p>
        </div>
        <Button variant="secondary" disabled={loading} onClick={() => void loadFirst()}>
          Atualizar
        </Button>
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-text-primary"
        >
          {notice}
        </p>
      )}

      <VolumeSummary volume={volume} />

      {shops.length === 0 ? (
        <EmptyState
          title="Nenhuma unidade encontrada"
          description="Nenhuma unidade com dados fiscais retornou da API."
          action={
            <Button variant="secondary" onClick={() => void loadFirst()}>
              Tentar novamente
            </Button>
          }
        />
      ) : (
        <ShopsTable
          shops={shops}
          nextCursor={nextCursor}
          loadingMore={loadingMore}
          loadMoreError={loadMoreError}
          onProvision={canProvision ? openProvision : undefined}
          onLoadMore={() => void loadMore()}
        />
      )}

      <FiscalProvisionDialog
        shop={provisionTarget}
        municipalityCode={municipalityCode}
        confirmed={confirmed}
        submitting={submitting}
        codeError={codeError}
        error={provisionError}
        onCodeChange={handleCodeChange}
        onConfirmedChange={setConfirmed}
        onCancel={closeProvision}
        onSubmit={() => void submitProvision()}
      />
    </div>
  );
};

export default function FiscalHealthPage() {
  const { user } = useAuth();
  if (
    !user ||
    !hasInternalPermission(user.internalPermissions, INTERNAL_PERMISSIONS.FINANCE_READ)
  ) {
    return <p role="alert">Sem permissão para consultar dados fiscais.</p>;
  }
  return (
    <FiscalHealthPanel
      canProvision={hasInternalPermission(user.internalPermissions, INTERNAL_PERMISSIONS.ALL)}
    />
  );
}
