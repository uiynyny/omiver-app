import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  NotebookPen,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  Search,
  Plus,
  Check,
  X,
  User,
} from 'lucide-react';
import {
  fetchProviderNotes,
  createProviderNote,
  updateProviderNote,
  deleteProviderNote,
  type Patient,
  type ProviderNote,
  type ProviderNoteCategory,
} from '../api/user';
import './ProviderNotesPanel.css';

const CATEGORY_OPTIONS: { value: ProviderNoteCategory; label: string }[] = [
  { value: 'GENERAL', label: 'General' },
  { value: 'FOLLOW_UP', label: 'Follow-up' },
  { value: 'NUTRITION', label: 'Nutrition' },
  { value: 'BIOMARKERS', label: 'Biomarkers' },
];

const CATEGORY_LABELS: Record<ProviderNoteCategory, string> = {
  GENERAL: 'General',
  FOLLOW_UP: 'Follow-up',
  NUTRITION: 'Nutrition',
  BIOMARKERS: 'Biomarkers',
};

function formatNoteTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function sortNotes(list: ProviderNote[]): ProviderNote[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const tDiff = new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    if (tDiff !== 0) return tDiff;
    return b.id - a.id;
  });
}

interface ProviderNotesPanelProps {
  /** When set, scopes notes to a single patient (used on PatientDetailScreen). */
  patientId?: number;
  patientName?: string;
  /** Available referred patients when used in dashboard mode. */
  patients?: Patient[];
  /** Optional initial patient filter in dashboard mode (e.g., jumping from a PatientCard). */
  initialPatientFilter?: 'all' | 'general' | number;
  /** Optional callback to open a patient's profile from a note badge. */
  onOpenPatient?: (patientId: number) => void;
  /** Optional callback fired whenever the note list changes so parent badges stay in sync. */
  onNotesChange?: (notes: ProviderNote[]) => void;
}

