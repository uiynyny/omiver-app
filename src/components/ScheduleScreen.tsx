import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Dumbbell,
  ExternalLink,
  Flame,
  PlayCircle,
  RefreshCw,
  Salad,
  ShoppingCart,
  Sparkles,
  Utensils,
  Apple,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import {
  fetchSchedule,
  generateSchedule,
  repromptScheduleMeal,
  updateScheduleCompletion,
  type ScheduleDay,
  type ScheduleMeal,
  type ScheduleResponse,
} from '../api/user';
import {
  WEEKDAYS,
  WEEKDAY_SHORT,
  getLocalIsoWeekKey,
  getTodayWeekday,
  sumDayNutrition,
  type WeekdayName,
} from '../utils/schedule';
import BottomNav from './BottomNav';
import RecipeSheet from './RecipeSheet';
import MealSwapSheet from './MealSwapSheet';
import ShoppingListSheet from './ShoppingListSheet';
import './ScheduleScreen.css';

const focusChipClass = (focus: string): string => {
  const f = (focus || '').toLowerCase();
  if (f.includes('strength')) return 'chip chip--accent';
  if (f.includes('cardio')) return 'chip chip--optimal';
  if (f.includes('mobility') || f.includes('recovery')) return 'chip chip--watch';
  return 'chip';
};

const MealSlotIcon: React.FC<{ meal: string }> = ({ meal }) => {
  switch (meal.toLowerCase()) {
    case 'breakfast':
      return <Coffee size={20} aria-hidden="true" />;
    case 'lunch':
      return <Salad size={20} aria-hidden="true" />;
    case 'snack':
      return <Apple size={20} aria-hidden="true" />;
    default:
      return <Utensils size={20} aria-hidden="true" />;
  }
};

