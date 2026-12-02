import { useCallback, useEffect, useState } from 'react';
import { Banknote, CreditCard, QrCode, Wallet, X } from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatDate, formatMoney } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Pagination from '../../components/ui/Pagination';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

export default function PagosArqueoPage() {
  const toast = useToast();

  const [pagos, setPagos] = useState([]);
  const [meta, setMeta] = useState(null);
  const [totales, setTotales] = useState({});
  const [cargando, setCargando] = useState(true);

  const [metodo, setMetodo] = useState('');
  const [estado, setEstado] = useState('');
  const [page, setPage] = useState(1);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.get('/pagos', {
        params: {
          metodo: metodo || undefined,
          estado: estado || undefined,
          page,
        },
      });
      setPagos(res.data.pagos.data || []);
      setMeta(res.data.pagos);
      setTotales(res.data.totalesPorMetodo || {});
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cargar el arqueo de pagos.'));
    } finally {
      setCargando(false);
    }
  }, [metodo, estado, page, toast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const resumenMetodos = [
    { key: 'efectivo', label: 'Efectivo', icono: Banknote },
    { key: 'qr', label: 'QR / Banco', icono: QrCode },
    { key: 'tarjeta', label: 'Tarjeta', icono: CreditCard },
    { key: 'transferencia', label: 'Transferencia', icono: Wallet },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-bold text-wine">Arqueo y Control de Pagos</h1>
        <p className="text-sm text-muted">Consolidado de ingresos completados por método de pago.</p>
      </div>

      {/* Tarjetas por método */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {resumenMetodos.map((m) => {
          const Icono = m.icono;
          return (
            <div key={m.key} className="card-boutique p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-muted">{m.label}</p>
                <p className="text-xl font-extrabold text-primary mt-0.5">
                  {formatMoney(totales[m.key] || 0)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-peach-light border border-line flex items-center justify-center text-primary">
                <Icono className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Filtros */}
      <div className="card-boutique p-4 flex flex-wrap gap-3">
        <select
          value={metodo}
          onChange={(e) => {
            setMetodo(e.target.value);
            setPage(1);
          }}
          className="input-boutique sm:w-52"
        >
          <option value="">Todos los métodos</option>
          <option value="efectivo">Efectivo</option>
          <option value="qr">QR</option>
          <option value="tarjeta">Tarjeta</option>
          <option value="transferencia">Transferencia</option>
        </select>

        <select
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value);
            setPage(1);
          }}
          className="input-boutique sm:w-48"
        >
          <option value="">Todos los estados</option>
          <option value="completado">Completado</option>
          <option value="anulado">Anulado</option>
        </select>

        {(metodo || estado) && (
          <button
            type="button"
            onClick={() => {
              setMetodo('');
              setEstado('');
              setPage(1);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light"
          >
            <X className="w-4 h-4" /> Limpiar
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="card-boutique overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="thead-pink text-xs font-bold uppercase tracking-wider border-b border-line">
              <tr>
                <th className="px-4 py-3.5">Fecha</th>
                <th className="px-4 py-3.5">Factura</th>
                <th className="px-4 py-3.5">Clienta</th>
                <th className="px-4 py-3.5">Método</th>
                <th className="px-4 py-3.5">Referencia</th>
                <th className="px-4 py-3.5 text-right">Monto</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cargando ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted">
                    Cargando pagos...
                  </td>
                </tr>
              ) : pagos.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icono={CreditCard} titulo="Sin pagos registrados" />
                  </td>
                </tr>
              ) : (
                pagos.map((p) => (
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
                    <td className="px-4 py-3.5 capitalize font-semibold text-wine">{p.metodo}</td>
                    <td className="px-4 py-3.5 text-xs text-muted">{p.referencia || '-'}</td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-primary">
                      {formatMoney(p.monto)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Badge variante={p.estado === 'anulado' ? 'danger' : 'success'}>
                        {p.estado === 'anulado' ? 'Anulado' : 'Completado'}
                      </Badge>
                    </td>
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
