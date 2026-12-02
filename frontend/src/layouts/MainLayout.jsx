import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Box,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const SIDEBAR_STORAGE_KEY = 'bg-sidebar';

export default function MainLayout() {
  const { usuario, esAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const [colapsadoDesktop, setColapsadoDesktop] = useState(() => {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'collapsed';
  });
  const [abiertoMovil, setAbiertoMovil] = useState(false);
  const [busqueda, setBusqueda] = useState('');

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
    `flex items-center gap-3 px-3.5 py-2.5 mx-3 my-1 rounded-xl text-[15px] font-semibold transition-all duration-200 border-l-[3px] ${
      isActive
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
        className={`fixed top-0 left-0 z-50 h-screen bg-grad-base border-r border-primary-soft/35 flex flex-col shadow-xl transition-all duration-300 print:hidden ${
          abiertoMovil ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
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
            className={`w-10 h-10 rounded-xl bg-white/40 border border-peach flex items-center justify-center text-primary hover:bg-white/65 transition ${
              colapsadoDesktop ? 'lg:hidden' : ''
            }`}
          >
            {abiertoMovil ? <X size={20} className="lg:hidden" /> : <Menu size={20} />}
          </button>
        </div>

        {/* Navegación */}
        <nav className="flex-1 overflow-y-auto py-3">
          {!colapsadoDesktop && (
            <div className="px-4 pt-2 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-hover">
              Módulos Principales
            </div>
          )}

          <NavLink to="/dashboard" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <LayoutDashboard size={20} className="shrink-0" />
            {!colapsadoDesktop && <span>Panel Principal</span>}
          </NavLink>

          <NavLink to="/clientes" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <Users size={20} className="shrink-0" />
            {!colapsadoDesktop && <span>Clientes</span>}
          </NavLink>

          <NavLink to="/ventas/pos" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <ShoppingBag size={20} className="shrink-0" />
            {!colapsadoDesktop && <span>Venta (POS)</span>}
          </NavLink>

          <NavLink to="/ventas" end className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <Tag size={20} className="shrink-0" />
            {!colapsadoDesktop && <span>Historial de Pedidos</span>}
          </NavLink>

          <NavLink to="/productos" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
            <Box size={20} className="shrink-0" />
            {!colapsadoDesktop && <span>Productos</span>}
          </NavLink>

          {esAdmin && (
            <>
              {!colapsadoDesktop && (
                <div className="px-4 pt-4 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-hover">
                  Operaciones Auxiliares
                </div>
              )}

              <NavLink to="/categorias" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
                <FolderTree size={20} className="shrink-0" />
                {!colapsadoDesktop && <span>Categorías</span>}
              </NavLink>

              <NavLink to="/compras" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
                <ShoppingCart size={20} className="shrink-0" />
                {!colapsadoDesktop && <span>Inventario y Compras</span>}
              </NavLink>

              <NavLink to="/proveedores" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
                <Truck size={20} className="shrink-0" />
                {!colapsadoDesktop && <span>Proveedores</span>}
              </NavLink>

              <NavLink to="/pagos" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
                <CreditCard size={20} className="shrink-0" />
                {!colapsadoDesktop && <span>Arqueo de Pagos</span>}
              </NavLink>

              <NavLink to="/usuarios" className={enlaceClase} onClick={() => setAbiertoMovil(false)}>
                <UserCog size={20} className="shrink-0" />
                {!colapsadoDesktop && <span>Usuarios y Roles</span>}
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
                onClick={() => manejarLogout(true)}
                title="Cambiar de cuenta"
                aria-label="Cambiar de cuenta"
                className="w-full h-9 rounded-xl bg-white/80 border border-line text-wine font-semibold text-sm flex items-center justify-center gap-2 hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition"
              >
                <RefreshCw size={15} />
                <span>Cambiar de cuenta</span>
              </button>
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

      {/* CONTENEDOR PRINCIPAL */}
      <div className={`min-h-screen flex flex-col transition-all duration-300 ${colapsadoDesktop ? 'lg:ml-[74px]' : 'lg:ml-[270px]'}`}>
        {/* TOP NAVBAR */}
        <header className="sticky top-0 z-30 h-[56px] bg-white border-b border-peach px-4 md:px-6 flex items-center justify-between shadow-sm print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Mostrar menú lateral"
              className={`w-10 h-10 rounded-xl bg-primary-soft/15 border border-peach flex items-center justify-center text-primary hover:bg-primary-soft/25 transition ${
                colapsadoDesktop ? 'inline-flex' : 'inline-flex lg:hidden'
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

            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              title="Alertas de Inventario"
              className="relative w-10 h-10 rounded-full bg-appBg border border-peach flex items-center justify-center text-wine hover:text-primary transition"
            >
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-primary border-2 border-white" />
            </button>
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
