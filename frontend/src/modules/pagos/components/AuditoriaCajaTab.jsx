import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, Eye, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import api from '../../../api/client';
import { extractApiError, formatDate } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';
import Badge from '../../../components/ui/Badge';
import Pagination from '../../../components/ui/Pagination';
import Modal from '../../../components/ui/Modal';
import EmptyState from '../../../components/ui/EmptyState';

function obtenerHoyBoliviaISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseISODateUTC(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatUTCDateISO(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sumarDiasISO(iso, dias) {
  const dt = parseISODateUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + dias);
  return formatUTCDateISO(dt);
}

function obtenerRangoSemana(fechaISO) {
  const dt = parseISODateUTC(fechaISO);
  // getUTCDay(): 0 = domingo, 1 = lunes ... 6 = sábado
  const dia = dt.getUTCDay();
  const offsetLunes = dia === 0 ? -6 : 1 - dia;
  const lunes = new Date(dt);
  lunes.setUTCDate(dt.getUTCDate() + offsetLunes);
  const domingo = new Date(lunes);
  domingo.setUTCDate(lunes.getUTCDate() + 6);

  return {
    inicio: formatUTCDateISO(lunes),
    fin: formatUTCDateISO(domingo),
  };
}

function obtenerCodigoSemanaISO(lunesISO) {
  const dt = parseISODateUTC(lunesISO);
  const jueves = new Date(dt);
  jueves.setUTCDate(dt.getUTCDate() + 3);
  const anioISO = jueves.getUTCFullYear();
  const primerEnero = new Date(Date.UTC(anioISO, 0, 1));
  const dias = Math.floor((jueves - primerEnero) / 86400000);
  const semana = Math.floor(dias / 7) + 1;
  return `AUD-${anioISO}-S${String(semana).padStart(2, '0')}`;
}

function formatearFechaCorta(iso) {
  const [y, m, d] = String(iso).split('-');
  return `${d}/${m}/${y}`;
}

export default function AuditoriaCajaTab({ esAdmin = false }) {
  const toast = useToast();

  const hoyBolivia = useMemo(() => obtenerHoyBoliviaISO(), []);
  const semanaActual = useMemo(() => obtenerRangoSemana(hoyBolivia), [hoyBolivia]);

  const [fechaReferencia, setFechaReferencia] = useState(hoyBolivia);
  const semana = useMemo(() => obtenerRangoSemana(fechaReferencia), [fechaReferencia]);
  const codigoSemana = useMemo(() => obtenerCodigoSemanaISO(semana.inicio), [semana.inicio]);
  const esSemanaActual = semana.inicio === semanaActual.inicio;

  const [auditorias, setAuditorias] = useState([]);
  const [meta, setMeta] = useState(null);
  const [accion, setAccion] = useState('');
  const [page, setPage] = useState(1);
  const [cargando, setCargando] = useState(true);

  const [exportando, setExportando] = useState('');
  const [previewPdf, setPreviewPdf] = useState(null);

  useEffect(() => {
    return () => {
      if (previewPdf?.url) {
        window.URL.revokeObjectURL(previewPdf.url);
      }
    };
  }, [previewPdf]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/cajas/auditoria', {
        params: {
          accion: accion || undefined,
          fecha_inicio: semana.inicio,
          fecha_fin: semana.fin,
          page,
        },
      });
      setAuditorias(res.data.auditorias?.data || []);
      setMeta(res.data.auditorias);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar la bitácora de auditoría.'));
    } finally {
      setCargando(false);
    }
  }, [accion, semana.inicio, semana.fin, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const moverSemana = (deltaDias) => {
    setFechaReferencia((prev) => sumarDiasISO(prev, deltaDias));
    setPage(1);
  };

  const irASemanaActual = () => {
    setFechaReferencia(hoyBolivia);
    setPage(1);
  };

  const nombreArchivoBase = `${codigoSemana}_${semana.inicio}_al_${semana.fin}`;

  const dispararDescargaBlob = (url, nombre) => {
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', nombre);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const abrirVistaPreviaPdf = async () => {
    setExportando('preview');
    try {
      const res = await api.get('/cajas/auditoria/semanal/pdf', {
        params: { fecha_inicio: semana.inicio, preview: 1 },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      setPreviewPdf({ url, nombre: `${nombreArchivoBase}.pdf` });
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo generar la vista previa del informe.'));
    } finally {
      setExportando('');
    }
  };

  const descargarPdfSemanal = async () => {
    setExportando('pdf');
    try {
      const res = await api.get('/cajas/auditoria/semanal/pdf', {
        params: { fecha_inicio: semana.inicio },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      dispararDescargaBlob(url, `${nombreArchivoBase}.pdf`);
      window.URL.revokeObjectURL(url);
      toast.exito(`Informe ${nombreArchivoBase}.pdf descargado.`);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo descargar el PDF del informe.'));
    } finally {
      setExportando('');
    }
  };

  const exportarExcelSemanal = async () => {
    setExportando('excel');
    try {
      const res = await api.get('/cajas/auditoria/semanal/excel', {
        params: { fecha_inicio: semana.inicio },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(
        new Blob([res.data], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        })
      );
      dispararDescargaBlob(url, `${nombreArchivoBase}.xlsx`);
      window.URL.revokeObjectURL(url);
      toast.exito(`Excel ${nombreArchivoBase}.xlsx descargado.`);
      cargar();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo exportar el informe a Excel.'));
    } finally {
      setExportando('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="card-boutique p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-bold text-wine">Bitácora de Auditoría de Caja</h3>
            <p className="text-xs text-muted">
              Registro histórico de aperturas, cierres, reaperturas, anulaciones y movimientos (hora de Bolivia).
            </p>
          </div>

          {esAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(exportando)}
                onClick={abrirVistaPreviaPdf}
                className="btn-outline-boutique"
              >
                <Eye className="w-4 h-4" />
                {exportando === 'preview' ? 'Generando...' : 'Vista previa'}
              </button>
              <button
                type="button"
                disabled={Boolean(exportando)}
                onClick={exportarExcelSemanal}
                className="btn-outline-boutique"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportando === 'excel' ? 'Exportando...' : 'Exportar a Excel'}
              </button>
              <button
                type="button"
                disabled={Boolean(exportando)}
                onClick={descargarPdfSemanal}
                className="btn-boutique"
              >
                <Download className="w-4 h-4" />
                {exportando === 'pdf' ? 'Descargando...' : 'Descargar PDF'}
              </button>
            </div>
          )}
        </div>

        {/* Selector de semana (Lunes a Domingo) + Filtro de acción */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line/70">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-line bg-appBg/60 p-1 gap-1">
              <button
                type="button"
                onClick={() => moverSemana(-7)}
                title="Semana anterior"
                aria-label="Semana anterior"
                className="w-8 h-8 rounded-lg bg-white border border-line flex items-center justify-center text-wine hover:bg-peach-light hover:text-primary transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="px-2.5 py-1 flex items-center gap-2 text-xs">
                <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="font-bold text-wine">
                  Lun {formatearFechaCorta(semana.inicio)} – Dom {formatearFechaCorta(semana.fin)}
                </span>
                <span className="font-mono text-[11px] font-bold text-primary">
                  ({codigoSemana})
                </span>
              </div>

              <button
                type="button"
                onClick={() => moverSemana(7)}
                title="Semana siguiente"
                aria-label="Semana siguiente"
                className="w-8 h-8 rounded-lg bg-white border border-line flex items-center justify-center text-wine hover:bg-peach-light hover:text-primary transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <input
              type="date"
              aria-label="Elegir fecha para seleccionar semana"
              value={fechaReferencia}
              onChange={(e) => {
                if (!e.target.value) return;
                setFechaReferencia(e.target.value);
                setPage(1);
              }}
              className="input-boutique py-1.5 w-40 text-xs"
            />

            {esSemanaActual ? (
              <Badge variante="success">Semana actual</Badge>
            ) : (
              <button
                type="button"
                onClick={irASemanaActual}
                className="rounded-xl border border-primary/40 bg-peach-light/60 px-3 py-1.5 text-xs font-bold text-primary hover:bg-grad-accent hover:text-white transition"
              >
                Ir a semana actual
              </button>
            )}
          </div>

          <select
            value={accion}
            onChange={(e) => {
              setAccion(e.target.value);
              setPage(1);
            }}
            className="input-boutique sm:w-56"
          >
            <option value="">Todas las acciones</option>
            <option value="apertura">Apertura</option>
            <option value="cierre">Cierre</option>
            <option value="cierre_forzado">Cierre forzado</option>
            <option value="reapertura">Reapertura</option>
            <option value="anulacion_venta">Anulación de venta</option>
            <option value="devolucion">Devolución</option>
            <option value="cambio">Cambio de prenda</option>
            <option value="movimiento_caja">Movimiento de caja</option>
            <option value="abono_apartado">Abono de apartado</option>
            <option value="informe_generado">Informe generado</option>
          </select>
        </div>
      </div>

      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted">
                    Cargando auditoría...
                  </td>
                </tr>
              ) : auditorias.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <EmptyState
                      icono={ShieldCheck}
                      titulo="Sin eventos de auditoría en esta semana"
                      descripcion={`Periodo: ${formatearFechaCorta(semana.inicio)} al ${formatearFechaCorta(semana.fin)}`}
                    />
                  </td>
                </tr>
              ) : (
                auditorias.map((a) => (
                  <tr key={a.id_auditoria} className="hover:bg-peach-light/30">
                    <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                      {formatDate(a.created_at, true)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variante="primary">{a.accion.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-wine whitespace-nowrap">
                      {a.usuario ? `${a.usuario.nombre} ${a.usuario.apellido}` : '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-wine">{a.detalle}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Modal Vista Previa PDF */}
      <Modal
        abierto={Boolean(previewPdf)}
        onClose={() => setPreviewPdf(null)}
        titulo={`Vista previa · ${codigoSemana}`}
        subtitulo={`Informe semanal del ${formatearFechaCorta(semana.inicio)} al ${formatearFechaCorta(semana.fin)}`}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPreviewPdf(null)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light"
            >
              Cerrar
            </button>
            {previewPdf && (
              <button
                type="button"
                onClick={() => dispararDescargaBlob(previewPdf.url, previewPdf.nombre)}
                className="btn-boutique"
              >
                <Download className="w-4 h-4" /> Descargar PDF
              </button>
            )}
          </>
        }
      >
        {previewPdf && (
          <iframe
            src={previewPdf.url}
            title={previewPdf.nombre}
            className="w-full h-[68vh] rounded-xl border border-line bg-white"
          />
        )}
      </Modal>
    </div>
  );
}
