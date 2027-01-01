import { useBeleza } from './beleza';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import { banner, logo } from './Vitrine';
import { AberturaLink } from './AberturaLink';

// Recriação das telas de agenda e agendamento (AppointmentScheduler), com dados de demonstração
type Categoria = readonly [string, string, string];
const extras: Record<string, [string, string]> = {
  cabeleireiro: ['Escova', 'Coloração'], pedicure: ['Esmaltação dos pés', 'Plástica dos pés'],
  barbearia: ['Corte', 'Barba'], cilios: ['Design de sobrancelhas', 'Lash lifting'], manicure: ['Esmaltação', 'Pedicure'],
  maquiagem: ['Maquiagem de noiva', 'Penteado'], spa: ['Drenagem', 'Day spa'], petshop: ['Banho', 'Tosa higiênica'],
  fisioterapia: ['Avaliação', 'Pilates'], nutricao: ['Retorno', 'Avaliação corporal'], psicologia: ['Primeira consulta', 'Sessão online'],
  lavajato: ['Lavagem simples', 'Polimento'], mecanica: ['Troca de óleo', 'Alinhamento'], fotografia: ['Fotos 3x4', 'Cobertura de evento'],
  tatuagem: ['Piercing', 'Orçamento'], diarista: ['Faxina pesada', 'Passar roupa'], domiciliar: ['Instalação', 'Pintura'], advocacia: ['Retorno', 'Análise de contrato'],
};
const nomes = ['Lucas Costa', 'Ana Martins', 'Bianca Souza', 'Pedro Lima'];
// nestas categorias aparecem só nomes femininos, de clientes e profissionais
const femininas = ['cabeleireiro', 'pedicure', 'cilios', 'manicure', 'maquiagem'];
const clientesMulheres = ['Ana Martins', 'Bianca Souza', 'Carla Mendes'];
const horarios = ['09:00', '10:30', '14:00', '15:30', '16:00', '17:30'];
// duração (ms) de cada tela: painel, serviço, profissional, data, horário, dados, confirmar, confirmado, painel
const tempos = [2200, 1600, 1300, 1400, 1400, 2400, 1700, 2000, 2800];
const titulos = ['Agenda do salão', 'Escolha o serviço', 'Escolha o profissional', 'Escolha o dia', 'Escolha o horário', 'Seus dados', 'Confirme', 'Agendado', 'Já está na agenda'];
const mola = { type: 'spring' as const, stiffness: 240, damping: 26 };

const Toque = () => (
  <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 rounded-full border-2 border-white bg-white/30"
    initial={{ scale: 2, opacity: 0 }} animate={{ scale: [2, 0.8, 1.6], opacity: [0, 1, 0] }} transition={{ duration: 0.9, delay: 0.25 }} />
);

const Digita: React.FC<{ texto: string }> = ({ texto }) => (
  <>{texto.split('').map((c, i) => <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.06, duration: 0 }}>{c}</motion.span>)}</>
);

