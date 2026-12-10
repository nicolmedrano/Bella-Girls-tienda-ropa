import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Boxes, CheckCircle2, Eye, Plus, Search, X } from 'lucide-react';
import api from '../../api/client';
import { calcularMargenProducto, extractApiError, formatDate, formatMoney, formatNumber } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ColorSwatch from '../../components/ui/ColorSwatch';

const ETIQUETAS_METODO = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia / Banco',
  qr: 'QR',
  tarjeta: 'Tarjeta',
};

export default function ComprasPage() {
  const toast = useToast();

  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const [estadoPagoFiltro, setEstadoPagoFiltro] = useState('');
  const [page, setPage] = useState(1);

  const [compras, setCompras] = useState([]);
  const [meta, setMeta] = useState(null);
  const [cargando, setCargando] = useState(true);

  const [compraDetalle, setCompraDetalle] = useState(null);
  const [compraAnular, setCompraAnular] = useState(null);
  const [anulando, setAnulando] = useState(false);

  const [compraPagar, setCompraPagar] = useState(null);
  const [metodoPagoModal, setMetodoPagoModal] = useState('efectivo');
  const [pagando, setPagando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/compras', {
        params: {
          buscar: buscar.trim() || undefined,
          estado: estado || undefined,
          estado_pago: estadoPagoFiltro || undefined,
          page,
        },
      });
      setCompras(res.data.compras.data || []);
      setMeta(res.data.compras);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar el historial de compras.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, estado, estadoPagoFiltro, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const confirmarAnular = async () => {
    if (!compraAnular) return;
    setAnulando(true);
    try {
      const res = await api.patch(`/compras/${compraAnular.id_compra}/anular`);
      toast.exito(res.data.message);
      setCompraAnular(null);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setAnulando(false);
    }
  };

  const confirmarPago = async (e) => {
    e.preventDefault();
    if (!compraPagar) return;
    setPagando(true);
    try {
      const res = await api.patch(`/compras/${compraPagar.id_compra}/pago`, {
        metodo_pago: metodoPagoModal,
        estado_pago: 'pagada',
      });
      toast.exito(res.data.message);
      setCompraPagar(null);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo registrar el pago de la compra.'));
    } finally {
      setPagando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">
            <Link to="/proveedores" className="text-primary hover:underline">
              Abastecimiento
            </Link>{' '}
            / Compras
          </p>
          <h1 className="font-serif text-2xl font-bold text-wine">Compras e Ingresos de Stock</h1>
          <p className="text-sm text-muted">Registra facturas de proveedores e ingresa inventario al Kardex.</p>
        </div>
        <Link to="/proveedores/compras/nueva" className="btn-boutique">
          <Plus className="w-4 h-4" /> Nueva Compra
        </Link>
      </div>

      {/* Filtros */}
      <div className="card-boutique p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por N° compra, factura del proveedor o proveedor..."
            className="input-boutique pl-10"
          />
        </div>
        <select
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value);
            setPage(1);
          }}
          className="input-boutique sm:w-44"
        >
          <option value="">Todos los estados</option>
          <option value="completada">Completadas</option>
          <option value="anulada">Anuladas</option>
        </select>
        <select
          value={estadoPagoFiltro}
          onChange={(e) => {
            setEstadoPagoFiltro(e.target.value);
            setPage(1);
          }}
          className="input-boutique sm:w-44"
        >
          <option value="">Todos los pagos</option>
          <option value="pagada">Pagadas</option>
          <option value="pendiente">Pendientes</option>
        </select>
        {(buscar || estado || estadoPagoFiltro) && (
          <button
            type="button"
            onClick={() => {
              setBuscar('');
              setEstado('');
              setEstadoPagoFiltro('');
              setPage(1);
            }}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light"
          >
            <X className="w-4 h-4" /> Limpiar
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5">Comprobante</th>
                <th className="px-4 py-3.5">Fecha</th>
                <th className="px-4 py-3.5">Proveedor</th>
                <th className="px-4 py-3.5 text-center">Ítems</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5">Pago</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    Cargando compras...
                  </td>
                </tr>
              ) : compras.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState icono={Boxes} titulo="Sin compras registradas" />
                  </td>
                </tr>
              ) : (
                compras.map((c) => {
                  const unidades = (c.detalles || []).reduce((acc, d) => acc + Number(d.cantidad || 0), 0);
                  const esPendiente = c.estado_pago === 'pendiente';
                  return (
                    <tr key={c.id_compra} className="hover:bg-peach-light/30 transition">
                      <td className="px-4 py-3.5 font-mono font-bold text-wine">
                        <span>{c.numero_comprobante}</span>
                        {c.numero_factura_proveedor && (
                          <span className="block text-[11px] font-sans font-normal text-muted mt-0.5">
                            Fact. prov.: {c.numero_factura_proveedor}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted">
                        <p>{formatDate(c.fecha_compra, true)}</p>
                        {c.usuario && (
                          <p className="text-[11px]">
                            {c.usuario.nombre} {c.usuario.apellido}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-wine">
                        {c.proveedor?.nombre_empresa || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold text-wine">
                        {unidades} u.
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                        {formatMoney(c.total)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-0.5">
                          <Badge variante={esPendiente ? 'warning' : 'success'}>
                            {esPendiente ? 'Pendiente' : 'Pagada'}
                          </Badge>
                          <span className="text-[11px] text-muted">
                            {ETIQUETAS_METODO[c.metodo_pago] || c.metodo_pago || 'Efectivo'}
                            {c.id_movimiento_caja ? ' · En caja' : ''}
                          </span>
                          {c.fecha_vencimiento && (
                            <span className={`text-[11px] ${esPendiente ? 'text-danger font-semibold' : 'text-muted'}`}>
                              Vence: {formatDate(c.fecha_vencimiento)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variante={c.estado === 'anulada' ? 'danger' : 'success'}>
                          {c.estado === 'anulada' ? 'Anulada' : 'Completada'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCompraDetalle(c)}
                            title="Ver detalle de prendas"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {c.estado === 'completada' && esPendiente && (
                            <button
                              type="button"
                              onClick={() => {
                                setCompraPagar(c);
                                setMetodoPagoModal(c.metodo_pago || 'efectivo');
                              }}
                              title="Marcar compra como pagada"
                              className="p-2 rounded-lg border border-line text-success hover:bg-success-bg"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {c.estado === 'completada' && (
                            <button
                              type="button"
                              onClick={() => setCompraAnular(c)}
                              title="Anular compra y revertir stock"
                              className="p-2 rounded-lg border border-line text-danger hover:bg-danger-bg"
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

      {/* Modal detalle compra */}
      <Modal
        abierto={Boolean(compraDetalle)}
        onClose={() => setCompraDetalle(null)}
        titulo={`Compra ${compraDetalle?.numero_comprobante || ''}`}
        subtitulo={
          compraDetalle
            ? `Proveedor: ${compraDetalle.proveedor?.nombre_empresa || '-'}${
                compraDetalle.numero_factura_proveedor
                  ? ` · Fact. proveedor: ${compraDetalle.numero_factura_proveedor}`
                  : ''
              }`
            : ''
        }
        size="lg"
      >
        {compraDetalle && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-appBg p-3 border border-line">
                <p className="font-bold text-muted uppercase">Fecha</p>
                <p className="font-bold text-wine mt-0.5">{formatDate(compraDetalle.fecha_compra, true)}</p>
              </div>
              <div className="rounded-xl bg-appBg p-3 border border-line">
                <p className="font-bold text-muted uppercase">Estado</p>
                <div className="mt-1">
                  <Badge variante={compraDetalle.estado === 'anulada' ? 'danger' : 'success'}>
                    {compraDetalle.estado === 'anulada' ? 'Anulada' : 'Completada'}
                  </Badge>
                </div>
              </div>
              <div className="rounded-xl bg-appBg p-3 border border-line">
                <p className="font-bold text-muted uppercase">Pago al Proveedor</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variante={compraDetalle.estado_pago === 'pendiente' ? 'warning' : 'success'}>
                    {compraDetalle.estado_pago === 'pendiente' ? 'Pendiente' : 'Pagada'}
                  </Badge>
                  <span className="font-semibold text-wine">
                    {ETIQUETAS_METODO[compraDetalle.metodo_pago] || compraDetalle.metodo_pago}
                  </span>
                </div>
                {compraDetalle.fecha_vencimiento && (
                  <p className="text-[11px] text-muted mt-1">
                    Vence: {formatDate(compraDetalle.fecha_vencimiento)}
                  </p>
                )}
                {compraDetalle.id_movimiento_caja && (
                  <p className="text-[11px] text-primary font-semibold mt-0.5">
                    Egreso vinculado en Arqueo
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-appBg p-3 border border-line">
                <p className="font-bold text-muted uppercase">Total Compra</p>
                <p className="text-base font-extrabold text-primary mt-0.5">
                  {formatMoney(compraDetalle.total)}
                </p>
              </div>
            </div>

            {compraDetalle.observaciones && (
              <p className="text-xs text-muted bg-peach-light/40 border border-line rounded-xl p-3">
                <strong className="text-wine">Observaciones:</strong> {compraDetalle.observaciones}
              </p>
            )}

            <div className="overflow-x-auto border border-line rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="thead-pink text-xs font-bold uppercase border-b border-line">
                  <tr>
                    <th className="px-3.5 py-2.5">Prenda / Variante</th>
                    <th className="px-3.5 py-2.5 text-center">Cant.</th>
                    <th className="px-3.5 py-2.5 text-right">Costo Compra</th>
                    <th className="px-3.5 py-2.5 text-right">Precio Venta</th>
                    <th className="px-3.5 py-2.5 text-center">Margen</th>
                    <th className="px-3.5 py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(compraDetalle.detalles || []).map((d) => {
                    const { venta, margen } = calcularMargenProducto(
                      d.costo_unitario,
                      d.variante?.producto?.precio_venta
                    );
                    const varianteMargen =
                      margen === null ? 'neutral' : margen >= 30 ? 'success' : margen > 0 ? 'warning' : 'danger';

                    return (
                      <tr key={d.id_detalle_compra}>
                        <td className="px-3.5 py-2.5">
                          <p className="font-bold text-wine">{d.variante?.producto?.nombre}</p>
                          <p className="text-xs text-muted inline-flex items-center gap-1.5 mt-0.5">
                            <ColorSwatch hex={d.variante?.hex} nombre={d.variante?.color} size="xs" />
                            <span>
                              Talla {d.variante?.talla} · {d.variante?.color}
                              {d.variante?.codigo_sku ? ` (${d.variante.codigo_sku})` : ''}
                            </span>
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-semibold">{d.cantidad}</td>
                        <td className="px-3.5 py-2.5 text-right text-muted">
                          {formatMoney(d.costo_unitario)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-wine">
                          {venta > 0 ? formatMoney(venta) : '-'}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <Badge variante={varianteMargen}>
                            {margen !== null ? `${formatNumber(margen, 1)}%` : 'N/D'}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-primary">
                          {formatMoney(d.subtotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal registrar pago a proveedor */}
      <Modal
        abierto={Boolean(compraPagar)}
        onClose={() => !pagando && setCompraPagar(null)}
        titulo={`Registrar pago · ${compraPagar?.numero_comprobante || ''}`}
        subtitulo={`Total a pagar: ${formatMoney(compraPagar?.total || 0)}`}
        size="sm"
        footer={
          <>
            <button
              type="button"
              disabled={pagando}
              onClick={() => setCompraPagar(null)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light"
            >
              Cancelar
            </button>
            <button type="submit" form="form-pagar-compra" disabled={pagando} className="btn-boutique">
              {pagando ? 'Registrando...' : 'Confirmar Pago'}
            </button>
          </>
        }
      >
        <form id="form-pagar-compra" onSubmit={confirmarPago} className="space-y-4">
          <div>
            <label className="label-boutique">Método de Pago</label>
            <select
              value={metodoPagoModal}
              onChange={(e) => setMetodoPagoModal(e.target.value)}
              className="input-boutique"
            >
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia / Banco</option>
              <option value="qr">QR</option>
              <option value="tarjeta">Tarjeta</option>
            </select>
          </div>
          <p className="text-xs text-muted">
            Si el pago es en efectivo y hay una caja abierta en la jornada actual, se registrará automáticamente un egreso en el Arqueo de Caja.
          </p>
        </form>
      </Modal>

      {/* Confirmar anulación */}
      <ConfirmDialog
        abierto={Boolean(compraAnular)}
        onClose={() => setCompraAnular(null)}
        onConfirm={confirmarAnular}
        cargando={anulando}
        titulo={`Anular Compra ${compraAnular?.numero_comprobante || ''}`}
        mensaje={
          compraAnular?.id_movimiento_caja
            ? 'Al anular esta compra se descontarán del stock las unidades ingresadas y se revertirá el egreso vinculado en el Arqueo de Caja. ¿Continuar?'
            : 'Al anular esta compra se descontarán del stock actual las unidades ingresadas (siempre que exista stock disponible suficiente). ¿Continuar?'
        }
        textoConfirmar="Sí, anular compra"
      />
    </div>
  );
}
