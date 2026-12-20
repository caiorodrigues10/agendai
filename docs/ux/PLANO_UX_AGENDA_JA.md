# Plano de experiência do Agenda Já

**Objetivo** — Uma pessoa que acabou de entrar consegue abrir o estabelecimento, localizar a agenda, reservar um horário e conferir o resultado financeiro sem precisar de instruções externas.

**Estado** — Planejamento. Base local do frontend Vite `9500f5b` e da API `c6ee89f`. Escopo de uso em computador, navegador móvel e PWA. A execução começa por duas frentes independentes, a integridade do lucro e o percurso até o calendário. Não há diagnóstico de dados de produção.

## 1. O que muda para quem usa

| Tarefa | Experiência proposta | Como saber se funcionou |
| --- | --- | --- |
| Começar o expediente | **Hoje** mostra salão, fila e próximo atendimento. **Agenda** abre o calendário. | A pessoa distingue “fechar fila” de “fechar salão” e encontra os horários sem abrir um submenu. |
| Marcar para sexta | Tocar em Agenda → escolher a data → ver horários e profissionais → agendar. | O dia continua selecionado após recarregar. Um link datado abre o dia diretamente. |
| Reservar pelo celular | Ver serviço, preço, duração, profissional e horário antes de confirmar. | A pessoa sabe se a reserva foi confirmada, recusada ou ainda precisa de verificação, mesmo após perda de conexão. |
| Mudar o horário do salão | Abrir Funcionamento, alterar a semana e escolher “Salvar horários”. | A tela indica qual dia precisa de correção e o que será salvo. Uma edição de endereço em andamento fica intacta. |
| Conferir uma comissão | Ver a regra aplicada e o valor lançado por atendimento, com acesso ao detalhe permitido. | A soma confere entre lançamentos, profissional, lucro do mês e exportação. |

## 2. Evidências e limites da revisão

- A leitura em memória do [inventário de interações](../../scripts/inventory-user-ux.mjs) encontrou **1.393 controles em 270 arquivos**. O JSON versionado contém 1.217 em 218. Financeiro concentra 100, Configurações 99 e Agenda 82. São ocorrências estáticas, incluindo controles condicionais. O script exclui áreas como billing e não cobre todo o master. Não usar esses números como quantidade de defeitos ou de elementos simultâneos na tela.
- O [padrão de UI](UI_STANDARDS.md) e a [auditoria anterior](USER_EXPERIENCE_AUDIT.md) já contemplam cabeçalhos, filtros, estados, foco e diálogos. Manter o tema verde, os dois modos de cor e o vocabulário por segmento. A navegação desktop já mostra as ferramentas avançadas. E-mail já teve aumento de fonte, a exportação já tem cartões selecionáveis e o agendamento público já apresenta progresso e erro. Verificar esses comportamentos no navegador antes de redesenhar.
- [Registro do menu](../../src/config/tabRegistry.ts) e [navegação](../../src/layouts/app/StaffNavigation.tsx). A barra compacta usa ícones e prioriza `overview`, `services`, `offers` e `link`. Os testes atuais localizam Agenda em Mais. “Agendamentos” e “Agenda” levam a [áreas diferentes](../../src/pages/StaffDashboardOperationTabs.tsx). A troca proposta exige revisar testes e orientação de uso.
- [Painel da agenda](../../src/features/appointments/StaffAppointmentsPanel.tsx) passa hoje quando falta uma data válida. O [calendário](../../src/features/appointments/AppointmentCalendar.tsx) então já considera o dia escolhido e move o calendário para o fim. O callback atual atualiza dados sem gravar a nova data na URL.
- [Configurações](../../src/features/settings/SettingsManager.tsx) reconhece parte dos links na montagem. O mesmo salvamento verifica o expediente e envia dados de várias seções. O botão só verifica `saving` enquanto o envio da logo tem estado independente. Verificar em teste a corrida entre envio e salvamento.
- OpenCode em modo de planejamento, com DeepSeek V4.1 Flash e Muse Ember 1.1, revisou navegação, configurações, calendário e recuperação de reserva. A revisão principal conferiu as hipóteses no código após consulta ao Graphify. Descartamos recolher a lateral e recriar o PWA. O [plugin já existe](../../vite.config.ts) e há [testes offline](../../e2e/pwa-offline.spec.ts). Falta medir o uso real e exercitar o envio com perda de rede.

