import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Banknote,
  Lock,
  LockOpen,
  PackageOpen,
  QrCode,
  RefreshCw,
  Shirt,
  ShoppingBag,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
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

const PERIODOS = [
  { id: 'hoy', label: 'Hoy' },
  { id: '7d', label: '7 días' },
  { id: 'mes', label: 'Este mes' },
  { id: '6m', label: 'Últimos 6 meses' },
];

const METODOS_PAGO = {
  efectivo: 'Efectivo',
  qr: 'QR / Banco',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
};

const PALETA_CATEGORIAS = [
  '#C82471',
  '#F59E0B',
  '#0EA5E9',
  '#8B5CF6',
  '#10B981',
  '#F97316',
  '#EC4899',
];
const COLOR_OTRAS = '#64748B';

const initialSectionState = { loading: true, data: null, error: false };

function dividirNombreEnLineas(texto, maxPorLinea = 20) {
  const limpio = String(texto || '').trim();
  if (!limpio) return [''];
  if (limpio.length <= maxPorLinea) return [limpio];

  const palabras = limpio.split(/\s+/);
  const lineas = [];
  let actual = '';

  for (let i = 0; i < palabras.length; i++) {
    const palabra = palabras[i];
    if (!actual) {
      actual = palabra;
    } else if (`${actual} ${palabra}`.length <= maxPorLinea) {
      actual = `${actual} ${palabra}`;
    } else {
      lineas.push(actual);
      const resto = palabras.slice(i).join(' ');
      lineas.push(
        resto.length > maxPorLinea + 8 ? `${resto.slice(0, maxPorLinea + 7)}…` : resto
      );
      return lineas;
    }
  }

  if (actual) lineas.push(actual);
  return lineas.slice(0, 2);
}

