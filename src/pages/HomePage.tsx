import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { MarketingLayout, MARKETING_WRAPPER } from '../layouts/marketing/MarketingLayout';
import { BRAND_NAME } from '../config/brand';
import { trialCampaign } from '../marketing/trialCampaign';
import { softwareApplicationLd } from '../marketing/softwareApplicationLd';
import { Vitrine, banner } from './Vitrine';
import { Produtos } from './Produtos';
import { Chamada } from './Chamada';
import { PerfilSalao } from './PerfilSalao';
import { Negocios } from './Negocios';
import { FundoHero } from './FundoHero';
import { Simulador } from './Simulador';
import { Financeiro } from './Financeiro';
import { Conversas } from './Conversas';
import { Cartela, FundoBeleza, ROTA_BELEZA, categoriasBeleza, useBeleza } from './beleza';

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

const botao = 'rounded-full px-6 py-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';

export const HomePage: React.FC = () => {
  const parado = useReducedMotion();
  const beleza = useBeleza();
  const lista = beleza ? categoriasBeleza : categorias;
  const titulo = beleza ? 'Sua cadeira cheia e sua agenda em dia.' : 'O futuro do seu atendimento começa aqui.';
  const [cat, setCat] = useState(0);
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

  // ícone da aba em rosa só na página de beleza
  useEffect(() => {
    if (!beleza) return;
    const icones = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'));
    const antes = icones.map((l) => l.getAttribute('href') ?? '');
    icones.forEach((l) => l.setAttribute('href', '/favicon-rosa.png'));
    return () => icones.forEach((l, i) => l.setAttribute('href', antes[i]));
  }, [beleza]);

  // Links do menu e do rodapé (/#recursos, /#produto, /#precos)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash]);


  return (
    <MarketingLayout
      title={beleza ? `${BRAND_NAME} para cabeleireiros, manicures e pedicures` : `${BRAND_NAME}: agenda e fila online para o seu negócio`}
      description={beleza ? 'Agenda online, fila digital, WhatsApp e financeiro para cabeleireiros, manicures e pedicures.' : 'Agenda online, fila digital, WhatsApp e financeiro para salões, barbearias e outros negócios de atendimento.'}
      path={beleza ? ROTA_BELEZA : '/'}
      wrapperClassName={`${MARKETING_WRAPPER.replace('overflow-x-hidden', 'overflow-x-clip')}${beleza ? ' tema-beleza' : ''}`}
      background={beleza ? <FundoBeleza /> : undefined}
      jsonLd={softwareApplicationLd('/')}
    >
      <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-emerald-400" style={{ scaleX: scrollYProgress }} />
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-28">
        <section className="relative isolate grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <FundoHero />
          <div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
              {titulo.split(' ').map((palavra, i) => (
                <React.Fragment key={i}>
                  <motion.span className="inline-block" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                    {palavra}
                  </motion.span>{' '}
                </React.Fragment>
              ))}
            </h1>
            <p className="mt-5 max-w-md text-lg text-neutral-400">
              {beleza ? 'Para cabeleireiras, manicures e pedicures: a cliente marca sozinha e você não larga o atendimento.' : 'Você cuida dos clientes. A gente cuida da agenda.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/cadastro" className={`${botao} bg-white text-black hover:scale-105`}>{trialCampaign.cta}</Link>
              <Link to="/login" className={`${botao} border border-white/20 hover:bg-white/10`}>Entrar</Link>
            </div>
            <p className="mt-3 text-sm text-neutral-500">{trialCampaign.heroSubline}</p>
          </div>

          <motion.div onPointerMove={inclinar} onPointerLeave={endireitar} style={{ rotateX, rotateY, transformPerspective: 900 }} className="mx-auto w-full max-w-xs">
            <Simulador key={cat} categorias={lista} inicio={cat} />
          </motion.div>
        </section>

        <Negocios categorias={lista} atual={cat} escolher={setCat} />

        {/* o link "Recursos" do menu e do rodapé cai aqui */}
        <div id="recursos" className="scroll-mt-24">
          {beleza ? (
            <>
              <Conversas />
              <Cartela />
            </>
          ) : (
            <Vitrine slugs={categorias.map(([s, n]) => [s, n] as const)} />
          )}
        </div>

        <PerfilSalao />

        <Produtos />

        <Financeiro />

        <Chamada />
      </main>
    </MarketingLayout>
  );
};

export default HomePage;
