import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const limpiarTimer = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const cerrar = useCallback((id) => {
    limpiarTimer(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, [limpiarTimer]);

  const programarCierre = useCallback((id, duracion) => {
    limpiarTimer(id);
    if (duracion > 0) {
      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duracion);
      timersRef.current.set(id, timer);
    }
  }, [limpiarTimer]);

  const mostrar = useCallback((mensaje, tipo = 'success', duracion = 4000) => {
    const texto = String(mensaje ?? '').trim();
    if (!texto) return null;

    let idFinal = null;

    setToasts((prev) => {
      const existente = prev.find((t) => t.tipo === tipo && t.mensaje === texto);
      if (existente) {
        idFinal = existente.id;
        programarCierre(existente.id, duracion);
        return prev.map((t) =>
          t.id === existente.id
            ? { ...t, repeticiones: (t.repeticiones || 1) + 1 }
            : t
        );
      }

      const id = ++toastSeq;
      idFinal = id;
      programarCierre(id, duracion);
      return [...prev, { id, mensaje: texto, tipo, repeticiones: 1 }];
    });

    return idFinal;
  }, [programarCierre]);

  const exito = useCallback((msg, dur = 4000) => mostrar(msg, 'success', dur), [mostrar]);
  const error = useCallback((msg, dur = 5000) => mostrar(msg, 'error', dur), [mostrar]);
  const info = useCallback((msg, dur = 4000) => mostrar(msg, 'info', dur), [mostrar]);

  const value = useMemo(
    () => ({ mostrar, exito, error, info, cerrar }),
    [mostrar, exito, error, info, cerrar]
  );

  return (
    <ToastContext.Provider value={value}>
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
              role={t.tipo === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm transition-all ${estilos}`}
            >
              <Icono className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold flex-1 leading-snug">
                {t.mensaje}
                {t.repeticiones > 1 && (
                  <span className="ml-1.5 inline-flex items-center rounded-full bg-white/75 px-1.5 py-0.5 text-[10px] font-extrabold">
                    ×{t.repeticiones}
                  </span>
                )}
              </p>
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
