import { Controller, type Control, type UseFormReturn } from 'react-hook-form';
import { Field, FORM_GRID, FORM_SECTION_TITLE } from '../../components/ui/Field';
import { SmartSelect } from '../../components/ui/SmartSelect';
import { Switch } from '../../components/ui/Switch';
import type { FiscalSettingsFormValues } from './settingsSchema';

type ToggleName = 'enabled' | 'autoIssue' | 'autoEmail' | 'autoWhatsapp';

const TOGGLES: readonly (readonly [ToggleName, string, string])[] = [
  ['enabled', 'Emissão habilitada', 'Permite a emissão manual e as automações selecionadas.'],
  [
    'autoIssue',
    'Emissão automática',
    'NFS-e de serviços pagos na conclusão por dinheiro, Pix ou cartão. Pacotes, combos e fiado exigem revisão.',
  ],
  [
    'autoEmail',
    'Envio automático por e-mail',
    'Em produção, quando a nota tiver e-mail do cliente.',
  ],
  [
    'autoWhatsapp',
    'Envio automático por WhatsApp',
    'Em produção, para o telefone do agendamento vinculado.',
  ],
];

interface FiscalSettingsToggleRowProps {
  control: Control<FiscalSettingsFormValues>;
  name: ToggleName;
  label: string;
  hint: string;
}

function FiscalSettingsToggleRow({ control, name, label, hint }: FiscalSettingsToggleRowProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text-primary">{label}</p>
            <p className="text-xs text-text-secondary">{hint}</p>
          </div>
          <Switch
            checked={Boolean(field.value)}
            onToggle={() => field.onChange(!field.value)}
            label={label}
          />
        </div>
      )}
    />
  );
}

interface FiscalSettingsEmissionSectionProps {
  form: UseFormReturn<FiscalSettingsFormValues>;
  provider: FiscalSettingsFormValues['provider'];
  hasProjectId: boolean;
}

export function FiscalSettingsEmissionSection({
  form,
  provider,
  hasProjectId,
}: FiscalSettingsEmissionSectionProps) {
  const { control } = form;

  return (
    <fieldset className="space-y-3 border-t border-border pt-5">
      <legend className={FORM_SECTION_TITLE}>Emissão e provedor</legend>
      <div className={FORM_GRID}>
        <Field label="Provedor">
          <Controller
            control={control}
            name="provider"
            render={({ field }) => (
              <SmartSelect
                aria-label="Provedor de NFS-e"
                options={[
                  { value: 'SIMULATED', label: 'Simulado (teste interno)' },
                  { value: 'NOTAAS', label: 'Notaas' },
                ]}
                value={field.value}
                onChange={value => field.onChange(value ?? field.value)}
              />
            )}
          />
        </Field>
        <Field label="Ambiente">
          <Controller
            control={control}
            name="environment"
            render={({ field }) => (
              <SmartSelect
                aria-label="Ambiente de emissão"
                options={[
                  { value: 'HOMOLOGATION', label: 'Homologação' },
                  { value: 'PRODUCTION', label: 'Produção' },
                ]}
                value={field.value}
                onChange={value => field.onChange(value ?? field.value)}
              />
            )}
          />
        </Field>
        {provider === 'NOTAAS' ? (
          <p className="sm:col-span-2 text-sm text-text-secondary">
            {hasProjectId
              ? 'Projeto gerenciado pelo administrador. O ambiente precisa coincidir com o da Notaas.'
              : 'Salve os dados e solicite ao administrador a vinculação do projeto Notaas antes de emitir.'}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        {TOGGLES.map(([name, label, hint]) => (
          <FiscalSettingsToggleRow key={name} control={control} name={name} label={label} hint={hint} />
        ))}
      </div>
    </fieldset>
  );
}
