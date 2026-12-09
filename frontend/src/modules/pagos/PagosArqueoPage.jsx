import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Download,
  Layers,
  Lock,
  LockOpen,
  QrCode,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { extractApiError, formatDate, formatMoney } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import AbrirCajaModal from './components/AbrirCajaModal';
import CerrarCajaModal from './components/CerrarCajaModal';
import MovimientosCajaTab from './components/MovimientosCajaTab';
import ApartadosAbonosTab from './components/ApartadosAbonosTab';
import DevolucionesCambiosTab from './components/DevolucionesCambiosTab';
import HistorialArqueosTab from './components/HistorialArqueosTab';
import AuditoriaCajaTab from './components/AuditoriaCajaTab';

const TABS = [
  { id: 'jornada', label: 'Jornada Actual (Pagos)' },
  { id: 'movimientos', label: 'Ingresos / Egresos' },
  { id: 'apartados', label: 'Apartados y Abonos' },
  { id: 'devoluciones', label: 'Devoluciones y Cambios' },
  { id: 'historial', label: 'Historial de Arqueos' },
  { id: 'auditoria', label: 'Auditoría' },
];

export default function PagosArqueoPage() {
  const { esAdmin } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('jornada');
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [caja, setCaja] = useState(null);
  const [otraCajaAbierta, setOtraCajaAbierta] = useState(null);
  const [cajaDiaAnterior, setCajaDiaAnterior] = useState(false);
  const [resumen, setResumen] = useState(null);
  const [pagos, setPagos] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [apartados, setApartados] = useState([]);

  const [metodoFiltro, setMetodoFiltro] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('');

  const [modalAbrir, setModalAbrir] = useState(false);
  const [modalCerrar, setModalCerrar] = useState(false);

  const [modalForzarCierre, setModalForzarCierre] = useState(false);
  const [motivoForzado, setMotivoForzado] = useState('');
  const [forzando, setForzando] = useState(false);

  const [pagoVerificar, setPagoVerificar] = useState(null);
  const [refVerificar, setRefVerificar] = useState('');
  const [verificando, setVerificando] = useState(false);

  const [ultimoArqueoCerrado, setUltimoArqueoCerrado] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setErrorCarga('');
    try {
      const res = await api.get('/cajas/actual', {
        params: {
          metodo: metodoFiltro || undefined,
          estado: estadoFiltro || undefined,
        },
      });
      setCaja(res.data.caja);
      setOtraCajaAbierta(res.data.otra_caja_abierta);
      setCajaDiaAnterior(Boolean(res.data.caja_dia_anterior_sin_cerrar));
      setResumen(res.data.resumen);
      setPagos(res.data.pagos || []);
      setMovimientos(res.data.movimientos || []);
      setDevoluciones(res.data.devoluciones || []);
      setApartados(res.data.apartados_pendientes || []);
    } catch (err) {
      const msg = extractApiError(err, 'No se pudo cargar el arqueo diario de caja.');
      setErrorCarga(msg);
      toast.error(msg);
    } finally {
      setCargando(false);
    }
  }, [metodoFiltro, estadoFiltro]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const descargarPdfCaja = async (cajaObj) => {
    try {
      const res = await api.get(`/cajas/${cajaObj.id_caja}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${cajaObj.codigo_arqueo || `ARQ-${cajaObj.id_caja}`}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo descargar el PDF.'));
    }
  };

  const confirmarCierreForzado = async (e) => {
    e.preventDefault();
    const idTarget = caja?.id_caja || otraCajaAbierta?.id_caja;
    if (!idTarget) return;
    setForzando(true);
    try {
      const res = await api.post(`/cajas/${idTarget}/forzar-cierre`, {
        motivo_cierre_forzado: motivoForzado,
      });
      toast.exito(res.data.message);
      setModalForzarCierre(false);
      setMotivoForzado('');
      setUltimoArqueoCerrado(res.data.caja);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo forzar el cierre.'));
    } finally {
      setForzando(false);
    }
  };

  const confirmarVerificacion = async (e) => {
    e.preventDefault();
    if (!pagoVerificar) return;
    setVerificando(true);
    try {
      const res = await api.patch(`/pagos/${pagoVerificar.id_pago}/verificar`, {
        referencia: refVerificar.trim() || null,
      });
      toast.exito(res.data.message);
      setPagoVerificar(null);
      setRefVerificar('');
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo verificar el pago.'));
    } finally {
      setVerificando(false);
    }
  };

  const totales = resumen?.totales_por_metodo || {};
  const indicadores = resumen?.indicadores || {};
  const alertas = resumen?.alertas || {};
  const pagosMixtos = resumen?.pagos_mixtos || { cantidad: 0, total: 0 };

  const resumenMetodos = [
    { key: 'efectivo', label: 'Efectivo', icono: Banknote },
    { key: 'qr', label: 'QR / Banco', icono: QrCode },
    { key: 'tarjeta', label: 'Tarjeta', icono: CreditCard },
    { key: 'transferencia', label: 'Transferencia', icono: Wallet },
  ];

  return (
    <div className="space-y-5">
      {/* Cabecera de estado de caja */}
      <div className="card-boutique p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-white via-appBg to-peach-light/40">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold text-wine">Arqueo Diario y Control de Caja</h1>
            {caja ? (
              <Badge variante={caja.estado === 'reabierta' ? 'warning' : 'success'}>
                {caja.estado === 'reabierta' ? 'Caja Reabierta' : 'Caja Abierta'}
              </Badge>
            ) : (
              <Badge variante="danger">Caja Cerrada</Badge>
            )}
          </div>

          {caja ? (
            <p className="text-xs sm:text-sm text-muted">
              Sucursal: <strong className="text-wine">{caja.sucursal}</strong> · Abierta por{' '}
              <strong className="text-wine">{caja.usuario_apertura?.nombre_completo}</strong> desde{' '}
              <strong className="text-wine">{formatDate(caja.fecha_apertura, true)}</strong> · Fondo inicial:{' '}
              <strong className="text-primary">{formatMoney(caja.fondo_inicial)}</strong>
            </p>
          ) : otraCajaAbierta ? (
            <p className="text-xs sm:text-sm text-warning font-semibold">
              Hay una caja abierta en {otraCajaAbierta.sucursal} por {otraCajaAbierta.responsable} (desde{' '}
              {formatDate(otraCajaAbierta.fecha_apertura, true)}). Solo puedes ver tus propias cajas.
            </p>
          ) : (
            <p className="text-xs sm:text-sm text-muted">
              No hay una jornada de caja abierta. Abre caja para iniciar el conteo diario desde Bs 0,00.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {ultimoArqueoCerrado && (
            <button
              type="button"
              onClick={() => descargarPdfCaja(ultimoArqueoCerrado)}
              className="btn-outline-boutique"
            >
              <Download className="w-4 h-4" /> Descargar PDF ({ultimoArqueoCerrado.codigo_arqueo})
            </button>
          )}

          {!caja && !otraCajaAbierta && (
            <button type="button" onClick={() => setModalAbrir(true)} className="btn-boutique">
              <LockOpen className="w-4 h-4" /> Abrir caja
            </button>
          )}

          {caja && (
            <>
              <button
                type="button"
                onClick={() => descargarPdfCaja(caja)}
                className="btn-outline-boutique"
              >
                <Download className="w-4 h-4" /> Vista previa PDF
              </button>
              <button type="button" onClick={() => setModalCerrar(true)} className="btn-boutique">
                <Lock className="w-4 h-4" /> Cerrar caja
              </button>
            </>
          )}
        </div>
      </div>

      {/* Aviso único de error al cargar la jornada */}
      {errorCarga && !cargando && (
        <div
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-danger">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm font-semibold">{errorCarga}</p>
          </div>
          <button
            type="button"
            onClick={cargar}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-danger/30 px-4 py-1.5 text-xs font-bold text-danger hover:bg-danger hover:text-white transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reintentar
          </button>
        </div>
      )}

      {/* Aviso de caja de día anterior sin cerrar */}
      {cajaDiaAnterior && (
        <div className="rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-danger">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-bold">Quedó una caja abierta de un día anterior sin cerrar.</p>
              <p>
                No se permiten nuevas ventas ni nuevas aperturas hasta que un administrador fuerce el cierre de esa jornada.
              </p>
            </div>
          </div>
          {esAdmin && caja && (
            <button
              type="button"
              onClick={() => setModalForzarCierre(true)}
              className="rounded-full bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90 transition"
            >
              Forzar cierre (Admin)
            </button>
          )}
        </div>
      )}

      {/* Alerta visual de pagos pendientes de verificar */}
      {(alertas.pagos_pendientes_verificar || 0) > 0 && (
        <div className="rounded-2xl border border-warning/40 bg-warning-bg px-4 py-3 flex items-center gap-2.5 text-warning text-xs sm:text-sm">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>
            Tienes <strong>{alertas.pagos_pendientes_verificar}</strong> pago(s) por QR o Transferencia sin número de referencia o pendientes de verificar en la jornada actual.
          </span>
        </div>
      )}

      {/* Tarjetas por método del día (arrancan en Bs 0,00) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {resumenMetodos.map((m) => {
          const Icono = m.icono;
          return (
            <div key={m.key} className="card-boutique p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-muted">{m.label}</p>
                <p className="text-lg sm:text-xl font-extrabold text-primary mt-0.5">
                  {formatMoney(totales[m.key] || 0)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-peach-light border border-line flex items-center justify-center text-primary shrink-0">
                <Icono className="w-5 h-5" />
              </div>
            </div>
          );
        })}

        <div className="col-span-2 lg:col-span-1 card-boutique p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase text-muted">Pagos Mixtos</p>
            <p className="text-lg sm:text-xl font-extrabold text-wine mt-0.5">
              {pagosMixtos.cantidad} ({formatMoney(pagosMixtos.total)})
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-peach-light border border-line flex items-center justify-center text-wine shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Indicadores del día */}
      {caja && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card-boutique p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Total Vendido Hoy</p>
            <p className="text-lg font-extrabold text-wine">{formatMoney(indicadores.total_vendido || 0)}</p>
          </div>
          <div className="card-boutique p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">N.º Ventas / Ticket Prom.</p>
            <p className="text-lg font-extrabold text-wine">
              {indicadores.numero_ventas || 0} · {formatMoney(indicadores.ticket_promedio || 0)}
            </p>
          </div>
          <div className="card-boutique p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Descuentos Aplicados</p>
            <p className="text-lg font-extrabold text-primary">{formatMoney(indicadores.descuentos_aplicados || 0)}</p>
          </div>
          <div className="card-boutique p-3.5">
            <p className="text-[11px] font-bold uppercase text-muted">Efectivo Esperado en Caja</p>
            <p className="text-lg font-extrabold text-success">{formatMoney(resumen?.efectivo_esperado || 0)}</p>
          </div>
        </div>
      )}

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition ${
              tab === t.id
                ? 'bg-grad-accent text-white shadow-sm'
                : 'bg-white border border-line text-wine hover:bg-peach-light'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Contenido según pestaña */}
      {tab === 'jornada' && (
        <div className="space-y-4">
          {caja && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Ventas por vendedor */}
              <div className="card-boutique p-4 space-y-2">
                <h4 className="font-serif text-sm font-bold text-wine flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-primary" /> Ventas por Vendedor
                </h4>
                {(indicadores.ventas_por_vendedor || []).length === 0 ? (
                  <p className="text-xs text-muted">Aún no hay ventas hoy.</p>
                ) : (
                  indicadores.ventas_por_vendedor.map((v) => (
                    <div key={v.id_usuario} className="flex justify-between text-xs border-b border-line/50 pb-1">
                      <span className="text-wine font-semibold">{v.vendedor} ({v.cantidad})</span>
                      <span className="font-bold text-primary">{formatMoney(v.total)}</span>
                    </div>
                  ))
                )}
              </div>

              {/* Prendas más vendidas */}
              <div className="card-boutique p-4 space-y-2">
                <h4 className="font-serif text-sm font-bold text-wine">Prendas Más Vendidas Hoy</h4>
                {(indicadores.prendas_mas_vendidas || []).length === 0 ? (
                  <p className="text-xs text-muted">Sin registros aún.</p>
                ) : (
                  indicadores.prendas_mas_vendidas.map((p) => (
                    <div key={p.id_producto} className="flex justify-between text-xs border-b border-line/50 pb-1">
                      <span className="text-wine truncate pr-2">{p.nombre} ({p.cantidad} u.)</span>
                      <span className="font-bold text-primary shrink-0">{formatMoney(p.total)}</span>
                    </div>
                  ))
                )}
              </div>

              {/* Categorías más vendidas */}
              <div className="card-boutique p-4 space-y-2">
                <h4 className="font-serif text-sm font-bold text-wine">Categorías del Día</h4>
                {(indicadores.categorias_mas_vendidas || []).length === 0 ? (
                  <p className="text-xs text-muted">Sin registros aún.</p>
                ) : (
                  indicadores.categorias_mas_vendidas.map((c) => (
                    <div key={c.id_categoria} className="flex justify-between text-xs border-b border-line/50 pb-1">
                      <span className="text-wine">{c.nombre} ({c.cantidad} u.)</span>
                      <span className="font-bold text-primary">{formatMoney(c.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Filtros de pagos de la jornada */}
          <div className="card-boutique p-4 flex flex-wrap gap-3">
            <select
              value={metodoFiltro}
              onChange={(e) => setMetodoFiltro(e.target.value)}
              className="input-boutique sm:w-52"
            >
              <option value="">Todos los métodos</option>
              <option value="efectivo">Efectivo</option>
              <option value="qr">QR</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </select>

            <select
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value)}
              className="input-boutique sm:w-48"
            >
              <option value="">Todos los estados</option>
              <option value="completado">Completado</option>
              <option value="reembolsado">Anulado / Reembolsado</option>
            </select>

            {(metodoFiltro || estadoFiltro) && (
              <button
                type="button"
                onClick={() => {
                  setMetodoFiltro('');
                  setEstadoFiltro('');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light"
              >
                <X className="w-4 h-4" /> Limpiar
              </button>
            )}
          </div>

          {/* Tabla de pagos del día */}
          <div className="card-boutique overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
                  <tr>
                    <th className="px-4 py-3.5">Hora</th>
                    <th className="px-4 py-3.5">Factura</th>
                    <th className="px-4 py-3.5">Clienta</th>
                    <th className="px-4 py-3.5">Tipo</th>
                    <th className="px-4 py-3.5">Método</th>
                    <th className="px-4 py-3.5">Referencia</th>
                    <th className="px-4 py-3.5 text-right">Monto</th>
                    <th className="px-4 py-3.5 text-center">Estado / Verif.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {cargando ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-muted">
                        Cargando jornada...
                      </td>
                    </tr>
                  ) : errorCarga ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center">
                        <p className="text-sm font-semibold text-danger mb-3">{errorCarga}</p>
                        <button
                          type="button"
                          onClick={cargar}
                          className="btn-outline-boutique inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Reintentar
                        </button>
                      </td>
                    </tr>
                  ) : pagos.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <EmptyState icono={CreditCard} titulo="Sin pagos en la jornada actual" />
                      </td>
                    </tr>
                  ) : (
                    pagos.map((p) => {
                      const faltaVerificar =
                        p.estado === 'completado' &&
                        ['qr', 'transferencia'].includes(p.metodo) &&
                        (!p.verificado || !p.referencia);
                      return (
                        <tr key={p.id_pago} className="hover:bg-peach-light/30 transition">
                          <td className="px-4 py-3.5 text-xs text-muted">{formatDate(p.fecha_pago, true)}</td>
                          <td className="px-4 py-3.5 font-mono font-bold text-wine">
                            #{p.venta?.numero_factura || '-'}
                          </td>
                          <td className="px-4 py-3.5 text-wine">
                            {p.venta?.cliente
                              ? `${p.venta.cliente.nombre} ${p.venta.cliente.apellido}`
                              : 'Público General'}
                          </td>
                          <td className="px-4 py-3.5 text-xs capitalize text-muted">
                            {(p.tipo_pago || 'venta').replace(/_/g, ' ')}
                          </td>
                          <td className="px-4 py-3.5 capitalize font-semibold text-wine">{p.metodo}</td>
                          <td className="px-4 py-3.5 text-xs text-muted">
                            {p.referencia || (faltaVerificar ? <span className="text-danger font-bold">Sin ref.</span> : '-')}
                          </td>
                          <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                            {formatMoney(p.monto)}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <Badge variante={p.estado === 'completado' ? 'success' : 'danger'}>
                                {p.estado}
                              </Badge>
                              {faltaVerificar && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPagoVerificar(p);
                                    setRefVerificar(p.referencia || '');
                                  }}
                                  title="Verificar referencia QR/Transferencia"
                                  className="inline-flex items-center gap-1 rounded-lg border border-warning bg-warning-bg px-2 py-1 text-[11px] font-bold text-warning hover:opacity-85"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Verificar
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'movimientos' && (
        <MovimientosCajaTab cajaAbierta={Boolean(caja)} movimientos={movimientos} onActualizado={cargar} />
      )}

      {tab === 'apartados' && (
        <ApartadosAbonosTab cajaAbierta={Boolean(caja)} apartados={apartados} onActualizado={cargar} />
      )}

      {tab === 'devoluciones' && (
        <DevolucionesCambiosTab cajaAbierta={Boolean(caja)} devoluciones={devoluciones} onActualizado={cargar} />
      )}

      {tab === 'historial' && <HistorialArqueosTab esAdmin={esAdmin} onReabierta={cargar} />}

      {tab === 'auditoria' && <AuditoriaCajaTab esAdmin={esAdmin} />}

      {/* Modales */}
      <AbrirCajaModal
        abierto={modalAbrir}
        onClose={() => setModalAbrir(false)}
        onSuccess={cargar}
      />

      {caja && (
        <CerrarCajaModal
          abierto={modalCerrar}
          onClose={() => setModalCerrar(false)}
          caja={caja}
          resumen={resumen}
          onSuccess={(cajaCerrada) => {
            setUltimoArqueoCerrado(cajaCerrada);
            cargar();
          }}
        />
      )}

      <Modal
        abierto={modalForzarCierre}
        onClose={() => setModalForzarCierre(false)}
        titulo="Forzar Cierre de Caja Pendiente"
        subtitulo="Acción exclusiva de Administrador para destrabar la apertura del nuevo día."
        size="sm"
      >
        <form onSubmit={confirmarCierreForzado} className="space-y-4">
          <div>
            <label className="label-boutique">Motivo del cierre forzado</label>
            <textarea
              rows={3}
              value={motivoForzado}
              onChange={(e) => setMotivoForzado(e.target.value)}
              placeholder="Ej. El cajero olvidó cerrar turno ayer; se cierra con saldo esperado."
              className="input-boutique"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalForzarCierre(false)} className="btn-outline-boutique">
              Cancelar
            </button>
            <button type="submit" className="btn-boutique" disabled={forzando}>
              {forzando ? 'Cerrando...' : 'Confirmar Cierre Forzado'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        abierto={Boolean(pagoVerificar)}
        onClose={() => setPagoVerificar(null)}
        titulo={`Verificar Pago #${pagoVerificar?.id_pago || ''}`}
        subtitulo="Registra el número de comprobante o confirma la verificación bancaria."
        size="sm"
      >
        <form onSubmit={confirmarVerificacion} className="space-y-4">
          <div>
            <label className="label-boutique">N° de Referencia / Comprobante</label>
            <input
              type="text"
              value={refVerificar}
              onChange={(e) => setRefVerificar(e.target.value)}
              placeholder="Ej. QR-BNB-451200"
              className="input-boutique"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPagoVerificar(null)} className="btn-outline-boutique">
              Cancelar
            </button>
            <button type="submit" className="btn-boutique" disabled={verificando}>
              {verificando ? 'Verificando...' : 'Marcar como Verificado'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