## 3. P0 financeiro — corrigir antes de ampliar comissões

**Responsáveis sugeridos** — Backend e QA, com validação da interface pelo frontend. Independente da mudança visual.

Teste local isolado de `src/modules/profit/profitCalculator.ts` da API, função `calculateProfit`, com atendimentos de R$ 100 do mesmo serviço e profissional, R$ 30 lançados por atendimento e demais valores zerados.

| Atendimentos | Comissão esperada | Comissão obtida | Lucro esperado | Lucro obtido |
| --- | ---: | ---: | ---: | ---: |
| 1 | R$ 30 | R$ 30 | R$ 70 | R$ 70 |
| 2 | R$ 60 | R$ 120 | R$ 140 | R$ 80 |
| 3 | R$ 90 | R$ 270 | R$ 210 | R$ 30 |

O cálculo agrupa comissões por profissional e serviço e volta a somar o total desse grupo a cada atendimento. O painel e o resumo da planilha chamam a mesma função. A reprodução demonstra erro de cálculo. Ela não comprova pagamento indevido ou duplicação de lançamentos no banco.

1. **F01 · Teste de regressão.** Fixar os três exemplos antes da correção. Acrescentar combinação de fila e agenda, divisão de comissão entre pessoas, profissional diferente do executor, atendimento sem comissão, pacote, desconto, cancelamento e virada do mês no fuso do salão. Conferir centavos por pessoa e por período com uma soma independente.
2. **F02 · Apuração.** Contabilizar cada lançamento elegível uma única vez, separado do laço de receitas. Definir tratamento de registros sem referência e estornos. Conferir os filtros de `profitRepository.ts`, `profitUseCases.ts` e `dataExport/builders/summaryData.ts`. Um novo cálculo que falhar deve preservar o último resultado íntegro. Testar falha intermediária e concorrência.
3. **F03 · Histórico.** Produzir uma comparação somente leitura por estabelecimento e período, com diferenças entre cálculo gravado e corrigido. Planejar recomputação idempotente, cópia de segurança e reversão dos resumos afetados em etapa própria. Não alterar lançamentos, pagamentos ou competências antigas automaticamente. Bloquear a publicação do novo relatório enquanto houver divergências sem explicação.
4. **F04 · Regra por profissional, depois de F02.** O [cadastro de serviço](../../src/features/catalog/ServiceForm.tsx) tem percentual. [Lucro](../../src/features/finance/components/ProfitEnginePanel.tsx) exibe uma taxa geral que a função analisada não usa para gerar comissão. Evitar prometer que esse campo recalcula todos os meses. Em Equipe, oferecer percentual do colaborador e exceções por serviço. Proposta para validação de negócio antes de implementar — exceção profissional + serviço → padrão do profissional → regra vigente do serviço. Ausente herda, zero explícito zera. Preservar comportamento dos cadastros antigos, explicar a origem da taxa e congelar a regra aplicada ao lançamento. Validar com exemplo de R$ 100, profissional a 40%, exceção a 50% em um serviço e 0% em outro. Conferir R$ 40, R$ 50 e R$ 0. Proteger por salão, papel e segmento. Exigir contrato de API e testes transacionais próprios.

## 4. Entregas de interface em ordem

Cada linha pode virar uma entrega revisável. P0 cobre perda de contexto, bloqueio ou incerteza sobre uma operação. P1 cobre clareza e eficiência. P2 amplia a cobertura. A descoberta de perda de dados ou bloqueio acessível eleva a prioridade de qualquer área.

