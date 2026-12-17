import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Volume2, VolumeX, RotateCcw, Check, AlertCircle } from 'lucide-react';
import { ColorWheel } from './ColorWheel';
import {
  computeTargetRotation,
  getSliceIndexAtRotation,
  pickWeightedColor,
  type WheelSlice,
} from '../lib/wheel';
import { playTickSound, playWinChime } from '../lib/sound';
import { saveSpinRecord } from '../firebase';

interface SpinOutcome {
  participantName: string;
  slice: WheelSlice;
  saved: boolean;
  saveError: string | null;
}

export function PublicWheelView() {
  const [participantName, setParticipantName] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPointerTicking, setIsPointerTicking] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [outcome, setOutcome] = useState<SpinOutcome | null>(null);

  const rotationRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const tickTimeoutRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (tickTimeoutRef.current !== null) window.clearTimeout(tickTimeoutRef.current);
    };
  }, []);

  function triggerPointerTick() {
    setIsPointerTicking(true);
    if (tickTimeoutRef.current !== null) {
      window.clearTimeout(tickTimeoutRef.current);
    }
    tickTimeoutRef.current = window.setTimeout(() => {
      setIsPointerTicking(false);
    }, 65);
    if (soundEnabledRef.current) {
      playTickSound();
    }
  }

  async function persistResult(name: string, slice: WheelSlice) {
    setIsSaving(true);
    try {
      await saveSpinRecord(name, slice.id);
      setOutcome({
        participantName: name,
        slice,
        saved: true,
        saveError: null,
      });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      let friendly = 'Não foi possível guardar o resultado no servidor.';
      if (rawMessage.toLowerCase().includes('permission')) {
        friendly =
          'Permissão recusada no Firestore. Verifica se as regras de segurança foram publicadas.';
      } else if (rawMessage.toLowerCase().includes('offline')) {
        friendly = 'Sem ligação à internet para guardar o resultado.';
      }
      setOutcome({
        participantName: name,
        slice,
        saved: false,
        saveError: friendly,
      });
    } finally {
      setIsSaving(false);
    }
  }

  function startSpin() {
    if (isSpinning || isSaving) return;

    const trimmedName = participantName.trim();
    if (!trimmedName) {
      setInputError('Introduz o teu nome ou o nome da equipa antes de rodar.');
      return;
    }

    setInputError(null);
    setOutcome(null);
    setIsSpinning(true);

    const chosenSlice = pickWeightedColor();
    const startRotation = rotationRef.current;
    const targetRotation = computeTargetRotation(startRotation, chosenSlice.id);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const durationMs = prefersReducedMotion ? 450 : 4200;

    const startTime = performance.now();
    let lastSliceIdx = getSliceIndexAtRotation(startRotation);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quartic deceleration curve
      const eased = 1 - Math.pow(1 - t, 4);
      const currentDeg = startRotation + (targetRotation - startRotation) * eased;

      rotationRef.current = currentDeg;
      setRotationDeg(currentDeg);

      const currentSliceIdx = getSliceIndexAtRotation(currentDeg);
      if (currentSliceIdx !== lastSliceIdx) {
        lastSliceIdx = currentSliceIdx;
        if (!prefersReducedMotion) {
          triggerPointerTick();
        }
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setIsSpinning(false);
        setIsPointerTicking(false);
        if (soundEnabledRef.current) {
          playWinChime();
        }
        void persistResult(trimmedName, chosenSlice);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    startSpin();
  }

  function handleResetForNext() {
    setParticipantName('');
    setInputError(null);
    setOutcome(null);
  }

  return (
    <section className="max-w-6xl mx-auto px-6 py-10 md:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left: Color Wheel Focal Anchor */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <ColorWheel
            rotationDeg={rotationDeg}
            isPointerTicking={isPointerTicking}
            isSpinning={isSpinning}
            onCenterClick={startSpin}
          />
          <div className="mt-5 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Som ligado</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                  <span>Som desligado</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Name Entry & Spin Result */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-7 sm:p-8">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 [text-wrap:balance]">
              Roda a Roda das Cores
            </h1>
            <p className="mt-2.5 text-base text-zinc-600 leading-relaxed">
              Escreve o teu nome ou o nome da tua equipa e roda para sortear a tua cor.
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="participant-name"
                  className="block text-sm font-medium text-zinc-800 mb-2"
                >
                  Nome ou Equipa
                </label>
                <input
                  id="participant-name"
                  type="text"
                  value={participantName}
                  maxLength={80}
                  disabled={isSpinning || isSaving}
                  onChange={(e) => {
                    setParticipantName(e.target.value);
                    if (inputError) setInputError(null);
                  }}
                  placeholder="Ex.: Equipa Alfa ou João Silva"
                  className="w-full min-h-[46px] px-4 py-2.5 text-base bg-zinc-50 border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 disabled:opacity-60 transition-colors"
                />
                {inputError && (
                  <p className="mt-2 text-sm text-red-600 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{inputError}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSpinning || isSaving}
                className="w-full min-h-[48px] px-5 py-3 text-base font-semibold text-white bg-[#18181B] rounded-lg hover:bg-zinc-800 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap"
              >
                {isSpinning
                  ? 'A rodar...'
                  : isSaving
                    ? 'A guardar resultado...'
                    : 'Rodar a Roda'}
              </button>
            </form>

            {outcome && (
              <div
                aria-live="polite"
                className="mt-7 pt-6 border-t border-zinc-200 space-y-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-500">
                      Resultado atribuído
                    </p>
                    <p className="mt-0.5 text-lg font-semibold text-zinc-900 truncate">
                      {outcome.participantName}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`w-8 h-8 rounded-md ${outcome.slice.swatchClass}`}
                      aria-hidden="true"
                    />
                    <span className="font-display text-2xl font-bold text-zinc-900">
                      {outcome.slice.label}
                    </span>
                  </div>
                </div>

                {outcome.saved ? (
                  <p className="text-sm text-emerald-700 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Jogada guardada no registo do evento.</span>
                  </p>
                ) : outcome.saveError ? (
                  <div className="space-y-2">
                    <p className="text-sm text-red-600 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{outcome.saveError}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => void persistResult(outcome.participantName, outcome.slice)}
                      className="text-sm font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-700 cursor-pointer"
                    >
                      Tentar guardar novamente
                    </button>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={handleResetForNext}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Nova Jogada</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
