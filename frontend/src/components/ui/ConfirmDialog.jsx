import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';

export default function ConfirmDialog({
  abierto,
  onClose,
  onConfirm,
  titulo = 'Confirmar acción',
  mensaje,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  variante = 'danger',
  cargando = false,
}) {
  const btnClase =
    variante === 'danger'
      ? 'rounded-full bg-danger px-5 py-2 text-sm font-semibold text-white hover:bg-danger/90 transition disabled:opacity-60'
      : 'btn-boutique';

  return (
    <Modal
      abierto={abierto}
      onClose={onClose}
      titulo={titulo}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={cargando}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light transition"
          >
            {textoCancelar}
          </button>
          <button type="button" onClick={onConfirm} disabled={cargando} className={btnClase}>
            {cargando ? 'Procesando...' : textoConfirmar}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className="rounded-full bg-danger-bg p-2.5 text-danger shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="text-sm text-wine leading-relaxed">{mensaje}</div>
      </div>
    </Modal>
  );
}
