import { useMemo, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import api from '../../../api/client';
import { extractApiError, formatMoney } from '../../../utils/formatters';
import { useToast } from '../../../components/ui/ToastContext';

const DENOMINACIONES = [
  { key: '200', label: 'Billete Bs 200', valor: 200 },
  { key: '100', label: 'Billete Bs 100', valor: 100 },
  { key: '50', label: 'Billete Bs 50', valor: 50 },
  { key: '20', label: 'Billete Bs 20', valor: 20 },
  { key: '10', label: 'Billete Bs 10', valor: 10 },
  { key: '5', label: 'Moneda Bs 5', valor: 5 },
  { key: '2', label: 'Moneda Bs 2', valor: 2 },
  { key: '1', label: 'Moneda Bs 1', valor: 1 },
  { key: '0.50', label: 'Moneda Bs 0,50', valor: 0.5 },
  { key: '0.20', label: 'Moneda Bs 0,20', valor: 0.2 },
  { key: '0.10', label: 'Moneda Bs 0,10', valor: 0.1 },
];

export default function CerrarCajaModal({ abierto, onClose, caja, resumen, onSuccess }) {
  const toast = useToast();

  const [arqueoCiego, setArqueoCiego] = useState(false);
  const [denominaciones, setDenominaciones] = useState(() =>
    DENOMINACIONES.reduce((acc, d) => ({ ...acc, [d.key]: 0 }), {})
  );
  const [observaciones, setObservaciones] = useState('');
  const [cerrando, setCerrando] = useState(false);

  const efectivoContado = useMemo(() => {
    const suma = DENOMINACIONES.reduce(
      (acc, d) => acc + Number(denominaciones[d.key] || 0) * d.valor,
      0
    );
    return Math.round(suma * 100) / 100;
  }, [denominaciones]);

  const esperado = Number(resumen?.efectivo_esperado || 0);
  const diferencia = Math.round((efectivoContado - esperado) * 100) / 100;
  const hayDiferencia = Math.abs(diferencia) >= 0.01;

  const resultadoLabel =
    !hayDiferencia ? 'CUADRADO' : diferencia > 0 ? 'SOBRANTE' : 'FALTANTE';

  const conciliacion = resumen?.conciliacion_digital || {};

  const manejarCerrar = async (e) => {
    e.preventDefault();
    if (hayDiferencia && !observaciones.trim()) {
      toast.error('Debes ingresar una observación explicando el motivo de la diferencia.');
      return;
    }

    setCerrando(true);
    try {
      const res = await api.post(`/cajas/${caja.id_caja}/cerrar`, {
        arqueo_ciego: arqueoCiego,
        denominaciones,
        observaciones: observaciones.trim() || null,
      });
      toast.exito(res.data.message || 'Arqueo cerrado exitosamente.');
      onSuccess?.(res.data.caja);
      onClose?.();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo cerrar la caja.'));
    } finally {
      setCerrando(false);
    }
  };

  return (
    <Modal
      abierto={abierto}
      onClose={onClose}
      titulo="Cierre y Arqueo de Caja"
      subtitulo="Ingresa el conteo físico por denominaciones. Al confirmar, la jornada quedará inmutable y se generará el PDF."
      size="xl"
    >
      <form onSubmit={manejarCerrar} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-peach-light/40 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-wine">Modo de arqueo</p>
            <p className="text-xs text-muted">
              En arqueo ciego, el cajero cuenta sin ver el monto esperado hasta confirmar el cierre.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setArqueoCiego((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold border transition ${
              arqueoCiego
                ? 'bg-wine text-white border-wine'
                : 'bg-white text-wine border-line hover:bg-peach-light'
            }`}
          >
            {arqueoCiego ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {arqueoCiego ? 'Arqueo ciego ACTIVADO' : 'Activar arqueo ciego'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Desglose billetes y monedas */}
          <div className="lg:col-span-7 rounded-xl border border-line overflow-hidden">
            <div className="thead-pink px-4 py-2.5 text-xs font-bold uppercase tracking-wider border-b border-line">
              Desglose de Efectivo Contado
            </div>
            <div className="divide-y divide-line max-h-80 overflow-y-auto">
              {DENOMINACIONES.map((d) => {
                const cant = Number(denominaciones[d.key] || 0);
                const sub = cant * d.valor;
                return (
                  <div key={d.key} className="px-4 py-2 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-wine w-36">{d.label}</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={cant}
                      onChange={(e) =>
                        setDenominaciones((prev) => ({
                          ...prev,
                          [d.key]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        }))
                      }
                      className="input-boutique w-24 py-1 text-center font-bold"
                    />
                    <span className="text-xs font-bold text-primary w-28 text-right">
                      {formatMoney(sub)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="bg-appBg px-4 py-3 border-t border-line flex items-center justify-between">
              <span className="text-sm font-bold text-wine">Total Efectivo Contado</span>
              <span className="text-lg font-extrabold text-primary">{formatMoney(efectivoContado)}</span>
            </div>
          </div>

          {/* Resumen esperado + Conciliación digital */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-line bg-appBg/60 p-4 space-y-2 text-sm">
              <h4 className="font-serif font-bold text-wine">Cuadre de Efectivo</h4>
              {arqueoCiego ? (
                <div className="rounded-lg border border-dashed border-primary/40 bg-white p-3 text-xs text-muted">
                  El efectivo esperado y la diferencia están ocultos por el modo <strong>Arqueo Ciego</strong>. Se calcularán automáticamente al confirmar el cierre.
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-xs text-muted">
                    <span>Fondo inicial</span>
                    <span>{formatMoney(resumen?.desglose_efectivo?.fondo_inicial)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted">
                    <span>(+) Ventas efectivo</span>
                    <span>{formatMoney(resumen?.desglose_efectivo?.ventas_efectivo)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted">
                    <span>(+) Abonos apartados</span>
                    <span>{formatMoney(resumen?.desglose_efectivo?.abonos_efectivo)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted">
                    <span>(+) Ingresos de caja</span>
                    <span>{formatMoney(resumen?.desglose_efectivo?.ingresos_efectivo)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-danger">
                    <span>(-) Devoluciones efectivo</span>
                    <span>{formatMoney(resumen?.desglose_efectivo?.devoluciones_efectivo)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-danger">
                    <span>(-) Egresos / gastos</span>
                    <span>{formatMoney(resumen?.desglose_efectivo?.egresos_efectivo)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-wine border-t border-line pt-2">
                    <span>Efectivo Esperado</span>
                    <span>{formatMoney(esperado)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-primary">
                    <span>Efectivo Contado</span>
                    <span>{formatMoney(efectivoContado)}</span>
                  </div>
                  <div
                    className={`flex justify-between items-center rounded-lg px-3 py-2 font-extrabold text-xs ${
                      !hayDiferencia
                        ? 'bg-success-bg text-success'
                        : diferencia > 0
                        ? 'bg-warning-bg text-warning'
                        : 'bg-danger-bg text-danger'
                    }`}
                  >
                    <span>DIFERENCIA ({resultadoLabel})</span>
                    <span>{formatMoney(diferencia)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-xl border border-line bg-white p-4 space-y-2">
              <h4 className="font-serif font-bold text-wine text-sm">Conciliación Digital del Día</h4>
              {['qr', 'tarjeta', 'transferencia'].map((m) => {
                const info = conciliacion[m] || { total_sistema: 0, cantidad: 0, sin_referencia: 0 };
                return (
                  <div key={m} className="flex items-center justify-between text-xs border-b border-line/60 pb-1.5 last:border-0">
                    <div>
                      <span className="font-bold uppercase text-wine">{m}</span>{' '}
                      <span className="text-muted">({info.cantidad} ops)</span>
                      {info.sin_referencia > 0 && (
                        <span className="ml-1 text-danger font-bold">· {info.sin_referencia} sin ref.</span>
                      )}
                    </div>
                    <span className="font-bold text-primary">{formatMoney(info.total_sistema)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div>
          <label className="label-boutique flex items-center gap-1.5">
            {(!arqueoCiego && hayDiferencia) && <ShieldAlert className="w-4 h-4 text-danger" />}
            Observaciones de cierre {(!arqueoCiego && hayDiferencia) ? '(Obligatoria por diferencia)' : '(Opcional)'}
          </label>
          <textarea
            rows={2}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Detalle sobre sobrante/faltante, vouchers pendientes o novedades del turno..."
            className="input-boutique"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-outline-boutique" disabled={cerrando}>
            Cancelar
          </button>
          <button type="submit" className="btn-boutique" disabled={cerrando}>
            <Lock className="w-4 h-4" />
            {cerrando ? 'Cerrando y generando PDF...' : 'Confirmar Cierre de Caja'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
