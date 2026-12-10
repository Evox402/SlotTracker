import { useRef, useState, type FormEvent } from 'react';

/** Text that turns into an input on tap. Enter or blur saves, Escape cancels. */
export function InlineEdit({
  value,
  label,
  onSave,
  className = '',
  maxLength = 30,
}: {
  value: string;
  label: string;
  onSave: (next: string) => void;
  className?: string;
  maxLength?: number;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const finished = useRef(false);

  function finish(save: boolean) {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    const next = draft.trim();
    if (save && next && next !== value) onSave(next);
  }

  if (!editing) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => {
          finished.current = false;
          setDraft(value);
          setEditing(true);
        }}
        className={`min-h-target text-left ${className}`}
      >
        {value}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        finish(true);
      }}
      className="min-w-0 flex-1"
    >
      <input
        autoFocus
        aria-label={label}
        value={draft}
        maxLength={maxLength}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => e.key === 'Escape' && finish(false)}
        className={`min-h-target w-full rounded-card border border-line bg-card px-3 text-ink ${className}`}
      />
    </form>
  );
}
