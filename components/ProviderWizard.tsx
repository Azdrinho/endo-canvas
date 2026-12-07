import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, ImagePlus, Link2, Sparkles } from 'lucide-react';
import { UI, SliderRow, ThemeSwitch } from './ui/EditorControls';
import { ProviderGridConfig } from '../types';

// Guided first run for the New Provider card: one screen per input (logo, then
// each game cover, then the 3D card pose), and the card on the canvas builds
// itself as each piece arrives. Ends in the full settings panel.

export const PROVIDER_GAME_STEPS = 3;
const LAST_STEP = PROVIDER_GAME_STEPS + 1; // 0 logo, 1..3 games, 4 pose

type ProviderLike = { name: string; logo: string; logoWhite: boolean; thumbnails: string[] };

// Grid poses: offsets added to each format's own base rotation.
const POSES: { id: string; label: string; rot: [number, number, number] }[] = [
  { id: 'flat', label: 'Frontal', rot: [0, 0, 0] },
  { id: 'tilt', label: 'Inclinado', rot: [18, 0, 0] },
  { id: 'left', label: 'Perspectiva ←', rot: [8, 22, -3] },
  { id: 'right', label: 'Perspectiva →', rot: [8, -22, 3] },
];

// Assembly animations, targeted at the data-np hooks in the card's HTML.
// The card's HTML is replaced wholesale when it changes, so a part is animated
// by flagging it on <body> for a moment rather than by tracking DOM nodes.
const BUILD_CSS = `
@keyframes np-logo-in { 0% { opacity: 0; transform: scale(.82) translateY(24px); filter: blur(6px); } 60% { opacity: 1; filter: blur(0); } 100% { transform: none; } }
@keyframes np-card-in { 0% { opacity: 0; transform: translateY(140px) rotate(-8deg) scale(.7); } 65% { opacity: 1; transform: translateY(-10px) rotate(1deg) scale(1.03); } 100% { transform: none; } }
@keyframes np-grid-settle { 0% { opacity: .4; transform: scale(.94); } 100% { opacity: 1; transform: none; } }
body[data-np-pop="logo"] [data-np="logo"] { animation: np-logo-in .8s cubic-bezier(.2,.8,.2,1) both; }
body[data-np-pop="game-0"] [data-np="game-0"],
body[data-np-pop="game-1"] [data-np="game-1"],
body[data-np-pop="game-2"] [data-np="game-2"] { animation: np-card-in .9s cubic-bezier(.2,.8,.2,1) both; }
body[data-np-pop="grid"] [data-np="grid"] > * { animation: np-grid-settle .55s cubic-bezier(.2,.8,.2,1) both; }
`;

function pop(target: string) {
  document.body.dataset.npPop = target;
  window.clearTimeout((pop as any).t);
  (pop as any).t = window.setTimeout(() => { delete document.body.dataset.npPop; }, 1100);
}

