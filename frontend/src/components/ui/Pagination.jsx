import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ meta, onPageChange }) {
  if (!meta || meta.last_page <= 1) {
    if (meta && meta.total > 0) {
      return (
        <div className="px-4 py-3 border-t border-line bg-appBg/60 flex items-center justify-between text-xs text-muted">
          <span>
            Mostrando <strong className="text-wine">{meta.from ?? 0}</strong> a{' '}
            <strong className="text-wine">{meta.to ?? 0}</strong> de{' '}
            <strong className="text-wine">{meta.total}</strong> registros
          </span>
        </div>
      );
    }
    return null;
  }

  const current = meta.current_page;
  const last = meta.last_page;

  const paginas = [];
  const start = Math.max(1, current - 2);
  const end = Math.min(last, current + 2);
  for (let i = start; i <= end; i += 1) {
    paginas.push(i);
  }

  return (
    <div className="px-4 py-3 border-t border-line bg-appBg/60 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <span>
        Mostrando <strong className="text-wine">{meta.from ?? 0}</strong> a{' '}
        <strong className="text-wine">{meta.to ?? 0}</strong> de{' '}
        <strong className="text-wine">{meta.total}</strong> registros
      </span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 font-semibold text-wine hover:bg-peach-light disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Anterior
        </button>

        {start > 1 && (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 font-semibold text-wine hover:bg-peach-light transition"
            >
              1
            </button>
            {start > 2 && <span className="px-1">...</span>}
          </>
        )}

        {paginas.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
              p === current
                ? 'bg-grad-accent text-white shadow-sm'
                : 'border border-line bg-white text-wine hover:bg-peach-light'
            }`}
          >
            {p}
          </button>
        ))}

        {end < last && (
          <>
            {end < last - 1 && <span className="px-1">...</span>}
            <button
              type="button"
              onClick={() => onPageChange(last)}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 font-semibold text-wine hover:bg-peach-light transition"
            >
              {last}
            </button>
          </>
        )}

        <button
          type="button"
          disabled={current >= last}
          onClick={() => onPageChange(current + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 font-semibold text-wine hover:bg-peach-light disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          Siguiente
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
