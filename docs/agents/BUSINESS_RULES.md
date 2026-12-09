# Regras de negócio (visão frontend)

Invariantes confirmadas pelo consumo de API e UI. A fonte de verdade autoritativa está no backend + testes.

## Assinatura e acesso

- Trial **30 dias** (Pro) desde criação do salão; UI não deve tratar trial calendário como `CPF_BLOCKED`.
- Códigos: `SUBSCRIPTION_REQUIRED` (402), `CPF_BLOCKED` (403), `DASHBOARD_REQUIRED` (403) — `apiClient` / `AccessBlockedListener`.
- Plano Essencial: sem dashboard/insights; painel deve respeitar paywall.
- Cortesia concedida pelo master libera o plano selecionado sem cobrança até a revogação. A UI mostra a cortesia ativa, não oferece checkout/cancelamento da assinatura subjacente durante esse período e, ao revogar, volta a respeitar a assinatura/trial anterior (ou bloqueia se não havia acesso).

## Papéis

- `OWNER` / `EMPLOYEE` / `MASTER_ADMIN` no painel; `CUSTOMER` no schema não tem portal neste frontend.
- Permissões granulares de employee: `usePermissions` + flags do usuário.

## Fila / agenda / híbrido

- Modos de operação do salão controlam UI pública (`PublicHome`, `PublicLinkPanel`).
- Booking público e staff usam `schedulingApi`; alinhamento guest vs auth depende do backend.

## Cancelamento de agendamento pelo painel (`AppointmentCancelDialog`)

- O cancelamento do painel usa **`POST /api/appointments/:id/cancel`** com `reason` **opcional** (máx. 300 caracteres, contador na UI). O backend persiste o cancelamento e dispara o aviso ao cliente por WhatsApp.
- **O front não promete o que não sabe**: a frase "O cliente será avisado por WhatsApp." só aparece quando o painel consegue comprovar as três condições (cliente com telefone + WhatsApp do salão conectado + preferência `APPOINTMENT_CANCELED` ligada). Qualquer condição não verificável (sem permissão, erro de rede, dado ausente) mostra o texto neutro "O cliente poderá ser avisado por WhatsApp, se estiver configurado.".
- Limitação conhecida: `GET /api/notifications/preferences` e `GET /api/barbershops/:id/whatsapp` são restritos ao **OWNER** — para `EMPLOYEE` (ou em falha de rede) o front não consegue comprovar e mostra sempre o texto neutro.
- Diálogo acessível: `role="dialog"`, `aria-modal`, foco preso, `Esc` fecha (exceto durante o envio), contador e erro expostos por `aria-live`/`role="alert"`, estados de carregando e erro.

## Imagens de referência do agendamento (ver `backend/docs/REFERENCE_IMAGES.md`)

- **Sempre opcional**: o bloco "Referências" some e o agendamento continua normal. Falha no upload **não** impede agendar — o usuário manda a foto depois ou agenda sem ela.
- **A política é do BACKEND**: o front **não duplica** a tabela de 23 segmentos. Ele consome `GET /api/barbershops/:id` → `settings.referenceImages` (`enabled`, `label`, limites, aviso de privacidade) e decide renderizar a partir de `enabled`.
- **Segmento/chave desligado ⇒ nada é renderizado** (sem espaço reservado) e **nenhuma chamada de rede** de referência é feita — nem config, nem upload, nem galeria.
- **Rótulo por segmento** (nunca genérico): "Referências de unha", "Foto do seu pet", "Fotos da tatuagem e do piercing"… vem de `config.label`.
- **Upload pelo backend (multipart)**: o front **não** fala com o Cloudinary (sem credencial no browser, sem URL de terceiro, sem SSRF). O envio é serializado (um arquivo por vez) para manter **uma única sessão de upload** — é ela que prova a posse no momento de vincular as imagens ao agendamento.
- **O front não decide limites**: `maxImages`, `maxBytes`, `maxCaptionLength`, `allowedMimeTypes` e `maxDimension` vêm do backend. O front só valida antes (UX); o servidor valida de novo (autoridade).
- **HEIC é recusado** com mensagem clara (não há conversão no pipeline) — `heicSupported: false` no config.
- **Legenda** por imagem, opcional, ≤ 140 caracteres. Depois do upload ela é editada por `PATCH` (o servidor só aceita enquanto a imagem está PENDENTE).
- **Retry por imagem**: cada miniatura tem seu próprio erro e "tentar de novo" — uma falha não derruba as outras.
- **Payload do agendamento**: `referenceImageIds` (ids das imagens **já enviadas**) + `referenceImageUploadSessionId`. O front **nunca** manda URL, bytes ou nome de arquivo.
- **Galeria do dono** (`AppointmentReferenceGallery`): só é montada quando o dono abre o agendamento; URLs **assinadas de curta duração**; lightbox, legenda, download e remoção (LGPD, só o dono).
- **Indicador discreto no card** da agenda: só a **contagem** (`referenceImagesCount`) vem na listagem — as imagens e as URLs assinadas nunca são carregadas na listagem.
- **Chave do dono** (`AppointmentPolicySection`): o toggle só aparece quando o **segmento** aceita o recurso (`segmentAvailable`); o padrão é o do segmento (`ownerEnabled === null` = herda).

## Combos e Promoções (ver `backend/docs/COMBOS_PROMOCOES.md`)

