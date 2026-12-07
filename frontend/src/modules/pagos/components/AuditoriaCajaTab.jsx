import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import api from '../../../api/client';
import { extractApiError, formatDate } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';
import Badge from '../../../components/ui/Badge';
import Pagination from '../../../components/ui/Pagination';
import EmptyState from '../../../components/ui/EmptyState';

export default function AuditoriaCajaTab() {
  const toast = useToast();
  const [auditorias, setAuditorias] = useState([]);
  const [meta, setMeta] = useState(null);
  const [accion, setAccion] = useState('');
  const [page, setPage] = useState(1);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/cajas/auditoria', {
        params: { accion: accion || undefined, page },
      });
      setAuditorias(res.data.auditorias?.data || []);
      setMeta(res.data.auditorias);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar la bitácora de auditoría.'));
    } finally {
      setCargando(false);
    }
  }, [accion, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <div className="space-y-4">
      <div className="card-boutique p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-wine">Bitácora de Auditoría de Caja</h3>
          <p className="text-xs text-muted">
            Registro histórico de aperturas, cierres, reaperturas, anulaciones y movimientos.
          </p>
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
        </select>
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
                    <EmptyState icono={ShieldCheck} titulo="Sin eventos de auditoría" />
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
    </div>
  );
}