export function ProviderWizard({ step, setStep, data, setData, grid, updateGrid, onUpload, onFinish }: {
  step: number;
  setStep: (s: number) => void;
  data: ProviderLike;
  setData: (fn: (prev: any) => any) => void;
  grid: ProviderGridConfig;
  updateGrid: (field: keyof ProviderGridConfig, value: number) => void;
  onUpload: (field: 'logo' | 'thumbnails', index?: number) => void;
  onFinish: () => void;
}) {
  // Animate whichever part just received an image (upload or pasted URL).
  const prev = useRef(data);
  useEffect(() => {
    if (data.logo && data.logo !== prev.current.logo) pop('logo');
    data.thumbnails.slice(0, PROVIDER_GAME_STEPS).forEach((t, i) => {
      if (t && t !== prev.current.thumbnails[i]) pop(`game-${i}`);
    });
    prev.current = data;
  }, [data]);
  useEffect(() => () => { delete document.body.dataset.npPop; }, []);

  const gameIndex = step - 1;
  const isGameStep = step >= 1 && step <= PROVIDER_GAME_STEPS;
  const current = step === 0 ? data.logo : isGameStep ? data.thumbnails[gameIndex] || '' : 'ok';
  const setThumb = (v: string) => setData(p => {
    const t = [...p.thumbnails];
    while (t.length <= gameIndex) t.push('');
    t[gameIndex] = v;
    return { ...p, thumbnails: t };
  });

  const title = step === 0 ? 'Logo do provedor' : isGameStep ? `Capa do jogo ${step}` : 'Posição dos cartões';
  const hint = step === 0 ? 'Comece pela marca. PNG ou SVG com fundo transparente fica melhor.'
    : isGameStep ? `Envie a capa vertical do ${step}º jogo. Ela entra no grid 3D.`
    : 'Escolha como os cartões dos jogos ficam no espaço.';

  const activePose = POSES.find(p => p.rot[0] === (grid.rotateX || 0) && p.rot[1] === (grid.rotateY || 0) && p.rot[2] === (grid.rotateZ || 0))?.id;

  return (
    <div className="flex flex-col gap-5 pt-1">
      <style>{BUILD_CSS}</style>

      {/* Progress */}
      <div className="flex items-center gap-1.5 px-1">
        {Array.from({ length: LAST_STEP + 1 }, (_, i) => (
          <motion.div
            key={i}
            className="h-1 rounded-full"
            animate={{ flex: i === step ? 3 : 1, background: i <= step ? UI.ink : UI.track }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
          className="flex flex-col gap-4"
        >
          <div className="px-1">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: UI.muted }}>
              Passo {step + 1} de {LAST_STEP + 1}
            </div>
            <h3 className="mt-1 text-lg font-semibold" style={{ color: UI.ink }}>{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{hint}</p>
          </div>

          {step <= PROVIDER_GAME_STEPS && (
            <>
              {/* Big drop tile: shows the image once it's in */}
              <button
                onClick={() => onUpload(step === 0 ? 'logo' : 'thumbnails', step === 0 ? undefined : gameIndex)}
                className={`group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-dashed transition-colors ${current ? 'border-white/20' : 'border-white/15 hover:border-white/40'} ${step === 0 ? 'h-40' : 'h-56'}`}
                style={{ background: UI.track }}
                aria-label={current ? 'Trocar imagem' : 'Enviar imagem'}
              >
                {current ? (
                  <>
                    <motion.img
                      key={current}
                      src={current}
                      alt=""
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={step === 0 ? 'max-h-24 max-w-[80%] object-contain' : 'h-full w-full object-cover'}
                      style={step === 0 && data.logoWhite ? { filter: 'brightness(0) invert(1)' } : undefined}
                    />
                    <span className="absolute bottom-2 rounded-full bg-black/60 px-3 py-1 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">Trocar imagem</span>
                  </>
                ) : (
                  <>
                    <ImagePlus size={28} className="text-white/40 transition-transform group-hover:scale-110" />
                    <span className="text-xs font-semibold text-white/70">Clique para enviar</span>
                    <span className="text-[10px] text-white/35">{step === 0 ? 'PNG, SVG ou JPG' : 'Formato vertical (2:3)'}</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 rounded-lg px-3 py-2.5" style={{ background: UI.track }}>
                <Link2 size={14} className="shrink-0 text-white/40" />
                <input
                  value={current}
                  onChange={(e) => step === 0 ? setData(p => ({ ...p, logo: e.target.value })) : setThumb(e.target.value)}
                  placeholder="ou cole a URL da imagem"
                  className="w-full bg-transparent text-xs font-medium text-white outline-none placeholder:text-white/30"
                />
              </div>

              {step === 0 && (
                <>
                  <input
                    value={data.name}
                    onChange={(e) => setData(p => ({ ...p, name: e.target.value }))}
                    placeholder="Nome do provedor (opcional)"
                    className="w-full rounded-lg px-3 py-2.5 text-xs font-medium text-white outline-none placeholder:text-white/30"
                    style={{ background: UI.track }}
                  />
                  <label className="flex cursor-pointer items-center justify-between px-1">
                    <span className="text-xs text-slate-400">Logo em branco <span className="text-slate-600">· para logos escuros</span></span>
                    <ThemeSwitch isDarkMode={!!data.logoWhite} toggle={() => setData(p => ({ ...p, logoWhite: !p.logoWhite }))} />
                  </label>
                </>
              )}
            </>
          )}

          {step === LAST_STEP && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {POSES.map(p => (
                  <button
                    key={p.id}
                    onClick={() => {
                      updateGrid('rotateX', p.rot[0]); updateGrid('rotateY', p.rot[1]); updateGrid('rotateZ', p.rot[2]);
                      pop('grid');
                    }}
                    className="flex flex-col items-center gap-2 rounded-xl py-3 text-[11px] font-semibold transition-colors"
                    style={activePose === p.id ? { background: UI.ink, color: UI.surface } : { background: UI.track, color: UI.muted }}
                  >
                    {/* Mini preview of the pose */}
                    <span className="flex gap-1" style={{ perspective: 120 }}>
                      {[0, 1, 2].map(i => (
                        <span
                          key={i}
                          className="block h-6 w-4 rounded-[3px] border border-current opacity-80"
                          style={{ transform: `rotateX(${p.rot[0] * 1.5}deg) rotateY(${p.rot[1] * 1.5}deg) rotateZ(${p.rot[2]}deg)` }}
                        />
                      ))}
                    </span>
                    {p.label}
                  </button>
                ))}
              </div>
              <SliderRow label="Altura" dense={false} min={-300} max={300} step={5} suffix="px"
                value={grid.y || 0} onChange={(v) => updateGrid('y', v)} />
              <SliderRow label="Tamanho" dense={false} min={50} max={200} step={5} suffix="%"
                value={Math.round((grid.scale || 1) * 100)} onChange={(v) => updateGrid('scale', v / 100)} />
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="flex items-center gap-2">
        {step > 0 && (
          <button
            onClick={() => setStep(step - 1)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-white/10"
            style={{ background: UI.track, color: UI.ink }}
            aria-label="Voltar"
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <button
          onClick={() => step === LAST_STEP ? onFinish() : setStep(step + 1)}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full text-xs font-semibold transition-opacity hover:opacity-90"
          style={current ? { background: UI.ink, color: UI.surface } : { background: UI.track, color: UI.muted }}
        >
          {step === LAST_STEP
            ? <><Check size={14} /> Concluir e ver todos os ajustes</>
            : current ? <>Próximo <ArrowRight size={14} /></> : <>Pular este passo <ArrowRight size={14} /></>}
        </button>
      </div>

      <button
        onClick={onFinish}
        className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 transition-colors hover:text-white"
      >
        <Sparkles size={11} /> Ir direto para os ajustes completos
      </button>
    </div>
  );
}
