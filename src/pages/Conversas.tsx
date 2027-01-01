import { useBeleza } from './beleza';
import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  LuCalendarDays,
  LuChevronLeft,
  LuPaperclip,
  LuPhone,
  LuSendHorizontal,
  LuSmile,
  LuVideo,
  LuPackage,
  LuScissors,
  LuSettings,
  LuStar,
  LuStore,
  LuUsers,
  LuWallet,
} from 'react-icons/lu';
import { PainelReal } from './PainelReal';

interface Msg { t: string; meu?: boolean; foto?: string; opcoes?: string[] }
// "meu" é quem segura o celular: aparece à direita, em verde.
const conversas: { titulo: string; msgs: Msg[] }[] = [
  { titulo: 'O dono marca para o cliente', msgs: [
    { t: 'marcar João sexta 15h corte + barba', meu: true },
    { t: 'João, sexta às 15h, corte + barba com o Rafael. Confirma?', opcoes: ['Confirmar', 'Mudar horário'] },
    { t: 'Confirmar', meu: true },
    { t: '✅ Horário marcado. Quer avisar o João?', opcoes: ['Avisar cliente'] },
    { t: 'Avisar cliente', meu: true },
    { t: 'Pronto, enviei a confirmação para o João.' },
  ] },
  { titulo: 'O cliente remarca com o salão', msgs: [
    { t: 'Oi, João! Seu horário na barbearia é sexta às 15h.', foto: 'barbearia', opcoes: ['Confirmar', 'Remarcar'] },
    { t: 'Remarcar', meu: true },
    { t: 'Sem problema. Qual fica melhor?', opcoes: ['Sexta às 17h', 'Sábado às 10h'] },
    { t: 'Sábado às 10h', meu: true },
    { t: '✅ Remarcado para sábado às 10h. Até lá!' },
  ] },
  { titulo: 'O dono consulta o robô', msgs: [
    { t: 'agenda', meu: true },
    { t: '📅 Hoje\n09:00 Ana\n10:30 Júlia\n14:00 Marcos' },
    { t: 'fila', meu: true },
    { t: '👥 2 pessoas esperando\nPróximo: Lucas Costa', opcoes: ['Chamar próximo', 'Ver fila'] },
    { t: 'Chamar próximo', meu: true },
    { t: 'Pronto, Lucas foi chamado.' },
  ] },
  // Comandos e respostas do bot (backend: whatsappOwnerBot/commands/financialCommands.ts), com valores fictícios
  { titulo: 'O dono cuida das finanças', msgs: [
    { t: 'faturamento de hoje', meu: true },
    { t: 'Faturamento de hoje:\n• Dinheiro: R$\u00a0180,00\n• Pix: R$\u00a0320,00\n• Cartão: R$\u00a0250,00\n• Atendimentos concluídos: 12\n• Ticket médio: R$\u00a062,50' },
    { t: 'gastei R$\u00a080 de produto', meu: true },
    { t: 'Registro: Lançar despesa de R$\u00a080,00 — produto\n\nConfirma? Responda 1-Sim ou 2-Não.' },
    { t: '1', meu: true },
    { t: 'Despesa lançada: produto — R$\u00a080,00.' },
    { t: 'a Maria pagou 50 do fiado', meu: true },
    { t: 'Como Maria Souza pagou? Responda: Pix, Dinheiro, Crédito ou Débito.' },
    { t: 'pix', meu: true },
    { t: 'Registro: Registrar pagamento de R$\u00a050,00 (Pix) do fiado de Maria Souza\n\nConfirma? Responda 1-Sim ou 2-Não.' },
    { t: '1', meu: true },
    { t: 'Pagamento de R$\u00a050,00 registrado. Maria Souza ainda deve R$\u00a030,00.' },
    { t: 'fechar o caixa de hoje', meu: true },
    { t: 'Com quanto em dinheiro o caixa começou hoje (troco)? Se começou vazio, responda 0.' },
    { t: '100', meu: true },
    { t: 'Conte o dinheiro da gaveta agora, com o troco. Quanto tem?' },
    { t: '280', meu: true },
    { t: 'Registro: Fechar o caixa de hoje\n• Deveria ter na gaveta: R$\u00a0280,00\n• Você contou: R$\u00a0280,00\n• Diferença: nenhuma ✅\n\n⚠️ Esta ação é sensível. Para confirmar, digite CONFIRMAR.' },
    { t: 'CONFIRMAR', meu: true },
    { t: 'Caixa de hoje fechado.\n• Contado: R$\u00a0280,00\n• Diferença: nenhuma ✅' },
  ] },
  { titulo: 'O cliente recebe o lembrete', msgs: [
    { t: 'Oi, Ana! Sua massagem é amanhã às 10h30.', foto: 'spa', opcoes: ['Confirmar', 'Remarcar'] },
    { t: 'Confirmar', meu: true },
    { t: 'Combinado. Até amanhã! 💆' },
    { t: 'Como foi o seu atendimento?' },
    { t: '⭐⭐⭐⭐⭐ Amei!', meu: true },
  ] },
];

