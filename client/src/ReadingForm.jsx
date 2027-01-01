import { useEffect, useRef, useState } from 'react';
import { X, Droplet } from 'lucide-react';
import { SLOTS } from './format.js';

export default function ReadingForm({ reading, initialDate, initialSlot, today, onSave, onClose }) {
  const [date, setDate] = useState(reading?.date || initialDate);
  const [slot, setSlot] = useState(reading?.slot || initialSlot || 'morning');
  const [value, setValue] = useState(reading?.value?.toString() || '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    const node = dialog.current;
    node.showModal?.();
    return () => node.close?.();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError(null);
    if (!value.trim())
      return setError({ message: 'Please enter a glucose value.', field: 'value' });
    if (!/^\d+$/.test(value.trim()) || Number(value) < 40 || Number(value) > 600) {
      return setError({
        message: 'Value must be a whole number between 40 and 600 mg/dl.',
        field: 'value'
      });
    }
    if (!date) return setError({ message: 'Please enter a valid date.', field: 'date' });
    if (date > today) return setError({ message: 'Date cannot be in the future.', field: 'date' });
    setBusy(true);
    try {
      await onSave({ date, slot, value: Number(value) });
    } catch (err) {
      setError({ message: err.message, field: err.field });
    } finally {
      setBusy(false);
    }
  }
  const fieldError = (field) => error?.field === field;
  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby="form-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit} noValidate>
        <header className="modal-head">
          <span className="modal-icon">
            <Droplet size={24} />
          </span>
          <button
            className="icon-btn"
            type="button"
            aria-label="Close form"
            onClick={onClose}
            disabled={busy}
          >
            <X size={21} />
          </button>
        </header>
        <h2 id="form-title">{reading ? 'Edit reading' : 'Add a reading'}</h2>
        <p className="muted">Record your glucose value and its time slot.</p>
        <div className="fields">
          <label htmlFor="reading-date">Date</label>
          <input
            id="reading-date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={fieldError('date')}
            aria-describedby={fieldError('date') ? 'reading-error' : undefined}
          />
          <label htmlFor="reading-slot">Time slot</label>
          <select
            id="reading-slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            aria-invalid={fieldError('slot')}
            aria-describedby={fieldError('slot') ? 'reading-error' : undefined}
          >
            {SLOTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <label htmlFor="reading-value">Glucose value</label>
          <div className="input-unit">
            <input
              id="reading-value"
              inputMode="numeric"
              type="text"
              placeholder="e.g. 120"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={fieldError('value')}
              aria-describedby={fieldError('value') ? 'reading-hint reading-error' : 'reading-hint'}
            />
            <span>mg/dl</span>
          </div>
          <small id="reading-hint" className="muted">
            Whole number from 40 to 600 mg/dl.
          </small>
        </div>
        {error && (
          <p id="reading-error" className="error" role="alert">
            {error.message}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save reading'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
