import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShopSettings, DaySchedule } from '../../types';
import { barbershopApi } from '../../infra/barbershopApi';
import { maskPhone, normalizePhoneBR } from '../../utils/documentUtils';
import { registeredPhone } from '../../utils/phoneDisplay';
import { getErrorMessage } from '../../utils/errorMessage';
import { AccountPrivacyPanel } from './AccountPrivacyPanel';
import { SupportPanel } from '../support/SupportPanel';
import { OwnerNotificationsPanel, PushNotificationsPanel } from '../notifications';
import { QueueAlertSettings } from './QueueAlertSettings';
import { ShopCityField } from './ShopCityField';
import { WeatherForecastCard } from './WeatherForecastCard';
import { AppointmentPolicySection } from './AppointmentPolicySection';
import { SalonWhatsAppConnection } from './SalonWhatsAppConnection';
import { SalonBotSection } from './SalonBotSection';
import { WhatsAppGuideCard } from './WhatsAppGuideCard';
import { OwnerBotSection } from './OwnerBotSection';
import { BusinessSegmentSection } from './BusinessSegmentSection';
import { OperationModeSection } from './OperationModeSection';
import { SocialLinksSection } from './SocialLinksSection';
import { DataImportWizard } from '../dataImport';
import { DataExportWizard } from '../dataExport/DataExportWizard';
import { ShopFloorControls } from '../../features/shop';
import { Field, FIELD_CONTROL } from '../../components/ui/Field';
import { EmailPreferencesPanel } from './EmailPreferencesPanel';
import { EmailHistoryPanel } from './EmailHistoryPanel';
import { SettingsNav } from './SettingsNav';
import { SETTINGS_SECTIONS, type SettingsSection } from './settingsSections';
import {
  LuSave as Save,
  LuClock as Clock,
  LuCalendarDays as CalendarDays,
  LuUpload as Upload,
  LuLoaderCircle as Loader2,
  LuWallet as Wallet,
} from 'react-icons/lu';

interface SettingsManagerProps {
  settings: ShopSettings;
  barbershopId?: string;
  onSave: (settings: ShopSettings) => void | Promise<void>;
  onNotify: (message: string, type: 'success' | 'error') => void;
  showNotifications?: boolean;
  accountSection?: React.ReactNode;
}

export const SettingsManager: React.FC<SettingsManagerProps> = props => (
  <ShopSettingsForm key={props.barbershopId} {...props} />
);

