import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FEMININE_PALETTES } from './feminine';

const STYLE: Record<string, { mood: string; effect: string; shape: string }> = {
  'fem-rose': { mood: 'Romântico, com pétalas caindo', effect: 'petals', shape: '60% 0 60% 0' },
  'fem-lavanda': { mood: 'Calmo, com bolhas subindo', effect: 'bubbles', shape: '50%' },
  'fem-pessego': { mood: 'Alegre, com brilhos piscando', effect: 'sparkles', shape: '0' },
  'fem-vinho': { mood: 'Elegante, com ondas de seda', effect: 'silk', shape: '50%' },
};
const TABS = ['Sua página', 'Agendamento', 'Seu painel'] as const;

interface Props {
  salon: string;
  value: string;
  onChange: (key: string) => void;
  onBack: () => void;
  onConfirm: (key: string) => void;
}

/** Tela cheia para escolher o visual, com prévia animada do salão. */
export function VisualStudio({ salon, value, onChange, onBack, onConfirm }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Sua página');
  const palette = FEMININE_PALETTES.find((p) => p.key === value) ?? FEMININE_PALETTES[0];
  const c = palette.light;
  const { effect, shape, mood } = STYLE[palette.key];
  const vars = { '--vs-a': c.accentColor, '--vs-bg': c.backgroundColor, '--vs-t': c.textColor, '--vs-m': c.textMutedColor } as React.CSSProperties;
  const name = salon.trim() || 'Seu salão';
  const row = (title: string, detail: string, i: number) => (
    <div key={title} className="vs-row" style={{ animationDelay: `${i * 90}ms` }}>
      <span className="vs-dot" style={{ borderRadius: shape }} />
      <span className="flex-1"><b>{title}</b><small>{detail}</small></span>
      <em>›</em>
    </div>
  );

  return createPortal(
    <div className="vs" style={vars} role="dialog" aria-modal="true" aria-label="Escolha o visual do seu salão">
      <div key={effect} className={`vs-fx vs-${effect}`} aria-hidden="true">
        {Array.from({ length: effect === 'silk' ? 3 : 14 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${-i * 0.9}s`, animationDuration: `${6 + (i % 5)}s` }} />
        ))}
      </div>
      <div className="vs-body">
        <button type="button" className="vs-back" onClick={onBack}>‹ Voltar</button>
        <h2>Escolha o visual do seu salão</h2>
        <p>{mood}</p>

        <div className="vs-tabs">
          {TABS.map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>

        <div key={`${palette.key}-${tab}`} className={`vs-phone vs-in-${effect}`}>
          {tab === 'Sua página' && (
            <>
              <div className="vs-cover"><strong>{name}</strong><small>Aberto agora · ★ 4,9</small></div>
              {[['Manicure', '45 min · R$ 35'], ['Escova modelada', '50 min · R$ 60'], ['Unhas em gel', '1h30 · R$ 120']].map(([t, d], i) => row(t, d, i))}
              <span className="vs-cta">Agendar horário</span>
            </>
          )}
          {tab === 'Agendamento' && (
            <>
              <strong className="vs-title">Quando fica bom para você?</strong>
              <div className="vs-grid">
                {['Seg 4', 'Ter 5', 'Qua 6', '09:00', '10:30', '14:00', '15:30', '17:00', '18:00'].map((h, i) => (
                  <span key={h} data-on={i === 1 || i === 5} style={{ animationDelay: `${i * 50}ms` }}>{h}</span>
                ))}
              </div>
              <span className="vs-cta">Confirmar Ter, 14:00</span>
            </>
          )}
          {tab === 'Seu painel' && (
            <>
              <div className="vs-cover"><small>Hoje no {name}</small><strong>R$ 480</strong><small>8 atendimentos</small></div>
              {[['Juliana', 'Unhas em gel · 14:00'], ['Camila', 'Escova · 15:30'], ['Bia', 'Manicure · 17:00']].map(([t, d], i) => row(t, d, i))}
            </>
          )}
        </div>

        <div className="vs-choices">
          {FEMININE_PALETTES.map((p) => (
            <button key={p.key} type="button" aria-pressed={p.key === palette.key} onClick={() => onChange(p.key)}>
              <span style={{ background: `conic-gradient(from 45deg, ${p.light.accentColor}, ${p.dark.accentColor}, ${p.light.backgroundColor}, ${p.light.accentColor})` }} />
              {p.label}
            </button>
          ))}
        </div>
        <div className="vs-actions">
          <button type="button" className="vs-cta" onClick={() => onConfirm(palette.key)}>Criar minha conta com {palette.label}</button>
          <button type="button" className="vs-skip" onClick={() => onConfirm('padrao')}>Prefiro o visual padrão</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
