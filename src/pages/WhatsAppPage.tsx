import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { MarketingLayout, MARKETING_WRAPPER } from '../layouts/marketing/MarketingLayout';
import { trialCampaign } from '../marketing/trialCampaign';

// Recursos e frases tirados do catálogo de comandos do bot (backend: whatsappOwnerBot/commands)
const grupos = [
  { icone: '📅', nome: 'Agenda e fila', frase: 'agenda de hoje', resposta: 'Hoje: 09:00 Lucas · 10:30 Ana · 14:00 Pedro', itens: ['Agenda do dia e da semana', 'Horários livres', 'Marcar, remarcar e cancelar', 'Check-in, falta e próximo da fila', 'Lista de espera', 'Reenviar lembrete'] },
  { icone: '💰', nome: 'Financeiro', frase: 'faturamento de hoje', resposta: 'Entrou R$ 840 em 12 atendimentos', itens: ['Faturamento e ticket médio', 'Caixa do dia e fechamento', 'Despesas, lucro e margem', 'Comissões e metas', 'Fiado: cobrar e receber', 'Pacotes, vouchers e cupons'] },
  { icone: '👥', nome: 'Clientes', frase: 'clientes sumidos', resposta: '3 clientes não vêm há um tempo', itens: ['Buscar e cadastrar', 'Histórico e última visita', 'Melhores clientes', 'Pacotes e créditos', 'Enviar mensagem', 'Atualizar nome e telefone'] },
  { icone: '🏪', nome: 'Loja', frase: 'a loja está aberta?', resposta: 'Sim, aberta. 3 pessoas na fila', itens: ['Abrir e fechar a loja', 'Pausar fila e agendamentos', 'Mudar o horário de hoje', 'Avisar os clientes do dia', 'Encerrar o que ficou aberto'] },
  { icone: '✂️', nome: 'Equipe e serviços', frase: 'mudar o preço do corte para 55', resposta: 'Posso alterar o Corte para R$ 55?', itens: ['Quem está trabalhando', 'Ranking e comissão', 'Folgas e ausências', 'Preço e duração dos serviços', 'Criar, ativar e desativar serviço', 'Combos e pacotes'] },
  { icone: '📦', nome: 'Estoque e notas', frase: 'estoque baixo', resposta: 'Pomada: 2 unidades', itens: ['Consultar estoque', 'Itens acabando', 'Produtos mais vendidos', 'Emitir e cancelar NFS-e', 'Reenviar nota ao cliente'] },
  { icone: '⭐', nome: 'Reputação', frase: 'qual minha nota', resposta: 'Sua nota média é 4,9', itens: ['Nota média e avaliações', 'Pedir avaliação', 'Campanha para clientes sumidos'] },
  { icone: '⚙️', nome: 'Conta', frase: 'menu', resposta: 'Escolha um assunto: agenda, caixa, clientes…', itens: ['Menu e passo a passo', 'Status do plano', 'Histórico de ações', 'Alertas e preferências', 'Trocar de unidade', 'Bloquear ou desvincular o número'] },
];

const Conversa: React.FC<{ frase: string; resposta: string }> = ({ frase, resposta }) => {
  const parado = useReducedMotion();
  const [fase, setFase] = useState(parado ? 2 : 0);
  useEffect(() => {
    if (parado) return;
    const t = [setTimeout(() => setFase(1), 700), setTimeout(() => setFase(2), 1900)];
    return () => t.forEach(clearTimeout);
  }, [parado]);
  const entra = { initial: { opacity: 0, y: 16, scale: 0.9 }, animate: { opacity: 1, y: 0, scale: 1 } };
  return (
    <div className="flex h-full flex-col justify-end gap-3 p-4 text-sm">
      <motion.p {...entra} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#005c4b] p-3">{frase}</motion.p>
      {fase === 1 && <motion.p {...entra} className="w-fit rounded-2xl bg-[#202c33] p-3 text-neutral-400">digitando…</motion.p>}
      {fase === 2 && <motion.p {...entra} className="max-w-[85%] rounded-2xl rounded-bl-sm bg-[#202c33] p-3">{resposta}</motion.p>}
    </div>
  );
};

export const WhatsAppPage: React.FC = () => {
  const parado = useReducedMotion();
  const [ativo, setAtivo] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || parado) return;
    const t = setInterval(() => setAtivo((v) => (v + 1) % grupos.length), 4500);
    return () => clearInterval(t);
  }, [auto, parado]);
  const g = grupos[ativo];

  return (
    <MarketingLayout title="Controle do salão pelo WhatsApp | Agenda Já" description="Agenda, caixa, clientes, equipe e loja pelo bot do Agenda Já no WhatsApp." path="/whatsapp" wrapperClassName={MARKETING_WRAPPER}>
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-28">
        <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">Controle total do seu salão <span className="text-emerald-400">pelo WhatsApp</span></h1>
            <p className="mt-5 text-lg text-neutral-400">Mande uma mensagem ao bot do Agenda Já. Toque em um assunto para ver um exemplo.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {grupos.map((x, i) => (
                <button key={x.nome} type="button" aria-pressed={i === ativo} onClick={() => { setAtivo(i); setAuto(false); }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${i === ativo ? 'scale-105 bg-emerald-400 text-black' : 'bg-white/10 hover:bg-white/20'}`}>{x.icone} {x.nome}</button>
              ))}
            </div>
          </motion.div>
          <div className="relative mx-auto w-full max-w-xs">
            <div aria-hidden className="absolute -inset-6 rounded-full bg-emerald-500/25 blur-3xl" />
            <motion.div animate={parado ? undefined : { y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity }} className="relative overflow-hidden rounded-[2.5rem] border-8 border-neutral-800 bg-[#0b141a]">
              <p className="bg-[#202c33] px-5 py-4 font-semibold">Bot Agenda Já<span className="block text-xs font-normal text-emerald-400">online</span></p>
              <div className="h-80"><Conversa key={ativo} frase={g.frase} resposta={g.resposta} /></div>
            </motion.div>
            <p className="mt-3 text-center text-xs text-neutral-500">Conversa ilustrativa.</p>
          </div>
        </section>

        <h2 className="mt-24 text-3xl font-bold">Tudo que você faz por mensagem</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {grupos.map((x, i) => (
            <motion.article key={x.nome} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 4) * 0.1 }} whileHover={{ y: -6 }}
              className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/10 to-transparent p-5">
              <p className="text-3xl">{x.icone}</p>
              <h3 className="mt-2 font-bold">{x.nome}</h3>
              <ul className="mt-3 space-y-2 text-sm text-neutral-400">{x.itens.map((t) => <li key={t}><span className="text-emerald-400">✓ </span>{t}</li>)}</ul>
            </motion.article>
          ))}
        </div>
        <p className="mt-6 text-sm text-neutral-500">Os recursos disponíveis variam conforme o plano, o tipo de negócio e a permissão de quem envia.</p>
        <div className="mt-12 text-center">
          <Link to="/cadastro" className="inline-block rounded-full bg-white px-7 py-3 font-semibold text-black transition hover:scale-105">{trialCampaign.cta}</Link>
        </div>
      </main>
    </MarketingLayout>
  );
};

export default WhatsAppPage;
