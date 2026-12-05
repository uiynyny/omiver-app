import React, { useEffect, useMemo, useState } from 'react';
import { Apple, Coffee, Salad, Utensils } from 'lucide-react';
import { getMealImageCandidates, type MealImageInput } from '../utils/mealImages';

export const MealSlotIcon: React.FC<{ meal?: string; size?: number }> = ({ meal = '', size = 20 }) => {
  switch (meal.toLowerCase()) {
    case 'breakfast':
      return <Coffee size={size} aria-hidden="true" />;
    case 'lunch':
      return <Salad size={size} aria-hidden="true" />;
    case 'snack':
      return <Apple size={size} aria-hidden="true" />;
    default:
      return <Utensils size={size} aria-hidden="true" />;
  }
};

type Props = {
  meal: MealImageInput & { id?: string };
  alt?: string;
  className?: string;
  iconSize?: number;
  letterFallback?: boolean;
};

/**
 * Renders a dish-matched photo advancing cleanly through curated fallback candidates
 * if an upstream image fails to load, falling back to an icon or slot initial without loops.
 */
const MealPhoto: React.FC<Props> = ({
  meal,
  alt,
  className = '',
  iconSize = 22,
  letterFallback = false,
}) => {
  const candidates = useMemo(() => getMealImageCandidates(meal), [meal]);
  const resetKey = `${meal.id || ''}:${candidates.join('|')}`;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [resetKey]);

  const activeUrl = attempt < candidates.length ? candidates[attempt] : '';

  if (activeUrl) {
    return (
      <img
        src={activeUrl}
        alt={alt ?? meal.title ?? 'Meal photo'}
        className={className}
        loading="lazy"
        onError={() => setAttempt((idx) => idx + 1)}
      />
    );
  }

  if (letterFallback) {
    return <span className="week-card__meal-slot">{(meal.meal || 'M').slice(0, 1)}</span>;
  }

  return <MealSlotIcon meal={meal.meal} size={iconSize} />;
};

export default MealPhoto;
