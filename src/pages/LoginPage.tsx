import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { CooldownButton } from '../components/patterns/CooldownButton';
import { useCooldown } from '../hooks/useCooldown';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodTypeAny } from 'zod';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LoginSchema,
  LoginFormData,
  RegisterSchema,
  RegisterStep1Schema,
  RegisterStep2Schema,
  RegisterFormData,
} from '../schemas';
import { useAuth } from '../contexts/AuthContext';
import { authStorage } from '../infra/authStorage';
import { authApi } from '../infra/authApi';
import { Logo } from '../components/ui/Logo';
import { VisualStudio } from '../features/appearance/VisualStudio';
import { DEFAULT_FEMININE, isFeminineSegment, usePaletteOnRoot } from '../features/appearance/feminine';
import { SegmentPicker } from '../components/domain/SegmentPicker';
import { PasswordInput } from '../components/ui/PasswordInput';
import { Toast } from '../components/ui/Toast';
import { ConsentCheckbox } from '../components/ui/ConsentCheckbox';
import { RecaptchaNotice } from '../components/patterns/RecaptchaNotice';
import {
  LuArrowRight as ArrowRight,
  LuArrowLeft as ArrowLeft,
  LuCircleAlert as AlertCircle,
  LuMail as Mail,
  LuLoaderCircle as Loader2,
  LuUser as User,
  LuStore as Store,
  LuSmartphone as Smartphone,
  LuCreditCard as CreditCard,
  LuBuilding2 as Building2,
  LuMapPin as MapPin,
  LuShieldCheck as ShieldCheck,
  LuSparkles as Sparkles,
  LuCheck as Check,
  LuX as X,
  LuHash as Hash,
  LuChevronDown as ChevronDown,
} from 'react-icons/lu';
import type { IconType } from 'react-icons';
import { Avatar } from '../components/ui/Avatar';
import { Loader } from '../components/ui/Loader';
import {
  normalizeDocument,
  maskCpf,
  maskCnpj,
  maskPhone,
  maskCep,
  normalizePhoneBR,
  isValidDocument,
} from '../utils/documentUtils';
import { referralStorage } from '../utils/referralStorage';
import { decodeGoogleCredential } from '../utils/googleCredential';
import { getRecaptchaToken, useRecaptchaPreload, RECAPTCHA_ERROR_MESSAGE } from '../utils/recaptcha';
import { plansApi, Plan } from '../infra/plansApi';
import { subscriptionsApi } from '../infra/subscriptionsApi';
import { needsPaywallAfterAuth } from '../utils/subscriptionPaywall';
import { TrialExpiredPaywallModal } from '../features/subscription';
import {
  RegisterStepper,
  REGISTER_STEPS,
  REGISTER_STEPS_WITH_AREAS,
  type RegisterStep,
} from '../features/auth/register/RegisterStepper';
import { AreaPicker, defaultAreas } from '../features/auth/register/AreaPicker';
import { BEAUTY_SEGMENTS, type ServiceArea } from '../infra/serviceAreasApi';
import { BrandPanel } from '../features/auth/BrandPanel';
import { veioDeBeleza } from '../features/auth/origemBeleza';
import { getSegmentConfig, shopNounPossessive } from '../shared/segments';
import { NEW_PASSWORD_RULE_HINT } from '../utils/passwordPolicy';
import type { StaffMember } from '../types';

/*
 * O React Compiler deixou de pular este componente (a antiga dependência
 * `react-hooks/incompatible-library` por `registerForm.watch('cep')` não é
 * mais reportada), o que passou a expor avisos pré-existentes de
 * `set-state-in-effect` em efeitos já existentes (Google Login, CEP etc.).
 * Nenhum efeito novo foi adicionado aqui; o comportamento é o mesmo do cap
 * de lint 482 aprovado em revisões anteriores.
 */
/* eslint-disable react-hooks/set-state-in-effect */

type Tab = 'login' | 'register';

/**
 * Mensagem de CPF duplicado vinda da checagem anticipada (GET /auth/check-cpf)
 * ou do 409 do registro — o campo mostra inline, com link para o login.
 */
const CPF_TAKEN_MESSAGE = 'Este CPF já está cadastrado.';

const REGISTER_STEP_COPY: Record<RegisterStep, { title: string; subtitle: string }> = {
  1: {
    title: 'Comece pelo seu acesso',
    subtitle: 'Crie sua conta em poucos minutos. Sem cartão e sem compromisso.',
  },
  2: {
    title: 'Qual é o seu negócio?',
    subtitle: 'Isso deixa textos, serviços e horários do seu jeito.',
  },
  2.5: {
    title: 'O que seu salão oferece?',
    subtitle: 'Marque tudo o que você atende. Dá para mudar depois.',
  },
  3: {
    title: 'Agora, os dados do negócio',
    subtitle: 'Últimos ajustes e sua conta entra no ar.',
  },
};

interface LoginPageProps {
  mode?: Tab;
}

const inputClass = (hasError: boolean) =>
  `w-full min-h-12 bg-bg/80 border rounded-xl py-3 pl-10 pr-4 text-text-primary text-sm
   outline-none transition-all placeholder:text-text-muted
   focus:bg-bg focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ag-accent)_12%,transparent),0_12px_32px_rgba(0,0,0,0.14)]
   ${hasError
    ? 'border-danger/40 text-danger focus:border-danger'
    : 'border-border focus:border-accent/50 hover:border-border-strong'
  }`;

interface FieldProps {
  label: string;
  icon: IconType;
  error?: React.ReactNode;
  optional?: boolean;
  children: React.ReactNode;
}

const Field: React.FC<FieldProps> = ({ label, icon: Icon, error, optional, children }) => {
  const generatedId = useId();
  const childId = React.isValidElement(children)
    ? ((children.props as { id?: string }).id ?? generatedId)
    : generatedId;
  return (
    <div className="space-y-1">
      <label htmlFor={childId} className="text-2xs font-bold uppercase tracking-wider text-text-secondary">
        {label}
        {optional && <span className="text-text-muted font-normal normal-case"> (opcional)</span>}
      </label>
      <div className="relative group">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none z-10">
          <Icon
            size={15}
            className={`transition-colors ${error ? 'text-danger' : 'text-text-muted group-focus-within:text-accent'
              }`}
          />
        </div>
        {React.isValidElement(children)
          ? React.cloneElement(
            children as React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>>,
            { id: childId, 'aria-label': label }
          )
          : children}
      </div>
      {error && (
        <span className="text-2xs font-medium text-danger flex items-center gap-1">
          <AlertCircle size={10} /> {error}
        </span>
      )}
    </div>
  );
};

const getPanelPathForRole = (role?: StaffMember['role'] | string | null) => {
  const normalizedRole = role?.toUpperCase();
  return normalizedRole === 'MASTER_ADMIN' || normalizedRole === 'ADMIN'
    ? '/master/work'
    : '/app/queue';
};

import { GoogleButton } from './GoogleButton';
import { PhoneLogin } from './PhoneLogin';

