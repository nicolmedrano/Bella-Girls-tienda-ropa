import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Plus, Receipt, Search, ShoppingBag, X } from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatDate, formatMoney, METODOS_PAGO_LABELS } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import TicketModal from '../../components/TicketModal';

export default function VentasHistorialPage() {
  const toast = useToast();

  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [page, setPage] = useState(1);

  const [ventas, setVentas] = useState([]);
  const [meta, setMeta] = useState(null);
  const [cargando, setCargando] = useState(true);

  const [ventaTicket, setVentaTicket] = useState(null);
  const [ventaAnular, setVentaAnular] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/ventas', {
        params: {
          buscar: buscar.trim() || undefined,
          estado: estado || undefined,
          fecha_desde: fechaDesde || undefined,
          fecha_hasta: fechaHasta || undefined,
          page,
        },
      });
      setVentas(res.data.ventas.data || []);
      setMeta(res.data.ventas);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar el historial de ventas.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, estado, fechaDesde, fechaHasta, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const confirmarAnulacion = async (e) => {
    e.preventDefault();
    if (!ventaAnular) return;
    setAnulando(true);
    try {
      const res = await api.patch(`/ventas/${ventaAnular.id_venta}/anular`, {
        motivo_anulacion: motivoAnulacion,
      });
      toast.exito(res.data.message);
      setVentaAnular(null);
      setMotivoAnulacion('');
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setAnulando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-wine">Historial de Ventas y Pedidos</h1>
          <p className="text-sm text-muted">Consulta comprobantes emitidos, imprime tickets o anula ventas.</p>
        </div>
        <Link to="/ventas/pos" className="btn-boutique">
          <Plus className="w-4 h-4" />
          Nueva Venta POS
        </Link>
      </div>

      {/* Filtros */}
      <div className="card-boutique p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div className="lg:col-span-2">
          <label className="label-boutique">Buscar factura o clienta</label>
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value);
                setPage(1);
              }}
              placeholder="N° comprobante, nombre o teléfono..."
              className="input-boutique pl-10"
            />
          </div>
        </div>

        <div>
          <label className="label-boutique">Estado</label>
          <select
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          >
            <option value="">Todos</option>
            <option value="completada">Completadas</option>
            <option value="anulada">Anuladas</option>
          </select>
        </div>

        <div>
          <label className="label-boutique">Desde</label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => {
              setFechaDesde(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          />
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="label-boutique">Hasta</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => {
                setFechaHasta(e.target.value);
                setPage(1);
              }}
              className="input-boutique"
            />
          </div>
          {(buscar || estado || fechaDesde || fechaHasta) && (
            <button
              type="button"
              onClick={() => {
                setBuscar('');
                setEstado('');
                setFechaDesde('');
                setFechaHasta('');
                setPage(1);
              }}
              title="Limpiar filtros"
              className="p-2.5 rounded-xl border border-line text-wine hover:bg-peach-light transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5">N° Factura</th>
                <th className="px-4 py-3.5">Fecha</th>
                <th className="px-4 py-3.5">Clienta</th>
                <th className="px-4 py-3.5">Pago</th>
                <th className="px-4 py-3.5 text-center">Ítems</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    Cargando ventas...
                  </td>
                </tr>
              ) : ventas.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState icono={ShoppingBag} titulo="No hay ventas registradas" />
                  </td>
                </tr>
              ) : (
                ventas.map((v) => {
                  const pagosVenta = v.pagos || [];
                  const pagoPrincipal = pagosVenta[0];
                  const metodo = pagoPrincipal?.metodo || 'efectivo';
                  const metodos = pagosVenta.map((p) => METODOS_PAGO_LABELS[p.metodo] || p.metodo);
                  const metodoTxt = metodos.length > 1
                    ? metodos.join(' + ')
                    : (METODOS_PAGO_LABELS[metodo] || metodo);
                  const referencias = pagosVenta
                    .map((p) => p.referencia)
                    .filter((r) => typeof r === 'string' && r.trim() !== '');
                  const referencia = referencias[0] || '';
                  const cantItems = (v.detalles || []).reduce((acc, d) => acc + Number(d.cantidad || 0), 0);

                  return (
                    <tr key={v.id_venta} className="hover:bg-peach-light/30 transition">
                      <td className="px-4 py-3.5 font-mono font-bold text-wine">
                        #{v.numero_factura}
                        {v.tipo_venta === 'apartado' && (
                          <span className="block text-[10px] font-sans uppercase text-primary">
                            Apartado ({v.estado_apartado})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted">
                        {formatDate(v.fecha_venta, true)}
                      </td>
                      <td className="px-4 py-3.5">
                        {v.cliente ? (
                          <Link
                            to={`/clientes/${v.cliente.id_cliente}`}
                            className="font-semibold text-wine hover:text-primary hover:underline"
                          >
                            {v.cliente.nombre} {v.cliente.apellido}
                          </Link>
                        ) : (
                          <span className="text-muted">Público General</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-wine">
                        <p>{metodoTxt}</p>
                        {referencias.length > 0 && (
                          <p
                            className="font-mono text-[11px] font-normal text-muted truncate max-w-[180px]"
                            title={referencias.join(' · ')}
                          >
                            Ref: {referencias.length > 1 ? referencias.join(' · ') : referencia}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold text-wine">
                        {cantItems} u.
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                        {formatMoney(v.total)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variante={v.estado === 'anulada' ? 'danger' : 'success'}>
                          {v.estado === 'anulada' ? 'Anulada' : 'Completada'}
                        </Badge>
                        {v.estado === 'anulada' && v.motivo_anulacion && (
                          <span className="block text-[10px] text-danger mt-0.5">{v.motivo_anulacion}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setVentaTicket(v)}
                            title="Ver e imprimir ticket"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>
                          {v.estado === 'completada' && (
                            <button
                              type="button"
                              onClick={() => {
                                setVentaAnular(v);
                                setMotivoAnulacion('');
                              }}
                              title="Anular venta y devolver stock"
                              className="p-2 rounded-lg border border-line text-danger hover:bg-danger-bg transition"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <TicketModal venta={ventaTicket} onClose={() => setVentaTicket(null)} />

      <Modal
        abierto={Boolean(ventaAnular)}
        onClose={() => setVentaAnular(null)}
        titulo={`Anular Venta #${ventaAnular?.numero_factura || ''}`}
        subtitulo="Devolverá las prendas al stock y quedará registrado en la auditoría de caja."
        size="sm"
      >
        <form onSubmit={confirmarAnulacion} className="space-y-4">
          <div>
            <label className="label-boutique">Motivo de anulación (Obligatorio)</label>
            <textarea
              rows={3}
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Ej. Error en el método de pago / clienta canceló antes de retirar"
              className="input-boutique"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVentaAnular(null)} className="btn-outline-boutique">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={anulando}
              className="rounded-full bg-danger px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {anulando ? 'Anulando...' : 'Confirmar Anulación'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
