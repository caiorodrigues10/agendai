import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShopSettings, DaySchedule } from '../../types';
import { barbershopApi } from '../../infra/barbershopApi';
import { isValidPhoneBR, maskPhone, normalizePhoneBR } from '../../utils/documentUtils';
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
import { type SettingsSection } from './settingsSections';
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

export const SettingsManager: React.FC<SettingsManagerProps> = ({
  settings,
  barbershopId,
  onSave,
  onNotify,
  showNotifications = false,
  accountSection,
}) => {
  const navigate = useNavigate();
  // O link do aviso de teste aponta para o painel de notificações do dono.
  const [searchParams] = useSearchParams();
  const [activeSection, setActiveSection] = useState<SettingsSection>(() => {
    const requested = searchParams.get('section');
    if (requested === 'notifications' && showNotifications && barbershopId) return 'whatsapp';
    if (requested === 'import' || requested === 'shop' || requested === 'whatsapp') return requested;
    return 'account';
  });
  const [shopName, setShopName] = useState(settings.shopName);
  const [whatsapp, setWhatsapp] = useState(() => maskPhone(settings.whatsapp || ''));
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
    for (const day of schedule) {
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
    if (phone && phone !== normalizePhoneBR(settings.whatsapp || '') && !isValidPhoneBR(phone)) {
      onNotify('Telefone do salão incompleto. Informe o DDD e o número.', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...settings,
        shopName,
        whatsapp: normalizePhoneBR(whatsapp),
        address,
        city,
        schedule,
        logoUrl,
        googleReviewUrl: googleReviewUrl.trim() || null,
      });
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
      disabled={saving}
      className="w-full py-3 bg-accent hover:bg-accent-hover text-accent-fg font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-accent/20 disabled:opacity-50"
    >
      {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
      {saving ? 'Salvando...' : 'Salvar Configurações'}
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
              <div className="bg-surface border border-border rounded-xl p-5">
                <h3 className="text-lg font-bold text-text-primary mb-1">
                  Dados do estabelecimento
                </h3>
                <p className="text-xs text-text-muted mb-4">
                  Nome, endereço, cidade e logo visíveis para os clientes.
                </p>

                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    <div className="shrink-0">
                      <span className="block text-sm text-text-secondary mb-1.5">
                        Logo do Salão
                      </span>
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-16 rounded-lg bg-bg border border-border flex items-center justify-center overflow-hidden">
                          {logoUploading ? (
                            <Loader2 className="text-accent animate-spin" size={20} />
                          ) : logoUrl ? (
                            <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                          ) : (
                            <Upload className="text-text-muted" size={20} />
                          )}
                        </div>
                        <label
                          className={`px-3 py-2 text-xs bg-surface-2 text-text-secondary rounded-lg border border-border-strong cursor-pointer hover:bg-border-strong ${logoUploading ? 'opacity-50 pointer-events-none' : ''}`}
                        >
                          {logoUploading ? 'Enviando...' : 'Escolher arquivo'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileUpload}
                            className="sr-only"
                            disabled={logoUploading}
                          />
                        </label>
                      </div>
                      {logoError && (
                        <p className="mt-2 text-xs text-danger" role="alert">
                          {logoError}
                        </p>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 w-full">
                      <Field label="Nome do Salão">
                        <input
                          type="text"
                          value={shopName}
                          onChange={e => setShopName(e.target.value)}
                          className={FIELD_CONTROL}
                        />
                      </Field>
                    </div>
                  </div>
                  <Field
                    label="Telefone do salão (WhatsApp)"
                    hint="O assistente reconhece seu salão por este número. Confira antes de salvar."
                  >
                    <input
                      type="tel"
                      value={whatsapp}
                      onChange={e => setWhatsapp(maskPhone(e.target.value))}
                      className={FIELD_CONTROL}
                      placeholder="(11) 99999-9999"
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Field label="Endereço">
                        <input
                          value={address}
                          onChange={e => setAddress(e.target.value)}
                          className={FIELD_CONTROL}
                          placeholder="Rua, número e bairro"
                        />
                      </Field>
                    </div>
                    <div>
                      <ShopCityField city={city} onCityChange={setCity} settings={settings} />
                    </div>
                  </div>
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
                  <SalonWhatsAppConnection
                  barbershopId={barbershopId}
                  whatsapp={whatsapp}
                />
                  <SalonBotSection barbershopId={barbershopId} />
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
                <QueueAlertSettings barbershopId={barbershopId} onNotify={onNotify} />
              )}
              {saveButton}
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
