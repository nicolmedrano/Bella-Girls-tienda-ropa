import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  MapPin,
  MessageCircle,
  Receipt,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import ClienteModal from './ClienteModal';
import TicketModal from '../../components/TicketModal';

export default function ClienteDetallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [cliente, setCliente] = useState(null);
  const [estadisticas, setEstadisticas] = useState({
    totalCompras: 0,
    montoGastado: 0,
    ultimaCompra: null,
    ticketPromedio: 0,
  });
  const [cargando, setCargando] = useState(true);
  const [editarAbierto, setEditarAbierto] = useState(false);
  const [ventaTicket, setVentaTicket] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get(`/clientes/${id}`);
      setCliente(res.data.cliente);
      setEstadisticas(res.data.estadisticas);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar la ficha de la clienta.'));
      navigate('/clientes');
    } finally {
      setCargando(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const marcarPrincipal = async (idDir) => {
    try {
      const res = await api.patch(`/clientes/${id}/direcciones/${idDir}/principal`);
      toast.exito(res.data.message);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const eliminarDireccion = async (idDir) => {
    try {
      const res = await api.delete(`/clientes/${id}/direcciones/${idDir}`);
      toast.exito(res.data.message);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (cargando || !cliente) {
    return <div className="card-boutique p-10 text-center text-muted">Cargando ficha...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/clientes"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Volver a clientas
        </Link>
        <div className="flex flex-wrap gap-2">
          {cliente.whatsapp_url && (
            <a
              href={cliente.whatsapp_url}
              target="_blank"
              rel="noreferrer"
              className="btn-outline-boutique bg-white text-success border-success hover:bg-success hover:text-white"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
          )}
          <button type="button" onClick={() => setEditarAbierto(true)} className="btn-boutique">
            <Edit3 className="w-4 h-4" /> Editar Ficha
          </button>
        </div>
      </div>

      {/* Header + Métricas */}
      <div className="card-boutique p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge variante={cliente.estado ? 'success' : 'danger'}>
                {cliente.estado ? 'Activa' : 'Inactiva'}
              </Badge>
              <Badge variante="neutral">{cliente.tipo_cliente || 'persona'}</Badge>
              {(cliente.etiquetas || []).map((e) => (
                <Badge key={e} variante="primary">
                  {e}
                </Badge>
              ))}
            </div>
            <h1 className="font-serif text-3xl font-bold text-wine">{cliente.nombre_completo}</h1>
            <p className="text-sm text-muted mt-1">
              {cliente.telefono} {cliente.email ? `· ${cliente.email}` : ''}{' '}
              {cliente.ci_nit ? `· CI/NIT: ${cliente.ci_nit}` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-line">
          <div className="rounded-xl bg-appBg border border-line p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Compras Totales</p>
            <p className="text-xl font-extrabold text-wine mt-0.5">{estadisticas.totalCompras}</p>
          </div>
          <div className="rounded-xl bg-appBg border border-line p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Monto Acumulado</p>
            <p className="text-xl font-extrabold text-primary mt-0.5">
              {formatMoney(estadisticas.montoGastado)}
            </p>
          </div>
          <div className="rounded-xl bg-appBg border border-line p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Ticket Promedio</p>
            <p className="text-xl font-bold text-wine mt-0.5">
              {formatMoney(estadisticas.ticketPromedio)}
            </p>
          </div>
          <div className="rounded-xl bg-appBg border border-line p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Última Compra</p>
            <p className="text-sm font-bold text-wine mt-1.5">
              {estadisticas.ultimaCompra ? formatDate(estadisticas.ultimaCompra) : 'Sin compras'}
            </p>
          </div>
        </div>
      </div>

      {/* Direcciones */}
      <div className="card-boutique p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-wine flex items-center gap-2">
            <MapPin className="w-5 h-5 text-primary" /> Direcciones de Entrega
          </h2>
          <button type="button" onClick={() => setEditarAbierto(true)} className="text-xs font-bold text-primary hover:underline">
            Gestionar direcciones
          </button>
        </div>

        {(cliente.direcciones || []).length === 0 ? (
          <p className="text-sm text-muted">{cliente.direccion_completa}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cliente.direcciones.map((dir) => (
              <div
                key={dir.id_direccion}
                className={`rounded-xl border p-4 flex items-start justify-between gap-3 ${
                  dir.es_principal ? 'border-primary bg-peach-light/30' : 'border-line bg-appBg/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-wine">{dir.alias}</span>
                    {dir.es_principal && <Badge variante="primary">Principal</Badge>}
                  </div>
                  <p className="text-xs text-wine">
                    {[dir.calle, dir.zona ? `Zona ${dir.zona}` : null, dir.ciudad]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  {dir.referencia && <p className="text-xs text-muted">Ref: {dir.referencia}</p>}
                  {dir.latitud && dir.longitud && (
                    <a
                      href={`https://www.google.com/maps?q=${dir.latitud},${dir.longitud}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-[11px] font-bold text-primary hover:underline"
                    >
                      Ver en Google Maps →
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {!dir.es_principal && (
                    <button
                      type="button"
                      onClick={() => marcarPrincipal(dir.id_direccion)}
                      title="Marcar como principal"
                      className="p-1.5 rounded-lg border border-line bg-white text-warning hover:bg-warning-bg"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => eliminarDireccion(dir.id_direccion)}
                    title="Eliminar dirección"
                    className="p-1.5 rounded-lg border border-line bg-white text-danger hover:bg-danger-bg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Historial de compras de la clienta */}
      <div className="card-boutique overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-primary" />
          <h2 className="font-serif text-lg font-bold text-wine">Historial de Compras</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">Factura</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Prendas</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Estado</th>
                <th className="px-4 py-3 text-right">Ticket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(cliente.ventas || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted">
                    Esta clienta aún no tiene compras registradas.
                  </td>
                </tr>
              ) : (
                cliente.ventas.map((v) => (
                  <tr key={v.id_venta} className="hover:bg-peach-light/30">
                    <td className="px-4 py-3 font-mono font-bold text-wine">#{v.numero_factura}</td>
                    <td className="px-4 py-3 text-xs text-muted">{formatDate(v.fecha_venta, true)}</td>
                    <td className="px-4 py-3 text-xs text-wine">
                      {(v.detalles || []).length} línea(s)
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-primary">
                      {formatMoney(v.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variante={v.estado === 'anulada' ? 'danger' : 'success'}>
                        {v.estado === 'anulada' ? 'Anulada' : 'Completada'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setVentaTicket({ ...v, cliente })}
                        className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary"
                      >
                        <Receipt className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ClienteModal
        abierto={editarAbierto}
        onClose={() => setEditarAbierto(false)}
        clienteEditar={cliente}
        onGuardado={() => cargar()}
      />

      <TicketModal venta={ventaTicket} onClose={() => setVentaTicket(null)} />
    </div>
  );
}
