import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Clock,
  Utensils,
  ExternalLink,
  PlayCircle,
  ArrowLeftRight,
  Minus,
  Plus,
  Check,
} from 'lucide-react';
import type { ScheduleMeal } from '../api/user';
import { getMealImageCandidates } from '../utils/mealImages';
import { buildFallbackRecipeUrl, isSafeHttpUrl, scaleIngredientAmount } from '../utils/schedule';

type Props = {
  day: string;
  meal: ScheduleMeal;
  onClose: () => void;
  onRequestSwap?: () => void;
};

const RecipeSheet: React.FC<Props> = ({ day, meal, onClose, onRequestSwap }) => {
  const baseServings = Math.max(1, meal.servings || 1);
  const [servings, setServings] = useState(baseServings);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const imageCandidates = useMemo(() => getMealImageCandidates(meal), [meal]);
  const [imgIdx, setImgIdx] = useState(0);

  useEffect(() => {
    setImgIdx(0);
    setServings(Math.max(1, meal.servings || 1));
    setCheckedIngredients({});
  }, [meal.id, meal.recipe?.image_url, meal.servings]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const ratio = servings / baseServings;
  const scaledCalories = Math.round((meal.estimated_calories || 0) * ratio);
  const scaledProtein = Math.round((meal.macros?.protein_g || 0) * ratio);
  const scaledCarbs = Math.round((meal.macros?.carb_g || 0) * ratio);
  const scaledFat = Math.round((meal.macros?.fat_g || 0) * ratio);

  const imageUrl = imgIdx < imageCandidates.length ? imageCandidates[imgIdx] : '';
  const rawSourceUrl = meal.recipe?.source_url?.trim() || '';
  const sourceUrl = isSafeHttpUrl(rawSourceUrl) ? rawSourceUrl : '';
  const rawYoutubeUrl = meal.recipe?.youtube_url?.trim() || '';
  const youtubeUrl = isSafeHttpUrl(rawYoutubeUrl) ? rawYoutubeUrl : '';
  const fallbackSearchUrl = buildFallbackRecipeUrl(meal.title || meal.suggestion);

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-sheet-title"
      onClick={onClose}
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        {imageUrl ? (
          <div className="recipe-hero">
            <img
              src={imageUrl}
              alt={meal.title}
              className="recipe-hero__img"
              onError={() => setImgIdx((idx) => idx + 1)}
            />
            <div className="recipe-hero__scrim" aria-hidden="true" />
            <div className="recipe-hero__overlay">
              <span className="recipe-hero__pill">{day} · {meal.meal}</span>
              <span className="recipe-hero__pill tabular">
                <Clock size={12} aria-hidden="true" /> {meal.prep_time_min || 15} min
              </span>
            </div>
            <button
              type="button"
              className="icon-btn recipe-hero__close"
              onClick={onClose}
              aria-label="Close recipe"
            >
              <X size={18} />
            </button>
          </div>
        ) : (
          <div className="recipe-hero recipe-hero--fallback">
            <span className="recipe-hero__icon" aria-hidden="true">
              <Utensils size={28} />
            </span>
            <button
              type="button"
              className="icon-btn recipe-hero__close"
              onClick={onClose}
              aria-label="Close recipe"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="sheet-body stack">
          <div className="stack-sm">
            <div className="row" style={{ flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
              <span className="chip chip--accent">
                {day} · {meal.meal}
              </span>
              <span className="chip">
                <Clock size={13} aria-hidden="true" /> {meal.prep_time_min || 15} min
              </span>
              {meal.recipe?.area && <span className="chip">{meal.recipe.area}</span>}
              {meal.recipe?.category && <span className="chip">{meal.recipe.category}</span>}
            </div>
            <h2 id="recipe-sheet-title" className="section-title" style={{ marginBottom: 0 }}>
              {meal.title}
            </h2>
            {meal.suggestion && meal.suggestion !== meal.title && (
              <p className="text-body text-secondary">{meal.suggestion}</p>
            )}
          </div>

          <div className="recipe-nutrition card card--inset">
            <div className="row-between">
              <span className="text-label text-secondary">Servings</span>
              <div className="stepper" aria-label="Adjust servings">
                <button
                  type="button"
                  className="stepper__btn"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  disabled={servings <= 1}
                  aria-label="Decrease servings"
                >
                  <Minus size={14} />
                </button>
                <span className="stepper__value tabular">{servings}</span>
                <button
                  type="button"
                  className="stepper__btn"
                  onClick={() => setServings((s) => Math.min(6, s + 1))}
                  disabled={servings >= 6}
                  aria-label="Increase servings"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="recipe-macros tabular">
              <div className="recipe-macro">
                <span className="recipe-macro__val">{scaledCalories}</span>
                <span className="recipe-macro__lbl">kcal</span>
              </div>
              <div className="recipe-macro">
                <span className="recipe-macro__val">{scaledProtein}g</span>
                <span className="recipe-macro__lbl">Protein</span>
              </div>
              <div className="recipe-macro">
                <span className="recipe-macro__val">{scaledCarbs}g</span>
                <span className="recipe-macro__lbl">Carbs</span>
              </div>
              <div className="recipe-macro">
                <span className="recipe-macro__val">{scaledFat}g</span>
                <span className="recipe-macro__lbl">Fat</span>
              </div>
            </div>
          </div>

          {meal.ingredients && meal.ingredients.length > 0 && (
            <section className="stack-sm">
              <h3 className="card__title">Ingredients</h3>
              <ul className="recipe-ingredients">
                {meal.ingredients.map((ing, idx) => {
                  const checked = !!checkedIngredients[idx];
                  const scaledAmt = scaleIngredientAmount(ing.amount, baseServings, servings);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        className={`recipe-ing-row ${checked ? 'is-checked' : ''}`}
                        onClick={() => toggleIngredient(idx)}
                        aria-pressed={checked}
                      >
                        <span className="recipe-ing-check" aria-hidden="true">
                          {checked && <Check size={12} strokeWidth={3} />}
                        </span>
                        <span className="recipe-ing-item">{ing.item}</span>
                        <span className="recipe-ing-amt tabular">{scaledAmt}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {meal.steps && meal.steps.length > 0 && (
            <section className="stack-sm">
              <h3 className="card__title">Preparation</h3>
              <ol className="recipe-steps">
                {meal.steps.map((step, idx) => (
                  <li key={idx} className="recipe-step">
                    <span className="recipe-step__num tabular">{idx + 1}</span>
                    <span className="text-body text-secondary">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="recipe-links stack-sm">
            <h3 className="card__title">Recipe Links</h3>
            <div className="recipe-links__row">
              {sourceUrl ? (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary btn--sm"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  <span>View Original Recipe</span>
                </a>
              ) : (
                <a
                  href={fallbackSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary btn--sm"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  <span>Find Recipe Online</span>
                </a>
              )}

              {youtubeUrl && (
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--secondary btn--sm"
                >
                  <PlayCircle size={15} aria-hidden="true" />
                  <span>Watch Video</span>
                </a>
              )}

              {onRequestSwap && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={onRequestSwap}
                >
                  <ArrowLeftRight size={15} aria-hidden="true" />
                  <span>Swap Meal</span>
                </button>
              )}
            </div>
            {meal.recipe?.matched_title && (
              <p className="text-label text-tertiary">
                Recipe inspiration matched via TheMealDB: {meal.recipe.matched_title}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default RecipeSheet;
