import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Boxes,
  ChevronDown,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificacionesBell from '../components/NotificacionesBell';

const SIDEBAR_STORAGE_KEY = 'bg-sidebar';

function SidebarAcordeon({
  id,
  titulo,
  icono: IconoPadre,
  abierto,
  activo,
  colapsadoDesktop,
  flotanteAbierto,
  onToggle,
  onAbrirFlotante,
  onProgramarCierreFlotante,
  onCancelarCierreFlotante,
  onCerrarFlotante,
  onNavegar,
  items,
}) {
  const triggerRef = useRef(null);
  const panelId = `sidebar-grupo-${id}`;
  const popoverId = `sidebar-popover-${id}`;

  const claseContenedor = `w-[calc(100%-1.5rem)] flex items-center justify-between mx-3 my-1 rounded-xl text-[15px] font-semibold transition-all duration-200 border-l-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
    activo
      ? colapsadoDesktop
        ? 'lg:bg-grad-accent lg:text-white lg:border-primary lg:shadow-md bg-white/65 text-wine border-primary'
        : 'bg-white/65 text-wine border-primary'
      : 'text-wine border-transparent hover:bg-white/50 hover:border-primary'
  } ${colapsadoDesktop ? 'lg:w-[calc(100%-1.25rem)] lg:justify-center lg:mx-2.5' : ''}`;

  const abrirDesdeTrigger = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    onAbrirFlotante?.({ id, titulo, items, rect });
  };

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        if (colapsadoDesktop && window.innerWidth >= 1024) {
          onCancelarCierreFlotante?.();
          abrirDesdeTrigger();
        }
      }}
      onMouseLeave={() => {
        if (colapsadoDesktop && window.innerWidth >= 1024) {
          onProgramarCierreFlotante?.();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (colapsadoDesktop && window.innerWidth >= 1024) {
            if (flotanteAbierto) {
              onCerrarFlotante?.();
            } else {
              abrirDesdeTrigger();
            }
          } else {
            onToggle?.();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && flotanteAbierto) {
            e.preventDefault();
            onCerrarFlotante?.();
          }
        }}
        aria-expanded={colapsadoDesktop ? flotanteAbierto : abierto}
        aria-controls={colapsadoDesktop ? popoverId : panelId}
        aria-haspopup={colapsadoDesktop ? 'menu' : undefined}
        title={titulo}
        className={`${claseContenedor} gap-3 px-3.5 py-2.5 ${colapsadoDesktop ? 'lg:px-0' : ''}`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <IconoPadre size={20} className="shrink-0" />
          <span className={colapsadoDesktop ? 'lg:hidden truncate' : 'truncate'}>{titulo}</span>
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 transition-transform duration-200 ${abierto ? 'rotate-180' : ''} ${
            colapsadoDesktop ? 'lg:hidden' : ''
          }`}
        />
      </button>

      <div
        id={panelId}
        className={`${colapsadoDesktop ? 'lg:hidden ' : ''}grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          abierto ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
          <div className="overflow-hidden">
            <div className="ml-6 mr-3 pl-2.5 border-l-2 border-primary-soft/50 space-y-1 my-1">
              {items.map((item) => {
                const IconoHijo = item.icono;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    tabIndex={abierto ? 0 : -1}
                    title={item.title || item.label}
                    onClick={onNavegar}
                    className={({ isActive }) => {
                      const marcado = item.activo !== undefined ? item.activo : isActive;
                      return `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                        marcado ? 'bg-grad-accent text-white shadow-sm' : 'text-wine hover:bg-white/55'
                      }`;
                    }}
                  >
                    <IconoHijo size={17} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
    </div>
  );
}

export default function MainLayout() {
  const { usuario, esAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const estaEnNuevaVenta = location.pathname.startsWith('/ventas/pos');
  const estaEnHistorialVentas = location.pathname === '/ventas';
  const estaEnArqueo = location.pathname.startsWith('/pagos');
  const estaEnVenta = estaEnNuevaVenta || estaEnHistorialVentas || estaEnArqueo;

  const estaEnInventario =
    location.pathname.startsWith('/inventario') ||
    location.pathname.startsWith('/productos/inventario');
  const estaEnCatalogo =
    location.pathname.startsWith('/productos') && !estaEnInventario;
  const estaEnCategorias = location.pathname.startsWith('/categorias');
  const estaEnCatalogoGrupo = estaEnCatalogo || estaEnCategorias || estaEnInventario;

  const estaEnCompras =
    location.pathname.startsWith('/proveedores/compras') ||
    location.pathname.startsWith('/compras');
  const estaEnProveedoresDirecto =
    location.pathname.startsWith('/proveedores') && !estaEnCompras;
  const estaEnAbastecimiento = estaEnProveedoresDirecto || estaEnCompras;

  const grupoActivoId = estaEnVenta
    ? 'venta'
    : estaEnCatalogoGrupo
      ? 'catalogo'
      : estaEnAbastecimiento
        ? 'abastecimiento'
        : null;

  useEffect(() => {
    const p = location.pathname;
    let tituloSeccion = 'Boutique & Gestión';
    if (p.startsWith('/ventas/pos')) tituloSeccion = 'Nueva Venta';
    else if (p === '/ventas') tituloSeccion = 'Historial de Pedidos';
    else if (p.startsWith('/dashboard')) tituloSeccion = 'Panel Principal';
    else if (p.startsWith('/clientes')) tituloSeccion = 'Clientes';
    else if (p.startsWith('/productos/inventario') || p.startsWith('/inventario')) tituloSeccion = 'Inventario';
    else if (p.startsWith('/productos')) tituloSeccion = 'Productos';
    else if (p.startsWith('/pagos')) tituloSeccion = 'Arqueo Diario';
    else if (p.startsWith('/categorias')) tituloSeccion = 'Categorías';
    else if (p.startsWith('/proveedores/compras') || p.startsWith('/compras')) tituloSeccion = 'Compras';
    else if (p.startsWith('/proveedores')) tituloSeccion = 'Proveedores';
    else if (p.startsWith('/usuarios')) tituloSeccion = 'Usuarios y Roles';
    else if (p.startsWith('/notificaciones')) tituloSeccion = 'Notificaciones';
    document.title = `Bella Girls — ${tituloSeccion}`;
  }, [location.pathname]);

  const [colapsadoDesktop, setColapsadoDesktop] = useState(() => {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed';
  });
  const [abiertoMovil, setAbiertoMovil] = useState(false);
  const [grupoManualAbierto, setGrupoManualAbierto] = useState(null);
  const [activoColapsado, setActivoColapsado] = useState(false);
  const [menuFlotante, setMenuFlotante] = useState(null);
  const cierreFlotanteTimer = useRef(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    setGrupoManualAbierto(null);
    setActivoColapsado(false);
    setMenuFlotante(null);
  }, [location.pathname]);

  useEffect(() => {
    const manejarEscape = (e) => {
      if (e.key === 'Escape') {
        setMenuFlotante(null);
      }
    };
    const manejarClickFuera = (e) => {
      if (menuFlotante && !e.target.closest('[data-sidebar-flotante]') && !e.target.closest('aside')) {
        setMenuFlotante(null);
      }
    };
    window.addEventListener('keydown', manejarEscape);
    window.addEventListener('pointerdown', manejarClickFuera);
    return () => {
      window.removeEventListener('keydown', manejarEscape);
      window.removeEventListener('pointerdown', manejarClickFuera);
    };
  }, [menuFlotante]);

  useEffect(() => {
    return () => {
      if (cierreFlotanteTimer.current) {
        clearTimeout(cierreFlotanteTimer.current);
      }
    };
  }, []);

  const cancelarCierreFlotante = () => {
    if (cierreFlotanteTimer.current) {
      clearTimeout(cierreFlotanteTimer.current);
      cierreFlotanteTimer.current = null;
    }
  };

  const programarCierreFlotante = () => {
    cancelarCierreFlotante();
    cierreFlotanteTimer.current = setTimeout(() => {
      setMenuFlotante(null);
    }, 150);
  };

  const toggleGrupo = (id) => {
    if (id === grupoActivoId) {
      setActivoColapsado((prev) => !prev);
      setGrupoManualAbierto(null);
    } else {
      setGrupoManualAbierto((prev) => (prev === id ? null : id));
    }
  };

  const gruposMenu = useMemo(() => {
    const definicion = [
      {
        id: 'venta',
        titulo: 'Venta',
        icono: ShoppingBag,
        activo: estaEnVenta,
        items: [
          {
            to: '/ventas/pos',
            label: 'Nueva Venta',
            title: 'Nueva Venta',
            icono: Store,
            activo: estaEnNuevaVenta,
            permitido: true,
          },
          {
            to: '/ventas',
            end: true,
            label: 'Historial de Pedidos',
            title: 'Historial de Pedidos',
            icono: Tag,
            activo: estaEnHistorialVentas,
            permitido: true,
          },
          {
            to: '/pagos',
            label: 'Arqueo Diario',
            title: 'Arqueo Diario',
            icono: CreditCard,
            activo: estaEnArqueo,
            permitido: esAdmin,
          },
        ],
      },
      {
        id: 'catalogo',
        titulo: 'Catálogo',
        icono: Box,
        activo: estaEnCatalogoGrupo,
        items: [
          {
            to: '/productos',
            label: 'Productos',
            title: 'Productos',
            icono: Shirt,
            activo: estaEnCatalogo,
            permitido: true,
          },
          {
            to: '/categorias',
            label: 'Categorías',
            title: 'Categorías',
            icono: FolderTree,
            activo: estaEnCategorias,
            permitido: esAdmin,
          },
          {
            to: '/productos/inventario',
            label: 'Inventario',
            title: 'Inventario',
            icono: Boxes,
            activo: estaEnInventario,
            permitido: esAdmin,
          },
        ],
      },
      {
        id: 'abastecimiento',
        titulo: 'Abastecimiento',
        icono: Truck,
        activo: estaEnAbastecimiento,
        items: [
          {
            to: '/proveedores',
            label: 'Proveedores',
            title: 'Proveedores',
            icono: Truck,
            activo: estaEnProveedoresDirecto,
            permitido: esAdmin,
          },
          {
            to: '/proveedores/compras',
            label: 'Compras',
            title: 'Compras',
            icono: ShoppingCart,
            activo: estaEnCompras,
            permitido: esAdmin,
          },
        ],
      },
    ];

    return definicion
      .map((grupo) => ({
        ...grupo,
        items: grupo.items.filter((item) => item.permitido),
      }))
      .filter((grupo) => grupo.items.length > 0);
  }, [
    esAdmin,
    estaEnVenta,
    estaEnNuevaVenta,
    estaEnHistorialVentas,
    estaEnArqueo,
    estaEnCatalogoGrupo,
    estaEnCatalogo,
    estaEnCategorias,
    estaEnInventario,
    estaEnAbastecimiento,
    estaEnProveedoresDirecto,
    estaEnCompras,
  ]);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, colapsadoDesktop ? 'collapsed' : 'expanded');
  }, [colapsadoDesktop]);

  const toggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setColapsadoDesktop((prev) => !prev);
    } else {
      setAbiertoMovil((prev) => !prev);
    }
  };

  const manejarLogout = async (cambiarCuenta = false) => {
    const mensaje = await logout({ cambiarCuenta });
    navigate('/login', { state: { info: mensaje } });
  };

  const manejarBusqueda = (e) => {
    e.preventDefault();
    if (!busqueda.trim()) return;
    navigate(`/productos?buscar=${encodeURIComponent(busqueda.trim())}`);
  };

  const fechaHoy = new Intl.DateTimeFormat('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const enlaceClase = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 mx-3 my-1 rounded-xl text-[15px] font-semibold transition-all duration-200 border-l-[3px] ${isActive
      ? 'bg-grad-accent text-white border-primary shadow-md'
      : 'text-wine border-transparent hover:bg-white/50 hover:border-primary'
    } ${colapsadoDesktop ? 'lg:justify-center lg:px-0 lg:mx-2.5' : ''}`;

  return (
    <div className="min-h-screen bg-appBg text-wine">
      {/* Overlay móvil */}
      {abiertoMovil && (
        <div
          className="fixed inset-0 z-40 bg-wine/40 backdrop-blur-sm lg:hidden"
          onClick={() => setAbiertoMovil(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed top-0 left-0 z-50 h-screen bg-grad-base border-r border-primary-soft/35 flex flex-col shadow-xl transition-all duration-300 print:hidden ${abiertoMovil ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } ${colapsadoDesktop ? 'w-[270px] lg:w-[74px]' : 'w-[270px]'}`}
      >
        {/* Marca */}
        <div className="px-4 py-3 border-b border-primary-soft/30 flex items-center justify-between gap-2">
          <div className={`flex items-center gap-2.5 min-w-0 ${colapsadoDesktop ? 'lg:justify-center lg:w-full' : ''}`}>
            <img
              src="/images/logo-bella-girls.png"
              alt="Logo Bella Girls"
              className="w-10 h-10 rounded-full object-contain bg-white shadow ring-1 ring-peach shrink-0"
            />
            {!colapsadoDesktop && (
              <h5 className="font-serif font-bold text-[17.5px] tracking-wide text-wine truncate">
                BELLA GIRLS
              </h5>
            )}
          </div>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Mostrar u ocultar menú"
            className={`w-10 h-10 rounded-xl bg-white/40 border border-peach flex items-center justify-center text-primary hover:bg-white/65 transition ${colapsadoDesktop ? 'lg:hidden' : ''
              }`}
          >
            {abiertoMovil ? <X size={20} className="lg:hidden" /> : <Menu size={20} />}
          </button>
        </div>

        {/* Navegación */}
        <nav className="flex-1 overflow-y-auto py-3">
          <div className={`px-4 pt-2 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-hover ${colapsadoDesktop ? 'lg:hidden' : ''}`}>
            Módulos Principales
          </div>

          <NavLink to="/dashboard" title="Panel Principal" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <LayoutDashboard size={20} className="shrink-0" />
            <span className={colapsadoDesktop ? 'lg:hidden' : ''}>Panel Principal</span>
          </NavLink>

          <NavLink to="/clientes" title="Clientes" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <Users size={20} className="shrink-0" />
            <span className={colapsadoDesktop ? 'lg:hidden' : ''}>Clientes</span>
          </NavLink>

          {gruposMenu.map((grupo) => {
            const abierto =
              (grupoActivoId === grupo.id && !activoColapsado) || grupoManualAbierto === grupo.id;
            const flotanteAbierto = Boolean(menuFlotante && menuFlotante.id === grupo.id);
            return (
              <SidebarAcordeon
                key={grupo.id}
                id={grupo.id}
                titulo={grupo.titulo}
                icono={grupo.icono}
                abierto={abierto}
                activo={grupo.activo}
                colapsadoDesktop={colapsadoDesktop}
                flotanteAbierto={flotanteAbierto}
                onToggle={() => toggleGrupo(grupo.id)}
                onAbrirFlotante={(info) => setMenuFlotante(info)}
                onProgramarCierreFlotante={programarCierreFlotante}
                onCancelarCierreFlotante={cancelarCierreFlotante}
                onCerrarFlotante={() => setMenuFlotante(null)}
                onNavegar={() => {
                  setAbiertoMovil(false);
                  setMenuFlotante(null);
                }}
                items={grupo.items}
              />
            );
          })}

          {esAdmin && (
            <>
              <div className={`px-4 pt-4 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-hover ${colapsadoDesktop ? 'lg:hidden' : ''}`}>
                Administración
              </div>

              <NavLink to="/usuarios" title="Usuarios y Roles" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
                <UserCog size={20} className="shrink-0" />
                <span className={colapsadoDesktop ? 'lg:hidden' : ''}>Usuarios y Roles</span>
              </NavLink>
            </>
          )}
        </nav>

        {/* Footer Usuario */}
        <div className="p-3.5 border-t border-primary-soft/30 bg-white/65">
          <div className={`flex items-center gap-2.5 ${colapsadoDesktop ? 'lg:justify-center' : 'mb-2.5'}`}>
            <div className="w-10 h-10 rounded-full bg-grad-accent text-white font-extrabold flex items-center justify-center shrink-0 shadow">
              {(usuario?.nombre?.[0] || 'B').toUpperCase()}
            </div>
            {!colapsadoDesktop && (
              <div className="min-w-0">
                <div className="font-bold text-sm text-wine truncate">
                  {usuario?.nombre_completo || usuario?.nombre}
                </div>
                <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary capitalize">
                  {usuario?.rol}
                </span>
              </div>
            )}
          </div>

          {colapsadoDesktop ? (
            <div className="mt-2.5 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => manejarLogout(true)}
                title="Cambiar de cuenta"
                aria-label="Cambiar de cuenta"
                className="w-10 h-10 rounded-xl bg-white/80 border border-line text-wine flex items-center justify-center hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition"
              >
                <RefreshCw size={16} />
              </button>
              <button
                type="button"
                onClick={() => manejarLogout(false)}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="w-10 h-10 rounded-xl bg-white/80 border border-line text-wine flex items-center justify-center hover:bg-danger-bg hover:text-danger hover:border-danger/40 transition"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">

              <button
                type="button"
                onClick={() => manejarLogout(false)}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="w-full h-9 rounded-xl bg-white/80 border border-line text-wine font-semibold text-sm flex items-center justify-center gap-2 hover:bg-danger-bg hover:text-danger hover:border-danger/40 transition"
              >
                <LogOut size={15} />
                <span>Cerrar sesión</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Menú flotante para grupos cuando el sidebar está colapsado en desktop */}
      {colapsadoDesktop && menuFlotante && (
        <div
          id={`sidebar-popover-${menuFlotante.id}`}
          data-sidebar-flotante="true"
          role="menu"
          aria-label={menuFlotante.titulo}
          onMouseEnter={cancelarCierreFlotante}
          onMouseLeave={programarCierreFlotante}
          style={{
            top: `${Math.min(
              Math.max(12, menuFlotante.rect.top),
              Math.max(12, window.innerHeight - (menuFlotante.items.length * 42 + 64))
            )}px`,
            left: `${menuFlotante.rect.right + 8}px`,
          }}
          className="hidden lg:block fixed z-[60] min-w-[215px] rounded-2xl border border-primary-soft/50 bg-white/95 backdrop-blur-md p-2 shadow-xl print:hidden"
        >
          <div className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-primary-hover border-b border-line mb-1">
            {menuFlotante.titulo}
          </div>
          <div className="space-y-1">
            {menuFlotante.items.map((item) => {
              const IconoHijo = item.icono;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  role="menuitem"
                  onClick={() => {
                    setMenuFlotante(null);
                    setAbiertoMovil(false);
                  }}
                  className={({ isActive }) => {
                    const marcado = item.activo !== undefined ? item.activo : isActive;
                    return `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                      marcado
                        ? 'bg-grad-accent text-white shadow-sm'
                        : 'text-wine hover:bg-peach-light/70 hover:text-primary'
                    }`;
                  }}
                >
                  <IconoHijo size={16} className="shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      )}

      {/* CONTENEDOR PRINCIPAL */}
      <div className={`min-h-screen flex flex-col transition-all duration-300 ${colapsadoDesktop ? 'lg:ml-[74px]' : 'lg:ml-[270px]'}`}>
        {/* TOP NAVBAR */}
        <header className="sticky top-0 z-30 h-[56px] bg-white border-b border-peach px-4 md:px-6 flex items-center justify-between shadow-sm print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Mostrar menú lateral"
              className={`w-10 h-10 rounded-xl bg-primary-soft/15 border border-peach flex items-center justify-center text-primary hover:bg-primary-soft/25 transition ${colapsadoDesktop ? 'inline-flex' : 'inline-flex lg:hidden'
                }`}
            >
              <Menu size={20} />
            </button>

            <div>
              <div className="text-[15px] font-bold text-wine leading-tight">
                ¡Bienvenida/o, {usuario?.nombre}! 🌸
              </div>
              <div className="hidden sm:block text-xs text-muted capitalize">{fechaHoy}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <form onSubmit={manejarBusqueda} className="relative hidden md:block w-72">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar prendas, clientes o pedidos..."
                className="w-full h-9 pl-9 pr-4 rounded-full bg-appBg border border-peach text-sm text-wine placeholder:text-muted focus:outline-none focus:border-primary"
              />
            </form>

            <NotificacionesBell />
          </div>
        </header>

        {/* CONTENIDO */}
        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
