import { useState } from 'react';
import { Wallet } from 'lucide-react';
import api from '../../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';
import Modal from '../../../components/ui/Modal';
import EmptyState from '../../../components/ui/EmptyState';

export default function ApartadosAbonosTab({ cajaAbierta, apartados, onActualizado }) {
  const toast = useToast();
  const [apartadoSel, setApartadoSel] = useState(null);
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState('efectivo');
  const [referencia, setReferencia] = useState('');
  const [guardando, setGuardando] = useState(false);

  const abrirModal = (venta) => {
    const saldo = Math.max(0, Number(venta.total) - Number(venta.monto_pagado || 0));
    setApartadoSel(venta);
    setMonto(saldo.toFixed(2));
    setMetodo('efectivo');
    setReferencia('');
  };

  const confirmarAbono = async (e) => {
    e.preventDefault();
    if (!apartadoSel) return;
    setGuardando(true);
    try {
      const res = await api.post(`/ventas/${apartadoSel.id_venta}/abonos`, {
        monto: Number(monto),
        metodo_pago: metodo,
        referencia_pago: referencia.trim() || null,
      });
      toast.exito(res.data.message);
      setApartadoSel(null);
      onActualizado?.();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo registrar el abono.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-serif text-lg font-bold text-wine">Apartados con Saldo Pendiente</h3>
        <p className="text-xs text-muted">
          Los abonos registrados hoy suman exclusivamente el dinero cobrado en la caja del día.
        </p>
      </div>

      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">Factura</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Clienta</th>
                <th className="px-4 py-3 text-right">Total Prendas</th>
                <th className="px-4 py-3 text-right">Pagado</th>
                <th className="px-4 py-3 text-right">Saldo Pendiente</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {apartados.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icono={Wallet} titulo="No hay apartados pendientes de pago" />
                  </td>
                </tr>
              ) : (
                apartados.map((v) => {
                  const pagado = Number(v.monto_pagado || 0);
                  const saldo = Math.max(0, Number(v.total) - pagado);
                  return (
                    <tr key={v.id_venta} className="hover:bg-peach-light/30">
                      <td className="px-4 py-3 font-mono font-bold text-wine">#{v.numero_factura}</td>
                      <td className="px-4 py-3 text-xs text-muted">{formatDate(v.fecha_venta, true)}</td>
                      <td className="px-4 py-3 font-semibold text-wine">
                        {v.cliente ? `${v.cliente.nombre} ${v.cliente.apellido}` : 'Clienta'}
                      </td>
                      <td className="px-4 py-3 text-right text-wine">{formatMoney(v.total)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-success">{formatMoney(pagado)}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-primary">{formatMoney(saldo)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={!cajaAbierta}
                          onClick={() => abrirModal(v)}
                          className="btn-outline-boutique py-1.5 px-3 text-xs"
                        >
                          Registrar Abono
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        abierto={Boolean(apartadoSel)}
        onClose={() => setApartadoSel(null)}
        titulo={`Abonar a Apartado #${apartadoSel?.numero_factura || ''}`}
        subtitulo="Solo el monto abonado hoy se registrará en la jornada actual de caja."
        size="sm"
      >
        <form onSubmit={confirmarAbono} className="space-y-4">
          <div>
            <label className="label-boutique">Monto del abono (Bs)</label>
            <input
              type="number"
              min="0.01"
              step="0.10"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="input-boutique font-bold"
              required
            />
          </div>

          <div>
            <label className="label-boutique">Método de pago</label>
            <select
              value={metodo}
              onChange={(e) => setMetodo(e.target.value)}
              className="input-boutique"
            >
              <option value="efectivo">Efectivo</option>
              <option value="qr">QR / Banco</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </select>
          </div>

          {metodo !== 'efectivo' && (
            <div>
              <label className="label-boutique">Referencia / Comprobante</label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="N° de operación o voucher"
                className="input-boutique"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setApartadoSel(null)}
              className="btn-outline-boutique"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-boutique" disabled={guardando}>
              {guardando ? 'Registrando...' : 'Confirmar Abono'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
