import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  Power,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatMoney } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import ClienteModal from './ClienteModal';

export default function ClientesPage() {
  const toast = useToast();

  const [clientes, setClientes] = useState([]);
  const [meta, setMeta] = useState(null);
  const [metricas, setMetricas] = useState({
    totalClientes: 0,
    totalActivos: 0,
    totalVip: 0,
    totalWhatsapp: 0,
  });
  const [cargando, setCargando] = useState(true);

  const [buscar, setBuscar] = useState('');
  const [origen, setOrigen] = useState('');
  const [etiqueta, setEtiqueta] = useState('');
  const [estado, setEstado] = useState('');
  const [page, setPage] = useState(1);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [clienteEditar, setClienteEditar] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/clientes', {
        params: {
          buscar: buscar.trim() || undefined,
          origen: origen || undefined,
          etiqueta: etiqueta || undefined,
          estado: estado !== '' ? estado : undefined,
          page,
        },
      });
      setClientes(res.data.clientes.data || []);
      setMeta(res.data.clientes);
      if (res.data.metricas) setMetricas(res.data.metricas);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar la lista de clientas.'));
    } finally {
      setCargando(false);
    }
  }, [buscar, origen, etiqueta, estado, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const toggleEstado = async (c) => {
    try {
      const res = await api.patch(`/clientes/${c.id_cliente}/estado`);
      toast.exito(res.data.message);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-wine">Directorio de Clientas</h1>
          <p className="text-sm text-muted">Gestión de contactos, entregas en Bolivia e historial de compras.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setClienteEditar(null);
            setModalAbierto(true);
          }}
          className="btn-boutique"
        >
          <Plus className="w-4 h-4" /> Nueva Clienta
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Total Clientas</p>
            <p className="text-2xl font-extrabold text-wine mt-0.5">{metricas.totalClientes}</p>
          </div>
          <Users className="w-8 h-8 text-primary/70" />
        </div>
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Activas</p>
            <p className="text-2xl font-extrabold text-success mt-0.5">{metricas.totalActivos}</p>
          </div>
          <CheckCircle2 className="w-8 h-8 text-success/70" />
        </div>
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Etiqueta VIP</p>
            <p className="text-2xl font-extrabold text-primary mt-0.5">{metricas.totalVip}</p>
          </div>
          <Sparkles className="w-8 h-8 text-primary/70" />
        </div>
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Vía WhatsApp</p>
            <p className="text-2xl font-extrabold text-wine mt-0.5">{metricas.totalWhatsapp}</p>
          </div>
          <MessageCircle className="w-8 h-8 text-success/80" />
        </div>
      </div>

      {/* Filtros */}
      <div className="card-boutique p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={buscar}
            onChange={(e) => {
              setBuscar(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar nombre, teléfono, CI/NIT o dirección..."
            className="input-boutique pl-10"
          />
        </div>

        <select
          value={origen}
          onChange={(e) => {
            setOrigen(e.target.value);
            setPage(1);
          }}
          className="input-boutique"
        >
          <option value="">Todos los orígenes</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="instagram">Instagram</option>
          <option value="facebook">Facebook</option>
          <option value="tiktok">TikTok</option>
          <option value="tienda_fisica">Tienda Física</option>
        </select>

        <select
          value={etiqueta}
          onChange={(e) => {
            setEtiqueta(e.target.value);
            setPage(1);
          }}
          className="input-boutique"
        >
          <option value="">Todas las etiquetas</option>
          <option value="VIP">VIP</option>
          <option value="Frecuente">Frecuente</option>
          <option value="Mayorista">Mayorista</option>
          <option value="Nuevo">Nuevo</option>
        </select>

        <div className="flex gap-2">
          <select
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setPage(1);
            }}
            className="input-boutique flex-1"
          >
            <option value="">Todos los estados</option>
            <option value="1">Activas</option>
            <option value="0">Inactivas</option>
          </select>
          {(buscar || origen || etiqueta || estado !== '') && (
            <button
              type="button"
              onClick={() => {
                setBuscar('');
                setOrigen('');
                setEtiqueta('');
                setEstado('');
                setPage(1);
              }}
              className="p-2.5 rounded-xl border border-line text-wine hover:bg-peach-light"
              title="Limpiar"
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
                <th className="px-4 py-3.5">Clienta</th>
                <th className="px-4 py-3.5">Contacto</th>
                <th className="px-4 py-3.5">Origen / Etiquetas</th>
                <th className="px-4 py-3.5 text-center">Compras</th>
                <th className="px-4 py-3.5 text-right">Total Gastado</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted">
                    Cargando clientas...
                  </td>
                </tr>
              ) : clientes.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icono={Users} titulo="Sin clientas encontradas" />
                  </td>
                </tr>
              ) : (
                clientes.map((c) => (
                  <tr key={c.id_cliente} className="hover:bg-peach-light/30 transition">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/clientes/${c.id_cliente}`}
                        className="font-bold text-wine hover:text-primary hover:underline block"
                      >
                        {c.nombre_completo}
                      </Link>
                      <span className="text-xs text-muted">
                        {c.ci_nit ? `CI/NIT: ${c.ci_nit}` : c.direccion_completa}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-wine">{c.telefono}</span>
                        {c.whatsapp_url && (
                          <a
                            href={c.whatsapp_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Escribir por WhatsApp"
                            className="p-1 rounded-full bg-success-bg text-success hover:bg-success hover:text-white transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      {c.email && <p className="text-xs text-muted">{c.email}</p>}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        <Badge variante="neutral">{c.origen || 'tienda'}</Badge>
                        {(c.etiquetas || []).map((etq) => (
                          <Badge key={etq} variante="primary">
                            {etq}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-wine">
                      {c.total_compras ?? 0}
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                      {formatMoney(c.monto_total_gastado)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variante={c.estado ? 'success' : 'danger'}>
                        {c.estado ? 'Activa' : 'Inactiva'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/clientes/${c.id_cliente}`}
                          title="Ver ficha completa"
                          className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setClienteEditar(c);
                            setModalAbierto(true);
                          }}
                          title="Editar"
                          className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEstado(c)}
                          title={c.estado ? 'Desactivar' : 'Activar'}
                          className={`p-2 rounded-lg border border-line transition ${
                            c.estado ? 'text-warning hover:bg-warning-bg' : 'text-success hover:bg-success-bg'
                          }`}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <ClienteModal
        abierto={modalAbierto}
        onClose={() => setModalAbierto(false)}
        clienteEditar={clienteEditar}
        onGuardado={() => cargar()}
      />
    </div>
  );
}