const ProviderNotesPanel: React.FC<ProviderNotesPanelProps> = ({
  patientId,
  patientName,
  patients = [],
  initialPatientFilter = 'all',
  onOpenPatient,
  onNotesChange,
}) => {
  const isPatientScoped = typeof patientId === 'number';

  const [notes, setNotes] = useState<ProviderNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Composer state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ProviderNoteCategory>('GENERAL');
  const [selectedPatient, setSelectedPatient] = useState<string>(() =>
    isPatientScoped
      ? String(patientId)
      : typeof initialPatientFilter === 'number'
      ? String(initialPatientFilter)
      : ''
  );
  const [pinned, setPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [patientFilter, setPatientFilter] = useState<'all' | 'general' | 'pinned' | number>(
    isPatientScoped ? patientId : initialPatientFilter
  );
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ProviderNoteCategory>('ALL');

  // Inline edit & delete confirmation state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<ProviderNoteCategory>('GENERAL');
  const [editPatient, setEditPatient] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [togglingPinId, setTogglingPinId] = useState<number | null>(null);

  // Sync when initialPatientFilter changes (e.g., provider clicked "Notes" on a specific patient card)
  useEffect(() => {
    if (isPatientScoped) {
      setSelectedPatient(String(patientId));
      setPatientFilter(patientId);
      return;
    }
    setPatientFilter(initialPatientFilter);
    setSelectedPatient(typeof initialPatientFilter === 'number' ? String(initialPatientFilter) : '');
  }, [initialPatientFilter, isPatientScoped, patientId]);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProviderNotes(isPatientScoped ? { patientId } : {});
      const ordered = sortNotes(data);
      setNotes(ordered);
      onNotesChange?.(ordered);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load notes.');
    } finally {
      setLoading(false);
    }
  }, [isPatientScoped, onNotesChange, patientId]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (!isPatientScoped) {
        if (patientFilter === 'general' && note.patient !== null) return false;
        if (patientFilter === 'pinned' && !note.pinned) return false;
        if (typeof patientFilter === 'number' && note.patient !== patientFilter) return false;
      }
      if (categoryFilter !== 'ALL' && note.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        (note.title || '').toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q) ||
        (note.patient_name || 'general').toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, isPatientScoped, notes, patientFilter, searchQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const targetPatientId = isPatientScoped
        ? patientId
        : selectedPatient
        ? Number(selectedPatient)
        : null;
      const created = await createProviderNote({
        patient_id: targetPatientId,
        title: title.trim(),
        content: trimmed,
        category,
        pinned,
      });
      setNotes((prev) => {
        const next = sortNotes([created, ...prev]);
        onNotesChange?.(next);
        return next;
      });
      setTitle('');
      setContent('');
      setPinned(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (note: ProviderNote) => {
    if (togglingPinId === note.id) return;
    setTogglingPinId(note.id);
    setError(null);
    try {
      const updated = await updateProviderNote(note.id, { pinned: !note.pinned });
      setNotes((prev) => {
        const next = sortNotes(prev.map((n) => (n.id === note.id ? updated : n)));
        onNotesChange?.(next);
        return next;
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update note.');
    } finally {
      setTogglingPinId(null);
    }
  };

  const startEditing = (note: ProviderNote) => {
    setEditingId(note.id);
    setEditTitle(note.title || '');
    setEditContent(note.content);
    setEditCategory(note.category);
    setEditPatient(note.patient ? String(note.patient) : '');
    setConfirmDeleteId(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (noteId: number) => {
    const trimmed = editContent.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    setError(null);
    try {
      const updated = await updateProviderNote(noteId, {
        title: editTitle.trim(),
        content: trimmed,
        category: editCategory,
        ...(isPatientScoped ? {} : { patient_id: editPatient ? Number(editPatient) : null }),
      });
      setNotes((prev) => {
        const next = sortNotes(prev.map((n) => (n.id === noteId ? updated : n)));
        onNotesChange?.(next);
        return next;
      });
      setEditingId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update note.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (noteId: number) => {
    if (deletingId === noteId) return;
    setDeletingId(noteId);
    setError(null);
    try {
      await deleteProviderNote(noteId);
      setNotes((prev) => {
        const next = prev.filter((n) => n.id !== noteId);
        onNotesChange?.(next);
        return next;
      });
      setConfirmDeleteId(null);
      if (editingId === noteId) setEditingId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete note.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className={`provider-notes stack ${isPatientScoped ? 'card' : ''}`}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
        <div className="row" style={{ gap: '8px' }}>
          <NotebookPen size={20} color="var(--accent)" aria-hidden="true" />
          <h2 className="section-title" style={{ margin: 0 }}>
            {isPatientScoped ? 'Clinical Notes' : 'Provider Notes'}
          </h2>
        </div>
        <span className="text-label text-tertiary tabular">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </span>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      <form className="provider-notes__composer card card--inset stack-sm" onSubmit={handleCreate}>
        <div className="provider-notes__composer-row">
          <input
            type="text"
            className="input provider-notes__title-input"
            placeholder="Note title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={255}
            aria-label="Note title"
          />
          {!isPatientScoped && (
            <select
              className="select provider-notes__patient-select"
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              aria-label="Associate note with client"
            >
              <option value="">General note</option>
              {patients.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.full_name || `${p.first_name} ${p.last_name}`.trim() || p.email}
                </option>
              ))}
            </select>
          )}
        </div>

        <textarea
          className="textarea"
          rows={3}
          placeholder={
            isPatientScoped
              ? `Add a clinical note for ${patientName || 'this patient'} (observations, follow-up actions, dietary adjustments)...`
              : 'Write a clinical observation, follow-up reminder, or session note...'
          }
          value={content}
          onChange={(e) => setContent(e.target.value)}
          aria-label="Note content"
          required
        />

        <div className="provider-notes__composer-footer">
          <div className="provider-notes__category-row" role="group" aria-label="Note category">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`chip provider-notes__cat-chip ${category === opt.value ? 'chip--accent' : ''}`}
                onClick={() => setCategory(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="row" style={{ gap: '8px' }}>
            <button
              type="button"
              className={`btn btn--secondary btn--sm provider-notes__pin-btn ${pinned ? 'is-pinned' : ''}`}
              onClick={() => setPinned((v) => !v)}
              aria-pressed={pinned}
              title={pinned ? 'Unpin note' : 'Pin note to top'}
            >
              <Pin size={14} aria-hidden="true" />
              <span>{pinned ? 'Pinned' : 'Pin'}</span>
            </button>
            <button
              type="submit"
              className="btn btn--primary btn--sm"
              disabled={submitting || !content.trim()}
            >
              <Plus size={14} aria-hidden="true" />
              <span>{submitting ? 'Saving...' : 'Add Note'}</span>
            </button>
          </div>
        </div>
      </form>

      {notes.length > 0 && (
        <div className="provider-notes__filters stack-sm">
          <div className="provider-notes__search">
            <Search size={15} className="provider-notes__search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input provider-notes__search-input"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search notes"
            />
          </div>

          <div className="provider-notes__filter-row">
            {!isPatientScoped && (
              <>
                <button
                  type="button"
                  className={`chip provider-notes__filter-chip ${patientFilter === 'all' ? 'chip--accent' : ''}`}
                  onClick={() => setPatientFilter('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`chip provider-notes__filter-chip ${patientFilter === 'pinned' ? 'chip--accent' : ''}`}
                  onClick={() => setPatientFilter('pinned')}
                >
                  Pinned
                </button>
                <button
                  type="button"
                  className={`chip provider-notes__filter-chip ${patientFilter === 'general' ? 'chip--accent' : ''}`}
                  onClick={() => setPatientFilter('general')}
                >
                  General
                </button>
                {typeof patientFilter === 'number' && (
                  <button
                    type="button"
                    className="chip chip--accent provider-notes__filter-chip"
                    onClick={() => setPatientFilter('all')}
                    title="Clear patient filter"
                  >
                    {patients.find((p) => p.id === patientFilter)?.full_name || `Client #${patientFilter}`} ×
                  </button>
                )}
              </>
            )}

            <select
              className="select provider-notes__cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ProviderNoteCategory)}
              aria-label="Filter notes by category"
            >
              <option value="ALL">All categories</option>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <div className="stack-sm" aria-busy="true">
          <div className="skeleton" style={{ height: 76 }} />
          <div className="skeleton" style={{ height: 76 }} />
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="provider-notes__empty text-secondary text-body">
          {notes.length === 0
            ? isPatientScoped
              ? 'No clinical notes recorded for this client yet.'
              : 'No notes yet. Use the form above to record your first session or general note.'
            : 'No notes match your current search or filter.'}
        </div>
      ) : (
        <div className="stack-sm">
          {filteredNotes.map((note) => {
            const isEditing = editingId === note.id;
            const isConfirmingDelete = confirmDeleteId === note.id;
            return (
              <article
                key={note.id}
                className={`provider-note-item card ${note.pinned ? 'provider-note-item--pinned' : ''}`}
              >
                {isEditing ? (
                  <div className="stack-sm">
                    <div className="provider-notes__composer-row">
                      <input
                        type="text"
                        className="input provider-notes__title-input"
                        placeholder="Note title (optional)"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Edit note title"
                      />
                      {!isPatientScoped && (
                        <select
                          className="select provider-notes__patient-select"
                          value={editPatient}
                          onChange={(e) => setEditPatient(e.target.value)}
                          aria-label="Edit linked client"
                        >
                          <option value="">General note</option>
                          {patients.map((p) => (
                            <option key={p.id} value={String(p.id)}>
                              {p.full_name || `${p.first_name} ${p.last_name}`.trim() || p.email}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <textarea
                      className="textarea"
                      rows={3}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      aria-label="Edit note content"
                    />
                    <div className="provider-notes__composer-footer">
                      <div className="provider-notes__category-row">
                        {CATEGORY_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`chip provider-notes__cat-chip ${editCategory === opt.value ? 'chip--accent' : ''}`}
                            onClick={() => setEditCategory(opt.value)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="row" style={{ gap: '6px' }}>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={cancelEditing}
                          disabled={savingEdit}
                        >
                          <X size={14} aria-hidden="true" /> Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => handleSaveEdit(note.id)}
                          disabled={savingEdit || !editContent.trim()}
                        >
                          <Check size={14} aria-hidden="true" /> {savingEdit ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="stack-sm">
                    <div className="provider-note-item__header">
                      <div className="provider-note-item__meta">
                        <span className={`chip provider-note-item__cat provider-note-item__cat--${note.category.toLowerCase()}`}>
                          {CATEGORY_LABELS[note.category] || note.category}
                        </span>
                        {!isPatientScoped && (
                          note.patient && note.patient_name ? (
                            onOpenPatient ? (
                              <button
                                type="button"
                                className="chip provider-note-item__patient-btn"
                                onClick={() => onOpenPatient(note.patient!)}
                              >
                                <User size={11} aria-hidden="true" />
                                <span>{note.patient_name}</span>
                              </button>
                            ) : (
                              <span className="chip">
                                <User size={11} aria-hidden="true" />
                                <span>{note.patient_name}</span>
                              </span>
                            )
                          ) : (
                            <span className="text-label text-tertiary">General</span>
                          )
                        )}
                        <span className="text-label text-tertiary">
                          {formatNoteTimestamp(note.updated_at)}
                        </span>
                      </div>

                      <div className="provider-note-item__actions">
                        <button
                          type="button"
                          className={`provider-note-item__icon-btn ${note.pinned ? 'is-active' : ''}`}
                          onClick={() => handleTogglePin(note)}
                          disabled={togglingPinId === note.id}
                          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                          title={note.pinned ? 'Unpin note' : 'Pin note'}
                        >
                          {note.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                        </button>
                        <button
                          type="button"
                          className="provider-note-item__icon-btn"
                          onClick={() => startEditing(note)}
                          aria-label="Edit note"
                          title="Edit note"
                        >
                          <Pencil size={15} />
                        </button>
                        {isConfirmingDelete ? (
                          <div className="row" style={{ gap: '4px' }}>
                            <button
                              type="button"
                              className="btn btn--sm provider-note-item__confirm-del"
                              onClick={() => handleDelete(note.id)}
                              disabled={deletingId === note.id}
                            >
                              {deletingId === note.id ? '...' : 'Delete'}
                            </button>
                            <button
                              type="button"
                              className="provider-note-item__icon-btn"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="Cancel delete"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="provider-note-item__icon-btn"
                            onClick={() => setConfirmDeleteId(note.id)}
                            aria-label="Delete note"
                            title="Delete note"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {note.title && (
                      <h3 className="provider-note-item__title">{note.title}</h3>
                    )}
                    <p className="provider-note-item__body">{note.content}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default ProviderNotesPanel;
