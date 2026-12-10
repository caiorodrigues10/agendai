import React, { useEffect, useState } from 'react';
import { ModalShell } from '../../components/patterns';
import { Button } from '../../components/ui/Button';
import { parsePriceToCents, priceCentsToInput } from '../../utils/photoPrice';

/** Detalhes opcionais de uma foto da galeria. `null` = não informado. */
export interface PhotoDetailsValues {
  title: string | null;
  priceCents: number | null;
  description: string | null;
}

interface PhotoDetailsDialogProps {
  open: boolean;
  heading: string;
  /** Texto de apoio abaixo do título (ex.: "vale para as 3 fotos"). */
  hint?: string;
  initial?: Partial<PhotoDetailsValues>;
  submitLabel: string;
  submitting?: boolean;
  onSubmit: (values: PhotoDetailsValues) => void;
  onCancel: () => void;
}

const inputClass =
  'w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus';

/**
 * Formulário de detalhes da foto. Todos os campos são opcionais:
 * nome do serviço, preço e descrição.
 */
export const PhotoDetailsDialog: React.FC<PhotoDetailsDialogProps> = ({
  open,
  heading,
  hint,
  initial,
  submitLabel,
  submitting = false,
  onSubmit,
  onCancel,
}) => {
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [priceError, setPriceError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? '');
    setPrice(priceCentsToInput(initial?.priceCents));
    setDescription(initial?.description ?? '');
    setPriceError(null);
    // Reinicia só ao abrir: `initial` muda de identidade a cada render do pai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = () => {
    const priceCents = parsePriceToCents(price);
    if (priceCents === undefined) {
      setPriceError('Informe um valor válido, por exemplo 45,00.');
      return;
    }
    onSubmit({
      title: title.trim() || null,
      priceCents,
      description: description.trim() || null,
    });
  };

  return (
    <ModalShell open={open} title={heading} titleId="photo-details-title" onClose={onCancel}>
      <div className="space-y-4 p-4">
        {hint && <p className="text-xs text-text-muted">{hint}</p>}

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-text-secondary">Nome do serviço (opcional)</span>
          <input
            type="text"
            value={title}
            maxLength={120}
            onChange={e => setTitle(e.target.value)}
            placeholder="Ex.: Corte degradê"
            className={inputClass}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-text-secondary">Preço (opcional)</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-text-muted" aria-hidden>
              R$
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={price}
              onChange={e => {
                setPrice(e.target.value);
                setPriceError(null);
              }}
              placeholder="45,00"
              aria-invalid={priceError ? true : undefined}
              className={inputClass}
            />
          </div>
          {priceError && (
            <span role="alert" className="block text-xs font-semibold text-danger">
              {priceError}
            </span>
          )}
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-text-secondary">Descrição (opcional)</span>
          <textarea
            value={description}
            maxLength={500}
            rows={3}
            onChange={e => setDescription(e.target.value)}
            placeholder="Conte mais sobre o trabalho, produtos usados, tempo de duração…"
            className={`${inputClass} resize-none`}
          />
          <span className="block text-right text-2xs text-text-muted">{description.length}/500</span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={submitting}>
            Cancelar
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Salvando…' : submitLabel}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
};