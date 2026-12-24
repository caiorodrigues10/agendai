import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { MarketingLayout, MARKETING_WRAPPER } from '../layouts/marketing/MarketingLayout';
import { BRAND_NAME } from '../config/brand';
import { trialCampaign } from '../marketing/trialCampaign';
import { softwareApplicationLd } from '../marketing/softwareApplicationLd';
import { Vitrine, banner } from './Vitrine';
import { Produtos } from './Produtos';
import { Simulador } from './Simulador';
import { Financeiro } from './Financeiro';

const categorias = [
  ['barbearia', 'Barbearia', 'Corte + barba'],
  ['cilios', 'Cílios e sobrancelhas', 'Extensão de cílios'],
  ['manicure', 'Manicure e pedicure', 'Unhas em gel'],
  ['maquiagem', 'Maquiagem', 'Maquiagem social'],
  ['spa', 'Spa e massagem', 'Massagem relaxante'],
  ['petshop', 'Pet shop', 'Banho e tosa'],
  ['fisioterapia', 'Fisioterapia', 'Sessão de fisioterapia'],
  ['nutricao', 'Nutrição', 'Consulta nutricional'],
  ['psicologia', 'Psicologia', 'Sessão individual'],
  ['lavajato', 'Lava jato', 'Lavagem completa'],
  ['mecanica', 'Mecânica', 'Revisão do carro'],
  ['fotografia', 'Fotografia', 'Ensaio fotográfico'],
  ['tatuagem', 'Tatuagem e piercing', 'Sessão de tattoo'],
  ['diarista', 'Diarista', 'Limpeza da casa'],
  ['domiciliar', 'Serviços domiciliares', 'Pequenos reparos'],
  ['advocacia', 'Advocacia', 'Consulta inicial'],
] as const;

type Linha = [string, string];
const recursos: { nome: string; texto: string; linhas: Linha[] }[] = [
  { nome: 'Fila digital', texto: 'O cliente entra pelo celular e acompanha a vez dele.', linhas: [['Ana Martins', 'em atendimento'], ['Lucas Costa', 'espera 18 min'], ['Bianca Souza', 'espera 32 min']] },
  { nome: 'Agenda online', texto: 'Horários marcados a qualquer hora, por profissional.', linhas: [['09:00  Rafael', 'confirmado'], ['10:30  Júlia', 'sinal pago'], ['14:00  Marcos', 'aguardando']] },
  { nome: 'Assistente no WhatsApp', texto: 'O dono pergunta e dá ordens por mensagem.', linhas: [['Você', 'agenda'], ['Robô', 'Hoje: 3 horários marcados'], ['Você', 'fila']] },
  { nome: 'Financeiro', texto: 'Entradas, comissões e caixa do dia no mesmo lugar.', linhas: [['Entradas de hoje', 'R$ 840,00'], ['Comissões', 'R$ 336,00'], ['Saldo do salão', 'R$ 504,00']] },
  { nome: 'Clientes e fidelidade', texto: 'Histórico de cada cliente e pontos para quem volta.', linhas: [['Visitas de Ana', '7'], ['Pontos', '70'], ['Última avaliação', '5 estrelas']] },
  { nome: 'Ofertas e vitrine', texto: 'Combos, promoções, fotos e produtos na página do salão.', linhas: [['Combo corte + barba', 'ativo'], ['Promoção de terça', '15% off'], ['Galeria', '12 fotos']] },
];

const botao = 'rounded-full px-6 py-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';