- **A UI nunca calcula preço**: envia **só ids** (`serviceId`, `comboId`, `couponCode`) e mostra o valor devolvido pelo servidor (`PriceSummary` / `usePricingQuote`). Nenhum campo de preço no payload do agendamento.
- **Contrato da cotação**: o motor do backend devolve os agregados como `listTotal`/`discountTotal`; o adaptador `normalizePricingQuote` (`src/infra/offersApi.ts`) converte para `listPrice`/`discountAmount`/`total` **sem recalcular nada** — o front exibe o que o servidor calculou.
- **Aba "Combos e Promoções"** (`features/offers`) fica **fora** do `CatalogManager` (que ficou só com variações e adicionais) e é do **dono**: ativar, pausar, duplicar, remover e ver o relatório de descontos (`OffersManager`).
- **Combo no formulário** (`ComboForm`): 2+ serviços, preço **fixo** ou desconto **%**, validade, duração e profissionais elegíveis. O corpo do cadastro leva **apenas ids** — `originalPrice`/`discountedPrice` são calculados pelo servidor.
- **Agenda pública** (`AppointmentScheduler`): lista "Combos do salão" (De R$ X por R$ Y — economia de Z%), campo de cupom (`CouponField`) e resumo de preço via cotação (`POST /barbershops/:id/offers/quote`, canal `PUBLIC`, debounce de 400 ms).
- **Painel do dono** (`AppointmentBookingModal`): seleção de combo + cupom + resumo de preço no canal `OWNER` (`POST /barbershops/:id/pricing/preview`).
- **Cupom recusado**: a cotação devolve o motivo (`rejectedPromotions`); a reserva **falha** com **409 `PROMOTION_LIMIT_REACHED`** (limite esgotado/por cliente) ou **400** (demais motivos) — o front **não** exibe "sem desconto" silencioso.
- **Segmento `advertisingRestricted` (`LAW_FIRM`)**: a aba "Combos e Promoções" é **oculta** (`src/config/segmentGate.ts` → `hiddenTabs`/`hiddenModules` com o módulo `offers`) e a API nega com **403 `OFFERS_NOT_AVAILABLE`** — nenhuma chamada de rede é feita.
- **Fila/walk-in**: combos **não** são selecionáveis (o item da fila é de serviço único); promoções são aplicadas na conclusão, pelo servidor.

## Publicações do feed (posts)

- `PostsManager` só tem as sub-abas **Publicados** e **Rascunhos** — não existe sub-aba "Agendados", nem ação de agendar/cancelar agendamento na UI.
- `PostEditor` abre **somente o Design v3**: catálogo em `GET /api/posts/designs`, prévia em `POST /api/posts/designs/preview` e persistência por `designKey`, `designVersion`, `designOverrides` e `designContent`. Não existe fallback para outro editor.
- Falha de rede, 5xx ou 404 no catálogo ou na prévia é **recuperável**: a tela oferece retry, mantém o rascunho local e não troca o motor de arte.
- Salvar rascunho: `postsApi.create({status:'draft'})` (post novo) ou `postsApi.update` (edição); publicar: `postsApi.publish(id)`. O payload do editor não envia `templateKey`, `paletteKey`, `designOptions` ou `priceSplit`.
- Rascunho local (`draftStorage`, `DRAFT_VERSION = 2`) vale só para post **novo** (`storageKey 'new'`). Campos antigos que ainda existam no JSON são ignorados na leitura e deixam de ser regravados; o rascunho só é limpo depois de salvar/publicar com sucesso.
- Post antigo é semeado pelo `designContent` normalizado devolvido pelo backend. O dono pode trocar o estilo sem perder o conteúdo e, ao salvar, o post passa a usar o Design v3.
- Listar, ver, apagar, publicar e enviar posts antigos continuam preservados. Rotas de agendamento continuam no backend por compatibilidade, mas a UI não as consome.
- `title`, `ctaText` e `secondaryMediaId` permanecem na leitura pública de `FeedPost`, mas não são enviados pelo editor Design v3.
- **Leitura pública do texto:** post novo salvo pelo Design v3 grava `title`/`ctaText` como `null` — o texto real fica em `designContent.headline`/`designContent.cta`. A grade do perfil, o detalhe do post e os stories usam o **mesmo fallback somente-leitura do backend** (`src/features/shop/publicPostText.ts`): coluna legada tem precedência; se estiver vazia, usa o `designContent`. Sem texto real em lugar nenhum, a grade **não** mostra título sintético.
- **Aviso de glifos:** o motor só desenha o alfabeto Montserrat/Inter (Latin + acentos pt-BR + pontuação, `R$`/`€`). O editor avisa **enquanto o dono digita**, antes da prévia, pelo espelho local `src/features/posts/renderTextGlyphs.ts` (recriado a partir da tag `pre-legacy-removal`), com o mesmo contrato do backend (`glyphFixtures.json`). O aviso aparece em Conteúdo, Serviços (nome, limite de 80) e Promoção (rótulo/complemento/validade, limite de 40). O servidor continua sendo a fonte autoritativa (`warnings[]` da prévia).

## Pacotes / fiado / produtos

