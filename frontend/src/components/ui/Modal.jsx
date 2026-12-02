import { useEffect } from 'react';
import { X } from 'lucide-react';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export default function Modal({
  abierto,
  onClose,
  titulo,
  subtitulo,
  size = 'md',
  printable = false,
  children,
  footer,
}) {
  useEffect(() => {
    if (!abierto) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [abierto, onClose]);

  if (!abierto) return null;

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center bg-wine/45 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto ${
        printable ? 'print:static print:bg-transparent print:p-0' : 'print:hidden'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`w-full ${SIZES[size] || SIZES.md} rounded-2xl border border-line bg-white shadow-2xl overflow-hidden my-auto ${
          printable ? 'print:shadow-none print:border-0 print:rounded-none' : ''
        }`}
      >
        {/* Header degradado suave Bella Girls */}
        <div
          className={`flex items-start justify-between gap-3 px-5 py-4 bg-gradient-to-r from-primary-soft to-peach/80 border-b border-line ${
            printable ? 'print:hidden' : ''
          }`}
        >
          <div className="min-w-0">
            <h3 className="font-serif text-lg sm:text-xl font-bold text-wine truncate">{titulo}</h3>
            {subtitulo && <p className="text-xs text-wine/80 mt-0.5">{subtitulo}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-wine/80 hover:bg-white/60 hover:text-wine transition"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className={`p-5 max-h-[75vh] overflow-y-auto ${printable ? 'print:max-h-none print:overflow-visible print:p-0' : ''}`}>
          {children}
        </div>

        {/* Footer opcional */}
        {footer && (
          <div
            className={`px-5 py-3.5 bg-appBg border-t border-line flex items-center justify-end gap-2.5 ${
              printable ? 'print:hidden' : ''
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
