import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  DollarSign,
  Plus,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatMoney } from '../../utils/formatters';
import Badge from '../../components/ui/Badge';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

export default function DashboardPage() {
  const { esAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    setCargando(true);
    api
      .get('/dashboard')
      .then((res) => {
        if (activo) setData(res.data);
      })
      .catch(() => {
        if (activo) setError('No se pudo cargar el resumen del panel.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  if (cargando) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, idx) => (
            <div key={idx} className="h-28 rounded-2xl bg-white border border-line" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-80 rounded-2xl bg-white border border-line" />
          <div className="h-80 rounded-2xl bg-white border border-line" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card-boutique p-8 text-center">
        <p className="text-danger font-semibold">{error || 'Error inesperado'}</p>
      </div>
    );
  }

  const { kpis, charts, alertasStock = [], ventasRecientes = [] } = data;

  const tarjetasKpi = [
    {
      titulo: 'Ventas del Mes',
      valor: formatMoney(kpis.ventasMes),
      sub: `${kpis.pedidosMes} pedidos completados`,
      icono: TrendingUp,
      acento: 'from-[#C82471] to-[#9B1B56]',
    },
    {
      titulo: 'Clientes Activos',
      valor: kpis.totalClientes,
      sub: 'Registrados en boutique',
      icono: Users,
      acento: 'from-[#DB5F84] to-[#D09192]',
    },
    {
      titulo: 'Prendas en Catálogo',
      valor: kpis.totalPrendas,
      sub: 'Productos activos',
      icono: Shirt,
      acento: 'from-[#D09192] to-[#C82471]',
    },
    {
      titulo: 'Stock Bajo',
      valor: kpis.productosStockBajo,
      sub: 'Variantes con 5 o menos u.',
      icono: AlertTriangle,
      acento: kpis.productosStockBajo > 0 ? 'from-[#C0392B] to-[#E67E22]' : 'from-[#2E7D52] to-[#52BE80]',
    },
    {
      titulo: 'Inversión Compras',
      valor: formatMoney(kpis.totalCompras),
      sub: 'Compras completadas',
      icono: Boxes,
      acento: 'from-[#B87333] to-[#D09192]',
    },
    {
      titulo: 'Pedidos del Mes',
      valor: kpis.pedidosMes,
      sub: 'Comprobantes emitidos',
      icono: ShoppingBag,
      acento: 'from-[#9B1B56] to-[#DB5F84]',
    },
  ];

  const ventasVsGastosData = {
    labels: charts.meses.labels,
    datasets: [
      {
        label: 'Ventas (Bs)',
        data: charts.meses.ventas,
        backgroundColor: '#C82471',
        borderRadius: 8,
      },
      {
        label: 'Compras / Gastos (Bs)',
        data: charts.meses.gastos,
        backgroundColor: '#FED7B8',
        borderColor: '#D09192',
        borderWidth: 1,
        borderRadius: 8,
      },
    ],
  };

  const canalesData = {
    labels: charts.canales.labels,
    datasets: [
      {
        data: charts.canales.data,
        backgroundColor: ['#2E7D52', '#C82471', '#3B82F6', '#4A1F2A', '#DB5F84'],
        borderColor: '#FFFFFF',
        borderWidth: 2,
      },
    ],
  };

  const topPrendasData = {
    labels: charts.top.labels,
    datasets: [
      {
        label: 'Unidades vendidas',
        data: charts.top.data,
        backgroundColor: 'rgba(200, 36, 113, 0.85)',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Banner superior */}
      <div className="rounded-2xl bg-gradient-to-r from-[#FAD9E6] via-[#FFE7D4] to-[#FFF3EB] border border-line p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-wine">
            Panel Principal — Bella Girls
          </h1>
          <p className="text-sm text-muted mt-1">
            Resumen operativo de ventas, clientes, stock crítico y rendimiento de la boutique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/ventas/pos" className="btn-boutique">
            <ShoppingCart className="w-4 h-4" />
            Abrir Punto de Venta
          </Link>
          <Link to="/productos" className="btn-outline-boutique bg-white">
            <Shirt className="w-4 h-4" />
            Catálogo
          </Link>
          {esAdmin && (
            <Link to="/compras/nueva" className="btn-outline-boutique bg-white">
              <Plus className="w-4 h-4" />
              Registrar Compra
            </Link>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {tarjetasKpi.map((kpi) => {
          const Icono = kpi.icono;
          return (
            <div key={kpi.titulo} className="card-boutique p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">{kpi.titulo}</p>
                <p className="text-2xl font-extrabold text-wine mt-1 truncate">{kpi.valor}</p>
                <p className="text-xs text-muted mt-1">{kpi.sub}</p>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${kpi.acento} text-white flex items-center justify-center shadow-md shrink-0`}
              >
                <Icono className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Gráficas principales */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card-boutique p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">Ventas vs Compras (6 meses)</h2>
              <p className="text-xs text-muted">Comparativa mensual expresada en Bolivianos (Bs)</p>
            </div>
            <DollarSign className="w-5 h-5 text-primary" />
          </div>
          <div className="h-72">
            <Bar
              data={ventasVsGastosData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        <div className="card-boutique p-5">
          <div className="mb-4">
            <h2 className="font-serif text-lg font-bold text-wine">Ventas por Canal</h2>
            <p className="text-xs text-muted">Distribución según origen de la clienta</p>
          </div>
          <div className="h-72 flex items-center justify-center">
            <Doughnut
              data={canalesData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: { legend: { position: 'bottom' } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Top Prendas + Alertas + Últimas Ventas */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="card-boutique p-5">
          <h2 className="font-serif text-lg font-bold text-wine mb-1">Top Prendas Más Vendidas</h2>
          <p className="text-xs text-muted mb-4">Unidades acumuladas</p>
          <div className="h-72">
            <Bar
              data={topPrendasData}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        {/* Stock bajo */}
        <div className="card-boutique overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">Alertas de Stock Bajo</h2>
              <p className="text-xs text-muted">Variantes con 5 o menos unidades</p>
            </div>
            <Link to="/productos/tabla" className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
              Ver todo <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-line flex-1">
            {alertasStock.length === 0 ? (
              <p className="p-6 text-sm text-muted text-center">No hay variantes con stock crítico.</p>
            ) : (
              alertasStock.map((v) => (
                <Link
                  key={v.id_variante}
                  to={`/productos/${v.id_producto}`}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-peach-light/40 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-wine truncate">{v.producto?.nombre}</p>
                    <p className="text-xs text-muted truncate">
                      Talla {v.talla} · {v.color} ({v.producto?.categoria?.nombre || 'Sin categoría'})
                    </p>
                  </div>
                  <Badge variante={v.stock_actual === 0 ? 'danger' : 'warning'}>
                    {v.stock_actual} u.
                  </Badge>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Últimas ventas */}
        <div className="card-boutique overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">Últimas Ventas</h2>
              <p className="text-xs text-muted">Movimientos recientes de caja</p>
            </div>
            <Link to="/ventas" className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
              Historial <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-line flex-1">
            {ventasRecientes.length === 0 ? (
              <p className="p-6 text-sm text-muted text-center">Aún no se registran ventas.</p>
            ) : (
              ventasRecientes.map((venta) => (
                <div key={venta.id_venta} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-wine truncate">
                      #{venta.numero_factura} ·{' '}
                      {venta.cliente ? `${venta.cliente.nombre} ${venta.cliente.apellido}` : 'Público General'}
                    </p>
                    <p className="text-xs text-muted">{formatDate(venta.fecha_venta, true)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-primary">{formatMoney(venta.total)}</p>
                    <Badge variante={venta.estado === 'anulada' ? 'danger' : 'success'}>
                      {venta.estado === 'anulada' ? 'Anulada' : 'Completada'}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
