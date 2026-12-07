import { Printer } from 'lucide-react';
import Modal from './ui/Modal';
import { formatDate, formatMoney, METODOS_PAGO_LABELS } from '../utils/formatters';

export default function TicketModal({ venta, onClose }) {
  if (!venta) return null;

  const clienteNombre = venta.cliente
    ? `${venta.cliente.nombre} ${venta.cliente.apellido}`
    : 'Público General';

  const pagoPrincipal = venta.pagos?.[0];

  return (
    <Modal
      abierto={Boolean(venta)}
      onClose={onClose}
      titulo={`Nota de Venta #${venta.numero_factura}`}
      subtitulo="Comprobante interno Bella Girls Boutique"
      size="sm"
      printable
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light transition"
          >
            Cerrar
          </button>
          <button type="button" onClick={() => window.print()} className="btn-boutique">
            <Printer className="w-4 h-4" /> Imprimir Ticket
          </button>
        </>
      }
    >
      <div className="print-only-ticket font-mono text-xs text-wine space-y-3 bg-white p-2">
        {/* Cabecera boutique */}
        <div className="text-center border-b border-dashed border-line pb-3">
          <p className="font-serif text-lg font-bold text-primary">BELLA GIRLS</p>
          <p className="text-[11px] text-muted">Moda Femenina y Accesorios · Bolivia</p>
          <p className="text-[11px] font-bold mt-1">COMPROBANTE DE VENTA</p>
          <p className="text-sm font-extrabold text-wine">N° {venta.numero_factura}</p>
        </div>

        {/* Datos venta */}
        <div className="space-y-1 border-b border-dashed border-line pb-3 text-[11px]">
          <div className="flex justify-between">
            <span className="text-muted">Fecha:</span>
            <span className="font-semibold">{formatDate(venta.fecha_venta, true)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Cliente:</span>
            <span className="font-semibold">{clienteNombre}</span>
          </div>
          {venta.cliente?.ci_nit && (
            <div className="flex justify-between">
              <span className="text-muted">CI / NIT:</span>
              <span className="font-semibold">{venta.cliente.ci_nit}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Atendido por:</span>
            <span className="font-semibold">
              {venta.usuario ? `${venta.usuario.nombre} ${venta.usuario.apellido}` : 'Sistema'}
            </span>
          </div>
          {pagoPrincipal && (
            <>
              <div className="flex justify-between">
                <span className="text-muted">Método de pago:</span>
                <span className="font-semibold">
                  {METODOS_PAGO_LABELS[pagoPrincipal.metodo] || pagoPrincipal.metodo}
                </span>
              </div>
              {pagoPrincipal.referencia && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Referencia:</span>
                  <span className="font-semibold break-all text-right">
                    {pagoPrincipal.referencia}
                  </span>
                </div>
              )}
            </>
          )}
          {venta.estado === 'anulada' && (
            <div className="mt-1 rounded bg-danger-bg text-danger text-center py-1 font-bold uppercase">
              COMPROBANTE ANULADO
            </div>
          )}
        </div>

        {/* Detalles */}
        <div className="border-b border-dashed border-line pb-3">
          <div className="grid grid-cols-12 font-bold text-[10px] uppercase text-muted mb-1.5">
            <span className="col-span-6">Prenda</span>
            <span className="col-span-2 text-center">Cant</span>
            <span className="col-span-4 text-right">Importe</span>
          </div>
          <div className="space-y-1.5">
            {(venta.detalles || []).map((det) => (
              <div key={det.id_detalle_venta} className="grid grid-cols-12 items-start">
                <div className="col-span-6 pr-1">
                  <p className="font-semibold leading-tight">
                    {det.variante?.producto?.nombre || 'Prenda'}
                  </p>
                  <p className="text-[10px] text-muted">
                    {det.variante?.talla} · {det.variante?.color} ({formatMoney(det.precio_unitario)})
                  </p>
                </div>
                <span className="col-span-2 text-center font-semibold">{det.cantidad}</span>
                <span className="col-span-4 text-right font-bold">{formatMoney(det.subtotal)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Totales */}
        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-muted">Subtotal:</span>
            <span>{formatMoney(venta.subtotal)}</span>
          </div>
          {Number(venta.descuento || 0) > 0 && (
            <div className="space-y-0.5 text-[11px] text-primary">
              <div className="flex justify-between">
                <span>
                  Descuento
                  {venta.descuento_tipo === 'porcentaje' && Number(venta.descuento_valor || 0) > 0
                    ? ` (${Number(venta.descuento_valor)}%)`
                    : ''}
                  :
                </span>
                <span>- {formatMoney(venta.descuento)}</span>
              </div>
              {venta.motivo_descuento && (
                <p className="text-[10px] text-muted italic">Motivo: {venta.motivo_descuento}</p>
              )}
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold text-wine border-t border-line pt-1.5 mt-1.5">
            <span>TOTAL:</span>
            <span className="text-primary">{formatMoney(venta.total)}</span>
          </div>
          <div className="flex justify-between text-[11px] pt-1">
            <span className="text-muted">Recibido:</span>
            <span className="font-semibold">
              {formatMoney(
                venta.monto_recibido !== null && venta.monto_recibido !== undefined
                  ? venta.monto_recibido
                  : venta.total
              )}
            </span>
          </div>
          {(pagoPrincipal?.metodo === 'efectivo' || Number(venta.cambio_devuelto || 0) > 0) && (
            <div className="flex justify-between text-[11px] font-bold text-success">
              <span>Cambio:</span>
              <span>{formatMoney(venta.cambio_devuelto ?? 0)}</span>
            </div>
          )}
        </div>

        <p className="text-center text-[10px] text-muted pt-2 border-t border-dashed border-line">
          ¡Gracias por tu compra en Bella Girls! 🌸
        </p>
      </div>
    </Modal>
  );
}