| ID | Escopo e dependência | Trabalho | Critério de aceite |
| --- | --- | --- | --- |
| U00 · P0 | Produto + QA, início | Atualizar o inventário, completar rotas ausentes, registrar capturas e tempo, erros e tentativas das cinco tarefas da seção 1. Usar contas e dados de teste. | Cada rota tem perfil, modo, ponto de entrada, ação principal e teste ou lacuna registrada. Guardar os resultados anteriores para comparação. |
| U01 · P0 | Frontend, após U00 | Aplicar os padrões da seção 5 primeiro em navegação, calendário e formulário. Reutilizar tokens, Field, SmartSelect, ModalShell e estados compartilhados. | Stories cobrem foco, texto longo, carregamento, erro e dois temas. Comparar consumidores antes de alterar um componente global. |
| U02 · P0 | Navegação, após U01 | Testar **Hoje · Agenda · Clientes · Serviços · Menu** no modo híbrido para o dono. Manter nomes visíveis, menu completo agrupado e rolável, ferramentas desktop expostas e área atual marcada. Disponibilizar a lista completa também no painel Hoje. | Agenda acessível em um toque nos modos que a permitem. Omitir destinos indisponíveis e usar só atalhos autorizados. Em modo somente fila, manter a fila em Hoje. Não deixar buracos nem repetir opções. Validar cinco alvos em 320 px e adaptar a disposição quando o texto crescer. |
| U03 · P0 | Calendário da equipe, após U01, em paralelo com U02 | Sem data, exibir mês e botão Hoje. Com seleção válida, mostrar grade do dia, filtros e “Trocar dia” perto do título. Sincronizar a data com a URL e manter filtros aplicáveis. | Testar acesso sem data, data inválida, ano bissexto, link com data, voltar e recarregar. Preservar `novo=1` para quem pode agendar. Fechar o atalho limpa só esse parâmetro. Uma troca dispara apenas uma atualização por recurso. Resposta antiga não substitui o dia atual. |
| U04 · P0 | Reserva pública + PWA, após U01 | Separar o resultado da criação da atualização de disponibilidade. Tornar explícitos conflito de horário, campo inválido, rede indisponível e confirmação incerta. Mostrar resumo, próximo passo e acesso a gerenciar quando autorizado. | Toque duplo gera uma reserva. Falha antes de enviar preserva os campos. Resposta perdida após gravação exige verificar a reserva antes de reenviar. Conferir o contrato de idempotência na API antes de permitir repetição automática. Testar reconexão sem reenvio silencioso. |
| U05 · P1 | Configurações e operação, após U01 | Manter os quatro grupos de Configurações e as dez seções encontráveis. Sincronizar `?section=` com navegação e histórico, mantendo o alias `notifications`. Dar nome ao salvamento de cada seção, indicar alterações pendentes e impedir salvar logo incompleta. | Editar endereço e horário, salvar só uma seção, trocar e voltar. Não enviar rascunhos de outro grupo. Validar horário inválido junto ao dia e permitir virada da noite. Upload lento, falha e nova tentativa não apagam o restante. |
| U06 · P1 | Hoje e Funcionamento, após U02 e U05 | Distinguir estado atual, motivo, próxima mudança e modo padrão. Ações “Fechar fila” e “Fechar salão” explicam o efeito antes da confirmação. | Conferir aberto, fechado, exceção, fila encerrada, troca manual e retorno ao automático. Preservar quem aguarda, respeitar permissões e manter estado anterior se a API falhar. |
| U07 · P1 | Canais e dados, após U05 | Diferenciar número de pareamento e destino opcional de avisos. Permitir usar o cadastrado, editar ou limpar. E-mails com exemplos legíveis e categorias obrigatórias explícitas. Exportação com cartões de seleção alinhados, resumo e anonimização. | Pareamento não altera o destinatário silenciosamente. Testar opção vazia, QR e código. Conferir e-mail obrigatório e reversão em erro. Selecionar por teclado, encontrar foco e conferir colunas exportadas com dados sintéticos. |
| U08 · P1 | Acesso, suporte e ativação, após U01 | Revisar login, Google, confirmação de e-mail, recuperação, plano, perfil e primeira configuração. Usar a lista de ativação existente. Em Ajuda, priorizar busca, abrir chamado e acompanhar protocolo, com links diretos. | Dados preservados ao voltar, senha colável, reenvio com estado, falhas distinguíveis e retorno à tarefa original. Testar código expirado e provedor indisponível. Validar integração real separadamente dos testes simulados. |
| U09 · P1 | Equipe, catálogo, financeiro e notas, após F02 e U01 | Mostrar regra e origem da comissão, data da última apuração e detalhe por pessoa. Expor edição por profissional só após F04. Diferenciar simulação, emissão, cancelamento e download de documentos. | Total detalhado reconcilia com F01 e arquivo exportado. Perfil restrito não vê valores proibidos. Validar estados fiscais com simulador ou homologação, sem emitir documento real. |
| U10 · P2 | Cobertura restante, após piloto aprovado | Migrar por jornadas da seção 6. Remover títulos repetidos e abas redundantes só após mapear destino, histórico e acessos. Atualizar padrões e guia de navegação. | Cada rota inventariada tem cenário de sucesso, retorno e tratamento de falha. Registrar exceções com responsável e motivo. |

