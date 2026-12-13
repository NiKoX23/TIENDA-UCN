import { useEffect, useRef } from 'react';

export interface MobileScrollableBarItem {
  id: string;
  label: string;
}

interface MobileScrollableBarProps {
  items: MobileScrollableBarItem[];
  activeId: string;
  ariaLabel: string;
  onSelect: (id: string) => void;
  className?: string;
  role?: 'tablist';
  itemRole?: 'tab';
}

export default function MobileScrollableBar({
  items,
  activeId,
  ariaLabel,
  onSelect,
  className = '',
  role,
  itemRole,
}: MobileScrollableBarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    const active = bar
      ? Array.from(bar.children).find((child) => child.getAttribute('data-mobile-scroll-id') === activeId)
      : null;
    if (!bar || !(active instanceof HTMLElement)) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, left), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }, [activeId]);

  return (
    <nav className={`mobile-scrollable-bar ${className}`} aria-label={ariaLabel}>
      <div className="mobile-scrollable-bar__items" ref={barRef} role={role}>
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-scrollable-bar__item${active ? ' is-active' : ''}`}
              data-mobile-scroll-id={item.id}
              role={itemRole}
              aria-current={!itemRole && active ? 'page' : undefined}
              aria-selected={itemRole ? active : undefined}
              aria-pressed={!itemRole ? active : undefined}
              onClick={() => onSelect(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