export const Simulador: React.FC<{ categorias: readonly Categoria[]; inicio: number }> = ({ categorias, inicio }) => {
  const beleza = useBeleza();
  const ref = useRef<HTMLDivElement>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { amount: 0.3 });
  const [{ c, p }, setEstado] = useState({ c: inicio, p: 0 });
  const [rolagem, setRolagem] = useState(0);
  // abertura (link no WhatsApp e navegador) antes das telas; 3 = terminou
  const [fase, setFase] = useState(0);

  useEffect(() => {
    if (fase > 2 || !visivel) return;
    const t = setTimeout(() => setFase(fase + 1), [2600, 1100, 1900][fase]);
    return () => clearTimeout(t);
  }, [fase, visivel]);
  const [slug, nome, servico] = categorias[c];
  const feminina = femininas.includes(slug);
  const lista = feminina ? clientesMulheres : nomes;
  const cliente = lista[c % lista.length];
  const equipe = feminina ? ['Camila', 'Júlia'] : ['Rafael', 'Júlia'];
  const agenda = ['11:00 · Marina Alves', feminina ? '13:00 · Paula Reis' : '13:00 · João Reis'];
  const hora = horarios[c % horarios.length];
  const painel = p === 0 || p === 8;

  useEffect(() => {
    if (!visivel || fase < 3) return;
    const t = setTimeout(() => setEstado(p < 8 ? { c, p: p + 1 } : { c: (c + 1) % categorias.length, p: 0 }), tempos[p]);
    return () => clearTimeout(t);
  }, [c, p, fase, visivel, categorias.length]);

  // o formulário real é uma página só: a tela rola até o bloco da vez
  useLayoutEffect(() => {
    const alvo = corpo.current?.querySelector<HTMLElement>(`[data-passo="${p}"]`);
    // para no fim do formulário, para o último bloco ficar embaixo e sem vazio
    const tela = corpo.current?.parentElement;
    const maximo = corpo.current && tela ? corpo.current.scrollHeight - tela.clientHeight : 0;
    setRolagem(alvo ? Math.max(0, Math.min(alvo.offsetTop - 8, maximo)) : 0);
  }, [p, c]);

  const opcao = (texto: string, escolhida: boolean, passo: number, extra = '') => (
    <motion.div key={texto} animate={{ scale: escolhida && p === passo ? [1, 1, 0.94, 1] : 1 }} transition={{ duration: 0.9 }}
      className={`relative rounded-xl border px-3 py-2.5 transition-colors delay-500 ${escolhida && p >= passo ? 'border-[var(--lp-destaque,#2fbf8f)] bg-[var(--lp-destaque,#2fbf8f)]/20' : 'border-white/10 bg-white/5'}`}>
      <span className="flex justify-between gap-2"><span className="font-semibold">{texto}</span><span className="text-neutral-400">{extra}</span></span>
      {escolhida && p === passo && <Toque />}
    </motion.div>
  );
  const bloco = (passo: number, titulo: string, filhos: React.ReactNode) => (
    <section data-passo={passo} className={`space-y-2 pb-5 transition-opacity ${p === passo ? '' : 'opacity-40'}`}>
      <p className="flex justify-between font-bold">{titulo}{p > passo && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-[10px] font-semibold text-[var(--lp-destaque,#2fbf8f)]">✓ Escolhido</motion.span>}</p>
      {filhos}
    </section>
  );

  return (
    <div ref={ref}>
      <AnimatePresence mode="wait">
        <motion.p key={slug + p + fase} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
          className="mb-3 text-center text-sm font-semibold text-emerald-300">{fase < 3 ? ['Chegou um link no WhatsApp', 'Toque no link', 'Abrindo o navegador'][fase] : `${nome} · ${titulos[p]}`}</motion.p>
      </AnimatePresence>
      <div aria-label={`Demonstração de agendamento: ${nome}`} role="img" className="relative mx-auto h-[36rem] w-[17.5rem] rounded-[3rem] border-[3px] border-neutral-600 bg-black p-2 shadow-2xl shadow-emerald-500/20">
        <AnimatePresence>{fase < 3 && <AberturaLink fase={fase} />}</AnimatePresence>
        <span aria-hidden className="absolute left-1/2 top-4 z-20 h-6 w-20 -translate-x-1/2 rounded-full bg-black" />
        <div className="flex h-full flex-col overflow-hidden rounded-[2.4rem] bg-[#0f1110] text-xs text-white">
          <p className="flex justify-between px-6 pt-3 text-[10px] font-semibold"><span>9:41</span><span>5G ▮</span></p>
          <header className="mt-3 flex items-center gap-2 border-b border-white/10 px-4 pb-2">
            {beleza ? (
              <span className="flex-1"><img src="/brand/agendai-logo-rosa.webp" alt="Agenda Já" className="h-6 w-auto" /></span>
            ) : (
              <>
                <img src={logo(slug)} alt="" className="h-8 w-8 rounded-full object-cover" />
                <p className="flex-1 text-sm font-bold">Agenda<span className="text-[var(--lp-destaque,#2fbf8f)]">Já</span></p>
              </>
            )}
            <span className="rounded-md bg-[var(--lp-destaque,#2fbf8f)]/20 px-2 py-1 text-[9px] font-bold text-[var(--lp-destaque,#2fbf8f)]">{painel ? 'DONO' : 'AGENDAR'}</span>
          </header>
          <div className="relative flex-1 overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              {painel ? (
                <motion.div key={`painel${c}${p}`} className="absolute inset-0 space-y-2.5 p-3" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={mola}>
                  <div className="flex items-center justify-between"><p className="text-base font-bold">📅 Agenda</p>
                    <span className="relative rounded-lg bg-[var(--lp-destaque,#2fbf8f)] px-3 py-1.5 font-bold text-black">+ Novo{p === 0 && <motion.span className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}><Toque /></motion.span>}</span>
                  </div>
                  <div className="grid grid-cols-2 rounded-xl border border-white/10 p-1 text-center"><span className="rounded-lg bg-white/10 py-1.5 font-semibold">Salão</span><span className="py-1.5 text-neutral-500">Profissional</span></div>
                  <p className="rounded-xl border border-white/10 py-2 text-center"><span className="block text-[var(--lp-destaque,#2fbf8f)]">Hoje</span><b>Quarta-feira</b></p>
                  <img src={banner(slug)} alt="" className="h-24 w-full rounded-xl object-cover" />
                  {p === 8 && (
                    <motion.div initial={{ opacity: 0, x: 80, scale: 0.8 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ ...mola, delay: 0.5 }} className="rounded-xl border-l-4 border-[var(--lp-destaque,#2fbf8f)] bg-[var(--lp-destaque,#2fbf8f)]/15 p-3">
                      <p className="flex justify-between font-bold"><span>{hora} · {cliente}</span><span className="text-[var(--lp-destaque,#2fbf8f)]">Novo</span></p>
                      <p className="text-neutral-400">{servico} · {equipe[0]}</p>
                    </motion.div>
                  )}
                  {agenda.map((h, i) => (
                    <motion.p key={h} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.15 }} className="rounded-xl bg-white/5 p-3">{h}</motion.p>
                  ))}
                </motion.div>
              ) : p === 7 ? (
                <motion.div key="ok" className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={mola}>
                  {Array.from({ length: 14 }, (_, i) => (
                    <motion.span key={i} className={`absolute left-1/2 top-1/3 h-2 w-2 rounded-full ${i % 2 ? 'bg-[var(--lp-destaque,#2fbf8f)]' : 'bg-amber-300'}`}
                      initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(i * 0.45) * 110, y: Math.sin(i * 0.45) * 110, opacity: 0 }} transition={{ duration: 1.2, delay: 0.2 }} />
                  ))}
                  <motion.span className="grid h-20 w-20 place-items-center rounded-full bg-[var(--lp-destaque,#2fbf8f)] text-4xl text-black" initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={mola}>✓</motion.span>
                  <p className="mt-4 text-lg font-bold">Agendamento Confirmado!</p>
                  <p className="mt-1 text-neutral-400">{servico} · {hora}</p>
                  <p className="mt-5 w-full rounded-xl border border-white/15 py-2.5 font-semibold">Adicionar ao Google Agenda</p>
                </motion.div>
              ) : (
                <motion.div key={`form${c}`} className="absolute inset-0" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ opacity: 0 }} transition={mola}>
                  <motion.div ref={corpo} className="relative p-3 pb-1" initial={false} animate={{ y: -rolagem }} transition={mola}>
                    {bloco(1, 'Serviço', [servico, ...(extras[slug] ?? [])].map((s, i) => opcao(s, i === 0, 1, `R$ ${70 - i * 15}`)))}
                    {bloco(2, 'Profissional', equipe.map((n, i) => opcao(n, i === 0, 2, i ? '' : 'Opcional')))}
                    {bloco(3, 'Data', <div className="grid grid-cols-4 gap-1.5 text-center">{['Qua 23', 'Qui 24', 'Sex 25', 'Sáb 26'].map((d, i) => opcao(d, i === 1, 3))}</div>)}
                    {bloco(4, 'Horário', <div className="grid grid-cols-3 gap-1.5 text-center">{horarios.map((h) => opcao(h, h === hora, 4))}</div>)}
                    {bloco(5, 'Seus dados', [['Nome', cliente], ['WhatsApp', '(11) 99999-0000']].map(([r, v]) => (
                      <p key={r} className="rounded-xl border border-white/10 bg-white/5 p-2.5"><span className="block text-[10px] text-neutral-500">{r}</span><b className="min-h-4 block">{p === 5 ? <Digita texto={v} /> : p > 5 ? v : ''}</b></p>
                    )))}
                    <section data-passo={6} className="space-y-2">
                      <p className="font-bold">Resumo do agendamento</p>
                      <p className="rounded-xl bg-white/5 p-3 text-neutral-300">{servico}<br />Qui 24 · {hora} · {equipe[0]}<br /><b className="text-white">R$ 70</b></p>
                      <motion.p animate={{ scale: p === 6 ? [1, 1, 0.93, 1] : 1 }} transition={{ duration: 0.9 }} className="relative rounded-xl bg-[var(--lp-destaque,#2fbf8f)] py-3 text-center font-bold text-black">
                        Confirmar Agendamento{p === 6 && <Toque />}
                      </motion.p>
                    </section>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="mx-auto mb-2 h-1 w-24 rounded-full bg-white/60" />
        </div>
      </div>
      <div aria-hidden className="mx-auto mt-3 h-1 w-48 overflow-hidden rounded-full bg-white/10"><motion.div className="h-full bg-emerald-400" animate={{ width: `${((c + (p + 1) / 9) / categorias.length) * 100}%` }} /></div>
      <p className="mt-2 text-center text-xs text-neutral-500">{c + 1} de {categorias.length} · dados de demonstração</p>
    </div>
  );
};
