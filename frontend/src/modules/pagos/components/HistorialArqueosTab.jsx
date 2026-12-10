import { useCallback, useEffect, useState } from 'react';
import { Download, History, LockOpen, X } from 'lucide-react';
import api from '../../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';
import Badge from '../../../components/ui/Badge';
import Pagination from '../../../components/ui/Pagination';
import Modal from '../../../components/ui/Modal';
import EmptyState from '../../../components/ui/EmptyState';

export default function HistorialArqueosTab({ esAdmin, onReabierta }) {
  const toast = useToast();

  const [cajas, setCajas] = useState([]);
  const [meta, setMeta] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [estado, setEstado] = useState('');
  const [idUsuario, setIdUsuario] = useState('');
  const [page, setPage] = useState(1);

  const [cajaReabrir, setCajaReabrir] = useState(null);
  const [motivoReapertura, setMotivoReapertura] = useState('');
  const [reabriendo, setReabriendo] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/cajas/historial', {
        params: {
          fecha_desde: fechaDesde || undefined,
          fecha_hasta: fechaHasta || undefined,
          estado: estado || undefined,
          id_usuario: idUsuario || undefined,
          page,
        },
      });
      setCajas(res.data.cajas?.data || []);
      setMeta(res.data.cajas);
      setUsuarios(res.data.usuarios || []);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar el historial de arqueos.'));
    } finally {
      setCargando(false);
    }
  }, [fechaDesde, fechaHasta, estado, idUsuario, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const descargarPdf = async (caja) => {
    try {
      const res = await api.get(`/cajas/${caja.id_caja}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${caja.codigo_arqueo || `ARQ-${caja.id_caja}`}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo descargar el PDF del arqueo.'));
    }
  };

  const confirmarReapertura = async (e) => {
    e.preventDefault();
    if (!cajaReabrir) return;
    setReabriendo(true);
    try {
      const res = await api.post(`/cajas/${cajaReabrir.id_caja}/reabrir`, {
        motivo_reapertura: motivoReapertura,
      });
      toast.exito(res.data.message);
      setCajaReabrir(null);
      setMotivoReapertura('');
      cargar();
      onReabierta?.();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo reabrir la caja.'));
    } finally {
      setReabriendo(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="card-boutique p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="label-boutique">Desde</label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => {
              setFechaDesde(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          />
        </div>

        <div>
          <label className="label-boutique">Hasta</label>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => {
              setFechaHasta(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          />
        </div>

        <div>
          <label className="label-boutique">Estado</label>
          <select
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setPage(1);
            }}
            className="input-boutique"
          >
            <option value="">Todos</option>
            <option value="abierta">Abierta</option>
            <option value="cerrada">Cerrada</option>
            <option value="forzada_cierre">Cierre forzado</option>
            <option value="reabierta">Reabierta</option>
          </select>
        </div>

        {esAdmin && (
          <div>
            <label className="label-boutique">Usuario</label>
            <select
              value={idUsuario}
              onChange={(e) => {
                setIdUsuario(e.target.value);
                setPage(1);
              }}
              className="input-boutique"
            >
              <option value="">Todos los usuarios</option>
              {usuarios.map((u) => (
                <option key={u.id_usuario} value={u.id_usuario}>
                  {u.nombre} {u.apellido}
                </option>
              ))}
            </select>
          </div>
        )}

        {(fechaDesde || fechaHasta || estado || idUsuario) && (
          <div>
            <button
              type="button"
              onClick={() => {
                setFechaDesde('');
                setFechaHasta('');
                setEstado('');
                setIdUsuario('');
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light"
            >
              <X className="w-4 h-4" /> Limpiar
            </button>
          </div>
        )}
      </div>

      {/* Tabla */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5">Código</th>
                <th className="px-4 py-3.5">Fecha Jornada</th>
                <th className="px-4 py-3.5">Apertura / Cierre</th>
                <th className="px-4 py-3.5">Responsable</th>
                <th className="px-4 py-3.5 text-right">Esperado</th>
                <th className="px-4 py-3.5 text-right">Contado</th>
                <th className="px-4 py-3.5 text-right">Diferencia</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-muted">
                    Cargando historial...
                  </td>
                </tr>
              ) : cajas.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState icono={History} titulo="Sin jornadas de arqueo registradas" />
                  </td>
                </tr>
              ) : (
                cajas.map((c) => {
                  const dif = Number(c.diferencia || 0);
                  const cerrada = c.estado === 'cerrada' || c.estado === 'forzada_cierre';
                  return (
                    <tr key={c.id_caja} className="hover:bg-peach-light/30">
                      <td className="px-4 py-3.5 font-mono font-bold text-wine">
                        {c.codigo_arqueo || `#${c.id_caja}`}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-wine font-semibold">
                        {formatDate(c.fecha_jornada)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted">
                        <div>Ap: {formatDate(c.fecha_apertura, true)}</div>
                        <div>Ci: {c.fecha_cierre ? formatDate(c.fecha_cierre, true) : 'En curso'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-wine">
                        {c.usuario_apertura ? `${c.usuario_apertura.nombre} ${c.usuario_apertura.apellido}` : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-right text-wine">
                        {c.total_efectivo_esperado !== null ? formatMoney(c.total_efectivo_esperado) : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-primary">
                        {c.total_efectivo_contado !== null ? formatMoney(c.total_efectivo_contado) : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {c.diferencia !== null ? (
                          <Badge
                            variante={
                              Math.abs(dif) < 0.01 ? 'success' : dif > 0 ? 'warning' : 'danger'
                            }
                          >
                            {c.resultado?.toUpperCase()} {formatMoney(dif)}
                          </Badge>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variante={cerrada ? 'primary' : 'success'}>
                          {c.estado.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => descargarPdf(c)}
                            title="Descargar PDF del arqueo"
                            className="p-2 rounded-lg border border-line text-wine hover:bg-peach-light hover:text-primary transition"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {esAdmin && cerrada && (
                            <button
                              type="button"
                              onClick={() => setCajaReabrir(c)}
                              title="Reabrir caja (Administrador)"
                              className="p-2 rounded-lg border border-line text-warning hover:bg-warning-bg transition"
                            >
                              <LockOpen className="w-4 h-4" />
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
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        abierto={Boolean(cajaReabrir)}
        onClose={() => setCajaReabrir(null)}
        titulo={`Reabrir Caja ${cajaReabrir?.codigo_arqueo || ''}`}
        subtitulo="Acción exclusiva de Administrador. Quedará registrada en la bitácora de auditoría."
        size="sm"
      >
        <form onSubmit={confirmarReapertura} className="space-y-4">
          <div>
            <label className="label-boutique">Motivo de reapertura (Obligatorio)</label>
            <textarea
              rows={3}
              value={motivoReapertura}
              onChange={(e) => setMotivoReapertura(e.target.value)}
              placeholder="Ej. Registrar movimiento olvidado en la jornada..."
              className="input-boutique"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCajaReabrir(null)}
              className="btn-outline-boutique"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-boutique" disabled={reabriendo}>
              {reabriendo ? 'Reabriendo...' : 'Confirmar Reapertura'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
