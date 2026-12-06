import { useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Plus } from 'lucide-react';
import api from '../../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';
import Badge from '../../../components/ui/Badge';
import Modal from '../../../components/ui/Modal';
import EmptyState from '../../../components/ui/EmptyState';

export default function MovimientosCajaTab({ cajaAbierta, movimientos, onActualizado }) {
  const toast = useToast();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tipo, setTipo] = useState('egreso');
  const [categoria, setCategoria] = useState('gasto_menor');
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [comprobante, setComprobante] = useState('');
  const [guardando, setGuardando] = useState(false);

  const manejarRegistro = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await api.post('/movimientos-caja', {
        tipo,
        metodo: 'efectivo',
        categoria,
        concepto,
        monto: Number(monto),
        comprobante: comprobante.trim() || null,
      });
      toast.exito(res.data.message);
      setConcepto('');
      setMonto('');
      setComprobante('');
      setModalAbierto(false);
      onActualizado?.();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo registrar el movimiento.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-wine">Ingresos y Egresos de Efectivo</h3>
          <p className="text-xs text-muted">
            Registra gastos menores, retiros de efectivo, pagos a proveedores o ingresos adicionales de la jornada.
          </p>
        </div>
        <button
          type="button"
          disabled={!cajaAbierta}
          onClick={() => setModalAbierto(true)}
          className="btn-boutique"
        >
          <Plus className="w-4 h-4" /> Registrar Movimiento
        </button>
      </div>

      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">Hora</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3">Concepto</th>
                <th className="px-4 py-3">Comprobante</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3 text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {movimientos.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icono={ArrowDownCircle}
                      titulo="Sin movimientos manuales en esta jornada"
                    />
                  </td>
                </tr>
              ) : (
                movimientos.map((m) => (
                  <tr key={m.id_movimiento_caja} className="hover:bg-peach-light/30">
                    <td className="px-4 py-3 text-xs text-muted">{formatDate(m.fecha_movimiento, true)}</td>
                    <td className="px-4 py-3">
                      <Badge variante={m.tipo === 'ingreso' ? 'success' : 'danger'}>
                        <span className="inline-flex items-center gap-1">
                          {m.tipo === 'ingreso' ? (
                            <ArrowUpCircle className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownCircle className="w-3.5 h-3.5" />
                          )}
                          {m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}
                        </span>
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold capitalize text-wine">
                      {m.categoria.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 text-wine">{m.concepto}</td>
                    <td className="px-4 py-3 text-xs text-muted">{m.comprobante || '-'}</td>
                    <td className="px-4 py-3 text-xs text-muted">{m.usuario?.nombre_completo || '-'}</td>
                    <td
                      className={`px-4 py-3 text-right font-extrabold ${
                        m.tipo === 'ingreso' ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {m.tipo === 'ingreso' ? '+' : '-'} {formatMoney(m.monto)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        abierto={modalAbierto}
        onClose={() => setModalAbierto(false)}
        titulo="Registrar Movimiento de Caja"
        subtitulo="Impacta directamente en el cálculo de efectivo esperado del cierre."
        size="sm"
      >
        <form onSubmit={manejarRegistro} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTipo('egreso');
                setCategoria('gasto_menor');
              }}
              className={`rounded-xl border py-2 text-xs font-bold transition ${
                tipo === 'egreso'
                  ? 'bg-danger text-white border-danger'
                  : 'bg-white border-line text-wine'
              }`}
            >
              Egreso (Salida)
            </button>
            <button
              type="button"
              onClick={() => {
                setTipo('ingreso');
                setCategoria('ingreso_extra');
              }}
              className={`rounded-xl border py-2 text-xs font-bold transition ${
                tipo === 'ingreso'
                  ? 'bg-success text-white border-success'
                  : 'bg-white border-line text-wine'
              }`}
            >
              Ingreso (Entrada)
            </button>
          </div>

          <div>
            <label className="label-boutique">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="input-boutique"
            >
              {tipo === 'egreso' ? (
                <>
                  <option value="gasto_menor">Gasto menor</option>
                  <option value="retiro">Retiro de dinero</option>
                  <option value="pago_proveedor">Pago a proveedor en efectivo</option>
                </>
              ) : (
                <option value="ingreso_extra">Ingreso adicional / sencillo extra</option>
              )}
            </select>
          </div>

          <div>
            <label className="label-boutique">Concepto</label>
            <input
              type="text"
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              placeholder="Ej. Compra de bolsas boutique / Retiro parcial"
              className="input-boutique"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-boutique">Monto (Bs)</label>
              <input
                type="number"
                min="0.10"
                step="0.10"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="input-boutique"
                required
              />
            </div>
            <div>
              <label className="label-boutique">N° Comprobante</label>
              <input
                type="text"
                value={comprobante}
                onChange={(e) => setComprobante(e.target.value)}
                placeholder="Opcional"
                className="input-boutique"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalAbierto(false)}
              className="btn-outline-boutique"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-boutique" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar Movimiento'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