- Receita de pacote na venda; consumo de sessão não deve duplicar receita na UI de insights.
- Fiado exige cliente quando método é fiado (PDV / retail).
- Produtos: estoque, venda, estorno — erros `INSUFFICIENT_STOCK` / códigos de SKU duplicado tratados em `errorMessage`.
- Apagar produto (`DELETE /api/products/:id`) só é possível sem histórico de estoque/vendas e sem reserva aberta; `errorMessage` repassa a mensagem do backend para `PRODUCT_HAS_HISTORY` e `PRODUCT_HAS_OPEN_RESERVATIONS`. No card do catálogo as ações (Editar / Inativar / Apagar) só aparecem com `canManage` e ficam fora do clique do card (atalho de edição).
- Reserva de produto (vitrine pública `/queue/:id/produtos/:productId`): sem pagamento, sem estoque baixado — o disponível é `stockQty − SUM(RESERVED)`; quantidade 1..10 (limitada pelo disponível); máximo de 3 reservas abertas por WhatsApp; prazo padrão de 48h (`PRODUCT_RESERVATION_RETENTION_HOURS`); painel em Produtos → **Reservas** (retirada/cancelamento). Códigos `INSUFFICIENT_STOCK`, `RESERVATION_LIMIT_REACHED` e `RESERVATION_FINALIZED` tratados em `errorMessage`.
- Card do catálogo com reserva vigente: selo `Reservado · {n} un`, resumo `Em estoque {x} · reservado {n} · livre {l}` (só quando o produto controla estoque) e expansão **Ver reservas (k)** com `{qtd}× · {nome} · {whatsapp}`, `retirar até {data}` e link `wa.me`. A expansão e o atalho **Ver todas** (→ aba Reservas) ficam fora do `<button>` do card, então não abrem o modal de edição. Sem `reservations[]` (permissão restrita) aparece só o selo.
- A vitrine pública só lista produtos ativos, à venda e não expirados; sem produtos (ou sem estoque) a seção nem renderiza e a página nunca vira bloqueio.
- Marcar **retirada** não baixa estoque: a reserva sai da soma de `RESERVED` e a unidade volta para a vitrine — só a venda registrada na aba **Vendas** baixa `stockQty` (o diálogo de confirmação avisa isso).

## Segmentos (gate por segmento)

- A configuração de cada segmento vive em `src/shared/segments/segmentConfigs.ts` (espelho do backend, conferido por `src/shared/segments/segmentParity.test.ts` + `backend/src/shared/segments/segmentParity.json`).
- Regra: **nenhum `if (segment === ...)` espalhado**. Quem precisa de comportamento novo por segmento acrescenta entrada em `src/config/segmentGate.ts`, no helper `isAdvertisingRestricted` (`src/shared/segments`) ou no perfil do segmento.
- Gate (`src/config/segmentGate.ts`): oculta abas/módulos e o backend nega o endpoint com **403** `SEGMENT_FEATURE_UNAVAILABLE`. `LAW_FIRM` (advocacia) esconde Produtos, Equipamento, Comissões e Gorjeta — o repository é honorários (`labels.revenue` = "Honorários").
- `publicBookable`: serviço agendável pelo cliente na agenda pública. Default **true**; serviço interno (audiência, diligência) fica `false` e não aparece no perfil/agenda pública. O toggle vive em `ServiceForm`.
- Ficha auxiliar por segmento (`getAuxiliaryProfile`): `pet`, `vehicle`, `case`. Em advocacia a ficha é **caso/processo** (`ClientCasesPanel` na aba "Casos" do `ClientProfileSheet`): apelido, área de atuação e nº do processo — visíveis só para a equipe.
- Sigilo: área, nº de processo e apelido de caso não aparecem no perfil público, no booking público nem no assistente do dono.
- Feature por segmento (`features` no `SegmentConfig`, espelhado do backend): `caseManagement` (gestão de processos) existe só no `LAW_FIRM`. A aba **Processos** aparece no menu quando o segmento tem a feature (`TabDef.segmentFeature` + `hasSegmentFeature`); sem ela a aba some e a API nega (`403 SEGMENT_FEATURE_UNAVAILABLE`).
- Gestão de processos (aba "Processos"): pipeline por etapa, tarefas, prazos (em dias úteis, com dias restantes), andamentos, documentos, contratos, horas, intimações, honorários de êxito e NFS-e do caso. Dados **internos do escritório**: nada disso aparece para o cliente, no perfil público nem no assistente.
- Contratos e assinaturas: a assinatura acontece na página pública `/assinar/:token` (digitando o nome ou desenhando). O link carrega o token — quem não tem o link não assina. A página **não** mostra número de processo, apelido interno, tribunal ou dados do cliente.
- Timesheet: o valor da hora é derivado (minutos/60 × valor/hora) — a UI lança horas, não valores.
- Honorário de êxito: a UI informa o **percentual**; o valor é recalculado pelo backend sobre o valor obtido no caso.
- Intimações: a UI cola o texto recebido (email do tribunal/PJe) e o backend detecta o número do processo e sugere o tipo do andamento; a triagem é humana.
- NFS-e: emissão manual (número digitado) funciona sem credenciais; os provedores externos exigem credenciais e falham com mensagem clara.
- Portal do cliente (aba "Processos"): só aparece o caso compartilhado pelo escritório (toggle "Portal do cliente" na aba "Visão geral"), e apenas os andamentos marcados como visíveis (checkbox ao registrar o andamento) — nunca número de processo, apelido, tribunal ou observações. O portal enxerga o caso pela identidade do cliente: é preciso um vínculo confirmado entre a identidade do portal e a ficha do cliente.
- Transferência entre unidades: só para unidade da mesma organização; a unidade de destino aceita e o caso (com tarefas, prazos, andamentos, documentos, contratos, horas, honorários, intimações e NFS-e) muda de unidade.
- Segmento com restrição de publicidade (`advertisingRestricted`, hoje `LAW_FIRM`): o perfil público **não mostra preços** (`ProfileAbout`), e a UI avisa o dono do que fica desativado (`BusinessSegmentSection`).
- Marketplace de marketing: página comercial do escritório (`/software-para-escritorio-de-advocacia`) com aviso de que o sistema não substitui a análise jurídica.

## Importação de planilhas (assistente do dono)

