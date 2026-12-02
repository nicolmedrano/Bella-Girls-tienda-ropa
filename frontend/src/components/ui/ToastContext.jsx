import { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const cerrar = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mostrar = useCallback((mensaje, tipo = 'success', duracion = 4000) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    if (duracion > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duracion);
    }
    return id;
  }, []);

  const exito = useCallback((msg, dur = 4000) => mostrar(msg, 'success', dur), [mostrar]);
  const error = useCallback((msg, dur = 5000) => mostrar(msg, 'error', dur), [mostrar]);
  const info = useCallback((msg, dur = 4000) => mostrar(msg, 'info', dur), [mostrar]);

  return (
    <ToastContext.Provider value={{ mostrar, exito, error, info, cerrar }}>
      {children}

      {/* Contenedor flotante */}
      <div className="fixed top-4 right-4 z-[90] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0 print:hidden">
        {toasts.map((t) => {
          const estilos =
            t.tipo === 'error'
              ? 'border-danger/30 bg-danger-bg text-danger'
              : t.tipo === 'info'
                ? 'border-primary/30 bg-peach-light text-wine'
                : 'border-success/30 bg-success-bg text-success';

          const Icono = t.tipo === 'error' ? AlertCircle : t.tipo === 'info' ? Info : CheckCircle2;

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm transition-all ${estilos}`}
            >
              <Icono className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold flex-1 leading-snug">{t.mensaje}</p>
              <button
                type="button"
                onClick={() => cerrar(t.id)}
                className="opacity-70 hover:opacity-100 p-0.5 rounded"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de ToastProvider');
  }
  return ctx;
}