const ScheduleScreen: React.FC = () => {
  const { state } = useAppContext();
  const clientId = state.auth.clientId;
  const weekKey = useMemo(() => getLocalIsoWeekKey(), []);
  const todayWeekday = useMemo(() => getTodayWeekday(), []);

  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [generating, setGenerating] = useState(false);

  const [viewMode, setViewMode] = useState<'today' | 'week'>('today');
  const [selectedDay, setSelectedDay] = useState<WeekdayName>(todayWeekday);
  const [includeBiomarkers, setIncludeBiomarkers] = useState(true);
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);
  const [workoutExpanded, setWorkoutExpanded] = useState(true);
  const [precautionsOpen, setPrecautionsOpen] = useState(false);

  const [activeRecipe, setActiveRecipe] = useState<{ day: string; meal: ScheduleMeal } | null>(null);
  const [swapTarget, setSwapTarget] = useState<{ day: string; meal: ScheduleMeal } | null>(null);
  const [shoppingSheetScope, setShoppingSheetScope] = useState<'day' | 'week' | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [swapError, setSwapError] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const loadScheduleData = useCallback(async () => {
    if (!clientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchSchedule(clientId, weekKey);
      setSchedule(data);
      setIncludeBiomarkers(data.has_biomarkers);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your weekly schedule.');
    } finally {
      setLoading(false);
    }
  }, [clientId, weekKey]);

  useEffect(() => {
    void loadScheduleData();
  }, [loadScheduleData]);

  const handleGenerate = async () => {
    if (!clientId || generating) return;
    setGenerating(true);
    setActionError('');
    setShowRegenConfirm(false);
    try {
      const data = await generateSchedule(clientId, {
        includeBiomarkers: schedule?.has_biomarkers ? includeBiomarkers : false,
        weekKey,
      });
      setSchedule(data);
      setBrokenImages({});
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate your weekly schedule.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleMealComplete = async (day: string, meal: ScheduleMeal) => {
    if (!clientId || !schedule) return;
    const prevCompleted = meal.completed;
    const nextCompleted = !prevCompleted;

    // Optimistic update targeting only this meal slot so concurrent taps never clobber each other
    setSchedule((curr) =>
      curr
        ? {
            ...curr,
            days: curr.days.map((d) =>
              d.day === day
                ? {
                    ...d,
                    meals: d.meals.map((m) => (m.id === meal.id ? { ...m, completed: nextCompleted } : m)),
                  }
                : d,
            ),
          }
        : curr,
    );
    setActionError('');

    try {
      const updated = await updateScheduleCompletion({
        client_id: clientId,
        meal_plan_id: schedule.meal_plan_id,
        exercise_plan_id: schedule.exercise_plan_id,
        week_key: weekKey,
        day,
        meal_id: meal.id,
        completed: nextCompleted,
      });
      const serverMeal = updated.days
        .find((d) => d.day === day)
        ?.meals.find((m) => m.id === meal.id);
      if (serverMeal) {
        setSchedule((curr) =>
          curr
            ? {
                ...curr,
                days: curr.days.map((d) =>
                  d.day === day
                    ? {
                        ...d,
                        meals: d.meals.map((m) =>
                          m.id === meal.id ? { ...m, completed: serverMeal.completed } : m,
                        ),
                      }
                    : d,
                ),
              }
            : curr,
        );
      }
    } catch (err) {
      setSchedule((curr) =>
        curr
          ? {
              ...curr,
              days: curr.days.map((d) =>
                d.day === day
                  ? {
                      ...d,
                      meals: d.meals.map((m) => (m.id === meal.id ? { ...m, completed: prevCompleted } : m)),
                    }
                  : d,
              ),
            }
          : curr,
      );
      setActionError(err instanceof Error ? err.message : 'Could not save meal check-off.');
    }
  };

  const handleToggleWorkoutComplete = async (dayObj: ScheduleDay) => {
    if (!clientId || !schedule || !dayObj.workout) return;
    const prevCompleted = dayObj.workout.completed;
    const nextCompleted = !prevCompleted;

    setSchedule((curr) =>
      curr
        ? {
            ...curr,
            days: curr.days.map((d) =>
              d.day === dayObj.day && d.workout
                ? { ...d, workout: { ...d.workout, completed: nextCompleted } }
                : d,
            ),
          }
        : curr,
    );
    setActionError('');

    try {
      const updated = await updateScheduleCompletion({
        client_id: clientId,
        meal_plan_id: schedule.meal_plan_id,
        exercise_plan_id: schedule.exercise_plan_id,
        week_key: weekKey,
        day: dayObj.day,
        workout: true,
        completed: nextCompleted,
      });
      const serverWorkout = updated.days.find((d) => d.day === dayObj.day)?.workout;
      if (serverWorkout) {
        setSchedule((curr) =>
          curr
            ? {
                ...curr,
                days: curr.days.map((d) =>
                  d.day === dayObj.day && d.workout
                    ? { ...d, workout: { ...d.workout, completed: serverWorkout.completed } }
                    : d,
                ),
              }
            : curr,
        );
      }
    } catch (err) {
      setSchedule((curr) =>
        curr
          ? {
              ...curr,
              days: curr.days.map((d) =>
                d.day === dayObj.day && d.workout
                  ? { ...d, workout: { ...d.workout, completed: prevCompleted } }
                  : d,
              ),
            }
          : curr,
      );
      setActionError(err instanceof Error ? err.message : 'Could not save workout check-off.');
    }
  };

  const handleSwapSubmit = async (instruction: string) => {
    if (!schedule?.meal_plan_id || !swapTarget || swapping) return;
    setSwapping(true);
    setSwapError('');
    try {
      const res = await repromptScheduleMeal(schedule.meal_plan_id, {
        day: swapTarget.day,
        meal_type: swapTarget.meal.meal,
        instruction,
        week_key: weekKey,
      });
      setSchedule(res.schedule);
      setSwapTarget(null);
      setActiveRecipe(null);
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Could not replace that meal. Please try again.');
    } finally {
      setSwapping(false);
    }
  };

  const activeDayObj: ScheduleDay | undefined = useMemo(() => {
    if (!schedule?.days?.length) return undefined;
    return (
      schedule.days.find((d) => d.day.toLowerCase() === selectedDay.toLowerCase()) ||
      schedule.days[0]
    );
  }, [schedule, selectedDay]);

  const plannedTotals = useMemo(
    () => (activeDayObj ? sumDayNutrition(activeDayObj.meals, false) : { calories: 0, protein_g: 0, carb_g: 0, fat_g: 0 }),
    [activeDayObj],
  );
  const loggedTotals = useMemo(
    () => (activeDayObj ? sumDayNutrition(activeDayObj.meals, true) : { calories: 0, protein_g: 0, carb_g: 0, fat_g: 0 }),
    [activeDayObj],
  );

  const targetCalories = schedule?.dashboard_goals?.target_calories || plannedTotals.calories || 2000;
  const targetProtein = schedule?.dashboard_goals?.macros?.protein_g || plannedTotals.protein_g || 140;
  const targetCarbs = schedule?.dashboard_goals?.macros?.carb_g || plannedTotals.carb_g || 200;
  const targetFat = schedule?.dashboard_goals?.macros?.fat_g || plannedTotals.fat_g || 65;

  const calPct = Math.min(100, Math.round((loggedTotals.calories / Math.max(1, targetCalories)) * 100));
  const proPct = Math.min(100, Math.round((loggedTotals.protein_g / Math.max(1, targetProtein)) * 100));
  const carbPct = Math.min(100, Math.round((loggedTotals.carb_g / Math.max(1, targetCarbs)) * 100));
  const fatPct = Math.min(100, Math.round((loggedTotals.fat_g / Math.max(1, targetFat)) * 100));

  return (
    <div className="screen screen--nav">
      <header className="app-header">
        <span />
        <span className="app-header__title">Schedule</span>
        {schedule?.has_schedule ? (
          <button
            type="button"
            className="icon-btn icon-btn--plain"
            onClick={() => setShowRegenConfirm(true)}
            disabled={generating}
            aria-label="Regenerate weekly schedule"
            title="Regenerate weekly schedule"
          >
            <RefreshCw size={18} className={generating ? 'spin-icon' : ''} />
          </button>
        ) : (
          <span />
        )}
      </header>

      <main className="container schedule__main">
        {loadError && (
          <div className="error-banner" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <div className="stack-sm" style={{ flex: 1 }}>
              <span>{loadError}</span>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => void loadScheduleData()}
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <div className="error-banner" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        {loading || generating ? (
          <div className="stack" aria-busy="true">
            <div className="card stack-sm" style={{ textAlign: 'center', padding: 'var(--sp-6)' }}>
              <span className="spinner" style={{ marginInline: 'auto' }} aria-hidden="true" />
              <p className="card__title">
                {generating ? 'Building your 7-day diet & fitness schedule...' : 'Loading your schedule...'}
              </p>
              {generating && (
                <p className="text-label text-secondary">
                  Calibrating macros, matching recipes, and balancing workouts for the week.
                </p>
              )}
            </div>
            <div className="skeleton" style={{ height: 112 }} />
            <div className="skeleton" style={{ height: 96 }} />
            <div className="skeleton" style={{ height: 96 }} />
          </div>
        ) : schedule && !schedule.has_schedule ? (
          <section className="card stack fade-in schedule__empty">
            <div className="empty-state" style={{ paddingBlock: 'var(--sp-4)' }}>
              <span className="empty-state__icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>
                <CalendarDays size={26} />
              </span>
              <h1 className="section-title" style={{ marginBottom: 0 }}>
                Your Weekly Schedule
              </h1>
              <p className="empty-state__body">
                Generate a 7-day diet and workout plan calibrated to your goals—with tappable recipes and easy meal swaps.
              </p>
            </div>

            {schedule.dashboard_goals && (
              <div className="card card--inset stack-sm">
                <span className="section-label">Estimated daily targets</span>
                <div className="recipe-macros tabular">
                  <div className="recipe-macro">
                    <span className="recipe-macro__val">{schedule.dashboard_goals.target_calories}</span>
                    <span className="recipe-macro__lbl">kcal</span>
                  </div>
                  <div className="recipe-macro">
                    <span className="recipe-macro__val">{schedule.dashboard_goals.macros.protein_g}g</span>
                    <span className="recipe-macro__lbl">Protein</span>
                  </div>
                  <div className="recipe-macro">
                    <span className="recipe-macro__val">{schedule.dashboard_goals.macros.carb_g}g</span>
                    <span className="recipe-macro__lbl">Carbs</span>
                  </div>
                  <div className="recipe-macro">
                    <span className="recipe-macro__val">{schedule.dashboard_goals.macros.fat_g}g</span>
                    <span className="recipe-macro__lbl">Fat</span>
                  </div>
                </div>
              </div>
            )}

            {schedule.has_biomarkers && (
              <label className="schedule__toggle-row">
                <input
                  type="checkbox"
                  checked={includeBiomarkers}
                  onChange={(e) => setIncludeBiomarkers(e.target.checked)}
                />
                <span className="stack-sm" style={{ gap: '2px' }}>
                  <span className="text-body" style={{ fontWeight: 600 }}>
                    Personalize with my lab biomarkers
                  </span>
                  <span className="text-label text-secondary">
                    Optional—leave unchecked to generate from your profile &amp; goals only.
                  </span>
                </span>
              </label>
            )}

            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => void handleGenerate()}
              disabled={generating}
            >
              <Sparkles size={17} aria-hidden="true" />
              <span>Generate Weekly Schedule</span>
            </button>
          </section>
        ) : schedule && schedule.has_schedule ? (
          <>
            <div className="row-between" style={{ gap: 'var(--sp-3)' }}>
              <div className="segmented segmented--block" role="tablist" aria-label="Schedule view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'today'}
                  className="segmented__item"
                  onClick={() => setViewMode('today')}
                >
                  Today
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'week'}
                  className="segmented__item"
                  onClick={() => setViewMode('week')}
                >
                  Week
                </button>
              </div>
            </div>

            {viewMode === 'today' && activeDayObj ? (
              <div className="stack fade-in">
                {/* 7-day horizontal strip */}
                <div className="day-strip" role="tablist" aria-label="Days of week">
                  {WEEKDAYS.map((dayName) => {
                    const dayData = schedule.days.find((d) => d.day === dayName);
                    const isSelected = activeDayObj.day === dayName;
                    const isToday = todayWeekday === dayName;
                    const hasWorkout = dayData?.workout && dayData.workout.focus.toLowerCase() !== 'rest';
                    const allMealsDone =
                      !!dayData?.meals?.length && dayData.meals.every((m) => m.completed);

                    return (
                      <button
                        key={dayName}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-label={dayName}
                        className={`day-pill ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                        onClick={() => setSelectedDay(dayName)}
                      >
                        <span className="day-pill__letter">{WEEKDAY_SHORT[dayName]}</span>
                        <span className="day-pill__dots" aria-hidden="true">
                          {allMealsDone && <span className="day-pill__dot day-pill__dot--done" />}
                          {!allMealsDone && hasWorkout && <span className="day-pill__dot" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Daily Calorie & Macro Progress Card (Eat This Much style) */}
                <section className="card schedule-macros-card stack-sm">
                  <div className="row-between">
                    <div className="row" style={{ gap: 'var(--sp-2)' }}>
                      <Flame size={17} className="text-accent" aria-hidden="true" />
                      <h2 className="card__title" style={{ margin: 0 }}>
                        {activeDayObj.day}
                        {activeDayObj.day === todayWeekday ? ' · Today' : ''}
                      </h2>
                    </div>
                    <span className="text-label tabular">
                      <strong>{loggedTotals.calories}</strong> / {targetCalories} kcal
                    </span>
                  </div>

                  <div className="progress" aria-label="Daily calorie progress">
                    <div className="progress__fill" style={{ width: `${calPct}%` }} />
                  </div>

                  <div className="macro-bars tabular">
                    <div className="macro-bar">
                      <div className="macro-bar__head">
                        <span>Protein</span>
                        <span>
                          {loggedTotals.protein_g}/{targetProtein}g
                        </span>
                      </div>
                      <div className="progress progress--thin">
                        <div className="progress__fill progress__fill--optimal" style={{ width: `${proPct}%` }} />
                      </div>
                    </div>
                    <div className="macro-bar">
                      <div className="macro-bar__head">
                        <span>Carbs</span>
                        <span>
                          {loggedTotals.carb_g}/{targetCarbs}g
                        </span>
                      </div>
                      <div className="progress progress--thin">
                        <div className="progress__fill" style={{ width: `${carbPct}%` }} />
                      </div>
                    </div>
                    <div className="macro-bar">
                      <div className="macro-bar__head">
                        <span>Fat</span>
                        <span>
                          {loggedTotals.fat_g}/{targetFat}g
                        </span>
                      </div>
                      <div className="progress progress--thin">
                        <div className="progress__fill progress__fill--watch" style={{ width: `${fatPct}%` }} />
                      </div>
                    </div>
                  </div>
                </section>

                {/* Meals section (SideChef recipe-linked meal cards) */}
                <section className="stack-sm">
                  <div className="row-between" style={{ gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                    <div className="row" style={{ gap: 'var(--sp-2)' }}>
                      <h2 className="section-label">Meals</h2>
                      <span className="text-label text-tertiary tabular">
                        · {plannedTotals.calories} kcal planned
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm shopping-trigger-btn"
                      onClick={() => setShoppingSheetScope('day')}
                    >
                      <ShoppingCart size={14} aria-hidden="true" />
                      <span>Shopping List</span>
                    </button>
                  </div>

                  <div className="stack-sm">
                    {activeDayObj.meals.map((meal) => {
                      const imgKey = `${meal.id}:${meal.recipe?.image_url || ''}`;
                      const imgUrl = !brokenImages[imgKey] && meal.recipe?.image_url ? meal.recipe.image_url : '';
                      const hasExternalRecipe = !!(meal.recipe?.source_url || meal.recipe?.youtube_url);
                      return (
                        <article
                          key={meal.id}
                          className={`card meal-card ${meal.completed ? 'is-completed' : ''}`}
                        >
                          <button
                            type="button"
                            className="meal-card__main"
                            onClick={() => setActiveRecipe({ day: activeDayObj.day, meal })}
                          >
                            <div className="meal-card__thumb">
                              {imgUrl ? (
                                <img
                                  src={imgUrl}
                                  alt={meal.title}
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                                  }
                                />
                              ) : (
                                <MealSlotIcon meal={meal.meal} />
                              )}
                            </div>

                            <div className="meal-card__body">
                              <div className="meal-card__meta-row">
                                <span className="meal-card__slot">{meal.meal}</span>
                                <span className="meal-card__dot" aria-hidden="true">·</span>
                                <span className="meal-card__time tabular">
                                  <Clock size={12} aria-hidden="true" /> {meal.prep_time_min || 15}m
                                </span>
                                {hasExternalRecipe && (
                                  <span className="meal-card__recipe-pill">
                                    {meal.recipe?.youtube_url ? (
                                      <PlayCircle size={11} aria-hidden="true" />
                                    ) : (
                                      <ExternalLink size={11} aria-hidden="true" />
                                    )}
                                    <span>Recipe</span>
                                  </span>
                                )}
                              </div>

                              <h3 className="meal-card__title">{meal.title}</h3>

                              <span className="meal-card__macros tabular">
                                {meal.estimated_calories} kcal · P{meal.macros?.protein_g ?? 0} · C
                                {meal.macros?.carb_g ?? 0} · F{meal.macros?.fat_g ?? 0}
                              </span>
                            </div>
                          </button>

                          <div className="meal-card__actions">
                            <button
                              type="button"
                              className={`meal-check-btn ${meal.completed ? 'is-done' : ''}`}
                              onClick={() => void handleToggleMealComplete(activeDayObj.day, meal)}
                              aria-pressed={meal.completed}
                              aria-label={meal.completed ? `Uncheck ${meal.title}` : `Mark ${meal.title} eaten`}
                            >
                              {meal.completed && <Check size={14} strokeWidth={3} />}
                            </button>

                            <button
                              type="button"
                              className="meal-swap-btn"
                              onClick={() => {
                                setSwapError('');
                                setSwapTarget({ day: activeDayObj.day, meal });
                              }}
                              aria-label={`Swap ${meal.meal}`}
                              title={`Swap ${meal.meal}`}
                            >
                              <ArrowLeftRight size={15} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>

                {/* Fitness section */}
                {activeDayObj.workout && (
                  <section className="stack-sm">
                    <h2 className="section-label">Fitness</h2>
                    <article className={`card workout-card stack-sm ${activeDayObj.workout.completed ? 'is-completed' : ''}`}>
                      <div className="row-between" style={{ alignItems: 'flex-start' }}>
                        <button
                          type="button"
                          className="workout-card__head"
                          onClick={() => setWorkoutExpanded((prev) => !prev)}
                          aria-expanded={workoutExpanded}
                        >
                          <span className="workout-card__icon" aria-hidden="true">
                            <Dumbbell size={19} />
                          </span>
                          <div className="stack-sm" style={{ gap: '4px', textAlign: 'left', flex: 1 }}>
                            <div className="row" style={{ gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                              <span className={focusChipClass(activeDayObj.workout.focus)} style={{ minHeight: 24, padding: '0 10px', fontSize: 'var(--fs-micro)' }}>
                                {activeDayObj.workout.focus}
                              </span>
                              <span className="text-label text-tertiary tabular">
                                {activeDayObj.workout.duration_min} min
                              </span>
                            </div>
                            <h3 className="card__title" style={{ margin: 0 }}>
                              {activeDayObj.workout.title}
                            </h3>
                          </div>
                        </button>

                        <div className="row" style={{ gap: 'var(--sp-2)' }}>
                          <button
                            type="button"
                            className={`meal-check-btn ${activeDayObj.workout.completed ? 'is-done' : ''}`}
                            onClick={() => void handleToggleWorkoutComplete(activeDayObj)}
                            aria-pressed={activeDayObj.workout.completed}
                            aria-label={activeDayObj.workout.completed ? 'Uncheck workout' : 'Mark workout completed'}
                          >
                            {activeDayObj.workout.completed && <Check size={14} strokeWidth={3} />}
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--plain"
                            style={{ width: 32, height: 32 }}
                            onClick={() => setWorkoutExpanded((prev) => !prev)}
                            aria-label="Toggle workout exercises"
                          >
                            {workoutExpanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                          </button>
                        </div>
                      </div>

                      {workoutExpanded && (
                        <div className="stack-sm" style={{ paddingTop: 'var(--sp-1)' }}>
                          {activeDayObj.workout.exercises?.length > 0 && (
                            <ul className="workout-ex-list">
                              {activeDayObj.workout.exercises.map((ex, idx) => (
                                <li key={idx} className="workout-ex-row">
                                  <span className="text-body">{ex.name}</span>
                                  <span className="text-label text-secondary tabular">{ex.sets_reps}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {activeDayObj.workout.notes && (
                            <p className="text-label text-secondary">{activeDayObj.workout.notes}</p>
                          )}
                        </div>
                      )}
                    </article>

                    {schedule.exercise_precautions?.length > 0 && (
                      <div className="card card--inset stack-sm">
                        <button
                          type="button"
                          className="row-between"
                          onClick={() => setPrecautionsOpen((o) => !o)}
                          aria-expanded={precautionsOpen}
                        >
                          <span className="text-label text-watch" style={{ fontWeight: 600 }}>
                            Clinical Precautions ({schedule.exercise_precautions.length})
                          </span>
                          {precautionsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                        {precautionsOpen && (
                          <ul className="schedule-precautions">
                            {schedule.exercise_precautions.map((p, idx) => (
                              <li key={idx} className="text-label text-secondary">
                                {p}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </section>
                )}
              </div>
            ) : (
              /* Week overview (Eat This Much compact 7-day view) */
              <div className="stack-sm fade-in">
                <div className="row-between" style={{ gap: 'var(--sp-2)' }}>
                  <h2 className="section-label">7-Day Overview</h2>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm shopping-trigger-btn"
                    onClick={() => setShoppingSheetScope('week')}
                  >
                    <ShoppingCart size={14} aria-hidden="true" />
                    <span>Week Shopping List</span>
                  </button>
                </div>
                {schedule.days.map((dayObj) => {
                  const isToday = dayObj.day === todayWeekday;
                  const doneCount = dayObj.meals.filter((m) => m.completed).length;
                  return (
                    <button
                      key={dayObj.day}
                      type="button"
                      className="card card--tappable week-card stack-sm"
                      onClick={() => {
                        setSelectedDay(dayObj.day as WeekdayName);
                        setViewMode('today');
                      }}
                    >
                      <div className="row-between">
                        <div className="row" style={{ gap: 'var(--sp-2)' }}>
                          <h3 className="card__title" style={{ margin: 0 }}>
                            {dayObj.day}
                          </h3>
                          {isToday && (
                            <span className="chip chip--accent" style={{ minHeight: 22, padding: '0 8px', fontSize: 'var(--fs-micro)' }}>
                              Today
                            </span>
                          )}
                        </div>
                        <span className="text-label text-secondary tabular">
                          {dayObj.total_calories} kcal · {doneCount}/{dayObj.meals.length}
                        </span>
                      </div>

                      <div className="week-card__meals">
                        {dayObj.meals.map((m) => (
                          <div key={m.id} className="week-card__meal-row">
                            <span className="week-card__meal-slot">{m.meal.slice(0, 1)}</span>
                            <span className={`truncate ${m.completed ? 'is-struck' : ''}`}>{m.title}</span>
                          </div>
                        ))}
                      </div>

                      {dayObj.workout && (
                        <div className="row-between" style={{ paddingTop: 'var(--sp-2)', borderTop: '1px solid var(--divider)' }}>
                          <span className={focusChipClass(dayObj.workout.focus)} style={{ minHeight: 24, padding: '0 10px', fontSize: 'var(--fs-micro)' }}>
                            <Dumbbell size={12} aria-hidden="true" /> {dayObj.workout.focus}
                          </span>
                          <span className="text-label text-secondary truncate" style={{ maxWidth: '58%' }}>
                            {dayObj.workout.title}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </main>

      {/* Regenerate confirmation sheet */}
      {showRegenConfirm && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="regen-title"
          onClick={() => setShowRegenConfirm(false)}
        >
          <div className="sheet-panel sheet-panel--compact" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-body stack">
              <h2 id="regen-title" className="card__title">
                Regenerate weekly schedule?
              </h2>
              <p className="text-body text-secondary">
                This creates a fresh 7-day meal and fitness plan and replaces any meals you swapped this week.
              </p>

              {schedule?.has_biomarkers && (
                <label className="schedule__toggle-row">
                  <input
                    type="checkbox"
                    checked={includeBiomarkers}
                    onChange={(e) => setIncludeBiomarkers(e.target.checked)}
                  />
                  <span className="text-body">Include my latest lab biomarkers</span>
                </label>
              )}

              <div className="row" style={{ gap: 'var(--sp-3)' }}>
                <button
                  type="button"
                  className="btn btn--secondary"
                  style={{ flex: 1 }}
                  onClick={() => setShowRegenConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  style={{ flex: 1 }}
                  onClick={() => void handleGenerate()}
                >
                  Regenerate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeRecipe && (
        <RecipeSheet
          day={activeRecipe.day}
          meal={activeRecipe.meal}
          onClose={() => setActiveRecipe(null)}
          onRequestSwap={() => {
            const target = activeRecipe;
            setActiveRecipe(null);
            setSwapError('');
            setSwapTarget(target);
          }}
        />
      )}

      {swapTarget && (
        <MealSwapSheet
          day={swapTarget.day}
          meal={swapTarget.meal}
          submitting={swapping}
          error={swapError}
          onClose={() => setSwapTarget(null)}
          onSubmit={(instruction) => void handleSwapSubmit(instruction)}
        />
      )}

      {shoppingSheetScope && activeDayObj && schedule && (
        <ShoppingListSheet
          weekKey={weekKey}
          activeDay={activeDayObj}
          allDays={schedule.days}
          todayWeekday={todayWeekday}
          initialScope={shoppingSheetScope}
          onClose={() => setShoppingSheetScope(null)}
        />
      )}

      <BottomNav active="schedule" />
    </div>
  );
};

export default ScheduleScreen;
