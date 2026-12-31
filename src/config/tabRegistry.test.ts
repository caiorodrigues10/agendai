import { describe, expect, it } from 'vitest';
import {
  ALL_TAB_IDS,
  LEGACY_TAB_REDIRECTS,
  MOBILE_PRIMARY_TAB_IDS,
  TAB_GROUPS,
  canAccessTab,
  getDefaultTab,
} from './tabRegistry';

describe('abas', () => {
  it('galeria não é mais uma aba da sidebar (virou sub-aba de Posts)', () => {
    expect(ALL_TAB_IDS).not.toContain('gallery');
    expect(canAccessTab('gallery', 'OWNER')).toBe(false);
  });

  it('URL antiga /app/gallery aponta para Posts', () => {
    expect(LEGACY_TAB_REDIRECTS.gallery).toBe('posts');
    expect(ALL_TAB_IDS).toContain(LEGACY_TAB_REDIRECTS.gallery);
  });

  it('prioriza o WhatsApp do dono na barra móvel', () => {
    const tabsById = new Map(TAB_GROUPS.flatMap(group => group.tabs).map(tab => [tab.id, tab]));
    expect(tabsById.get('overview')?.label).toBe('Atendimentos');
    expect(MOBILE_PRIMARY_TAB_IDS).toEqual(['overview', 'whatsapp', 'services', 'link']);
    expect(MOBILE_PRIMARY_TAB_IDS.map(id => tabsById.get(id)?.label)).toEqual([
      'Atendimentos',
      'WhatsApp',
      'Serviços',
      'Minha página',
    ]);
  });
});

describe('canAccessTab', () => {
  it('keeps equipment owner-only, matching the equipment API (product stock is separate)', () => {
    expect(
      canAccessTab('equipment', 'EMPLOYEE', {
        hasDashboard: true,
        permissions: ['INVENTORY_MANAGE'],
      })
    ).toBe(false);
    expect(
      canAccessTab('products', 'EMPLOYEE', {
        hasDashboard: true,
        permissions: ['INVENTORY_MANAGE'],
      })
    ).toBe(true);
  });
  it('tabs sem roles são públicas para qualquer papel logado', () => {
    expect(canAccessTab('whatsapp', 'EMPLOYEE')).toBe(false);
    expect(canAccessTab('whatsapp', 'OWNER')).toBe(true);
    expect(canAccessTab('overview', 'EMPLOYEE')).toBe(true);
    expect(canAccessTab('appointments', 'EMPLOYEE')).toBe(true);
  });

  it('tabs com permissions exigem a permissão para EMPLOYEE', () => {
    expect(canAccessTab('finance', 'EMPLOYEE', { permissions: ['FINANCE_VIEW'] })).toBe(true);
    expect(canAccessTab('finance', 'EMPLOYEE', { permissions: [] })).toBe(false);
    expect(canAccessTab('finance', 'EMPLOYEE')).toBe(false);
    expect(canAccessTab('reports', 'EMPLOYEE', { permissions: ['REPORTS_VIEW'] })).toBe(true);
    expect(canAccessTab('reports', 'EMPLOYEE', { permissions: ['QUEUE_MANAGE'] })).toBe(false);
    expect(canAccessTab('profit', 'EMPLOYEE', { permissions: ['REPORTS_VIEW'] })).toBe(true);
    expect(canAccessTab('posts', 'EMPLOYEE', { permissions: ['MARKETING_MANAGE'] })).toBe(true);
  });

  it('OWNER/MASTER_ADMIN passam pelo papel mesmo sem permissões explícitas', () => {
    expect(canAccessTab('finance', 'OWNER')).toBe(true);
    expect(canAccessTab('reports', 'MASTER_ADMIN')).toBe(true);
    expect(canAccessTab('profit', 'OWNER')).toBe(true);
  });

  it('tabs só de dono continuam inacessíveis para EMPLOYEE com permissões outros', () => {
    expect(canAccessTab('team', 'EMPLOYEE', { permissions: ['FINANCE_VIEW'] })).toBe(false);
    expect(canAccessTab('settings-owner-only-example', 'EMPLOYEE')).toBe(false);
  });

  it('tab inexistente é negada', () => {
    expect(canAccessTab('does-not-exist', 'OWNER')).toBe(false);
  });
});

describe('feature flag do módulo de Posts', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('com o módulo DESLIGADO, a aba posts é negada para todo papel', () => {
    vi.stubEnv('VITE_POSTS_ENABLED', 'false');

    expect(canAccessTab('posts', 'OWNER')).toBe(false);
    expect(canAccessTab('posts', 'MASTER_ADMIN')).toBe(false);
    expect(canAccessTab('posts', 'EMPLOYEE', { permissions: ['MARKETING_MANAGE'] })).toBe(false);
  });

  it('com o módulo LIGADO, a aba posts segue valendo como antes', () => {
    vi.stubEnv('VITE_POSTS_ENABLED', 'true');

    expect(canAccessTab('posts', 'OWNER')).toBe(true);
    expect(canAccessTab('posts', 'EMPLOYEE', { permissions: ['MARKETING_MANAGE'] })).toBe(true);
    expect(canAccessTab('posts', 'EMPLOYEE')).toBe(false);
  });
});