const paraSalao = (t: string) =>
  t.replace(/o João/g, 'a Júlia').replace(/João/g, 'Júlia').replace(/corte \+ barba/g, 'mão + pé')
    .replace('o Rafael', 'a Marina').replace('na barbearia', 'no salão').replace('Lucas Costa', 'Ana Martins').replace('Lucas foi chamado', 'Ana foi chamada');

const Celular = ({ msgs, altura }: { msgs: Msg[]; altura: string }) => {
  const beleza = useBeleza();
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { amount: 0.4 });
  const parado = useReducedMotion();
  const [n, setN] = useState(1);
  const digitando = !parado && n < msgs.length && !msgs[n].meu;

  useEffect(() => {
    if (parado || !visivel) return;
    const t = window.setTimeout(
      () => setN(v => (v >= msgs.length ? 1 : v + 1)),
      n >= msgs.length ? 4000 : msgs[n - 1].t.length > 90 ? 2800 : 1300
    );
    return () => window.clearTimeout(t);
  }, [n, visivel, parado, msgs]);

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-[310px]">
      <span aria-hidden className="absolute -left-[3px] top-24 h-12 w-[3px] rounded-l bg-neutral-600" />
      <span aria-hidden className="absolute -right-[3px] top-32 h-16 w-[3px] rounded-r bg-neutral-600" />
      <div className="rounded-[3rem] border border-white/25 bg-gradient-to-b from-neutral-700 to-neutral-900 p-[7px] shadow-2xl shadow-emerald-500/20">
        <div className={`relative flex flex-col overflow-hidden rounded-[2.6rem] bg-[#0b141a] text-[13px] text-neutral-100 ${altura}`}>
          <span aria-hidden className="absolute left-1/2 top-2 z-20 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
          <div className="z-10 bg-[#202c33]">
            <p aria-hidden className="flex justify-between px-7 pt-2.5 text-[10px] font-semibold">
              <span>9:41</span>
              <span>5G</span>
            </p>
            <div className="flex items-center gap-2 px-3 pb-2.5 pt-2">
              <LuChevronLeft aria-hidden className="h-5 w-5 text-sky-400" />
              <img src={beleza ? '/bot-agendaja-rosa.webp' : '/bot-agendaja.webp'} alt="" className="h-9 w-9 rounded-full object-cover" />
              <div className="flex-1">
                <p className="font-semibold leading-tight">Bot AgendaJá</p>
                <p className="text-[11px] text-emerald-400">{digitando ? 'digitando…' : 'online'}</p>
              </div>
              <LuVideo aria-hidden className="h-5 w-5 text-sky-400" />
              <LuPhone aria-hidden className="mr-2 h-4 w-4 text-sky-400" />
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-end gap-2 overflow-hidden bg-[radial-gradient(rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:14px_14px] p-3">
            {msgs.slice(0, parado ? msgs.length : n).map((m, i) => (
              <motion.div
                layout
                key={i}
                initial={{ opacity: 0, y: 16, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`max-w-[85%] shrink-0 overflow-hidden rounded-2xl shadow ${m.meu ? 'self-end rounded-tr-sm bg-[#005c4b]' : 'self-start rounded-tl-sm bg-[#202c33]'}`}
              >
                {m.foto && (
                  <img src={`/categorias/${beleza && m.foto === 'barbearia' ? 'cabeleireiro' : m.foto}-banner.webp`} alt="" className="aspect-video w-full object-cover" />
                )}
                <p className="whitespace-pre-line px-3 pt-2 leading-snug">{beleza ? paraSalao(m.t) : m.t}</p>
                <p className="px-2 pb-1 text-right text-[10px] text-neutral-400">
                  14:{10 + i} {m.meu && <span className="text-sky-400">✓✓</span>}
                </p>
                {m.opcoes?.map(o => (
                  <p key={o} className="border-t border-white/10 py-2 text-center font-medium text-sky-400">
                    {o}
                  </p>
                ))}
              </motion.div>
            ))}
            {digitando && (
              <div className="flex shrink-0 gap-1 self-start rounded-2xl bg-[#202c33] px-3 py-3" aria-hidden>
                {[0, 1, 2].map(d => (
                  <motion.span key={d} className="h-2 w-2 rounded-full bg-neutral-400" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d * 0.15 }} />
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 px-3 pb-2 pt-2" aria-hidden>
            <span className="flex flex-1 items-center gap-2 rounded-full bg-[#202c33] px-3 py-2 text-neutral-500">
              <LuSmile className="h-4 w-4" />
              <span className="flex-1">Mensagem</span>
              <LuPaperclip className="h-4 w-4" />
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-500 text-black">
              <LuSendHorizontal className="h-4 w-4" />
            </span>
          </div>
          <span aria-hidden className="mx-auto mb-2 h-1 w-24 shrink-0 rounded-full bg-white/60" />
        </div>
      </div>
    </div>
  );
};

const explicacoes = [
  'Escreva o nome, o dia e o serviço. O bot monta o horário, pede sua confirmação e avisa o cliente.',
  'O cliente toca em Remarcar e escolhe outro horário na própria conversa.',
  'Mande "agenda" ou "fila" e acompanhe o dia sem abrir o painel.',
  'Consulte o faturamento, lance despesas, receba fiado e feche o caixa conversando. O bot pede confirmação antes de gravar.',
  'O lembrete chega antes do horário. O cliente confirma e depois avalia o atendimento.',
];

// No computador, a tela fica presa e a rolagem troca de celular
const Passeio = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [ativo, setAtivo] = useState(0);
  const parado = useReducedMotion();
  const fundo = useTransform(scrollYProgress, [0, 1], [120, -120]);
  const frente = useTransform(scrollYProgress, [0, 1], [-70, 90]);

  useMotionValueEvent(scrollYProgress, 'change', v =>
    setAtivo(Math.max(0, Math.min(conversas.length - 1, Math.floor(v * conversas.length))))
  );

  const irPara = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const percurso = el.offsetHeight - window.innerHeight;
    const topo = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: topo + (percurso * (i + 0.5)) / conversas.length, behavior: 'smooth' });
  };

  return (
    <div ref={ref} className="hidden h-[450vh] lg:block">
      <div className="sticky top-16 grid h-[calc(100svh-4rem)] grid-cols-2 items-center gap-10">
        <ol className="space-y-2">
          {conversas.map((c, i) => (
            <li key={c.titulo}>
              <button
                type="button"
                aria-current={i === ativo}
                onClick={() => irPara(i)}
                className={`w-full border-l-2 py-2 pl-5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 ${i === ativo ? 'border-emerald-400 text-white' : 'border-white/10 text-neutral-500 hover:text-neutral-300'}`}
              >
                <span className={`block font-bold transition-all ${i === ativo ? 'text-2xl' : 'text-lg'}`}>{c.titulo}</span>
                {i === ativo && <span className="mt-1 block max-w-sm text-neutral-400">{explicacoes[i]}</span>}
              </button>
            </li>
          ))}
        </ol>
        <div className="relative">
          <motion.div aria-hidden style={{ y: parado ? 0 : fundo }} className="absolute left-1/2 top-1/2 -ml-48 -mt-48 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.2),transparent)]" />
          <motion.div aria-hidden style={{ y: parado ? 0 : frente }} className="absolute left-1/2 top-1/2 -ml-[13rem] -mt-[13rem] h-[26rem] w-[26rem] rounded-full border border-emerald-400/20" />
          <AnimatePresence mode="wait">
            <motion.div
              key={ativo}
              initial={{ opacity: 0, y: 80, rotate: 4, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, y: -80, rotate: -4, scale: 0.94 }}
              transition={{ duration: 0.3 }}
              className="relative"
            >
              <Celular msgs={conversas[ativo].msgs} altura="h-[min(600px,calc(100svh-7rem))]" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

// Recursos e frases tirados do catálogo de comandos do bot (backend: whatsappOwnerBot/commands)
const grupos = [
  { Icone: LuCalendarDays, nome: 'Agenda e fila', itens: ['Agenda do dia e da semana', 'Horários livres', 'Marcar, remarcar e cancelar', 'Check-in, falta e próximo da fila', 'Lista de espera', 'Reenviar lembrete'] },
  { Icone: LuWallet, nome: 'Financeiro', itens: ['Faturamento e ticket médio', 'Caixa do dia e fechamento', 'Despesas, lucro e margem', 'Comissões e metas', 'Fiado: cobrar e receber', 'Pacotes, vouchers e cupons'] },
  { Icone: LuUsers, nome: 'Clientes', itens: ['Buscar e cadastrar', 'Histórico e última visita', 'Melhores clientes', 'Pacotes e créditos', 'Enviar mensagem', 'Atualizar nome e telefone'] },
  { Icone: LuStore, nome: 'Loja', itens: ['Abrir e fechar a loja', 'Pausar fila e agendamentos', 'Mudar o horário de hoje', 'Avisar os clientes do dia', 'Encerrar o que ficou aberto'] },
  { Icone: LuScissors, nome: 'Equipe e serviços', itens: ['Quem está trabalhando', 'Ranking e comissão', 'Folgas e ausências', 'Preço e duração dos serviços', 'Criar, ativar e desativar serviço', 'Combos e pacotes'] },
  { Icone: LuPackage, nome: 'Estoque e notas', itens: ['Consultar estoque', 'Itens acabando', 'Produtos mais vendidos', 'Emitir e cancelar NFS-e', 'Reenviar nota ao cliente'] },
  { Icone: LuStar, nome: 'Reputação', itens: ['Nota média e avaliações', 'Pedir avaliação', 'Campanha para clientes sumidos'] },
  { Icone: LuSettings, nome: 'Conta', itens: ['Menu e passo a passo', 'Status do plano', 'Histórico de ações', 'Alertas e preferências', 'Trocar de unidade', 'Bloquear ou desvincular o número'] },
];

export const Conversas: React.FC = () => (
  <section id="whatsapp" className="mt-40 scroll-mt-28">
    <h2 className="text-3xl font-bold">Seu negócio resolve pelo WhatsApp</h2>
    <p className="mt-2 text-neutral-400">Conversas ilustrativas.</p>
    <Passeio />
    <div className="mt-12 space-y-20 lg:hidden">
      {conversas.map((c, i) => (
        <motion.div key={c.titulo} initial={{ opacity: 0, y: 60 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }}>
          <p className="text-center text-xl font-bold">{c.titulo}</p>
          <p className="mx-auto mb-6 mt-1 max-w-xs text-center text-neutral-400">{explicacoes[i]}</p>
          <Celular msgs={c.msgs} altura="h-[540px]" />
        </motion.div>
      ))}
    </div>

    <PainelReal />

    <h3 className="mt-24 text-3xl font-bold">Mandou mensagem, está feito</h3>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {grupos.map((x, i) => (
        <motion.article key={x.nome} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 4) * 0.1 }} whileHover={{ y: -6 }}
          className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/10 to-transparent p-5">
          <x.Icone aria-hidden className="h-7 w-7 text-emerald-400" />
          <h4 className="mt-2 font-bold">{x.nome}</h4>
          <ul className="mt-3 space-y-2 text-sm text-neutral-400">{x.itens.map((t) => <li key={t}><span className="text-emerald-400">✓ </span>{t}</li>)}</ul>
        </motion.article>
      ))}
    </div>
    <p className="mt-6 text-sm text-neutral-500">Os recursos disponíveis variam conforme o plano, o tipo de negócio e a permissão de quem envia.</p>
  </section>
);
