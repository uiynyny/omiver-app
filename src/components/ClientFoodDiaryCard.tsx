import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  NotebookPen,
  Utensils,
} from 'lucide-react';
import type {
  DiaryLogEntry,
  ScheduleDay,
  ScheduleMeal,
  ScheduleResponse,
} from '../api/user';
import { formatDate } from '../utils/format';
import {
  WEEKDAYS,
  WEEKDAY_SHORT,
  getTodayWeekday,
  sumDayNutrition,
  type WeekdayName,
} from '../utils/schedule';
import MealPhoto from './MealPhoto';
import './ClientFoodDiaryCard.css';

type Props = {
  schedule: ScheduleResponse | null;
  loading: boolean;
  dietLogs: DiaryLogEntry[];
  onSelectMeal?: (day: string, meal: ScheduleMeal) => void;
};

const ClientFoodDiaryCard: React.FC<Props> = ({
  schedule,
  loading,
  dietLogs,
  onSelectMeal,
}) => {
  const todayWeekday = useMemo(() => getTodayWeekday(), []);
  const [selectedDay, setSelectedDay] = useState<WeekdayName>(todayWeekday);

  const weeklyTotals = useMemo(() => {
    const days = schedule?.days ?? [];
    let totalMeals = 0;
    let loggedMeals = 0;
    for (const d of days) {
      totalMeals += d.meals.length;
      loggedMeals += d.meals.filter((m) => m.completed).length;
    }
    const adherencePct = totalMeals > 0 ? Math.round((loggedMeals / totalMeals) * 100) : 0;
    return { totalMeals, loggedMeals, adherencePct };
  }, [schedule]);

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
    <section className="card stack diary-card">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
        <div className="row" style={{ gap: 'var(--sp-2)' }}>
          <Utensils size={18} color="var(--accent)" aria-hidden="true" />
          <h2 className="section-title" style={{ marginBottom: 0 }}>Client Food Diary</h2>
        </div>

        {schedule?.has_schedule && (
          <div className="row" style={{ gap: '6px', flexWrap: 'wrap' }}>
            <span className="chip chip--optimal tabular diary-chip">
              {weeklyTotals.loggedMeals}/{weeklyTotals.totalMeals} meals · {weeklyTotals.adherencePct}%
            </span>
            <span className="chip tabular diary-chip">
              {targetCalories} kcal/day
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="stack-sm" aria-busy="true">
          <div className="skeleton" style={{ height: 46 }} />
          <div className="skeleton" style={{ height: 140 }} />
        </div>
      ) : schedule?.has_schedule && activeDayObj ? (
        <div className="stack">
          {/* Mon–Sun weekday strip */}
          <div className="diary-week-strip" role="tablist" aria-label="Diary day selector">
            {WEEKDAYS.map((dayName) => {
              const dayData = schedule.days.find(
                (d) => d.day.toLowerCase() === dayName.toLowerCase(),
              );
              const hasLogged = !!dayData?.meals.some((m) => m.completed);
              const isSelected = activeDayObj.day.toLowerCase() === dayName.toLowerCase();
              const isToday = dayName === todayWeekday;
              return (
                <button
                  key={dayName}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={dayName}
                  className={`diary-day-pill ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                  onClick={() => setSelectedDay(dayName)}
                >
                  <span>{WEEKDAY_SHORT[dayName]}</span>
                  <span className={`diary-day-dot ${hasLogged ? 'is-logged' : ''}`} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Daily Calorie & Macro summary */}
          <div className="card card--inset stack-sm">
            <div className="row-between">
              <span className="row text-body" style={{ gap: '6px', fontWeight: 600 }}>
                <Flame size={15} className="text-accent" aria-hidden="true" />
                <span>
                  {activeDayObj.day}
                  {activeDayObj.day === todayWeekday ? ' · Today' : ''}
                </span>
              </span>
              <span className="text-label tabular">
                <strong>{loggedTotals.calories}</strong> / {targetCalories} kcal logged
              </span>
            </div>

            <div className="progress" aria-label="Logged daily calories">
              <div className="progress__fill" style={{ width: `${calPct}%` }} />
            </div>

            <div className="diary-macro-grid tabular">
              <div className="diary-macro">
                <div className="diary-macro__head">
                  <span>Protein</span>
                  <span>{loggedTotals.protein_g}/{targetProtein}g</span>
                </div>
                <div className="progress progress--thin">
                  <div className="progress__fill progress__fill--optimal" style={{ width: `${proPct}%` }} />
                </div>
              </div>
              <div className="diary-macro">
                <div className="diary-macro__head">
                  <span>Carbs</span>
                  <span>{loggedTotals.carb_g}/{targetCarbs}g</span>
                </div>
                <div className="progress progress--thin">
                  <div className="progress__fill" style={{ width: `${carbPct}%` }} />
                </div>
              </div>
              <div className="diary-macro">
                <div className="diary-macro__head">
                  <span>Fat</span>
                  <span>{loggedTotals.fat_g}/{targetFat}g</span>
                </div>
                <div className="progress progress--thin">
                  <div className="progress__fill progress__fill--watch" style={{ width: `${fatPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Pictured meal diary rows */}
          <div className="stack-sm">
            {activeDayObj.meals.map((meal) => (
              <button
                key={meal.id}
                type="button"
                className={`card card--inset diary-meal-row ${meal.completed ? 'is-logged' : ''}`}
                onClick={() => onSelectMeal?.(activeDayObj.day, meal)}
              >
                <div className="diary-meal-thumb">
                  <MealPhoto meal={meal} alt={meal.title} iconSize={18} />
                </div>
                <div className="diary-meal-body">
                  <div className="row" style={{ gap: '6px', flexWrap: 'wrap' }}>
                    <span className="diary-meal-slot">{meal.meal}</span>
                    <span className="text-label text-tertiary tabular">
                      <Clock size={11} aria-hidden="true" style={{ verticalAlign: '-1px', marginRight: 2 }} />
                      {meal.prep_time_min || 15}m
                    </span>
                  </div>
                  <div className="diary-meal-title">{meal.title}</div>
                  <div className="text-label text-secondary tabular">
                    {meal.estimated_calories} kcal · P{meal.macros?.protein_g ?? 0} C{meal.macros?.carb_g ?? 0} F{meal.macros?.fat_g ?? 0}
                  </div>
                </div>
                <span className={`chip diary-status-chip ${meal.completed ? 'chip--optimal' : ''}`}>
                  {meal.completed ? (
                    <>
                      <Check size={12} strokeWidth={3} aria-hidden="true" />
                      <span>Logged</span>
                    </>
                  ) : (
                    <span>Planned</span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="card card--inset text-secondary text-body">
          This client has not generated an active 7-day meal schedule yet. Logged 24-hour diet recalls appear below.
        </div>
      )}

      {/* Chronological 24-hour Diet Recall History */}
      <div className="diary-recall stack-sm">
        <div className="row" style={{ gap: '6px' }}>
          <NotebookPen size={15} className="text-accent" aria-hidden="true" />
          <h3 className="section-label" style={{ marginBottom: 0 }}>24-Hour Diet Recall History</h3>
        </div>
        {dietLogs.length > 0 ? (
          <ul className="diary-recall__list">
            {dietLogs.map((log, idx) => (
              <li key={log.id || `${log.recorded_at}-${idx}`} className="card card--inset diary-recall__item">
                <span className="text-label text-tertiary">
                  {log.recorded_at ? formatDate(log.recorded_at) : 'Latest intake'}
                </span>
                <p className="text-body" style={{ margin: 0 }}>{log.recall}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-secondary text-label" style={{ margin: 0 }}>
            No 24-hour diet recall logs recorded yet.
          </p>
        )}
      </div>
    </section>
  );
};

export default ClientFoodDiaryCard;
