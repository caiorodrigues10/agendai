import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const source = fs.readFileSync(path.resolve(process.cwd(), 'src/app/App.tsx'), 'utf8');

describe('App route table (contrato)', () => {
  test('todas as rotas declaradas', () => {
    const paths = [...source.matchAll(/path="([^"]+)"/g)].map(m => m[1]);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths).toMatchInlineSnapshot(`
      [
        "/",
        "/beleza",
        "/whatsapp",
        "/funcionalidades",
        "/ia-preditiva",
        "/agendamento",
        "/dashboard",
        "/sobre",
        "/contato",
        "/privacidade",
        "/termos",
        "/queue",
        "/queue/:id",
        "/salao.html",
        "/queue/:id/produtos/:productId",
        "/agendamento/gerenciar",
        "/g",
        "/avaliar",
        "/nps/:surveyId",
        "/saloes/:salonId/posts/:postId",
        "/login",
        "/cadastro",
        "/esqueci-senha",
        "/verificar-codigo",
        "/reset-password",
        "/convite/:token",
        "/assinar/:token",
        "/email-verificado",
        "/verificar-whatsapp",
        "/bloqueado",
        "/planos",
        "/software-para-salao-de-beleza",
        "/sistema-para-salao-de-beleza",
        "/sistema-para-barbearia",
        "/app-para-agendamento-de-salao",
        "/sistema-para-fila-de-barbearia",
        "/sistema-para-manicure",
        "/sistema-para-lash-designer",
        "/crm-para-salao-de-beleza",
        "/controle-financeiro-para-salao",
        "/software-para-escritorio-de-advocacia",
        "/checkout",
        "/master",
        "dashboard",
        "overview",
        "traffic",
        "work",
        "tickets",
        "tickets/new",
        "tickets/:id",
        "tasks",
        "tasks/new",
        "tasks/:id",
        "team",
        "users",
        "accounts",
        "segments",
        "accounts/:id",
        "operations",
        "audit",
        "billing",
        "fiscal",
        "referrals",
        "crm",
        "engagement",
        "whatsapp",
        "whatsapp/shops",
        "whatsapp/queues",
        "whatsapp/conversations",
        "whatsapp/instances",
        "whatsapp/failures",
        "whatsapp/owner-logs",
        "whatsapp/outreach",
        "/app/account",
        "/app/support/:supportView",
        "/app/:tab",
        "/app",
        "/minha-conta",
        "/saloes/:salonId/resultados",
        "/saloes/:salonId/resultados/:resultId",
        "*",
      ]
    `);
  });

  test('guardas PrivateRoute por rota e roles', () => {
    const guards = [...source.matchAll(/path="([^"]+)"\s+element=\{\s*<PrivateRoute roles=\{\[([^\]]+)\]\}>/g)]
      .map(m => [m[1], m[2]]);
    expect(guards).toMatchInlineSnapshot(`
      [
        [
          "/checkout",
          "'OWNER', 'MASTER_ADMIN'",
        ],
        [
          "/master",
          "'MASTER_ADMIN'",
        ],
        [
          "/app/support/:supportView",
          "'OWNER', 'EMPLOYEE', 'MASTER_ADMIN'",
        ],
        [
          "/app/:tab",
          "'OWNER', 'EMPLOYEE', 'MASTER_ADMIN'",
        ],
      ]
    `);
  });

  test('nenhum PrivateRoute sem roles conhecidas nem rota privada extra', () => {
    const privateCount = (source.match(/<PrivateRoute/g) ?? []).length;
    const guardCount = [...source.matchAll(/path="([^"]+)"\s+element=\{\s*<PrivateRoute roles=\{/g)].length;
    expect(privateCount).toBe(guardCount);
  });

  test('a rota pública de post existe só com o módulo de Posts ligado', () => {
    // A rota é montada condicionalmente: desligado, o catch-all devolve 404
    // e o chunk da página nunca é baixado.
    expect(source).toContain('isPostsEnabled() && (');
    expect(source).toMatch(/isPostsEnabled\(\)\s*&&\s*\(\s*<Route path="\/saloes\/:salonId\/posts\/:postId"/);
  });
});