- A seção fica em **Configurações → Importar dados** (`DataImportWizard`): upload → alvo → colunas → validação (dry-run) → prévia → confirmação → conclusão, com histórico de importações e botão de desfazer.
- **Multi-aba (fase 2):** o passo de alvo mostra **um card por tipo (10 alvos)** e, em planilha com várias abas, **uma escolha de tipo por aba**; o passo de colunas tem um **seletor de abas** e as opções são **por aba** (cada tipo tem as suas). O lote misto é importado na ordem de dependência entre os tipos.
- Modelos `.xlsx` **por tipo** (10) são baixáveis na etapa de upload.
- O assistente é do **dono**: a UI não deve sugerir importação para funcionário, e o backend exige `OWNER`/`MASTER_ADMIN`.
- A prévia é **somente leitura**: o passo de validação mostra quantas linhas entram, quantas são ignoradas e quantas são rejeitadas (com o nome da aba quando há várias), e nada é gravado antes de o dono confirmar.
- A UI não promete Notificações: a importação **não** envia mensagem, não convida para avaliação e não mexe em comissão/financeiro — as opções correspondentes aparecem na tela, mas **nada é disparado**.
- Reimportar o mesmo arquivo **não duplica**: o resultado mostra `importado(s)`, `ignorado(s)` e `rejeitado(s)` separadamente.
- "Desfazer" vale por 30 dias e remove só o que o lote criou e ninguém tocou depois (restaurando o que ele substituiu) — a UI mostra a mensagem do backend ("Nada foi removido: os registros foram alterados depois da importação") sem escondê-la.
- Só uma importação ativa por salão: se já houver um lote em andamento, a UI retoma esse lote e permite cancelá-lo pelo histórico.

## Importação por imagem (OCR)

- A foto entra pelo mesmo assistente de importação (upload → alvo → colunas → validação → prévia → confirmação). O backend lê o texto localmente (sem rede) e grava a tabela como o CSV do lote; **a imagem não é enviada para fora**.
- **Destino e mapeamento são do dono:** a foto não tem cabeçalho, então o passo de alvo mostra só os destinos que a foto pode atender (o servidor manda a lista, respeitando o segmento) e diz o que cada um exige da foto; no passo de colunas o dono diz qual coluna é qual campo.
- **Célula com leitura duvidosa vira "revisar":** o backend marca a célula pela confiança da leitura, a tela mostra o valor lido com a confiança e o motivo, e o dono **corrige o texto** ou **aceita como está**. A correção vai para o servidor (`PATCH /imports/:batchId/review`), que revalida o lote.
- **Confirmar só é liberado sem pendência:** enquanto houver célula pendente, o botão fica desabilitado e a tela diz quantas faltam — o backend também recusa a confirmação (409 `OCR_REVIEW_PENDING`).
- O badge da célula mostra o estado com **ícone e texto** ("revisar", "aceito", "corrigido"), porque a cor sozinha não diz o que aconteceu.
- Erro de importação é **específico**: a tela traduz o `code` do servidor (`OCR_DISABLED`, `OCR_QUEUE_FULL`, `OCR_IMAGE_TOO_LARGE`, `OCR_IMAGE_FORMAT_INVALID`, `OCR_IMAGE_LOW_RESOLUTION`, `OCR_TRAINEDDATA_MISSING`, `OCR_NO_TABLE`, `OCR_REVIEW_PENDING`) em uma mensagem que diz o que fazer; sem código conhecido vale a mensagem do servidor.

## Notificações

- WhatsApp/e-mail são opcionais: falha de gateway não deve quebrar a UI principal; painéis de health mostram estado.

## Assistente no WhatsApp (dono)

- A seção fica em **Configurações → WhatsApp** (`OwnerBotSection`): gera o código de vínculo, mostra o estado, o que o assistente sabe fazer por segmento e o histórico de ações.
- O código de vínculo é gerado pelo backend (6 caracteres, 10 minutos, uso único) e vale **apenas para o telefone cadastrado no estabelecimento** — a UI avisa quando o número vinculado é diferente do cadastrado.
- O selo **"via WhatsApp"** aparece no agendamento quando `source === 'WHATSAPP_OWNER_BOT'` (`AppointmentCalendar`).
- **Preferências** (`PreferencesPanel`): briefing/resumo com horário (`HH:MM`), alertas proativos por tipo (chips em `OWNER_BOT_ALERT_TYPES`) e tom — salvas via `PUT .../owner-bot/preferences` (upsert parcial, rascunho local em `prefsDraft` até "Salvar preferências").
- **Catálogo** (`CatalogPanel`): `GET .../owner-bot/catalog` devolve só os comandos do `businessSegment` do salão (`buildOwnerBotSegmentCatalog`), agrupados por categoria com a classe de risco.
- **Auditoria** (`ActionLogsPanel`): `GET .../owner-bot/action-logs` com filtros (`limit` ≤ 100, `from`, `to`, `commandId`, `riskClass`, `status`); rótulos via `ownerBotActionLabel`.
- **Bloquear/desbloquear**: ação sensível com modal de confirmação; altera `blocked` nas preferências e o painel passa a exibir o selo bloqueado com botão "Desbloquear".

## Controle master do WhatsApp

