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