describe('canAccessTab — products (permissão × paywall)', () => {
  it('OWNER/MASTER_ADMIN acessam products pelo papel, sem permissão nem hasDashboard', () => {
    expect(canAccessTab('products', 'OWNER')).toBe(true);
    expect(canAccessTab('products', 'OWNER', { permissions: [] })).toBe(true);
    expect(canAccessTab('products', 'MASTER_ADMIN', { permissions: [] })).toBe(true);
    expect(canAccessTab('products', 'OWNER', { permissions: undefined })).toBe(true);
  });

  it('paywall de plano sem Pro não é decisão de canAccessTab (fica no guard)', () => {
    expect(canAccessTab('products', 'OWNER', { hasDashboard: false })).toBe(true);
    expect(canAccessTab('products', 'MASTER_ADMIN', { hasDashboard: false })).toBe(true);
    expect(
      canAccessTab('products', 'EMPLOYEE', {
        hasDashboard: false,
        permissions: ['PRODUCTS_MANAGE'],
      })
    ).toBe(true);
  });

  it('EMPLOYEE precisa de uma das permissões de produtos', () => {
    expect(canAccessTab('products', 'EMPLOYEE', { permissions: ['PRODUCTS_MANAGE'] })).toBe(true);
    expect(canAccessTab('products', 'EMPLOYEE', { permissions: ['PRODUCTS_VIEW'] })).toBe(true);
    expect(canAccessTab('products', 'EMPLOYEE', { permissions: ['RETAIL_SELL'] })).toBe(true);
    expect(canAccessTab('products', 'EMPLOYEE', { permissions: ['INVENTORY_MANAGE'] })).toBe(true);
    expect(canAccessTab('products', 'EMPLOYEE', { permissions: ['QUEUE_MANAGE'] })).toBe(false);
    expect(canAccessTab('products', 'EMPLOYEE', { permissions: [] })).toBe(false);
    expect(canAccessTab('products', 'EMPLOYEE')).toBe(false);
  });

  it('nenhuma aba depende de extras.hasDashboard (regressão do bug do TabGuard)', () => {
    const roles = ['OWNER', 'EMPLOYEE', 'MASTER_ADMIN'];
    const permissionSets = [
      undefined,
      [],
      ['PRODUCTS_MANAGE'],
      ['REPORTS_VIEW', 'FINANCE_VIEW', 'MARKETING_MANAGE'],
    ];
    for (const tab of ALL_TAB_IDS) {
      for (const role of roles) {
        for (const permissions of permissionSets) {
          const base = { permissions };
          const reference = canAccessTab(tab, role, base);
          expect(canAccessTab(tab, role, { ...base, hasDashboard: true }), `${tab}/${role}`).toBe(
            reference
          );
          expect(canAccessTab(tab, role, { ...base, hasDashboard: false }), `${tab}/${role}`).toBe(
            reference
          );
        }
      }
    }
  });
});

describe('canAccessTab — gestão de processos (feature de segmento)', () => {
  it('a aba Processos existe só onde o segmento tem a feature caseManagement', () => {
    expect(canAccessTab('cases', 'OWNER', { segment: 'LAW_FIRM' })).toBe(true);
    expect(canAccessTab('cases', 'EMPLOYEE', { segment: 'LAW_FIRM' })).toBe(true);
    expect(canAccessTab('cases', 'OWNER', { segment: 'BARBERSHOP' })).toBe(false);
    expect(canAccessTab('cases', 'OWNER', { segment: 'OTHER' })).toBe(false);
  });

  it('sem segmento conhecido a aba fica escondida (não há gestão de processos)', () => {
    expect(canAccessTab('cases', 'OWNER')).toBe(false);
    expect(canAccessTab('cases', 'OWNER', { segment: null })).toBe(false);
  });

  it('a aba Processos não existe em segmentos de gestão (products/equipment seguem ocultos)', () => {
    expect(canAccessTab('products', 'OWNER', { segment: 'LAW_FIRM' })).toBe(false);
    expect(canAccessTab('equipment', 'OWNER', { segment: 'LAW_FIRM' })).toBe(false);
  });
});

describe('getDefaultTab', () => {
  it('OWNER cai no overview', () => {
    expect(getDefaultTab('OWNER')).toBe('overview');
  });

  it('EMPLOYEE sem permissões também cai no overview (abas de operação não exigem)', () => {
    expect(getDefaultTab('EMPLOYEE', 'HYBRID', { permissions: [] })).toBe('overview');
  });
});
