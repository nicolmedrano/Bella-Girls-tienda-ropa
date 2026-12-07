import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  Boxes,
  Cake,
  CheckCheck,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { useNotificaciones } from '../context/NotificacionesContext';
import { formatDate } from '../utils/formatters';

const ICONOS_POR_TIPO = {
  stock_agotado: { icono: AlertOctagon, clase: 'bg-danger-bg text-danger border-danger/20' },
  stock_bajo: { icono: AlertTriangle, clase: 'bg-warning-bg text-warning border-warning/20' },
  venta_completada: { icono: ShoppingBag, clase: 'bg-success-bg text-success border-success/20' },
  venta_anulada: { icono: ShoppingBag, clase: 'bg-danger-bg text-danger border-danger/20' },
  cumpleanos: { icono: Cake, clase: 'bg-peach-light text-primary border-primary/20' },
  compra: { icono: Boxes, clase: 'bg-peach-light text-wine border-line' },
};

const FILTROS_RAPIDOS = [
  { id: 'todas', label: 'Todas' },
  { id: 'stock', label: 'Stock' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'clientes', label: 'Clientas' },
];

export default function NotificacionesBell() {
  const navigate = useNavigate();
  const {
    notificaciones,
    noLeidasCount,
    cargando,
    cargarNotificaciones,
    marcarComoLeida,
    marcarTodasLeidas,
  } = useNotificaciones();

  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('todas');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!abierto) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAbierto(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setAbierto(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [abierto]);

  const visibles = useMemo(() => {
    const base =
      filtro === 'todas'
        ? notificaciones
        : notificaciones.filter((n) => n.categoria === filtro);
    return base.slice(0, 8);
  }, [notificaciones, filtro]);

  const abrirDestino = (notif) => {
    marcarComoLeida(notif.id);
    setAbierto(false);
    if (notif.ruta) {
      navigate(notif.ruta);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !abierto;
          setAbierto(next);
          if (next) cargarNotificaciones();
        }}
        title="Notificaciones y alertas"
        aria-label="Abrir notificaciones"
        aria-expanded={abierto}
        className={`relative w-10 h-10 rounded-full border flex items-center justify-center transition ${
          abierto
            ? 'bg-grad-accent text-white border-transparent shadow-md'
            : 'bg-appBg border-peach text-wine hover:text-primary hover:border-primary/40'
        }`}
      >
        <Bell size={18} />
        {noLeidasCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-primary text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white shadow-xs">
            {noLeidasCount > 99 ? '99+' : noLeidasCount}
          </span>
        )}
      </button>

      {abierto && (
        <div className="absolute right-0 mt-2.5 w-[340px] sm:w-[390px] rounded-2xl border border-line bg-white shadow-2xl overflow-hidden z-50">
          {/* Header popover */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#FAD9E6] via-[#FCE5EE] to-[#FFE7D4] border-b border-line flex items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base font-bold text-wine leading-tight">
                Notificaciones
              </h3>
              <p className="text-[11px] text-wine/80">
                {noLeidasCount > 0
                  ? `${noLeidasCount} sin leer`
                  : 'Todo al día en tu boutique'}
              </p>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={cargarNotificaciones}
                title="Actualizar notificaciones"
                className="p-1.5 rounded-lg bg-white/70 text-wine hover:bg-white transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`} />
              </button>
              {noLeidasCount > 0 && (
                <button
                  type="button"
                  onClick={marcarTodasLeidas}
                  title="Marcar todas como leídas"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-white transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Leer todo
                </button>
              )}
            </div>
          </div>

          {/* Filtros rápidos */}
          <div className="px-3 py-2 border-b border-line bg-appBg/60 flex items-center gap-1.5">
            {FILTROS_RAPIDOS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFiltro(tab.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  filtro === tab.id
                    ? 'bg-grad-accent text-white shadow-xs'
                    : 'bg-white border border-line text-wine hover:bg-peach-light'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Lista */}
          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {visibles.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-muted">
                No hay notificaciones en esta categoría.
              </div>
            ) : (
              visibles.map((notif) => {
                const conf = ICONOS_POR_TIPO[notif.tipo] || ICONOS_POR_TIPO.compra;
                const Icono = conf.icono;
                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => abrirDestino(notif)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-peach-light/40 transition ${
                      notif.leida ? 'opacity-70 bg-white' : 'bg-peach-light/15'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${conf.clase}`}
                    >
                      <Icono className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-wine truncate">{notif.titulo}</p>
                        {!notif.leida && (
                          <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted line-clamp-2 mt-0.5 leading-snug">
                        {notif.mensaje}
                      </p>
                      <p className="text-[10px] text-muted/80 mt-1">
                        {formatDate(notif.fecha, true)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-appBg border-t border-line flex items-center justify-between">
            <span className="text-[11px] text-muted">
              Total registradas: <strong className="text-wine">{notificaciones.length}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                navigate('/notificaciones');
              }}
              className="text-xs font-bold text-primary hover:underline"
            >
              Ver todas →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