## 5. Regras visuais e de interação

Usar [WCAG 2.2 nível AA](https://www.w3.org/TR/WCAG22/) como referência de conformidade e [UI_STANDARDS](UI_STANDARDS.md) como base local. Os valores de tipografia, espaçamento e tempo abaixo são metas de produto para testar no piloto.

- **Hierarquia.** Um título e uma ação principal por tarefa. Separar identidade, localização, funcionamento e previsão do tempo. No formulário do estabelecimento, nome e logo juntos, endereço e cidade no grupo seguinte, previsão depois do que precisa ser salvo. Espaçamento inicial de 8 px entre rótulo e campo, 16 px entre campos e 24 px entre grupos. Evitar cartão dentro de cartão sem função.
- **Leitura.** Corpo e campos móveis em 16 px, textos auxiliares importantes em 14 px, entrelinha próxima de 1,5. Reservar 12 px para informação secundária curta. Contraste de texto normal de pelo menos 4,5:1, grande de 3:1 e indicadores essenciais de controles de 3:1 contra cores adjacentes. Medir o resultado renderizado nos dois temas, incluindo transparências. Estado sempre compreensível além da cor.
- **Interação.** Meta interna de 44 × 44 px nos alvos principais de toque. O [mínimo AA de 24 × 24 px](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) admite exceções específicas. Revisar especialmente os cartões de exportação com altura mínima atual de 36 px. Garantir teclado, nome acessível, retorno do foco, alternativa ao arraste, movimento reduzido e foco fora de barras fixas.
- **Formulários.** React Hook Form + Zod para novos formulários do painel. Rótulos persistentes, exemplo curto e erro junto do campo. Ao falhar, levar ao primeiro erro, anunciar o resultado e manter dados seguros na sessão. Distinguir o que salva sozinho do que precisa de confirmação. Evitar persistir dados pessoais em armazenamento local para recuperar rascunhos.
- **Resposta.** Meta de piloto de até 200 ms no p95 entre toque e primeira mudança visual local. Medir separadamente a latência da API. Desabilitar envios concorrentes e exibir progresso. Diferenciar estado vazio, busca sem resultados, falha, offline, dados antigos e sucesso. Um aviso temporário sozinho é insuficiente para uma falha que exige ação.

### Como as 20 leis orientam decisões

Aplicação da [lista clássica](https://www.w3.org/DesignIssues/Yablonski/Summary.html) ao produto. As hipóteses serão verificadas com tarefas reais.

| Princípios | Aplicação verificável |
| --- | --- |
| Hick, Miller, Pareto, posição serial | Priorizar tarefas frequentes, agrupar opções e comparar primeiro toque e tempo para encontrar Agenda em U02. |
| Jakob, Fitts, similaridade, conexão uniforme | Rótulos familiares, alvos confortáveis e aparência consistente. Ligar visualmente etapas e resumo da reserva em U03–U04. |
| Proximidade, região comum, Prägnanz, estética-usabilidade | Manter campo, ajuda e erro juntos. Verificar se a pessoa reconhece os blocos do formulário nos dois temas em U05. |
| Tesler, Postel, Occam, Parkinson | Reaproveitar dados, aceitar formatos válidos, remover repetições e medir tempo de preenchimento em U05–U07. Evitar impor cronômetro ao usuário. |
| Doherty, Von Restorff, Zeigarnik, pico e fim | Sinalizar resposta, destacar a ação atual, permitir retomar tarefas e terminar com confirmação útil em U04 e U08. |

Usar as [dez heurísticas de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/) na revisão de cada jornada. Avaliar visibilidade do estado, linguagem do negócio, controle e saída, consistência, prevenção de erros, reconhecimento, eficiência, simplicidade, recuperação e ajuda. Registrar a tarefa, a evidência e o impacto de cada falha.

## 6. Cobertura, testes e publicação

| Lote após o piloto | Percurso mínimo |
| --- | --- |
| Atendimento e relacionamento | Fila, espera, cadastro de cliente, busca, histórico, CRM, clientes dependentes, fidelidade e indicações. Concluir e recuperar uma ação com falha. |
| Comércio | Serviço com foto, ofertas, combos, pacote, produto, venda, estoque, equipamento, caixa, fiado, metas e relatórios. Conferir preço e desfazer quando permitido. |
| Presença pública | Página pública, aparência, galeria, posts, avaliação, portal do cliente, notificações, instalação PWA, marketing, planos e checkout. Testar link externo e retorno. |
| Gestão e segmentos | Importação, privacidade, unidades, processos e honorários quando aplicáveis, tráfego, administração master e cobrança. Conferir isolamento de unidade e permissões por URL direta. |

**Matriz de verificação**

1. Dono e colaborador com e sem permissão, cliente público, cliente autenticado e master em ambiente próprio. Cobrir plano com e sem dashboard, segmentos distintos, módulos ligados e desligados e modos híbrido, só fila e só agenda. Preservar `TabGuard`, verificações da API, rotas antigas e nomes por segmento.
2. Storybook em 375, 768, 1024 e 1440 px, temas claro e escuro. Adicionar ensaio de 320 px, zoom de texto de 200%, teclado virtual e orientação horizontal. Proibir rolagem horizontal da página. Grades amplas devem ter alternativa navegável. Conferir Chrome Android, Safari iOS e PWA instalado nos fluxos críticos.
3. Executar testes de componente relacionados, `npm run typecheck`, `npm run lint:changed` e `npm run build`. Usar `node scripts/check-user-ux.mjs http://127.0.0.1:6006 <pasta-de-evidencias>` com Storybook ativo. Complementar axe com teclado e leitor de tela. Rodar a suíte completa no CI conforme o manual.
4. Ampliar `StaffNavigation.test.tsx`, `StaffAppointmentsPanel.test.tsx`, `AppointmentCalendar.test.tsx`, `SettingsNav.test.tsx` e os cenários Playwright `user-ux-navigation`, `mvp-public`, `panel-queue` e `pwa-offline`. Usar build de produção local para o service worker. Para F01–F04, testar a função pura, os repositórios com banco de testes e a planilha gerada. Comparar valores esperados, pois painel e planilha compartilham o cálculo.
5. Conduzir um piloto com cinco pessoas por perfil principal, incluindo iniciantes, em tarefas equivalentes antes e depois. Meta inicial de pelo menos quatro de cinco concluindo cada tarefa sem ajuda, tempo mediano menor e nenhuma reserva duplicada, perda de dados ou diferença financeira. Registrar contagens, desistências, tempo e primeiro toque sem conteúdo pessoal. É uma rodada qualitativa. Repetir as tarefas que falharem após o ajuste.

**Liberação** — Primeiro F01–F03 em trilha isolada e U00–U04 como piloto de interface. Revisar as evidências por entrega antes de expandir. Publicar por grupos de telas com reversão independente. Se surgir duplicidade, acesso indevido, divergência financeira ou bloqueio de tarefa essencial, interromper a expansão, voltar à última interface estável e investigar os dados separadamente. Não reativar um cálculo sabidamente incorreto. Registrar resultados e pendências em [USER_EXPERIENCE_AUDIT.md](USER_EXPERIENCE_AUDIT.md).
