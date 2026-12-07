import { useState } from 'react';
import { LockOpen } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import api from '../../../api/client';
import { extractApiError } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';

export default function AbrirCajaModal({ abierto, onClose, onSuccess }) {
  const toast = useToast();
  const [fondoInicial, setFondoInicial] = useState('0');
  const [sucursal, setSucursal] = useState('Casa Matriz');
  const [guardando, setGuardando] = useState(false);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await api.post('/cajas/abrir', {
        fondo_inicial: Number(fondoInicial || 0),
        sucursal: sucursal.trim() || 'Casa Matriz',
      });
      toast.exito(res.data.message || 'Caja abierta correctamente.');
      onSuccess?.();
      onClose?.();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo abrir la caja.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      abierto={abierto}
      onClose={onClose}
      titulo="Abrir Caja Diaria"
      subtitulo="Inicia la jornada registrando el sencillo o fondo inicial en efectivo."
      size="sm"
    >
      <form onSubmit={manejarSubmit} className="space-y-4">
        <div>
          <label className="label-boutique">Sucursal</label>
          <input
            type="text"
            value={sucursal}
            onChange={(e) => setSucursal(e.target.value)}
            className="input-boutique"
            required
          />
        </div>

        <div>
          <label className="label-boutique">Fondo inicial en efectivo / sencillo (Bs)</label>
          <input
            type="number"
            min="0"
            step="0.10"
            value={fondoInicial}
            onChange={(e) => setFondoInicial(e.target.value)}
            className="input-boutique text-lg font-bold"
            required
          />
          <p className="text-[11px] text-muted mt-1">
            Todos los contadores de ventas del día comenzarán en Bs 0,00.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-outline-boutique"
            disabled={guardando}
          >
            Cancelar
          </button>
          <button type="submit" className="btn-boutique" disabled={guardando}>
            <LockOpen className="w-4 h-4" />
            {guardando ? 'Abriendo...' : 'Confirmar Apertura'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
