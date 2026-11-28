import React, { useEffect, useState } from 'react';
import { X, Sparkles, AlertCircle } from 'lucide-react';
import type { ScheduleMeal } from '../api/user';

type Props = {
  day: string;
  meal: ScheduleMeal;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (instruction: string) => void;
};

const PRESETS = [
  'Quick under 15 minutes',
  'Higher protein option',
  'Vegetarian alternative',
  'Lighter calories',
  'Mediterranean style',
];

const MealSwapSheet: React.FC<Props> = ({
  day,
  meal,
  submitting,
  error,
  onClose,
  onSubmit,
}) => {
  const [instruction, setInstruction] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = instruction.trim();
    if (!trimmed || submitting) return;
    onSubmit(trimmed);
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-sheet-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="sheet-panel sheet-panel--compact" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <div className="sheet-body stack">
          <div className="row-between">
            <div className="stack-sm" style={{ gap: '2px' }}>
              <span className="text-label text-accent">
                {day} · {meal.meal}
              </span>
              <h2 id="swap-sheet-title" className="card__title">
                Swap meal
              </h2>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close swap sheet"
            >
              <X size={18} />
            </button>
          </div>

          <div className="card card--inset stack-sm" style={{ gap: '2px' }}>
            <span className="text-label text-tertiary">Current meal</span>
            <span className="text-body" style={{ fontWeight: 600 }}>
              {meal.title}
            </span>
            <span className="text-label text-secondary tabular">
              {meal.estimated_calories} kcal · P {meal.macros?.protein_g ?? 0}g · C {meal.macros?.carb_g ?? 0}g · F {meal.macros?.fat_g ?? 0}g
            </span>
          </div>

          <div className="stack-sm">
            <span className="field__label">Quick suggestions</span>
            <div className="swap-presets">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`chip swap-preset ${instruction === preset ? 'chip--accent' : ''}`}
                  onClick={() => setInstruction(preset)}
                  disabled={submitting}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <form className="stack" onSubmit={handleSubmit}>
            <div className="field">
              <label className="field__label" htmlFor="swap-instruction">
                What would you like instead?
              </label>
              <textarea
                id="swap-instruction"
                className="textarea"
                placeholder="e.g., Savory high-protein option without dairy, or salmon rice bowl"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                disabled={submitting}
                rows={3}
              />
            </div>

            {error && (
              <div className="error-banner" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn--primary btn--block"
              disabled={submitting || !instruction.trim()}
              aria-busy={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  <span>Generating replacement...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>Replace Meal</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default MealSwapSheet;
