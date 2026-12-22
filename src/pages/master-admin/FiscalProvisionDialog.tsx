import React from 'react';
import type { FiscalShopHealth } from '../../infra/fiscalAdminApi';
import { ModalShell } from '../../components/patterns';
import { Button } from '../../components/ui/Button';
import { FIELD_CONTROL, FIELD_CONTROL_ERROR, Field } from '../../components/ui/Field';

export interface FiscalProvisionDialogProps {
  shop: FiscalShopHealth | null;
  municipalityCode: string;
  confirmed: boolean;
  submitting: boolean;
  codeError: string | null;
  error: string | null;
  onCodeChange: (value: string) => void;
  onConfirmedChange: (value: boolean) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

/**
 * Confirmação explícita do provisionamento fiscal: deixa claro que será
 * criado um novo projeto em homologação (nunca produção) e uma nova chave
 * em nome da empresa, e só envia com o código IBGE de 7 dígitos válido e a
 * confirmação marcada.
 */
export const FiscalProvisionDialog: React.FC<FiscalProvisionDialogProps> = ({
  shop,
  municipalityCode,
  confirmed,
  submitting,
  codeError,
  error,
  onCodeChange,
  onConfirmedChange,
  onCancel,
  onSubmit,
}) => {
  const checkboxId = 'fiscal-provision-confirm';
  const canSubmit = confirmed && !submitting;

  return (
    <ModalShell
      open={shop !== null}
      title="Provisionar em homologação"
      titleId="fiscal-provision-title"
      role="alertdialog"
      loading={submitting}
      onClose={onCancel}
    >
      {shop && (
        <form
          onSubmit={event => {
            event.preventDefault();
            onSubmit();
          }}
          className="space-y-4"
        >
          <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-text-primary">
            <p className="font-bold">Homologação apenas — não é produção.</p>
            <p className="mt-1 text-text-secondary">
              Será criado um novo projeto fiscal em homologação e uma nova chave em nome de{' '}
              {shop.name}, usando o código IBGE do município informado abaixo.
            </p>
          </div>

          <Field
            label="Código IBGE do município (7 dígitos)"
            hint="Código de 7 dígitos numéricos do município da empresa."
            error={codeError}
          >
            <input
              className={codeError ? FIELD_CONTROL_ERROR : FIELD_CONTROL}
              value={municipalityCode}
              onChange={event => onCodeChange(event.target.value.replace(/\D/g, '').slice(0, 7))}
              inputMode="numeric"
              autoComplete="off"
              maxLength={7}
              placeholder="3550308"
              disabled={submitting}
            />
          </Field>

          <label htmlFor={checkboxId} className="flex items-start gap-2 text-sm text-text-primary">
            <input
              id={checkboxId}
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0"
              checked={confirmed}
              onChange={event => onConfirmedChange(event.target.checked)}
              disabled={submitting}
            />
            <span>
              Confirmo que desejo criar um novo projeto fiscal em homologação (não produção), com
              uma nova chave em nome de {shop.name}.
            </span>
          </label>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={submitting}
              onClick={onCancel}
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={!canSubmit} loading={submitting}>
              Criar projeto em homologação
            </Button>
          </div>
        </form>
      )}
    </ModalShell>
  );
};