export const HomePage: React.FC = () => {
  const parado = useReducedMotion();
  const [cat, setCat] = useState(0);
  const [aba, setAba] = useState(0);
  const { hash } = useLocation();
  const { scrollYProgress } = useScroll();
  const giroX = useMotionValue(0);
  const giroY = useMotionValue(0);
  const rotateX = useSpring(giroX, { stiffness: 150, damping: 15 });
  const rotateY = useSpring(giroY, { stiffness: 150, damping: 15 });
  const inclinar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (parado || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    giroY.set(((e.clientX - r.left) / r.width - 0.5) * 14);
    giroX.set((0.5 - (e.clientY - r.top) / r.height) * 14);
  };
  const endireitar = () => { giroX.set(0); giroY.set(0); };

  // Links do menu e do rodapé (/#recursos, /#produto, /#precos)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash]);

  const [slug, nome, servico] = categorias[cat];
  const recurso = recursos[aba];
  const entra = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -12 } };

  return (
    <MarketingLayout
      title={`${BRAND_NAME}: agenda e fila online para o seu negócio`}
      description="Agenda online, fila digital, WhatsApp e financeiro para salões, barbearias e outros negócios de atendimento."
      path="/"
      wrapperClassName={MARKETING_WRAPPER.replace('overflow-x-hidden', 'overflow-x-clip')}
      jsonLd={softwareApplicationLd('/')}
    >
      <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-emerald-400" style={{ scaleX: scrollYProgress }} />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-28">
        <section className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              {'Sua agenda cheia, sua fila em ordem'.split(' ').map((palavra, i) => (
                <React.Fragment key={i}>
                  <motion.span className="inline-block" initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: i * 0.08 }}>
                    {palavra}
                  </motion.span>{' '}
                </React.Fragment>
              ))}
            </h1>
            <p className="mt-5 max-w-md text-lg text-neutral-400">
              O cliente marca pelo celular e você acompanha tudo em uma tela.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/cadastro" className={`${botao} bg-white text-black hover:scale-105`}>{trialCampaign.cta}</Link>
              <Link to="/login" className={`${botao} border border-white/20 hover:bg-white/10`}>Entrar</Link>
            </div>
            <p className="mt-3 text-sm text-neutral-500">{trialCampaign.heroSubline}</p>
          </div>

          <motion.div onPointerMove={inclinar} onPointerLeave={endireitar} style={{ rotateX, rotateY, transformPerspective: 900 }} className="mx-auto w-full max-w-md overflow-hidden rounded-[2rem] border border-white/15 bg-white text-neutral-900 shadow-2xl">
            <Simulador key={slug} slug={slug} nome={nome} servico={servico} />
          </motion.div>
        </section>

        <section id="produto" className="mt-24 scroll-mt-24">
          <h2 className="text-3xl font-bold">Feito para o seu tipo de negócio</h2>
          <div className="mt-6 flex snap-x gap-3 overflow-x-auto pb-4">
            {categorias.map(([s, n], i) => (
              <button key={s} type="button" aria-pressed={i === cat}
                onClick={() => { setCat(i); }}
                className={`w-64 shrink-0 snap-start overflow-hidden rounded-2xl border-2 text-left transition hover:-translate-y-1 ${i === cat ? 'border-white' : 'border-transparent opacity-70'}`}>
                <img src={banner(s)} alt="" loading="lazy" className="aspect-video w-full object-cover" />
                <span className="block p-2 text-sm font-medium">{n}</span>
              </button>
            ))}
          </div>
        </section>

        <Vitrine slugs={categorias.map(([s, n]) => [s, n] as const)} />

        <Produtos />

        <Financeiro />

        <section id="recursos" className="mt-20 scroll-mt-24">
          <h2 className="text-3xl font-bold">Veja cada função em um exemplo</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              {recursos.map((r, i) => (
                <button key={r.nome} type="button" aria-pressed={i === aba} onClick={() => setAba(i)}
                  className={`rounded-2xl px-5 py-4 text-left transition ${i === aba ? 'bg-white text-black' : 'bg-white/5 hover:bg-white/10'}`}>
                  <span className="block font-semibold">{r.nome}</span>
                  {i === aba && <span className="mt-1 block text-sm text-neutral-600">{r.texto}</span>}
                </button>
              ))}
            </div>
            <div className="self-center rounded-3xl border border-white/10 bg-neutral-900 p-5" aria-live="polite">
              <AnimatePresence mode="wait">
                <motion.ul key={recurso.nome} className="space-y-3" {...entra}>
                  {recurso.linhas.map(([a, b], i) => (
                    <motion.li key={a + b} className="flex justify-between gap-4 rounded-2xl bg-white/5 p-4 text-sm"
                      initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.25 }}>
                      <span className="font-medium">{a}</span>
                      <span className="text-right text-emerald-300">{b}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </AnimatePresence>
              <p className="mt-4 text-xs text-neutral-500">Dados de demonstração.</p>
            </div>
          </div>
        </section>

        <section id="precos" className="mt-24 scroll-mt-24 rounded-[2rem] bg-white px-6 py-14 text-center text-black">
          <h2 className="text-3xl font-bold">Comece hoje</h2>
          <p className="mx-auto mt-3 max-w-md text-neutral-600">{trialCampaign.body}</p>
          <Link to="/cadastro" className={`${botao} mt-6 inline-block bg-black text-white hover:scale-105`}>{trialCampaign.cta}</Link>
          <p className="mt-4"><Link to="/planos" className="text-sm font-semibold underline">Ver planos e preços</Link></p>
        </section>
      </main>
    </MarketingLayout>
  );
};

export default HomePage;
