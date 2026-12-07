import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Bell,
  Boxes,
  Cake,
  Check,
  CheckCheck,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useNotificaciones } from '../../context/NotificacionesContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/formatters';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

const CONFIG_NIVEL = {
  danger: { icono: AlertOctagon, badge: 'danger', bg: 'bg-danger-bg text-danger border-danger/25' },
  warning: { icono: AlertTriangle, badge: 'warning', bg: 'bg-warning-bg text-warning border-warning/25' },
  success: { icono: ShoppingBag, badge: 'success', bg: 'bg-success-bg text-success border-success/25' },
  primary: { icono: Cake, badge: 'primary', bg: 'bg-peach-light text-primary border-primary/25' },
  info: { icono: Boxes, badge: 'neutral', bg: 'bg-appBg text-wine border-line' },
};

export default function NotificacionesPage() {
  const { esAdmin } = useAuth();
  const {
    notificaciones,
    resumen,
    cargando,
    noLeidasCount,
    cargarNotificaciones,
    marcarComoLeida,
    marcarTodasLeidas,
    marcarTodasNoLeidas,
  } = useNotificaciones();

  const [categoria, setCategoria] = useState('todas');
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);
  const [buscar, setBuscar] = useState('');

  const categoriasTabs = useMemo(() => {
    const base = [
      { id: 'todas', label: 'Todas' },
      { id: 'stock', label: 'Stock Crítico' },
      { id: 'ventas', label: 'Ventas' },
      { id: 'clientes', label: 'Cumpleaños' },
    ];
    if (esAdmin) {
      base.push({ id: 'compras', label: 'Compras' });
    }
    return base;
  }, [esAdmin]);

  const filtradas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return notificaciones.filter((n) => {
      if (categoria !== 'todas' && n.categoria !== categoria) return false;
      if (soloNoLeidas && n.leida) return false;
      if (q && !`${n.titulo} ${n.mensaje}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notificaciones, categoria, soloNoLeidas, buscar]);

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-wine">Centro de Notificaciones</h1>
          <p className="text-sm text-muted">
            Alertas de inventario, movimientos de caja y cumpleaños de clientas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={cargarNotificaciones}
            disabled={cargando}
            className="btn-outline-boutique bg-white"
          >
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          {noLeidasCount > 0 ? (
            <button type="button" onClick={marcarTodasLeidas} className="btn-boutique">
              <CheckCheck className="w-4 h-4" />
              Marcar todo leído ({noLeidasCount})
            </button>
          ) : (
            notificaciones.length > 0 && (
              <button
                type="button"
                onClick={marcarTodasNoLeidas}
                className="btn-outline-boutique bg-white"
              >
                <RotateCcw className="w-4 h-4" />
                Restaurar sin leer
              </button>
            )
          )}
        </div>
      </div>

      {/* Tarjetas resumen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Stock Agotado</p>
            <p className="text-2xl font-extrabold text-danger mt-0.5">{resumen.agotados}</p>
          </div>
          <AlertOctagon className="w-8 h-8 text-danger/70" />
        </div>
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Stock Bajo</p>
            <p className="text-2xl font-extrabold text-warning mt-0.5">{resumen.stockBajo}</p>
          </div>
          <AlertTriangle className="w-8 h-8 text-warning/70" />
        </div>
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Ventas Hoy</p>
            <p className="text-2xl font-extrabold text-success mt-0.5">{resumen.ventasHoy}</p>
          </div>
          <ShoppingBag className="w-8 h-8 text-success/70" />
        </div>
        <div className="card-boutique p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Cumpleaños (7 días)</p>
            <p className="text-2xl font-extrabold text-primary mt-0.5">{resumen.cumpleanos}</p>
          </div>
          <Cake className="w-8 h-8 text-primary/70" />
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="card-boutique p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {categoriasTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategoria(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  categoria === t.id
                    ? 'bg-grad-accent text-white shadow-xs'
                    : 'bg-appBg text-wine border border-line hover:bg-peach-light'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-wine cursor-pointer">
            <input
              type="checkbox"
              checked={soloNoLeidas}
              onChange={(e) => setSoloNoLeidas(e.target.checked)}
              className="h-4 w-4 accent-primary rounded"
            />
            Mostrar solo no leídas
          </label>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Filtrar notificaciones por prenda, clienta o factura..."
              className="input-boutique pl-10"
            />
          </div>
          {buscar && (
            <button
              type="button"
              onClick={() => setBuscar('')}
              className="inline-flex items-center gap-1 rounded-xl border border-line px-3.5 text-xs font-bold text-wine hover:bg-peach-light"
            >
              <X className="w-4 h-4" /> Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Lista de notificaciones */}
      <div className="card-boutique overflow-hidden">
        {filtradas.length === 0 ? (
          <EmptyState
            icono={Bell}
            titulo="Sin notificaciones para mostrar"
            descripcion="No hay alertas pendientes con los filtros seleccionados."
          />
        ) : (
          <div className="divide-y divide-line">
            {filtradas.map((notif) => {
              const conf = CONFIG_NIVEL[notif.nivel] || CONFIG_NIVEL.info;
              const Icono = notif.tipo === 'cumpleanos' ? Cake : conf.icono;

              return (
                <div
                  key={notif.id}
                  className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                    notif.leida ? 'bg-white opacity-75' : 'bg-peach-light/20'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${conf.bg}`}
                    >
                      <Icono className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-wine text-sm">{notif.titulo}</p>
                        {!notif.leida && <Badge variante="primary">Nueva</Badge>}
                        <Badge variante={conf.badge} className="capitalize">
                          {notif.categoria}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted mt-0.5">{notif.mensaje}</p>
                      <p className="text-xs text-muted/80 mt-1">{formatDate(notif.fecha, true)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {!notif.leida && (
                      <button
                        type="button"
                        onClick={() => marcarComoLeida(notif.id)}
                        title="Marcar como leída"
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-wine hover:bg-peach-light transition"
                      >
                        <Check className="w-3.5 h-3.5" /> Leída
                      </button>
                    )}

                    {notif.ruta && (
                      <Link
                        to={notif.ruta}
                        onClick={() => marcarComoLeida(notif.id)}
                        className="btn-outline-boutique py-1.5 px-3.5 text-xs bg-white"
                      >
                        {notif.accion_texto || 'Abrir'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