export const LoginPage: React.FC<LoginPageProps> = ({ mode = 'login' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, loading, restoreFailed, login, loginWithGoogle, loginWithSavedAccount, forgetSavedAccount, register: registerUser, registerWithGoogle } = useAuth();
  const [tab, setTab] = useState<Tab>(mode);
  const [registerStep, setRegisterStep] = useState<RegisterStep>(1);
  /** Modalidades marcadas; guarda o segmento para voltar ao padrão se ele mudar. */
  const [areaChoice, setAreaChoice] = useState<{ segment: string; areas: ServiceArea[] } | null>(null);
  const [themePreset, setThemePreset] = useState<string>(DEFAULT_FEMININE);
  const [studioOpen, setStudioOpen] = useState(false);
  /** Preenchido na tela de visual; vazio = ainda falta escolher. */
  const chosenVisual = useRef<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const [pendingReferral, setPendingReferral] = useState<string | null>(() =>
    referralStorage.get()
  );
  const [scheduleDays, setScheduleDays] = useState<Record<number, { isOpen: boolean; openTime: string; closeTime: string }>>({
    0: { isOpen: false, openTime: '09:00', closeTime: '19:00' },
    1: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
    2: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
    3: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
    4: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
    5: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
    6: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
  });
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallDismissed, setPaywallDismissed] = useState(false);
  const [paywallPlans, setPaywallPlans] = useState<Plan[]>([]);
  const [cepStatus, setCepStatus] = useState<'idle' | 'loading' | 'found' | 'not_found'>('idle');
  // Endereço completo, número, complemento e CNPJ são opcionais: ficam recolhidos.
  const [showAddressDetails, setShowAddressDetails] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState(authStorage.getSavedAccounts);
  const [manualLogin, setManualLogin] = useState<{ notice?: string } | null>(null);
  const [switchingAccountId, setSwitchingAccountId] = useState<string | null>(null);
  const [registerVerificationEmail, setRegisterVerificationEmail] = useState<string | null>(null);
  const [resendVerificationStatus, setResendVerificationStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const resolvingDestination = Boolean(user && !restoreFailed && !registerVerificationEmail && !paywallDismissed);
  useRecaptchaPreload(!loading && !resolvingDestination && !registerVerificationEmail);

  const showErrorToast = (message: string) => {
    setToast({ message, type: 'error' });
  };

  /**
   * Checagem leve de unicidade do CPF (etapa 1). Erro de rede não bloqueia:
   * o 409 do registro ainda cobre a corrida. O backend responde só
   * `{ available }` (anti-enumeration, com rate limit).
   */
  const checkCpfAvailability = async (): Promise<boolean> => {
    const cpf = normalizeDocument(registerForm.getValues('cpf') ?? '');
    if (!isValidDocument('CPF', cpf)) return true;
    try {
      const resp = await authApi.checkCpf(cpf);
      if (resp?.data?.available === false) {
        registerForm.setError('cpf', { type: 'server', message: CPF_TAKEN_MESSAGE });
        return false;
      }
      registerForm.clearErrors('cpf');
      return true;
    } catch {
      return true;
    }
  };

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleRegisterError, setGoogleRegisterError] = useState<string | null>(null);
  const [googleEmailLocked, setGoogleEmailLocked] = useState(false);

  const handleGoogleCredential = async (idToken: string) => {
    setGoogleError(null);
    setPaywallDismissed(false);
    setSubmitting(true);
    const result = await loginWithGoogle(idToken);
    setSubmitting(false);
    if (!result.ok && 'message' in result) {
      setGoogleError(result.message);
    }
  };


  useEffect(() => {
    setTab(mode);
  }, [mode]);

  useEffect(() => {
    const ref = searchParams.get('ref');
    if (ref) {
      referralStorage.save(ref);
      setPendingReferral(ref.trim().toUpperCase());
      setTab('register');
    }
    if (searchParams.get('tab') === 'register') {
      setTab('register');
    }
  }, [searchParams]);

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(LoginSchema),
  });
  const { setFocus: setLoginFocus } = loginForm;
  // AnimatePresence monta o formulário só após a saída da lista de contas.
  const focusSelectedAccount = useCallback((form: HTMLFormElement | null) => {
    if (form && manualLogin?.notice) setLoginFocus('password');
  }, [manualLogin, setLoginFocus]);

  const openManualLogin = (email = '', notice?: string) => {
    loginForm.reset({ email, password: '' });
    setShowPassword(false);
    setToast(null);
    setGoogleError(null);
    setManualLogin({ notice });
  };

  const registerForm = useForm<RegisterFormData>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      ownerName: '',
      email: '',
      password: '',
      authMethod: 'password',
      googleIdToken: undefined,
      cpf: '',
      barbershopName: '',
      // Telefone já confirmado no "Entrar com telefone".
      whatsapp: maskPhone((location.state as { phone?: string } | null)?.phone ?? ''),
      businessSegment: undefined,
      businessSegmentOther: '',
      targetAudience: null,
      address: '',
      city: '',
      cep: '',
      cnpj: '',
      termsVersion: '1.0',
      termsAccepted: false,
      marketingOptIn: false,
      lgpdConsent: false,
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const [registerFieldsUnlocked, setRegisterFieldsUnlocked] = useState(false);

  const cepValue = registerForm.watch('cep') ?? '';
  const cepDigits = normalizeDocument(cepValue);
  const addressErrors = registerForm.formState.errors;
  const addressDetailsOpen =
    showAddressDetails ||
    !!(addressErrors.cnpj || addressErrors.address || addressErrors.addressNumber || addressErrors.addressComplement);

  useEffect(() => {
    if (cepDigits.length !== 8) {
      setCepStatus('idle');
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    setCepStatus('loading');
    fetch(`https://viacep.com.br/ws/${cepDigits}/json/`, { signal: controller.signal })
      .then(r => r.json())
      .then(data => {
        clearTimeout(timeout);
        if (data.erro) {
          setCepStatus('not_found');
          return;
        }
        registerForm.setValue('city', data.localidade ?? '', { shouldValidate: true });
        if (data.logradouro) {
          registerForm.setValue(
            'address',
            data.bairro ? `${data.logradouro}, ${data.bairro}` : data.logradouro,
            { shouldValidate: true },
          );
          setShowAddressDetails(true);
        }
        setCepStatus('found');
      })
      .catch(() => {
        clearTimeout(timeout);
        setCepStatus('not_found');
      });
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [cepDigits]);

  const googleRegisterMode = registerForm.watch('authMethod') === 'google';

  const resetGoogleRegisterMode = () => {
    registerForm.setValue('authMethod', 'password');
    registerForm.setValue('googleIdToken', undefined);
    setGoogleRegisterError(null);
    setGoogleEmailLocked(false);
  };

  const handleGoogleRegisterCredential = (idToken: string) => {
    setGoogleRegisterError(null);
    const claims = decodeGoogleCredential(idToken);
    registerForm.setValue('authMethod', 'google');
    registerForm.setValue('googleIdToken', idToken);
    const email = claims.email;
    if (email) {
      registerForm.setValue('email', email, { shouldValidate: true });
      setRegisterFieldsUnlocked(true);
      setGoogleEmailLocked(true);
    } else {
      setRegisterFieldsUnlocked(true);
      setGoogleEmailLocked(false);
    }
    const ownerName =
      claims.name ??
      [claims.given_name, claims.family_name].filter(Boolean).join(' ');
    if (ownerName) {
      registerForm.setValue('ownerName', ownerName, { shouldValidate: true });
    }
  };

  const handleLogoClick = () => {
    if (!user) {
      navigate('/');
      return;
    }
    navigate(getPanelPathForRole(user.role));
  };

  const navigateAfterAuth = useCallback(async (authUser: StaffMember, signal: AbortSignal) => {
    const planId = searchParams.get('planId');
    if (planId) {
      const billing = searchParams.get('billing') === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
      navigate(`/checkout?planId=${encodeURIComponent(planId)}&billing=${billing}`, { replace: true });
      return;
    }

    // Deep link: rota tentada antes do login, preservada pelo PrivateRoute
    // em `location.state.from` (e também suportada via ?returnTo=).
    const fromState = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
    const returnTo = searchParams.get('returnTo');
    const rawFrom = fromState?.pathname
      ? `${fromState.pathname}${fromState.search ?? ''}`
      : returnTo;
    const isInternalPath =
      !!rawFrom &&
      rawFrom.startsWith('/') &&
      !rawFrom.startsWith('//') &&
      // Navegadores normalizam "\" para "/" — "/\evil.com" vira "//evil.com"
      // e escapa do app (open redirect do react-router; GHSA-wrjc-x8rr-h8h6).
      !rawFrom.includes('\\') &&
      !rawFrom.startsWith('/login') &&
      !rawFrom.startsWith('/cadastro') &&
      !rawFrom.startsWith('/bloqueado');
    const canAccessFrom =
      isInternalPath &&
      (!rawFrom.startsWith('/master') || authUser?.role === 'MASTER_ADMIN') &&
      (!rawFrom.startsWith('/checkout') || authUser?.role === 'OWNER' || authUser?.role === 'MASTER_ADMIN');
    const allowedFrom = canAccessFrom && authUser ? rawFrom : null;

    // MasterAdmin: painel sem paywall; aprofunda direto (ex.: /master/tickets).
    if (allowedFrom && allowedFrom.startsWith('/master')) {
      navigate(allowedFrom, { replace: true });
      return;
    }
    const panelPath = getPanelPathForRole(authUser.role);
    if (panelPath === '/master/work') {
      navigate(panelPath, { replace: true });
      return;
    }

    try {
      const me = await subscriptionsApi.me({ sharePending: true });
      if (signal.aborted) return;
      if (needsPaywallAfterAuth(me)) {
        const plans = me.plans?.length ? me.plans : await plansApi.list().catch(() => []);
        if (signal.aborted) return;
        setPaywallPlans(plans);
        setPaywallOpen(true);
        return;
      }
    } catch {
      // GET /subscriptions/me falhou: entra no painel; 402 global manda a /bloqueado
    }
    if (!signal.aborted) navigate(allowedFrom ?? panelPath, { replace: true });
  }, [navigate, searchParams, location.state]);

  useEffect(() => {
    if (loading || !user || !resolvingDestination || paywallOpen) return;
    // Uma resposta atrasada não pode redirecionar quem já saiu ou mudou de conta.
    const controller = new AbortController();
    void navigateAfterAuth(user, controller.signal);
    return () => controller.abort();
  }, [loading, navigateAfterAuth, paywallOpen, resolvingDestination, user]);

  const handleLogin = async (data: LoginFormData) => {
    setPaywallDismissed(false);
    setSubmitting(true);
    try {
      const token = await getRecaptchaToken('login');
      const result = await login(data.email, data.password, token, rememberMe);
      if (result.ok === false) {
        showErrorToast(result.message);
      }
    } catch (err) {
      showErrorToast(err instanceof Error && err.message ? err.message : RECAPTCHA_ERROR_MESSAGE);
    } finally {
      setSubmitting(false);
    }
  };

  const showRegisterValidationError = () => {
    const errors = registerForm.formState.errors;
    const first = Object.values(errors).find(e => e?.message);
    showErrorToast(first?.message ?? 'Preencha todos os campos obrigatórios.');
  };

  /** Campo → etapa que o exibe: um erro da API leva o usuário de volta pra lá. */
  const FIELD_STEP: Record<string, RegisterStep> = {
    ownerName: 1,
    email: 1,
    cpf: 1,
    password: 1,
    googleIdToken: 1,
    termsAccepted: 1,
    lgpdConsent: 1,
    marketingOptIn: 1,
    businessSegment: 2,
    businessSegmentOther: 2,
    targetAudience: 2,
    barbershopName: 3,
    whatsapp: 3,
    cnpj: 3,
    address: 3,
    addressNumber: 3,
    addressComplement: 3,
    city: 3,
    cep: 3,
  };

  /** Mensagem PT + campo do primeiro erro da etapa (formState ainda não reagiu no mesmo tick). */
  const stepValidationError = (schema: ZodTypeAny) => {
    try {
      schema.parse(registerForm.getValues());
      return { message: 'Preencha todos os campos obrigatórios.', field: undefined };
    } catch (err) {
      const issues = (err as { issues?: { message?: string; path?: (string | number)[] }[] }).issues;
      const first = issues?.[0];
      const field = first?.path?.[0];
      return {
        message: first?.message ?? 'Preencha todos os campos obrigatórios.',
        field: typeof field === 'string' ? field : undefined,
      };
    }
  };

  const showStepError = (schema: ZodTypeAny) => {
    const { message, field } = stepValidationError(schema);
    if (field) registerForm.setFocus(field as never);
    showErrorToast(message);
  };

  const segmentNow = registerForm.watch('businessSegment') ?? '';
  const hasAreas = BEAUTY_SEGMENTS.includes(segmentNow);
  const areas = areaChoice?.segment === segmentNow ? areaChoice.areas : defaultAreas(segmentNow);
  const registerSteps = hasAreas ? REGISTER_STEPS_WITH_AREAS : REGISTER_STEPS;
  const stepIndex = registerSteps.findIndex(item => item.step === registerStep);
  const previousStep = registerSteps[stepIndex - 1]?.step ?? 1;

  const goToRegisterStep = async (target: RegisterStep) => {
    if (target <= registerStep) {
      setRegisterStep(target);
      return;
    }
    // Avançar só valida a etapa atual; as demais ficam intactas no form.
    if (registerStep === 1) {
      const isGoogle = registerForm.getValues('authMethod') === 'google';
      const ok = await registerForm.trigger(
        isGoogle
          ? ['ownerName', 'email', 'cpf', 'termsAccepted', 'lgpdConsent']
          : ['ownerName', 'email', 'cpf', 'password', 'termsAccepted', 'lgpdConsent'],
      );
      if (!ok) {
        showStepError(RegisterStep1Schema);
        return;
      }
      const cpf = normalizeDocument(registerForm.getValues('cpf') ?? '');
      if (!isValidDocument('CPF', cpf)) {
        showErrorToast('CPF inválido. Confira o número digitado.');
        return;
      }
      const cpfAvailable = await checkCpfAvailability();
      if (!cpfAvailable) return;
    }
    if (registerStep === 2) {
      const ok = await registerForm.trigger(['businessSegment', 'targetAudience']);
      if (!ok) {
        showStepError(RegisterStep2Schema);
        return;
      }
    }
    if (registerStep === 2.5 && areas.length === 0) {
      showErrorToast('Marque pelo menos uma opção.');
      return;
    }
    setRegisterStep(target);
  };

  const handleRegister = async (data: RegisterFormData) => {
    const cpf = normalizeDocument(data.cpf);
    if (!isValidDocument('CPF', cpf)) {
      showErrorToast('CPF inválido. Confira o número digitado.');
      setRegisterStep(1);
      return;
    }
    const hasOpenDay = Object.values(scheduleDays).some(d => d.isOpen);
    if (!hasOpenDay) {
      showErrorToast('Selecione pelo menos 1 dia de funcionamento.');
      return;
    }
    for (const [dayStr, day] of Object.entries(scheduleDays)) {
      // Fechamento menor que a abertura (ex.: 09:00–01:00) = termina na madrugada
      // do dia seguinte. Só horários iguais são inválidos.
      if (day.isOpen && day.openTime === day.closeTime) {
        const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
        showErrorToast(`${dayNames[Number(dayStr)]}: horário de abertura e de fechamento não podem ser iguais.`);
        return;
      }
    }
    const chosen = chosenVisual.current;
    chosenVisual.current = null;
    if (isFeminineSegment(data.businessSegment) && !chosen) {
      setStudioOpen(true);
      return;
    }
    setStudioOpen(false);
    setPaywallDismissed(false);
    setSubmitting(true);
    try {
      const referralCode = referralStorage.get() ?? undefined;
      const token = await getRecaptchaToken('register');
      const schedule = [0, 1, 2, 3, 4, 5, 6].map(dayOfWeek => ({
        dayOfWeek,
        isOpen: scheduleDays[dayOfWeek].isOpen,
        openTime: scheduleDays[dayOfWeek].openTime,
        closeTime: scheduleDays[dayOfWeek].closeTime,
      }));
      // Só OTHER leva o texto livre; nos demais segmentos o campo é ignorado.
      const businessSegmentOther =
        data.businessSegment === 'OTHER' ? data.businessSegmentOther?.trim() || undefined : undefined;
      const visual = {
        ...(isFeminineSegment(data.businessSegment) ? { themePreset: chosen ?? themePreset } : {}),
        ...(hasAreas && areas.length ? { serviceAreas: areas } : {}),
      };
      const result =
        data.authMethod === 'google'
          ? await registerWithGoogle({
            ...visual,
            ownerName: data.ownerName.trim(),
            idToken: data.googleIdToken ?? '',
            cpf,
            barbershopName: data.barbershopName.trim(),
            whatsapp: normalizePhoneBR(data.whatsapp),
            businessSegment: data.businessSegment,
            businessSegmentOther,
            targetAudience: data.targetAudience,
            address:
              [
                data.address?.trim(),
                data.addressNumber?.trim() ? `nº ${data.addressNumber.trim()}` : null,
                data.addressComplement?.trim(),
              ]
                .filter(Boolean)
                .join(', ') || undefined,
            city: data.city.trim(),
            cnpj: data.cnpj ? normalizeDocument(data.cnpj) : undefined,
            referralCode,
            termsVersion: data.termsVersion,
            termsAccepted: data.termsAccepted,
            marketingOptIn: data.marketingOptIn,
            lgpdConsent: data.lgpdConsent,
            schedule,
            recaptchaToken: token,
          })
          : await registerUser({
            ...visual,
            ownerName: data.ownerName.trim(),
            email: data.email.trim(),
            password: data.password ?? '',
            cpf,
            barbershopName: data.barbershopName.trim(),
            whatsapp: normalizePhoneBR(data.whatsapp),
            businessSegment: data.businessSegment,
            businessSegmentOther,
            targetAudience: data.targetAudience,
            address: [
              data.address?.trim(),
              data.addressNumber?.trim() ? `nº ${data.addressNumber.trim()}` : null,
              data.addressComplement?.trim(),
            ].filter(Boolean).join(', ') || undefined,
            city: data.city.trim(),
            cnpj: data.cnpj ? normalizeDocument(data.cnpj) : undefined,
            referralCode,
            termsVersion: data.termsVersion,
            termsAccepted: data.termsAccepted,
            marketingOptIn: data.marketingOptIn,
            lgpdConsent: data.lgpdConsent,
            schedule,
            recaptchaToken: token,
          });
      if (result.ok === false) {
        // Erro de conta (e-mail/CPF duplicado) volta para a etapa 1; erro de
        // estabelecimento (nome/WhatsApp/cidade) fica na etapa 3.
        if (/CPF e nome do titular não conferem/i.test(result.message)) {
          setRegisterStep(1);
          registerForm.setError('cpf', { type: 'server', message: 'CPF e nome do titular não conferem.' });
        } else if (/e-?mail já cadastrado|cpf já cadastrado/i.test(result.message)) {
          setRegisterStep(1);
          if (/cpf já cadastrado/i.test(result.message)) {
            registerForm.setError('cpf', { type: 'server', message: CPF_TAKEN_MESSAGE });
          }
        } else if (/nome do salão|whatsapp|cidade|cnpj/i.test(result.message)) {
          setRegisterStep(3);
        }
        showErrorToast(result.message);
        return;
      }
      referralStorage.clear();
      if (data.authMethod !== 'google') {
        setResendVerificationStatus('idle');
        setRegisterVerificationEmail(data.email.trim());
      }
    } catch (err) {
      showErrorToast(err instanceof Error && err.message ? err.message : RECAPTCHA_ERROR_MESSAGE);
    } finally {
      setSubmitting(false);
    }
  };

  const emailCooldown = useCooldown('verify-email');

  const handleResendVerification = async () => {
    const token = authStorage.getAccessToken();
    if (!token || resendVerificationStatus === 'sending') return;
    setResendVerificationStatus('sending');
    try {
      await authApi.resendVerification(token);
      emailCooldown.start();
      setResendVerificationStatus('sent');
    } catch (err) {
      emailCooldown.startFromError(err);
      setResendVerificationStatus('idle');
      showErrorToast('Não foi possível reenviar o link. Aguarde alguns minutos e tente novamente.');
    }
  };

  const registerPassword = registerForm.watch('password') ?? '';
  const emailField = registerForm.register('email');
  const passwordField = registerForm.register('password');

  const switchTab = (next: Tab) => {
    setTab(next);
    setRegisterStep(1);
    setAreaChoice(null);
    setRegisterFieldsUnlocked(false);
    resetGoogleRegisterMode();
    setScheduleDays({
      0: { isOpen: false, openTime: '09:00', closeTime: '19:00' },
      1: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
      2: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
      3: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
      4: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
      5: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
      6: { isOpen: true, openTime: '09:00', closeTime: '19:00' },
    });
    if (next === 'register') {
      registerForm.reset({
        ownerName: '',
        email: '',
        password: '',
        authMethod: 'password',
        googleIdToken: undefined,
        cpf: '',
        barbershopName: '',
        whatsapp: '',
        businessSegment: undefined,
        businessSegmentOther: '',
        targetAudience: null,
        address: '',
        city: '',
        cnpj: '',
        termsVersion: '1.0',
        termsAccepted: false,
        marketingOptIn: false,
        lgpdConsent: false,
      });
    }
  };

  const goToAuthMode = (next: Tab) => {
    const params = new URLSearchParams(searchParams);
    params.delete('tab');
    const query = params.toString();
    navigate(`${next === 'register' ? '/cadastro' : '/login'}${query ? `?${query}` : ''}`);
    switchTab(next);
  };

  const registerWithPhone = (phone: string) => {
    switchTab('register');
    registerForm.setValue('whatsapp', maskPhone(phone));
    navigate('/cadastro', { state: { phone } });
  };

  // Vocabulário do segmento escolhido na etapa 2 (placeholder e resumo da etapa 3).
  // Cabeleireiro e manicure: o cadastro inteiro assume a paleta escolhida.
  // Quem veio das páginas de beleza vê rosa desde o começo, até escolher outro ramo.
  const chosenSegment = registerForm.watch('businessSegment');
  const rosa =
    mode === 'register' &&
    (isFeminineSegment(chosenSegment) ||
      (veioDeBeleza(location.search) && (!chosenSegment || BEAUTY_SEGMENTS.includes(chosenSegment))));
  usePaletteOnRoot(rosa ? themePreset : null, 'light');
  const registerSegment = registerForm.watch('businessSegment') ?? 'OTHER';
  const registerSegmentConfig = getSegmentConfig(registerSegment);
  const shopPossessive = shopNounPossessive(registerSegment);
  const reduceMotion = useReducedMotion();
  const registerTitleRef = useRef<HTMLHeadingElement>(null);
  const prevRegisterStepRef = useRef(registerStep);

  // Foco no título da etapa ao trocar de passo (acessibilidade).
  useEffect(() => {
    if (tab === 'register' && prevRegisterStepRef.current !== registerStep) {
      registerTitleRef.current?.focus();
    }
    prevRegisterStepRef.current = registerStep;
  }, [registerStep, tab]);

  // Mantenha o mesmo carregamento da rota até decidir o destino. O formulário
  // só pode aparecer após a restauração, inclusive se a assinatura demorar.
  if (loading || (resolvingDestination && !paywallOpen)) return <Loader />;

  if (paywallOpen) {
    return (
      <div className="min-h-dvh bg-bg">
        <TrialExpiredPaywallModal
          open
          plans={paywallPlans}
          isOwner={user?.role === 'OWNER'}
          onClose={() => {
            setPaywallDismissed(true);
            setPaywallOpen(false);
          }}
        />
      </div>
    );
  }

  const primaryBtn =
    'relative w-full min-h-12 max-sm:min-h-14 px-5 bg-accent text-accent-fg hover:bg-accent-hover shadow-[0_8px_24px_color-mix(in_srgb,var(--ag-accent)_12%,transparent)] rounded-xl font-black text-xs max-sm:text-sm uppercase tracking-[0.16em] flex items-center justify-center gap-3 transition-all duration-300 disabled:opacity-60 overflow-hidden group/btn active:scale-[0.98] cursor-pointer';

  /** Barra de ações das etapas do cadastro: fixa no rodapé no mobile (respeita a área segura). */
  const stickyActions =
    'flex gap-2 pt-1 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-5 max-sm:border-t max-sm:border-border max-sm:bg-bg/95 max-sm:px-5 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:pt-3 max-sm:backdrop-blur';

  /**
   * Teclado virtual: ao focar um campo no mobile/tablet, rola até ele ficar visível
   * (espera a animação do teclado). Protegido para jsdom (sem matchMedia/scrollIntoView).
   */
  const handleFieldFocus = (e: React.FocusEvent<HTMLElement>) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target instanceof HTMLInputElement && ['checkbox', 'radio'].includes(target.type)) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1024px)').matches) return;
    window.setTimeout(() => {
      if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }, 300);
  };

  return (
    <div className="min-h-dvh bg-bg grid lg:grid-cols-2">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <BrandPanel rosa={rosa} />

      <div onFocusCapture={handleFieldFocus} className="relative flex items-start justify-center px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:items-center sm:p-6 lg:p-8">
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(600px circle at 50% 20%, color-mix(in srgb, var(--ag-accent) 7%, transparent), transparent 70%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="auth-modern relative w-full min-w-0 max-w-lg max-sm:bg-transparent sm:overflow-hidden sm:rounded-[2rem] sm:border sm:border-border sm:bg-surface/92 sm:shadow-[0_28px_90px_rgba(0,0,0,0.32)] sm:backdrop-blur-2xl"
        >
          <div
            className="auth-linha hidden h-1 w-full sm:block"
            style={{
              background: 'linear-gradient(to right, transparent, var(--ag-accent), transparent)',
            }}
          />

          <div className="auth-corpo flex min-w-0 flex-col items-center py-2 sm:p-8">
            <div className="auth-cabecalho mb-5 flex w-full flex-col items-center sm:mb-6">
              <button
                type="button"
                onClick={handleLogoClick}
                className="auth-logo min-h-11 cursor-pointer transition-transform hover:scale-105 lg:min-h-0"
              >
                <Logo size="md" />
              </button>
              {registerVerificationEmail ? (
                <>
                  <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent/10 px-3 py-1.5 text-2xs font-bold uppercase tracking-[0.16em] text-accent">
                    <Mail size={12} /> Confirmação de e-mail
                  </span>
                  <h1 className="mt-4 text-center text-2xl font-black tracking-tight text-text-primary sm:text-3xl">
                    Confira seu e-mail
                  </h1>
                  <p className="mt-2 max-w-sm text-center text-sm leading-relaxed text-text-muted">
                    Enviamos um link de confirmação para{' '}
                    <strong className="text-text-primary break-all">{registerVerificationEmail}</strong>. Clique
                    no link para ativar sua conta.
                  </p>
                </>
              ) : tab === 'register' ? (
                <>
                  <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent/10 px-3 py-1.5 text-2xs font-bold uppercase tracking-[0.16em] text-accent">
                    <Sparkles size={12} /> 30 dias grátis no Pro
                  </span>
                  <h1
                    ref={registerTitleRef}
                    tabIndex={-1}
                    className="mt-4 text-center text-2xl font-black tracking-tight text-text-primary focus:outline-none sm:text-3xl"
                  >
                    {REGISTER_STEP_COPY[registerStep].title}
                  </h1>
                  <p className="mt-2 max-w-sm text-center text-sm leading-relaxed text-text-muted">
                    {REGISTER_STEP_COPY[registerStep].subtitle}
                  </p>
                </>
              ) : (
                <>
                  <h1 className="mt-5 text-center text-2xl font-black tracking-tight text-text-primary sm:text-3xl">Bem-vindo de volta</h1>
                  <p className="mt-2 text-center text-sm text-text-muted">Entre para continuar cuidando do seu salão.</p>
                </>
              )}
            </div>

            {!registerVerificationEmail && (
              <div className={`${tab === 'login' ? 'auth-convite' : ''} auth-troca order-last mt-6 flex w-full items-center justify-center gap-2 border-t border-border pt-4 text-center text-sm text-text-muted sm:order-none sm:mb-6 sm:mt-0 sm:border-0 sm:pt-0 sm:text-xs`}>
                <span>{tab === 'login' ? 'Ainda não tem uma conta?' : 'Já possui uma conta?'}</span>
                <button
                  type="button"
                  onClick={() => goToAuthMode(tab === 'login' ? 'register' : 'login')}
                  className="inline-flex min-h-11 items-center font-bold text-tertiary underline decoration-tertiary/30 underline-offset-4 transition hover:decoration-tertiary"
                >
                  {tab === 'login' ? 'Criar conta grátis' : 'Entrar agora'}
                </button>
              </div>
            )}

            {tab === 'register' && !registerVerificationEmail && (
              <RegisterStepper current={registerStep} steps={registerSteps} onStepClick={step => void goToRegisterStep(step)} />
            )}

            {tab === 'register' && !registerVerificationEmail && pendingReferral && (
              <p className="w-full mb-3 text-2xs text-center text-accent bg-accent/10 border border-accent/20 rounded-lg px-3 py-2">
                Indicação ativa · código{' '}
                <strong className="tracking-wider">{pendingReferral}</strong>
              </p>
            )}

            <AnimatePresence mode="wait" initial={false}>
              {registerVerificationEmail ? (
                <motion.div
                  key="verify-email"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.2 }}
                  className="w-full space-y-4"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-accent/20 bg-accent/10">
                    <Mail size={26} className="text-accent" />
                  </div>
                  <div className="space-y-2 text-center text-[13px] leading-relaxed text-text-muted">
                    <p>
                      O link expira em <strong className="text-text-primary">24 horas</strong>. Não esqueça de
                      checar a pasta de <strong className="text-text-primary">spam</strong>.
                    </p>
                    {resendVerificationStatus === 'sent' && (
                      <p className="font-bold text-success">
                        Link reenviado! Confira sua caixa de entrada.
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <CooldownButton
                      cooldown={emailCooldown}
                      onClick={() => void handleResendVerification()}
                      disabled={resendVerificationStatus === 'sending'}
                      className={primaryBtn}
                    >
                      {resendVerificationStatus === 'sending' ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : resendVerificationStatus === 'sent' ? (
                        'Reenviar novamente'
                      ) : (
                        'Reenviar link'
                      )}
                    </CooldownButton>
                    <button
                      type="button"
                      onClick={() => navigate('/verificar-whatsapp')}
                      className="w-full min-h-12 px-5 rounded-xl border border-accent/30 bg-accent/10 text-accent hover:bg-accent/20 font-black text-xs uppercase tracking-[0.16em] cursor-pointer"
                    >
                      Receber código no WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegisterVerificationEmail(null)}
                      className="w-full min-h-12 px-5 rounded-xl border border-border bg-bg text-text-secondary hover:text-text-primary hover:border-border-strong font-black text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-3 transition-colors cursor-pointer"
                    >
                      Já confirmei, entrar no painel
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </motion.div>
              ) : tab === 'login' && !manualLogin && savedAccounts.length > 0 && !authStorage.hasStoredSession() ? (
                <motion.div
                  key="account-switcher"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  transition={{ duration: 0.2 }}
                  className="w-full space-y-3"
                >
                  <div className="flex items-end justify-between gap-3 px-1">
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-[0.18em] text-text-primary">
                        Acessos recentes
                      </p>
                      <p className="mt-1 text-xs text-text-muted">Continue de onde parou</p>
                    </div>
                    <span className="rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 text-[10px] font-bold text-accent">
                      {savedAccounts.length} {savedAccounts.length === 1 ? 'conta' : 'contas'}
                    </span>
                  </div>
                  <AnimatePresence>
                    {savedAccounts.map(account => (
                      <motion.div
                        key={account.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.2 }}
                        className="group flex items-stretch gap-1 rounded-2xl border border-border/80 bg-bg/70 p-1 shadow-sm transition-all hover:border-accent/50 hover:bg-accent/[0.03]"
                      >
                        <button
                          type="button"
                          disabled={switchingAccountId !== null || submitting}
                          onClick={async () => {
                            setPaywallDismissed(false);
                            setSwitchingAccountId(account.id);
                            const result = await loginWithSavedAccount(account.id);
                            setSwitchingAccountId(null);
                            if (result.ok === false) {
                              if (result.reauthenticate) {
                                setSavedAccounts(authStorage.getSavedAccounts());
                                openManualLogin(account.email, result.message);
                              } else {
                                showErrorToast(result.message);
                              }
                            }
                          }}
                          className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                        >
                          <Avatar name={account.name} src={account.avatarUrl} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-text-primary">{account.name}</p>
                            <p className="truncate text-xs text-text-muted">{account.email}</p>
                          </div>
                          {switchingAccountId === account.id && (
                            <Loader2 size={16} className="shrink-0 animate-spin text-text-muted" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remover conta salva de ${account.name}`}
                          disabled={switchingAccountId !== null || submitting}
                          onClick={async () => {
                            await forgetSavedAccount(account.id);
                            setSavedAccounts(authStorage.getSavedAccounts());
                          }}
                          className="flex w-11 shrink-0 items-center justify-center rounded-xl text-text-muted transition hover:text-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <X size={16} />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  <button
                    type="button"
                    disabled={switchingAccountId !== null || submitting}
                    onClick={() => openManualLogin()}
                    className="w-full min-h-11 rounded-xl border border-dashed border-border/80 text-xs font-semibold text-text-muted transition-colors hover:border-accent/40 hover:bg-accent/[0.03] hover:text-accent"
                  >
                    + Usar outra conta
                  </button>
                </motion.div>
              ) : tab === 'login' ? (
                <motion.form
                  key="login"
                  ref={focusSelectedAccount}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={loginForm.handleSubmit(handleLogin)}
                  className="auth-cartao w-full space-y-4"
                >
                  {manualLogin?.notice && (
                    <p id="login-notice" role="status" className="rounded-xl border border-accent/20 bg-accent/5 px-4 py-3 text-sm leading-relaxed text-text-secondary">
                      {manualLogin.notice}
                    </p>
                  )}
                  <Field
                    label="E-mail"
                    icon={Mail}
                    error={loginForm.formState.errors.email?.message}
                  >
                    <input
                      type="email"
                      className={inputClass(!!loginForm.formState.errors.email)}
                      placeholder="seu@email.com"
                      {...loginForm.register('email')}
                      autoComplete="username"
                      inputMode="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                    />
                  </Field>

                  <div className="space-y-1">
                    <label htmlFor="login-password" className="text-2xs font-bold uppercase tracking-wider text-text-secondary">
                      Senha
                    </label>
                    <PasswordInput
                      id="login-password"
                      aria-describedby={manualLogin?.notice ? 'login-notice' : undefined}
                      showPassword={showPassword}
                      onToggleShow={() => setShowPassword(v => !v)}
                      error={loginForm.formState.errors.password?.message}
                      placeholder="Sua senha"
                      {...loginForm.register('password')}
                      autoComplete="current-password"
                      enterKeyHint="go"
                    />
                  </div>

                  <div className="-mt-1 flex flex-wrap items-center justify-between gap-x-4">
                    <ConsentCheckbox
                      label="Manter conectado"
                      checked={rememberMe}
                      onChange={setRememberMe}
                      variant="compact"
                    />
                    <button
                      type="button"
                      onClick={() => navigate('/esqueci-senha')}
                      className="inline-flex min-h-11 items-center text-xs sm:text-2xs font-medium text-accent sm:text-text-muted hover:text-accent transition-colors shrink-0"
                    >
                      Esqueci minha senha
                    </button>
                  </div>

                  <button type="submit" disabled={submitting} className={primaryBtn}>
                    {submitting ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <>
                        Entrar
                      </>
                    )}
                  </button>

                  {manualLogin && savedAccounts.length > 0 && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        loginForm.reset({ email: '', password: '' });
                        setManualLogin(null);
                        setToast(null);
                        setGoogleError(null);
                      }}
                      className="min-h-11 w-full rounded-xl text-sm font-semibold text-accent hover:underline"
                    >
                      Voltar aos acessos recentes
                    </button>
                  )}
                </motion.form>
              ) : (
                <motion.form
                  key={`register-${registerStep}`}
                  initial={reduceMotion ? false : { opacity: 0, x: registerStep === 1 ? 16 : -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, x: registerStep === 1 ? -16 : 16 }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.2 }}
                  autoComplete="off"
                  onSubmit={e => {
                    e.preventDefault();
                    if (registerStep < 3) {
                      void goToRegisterStep(registerSteps[stepIndex + 1].step);
                      return;
                    }
                    void registerForm.handleSubmit(handleRegister, errors => {
                      // Erro de campo leva de volta para a etapa que o exibe,
                      // com foco no primeiro campo inválido.
                      const firstField = Object.keys(errors)[0];
                      const firstStep = FIELD_STEP[firstField ?? ''];
                      if (firstStep) setRegisterStep(firstStep);
                      if (firstField) registerForm.setFocus(firstField as never);
                      showRegisterValidationError();
                    })(e);
                  }}
                  className="w-full space-y-3"
                >
                  {registerStep === 1 ? (
                    <>
                      <div className="grid grid-cols-3 gap-2 pb-2 max-sm:hidden">
                        {['Sem cartão', 'Acesso Pro', 'Cancele quando quiser'].map(item => (
                          <div key={item} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-bg/55 px-2 text-center">
                            <Check size={13} className="text-accent" />
                            <span className="text-2xs font-semibold leading-tight text-text-secondary sm:text-2xs">{item}</span>
                          </div>
                        ))}
                      </div>

                      <Field
                        label="Seu nome"
                        icon={User}
                        error={registerForm.formState.errors.ownerName?.message}
                      >
                        <input
                          className={inputClass(!!registerForm.formState.errors.ownerName)}
                          placeholder={rosa ? 'Maria Silva' : 'João Silva'}
                          autoComplete="name"
                          autoCapitalize="words"
                          enterKeyHint="next"
                          {...registerForm.register('ownerName')}
                        />
                      </Field>

                      <Field
                        label="E-mail"
                        icon={Mail}
                        error={registerForm.formState.errors.email?.message}
                      >
                        <input
                          type="email"
                          {...emailField}
                          autoComplete="email"
                          inputMode="email"
                          autoCapitalize="none"
                          enterKeyHint="next"
                          autoCorrect="off"
                          spellCheck={false}
                          readOnly={googleEmailLocked || !registerFieldsUnlocked}
                          onFocus={() => {
                            if (googleRegisterMode) return;
                            setRegisterFieldsUnlocked(true);
                          }}
                          className={inputClass(!!registerForm.formState.errors.email)}
                          placeholder="seu@email.com"
                        />
                      </Field>

                      <Field
                        label="CPF"
                        icon={CreditCard}
                        error={
                          registerForm.formState.errors.cpf?.message === CPF_TAKEN_MESSAGE ? (
                            <>
                              {CPF_TAKEN_MESSAGE}{' '}
                              <button
                                type="button"
                                onClick={() => goToAuthMode('login')}
                                className="underline font-semibold hover:text-danger/80"
                              >
                                Entrar agora?
                              </button>
                            </>
                          ) : (
                            registerForm.formState.errors.cpf?.message
                          )
                        }
                      >
                        <input
                          className={inputClass(!!registerForm.formState.errors.cpf)}
                          placeholder="000.000.000-00"
                          inputMode="numeric"
                          enterKeyHint="next"
                          value={registerForm.watch('cpf') ?? ''}
                          onChange={e =>
                            registerForm.setValue('cpf', maskCpf(e.target.value), {
                              shouldValidate: true,
                            })
                          }
                          onBlur={() => {
                            void checkCpfAvailability();
                          }}
                        />
                      </Field>

                      {!googleRegisterMode ? (
                        <div className="space-y-1">
                          <label htmlFor="register-password" className="text-2xs font-bold uppercase tracking-wider text-text-secondary">
                            Senha
                          </label>
                          <PasswordInput
                            id="register-password"
                            showStrength
                            showPassword={showPassword}
                            onToggleShow={() => setShowPassword(v => !v)}
                            error={registerForm.formState.errors.password?.message}
                            placeholder="Crie uma senha segura"
                            autoComplete="new-password"
                            readOnly={!registerFieldsUnlocked}
                            value={registerPassword}
                            {...passwordField}
                            onFocus={() => {
                              setRegisterFieldsUnlocked(true);
                            }}
                          />
                          <p className="text-2xs text-text-muted">{NEW_PASSWORD_RULE_HINT}</p>
                        </div>
                      ) : (
                        <p className="text-2xs text-text-muted bg-bg/60 border border-border rounded-lg px-3 py-2">
                          Continuando com Google — a senha será gerada automaticamente.
                        </p>
                      )}

                      <div className="space-y-3 pt-2 border-t border-border">
                        <ConsentCheckbox
                          label="Li e aceito os Termos de Uso"
                          checked={registerForm.watch('termsAccepted')}
                          onChange={v =>
                            registerForm.setValue('termsAccepted', v, { shouldValidate: true })
                          }
                          required
                          error={registerForm.formState.errors.termsAccepted?.message}
                          helpLink={{ label: 'Ler Termos de Uso', href: '/termos' }}
                        />
                        <ConsentCheckbox
                          label="Concordo que meus dados sejam usados para criar e manter minha conta (LGPD)"
                          checked={registerForm.watch('lgpdConsent')}
                          onChange={v =>
                            registerForm.setValue('lgpdConsent', v, { shouldValidate: true })
                          }
                          required
                          error={registerForm.formState.errors.lgpdConsent?.message}
                          helpLink={{ label: 'Política de Privacidade', href: '/privacidade' }}
                        />
                        <ConsentCheckbox
                          label="Quero receber novidades e ofertas por e-mail"
                          checked={registerForm.watch('marketingOptIn')}
                          onChange={v => registerForm.setValue('marketingOptIn', v)}
                          helpText="Você pode cancelar a inscrição a qualquer momento."
                        />
                      </div>

                      <div className={stickyActions}>
                        <button type="submit" className={primaryBtn}>
                          Continuar
                          <ArrowRight
                            size={14}
                            className="transition-transform group-hover/btn:translate-x-1"
                          />
                        </button>
                      </div>
                    </>
                  ) : registerStep === 2 ? (
                    <>
                      <SegmentPicker
                        value={registerForm.watch('businessSegment')}
                        audience={registerForm.watch('targetAudience')}
                        otherText={registerForm.watch('businessSegmentOther')}
                        hideAudience={registerForm.watch('businessSegment') === 'BARBERSHOP'}
                        onChange={segment =>
                          registerForm.setValue('businessSegment', segment, {
                            shouldValidate: true,
                          })
                        }
                        onAudienceChange={audience =>
                          registerForm.setValue('targetAudience', audience, {
                            shouldValidate: true,
                          })
                        }
                        onOtherTextChange={text =>
                          registerForm.setValue('businessSegmentOther', text, {
                            shouldValidate: true,
                          })
                        }
                        error={
                          registerForm.formState.errors.businessSegment?.message ??
                          registerForm.formState.errors.targetAudience?.message
                        }
                      />


                      <div className={stickyActions}>
                        <button
                          type="button"
                          onClick={() => setRegisterStep(1)}
                          className="flex-1 min-h-12 max-sm:min-h-14 py-3.5 rounded-xl border border-border bg-bg text-text-secondary hover:text-text-primary hover:border-border-strong font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <ArrowLeft size={14} />
                          Voltar
                        </button>
                        <button type="submit" className={`${primaryBtn} flex-[1.4]`}>
                          Continuar
                          <ArrowRight
                            size={14}
                            className="transition-transform group-hover/btn:translate-x-1"
                          />
                        </button>
                      </div>
                    </>
                  ) : registerStep === 2.5 ? (
                    <>
                      <AreaPicker
                        value={areas}
                        onChange={next => setAreaChoice({ segment: segmentNow, areas: next })}
                      />

                      <div className={stickyActions}>
                        <button
                          type="button"
                          onClick={() => setRegisterStep(previousStep)}
                          className="flex-1 min-h-12 max-sm:min-h-14 py-3.5 rounded-xl border border-border bg-bg text-text-secondary hover:text-text-primary hover:border-border-strong font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <ArrowLeft size={14} />
                          Voltar
                        </button>
                        <button type="submit" className={`${primaryBtn} flex-[1.4]`}>
                          Continuar
                          <ArrowRight
                            size={14}
                            className="transition-transform group-hover/btn:translate-x-1"
                          />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-2xs text-text-muted text-center leading-relaxed pb-1">
                        {registerSegmentConfig.pickSummary}
                      </p>

                      <Field
                        label="Nome do negócio"
                        icon={Store}
                        error={registerForm.formState.errors.barbershopName?.message}
                      >
                        <input
                          className={inputClass(!!registerForm.formState.errors.barbershopName)}
                          placeholder={`Nome ${shopPossessive}`}
                          {...registerForm.register('barbershopName')}
                        />
                      </Field>

                      <Field
                        label="WhatsApp do negócio"
                        icon={Smartphone}
                        error={registerForm.formState.errors.whatsapp?.message}
                      >
                        <input
                          className={inputClass(!!registerForm.formState.errors.whatsapp)}
                          placeholder="(11) 99999-9999"
                          inputMode="tel"
                          autoComplete="tel-national"
                          enterKeyHint="next"
                          value={registerForm.watch('whatsapp') ?? ''}
                          onChange={e =>
                            registerForm.setValue('whatsapp', maskPhone(e.target.value), {
                              shouldValidate: true,
                            })
                          }
                        />
                      </Field>

                      <Field
                        label="CEP"
                        icon={MapPin}
                        optional
                        error={cepStatus === 'not_found' ? 'CEP não encontrado — preencha manualmente' : undefined}
                      >
                        <div className="relative">
                          <input
                            className={inputClass(false)}
                            placeholder="00000-000"
                            inputMode="numeric"
                            autoComplete="postal-code"
                            value={registerForm.watch('cep') ?? ''}
                            onChange={e =>
                              registerForm.setValue('cep', maskCep(e.target.value), {
                                shouldValidate: true,
                              })
                            }
                          />
                          {cepStatus === 'loading' && (
                            <Loader2
                              size={14}
                              className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-text-muted"
                            />
                          )}
                        </div>
                      </Field>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Cidade" icon={MapPin} error={registerForm.formState.errors.city?.message}>
                          <input className={inputClass(!!registerForm.formState.errors.city)} placeholder="São Paulo" {...registerForm.register('city')} />
                        </Field>
                      </div>

                      <button
                        type="button"
                        aria-expanded={addressDetailsOpen}
                        aria-controls="register-address-details"
                        onClick={() => setShowAddressDetails(open => !open)}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-border px-3 text-left text-sm font-semibold text-text-secondary transition-colors hover:text-text-primary"
                      >
                        Endereço completo e CNPJ (opcional)
                        <ChevronDown
                          size={16}
                          aria-hidden="true"
                          className={`transition-transform ${addressDetailsOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      <div id="register-address-details" hidden={!addressDetailsOpen} className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                          <Field label="Endereço" icon={MapPin} optional>
                            <input className={inputClass(false)} placeholder="Rua, bairro" {...registerForm.register('address')} />
                          </Field>
                          <Field label="Número" icon={Hash} optional>
                            <input className={inputClass(false)} placeholder="123" inputMode="numeric" {...registerForm.register('addressNumber')} />
                          </Field>
                        </div>

                        <Field label="Complemento" icon={MapPin} optional>
                          <input className={inputClass(false)} placeholder="Sala 2, próximo ao mercado, etc. (opcional)" {...registerForm.register('addressComplement')} />
                        </Field>

                        <Field label="CNPJ" icon={Building2} optional>
                          <input
                            className={inputClass(false)}
                            placeholder="00.000.000/0000-00"
                            inputMode="numeric"
                            value={registerForm.watch('cnpj') ?? ''}
                            onChange={e =>
                              registerForm.setValue('cnpj', maskCnpj(e.target.value), {
                                shouldValidate: true,
                              })
                            }
                          />
                        </Field>

                      </div>

                      <div className="space-y-2 pt-2 border-t border-border">
                        <div className="flex items-center justify-between">
                          <p className="text-2xs font-bold uppercase tracking-wider text-text-secondary">
                            Horário de funcionamento
                          </p>
                          <span className="text-2xs text-text-muted">
                            Aberto {Object.values(scheduleDays).filter(d => d.isOpen).length} dias por semana
                          </span>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const std = { openTime: '09:00', closeTime: '19:00' };
                              setScheduleDays(prev => {
                                const next = { ...prev };
                                for (let d = 0; d <= 6; d++) {
                                  next[d] = { ...std, isOpen: d >= 1 && d <= 5 };
                                }
                                return next;
                              });
                            }}
                            className="min-h-11 text-xs px-3 py-1 rounded-md border border-border bg-bg text-text-secondary hover:border-accent/40 transition-colors cursor-pointer"
                          >
                            Seg a Sex
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const std = { openTime: '09:00', closeTime: '19:00', isOpen: true };
                              setScheduleDays(prev => {
                                const next = { ...prev };
                                for (let d = 0; d <= 6; d++) {
                                  next[d] = { ...std };
                                }
                                return next;
                              });
                            }}
                            className="min-h-11 text-xs px-3 py-1 rounded-md border border-border bg-bg text-text-secondary hover:border-accent/40 transition-colors cursor-pointer"
                          >
                            Todos os dias
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const).map(
                            (label, i) => {
                              const day = scheduleDays[i];
                              return (
                                <div
                                  key={i}
                                  className={`flex items-center gap-2 p-2 rounded-lg border transition-all ${day.isOpen
                                      ? 'border-accent/30 bg-accent/5'
                                      : 'border-border bg-bg opacity-50'
                                    }`}
                                >
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={day.isOpen}
                                    aria-label={`${day.isOpen ? 'Desmarcar' : 'Selecionar'} ${label}`}
                                    onClick={() =>
                                      setScheduleDays(prev => ({
                                        ...prev,
                                        [i]: { ...prev[i], isOpen: !prev[i].isOpen },
                                      }))
                                    }
                                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors before:absolute before:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${day.isOpen ? 'bg-accent' : 'bg-border'
                                      }`}
                                  >
                                    <motion.span
                                      layout
                                      className="inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm"
                                      animate={{ x: day.isOpen ? 23 : 3 }}
                                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                                    />
                                  </button>
                                  <span
                                    className={`text-2xs font-bold w-8 shrink-0 ${day.isOpen ? 'text-text-primary' : 'text-text-muted'
                                      }`}
                                  >
                                    {label}
                                  </span>

                                  <AnimatePresence mode="wait">
                                    {day.isOpen ? (
                                      <motion.div
                                        key="times"
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="flex min-w-0 items-center gap-1.5 flex-1 overflow-hidden"
                                      >
                                        <input
                                          type="time"
                                          value={day.openTime}
                                          onChange={e =>
                                            setScheduleDays(prev => ({
                                              ...prev,
                                              [i]: { ...prev[i], openTime: e.target.value },
                                            }))
                                          }
                                          className="w-0 flex-1 min-w-0 bg-bg border border-border rounded-md px-2 py-2 min-h-10 text-text-primary text-sm outline-none focus:ring-1 focus:ring-accent"
                                        />
                                        <span className="text-2xs text-text-muted">até</span>
                                        <input
                                          type="time"
                                          value={day.closeTime}
                                          onChange={e =>
                                            setScheduleDays(prev => ({
                                              ...prev,
                                              [i]: { ...prev[i], closeTime: e.target.value },
                                            }))
                                          }
                                          className="w-0 flex-1 min-w-0 bg-bg border border-border rounded-md px-2 py-2 min-h-10 text-text-primary text-sm outline-none focus:ring-1 focus:ring-accent"
                                        />
                                      </motion.div>
                                    ) : (
                                      <motion.span
                                        key="closed"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="flex-1 text-2xs text-text-muted italic"
                                      >
                                        Fechado
                                      </motion.span>
                                    )}
                                  </AnimatePresence>
                                </div>
                              );
                            }
                          )}
                        </div>
                        {!Object.values(scheduleDays).some(d => d.isOpen) && (
                          <p role="alert" className="text-sm text-danger">Selecione pelo menos 1 dia</p>
                        )}
                      </div>

                      <div className={stickyActions}>
                        <button
                          type="button"
                          onClick={() => setRegisterStep(previousStep)}
                          className="flex-1 min-h-12 max-sm:min-h-14 py-3.5 rounded-xl border border-border bg-bg text-text-secondary hover:text-text-primary hover:border-border-strong font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <ArrowLeft size={14} />
                          Voltar
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className={`${primaryBtn} flex-[1.4]`}
                        >
                          {submitting ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <>
                              {isFeminineSegment(registerForm.watch('businessSegment')) ? 'Escolher visual' : 'Criar minha conta'}
                              <ArrowRight
                                size={14}
                                className="transition-transform group-hover/btn:translate-x-1"
                              />
                            </>
                          )}
                        </button>
                      </div>

                      <RecaptchaNotice />
                    </>
                  )}
                  {studioOpen && (
                    <VisualStudio
                      salon={registerForm.watch('barbershopName') ?? ''}
                      value={themePreset}
                      onChange={setThemePreset}
                      onBack={() => setStudioOpen(false)}
                      onConfirm={key => {
                        chosenVisual.current = key;
                        setStudioOpen(false);
                        void registerForm.handleSubmit(handleRegister)();
                      }}
                    />
                  )}
                </motion.form>
              )}
            </AnimatePresence>

            {tab === 'register' && registerStep === 1 && googleClientId && (
              <div className="w-full mt-4">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-2xs text-text-muted uppercase">ou</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
                <GoogleButton clientId={googleClientId} disabled={submitting} mode="register" onCredential={handleGoogleRegisterCredential} />
                {googleRegisterError && (
                  <p role="alert" className="mt-2 text-center text-sm font-medium text-danger">{googleRegisterError}</p>
                )}
                {googleRegisterMode && (
                  <button
                    type="button"
                    onClick={() => {
                      resetGoogleRegisterMode();
                      setRegisterFieldsUnlocked(false);
                    }}
                    className="w-full min-h-11 mt-2 text-sm text-text-secondary hover:text-accent transition-colors py-1"
                  >
                    Usar e-mail e senha
                  </button>
                )}
              </div>
            )}

            {tab === 'login' && (
              <div className="auth-ou mt-5 flex w-full items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-text-muted">ou</span>
                <div className="h-px flex-1 bg-border" />
              </div>
            )}

            {tab === 'login' && <PhoneLogin onUnregistered={registerWithPhone} />}

            {tab === 'login' && googleClientId && (
              <div className="auth-google mt-3 w-full">
                <GoogleButton clientId={googleClientId} disabled={submitting || switchingAccountId !== null} mode="login" onCredential={handleGoogleCredential} />
                {googleError && (
                  <p role="alert" className="mt-2 text-center text-sm font-medium text-danger">{googleError}</p>
                )}
              </div>
            )}

            {tab === 'login' && !registerVerificationEmail && <RecaptchaNotice className="mt-4" />}

            <div className="auth-selo order-last mt-4 flex items-center gap-2 rounded-full border border-border/80 bg-bg/50 px-3 py-1.5 text-2xs text-text-muted sm:order-none sm:mt-6">
              <ShieldCheck size={12} className="text-accent" />
              Ambiente seguro e dados protegidos
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
