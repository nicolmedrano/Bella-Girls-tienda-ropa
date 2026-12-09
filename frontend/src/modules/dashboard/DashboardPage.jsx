import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Shirt,
  ShoppingBag,
  TrendingUp,
  UserPlus,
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
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import api from '../../api/client';
import { formatDate, formatMoney, formatNumber } from '../../utils/formatters';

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

const PERIODOS = [
  { id: 'hoy', label: 'Hoy' },
  { id: '7d', label: '7 días' },
  { id: 'mes', label: 'Este mes' },
  { id: '6m', label: 'Últimos 6 meses' },
];

const METODOS_PAGO = {
  efectivo: 'Efectivo',
  qr: 'QR',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
};

const PALETA_CATEGORIAS = [
  '#C82471',
  '#DB5F84',
  '#FED7B8',
  '#9B1B56',
  '#D09192',
  '#8A606E',
];

const initialSectionState = { loading: true, data: null, error: false };

function VariacionBadge({ valor }) {
  const num = Number(valor);
  if (
    valor === null ||
    valor === undefined ||
    Number.isNaN(num) ||
    !Number.isFinite(num)
  ) {
    return (
      <p className="text-xs font-bold mt-1.5 flex items-center gap-1 text-muted">
        <span>—</span>
        <span className="font-medium text-muted">vs periodo anterior</span>
      </p>
    );
  }

  const positivo = num > 0;
  const negativo = num < 0;
  const simbolo = positivo ? '▲' : negativo ? '▼' : '•';
  const clase = positivo
    ? 'text-success'
    : negativo
      ? 'text-danger'
      : 'text-muted';

  return (
    <p className={`text-xs font-bold mt-1.5 flex items-center gap-1 ${clase}`}>
      <span>{simbolo}</span>
      <span>{formatNumber(Math.abs(num), 1)} %</span>
      <span className="font-medium text-muted">vs periodo anterior</span>
    </p>
  );
}

function CardError({ mensaje = 'No se pudo cargar este bloque.' }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8 px-4 text-muted">
      <AlertCircle className="w-6 h-6 text-primary-soft mb-2" />
      <p className="text-xs font-semibold text-wine">{mensaje}</p>
    </div>
  );
}

function CardEmpty({ mensaje }) {
  return (
    <div className="flex items-center justify-center text-center py-10 px-4">
      <p className="text-sm font-medium text-muted">{mensaje}</p>
    </div>
  );
}

function KpiSkeleton() {
  return (
    <div className="card-boutique p-5 animate-pulse">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2.5 flex-1">
          <div className="h-3 w-24 rounded bg-peach-light" />
          <div className="h-7 w-28 rounded bg-peach-light" />
          <div className="h-3 w-32 rounded bg-peach-light" />
        </div>
        <div className="w-11 h-11 rounded-2xl bg-peach-light shrink-0" />
      </div>
    </div>
  );
}

const peakMonthPlugin = {
  id: 'peakMonthMarker',
  afterDatasetsDraw(chart, _args, pluginOptions) {
    const peakIndex = pluginOptions?.peakIndex;
    if (peakIndex === null || peakIndex === undefined || peakIndex < 0) return;

    const meta = chart.getDatasetMeta(0);
    const point = meta?.data?.[peakIndex];
    if (!point) return;

    const { ctx, chartArea } = chart;
    const { x, y } = point;

    ctx.save();

    // Línea guía vertical sutil hasta el punto máximo
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(200, 36, 113, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.moveTo(x, y);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    // Etiqueta destacada sobre el mes de mayor ingreso
    const labelText = pluginOptions?.peakLabel || 'Máx';
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    const textWidth = ctx.measureText(labelText).width;
    const padX = 8;
    const boxW = textWidth + padX * 2;
    const boxH = 22;

    const rawBoxX = x - boxW / 2;
    const boxX = Math.max(chartArea.left + 2, Math.min(rawBoxX, chartArea.right - boxW - 2));
    const boxY = Math.max(chartArea.top + 2, y - boxH - 10);

    ctx.fillStyle = '#C82471';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxX, boxY, boxW, boxH, 999);
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, boxX + boxW / 2, boxY + boxH / 2 + 0.5);

    ctx.restore();
  },
};