- O menu e as ações de mutação usam `internalPermissions` devolvido pelo `/auth/me` para `MASTER_ADMIN` (`utils/internalPermissions.ts`). Lista vazia = acesso total, mesma regra do backend; o backend continua sendo a fonte de verdade (403).
- **Pausar envios** (`outboundPaused`) é global: bloqueia todos os envios, inclusive OTP de login. O botão do overview só altera a configuração.
- **Instâncias**: só instâncias de salão têm **Reconectar** e **Deslogar**; reconexão exibe o QR code devolvido (`qrcodeBase64`). Erros de ação aparecem no diálogo, sem derrubar a tabela. A lista é paginada (`PaginationBar`, 20 por página) e mostra **Atualizar**; o estado `unreachable` (Evolution inacessível ou timeout) tem badge próprio, distinto de `close`, e tooltip com o motivo curto.
- **Filas**: contagens e jobs falhos por fila; fila indisponível (`available: false`) aparece como "fila indisponível" — nunca como zeros. Reprocessar/limpar exigem motivo e só valem para os estados permitidos pelo backend (reprocessar: `failed`; limpar: `failed`/`completed`).
- **Conversas**: filtro por salão e status, paginação e erro de ação inline (a tabela, os filtros e o diálogo continuam). "Transferir para humano" só aparece com `WHATSAPP_MANAGE` e usa o diálogo de motivo. Telefone sempre mascarado e o `context` cru da conversa nunca é exibido.
- **Logs do assistente**: filtro por salão, risco e status, com paginação; telefone sempre mascarado.
- **Falhas**: itens não reenviáveis (`retryable: false`) mostram botão **Reenviar** desabilitado, com tooltip do motivo (`notRetryableReason`) e selo "Não reenviável".
- **Salões**: seleção múltipla (até 50) com ações em lote de IA/assistente, sempre com motivo ≥10 caracteres; ações individuais também exigem motivo.
- **Falhas**: entregas e itens de outbox podem ser reenviados com motivo; entrega suprimida, de outro canal ou em estado terminal é recusada pelo backend (409/400).
- **Filas**: telefone aparece mascarado; reprocessar/limpar exige `WHATSAPP_MANAGE` e motivo.

## Tráfego do site (master)

- A tela `/master/traffic` exige `MASTER_ADMIN` e `internal:traffic:read`; a lista interna vazia mantém o acesso total legado, igual ao backend. O card “Pessoas que entraram” em `/master/overview` usa a mesma permissão e só monta consultas para `MASTER_ADMIN` autorizado. A rota por salão (`GET /api/barbershops/:id/traffic`) exige a **mesma** permissão quando o leitor é `MASTER_ADMIN` — o `OWNER` do próprio salão não passa por essa guarda.
- O beacon anônimo é opt-in (`VITE_TRAFFIC_BEACON_ENABLED=false` por padrão; `render.yaml` habilita a variável no build de produção e exige novo deploy), só roda em produção e respeita DNT/GPC no cliente.
- O payload contém somente um padrão de rota allowlisted e, quando existe, o host do referrer — nunca token, query ou fragmento. Páginas públicas de marketing/intenção comercial monitoradas: `/`, `/funcionalidades`, `/ia-preditiva`, `/agendamento`, `/dashboard`, `/sobre`, `/contato`, `/privacidade`, `/termos`, `/planos`, `/software-para-salao-de-beleza`, `/sistema-para-salao-de-beleza`, `/sistema-para-barbearia`, `/app-para-agendamento-de-salao`, `/sistema-para-fila-de-barbearia`, `/sistema-para-manicure`, `/sistema-para-lash-designer`, `/crm-para-salao-de-beleza`, `/controle-financeiro-para-salao`, `/software-para-escritorio-de-advocacia`. Também entram `/esqueci-senha`, `/s/:slug` e `/agendamento/:token`, sempre substituídos pelo padrão. Páginas de salão (`/queue/:id`, `/s/:slug`) são a exceção autorizada de identificador: enviam `salon` (ver seção “Visitas ao salão”). Rotas logadas (`/app`, `/master`, `/checkout` etc.) e rotas operacionais fora da lista não são enviadas; query e fragmento nunca fazem parte do payload.
- `daily_distinct` significa “visitantes distintos no dia”; `sum_of_daily_distinct` significa “soma dos visitantes distintos de cada dia”, em que a mesma pessoa pode ser contada em dias diferentes. A UI usa `totals.visitorsBasis` para explicar cada valor e não apresenta a soma semanal como pessoas únicas.
- O período anterior, as áreas, as origens e o CSV preservam os mesmos filtros ativos da tela.

## Visitas ao salão (dono)