function VariacionBadge({ variacion }) {
  if (!variacion || variacion.tipo === 'sin_datos') {
    return (
      <p className="text-xs font-medium mt-1.5 text-muted truncate">
        Sin datos del periodo anterior
      </p>
    );
  }

  if (variacion.tipo === 'absoluto') {
    const dif = Number(variacion.diferencia ?? 0);
    const positivo = dif > 0;
    const negativo = dif < 0;
    const simbolo = positivo ? '▲' : negativo ? '▼' : '•';
    const clase = positivo ? 'text-success' : negativo ? 'text-danger' : 'text-muted';
    const absDif = Math.abs(dif);
    const textoValor = variacion.es_moneda
      ? formatMoney(absDif)
      : formatNumber(absDif);
    const signo = positivo ? '+' : negativo ? '-' : '';

    return (
      <p className={`text-xs font-bold mt-1.5 flex items-center gap-1 ${clase} truncate`}>
        <span>{simbolo}</span>
        <span>
          {signo}
          {textoValor}
        </span>
        <span className="font-medium text-muted">vs periodo anterior</span>
      </p>
    );
  }

  const num = Number(variacion.porcentaje);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return (
      <p className="text-xs font-medium mt-1.5 text-muted truncate">
        Sin datos del periodo anterior
      </p>
    );
  }

  const positivo = num > 0;
  const negativo = num < 0;
  const simbolo = positivo ? '▲' : negativo ? '▼' : '•';
  const clase = positivo ? 'text-success' : negativo ? 'text-danger' : 'text-muted';

  return (
    <p className={`text-xs font-bold mt-1.5 flex items-center gap-1 ${clase} truncate`}>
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
    <div className="card-boutique p-5 animate-pulse h-full">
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

const doughnutCenterPlugin = {
  id: 'doughnutCenterText',
  afterDraw(chart, _args, pluginOptions) {
    const total = pluginOptions?.total;
    if (total === undefined || total === null) return;
    const meta = chart.getDatasetMeta(0);
    const arc = meta?.data?.[0];
    if (!arc) return;

    const { ctx } = chart;
    const { x, y } = arc;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4A1F2A';
    ctx.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${formatNumber(total)} u.`, x, y - 7);
    ctx.fillStyle = '#8A606E';
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('en stock', x, y + 11);
    ctx.restore();
  },
};

const barEndLabelsPlugin = {
  id: 'barEndLabels',
  afterDatasetsDraw(chart) {
    const meta = chart.getDatasetMeta(0);
    const dataset = chart.data?.datasets?.[0];
    if (!meta?.data?.length || !dataset) return;

    const { ctx } = chart;
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#4A1F2A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    meta.data.forEach((bar, index) => {
      const valor = dataset.data[index];
      if (valor === undefined || valor === null) return;
      ctx.fillText(`${formatNumber(valor)} u.`, bar.x + 8, bar.y);
    });

    ctx.restore();
  },
};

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

    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(200, 36, 113, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.moveTo(x, y);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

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
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState('mes');

  const [resumen, setResumen] = useState(initialSectionState);
  const [clientes, setClientes] = useState(initialSectionState);
  const [cajaHoy, setCajaHoy] = useState(initialSectionState);
  const [metodosPago, setMetodosPago] = useState(initialSectionState);
  const [stockCategorias, setStockCategorias] = useState(initialSectionState);
  const [topPrendas, setTopPrendas] = useState(initialSectionState);
  const [porReponer, setPorReponer] = useState(initialSectionState);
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
      setMetodosPago((prev) => ({ ...prev, loading: true, error: false }));
    }

    const [resRes, cliRes, topRes, metRes] = await Promise.allSettled([
      api.get('/dashboard/resumen', { params: { periodo: periodoSeleccionado } }),
      api.get('/dashboard/clientes', { params: { periodo: periodoSeleccionado } }),
      api.get('/dashboard/top-prendas', { params: { periodo: periodoSeleccionado } }),
      api.get('/dashboard/metodos-pago', { params: { periodo: periodoSeleccionado } }),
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
    setMetodosPago(
      metRes.status === 'fulfilled'
        ? { loading: false, data: metRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
  }, []);

  const cargarFijos = useCallback(async ({ silencioso = false } = {}) => {
    const reqId = ++requestIdFijosRef.current;

    if (!silencioso) {
      setCajaHoy((prev) => ({ ...prev, loading: true, error: false }));
      setStockCategorias((prev) => ({ ...prev, loading: true, error: false }));
      setPorReponer((prev) => ({ ...prev, loading: true, error: false }));
      setIngresosCompras((prev) => ({ ...prev, loading: true, error: false }));
      setUltimasVentas((prev) => ({ ...prev, loading: true, error: false }));
    }

    const [cajaRes, catRes, repRes, ingRes, ultRes] = await Promise.allSettled([
      api.get('/dashboard/caja-hoy'),
      api.get('/dashboard/stock-categorias'),
      api.get('/dashboard/por-reponer'),
      api.get('/dashboard/ingresos-compras'),
      api.get('/dashboard/ultimas-ventas'),
    ]);

    if (reqId !== requestIdFijosRef.current) return;

    setCajaHoy(
      cajaRes.status === 'fulfilled'
        ? { loading: false, data: cajaRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
    setStockCategorias(
      catRes.status === 'fulfilled'
        ? { loading: false, data: catRes.value.data, error: false }
        : { loading: false, data: null, error: true }
    );
    setPorReponer(
      repRes.status === 'fulfilled'
        ? { loading: false, data: repRes.value.data, error: false }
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
    cajaHoy.error ||
    metodosPago.error ||
    stockCategorias.error ||
    topPrendas.error ||
    porReponer.error ||
    ingresosCompras.error ||
    ultimasVentas.error;

  const reintentarFallidos = () => {
    if (resumen.error || clientes.error || topPrendas.error || metodosPago.error) {
      cargarPorPeriodo(periodo);
    }
    if (
      cajaHoy.error ||
      stockCategorias.error ||
      porReponer.error ||
      ingresosCompras.error ||
      ultimasVentas.error
    ) {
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
  const categoriasLista = useMemo(
    () => stockCategorias.data?.categorias || [],
    [stockCategorias.data]
  );

  const coloresCategorias = useMemo(
    () =>
      categoriasLista.map((cat, idx) =>
        cat.nombre === 'Otras' ? COLOR_OTRAS : PALETA_CATEGORIAS[idx % PALETA_CATEGORIAS.length]
      ),
    [categoriasLista]
  );

  const donaData = useMemo(() => {
    return {
      labels: categoriasLista.map((c) => c.nombre),
      datasets: [
        {
          data: categoriasLista.map((c) => c.unidades),
          backgroundColor: coloresCategorias,
          borderColor: '#FFFFFF',
          borderWidth: 2,
          hoverOffset: 6,
        },
      ],
    };
  }, [categoriasLista, coloresCategorias]);

  const navegarCategoriaInventario = (cat) => {
    if (!cat) return;
    if (cat.id_categoria) {
      navigate(`/productos/inventario?categoria=${cat.id_categoria}`);
    } else {
      navigate('/productos/inventario');
    }
  };

  // Datos gráfica barras horizontales: Top 10 prendas
  const topPrendasLista = useMemo(() => topPrendas.data?.prendas || [], [topPrendas.data]);

  const topPrendasChart = useMemo(() => {
    return {
      labels: topPrendasLista.map((p) => dividirNombreEnLineas(p.nombre, 20)),
      datasets: [
        {
          label: 'Unidades vendidas',
          data: topPrendasLista.map((p) => p.cantidad),
          backgroundColor: topPrendasLista.map((_, idx) => {
            const alpha = Math.max(0.45, 1 - idx * 0.055);
            return `rgba(200, 36, 113, ${alpha.toFixed(2)})`;
          }),
          borderRadius: 6,
          barThickness: 18,
        },
      ],
    };
  }, [topPrendasLista]);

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

      {/* FILA 1: Resumen (4 tarjetas de igual altura) */}
      <section aria-labelledby="titulo-resumen" className="space-y-3">
        <h2
          id="titulo-resumen"
          className="text-xs font-extrabold uppercase tracking-wider text-muted"
        >
          Resumen
        </h2>

        <div className="grid grid-cols-12 gap-5 items-stretch">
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
              <div className="col-span-12 md:col-span-6 lg:col-span-3 card-boutique p-5 flex items-start justify-between gap-3 h-full">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      Ventas del periodo
                    </p>
                    <span className="rounded-full bg-peach-light border border-line px-2 py-0.5 text-[10px] font-bold text-primary">
                      {etiquetaPeriodo}
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatMoney(resumen.data?.ventas?.total ?? 0)}
                  </p>
                  <VariacionBadge variacion={resumen.data?.ventas?.variacion} />
                </div>
                <div className="w-11 h-11 rounded-2xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>

              {/* Tarjeta 2: Pedidos realizados */}
              <div className="col-span-12 md:col-span-6 lg:col-span-3 card-boutique p-5 flex items-start justify-between gap-3 h-full">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      Pedidos realizados
                    </p>
                    <span className="rounded-full bg-peach-light border border-line px-2 py-0.5 text-[10px] font-bold text-primary">
                      {etiquetaPeriodo}
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatNumber(resumen.data?.pedidos?.total ?? 0)}
                  </p>
                  <VariacionBadge variacion={resumen.data?.pedidos?.variacion} />
                </div>
                <div className="w-11 h-11 rounded-2xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>

              {/* Tarjeta 3: Prendas en stock (Actual) */}
              <div className="col-span-12 md:col-span-6 lg:col-span-3 card-boutique p-5 flex items-start justify-between gap-3 h-full">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      Prendas en stock
                    </p>
                    <span className="rounded-full bg-white border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                      Actual
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-wine mt-1.5 truncate">
                    {formatNumber(resumen.data?.stock?.unidades_totales ?? 0)} u.
                  </p>
                  <p className="text-xs text-muted mt-1.5">Unidades totales disponibles</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                  <Shirt className="w-5 h-5" />
                </div>
              </div>

              {/* Tarjeta 4: Agotadas / stock bajo (Actual, misma regla que Inventario) */}
              <Link
                to="/productos/inventario?estado_stock=critico"
                className={`col-span-12 md:col-span-6 lg:col-span-3 rounded-2xl border p-5 shadow-sm transition-all duration-200 flex items-start justify-between gap-3 h-full group hover:-translate-y-0.5 hover:shadow-md ${
                  stockCriticoTotal > 0
                    ? 'bg-gradient-to-br from-[#FFEAF0] via-[#FFE2DC] to-[#FED7B8]/65 border-[#DB5F84]/55'
                    : 'bg-peach-light/60 border-line'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary-hover">
                      Agotadas / stock bajo
                    </p>
                    <span className="rounded-full bg-white/80 border border-[#DB5F84]/40 px-2 py-0.5 text-[10px] font-bold text-primary-hover">
                      Actual
                    </span>
                  </div>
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

      {/* FILA 2: (Clientes + Caja de hoy) | Stock por categoría | Top 10 prendas */}
      <section className="grid grid-cols-12 gap-5 items-stretch">
        {/* Columna 1: Clientes compacto + Caja de hoy */}
        <div className="col-span-12 md:col-span-6 lg:col-span-4 flex flex-col gap-5">
          {/* Tarjeta Clientes */}
          <div className="card-boutique p-5 flex-1 flex flex-col justify-between gap-3">
            {clientes.loading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-5 w-28 rounded bg-peach-light" />
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="h-16 rounded-xl bg-peach-light" />
                  <div className="h-16 rounded-xl bg-peach-light" />
                </div>
              </div>
            ) : clientes.error ? (
              <CardError mensaje="No se pudieron cargar los datos de clientes." />
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif text-lg font-bold text-wine">Clientes</h2>
                      <span className="rounded-full bg-peach-light border border-line px-2 py-0.5 text-[10px] font-bold text-primary">
                        {etiquetaPeriodo}
                      </span>
                    </div>
                    <p className="text-xs text-muted">Resumen de clientas y ventas en mostrador</p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-appBg border border-line p-3">
                    <p className="text-[11px] font-semibold text-muted">Clientas registradas</p>
                    <p className="text-xl font-extrabold text-wine mt-0.5">
                      {formatNumber(clientes.data?.total ?? 0)}
                    </p>
                    <p className="text-[11px] text-muted">Base activa</p>
                  </div>

                  <div className="rounded-xl bg-peach-light/60 border border-line p-3">
                    <p className="text-[11px] font-semibold text-wine flex items-center gap-1">
                      <UserPlus className="w-3 h-3 text-primary" /> Nuevas
                    </p>
                    <p className="text-xl font-extrabold text-primary mt-0.5">
                      {formatNumber(clientes.data?.nuevos ?? 0)}
                    </p>
                    <p className="text-[11px] text-muted">{etiquetaPeriodo}</p>
                  </div>

                  <div className="rounded-xl bg-appBg border border-line p-3">
                    <p className="text-[11px] font-semibold text-muted flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-primary" /> Con compras
                    </p>
                    <p className="text-xl font-extrabold text-wine mt-0.5">
                      {formatNumber(clientes.data?.con_compras ?? 0)}
                    </p>
                    <p className="text-[11px] text-muted">Clientas identificadas</p>
                  </div>

                  <div className="rounded-xl bg-appBg border border-line p-3">
                    <p className="text-[11px] font-semibold text-muted">Público general</p>
                    <p className="text-xl font-extrabold text-wine mt-0.5">
                      {formatNumber(clientes.data?.ventas_publico_general ?? 0)}
                    </p>
                    <p className="text-[11px] text-muted">Ventas sin clienta</p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Tarjeta Caja de hoy */}
          <div className="card-boutique p-5 flex flex-col justify-between gap-3">
            {cajaHoy.loading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-5 w-32 rounded bg-peach-light" />
                <div className="h-14 rounded-xl bg-peach-light" />
                <div className="h-9 rounded-full bg-peach-light" />
              </div>
            ) : cajaHoy.error ? (
              <CardError mensaje="No se pudo consultar la caja de hoy." />
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-serif text-lg font-bold text-wine">Caja de hoy</h2>
                      <span className="rounded-full bg-white border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                        Hoy
                      </span>
                      <Badge variante={cajaHoy.data?.abierta ? 'success' : 'danger'}>
                        {cajaHoy.data?.abierta ? 'Abierta' : 'Cerrada'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      {cajaHoy.data?.abierta
                        ? `Responsable: ${cajaHoy.data.responsable || 'Sistema'}`
                        : 'Abre una jornada para registrar cobros del día'}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-appBg border border-line p-2.5">
                    <p className="text-[10px] font-bold uppercase text-muted">Fondo inicial</p>
                    <p className="text-sm font-extrabold text-wine mt-0.5 truncate">
                      {formatMoney(cajaHoy.data?.fondo_inicial ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-appBg border border-line p-2.5">
                    <p className="text-[10px] font-bold uppercase text-muted">Efectivo</p>
                    <p className="text-sm font-extrabold text-primary mt-0.5 truncate">
                      {formatMoney(cajaHoy.data?.efectivo ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-appBg border border-line p-2.5">
                    <p className="text-[10px] font-bold uppercase text-muted">QR / Banco</p>
                    <p className="text-sm font-extrabold text-primary mt-0.5 truncate">
                      {formatMoney(cajaHoy.data?.qr ?? 0)}
                    </p>
                  </div>
                </div>

                <Link
                  to="/pagos"
                  className={
                    cajaHoy.data?.abierta
                      ? 'btn-outline-boutique w-full py-2 text-xs'
                      : 'btn-boutique w-full py-2 text-xs'
                  }
                >
                  {cajaHoy.data?.abierta ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      Ir a Arqueo Diario
                    </>
                  ) : (
                    <>
                      <LockOpen className="w-3.5 h-3.5" />
                      Abrir caja
                    </>
                  )}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Columna 2: Stock por categoría (Dona con total central + leyenda clickable) */}
        <div className="col-span-12 md:col-span-6 lg:col-span-4 card-boutique p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-bold text-wine">Stock por categoría</h2>
                <span className="rounded-full bg-white border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                  Actual
                </span>
              </div>
              <p className="text-xs text-muted">Clic en una categoría para ver en Inventario</p>
            </div>
          </div>

          {stockCategorias.loading ? (
            <div className="flex-1 min-h-[260px] animate-pulse rounded-xl bg-peach-light/60" />
          ) : stockCategorias.error ? (
            <CardError mensaje="No se pudo cargar el stock por categoría." />
          ) : categoriasLista.length === 0 ? (
            <CardEmpty mensaje="Aún no hay prendas con stock en inventario." />
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="h-52 relative">
                <Doughnut
                  data={donaData}
                  plugins={[doughnutCenterPlugin]}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '66%',
                    onClick: (_event, elements) => {
                      if (!elements?.length) return;
                      const cat = categoriasLista[elements[0].index];
                      navegarCategoriaInventario(cat);
                    },
                    onHover: (event, elements) => {
                      if (event?.native?.target) {
                        event.native.target.style.cursor = elements?.length ? 'pointer' : 'default';
                      }
                    },
                    plugins: {
                      doughnutCenterText: {
                        total: stockCategorias.data?.total_unidades ?? 0,
                      },
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (ctx) => {
                            const cat = categoriasLista[ctx.dataIndex];
                            const pct = formatNumber(cat?.porcentaje ?? 0, 1);
                            return ` ${ctx.label}: ${formatNumber(ctx.raw || 0)} u. (${pct} %)`;
                          },
                          afterLabel: (ctx) => {
                            const cat = categoriasLista[ctx.dataIndex];
                            if (cat?.nombre === 'Otras' && cat.incluye?.length) {
                              return `Incluye: ${cat.incluye
                                .map((item) => `${item.nombre} (${formatNumber(item.unidades)} u.)`)
                                .join(', ')}`;
                            }
                            return '';
                          },
                        },
                      },
                    },
                  }}
                />
              </div>

              {/* Leyenda ordenada de mayor a menor con unidades, % y click a Inventario */}
              <ul className="space-y-1.5 border-t border-line pt-3">
                {categoriasLista.map((cat, idx) => {
                  const tituloTooltip =
                    cat.nombre === 'Otras' && cat.incluye?.length
                      ? `Incluye: ${cat.incluye
                          .map(
                            (i) =>
                              `${i.nombre} (${formatNumber(i.unidades)} u. · ${formatNumber(i.porcentaje, 1)} %)`
                          )
                          .join(', ')}`
                      : `Filtrar inventario por ${cat.nombre}`;

                  return (
                    <li key={cat.id_categoria ?? `otras-${idx}`}>
                      <button
                        type="button"
                        onClick={() => navegarCategoriaInventario(cat)}
                        title={tituloTooltip}
                        className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-peach-light/60 transition"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: coloresCategorias[idx] }}
                          />
                          <span className="font-semibold text-wine truncate">{cat.nombre}</span>
                        </span>
                        <span className="font-bold text-muted shrink-0 tabular-nums">
                          {formatNumber(cat.unidades)} u. · {formatNumber(cat.porcentaje, 1)} %
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Columna 3: Prendas más vendidas (Top 10 horizontal con etiquetas al final y click al detalle) */}
        <div className="col-span-12 md:col-span-12 lg:col-span-4 card-boutique p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-bold text-wine">Prendas más vendidas</h2>
                <span className="rounded-full bg-peach-light border border-line px-2 py-0.5 text-[10px] font-bold text-primary">
                  {etiquetaPeriodo}
                </span>
              </div>
              <p className="text-xs text-muted">Top 10 · Clic en una barra para ver detalle</p>
            </div>
          </div>

          {topPrendas.loading ? (
            <div className="flex-1 min-h-[260px] animate-pulse rounded-xl bg-peach-light/60" />
          ) : topPrendas.error ? (
            <CardError mensaje="No se pudo cargar el ranking de prendas." />
          ) : topPrendasLista.length === 0 ? (
            <CardEmpty mensaje="Aún no hay ventas en este periodo." />
          ) : (
            <div
              className="flex-1"
              style={{ minHeight: `${Math.max(260, topPrendasLista.length * 36)}px` }}
            >
              <Bar
                data={topPrendasChart}
                plugins={[barEndLabelsPlugin]}
                options={{
                  indexAxis: 'y',
                  responsive: true,
                  maintainAspectRatio: false,
                  layout: { padding: { right: 44 } },
                  onClick: (_event, elements) => {
                    if (!elements?.length) return;
                    const prenda = topPrendasLista[elements[0].index];
                    if (prenda?.id_producto) {
                      navigate(`/productos/${prenda.id_producto}`);
                    }
                  },
                  onHover: (event, elements) => {
                    if (event?.native?.target) {
                      event.native.target.style.cursor = elements?.length ? 'pointer' : 'default';
                    }
                  },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        title: (items) => {
                          const idx = items?.[0]?.dataIndex;
                          return topPrendasLista[idx]?.nombre || '';
                        },
                        label: (ctx) => ` ${formatNumber(ctx.raw)} u. vendidas`,
                      },
                    },
                  },
                  scales: {
                    x: {
                      display: false,
                      beginAtZero: true,
                      grid: { display: false },
                    },
                    y: {
                      ticks: {
                        autoSkip: false,
                        color: '#4A1F2A',
                        font: { size: 11, weight: '600', family: '"Plus Jakarta Sans", sans-serif' },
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

      {/* FILA 3: Ventas por método de pago + Prendas por reponer */}
      <section className="grid grid-cols-12 gap-5 items-stretch">
        {/* Ventas por método de pago (solo Efectivo y QR / Banco) */}
        <div className="col-span-12 md:col-span-6 card-boutique p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-bold text-wine">
                  Ventas por método de pago
                </h2>
                <span className="rounded-full bg-peach-light border border-line px-2 py-0.5 text-[10px] font-bold text-primary">
                  {etiquetaPeriodo}
                </span>
              </div>
              <p className="text-xs text-muted">Distribución entre Efectivo y QR / Banco</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-peach-light border border-line text-primary flex items-center justify-center shrink-0">
              <Banknote className="w-4 h-4" />
            </div>
          </div>

          {metodosPago.loading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-14 rounded-xl bg-peach-light/60" />
              <div className="h-14 rounded-xl bg-peach-light/60" />
            </div>
          ) : metodosPago.error ? (
            <CardError mensaje="No se pudo cargar el desglose por método de pago." />
          ) : (metodosPago.data?.total ?? 0) <= 0 ? (
            <CardEmpty mensaje="Aún no hay cobros en este periodo." />
          ) : (
            <div className="space-y-3.5">
              {(metodosPago.data?.metodos || []).map((m) => {
                const Icono = m.metodo === 'qr' ? QrCode : Banknote;
                return (
                  <div key={m.metodo} className="rounded-xl bg-appBg border border-line p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icono className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-sm font-bold text-wine">{m.label}</span>
                        <span className="text-xs text-muted">({formatNumber(m.cantidad)})</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold text-primary">
                          {formatMoney(m.monto)}
                        </span>
                        <span className="ml-2 text-xs font-bold text-muted">
                          {formatNumber(m.porcentaje, 1)} %
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-peach-light overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, m.porcentaje))}%`,
                          backgroundColor: m.metodo === 'qr' ? '#DB5F84' : '#C82471',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Prendas por reponer (5 más urgentes, agotadas primero) */}
        <div className="col-span-12 md:col-span-6 card-boutique p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-bold text-wine">Prendas por reponer</h2>
                <span className="rounded-full bg-white border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                  Actual
                </span>
              </div>
              <p className="text-xs text-muted">Las 5 variantes más urgentes (agotadas primero)</p>
            </div>
            <Link
              to="/productos/inventario?estado_stock=critico"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0"
            >
              Ver inventario <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {porReponer.loading ? (
            <div className="space-y-2.5 animate-pulse">
              {[...Array(5)].map((_, idx) => (
                <div key={idx} className="h-10 rounded-xl bg-peach-light/60" />
              ))}
            </div>
          ) : porReponer.error ? (
            <CardError mensaje="No se pudieron cargar las prendas por reponer." />
          ) : (porReponer.data?.variantes || []).length === 0 ? (
            <CardEmpty mensaje="Todas las prendas superan el stock mínimo." />
          ) : (
            <ul className="divide-y divide-line">
              {porReponer.data.variantes.map((v) => (
                <li key={v.id_variante}>
                  <Link
                    to={`/productos/inventario?buscar=${encodeURIComponent(v.codigo_sku)}&abrir=${v.id_producto}`}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-peach-light/40 rounded-lg px-2 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-wine truncate">{v.prenda}</p>
                      <p className="text-xs text-muted truncate">
                        {v.categoria} · Talla {v.talla} · {v.color}
                      </p>
                    </div>
                    <Badge variante={v.estado === 'agotado' ? 'danger' : 'warning'}>
                      {v.estado === 'agotado'
                        ? 'Agotado (0 u.)'
                        : `${formatNumber(v.stock_actual)} / mín. ${formatNumber(v.stock_minimo)} u.`}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* FILA 4: Gráfico grande Ingresos vs Compras (6 meses) */}
      <section className="grid grid-cols-12 gap-5">
        <div className="col-span-12 card-boutique p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif text-lg font-bold text-wine">
                  Ingresos vs Compras (últimos 6 meses)
                </h2>
                {!ingresosCompras.loading &&
                  !ingresosCompras.error &&
                  !ingresosCompras.data?.tiene_compras &&
                  ingresosCompras.data?.tiene_ingresos && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-appBg border border-line px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                      <PackageOpen className="w-3 h-3" /> Sin compras registradas
                    </span>
                  )}
              </div>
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

      {/* FILA 5: Últimas ventas (5 filas) */}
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