const ShopSettingsForm: React.FC<SettingsManagerProps> = ({
  settings,
  barbershopId,
  onSave,
  onNotify,
  showNotifications = false,
  accountSection,
}) => {
  const navigate = useNavigate();
  // O link do aviso de teste aponta para o painel de notificações do dono.
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('section');
  const activeSection = requested === 'notifications' && showNotifications && barbershopId
    ? 'whatsapp'
    : SETTINGS_SECTIONS.find(section => section.id === requested)?.id ?? 'account';
  const setActiveSection = (section: SettingsSection) => {
    if (section === activeSection) return;
    const next = new URLSearchParams(searchParams);
    next.set('section', section);
    setSearchParams(next, { preventScrollReset: true });
  };
  const [shopName, setShopName] = useState(settings.shopName);
  const [phoneDraft, setPhoneDraft] = useState<string>();
  const savedPhone = registeredPhone(settings.whatsapp);
  const whatsapp = phoneDraft ?? savedPhone;
  const [schedule, setSchedule] = useState<DaySchedule[]>(settings.schedule || []);
  const [logoUrl, setLogoUrl] = useState<string | undefined>(settings.logoUrl);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [address, setAddress] = useState(settings.address || '');
  const [city, setCity] = useState(settings.city || '');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(settings.googleReviewUrl || '');
  const [saving, setSaving] = useState(false);

  const handleDayChange = (index: number, field: keyof DaySchedule, value: string | boolean) => {
    const newSchedule = [...schedule];
    newSchedule[index] = { ...newSchedule[index], [field]: value };
    setSchedule(newSchedule);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !barbershopId) return;

    setLogoUploading(true);
    setLogoError(null);
    try {
      const { logoUrl: newLogoUrl } = await barbershopApi.uploadLogoDirect(barbershopId, file);
      setLogoUrl(newLogoUrl);
    } catch (err) {
      setLogoUrl(settings.logoUrl);
      setLogoError(getErrorMessage(err, 'Não foi possível enviar a logo. Tente novamente.'));
    } finally {
      setLogoUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    if (saving || (activeSection === 'shop' && logoUploading)) return;
    for (const day of activeSection === 'operation' ? schedule : []) {
      // Fechamento menor que a abertura (ex.: 09:00–01:00) = expediente que
      // termina na madrugada do dia seguinte. Só horários iguais são inválidos.
      if (day.isOpen && day.openTime === day.closeTime) {
        onNotify(
          `${day.dayName}: horário de abertura e de fechamento não podem ser iguais.`,
          'error'
        );
        return;
      }
    }
    const phone = normalizePhoneBR(whatsapp);
    if (activeSection === 'shop' && !registeredPhone(phone)) {
      onNotify('Telefone do salão incompleto. Informe o DDD e o número.', 'error');
      return;
    }
    setSaving(true);
    try {
      const changes = activeSection === 'operation'
        ? { schedule }
        : {
            shopName,
            address,
            city,
            logoUrl,
            googleReviewUrl: googleReviewUrl.trim() || null,
            whatsapp: phone,
          };
      await onSave({ ...settings, ...changes });
      if (activeSection === 'shop') {
        setPhoneDraft(current => current === phoneDraft ? undefined : current);
      }
    } catch (err) {
      onNotify(getErrorMessage(err, 'Não foi possível salvar as configurações.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveButton = (
    <button
      type="button"
      onClick={() => void handleSave()}
      disabled={saving || (activeSection === 'shop' && logoUploading)}
      className="w-full py-3 bg-accent hover:bg-accent-hover text-accent-fg font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-accent/20 disabled:opacity-50"
    >
      {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
      {saving ? 'Salvando…' : activeSection === 'operation' ? 'Salvar horários'
        : logoUploading ? 'Enviando logo…' : 'Salvar estabelecimento'}
    </button>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <SettingsNav
        ariaLabel="Seções de configurações"
        value={activeSection}
        onChange={setActiveSection}
      >
        <div className="space-y-6">
          {activeSection === 'account' && (
            <div className="space-y-6">
              {accountSection}
              <button
                type="button"
                onClick={() => navigate('/app/subscription')}
                className="w-full py-3 bg-accent/15 hover:bg-accent/25 text-accent font-bold rounded-xl flex items-center justify-center gap-2 border border-accent/40"
              >
                <Wallet size={16} /> Pagar ou gerenciar plano
              </button>
            </div>
          )}

          {activeSection === 'shop' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-border/80 bg-surface p-5 shadow-sm sm:p-6">
                <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-text-primary">
                  Dados do estabelecimento
                    </h3>
                    <p className="mt-1 text-xs text-text-muted">
                      Nome, endereço, cidade e logo visíveis para os clientes.
                    </p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">Perfil público</span>
                </div>

                <div className="grid gap-5 sm:grid-cols-[190px_minmax(0,1fr)]">
                  <div className="rounded-xl border border-border/70 bg-bg/50 p-3">
                    <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-text-secondary">Logo do salão</span>
                    <div className="flex items-center gap-3 sm:flex-col sm:items-start">
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-bg">
                          {logoUploading ? (
                            <Loader2 className="text-accent animate-spin" size={20} />
                          ) : logoUrl ? (
                            <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                          ) : (
                            <Upload className="text-text-muted" size={20} />
                          )}
                      </div>
                      <label
                        className={`inline-flex min-h-10 items-center justify-center rounded-lg border border-border-strong bg-surface-2 px-3 text-xs font-semibold text-text-secondary transition hover:bg-border-strong ${logoUploading ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}
                      >
                        {logoUploading ? 'Enviando...' : 'Escolher arquivo'}
                        <input type="file" accept="image/*" onChange={handleFileUpload} className="sr-only" disabled={logoUploading} />
                      </label>
                    </div>
                    {logoError && <p className="mt-2 text-xs text-danger" role="alert">{logoError}</p>}
                  </div>

                  <div className="min-w-0">
                    <Field label="Nome do salão">
                      <input
                        type="text"
                        value={shopName}
                        onChange={e => setShopName(e.target.value)}
                        className={FIELD_CONTROL}
                      />
                    </Field>
                  </div>

                  <div className="sm:col-span-2">
                    <Field
                      label="Telefone do salão (WhatsApp)"
                      hint="O assistente reconhece seu salão por este número. Confira antes de salvar."
                    >
                      <input
                        type="tel"
                        value={whatsapp}
                        onChange={e => setPhoneDraft(maskPhone(e.target.value))}
                        className={FIELD_CONTROL}
                        placeholder="(11) 99999-9999"
                      />
                    </Field>
                  </div>

                  <div className="sm:col-span-2 grid gap-5 sm:grid-cols-2">
                    <Field label="Endereço">
                      <input
                        value={address}
                        onChange={e => setAddress(e.target.value)}
                        className={FIELD_CONTROL}
                        placeholder="Rua, número e bairro"
                      />
                    </Field>
                    <ShopCityField city={city} onCityChange={setCity} settings={settings} />
                  </div>

                  <div className="sm:col-span-2">
                    <Field label="Link de avaliação do Google">
                      <input
                        type="url"
                        value={googleReviewUrl}
                        onChange={e => setGoogleReviewUrl(e.target.value)}
                        className={FIELD_CONTROL}
                        placeholder="https://g.page/r/..."
                      />
                    </Field>
                  </div>
                </div>
              </div>

              <WeatherForecastCard barbershopId={barbershopId} settings={settings} />

              <BusinessSegmentSection settings={settings} onNotify={onNotify} onSave={onSave} />
              {saveButton}
            </div>
          )}

          {activeSection === 'social' && (
            <SocialLinksSection initialLinks={settings.socialLinks} onNotify={onNotify} />
          )}

          {activeSection === 'whatsapp' && (
            <div className="space-y-6">
              {barbershopId && (
                <OwnerBotSection
                  barbershopId={barbershopId}
                  onNotify={onNotify}
                  onChangePhone={() => setActiveSection('shop')}
                />
              )}
              {barbershopId ? (
                <div className="space-y-4">
                  <WhatsAppGuideCard />
                  <SalonWhatsAppConnection barbershopId={barbershopId} whatsapp={savedPhone} />
                  <SalonBotSection barbershopId={barbershopId} whatsapp={savedPhone} />
                </div>
              ) : (
                <div className="bg-surface border border-border rounded-xl p-5">
                  <h3 className="text-lg font-bold text-text-primary mb-1">WhatsApp</h3>
                  <p className="text-sm text-text-secondary">
                    Conecte um estabelecimento para configurar o WhatsApp.
                  </p>
                </div>
              )}
              {showNotifications && barbershopId && <OwnerNotificationsPanel onNotify={onNotify} />}
              {showNotifications && barbershopId && <PushNotificationsPanel onNotify={onNotify} />}
              {showNotifications && barbershopId && (
                <QueueAlertSettings barbershopId={barbershopId} whatsapp={savedPhone} onNotify={onNotify} />
              )}
            </div>
          )}

          {activeSection === 'operation' && (
            <div className="space-y-6">
              <OperationModeSection
                settings={settings}
                barbershopId={barbershopId}
                onNotify={onNotify}
              />
              {barbershopId && <ShopFloorControls variant="full" onNotify={onNotify} />}

              <div className="bg-surface border border-border rounded-xl p-5">
                <h3 className="text-lg font-bold text-text-primary mb-4">
                  Horários de Funcionamento
                </h3>

                <div className="space-y-3">
                  {schedule.map((day, index) => (
                    <div key={day.dayName} className="bg-bg border border-border rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="text-text-muted" size={16} />
                          <span className="text-sm font-bold text-text-primary">{day.dayName}</span>
                        </div>
                        <button
                          type="button"
                          aria-pressed={day.isOpen}
                          onClick={() => handleDayChange(index, 'isOpen', !day.isOpen)}
                          className={`px-2 py-1 text-xs rounded-full font-bold ${
                            day.isOpen ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
                          }`}
                        >
                          {day.isOpen ? 'Aberto' : 'Fechado'}
                        </button>
                      </div>

                      {day.isOpen && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="relative">
                            <Clock
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                              size={14}
                            />
                            <input
                              type="time"
                              aria-label={`Abertura de ${day.dayName}`}
                              value={day.openTime}
                              onChange={e => handleDayChange(index, 'openTime', e.target.value)}
                              className="w-full bg-surface border border-border rounded-lg pl-8 pr-2 py-2 text-text-primary text-xs outline-none"
                            />
                          </div>
                          <div className="relative">
                            <Clock
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                              size={14}
                            />
                            <input
                              type="time"
                              aria-label={`Fechamento de ${day.dayName}`}
                              value={day.closeTime}
                              onChange={e => handleDayChange(index, 'closeTime', e.target.value)}
                              className="w-full bg-surface border border-border rounded-lg pl-8 pr-2 py-2 text-text-primary text-xs outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {barbershopId && (
                <AppointmentPolicySection barbershopId={barbershopId} onNotify={onNotify} />
              )}
              {saveButton}
            </div>
          )}

          {activeSection === 'import' && barbershopId && (
            <div className="bg-surface border border-border rounded-xl p-5">
              <h3 className="text-lg font-bold text-text-primary mb-1">Importar dados</h3>
              <p className="text-xs text-text-muted mb-4">
                Envie uma planilha (.xlsx/.csv) para importar clientes, serviços, agenda e outros dados do seu estabelecimento.
              </p>
              <DataImportWizard barbershopId={barbershopId} onNotify={onNotify} />
            </div>
          )}

          {activeSection === 'export' && barbershopId && (
            <div className="bg-surface border border-border rounded-xl p-5">
              <h3 className="text-lg font-bold text-text-primary mb-1">Exportar dados</h3>
              <p className="text-xs text-text-muted mb-4">
                Gere um arquivo com os dados do seu estabelecimento no período escolhido.
              </p>
              <DataExportWizard barbershopId={barbershopId} onNotify={onNotify} />
            </div>
          )}

          {activeSection === 'privacy' && <AccountPrivacyPanel onNotify={onNotify} />}

          {activeSection === 'help' && <SupportPanel />}

          {activeSection === 'email' && barbershopId && (
            <div className="space-y-4">
              <EmailPreferencesPanel barbershopId={barbershopId} onNotify={onNotify} />
              <EmailHistoryPanel barbershopId={barbershopId} />
            </div>
          )}
        </div>
      </SettingsNav>
    </div>
  );
};