- **Atribuição ao salão**: as páginas públicas `/queue/:id`, `/queue/:id/produtos/:productId` e `/s/:slug` enviam os campos `salon` (id/slug público, já presente na URL compartilhada — decisão de produto: não é dado pessoal), `salonType` (`id` = UUID do barbershop; `slug` = slug de organização — allowlist, forma derivada no cliente) e `kind` (abaixo). O visitante segue anônimo: nenhum cookie, localStorage, fingerprint, IP, user agent ou identificador persistente; `productId` concreto, token, query e fragmento nunca saem do frontend. Contrato completo em `docs/TRAFFIC_BEACON_BACKEND_CONTRACT.md` (inclui resolução de slug multiunidade — **decisão pendente** — e o aviso de pseudonimização só no servidor).
- **Visita × aba (`kind`)**: allowlist fixa `visit` | `tab`; valor ausente/inválido descarta o ping (payload ambíguo nunca sai). `kind:'visit'` é enviado **exatamente uma vez por carregamento** da página pública, com a aba inicial resolvida (inclusive deep link `?tab=`); `kind:'tab'` só quando o usuário **troca** de aba depois disso, nunca para a aba inicial. `/queue/:id` é auto-reportada pelo `useSalonTrafficTabBeacon` — o `TrafficBeaconListener` **não emite** para essa rota (elimina o ping duplicado); o listener continua deduplicando por pathname (mudança só de query não reenvia) e as refs do hook evitam o duplo disparo do StrictMode. `tab` só aceita a allowlist `queue`/`appointments`/`profile`; valor fora vira ausente.
- **Dono/equipe não contam**: o beacon de salão **não é enviado** quando a sessão autenticada tem `barbershopId` igual ao `salon` da URL (correspondência **clara** de id; em dúvida, envia). A leitura é do `authStorage` já existente — sem token na rede, sem storage novo, nenhum dado do usuário no payload. O beacon global (marketing) não é afetado. Correspondência por organização/slug não é possível no cliente (pendência documentada no contrato).
- **Guards idênticas ao beacon global**: flag `VITE_TRAFFIC_BEACON_ENABLED`, ambiente produção, host não-demo/dev/test/localhost e DNT/GPC desligam também o ping de salão.
- **Tela do dono**: seção “Visitas ao seu salão” na aba **Link Público** (`/app/link`) e card resumo na aba **Hoje** — visível só para `OWNER`/`MASTER_ADMIN` (mesma regra da aba Link; funcionário não vê, sem permissão nova). Períodos `day`/`week`/`month`/`3m`/`year` (janelas móveis, só `period` na query). Estados: loading, erro com retry, vazio (“Ainda sem visitas registradas”), coleta desativada (`beaconEnabled: false` → aviso e sem zeros), nota discreta de DNT/GPC e aproximação.
- `GET /api/barbershops/:id/traffic` está implementado no backend (dono do salão da rota; `MASTER_ADMIN` precisa de `internal:traffic:read`, igual à tela `/master/traffic`). O relatório é recurso pago e o tratamento do erro diferencia pelo `code` da resposta: **402 `SUBSCRIPTION_REQUIRED`** → mensagem “Sua assinatura está vencida. Renove o plano para ver as visitas ao seu salão.”, link para `/planos` e **sem** botão de retry (repetir a requisição não resolve); **403 `CPF_BLOCKED`** → mensagem neutra de acesso bloqueado (“O acesso aos dados do seu salão está bloqueado…”), **sem** link de renovação e **sem** retry (renovar o plano não resolve esse bloqueio); demais erros → mensagem genérica com retry. O redirecionamento global (`AccessBlockedListener` → `/bloqueado`) continua valendo; a mensagem específica é o fallback para rotas isentas de redirecionamento.

## Aparência da página pública (tema)

- Tema via CSS vars escopadas no wrapper `[data-ag-shop-theme]`: família canônica `--shop-*` (por variante) + espelho legado `--ag-*`; as utilities do Tailwind resolvem `var(--shop-x, var(--ag-x))` (`styles/tokens.css`). Variantes `light`/`dark` por salão (`darkColors`/`lightColors` no payload; `lightColors` nula é gerada no cliente via `generateVariantColors`, mesmo gerador do back) e `mode` do dono (`AUTO` segue `prefers-color-scheme`; `LIGHT`/`DARK` força). Padrão sem tema salvo = visual dark atual (`PAGE_THEME_DEFAULTS` em `src/shared/pageThemeDefaults.ts`, espelho do backend via `npm run theme:mirror`).
- Contraste WCAG AA: texto/fundo, texto/cartão, texto secundário e texto do botão são **bloqueantes** no Salvar — em qualquer variante, materializada ou gerada — no front e no back (`pageThemeContrast.ts`). O texto sobre o destaque escolhe entre preto e branco pelo maior contraste, garantindo ≥4.5:1 para qualquer cor hexadecimal válida. A cor de destaque contra fundo/cartão abaixo de 3:1 é apenas um **aviso não bloqueante**: a página pública usa os tokens `--shop-accent-active-*` (destaque + `accent-fg` quando utilizável; cartão + texto primário + indicador quando não), e o foco usa o token `--shop-focus` para continuar visível. O editor permite salvar. As cores são editadas na variante ativa da prévia (toggle Claro|Escuro, travado quando o Modo força a variante); sem token de owner, o painel mostra estado somente-leitura.
- A prévia responsiva usa **container queries**, não a largura da janela do navegador: a página real se comporta como antes, a tela Mobile tem 390×823 px lógicos e a Desktop 1024×1100 px, ambas com rolagem própria. Assim, tipografia, cabeçalho e grade mudam pelo espaço realmente disponível dentro da moldura.
- Capa: aceita QUALQUER medida/proporção — validação instantânea no front só de tipo (JPEG/PNG/WebP; GIF/SVG rejeitados); medida fora do ideal vira aviso suave não-bloqueante. Recorte 16:9 + ponto focal (`coverFocalX/Y`, editor arrastável com setas do teclado) aplicados na entrega pelo helper único `src/shared/coverImage.ts` (`c_fill,ar_16:9,g_auto|g_xy_center,f_auto,q_auto`, srcset sem ampliar além do `coverWidth/Height` do back; OG `w_1200,h_630,c_fill,f_jpg,q_auto` também sem ampliar); overlay 0–80; envio direto assinado ao Cloudinary com progresso/cancelamento (multipart via backend mantido como fallback).
- Anti-FOUC: `PublicHome` aplica o tema o quanto antes carregado (`usePageTheme` com cache por módulo; `clearPageThemeCache()` para testes).

## Biblioteca de fotos e galeria do perfil

