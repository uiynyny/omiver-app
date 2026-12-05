import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  RotateCcw,
  Share2,
  ShoppingCart,
  X,
} from 'lucide-react';
import type { ScheduleDay } from '../api/user';
import {
  buildShoppingList,
  formatShoppingListText,
} from '../utils/shoppingList';

type Props = {
  weekKey: string;
  activeDay: ScheduleDay;
  allDays: ScheduleDay[];
  todayWeekday: string;
  initialScope?: 'day' | 'week';
  onClose: () => void;
};

const loadStoredChecks = (storageKey: string): Record<string, boolean> => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
};

const saveStoredChecks = (storageKey: string, checks: Record<string, boolean>): void => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(checks));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
};

const ShoppingListSheet: React.FC<Props> = ({
  weekKey,
  activeDay,
  allDays,
  todayWeekday,
  initialScope = 'day',
  onClose,
}) => {
  const [scope, setScope] = useState<'day' | 'week'>(initialScope);
  const [excludeCompleted, setExcludeCompleted] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  const storageKey = `omiver_shopping_checks:${weekKey}:${scope === 'week' ? 'week' : activeDay.day}`;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() =>
    loadStoredChecks(storageKey),
  );

  useEffect(() => {
    setCheckedIds(loadStoredChecks(storageKey));
  }, [storageKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, [onClose]);

  const sourceMeals = useMemo(() => {
    if (scope === 'week') {
      return allDays.flatMap((dayObj) =>
        dayObj.meals.map((m) => ({
          ...m,
          meal: `${dayObj.day.slice(0, 3)} ${m.meal}`,
        })),
      );
    }
    return activeDay.meals;
  }, [scope, allDays, activeDay]);

  const groups = useMemo(
    () => buildShoppingList(sourceMeals, { excludeCompleted }),
    [sourceMeals, excludeCompleted],
  );

  const totalCount = useMemo(
    () => groups.reduce((sum, g) => sum + g.items.length, 0),
    [groups],
  );
  const checkedCount = useMemo(
    () =>
      groups.reduce(
        (sum, g) => sum + g.items.filter((it) => checkedIds[it.id]).length,
        0,
      ),
    [groups, checkedIds],
  );

  const dayLabel =
    activeDay.day === todayWeekday ? `Today · ${activeDay.day}` : activeDay.day;
  const listTitle =
    scope === 'week'
      ? `Omiver Shopping List — Full Week (${weekKey})`
      : `Omiver Shopping List — ${dayLabel}`;

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) delete next[id];
      saveStoredChecks(storageKey, next);
      return next;
    });
  };

  const clearChecked = () => {
    setCheckedIds({});
    saveStoredChecks(storageKey, {});
  };

  const handleCopy = async () => {
    const text = formatShoppingListText(listTitle, groups, checkedIds);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const shareSupported = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShare = async () => {
    if (!shareSupported) return;
    const text = formatShoppingListText(listTitle, groups, checkedIds);
    try {
      await navigator.share({ title: listTitle, text });
    } catch {
      // User dismissed share sheet; ignore silently.
    }
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shopping-sheet-title"
      onClick={onClose}
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <div className="sheet-body stack">
          <div className="row-between">
            <div className="row" style={{ gap: 'var(--sp-2)', minWidth: 0 }}>
              <span className="shopping-sheet__icon" aria-hidden="true">
                <ShoppingCart size={18} />
              </span>
              <div className="stack-sm" style={{ gap: '2px', minWidth: 0 }}>
                <h2 id="shopping-sheet-title" className="card__title" style={{ margin: 0 }}>
                  Shopping List
                </h2>
                <span className="text-label text-secondary tabular">
                  {totalCount === 0
                    ? 'No ingredients to shop for'
                    : `${checkedCount} of ${totalCount} checked`}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close shopping list"
            >
              <X size={18} />
            </button>
          </div>

          {/* Scope switcher + eaten-meals filter */}
          <div className="shopping-sheet__controls stack-sm">
            <div className="segmented-tabs" role="tablist" aria-label="Shopping list scope">
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'day'}
                className={`segmented-tab ${scope === 'day' ? 'is-active' : ''}`}
                onClick={() => setScope('day')}
              >
                {dayLabel}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'week'}
                className={`segmented-tab ${scope === 'week' ? 'is-active' : ''}`}
                onClick={() => setScope('week')}
              >
                Full Week
              </button>
            </div>

            <label className="shopping-sheet__filter">
              <input
                type="checkbox"
                checked={excludeCompleted}
                onChange={(e) => setExcludeCompleted(e.target.checked)}
              />
              <span className="text-label text-secondary">Hide already-eaten meals</span>
            </label>
          </div>

          {/* Aisle-grouped checklist */}
          {groups.length > 0 ? (
            <div className="stack">
              {groups.map((group) => (
                <section key={group.aisle} className="stack-sm">
                  <div className="row-between">
                    <h3 className="section-label">{group.aisle}</h3>
                    <span className="text-label text-tertiary tabular">
                      {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <ul className="recipe-ingredients">
                    {group.items.map((entry) => {
                      const isChecked = !!checkedIds[entry.id];
                      return (
                        <li key={entry.id}>
                          <button
                            type="button"
                            className={`recipe-ing-row ${isChecked ? 'is-checked' : ''}`}
                            onClick={() => toggleItem(entry.id)}
                            aria-pressed={isChecked}
                          >
                            <span className="recipe-ing-check" aria-hidden="true">
                              {isChecked && <Check size={12} strokeWidth={3} />}
                            </span>
                            <span className="shopping-item__text">
                              <span className="recipe-ing-item">{entry.item}</span>
                              {entry.meals.length > 0 && (
                                <span className="shopping-item__meals">
                                  {entry.meals.slice(0, 3).join(', ')}
                                  {entry.meals.length > 3 ? ` +${entry.meals.length - 3}` : ''}
                                </span>
                              )}
                            </span>
                            {entry.amount && (
                              <span className="recipe-ing-amt tabular">{entry.amount}</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div className="card card--inset stack-sm" style={{ textAlign: 'center', padding: 'var(--sp-5)' }}>
              <p className="text-body" style={{ fontWeight: 600 }}>
                {excludeCompleted
                  ? 'All planned meals in this range are already marked eaten.'
                  : 'No recipe ingredients listed for this range yet.'}
              </p>
              {excludeCompleted && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  style={{ alignSelf: 'center' }}
                  onClick={() => setExcludeCompleted(false)}
                >
                  Show all meals
                </button>
              )}
            </div>
          )}

          {/* Actions */}
          {groups.length > 0 && (
            <div className="shopping-sheet__footer">
              <button
                type="button"
                className="btn btn--primary"
                style={{ flex: 1 }}
                onClick={() => void handleCopy()}
              >
                {copied ? <CheckCheck size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                <span>{copied ? 'Copied' : 'Copy List'}</span>
              </button>

              {shareSupported && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleShare()}
                >
                  <Share2 size={16} aria-hidden="true" />
                  <span>Share</span>
                </button>
              )}

              {checkedCount > 0 && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={clearChecked}
                  title="Clear checked items"
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShoppingListSheet;