export default function DashboardPage() {
  const [periodo, setPeriodo] = useState('mes');

  const [resumen, setResumen] = useState(initialSectionState);
  const [clientes, setClientes] = useState(initialSectionState);
  const [stockCategorias, setStockCategorias] = useState(initialSectionState);
  const [topPrendas, setTopPrendas] = useState(initialSectionState);
  const [ingresosCompras, setIngresosCompras] = useState(initialSectionState);
  const [ultimasVentas, setUltimasVentas] = useState(initialSectionState);

  const requestIdPeriodoRef = useRef(0);
  const requestIdFijosRef = useRef(0);
  const ultimaCargaRef = useRef(0);

  const cargarPorPeriodo = useCallback(async (periodoSeleccionado, { silencioso = false } = {}) => {
    const reqId = ++requestIdPeriodoRef.current;

    if (!silencioso) {
      setResumen((prev) => ({ ...prev, loading: true, error: false }));
      setClientes((prev) => ({ ...prev, loading: true, error: false }));
      setTopPrendas((prev) => ({ ...prev, loading: true, error: false }));
    }

    const [resRes, cliRes, topRes] = await Promise.allSettled([
      api.get('/dashboard/resumen', { params: { periodo: periodoSeleccionado } }),
      api.get('/dashboard/clientes', { params: { periodo: periodoSeleccionado } }),
      api.get('/dashboard/top-prendas', { params: { periodo: periodoSeleccionado } }),
    ]);

    if (reqId !== requestIdPeriodoRef.current) return;

    setResumen(
      resRes.status === 'fulfilled'
        ? { loading: false, data: resRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
    setClientes(
      cliRes.status === 'fulfilled'
        ? { loading: false, data: cliRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
    setTopPrendas(
      topRes.status === 'fulfilled'
        ? { loading: false, data: topRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
  }, []);

  const cargarFijos = useCallback(async ({ silencioso = false } = {}) => {
    const reqId = ++requestIdFijosRef.current;

    if (!silencioso) {
      setStockCategorias((prev) => ({ ...prev, loading: true, error: false }));
      setIngresosCompras((prev) => ({ ...prev, loading: true, error: false }));
      setUltimasVentas((prev) => ({ ...prev, loading: true, error: false }));
    }

    const [catRes, ingRes, ultRes] = await Promise.allSettled([
      api.get('/dashboard/stock-categorias'),
      api.get('/dashboard/ingresos-compras'),
      api.get('/dashboard/ultimas-ventas'),
    ]);

    if (reqId !== requestIdFijosRef.current) return;

    setStockCategorias(
      catRes.status === 'fulfilled'
        ? { loading: false, data: catRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
    setIngresosCompras(
      ingRes.status === 'fulfilled'
        ? { loading: false, data: ingRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
    setUltimasVentas(
      ultRes.status === 'fulfilled'
        ? { loading: false, data: ultRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
  }, []);

  const cargarTodo = useCallback(
    (periodoSeleccionado, opciones = {}) => {
      ultimaCargaRef.current = Date.now();
      cargarPorPeriodo(periodoSeleccionado, opciones);
      cargarFijos(opciones);
    },
    [cargarPorPeriodo, cargarFijos]
  );

  useEffect(() => {
    cargarTodo(periodo);
  }, [periodo, cargarTodo]);

  useEffect(() => {
    const refrescarAlVolver = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') {
        return;
      }
      if (Date.now() - ultimaCargaRef.current < 300) {
        return;
      }
      cargarTodo(periodo, { silencioso: true });
    };

    window.addEventListener('focus', refrescarAlVolver);
    document.addEventListener('visibilitychange', refrescarAlVolver);

    return () => {
      window.removeEventListener('focus', refrescarAlVolver);
      document.removeEventListener('visibilitychange', refrescarAlVolver);
    };
  }, [periodo, cargarTodo]);

  const hayErrorRed =
    resumen.error ||
    clientes.error ||
    stockCategorias.error ||
    topPrendas.error ||
    ingresosCompras.error ||
    ultimasVentas.error;

  const reintentarFallidos = () => {
    if (resumen.error || clientes.error || topPrendas.error) {
      cargarPorPeriodo(periodo);
    }
    if (stockCategorias.error || ingresosCompras.error || ultimasVentas.error) {
      cargarFijos();
    }
  };

  const etiquetaPeriodo =
    PERIODOS.find((p) => p.id === periodo)?.label || 'Este mes';

  const rangoTexto = useMemo(() => {
    const desde = resumen.data?.periodo?.desde;
    const hasta = resumen.data?.periodo?.hasta;
    if (!desde || !hasta) return etiquetaPeriodo;
    if (desde === hasta) return `${etiquetaPeriodo} · ${formatDate(`${desde}T12:00:00`)}`;
    return `${etiquetaPeriodo} · ${formatDate(`${desde}T12:00:00`)} – ${formatDate(`${hasta}T12:00:00`)}`;
  }, [resumen.data, etiquetaPeriodo]);

  // Datos gráfica dona: Stock por categoría
  const donaData = useMemo(() => {
    const categorias = stockCategorias.data?.categorias || [];
    return {
      labels: categorias.map((c) => c.nombre),
      datasets: [
        {
          data: categorias.map((c) => c.unidades),
          backgroundColor: categorias.map(
            (_, idx) => PALETA_CATEGORIAS[idx % PALETA_CATEGORIAS.length]
          ),
          borderColor: '#FFFFFF',
          borderWidth: 2,
          hoverOffset: 6,
        },
      ],
    };
  }, [stockCategorias.data]);

  // Datos gráfica barras horizontales: Top 10 prendas
  const topPrendasChart = useMemo(() => {
    const prendas = topPrendas.data?.prendas || [];
    return {
      labels: prendas.map((p) => p.nombre),
      datasets: [
        {
          label: 'Unidades vendidas',
          data: prendas.map((p) => p.cantidad),
          backgroundColor: prendas.map((_, idx) =>
            idx === 0 ? '#C82471' : idx < 3 ? '#DB5F84' : '#D09192'
          ),
          borderRadius: 6,
          barThickness: 18,
        },
      ],
    };
  }, [topPrendas.data]);

  // Datos gráfica línea/área: Ingresos vs Compras
  const ingresosVsComprasChart = useMemo(() => {
    const d = ingresosCompras.data;
    if (!d) return null;

    const peakIdx = d.mes_mayor_ingreso?.indice ?? null;
    const datasets = [
      {
        label: 'Ingresos (Bs)',
        data: d.ingresos || [],
        borderColor: '#C82471',
        backgroundColor: 'rgba(200, 36, 113, 0.14)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: (d.ingresos || []).map((_, idx) => (idx === peakIdx ? 7 : 4)),
        pointHoverRadius: 8,
        pointBackgroundColor: (d.ingresos || []).map((_, idx) =>
          idx === peakIdx ? '#9B1B56' : '#C82471'
        ),
        pointBorderColor: (d.ingresos || []).map((_, idx) =>
          idx === peakIdx ? '#FED7B8' : '#FFFFFF'
        ),
        pointBorderWidth: (d.ingresos || []).map((_, idx) => (idx === peakIdx ? 3 : 2)),
      },
    ];

    if (d.tiene_compras) {
      datasets.push({
        label: 'Compras (Bs)',
        data: d.compras || [],
        borderColor: '#B87333',
        backgroundColor: 'rgba(254, 215, 184, 0.35)',
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: '#B87333',
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 2,
      });
    }

    return {
      labels: d.labels || [],
      datasets,
    };
  }, [ingresosCompras.data]);

  const stockCriticoTotal = resumen.data?.stock_critico?.total ?? 0;
  const agotadasCount = resumen.data?.stock_critico?.agotadas ?? 0;
  const stockBajoCount = resumen.data?.stock_critico?.stock_bajo ?? 0;

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Aviso único de error de red */}
      {hayErrorRed && (
        <div
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-danger">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm font-semibold">
              No se pudieron cargar algunos datos del panel. Verifica tu conexión e inténtalo de nuevo.
            </p>
          </div>
          <button
            type="button"
            onClick={reintentarFallidos}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white border border-danger/30 px-4 py-1.5 text-xs font-bold text-danger hover:bg-danger hover:text-white transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reintentar
          </button>
        </div>
      )}

      {/* Encabezado del panel + Filtro de periodo */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-wine">
            Panel Principal
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">{rangoTexto}</p>
        </div>

        <div
          role="group"
          aria-label="Filtrar por periodo"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-white border border-line p-1 shadow-sm self-start md:self-auto"
        >
          {PERIODOS.map((item) => {
            const activo = periodo === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriodo(item.id)}
                aria-pressed={activo}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  activo
                    ? 'bg-grad-accent text-white shadow-sm'
                    : 'text-wine hover:bg-peach-light/70'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* FILA 1: Resumen (4 tarjetas) */}
      <section aria-labelledby="titulo-resumen" className="space-y-3">
        <h2
          id="titulo-resumen"
          className="text-xs font-extrabold uppercase tracking-wider text-muted"
        >
          Resumen
        </h2>

        <div className="grid grid-cols-12 gap-5">
          {resumen.loading ? (
            [...Array(4)].map((_, idx) => (
              <div key={idx} className="col-span-12 md:col-span-6 lg:col-span-3">
                <KpiSkeleton />
              </div>
            ))
          ) : resumen.error ? (
            <div className="col-span-12 card-boutique p-4">
              <CardError mensaje="No se pudo cargar el resumen de indicadores." />
            </div>
          ) : (
            <>
              {/* Tarjeta 1: Ventas del periodo */}
              <div className="col-span-12 md:col-span-6 lg:col-span-3 card-boutique p-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Ventas del periodo
                  </p>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatMoney(resumen.data?.ventas?.total ?? 0)}
                  </p>
                  <VariacionBadge valor={resumen.data?.ventas?.variacion} />
                </div>
                <div className="w-11 h-11 rounded-2xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>

              {/* Tarjeta 2: Pedidos realizados */}
              <div className="col-span-12 md:col-span-6 lg:col-span-3 card-boutique p-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Pedidos realizados
                  </p>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatNumber(resumen.data?.pedidos?.total ?? 0)}
                  </p>
                  <VariacionBadge valor={resumen.data?.pedidos?.variacion} />
                </div>
                <div className="w-11 h-11 rounded-2xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>

              {/* Tarjeta 3: Prendas en stock */}
              <div className="col-span-12 md:col-span-6 lg:col-span-3 card-boutique p-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Prendas en stock
                  </p>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatNumber(resumen.data?.stock?.unidades_totales ?? 0)}
                  </p>
                  <p className="text-xs text-muted mt-1.5">Unidades totales</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <Shirt className="w-5 h-5" />
                </div>
              </div>

              {/* Tarjeta 4: Agotadas / stock bajo (alerta suave + enlace a Inventario filtrado) */}
              <Link
                to="/productos/inventario?estado_stock=stock_bajo"
                className={`col-span-12 md:col-span-6 lg:col-span-3 rounded-2xl border p-5 shadow-sm transition-all duration-200 flex items-start justify-between gap-3 group hover:-translate-y-0.5 hover:shadow-md ${
                  stockCriticoTotal > 0
                    ? 'bg-gradient-to-br from-[#FFEAF0] via-[#FFE2DC] to-[#FED7B8]/65 border-[#DB5F84]/55'
                    : 'bg-peach-light/60 border-line'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-primary-hover">
                    Agotadas / stock bajo
                  </p>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatNumber(stockCriticoTotal)}
                  </p>
                  <p className="text-xs font-semibold text-primary-hover mt-1.5 flex items-center gap-1">
                    <span className="truncate">
                      {stockCriticoTotal > 0
                        ? `${formatNumber(agotadasCount)} agotadas · ${formatNumber(stockBajoCount)} stock bajo`
                        : 'Sin alertas críticas'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </p>
                </div>
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                    stockCriticoTotal > 0
                      ? 'bg-primary text-white'
                      : 'bg-white text-primary border border-line'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </Link>
            </>
          )}
        </div>
      </section>

      {/* FILA 2: Clientes + Stock por categoría + Top 10 prendas */}
      <section className="grid grid-cols-12 gap-5">
        {/* Tarjeta 1: Clientes */}
        <div className="col-span-12 md:col-span-6 lg:col-span-4 card-boutique p-5 flex flex-col justify-between">
          {clientes.loading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-5 w-28 rounded bg-peach-light" />
              <div className="h-10 w-24 rounded bg-peach-light" />
              <div className="h-20 rounded-xl bg-peach-light" />
            </div>
          ) : clientes.error ? (
            <CardError mensaje="No se pudieron cargar los datos de clientes." />
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-wine">Clientes</h2>
                  <p className="text-xs text-muted">Base activa de la boutique</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div className="my-5">
                <p className="text-3xl font-extrabold text-wine">
                  {formatNumber(clientes.data?.total ?? 0)}
                </p>
                <p className="text-xs text-muted mt-1">Total de clientas registradas</p>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl bg-peach-light/65 border border-line p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white border border-line text-primary flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-wine truncate">
                        Nuevas ({etiquetaPeriodo.toLowerCase()})
                      </p>
                      <VariacionBadge valor={clientes.data?.variacion_nuevos} />
                    </div>
                  </div>
                  <span className="text-xl font-extrabold text-primary shrink-0">
                    {formatNumber(clientes.data?.nuevos ?? 0)}
                  </span>
                </div>

                <div className="pt-2 border-t border-line flex items-center justify-between text-xs">
                  <span className="text-muted font-medium">Con compras en el periodo</span>
                  <span className="font-bold text-wine">
                    {formatNumber(clientes.data?.con_compras ?? 0)}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Tarjeta 2: Stock por categoría (Dona) */}
        <div className="col-span-12 md:col-span-6 lg:col-span-4 card-boutique p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">Stock por categoría</h2>
              <p className="text-xs text-muted">Distribución actual de unidades</p>
            </div>
            {!stockCategorias.loading && !stockCategorias.error && (
              <span className="rounded-full bg-peach-light border border-line px-2.5 py-1 text-[11px] font-bold text-wine shrink-0">
                {formatNumber(stockCategorias.data?.total_unidades ?? 0)} u.
              </span>
            )}
          </div>

          {stockCategorias.loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-peach-light/60" />
          ) : stockCategorias.error ? (
            <CardError mensaje="No se pudo cargar el stock por categoría." />
          ) : (stockCategorias.data?.categorias || []).length === 0 ? (
            <CardEmpty mensaje="Aún no hay prendas con stock en inventario." />
          ) : (
            <div className="h-64 flex items-center justify-center">
              <Doughnut
                data={donaData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: {
                        boxWidth: 10,
                        boxHeight: 10,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 12,
                        color: '#4A1F2A',
                        font: { size: 11, family: '"Plus Jakarta Sans", sans-serif' },
                      },
                    },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => {
                          const total = stockCategorias.data?.total_unidades || 1;
                          const val = Number(ctx.raw || 0);
                          const pct = ((val / total) * 100).toFixed(1).replace('.', ',');
                          return ` ${ctx.label}: ${formatNumber(val)} u. (${pct} %)`;
                        },
                      },
                    },
                  },
                }}
              />
            </div>
          )}
        </div>

        {/* Tarjeta 3: Prendas más vendidas (Top 10) */}
        <div className="col-span-12 md:col-span-12 lg:col-span-4 card-boutique p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="font-serif text-lg font-bold text-wine">Prendas más vendidas</h2>
            <p className="text-xs text-muted">Top 10 · {etiquetaPeriodo}</p>
          </div>

          {topPrendas.loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-peach-light/60" />
          ) : topPrendas.error ? (
            <CardError mensaje="No se pudo cargar el ranking de prendas." />
          ) : (topPrendas.data?.prendas || []).length === 0 ? (
            <CardEmpty mensaje="Aún no hay ventas en este periodo." />
          ) : (
            <div className="h-64">
              <Bar
                data={topPrendasChart}
                options={{
                  indexAxis: 'y',
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => ` ${formatNumber(ctx.raw)} u. vendidas`,
                      },
                    },
                  },
                  scales: {
                    x: {
                      beginAtZero: true,
                      ticks: {
                        precision: 0,
                        color: '#8A606E',
                        callback: (value) => formatNumber(value),
                      },
                      grid: { color: 'rgba(244, 211, 198, 0.45)' },
                    },
                    y: {
                      ticks: {
                        color: '#4A1F2A',
                        font: { size: 11, weight: '600' },
                        callback: function (value) {
                          const label = this.getLabelForValue(value) || '';
                          return label.length > 18 ? `${label.slice(0, 17)}…` : label;
                        },
                      },
                      grid: { display: false },
                    },
                  },
                }}
              />
            </div>
          )}
        </div>
      </section>

      {/* FILA 3: Gráfico grande Ingresos vs Compras (6 meses) */}
      <section className="grid grid-cols-12 gap-5">
        <div className="col-span-12 card-boutique p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">
                Ingresos vs Compras (últimos 6 meses)
              </h2>
              <p className="text-xs text-muted">
                Evolución mensual expresada en Bolivianos (Bs)
              </p>
            </div>

            {!ingresosCompras.loading &&
              !ingresosCompras.error &&
              ingresosCompras.data?.mes_mayor_ingreso && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAD9E6]/65 border border-[#DB5F84]/40 px-3 py-1 text-xs font-bold text-primary-hover self-start sm:self-auto">
                  <span>Mayor ingreso:</span>
                  <span>
                    {ingresosCompras.data.mes_mayor_ingreso.mes_completo} (
                    {formatMoney(ingresosCompras.data.mes_mayor_ingreso.monto)})
                  </span>
                </div>
              )}
          </div>

          {ingresosCompras.loading ? (
            <div className="h-72 animate-pulse rounded-xl bg-peach-light/60" />
          ) : ingresosCompras.error ? (
            <CardError mensaje="No se pudo cargar la comparativa de ingresos y compras." />
          ) : !ingresosCompras.data?.tiene_ingresos && !ingresosCompras.data?.tiene_compras ? (
            <CardEmpty mensaje="Aún no hay ventas ni compras registradas en los últimos 6 meses." />
          ) : (
            <div className="h-72">
              <Line
                data={ingresosVsComprasChart}
                plugins={[peakMonthPlugin]}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  interaction: { mode: 'index', intersect: false },
                  layout: { padding: { top: 28 } },
                  plugins: {
                    peakMonthMarker: {
                      peakIndex: ingresosCompras.data?.mes_mayor_ingreso?.indice ?? null,
                      peakLabel: ingresosCompras.data?.mes_mayor_ingreso
                        ? `Máx · ${ingresosCompras.data.mes_mayor_ingreso.label}`
                        : null,
                    },
                    legend: {
                      position: 'bottom',
                      labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 16,
                        color: '#4A1F2A',
                        font: { size: 12, weight: '600' },
                      },
                    },
                    tooltip: {
                      callbacks: {
                        title: (items) => {
                          const idx = items?.[0]?.dataIndex;
                          return (
                            ingresosCompras.data?.meses_completos?.[idx] ||
                            items?.[0]?.label ||
                            ''
                          );
                        },
                        label: (ctx) => ` ${ctx.dataset.label}: ${formatMoney(ctx.raw)}`,
                      },
                    },
                  },
                  scales: {
                    y: {
                      beginAtZero: true,
                      ticks: {
                        color: '#8A606E',
                        callback: (value) => `Bs ${formatNumber(value)}`,
                      },
                      grid: { color: 'rgba(244, 211, 198, 0.45)' },
                    },
                    x: {
                      ticks: { color: '#4A1F2A', font: { weight: '600' } },
                      grid: { display: false },
                    },
                  },
                }}
              />
            </div>
          )}
        </div>
      </section>

      {/* TARJETA FINAL: Últimas ventas (5 filas) */}
      <section className="grid grid-cols-12 gap-5">
        <div className="col-span-12 card-boutique overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-bold text-wine">Últimas ventas</h2>
              <p className="text-xs text-muted">Movimientos recientes completados</p>
            </div>
            <Link
              to="/ventas"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0"
            >
              Ver historial <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {ultimasVentas.loading ? (
            <div className="p-5 space-y-3 animate-pulse">
              {[...Array(5)].map((_, idx) => (
                <div key={idx} className="h-10 rounded-xl bg-peach-light/60" />
              ))}
            </div>
          ) : ultimasVentas.error ? (
            <CardError mensaje="No se pudieron cargar las últimas ventas." />
          ) : (ultimasVentas.data?.ventas || []).length === 0 ? (
            <CardEmpty mensaje="Aún no hay ventas registradas." />
          ) : (
            <>
              {/* Vista tabla en tablet y desktop */}
              <div className="hidden sm:block">
                <table className="w-full text-sm text-left">
                  <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
                    <tr>
                      <th className="px-5 py-3">Fecha</th>
                      <th className="px-5 py-3">Cliente</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Método de pago</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {ultimasVentas.data.ventas.map((venta) => (
                      <tr key={venta.id_venta} className="hover:bg-peach-light/30 transition">
                        <td className="px-5 py-3 text-xs font-semibold text-muted">
                          {formatDate(venta.fecha_venta)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-wine">
                          {venta.cliente}
                        </td>
                        <td className="px-5 py-3 text-right font-extrabold text-primary">
                          {formatMoney(venta.total)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="inline-flex items-center rounded-full bg-peach-light border border-line px-2.5 py-0.5 text-xs font-bold text-wine">
                            {METODOS_PAGO[venta.metodo_pago] || venta.metodo_pago}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Vista compacta en móvil (sin scroll horizontal) */}
              <div className="sm:hidden divide-y divide-line">
                {ultimasVentas.data.ventas.map((venta) => (
                  <div key={venta.id_venta} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-wine truncate">{venta.cliente}</p>
                      <p className="text-xs text-muted mt-0.5">
                        {formatDate(venta.fecha_venta)} ·{' '}
                        <span className="font-semibold text-wine">
                          {METODOS_PAGO[venta.metodo_pago] || venta.metodo_pago}
                        </span>
                      </p>
                    </div>
                    <p className="text-sm font-extrabold text-primary shrink-0">
                      {formatMoney(venta.total)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
