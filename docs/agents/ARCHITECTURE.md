# Arquitetura frontend e princípios

## Organização atual (não impor classes de backend ao React)

1. **Páginas** (`pages/`) — composição de rota.
2. **Features** (`features/<domínio>/`) — fluxos e componentes específicos de um domínio.
3. **Domain compartilhado** (`components/domain/`) — fluxos de negócio de UI reutilizados entre áreas.
4. **UI** (`components/ui/`, `components/patterns/`) — apresentação reutilizável, sem regra específica de uma feature.
5. **Contexts / hooks** — estado compartilhado, permissões e comportamento reutilizável com responsabilidade definida.
6. **Infra** (`infra/*Api.ts`) — contratos HTTP e integração externa.
7. **Utils / schemas** — cálculos e validação testáveis (`schemas.ts`, `utils/`).

## Direção das dependências

- Páginas compõem features; features podem reutilizar UI, patterns, hooks e contexts compartilhados.
- Chamadas HTTP passam por `infra/*Api.ts` / `apiClient`, nunca por `fetch` solto em páginas ou componentes.
- Código compartilhado não deve importar componentes ou regras de uma feature concreta.
- Mantenha regras de negócio testáveis e próximas ao domínio responsável; extraia helpers quando isso melhorar clareza ou reutilização real.
- Não crie camadas de `repository`, `entity`, `use case` ou interfaces só para imitar uma arquitetura de backend. Use abstrações quando houver uma necessidade concreta de isolamento, variação ou teste.

Autorização visual (`usePermissions`) **complementa** a validação do backend; nunca a substitui.

## Formulários

Padrão atual: `react-hook-form` + `zodResolver` + `Field` / `Controller` (para `SmartSelect`).

## SOLID / Clean Code (exemplos locais)

| Princípio | Aplicação |
|---|---|
| SRP | `apiClient` transporta HTTP; painéis não reimplementam auth |
| OCP | Novos wrappers `*Api.ts` sem alterar `apiClient` core |
| LSP | Mocks de teste respeitam o mesmo contrato de resposta `{ success, data }` |
| ISP | Contexts separados (Auth ≠ Scheduling ≠ Theme) |
| DIP | UI depende de wrappers, não de URLs cruas |

Complementos: nomes claros, tipos nas fronteiras HTTP, tratamento de `ApiError` / `SUBSCRIPTION_REQUIRED` / `CPF_BLOCKED`, comentários só para decisões.

**Não** exigir: limite arbitrário de linhas, 80% de cobertura universal, interface para toda função. Refatorações incrementais e proporcionais à tarefa.

## Limites entre as camadas

As páginas traduzem a URL e compõem funcionalidades. O checkout de assinatura fica em `features/subscription`, compartilhado entre página e painel. Componentes reutilizáveis usam o estado de acesso negado e os formatadores sem importar páginas ou funcionalidades. A infraestrutura não depende de componentes, contextos, hooks, funcionalidades, páginas ou layouts. A interface básica em `components/ui` e `components/patterns` recebe dados por propriedades ou modelos compartilhados.

`npm run architecture:check` é executado pelo CI e por `verify:delivery`. Analisa imports, reexportações e carregamento dinâmico com caminho literal, incluindo o alias `@/`. A verificação exclui testes, declarações de tipos e histórias do Storybook. Ao introduzir uma nova comunicação entre funcionalidades, prefira uma API pública pequena no módulo de origem.

## Agenda e notificações do dispositivo

O painel da agenda interpreta a rota, aplica as permissões e liga o calendário ao contexto. O calendário controla a seleção de dia e a apresentação. A sincronização do salão pertence ao contexto, inclusive quando a agenda está fechada. Isso evita criar uma segunda fonte de dados para links recebidos por push.

1. Cobrir a volta para hoje e a abertura de `/app/appointments?date=AAAA-MM-DD` com testes. Uma data inválida deve abrir a visão padrão.
2. Separar a navegação, os cálculos do calendário e o ciclo de atualização. Descartar atualizações pendentes ao trocar de salão.
3. Isolar a assinatura do navegador da interface. O teste de push identifica o dispositivo pelo endpoint. Em navegador compartilhado, desvincular a assinatura ao sair.

Validar com Vitest nos módulos de agenda, contexto e notificações, checagem de tipos e `npm run docs:check`. Verificar em dispositivo real se tocar na mensagem abre a data correta. A reversão pode ser feita por módulo, mantendo o contrato de data e endpoint enquanto houver clientes antigos.

### Ordem de publicação

Publicar primeiro o backend com `POST /api/notifications/push/subscriptions/status`. O navegador consulta seu endpoint para confirmar o vínculo do dispositivo com a conta e a unidade ativas. Uma resposta negativa confirmada revoga o vínculo local da sessão anterior. Em caso de falha de rede, a inscrição é preservada. Publicar o frontend após verificar `npm run contract:check:strict` contra o backend atualizado.

### Próximas etapas

1. Consolidar chamadas HTTP remanescentes de avatar, exportação e endereço em `infra`. Ampliar a verificação de contratos quando houver testes de erro e cancelamento desses fluxos.
2. Revisar imports entre funcionalidades de ofertas, clientes e CRM. Migrar consumidores para os pontos de entrada de cada módulo e cobrir os fluxos compartilhados com testes de tela.