- O seletor "Escolher foto" (`PostEditor.tsx`) é minimalista: **sem checkbox, sem filtro "Todas | Galeria" e sem estrela**.
- O seletor e o editor de posts reutilizam a **biblioteca de mídia**; a sub-aba "Galeria do perfil" (`GalleryManager.tsx`) lista e envia as fotos marcadas com `inGallery: true`. Posts e fotos da galeria aparecem juntos na área **Publicações** do perfil público.
- `postsApi.uploadMedia` envia `inGallery` no FormData, mas o back grava `inGallery: true` em todo upload (regra única do backend); `listMedia` filtra pela flag e `updateMedia` alterna a foto na galeria. O back recusa com **400** ("Sua galeria já tem 30 fotos. Remova uma foto para enviar outra.") quando a galeria está cheia e o front mostra a mensagem do backend no toast de erro.
- Excluir a foto apaga o registro no back → ela some da área Publicações do perfil. O backfill das fotos antigas (limite 30 por salão, mais recentes primeiro) está em `backend/docs/agents/BUSINESS_RULES.md`.
- Perfil (`ShopProfile.tsx`): as abas internas são somente **Publicações | Sobre**. A grade unificada combina `posts` com `socialApi.gallery(salonId)` (`useSalonSocial`), em ordem cronológica decrescente (`publishedAt ?? createdAt` nos posts e `createdAt` nas fotos). O feed público expõe `primaryMediaId`/`secondaryMediaId`; junto com a URL, esses identificadores evitam repetir a mesma mídia. Há um contador único e fotos avulsas usam o mesmo modal/visualizador das publicações. O link legado `?tab=fotos` abre o perfil já em Publicações.

## Posts (formato da arte)

- Grade unificada do perfil: usa 3 colunas no mobile e 4 a partir de 768 px, sem depender da largura da janela. Tile **com imagem** mantém célula **4:5** (`aspect-[4/5]` + `bg-surface-2` em `ProfileSections.tsx`), sem cortar arte antiga — `object-cover` **só** no formato 4:5; 1:1 e 9:16 aparecem inteiros (`object-contain`, com as barras da célula nas laterais/base). Fotos avulsas também ocupam células 4:5. Tile **somente textual** é quadrado (`aspect-square`), limita o título e deixa curtidas/comentários no rodapé em linha própria. O detalhe do post mostra a arte inteira (`object-contain` + `max-h-[70vh]` em `PostDetail.tsx`).
- No Design v3, o formato inicial é **4:5** (`portrait`) e pode ser alterado entre 1:1, 4:5 e 9:16. A escolha manual fica registrada (`formatTouched`) e prevalece sobre o default.
- Trocar de estilo no seletor do Design v3 preserva `designContent` e `designOverrides`; a prévia é recalculada pelo endpoint Design v3.
- **Bloco sem dado não renderiza e não reserva espaço.** A regra é do motor (`_design/resolve.ts`, `primitives/text.ts`); no front, `designReducer.compactDesignContent()` omite strings vazias e blocos sem dado do payload, e os painéis comerciais só aparecem quando o servidor declara suporte (`design.commercialBlocks`). A UI **não** exibe "indisponível" em lugar nenhum do editor.
- OG da capa (`buildCoverOgUrl`): `w_1200,h_630,c_fill` + focal, largura limitada ao original (nunca amplia), **`f_jpg,q_auto`** — PNG a ~900 KB passava do limite de 300 KB aceito para `og:image`; JPEG fica em ~80 KB.

## Compartilhamento público (`/s/salon/:id`)

- O link que o dono compartilha é `${VITE_PUBLIC_SITE_URL}/s/salon/:id` (`buildProfileShareUrl` em `src/features/shop/PostDetail.tsx`). A rota `/queue/:id?tab=profile` continua sendo o destino **interno** do app (é para lá que a página de compartilhamento redireciona), não o link compartilhado.
- O backend serve `GET /s/salon/:id` **fora do prefixo `/api`**: HTML com `<title>`, canonical e `og:url` lidos da env `PUBLIC_APP_URL` (que deve valer **a mesma origem** de `VITE_PUBLIC_SITE_URL`), tags Open Graph/Twitter e um `meta refresh` + link de fallback. O corpo é mínimo e acessível (`<main>`, `<h1>` "Abrindo o perfil...", link visível, fundo escuro `#0b1220`) — por isso também nenhum `<script>` inline: a CSP de produção do back não tem `unsafe-inline`. Salão inexistente ou inativo → 404 HTML com `noindex`; respostas 200/404 saem com `Cache-Control: public, max-age=300` (404: 60 s), `ETag` e `304` para `If-None-Match`, e `HEAD` devolve os mesmos cabeçalhos sem corpo.
- `og:image`: com capa usa o recorte Cloudinary 1200×630 JPEG (`f_jpg,q_auto` + focal, largura limitada ao original — mesmo espelho do `buildCoverOgUrl` do front); sem capa aponta para `<PUBLIC_API_URL>/api/barbershops/:id/page-theme/og-image`. A base vem da env do back `PUBLIC_API_URL` (sem ela, **só fora de produção** a origem da requisição é usada; em produção cai para `PUBLIC_APP_URL` e, sem nenhuma, o `og:image` é omitido — a API avisa no boot).
- **Rewrite obrigatório no host do frontend** — sem ele o catch-all da SPA engole `/s/salon/:id` e o crawler lê o `index.html` sem meta tags. Regras acima do catch-all, **mantidas comentadas até a URL pública do backend ser confirmada**:
  - Render (`render.yaml`): `- type: rewrite` com `source: /s/*` e `destination: https://<backend>/s/*`.
  - Netlify/Cloudflare (`public/_redirects`): `/s/*  https://<backend>/s/*  200`.
- CORS fica restrito ao escopo `/api` (`corsOptions.ts`, registrado em `routes/api.ts`): `/s/salon/:id`, `/health` e `/docs` não emitem cabeçalhos CORS (`app.security.spec.ts` no back cobre os dois lados).

### Ativação em staging (obrigatória antes de produção)

Não descomentar a regra sem confirmar a URL pública do backend **e** rodar estes testes no staging (todos contra o host do front, não do back):

