import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificacionesProvider } from './context/NotificacionesContext';
import { ToastProvider } from './components/ui/ToastContext';
import MainLayout from './layouts/MainLayout';
import LoginPage from './modules/auth/LoginPage';
import DashboardPage from './modules/dashboard/DashboardPage';
import NotificacionesPage from './modules/notificaciones/NotificacionesPage';
import CategoriasPage from './modules/categorias/CategoriasPage';
import ProductosCatalogoPage from './modules/productos/ProductosCatalogoPage';
import ProductosTablaPage from './modules/productos/ProductosTablaPage';
import ProductoFormPage from './modules/productos/ProductoFormPage';
import ProductoDetallePage from './modules/productos/ProductoDetallePage';
import ClientesPage from './modules/clientes/ClientesPage';
import ClienteDetallePage from './modules/clientes/ClienteDetallePage';
import PosPage from './modules/ventas/PosPage';
import VentasHistorialPage from './modules/ventas/VentasHistorialPage';
import ComprasPage from './modules/compras/ComprasPage';
import CompraFormPage from './modules/compras/CompraFormPage';
import InventarioPage from './modules/inventario/InventarioPage';
import ProveedoresPage from './modules/proveedores/ProveedoresPage';
import PagosArqueoPage from './modules/pagos/PagosArqueoPage';
import UsuariosPage from './modules/usuarios/UsuariosPage';

function RutaProtegida({ children, soloAdmin = false }) {
  const { estaAutenticado, esAdmin, cargando } = useAuth();

  if (cargando) {
    return (
      <div className="min-h-screen bg-appBg flex items-center justify-center text-wine font-semibold">
        Cargando sesión...
      </div>
    );
  }

  if (!estaAutenticado) {
    return <Navigate to="/login" replace />;
  }

  if (soloAdmin && !esAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function RutaPublica({ children }) {
  const { estaAutenticado, cargando } = useAuth();

  if (cargando) return null;
  if (estaAutenticado) return <Navigate to="/dashboard" replace />;

  return children;
}

function RedirigirRuta({ destino }) {
  const location = useLocation();
  return <Navigate to={`${destino}${location.search || ''}`} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <NotificacionesProvider>
          <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <RutaPublica>
                  <LoginPage />
                </RutaPublica>
              }
            />

            <Route
              path="/"
              element={
                <RutaProtegida>
                  <MainLayout />
                </RutaProtegida>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="notificaciones" element={<NotificacionesPage />} />

              {/* Clientas */}
              <Route path="clientes" element={<ClientesPage />} />
              <Route path="clientes/:id" element={<ClienteDetallePage />} />

              {/* Ventas y Nueva Venta */}
              <Route path="ventas/pos" element={<PosPage />} />
              <Route path="ventas" element={<VentasHistorialPage />} />

              {/* Productos e Inventario */}
              <Route path="productos" element={<ProductosCatalogoPage />} />
              <Route path="productos/tabla" element={<ProductosTablaPage />} />
              <Route path="productos/nuevo" element={<ProductoFormPage />} />
              <Route path="productos/inventario" element={<InventarioPage />} />
              <Route path="productos/:id" element={<ProductoDetallePage />} />
              <Route path="productos/:id/editar" element={<ProductoFormPage />} />

              {/* Redirección desde rutas viejas de Inventario */}
              <Route path="inventario" element={<RedirigirRuta destino="/productos/inventario" />} />
              <Route path="inventario/*" element={<RedirigirRuta destino="/productos/inventario" />} />

              {/* Arqueo Diario de Caja (Vendedor ve su caja, Admin ve todas) */}
              <Route path="pagos" element={<PagosArqueoPage />} />

              {/* Módulos de Administrador */}
              <Route
                path="categorias"
                element={
                  <RutaProtegida soloAdmin>
                    <CategoriasPage />
                  </RutaProtegida>
                }
              />
              <Route
                path="proveedores"
                element={
                  <RutaProtegida soloAdmin>
                    <ProveedoresPage />
                  </RutaProtegida>
                }
              />
              <Route
                path="proveedores/compras"
                element={
                  <RutaProtegida soloAdmin>
                    <ComprasPage />
                  </RutaProtegida>
                }
              />
              <Route
                path="proveedores/compras/nueva"
                element={
                  <RutaProtegida soloAdmin>
                    <CompraFormPage />
                  </RutaProtegida>
                }
              />

              {/* Redirección desde rutas viejas de Compras */}
              <Route path="compras" element={<RedirigirRuta destino="/proveedores/compras" />} />
              <Route path="compras/nueva" element={<RedirigirRuta destino="/proveedores/compras/nueva" />} />
              <Route path="compras/*" element={<RedirigirRuta destino="/proveedores/compras" />} />
              <Route
                path="usuarios"
                element={
                  <RutaProtegida soloAdmin>
                    <UsuariosPage />
                  </RutaProtegida>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          </BrowserRouter>
        </NotificacionesProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
