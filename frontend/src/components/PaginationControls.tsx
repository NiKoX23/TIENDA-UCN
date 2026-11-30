export type { PaginatedResponse } from '../services/pagination';

interface PaginationControlsProps {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onLimitChange: (limit: number) => void;
}

export default function PaginationControls({
    page,
    limit,
    total,
    totalPages,
    onPageChange,
    onLimitChange,
}: PaginationControlsProps) {
    const first = total === 0 ? 0 : (page - 1) * limit + 1;
    const last = Math.min(page * limit, total);

    return (
        <nav
            aria-label="Paginación de resultados"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-3 py-3 text-xs text-[var(--text-soft)]"
        >
            <p aria-live="polite">Mostrando {first}–{last} de {total}</p>
            <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2">
                    Por página
                    <select
                        aria-label="Resultados por página"
                        className="vcm-input vcm-input--sm"
                        value={limit}
                        onChange={(event) => onLimitChange(Number(event.target.value))}
                    >
                        {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
                    </select>
                </label>
                <button
                    type="button"
                    className="vcm-btn vcm-btn--surface vcm-btn--sm"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                >
                    Anterior
                </button>
                <span aria-current="page">Página {page} de {totalPages}</span>
                <button
                    type="button"
                    className="vcm-btn vcm-btn--surface vcm-btn--sm"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                >
                    Siguiente
                </button>
            </div>
        </nav>
    );
}