1. `curl -s https://<front>/s/salon/<id> | head -30` → precisa conter `<title>`, `og:url` e `<meta http-equiv="refresh"`. Se vier o `index.html` da SPA (`<div id="root">`), a regra não está ativa ou está **depois** do catch-all.
2. `curl -sI https://<front>/s/salon/<id>` → `content-type: text/html` + cabeçalhos do back (`etag`, `cache-control: public, max-age=300`); em `id` inexistente → `404` com HTML (não 200 da SPA).
3. `curl -s https://<front>/s/salon/<id> | grep -o 'property="og:image" content="[^"]*"'` e depois `curl -sI <valor>` → `200` (isso valida também a origem de `/api`/`PUBLIC_API_URL`; sem capa, a URL do back precisa ser alcançável de fora).
4. Ferramenta de preview (Facebook Sharing Debugger / opengraph.xyz) na URL do staging → título + imagem aparecem.
5. Só então publicar a URL real em `render.yaml`/`_redirects` e repetir os 4 testes em produção.

## Contexto seguro (APIs restritas a HTTPS)

O navegador só expõe algumas APIs em **contexto seguro**: origem `https://` ou loopback (`localhost`, `127.0.0.1`, `::1`). Em `http://` não-loopback a propriedade **não existe** (a interface é omitida do objeto), e chamá-la lança `TypeError`.

### Regra

- Nenhum código do app pode depender de API restrita a contexto seguro sem guarda (`typeof x === 'function'` / `?.`) **ou** fallback equivalente.
- `crypto.getRandomValues` **não** é restrita: é a alternativa sempre disponível para gerar id/aleatoriedade. `crypto.randomUUID()` é restrita.
- Consequência prática: em `http://` não-loopback, `readClientId` rodava no boot (`useState(readClientId)` no `SchedulingContext`) e derrubava a árvore inteira — **app em branco** (corrigido nesta entrega).

### Corrigido nesta entrega

- `readClientId` (`src/utils/clientIdStorage.ts`): `crypto.randomUUID()` → `TypeError` no boot. Fallback: UUID v4 montado com `crypto.getRandomValues`. Regressão coberta em `src/utils/clientIdStorage.test.ts` e `src/contexts/SchedulingContext.test.tsx`.

### Inventário — registrado, **não corrigido** nesta entrega

| Onde                                           | API                             | Quando roda                                                 | Efeito em `http://` não-loopback                                                               |
| ---------------------------------------------- | ------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/pages/CheckoutPage.tsx:122-124`           | `crypto.randomUUID()`           | **a cada render** do checkout (`useRef` com objeto literal) | `TypeError` → página do checkout quebrada                                                      |
| `src/pages/CheckoutPage.tsx:320`               | `crypto.randomUUID()`           | ação do usuário (nova tentativa PIX)                        | `TypeError`                                                                                    |
| `src/infra/subscriptionsApi.ts:156,164`        | `crypto.randomUUID()`           | ação do usuário (assinar / cartão de trial)                 | `TypeError` ao assinar                                                                         |
| `src/infra/paymentsApi.ts:87`                  | `crypto.randomUUID()`           | ação do usuário (estorno)                                   | `TypeError` no estorno                                                                         |
| `src/infra/notificationsApi.ts:149,197`        | `crypto.randomUUID()`           | ação do usuário                                             | `TypeError` na requisição                                                                      |
| `src/features/team/TeamManager.tsx:67`         | `crypto.randomUUID()`           | ação do usuário (convidar membro)                           | `TypeError` ao criar membro                                                                    |
| `src/pages/CheckoutPage.tsx:409`               | `navigator.clipboard.writeText` | ação do usuário (copiar PIX)                                | `TypeError` **não tratado** (sem guarda nem `try/catch`)                                       |
| `src/features/showcase/PublicLinkPanel.tsx:60` | `navigator.clipboard.writeText` | ação do usuário (copiar link)                               | `TypeError` **não tratado** (o `try/catch` do `handleShare` cobre só o ramo `navigator.share`) |

### Inventário — uso já seguro (guarda presente)

| Onde                                                    | API                             | Guarda                                                   |
| ------------------------------------------------------- | ------------------------------- | -------------------------------------------------------- |
| `src/infra/apiClient.ts:112`                            | `navigator.locks`               | `locks?.request` → cai no fallback sem lock              |
| `src/components/infra/ErrorBoundary.tsx:43`             | `navigator.clipboard.writeText` | `try/catch` (silencia)                                   |
| `src/features/referrals/ShareReferralButton.tsx:25,36`  | `navigator.clipboard.writeText` | `try/catch` (silencia; perde só o feedback de "copiado") |
| `src/features/settings/useOwnerBotSection.ts:95`        | `navigator.clipboard.writeText` | `?.`                                                     |
| `src/features/settings/SalonWhatsAppConnection.tsx:254` | `navigator.clipboard.writeText` | `?.`                                                     |
| `src/features/referrals/ShareReferralButton.tsx:14,18`  | `navigator.share`               | `!!navigator.share`                                      |
| `src/features/showcase/PublicLinkPanel.tsx:65`          | `navigator.share`               | `if (navigator.share)`                                   |

## Pendências documentais

Divergências código ↔ regra de produto aprovada devem ser listadas como pendência **sem** alterar comportamento nesta entrega só documental.

- As linhas marcadas como **não corrigido** na seção "Contexto seguro" acima ficam pendentes de correção em PR próprio: hoje só o boot (`readClientId`) quebraria o app em `http://` não-loopback; os demais pontos falham **na ação do usuário** ou **na página do checkout**, e nenhum deles derruba a SPA inteira.
