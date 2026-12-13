import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

type PanelSection = 'filters' | 'sort';

interface MobileFilterSheetProps<T extends object> {
  title: string;
  values: T;
  emptyValue: T;
  activeCount: number;
  children: (
    draft: T,
    update: <K extends keyof T>(key: K, value: T[K]) => void,
    section: PanelSection,
  ) => ReactNode;
  onApply: (value: T) => void;
  sortLabel?: string;
}

export interface MobileFilterChoice<T extends string | number> {
  value: T;
  label: string;
}

export interface MobileFilterChip {
  id: string;
  label: string;
  onRemove: () => void;
}

export function MobileFilterAccordion({
  title,
  children,
  open = false,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="mobile-filter-accordion" open={open || undefined}>
      <summary>{title}</summary>
      <div className="mobile-filter-accordion__content">{children}</div>
    </details>
  );
}

export function MobileFilterChoices<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: MobileFilterChoice<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="mobile-filter-choices" role="group">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={`mobile-filter-choice${option.value === value ? ' is-selected' : ''}`}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function MobileAppliedFilterChips({ chips }: { chips: MobileFilterChip[] }) {
  if (chips.length === 0) return null;

  return (
    <div className="mobile-applied-filter-chips" aria-label="Filtros aplicados">
      {chips.map((chip) => (
        <button key={chip.id} type="button" onClick={chip.onRemove}>
          <span>{chip.label}</span>
          <span aria-hidden="true">×</span>
        </button>
      ))}
    </div>
  );
}

export function MobileFilterEmptyState({
  active,
  onClear,
}: {
  active: boolean;
  onClear: () => void;
}) {
  if (!active) return null;

  return (
    <div className="mobile-filter-empty-state">
      <p>No encontramos resultados con estos filtros.</p>
      <button type="button" className="vcm-btn vcm-btn--surface" onClick={onClear}>
        Limpiar filtros
      </button>
    </div>
  );
}

export default function MobileFilterSheet<T extends object>({
  title,
  values,
  emptyValue,
  activeCount,
  children,
  onApply,
  sortLabel,
}: MobileFilterSheetProps<T>) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<PanelSection>('filters');
  const [draft, setDraft] = useState(values);

  useEffect(() => {
    if (!open) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const closeOnDesktopResize = () => {
      if (window.innerWidth > 1024) setOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeOnDesktopResize);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeOnDesktopResize);
    };
  }, [open]);

  const showPanel = (nextSection: PanelSection) => {
    setDraft(values);
    setSection(nextSection);
    setOpen(true);
  };

  const update = <K extends keyof T>(key: K, value: T[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <>
      <div className="mobile-filter-toolbar">
        <button
          type="button"
          className="mobile-filter-toolbar__button"
          aria-expanded={open}
          onClick={() => showPanel('filters')}
        >
          <span>Filtrar</span>
          <span className="mobile-filter-toolbar__count" aria-label={`${activeCount} filtros activos`}>
            {activeCount}
          </span>
        </button>
        {sortLabel && (
          <button
            type="button"
            className="mobile-filter-toolbar__button"
            aria-expanded={open && section === 'sort'}
            onClick={() => showPanel('sort')}
          >
            <span>Ordenar</span>
            <span className="mobile-filter-toolbar__value">{sortLabel}</span>
          </button>
        )}
      </div>

      {open && (
        <div
          className="mobile-filter-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            className="mobile-filter-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filter-sheet-title"
          >
            <header className="mobile-filter-sheet__header">
              <div>
                <span className="mobile-filter-sheet__handle" aria-hidden="true" />
                <h2 id="mobile-filter-sheet-title">{section === 'sort' ? 'Ordenar' : title}</h2>
              </div>
              <button
                type="button"
                className="mobile-filter-sheet__close"
                aria-label="Cerrar filtros"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </header>
            <div className="mobile-filter-sheet__content">
              {children(draft, update, section)}
            </div>
            <footer className="mobile-filter-sheet__footer">
              <button
                type="button"
                className="vcm-btn vcm-btn--surface"
                onClick={() => setDraft(emptyValue)}
              >
                Limpiar
              </button>
              <button
                type="button"
                className="vcm-btn vcm-btn--primary"
                onClick={() => {
                  onApply(draft);
                  setOpen(false);
                }}
              >
                Aplicar
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
