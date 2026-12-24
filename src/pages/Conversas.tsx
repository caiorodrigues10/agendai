import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import {
  LuCalendarDays,
  LuPackage,
  LuScissors,
  LuSettings,
  LuStar,
  LuStore,
  LuUsers,
  LuWallet,
} from 'react-icons/lu';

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
  { titulo: 'O cliente recebe o lembrete', msgs: [
    { t: 'Oi, Ana! Sua massagem é amanhã às 10h30.', foto: 'spa', opcoes: ['Confirmar', 'Remarcar'] },
    { t: 'Confirmar', meu: true },
    { t: 'Combinado. Até amanhã! 💆' },
    { t: 'Como foi o seu atendimento?' },
    { t: '⭐⭐⭐⭐⭐ Amei!', meu: true },
  ] },
];

const Celular = ({ titulo, msgs }: (typeof conversas)[number]) => {
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { amount: 0.4 });
  const parado = useReducedMotion();
  const [n, setN] = useState(1);
  const digitando = !parado && n < msgs.length && !msgs[n].meu;

  useEffect(() => {
    if (parado || !visivel) return;
    const t = window.setTimeout(() => setN((v) => (v >= msgs.length ? 1 : v + 1)), n >= msgs.length ? 4000 : 1500);
    return () => window.clearTimeout(t);
  }, [n, visivel, parado, msgs.length]);

  return (
    <div ref={ref} className="mx-auto w-full max-w-[300px]">
      <div className="rounded-[2.8rem] border border-white/20 bg-neutral-800 p-2 shadow-2xl shadow-emerald-500/10">
        <div className="flex h-[560px] flex-col overflow-hidden rounded-[2.3rem] bg-[#0b141a] text-[13px] text-neutral-100">
          <div className="z-10 flex items-center gap-3 bg-[#202c33] px-4 pb-3 pt-5">
            <img src="/bot-agendaja.webp" alt="" className="h-9 w-9 rounded-full object-cover" />
            <div>
              <p className="font-semibold">Bot AgendaJá</p>
              <p className="text-[11px] text-emerald-400">{digitando ? 'digitando…' : 'online'}</p>
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-end gap-2 overflow-hidden bg-[radial-gradient(rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:14px_14px] p-3">
            {msgs.slice(0, parado ? msgs.length : n).map((m, i) => (
              <motion.div layout key={m.t} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`max-w-[85%] shrink-0 overflow-hidden rounded-xl shadow ${m.meu ? 'self-end rounded-tr-none bg-[#005c4b]' : 'self-start rounded-tl-none bg-[#202c33]'}`}>
                {m.foto && <img src={`/categorias/${m.foto}-banner.webp`} alt="" className="aspect-video w-full object-cover" />}
                <p className="whitespace-pre-line px-3 pt-2 leading-snug">{m.t}</p>
                <p className="px-2 pb-1 text-right text-[10px] text-neutral-400">
                  14:{10 + i} {m.meu && <span className="text-sky-400">✓✓</span>}
                </p>
                {m.opcoes?.map((o) => <p key={o} className="border-t border-white/10 py-2 text-center font-medium text-sky-400">{o}</p>)}
              </motion.div>
            ))}
            {digitando && (
              <div className="flex shrink-0 gap-1 self-start rounded-xl bg-[#202c33] px-3 py-3" aria-hidden>
                {[0, 1, 2].map((d) => <motion.span key={d} className="h-2 w-2 rounded-full bg-neutral-400" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d * 0.15 }} />)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 bg-[#0b141a] px-3 pb-4 pt-2" aria-hidden>
            <span className="flex-1 rounded-full bg-[#202c33] px-4 py-2 text-neutral-500">Mensagem</span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-500 text-black">➤</span>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center font-semibold">{titulo}</p>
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
    <h2 className="text-3xl font-bold">Tudo conversa pelo WhatsApp</h2>
    <p className="mt-2 text-neutral-400">Conversas ilustrativas.</p>
    <div className="mt-12 grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      {conversas.map((c) => <Celular key={c.titulo} {...c} />)}
    </div>

    <h3 className="mt-24 text-3xl font-bold">Tudo que você faz por mensagem</h3>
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
