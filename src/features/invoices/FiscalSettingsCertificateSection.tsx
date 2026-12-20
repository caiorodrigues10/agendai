import { useState } from 'react';
import { LuFileKey2 as FileKey2, LuShieldCheck as ShieldCheck } from 'react-icons/lu';
import { Button } from '../../components/ui/Button';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { invoicesApi, type FiscalSettings } from '../../infra/invoicesApi';
import { getErrorMessage } from '../../utils/errorMessage';
import { formatDateBR } from '../../utils/formatters';
import { certificateStatus } from './fiscalHelpers';

const MAX_CERT_BYTES = 50 * 1024;

type Notify = (message: string, type?: 'success' | 'error') => void;

interface FiscalSettingsCertificateSectionProps {
  settings: FiscalSettings | null;
  onSaved: (settings: FiscalSettings) => void;
  onNotify: Notify;
}

export function FiscalSettingsCertificateSection({
  settings,
  onSaved,
  onNotify,
}: FiscalSettingsCertificateSectionProps) {
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState('');
  const [certError, setCertError] = useState<string | null>(null);
  const [uploadingCert, setUploadingCert] = useState(false);
  const certStatus = certificateStatus(settings?.certificateExpiresAt ?? null);

  const uploadCertificate = async () => {
    setCertError(null);
    if (!certFile) return setCertError('Selecione o arquivo do certificado (.pfx ou .p12).');
    if (!/\.(pfx|p12)$/i.test(certFile.name))
      return setCertError('O certificado deve ser um arquivo .pfx ou .p12.');
    if (certFile.size === 0 || certFile.size > MAX_CERT_BYTES)
      return setCertError('Arquivo inválido ou grande demais (máx. 50 KB).');
    if (!certPassword) return setCertError('Informe a senha do certificado.');

    setUploadingCert(true);
    try {
      const saved = await invoicesApi.uploadCertificate(certFile, certPassword);
      onSaved(saved);
      setCertFile(null);
      setCertPassword('');
      onNotify('Certificado atualizado.');
    } catch (err) {
      setCertError(getErrorMessage(err, 'Não foi possível enviar o certificado.'));
    } finally {
      setUploadingCert(false);
    }
  };

  return (
    <section
      className="space-y-3 rounded-2xl border border-border bg-surface p-4 sm:p-5"
      aria-label="Certificado digital"
    >
      <h3 className="flex items-center gap-2 font-bold text-text-primary">
        <FileKey2 size={18} aria-hidden="true" /> Certificado digital A1
      </h3>
      {settings?.certificateUploaded ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <ShieldCheck size={16} className="text-success" aria-hidden="true" />
          <span className="font-medium text-text-primary">
            {settings.certificateFileName ?? 'Certificado enviado'}
          </span>
          {settings.certificateExpiresAt ? (
            <span className="text-text-secondary">
              vence em {formatDateBR(settings.certificateExpiresAt)}
            </span>
          ) : null}
          {certStatus ? <StatusBadge tone={certStatus.tone}>{certStatus.label}</StatusBadge> : null}
        </div>
      ) : (
        <p className="text-sm text-text-secondary">Nenhum certificado enviado.</p>
      )}
      <p className="text-xs text-text-secondary">
        O arquivo (.pfx/.p12, máx. 50 KB) é validado e o CNPJ dele deve coincidir com o da
        configuração. A senha nunca é exibida.
      </p>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Arquivo .pfx/.p12" error={certError ?? undefined}>
          <input
            type="file"
            accept=".pfx,.p12"
            className={FIELD_CONTROL}
            aria-label="Arquivo do certificado"
            onChange={event => {
              setCertFile(event.target.files?.[0] ?? null);
              setCertError(null);
            }}
          />
        </Field>
        <Field label="Senha do certificado">
          <input
            type="password"
            autoComplete="off"
            className={FIELD_CONTROL}
            value={certPassword}
            onChange={event => setCertPassword(event.target.value)}
            placeholder="Senha do .pfx"
          />
        </Field>
        <Button
          loading={uploadingCert}
          disabled={!certFile || !certPassword}
          onClick={() => void uploadCertificate()}
        >
          Enviar certificado
        </Button>
      </div>
    </section>
  );
}
