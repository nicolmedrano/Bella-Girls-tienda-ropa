import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatMoney } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';

export default function CompraFormPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [idProveedor, setIdProveedor] = useState('');
  const [numeroComprobante, setNumeroComprobante] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [items, setItems] = useState([{ id_variante: '', cantidad: 1, costo_unitario: '' }]);

  useEffect(() => {
    let activo = true;
    api
      .get('/compras/datos')
      .then((res) => {
        if (!activo) return;
        const provs = res.data.proveedores || [];
        setProveedores(provs);
        setProductos(res.data.productos || []);
        if (provs.length > 0) setIdProveedor(String(provs[0].id_proveedor));
      })
      .catch((err) => {
        toast.error(extractApiError(err, 'No se pudo cargar proveedores y prendas.'));
        navigate('/compras');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [navigate, toast]);

  const variantesFlat = useMemo(() => {
    const list = [];
    productos.forEach((p) => {
      (p.variantes || []).forEach((v) => {
        list.push({
          id_variante: v.id_variante,
          label: `${p.nombre} — Talla ${v.talla} / ${v.color} (Stock: ${v.stock_actual})`,
          costoSugerido: p.costo_compra,
        });
      });
    });
    return list;
  }, [productos]);

  const agregarFila = () => {
    setItems((prev) => [...prev, { id_variante: '', cantidad: 1, costo_unitario: '' }]);
  };

  const eliminarFila = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const actualizarFila = (idx, campo, valor) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (campo === 'id_variante') {
          const v = variantesFlat.find((x) => String(x.id_variante) === String(valor));
          return {
            ...row,
            id_variante: valor,
            costo_unitario: row.costo_unitario || (v ? String(v.costoSugerido) : ''),
          };
        }
        return { ...row, [campo]: valor };
      })
    );
  };

  const totalCompra = useMemo(
    () =>
      items.reduce(
        (acc, it) => acc + Number(it.cantidad || 0) * Number(it.costo_unitario || 0),
        0
      ),
    [items]
  );

  const guardar = async (e) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.id_variante && Number(it.cantidad) > 0);
    if (validItems.length === 0) {
      toast.error('Agrega al menos una variante con cantidad válida.');
      return;
    }

    setGuardando(true);
    try {
      const res = await api.post('/compras', {
        id_proveedor: Number(idProveedor),
        numero_comprobante: numeroComprobante.trim(),
        observaciones: observaciones.trim() || null,
        items: validItems.map((it) => ({
          id_variante: Number(it.id_variante),
          cantidad: Number(it.cantidad),
          costo_unitario: Number(it.costo_unitario || 0),
        })),
      });
      toast.exito(res.data.message);
      navigate('/compras');
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo registrar la compra.'));
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return <div className="card-boutique p-10 text-center text-muted">Cargando formulario...</div>;
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div>
        <Link
          to="/compras"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Volver a compras
        </Link>
        <h1 className="font-serif text-2xl font-bold text-wine">Registrar Nueva Compra</h1>
      </div>

      <form onSubmit={guardar} className="space-y-5">
        <div className="card-boutique p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-boutique">Proveedor *</label>
            <select
              required
              value={idProveedor}
              onChange={(e) => setIdProveedor(e.target.value)}
              className="input-boutique"
            >
              <option value="">Selecciona proveedor</option>
              {proveedores.map((p) => (
                <option key={p.id_proveedor} value={p.id_proveedor}>
                  {p.nombre_empresa}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-boutique">N° Factura / Comprobante *</label>
            <input
              type="text"
              required
              value={numeroComprobante}
              onChange={(e) => setNumeroComprobante(e.target.value)}
              placeholder="Ej: FAC-00248"
              className="input-boutique uppercase"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-boutique">Observaciones</label>
            <input
              type="text"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Reposición temporada primavera, notas de envío..."
              className="input-boutique"
            />
          </div>
        </div>

        {/* Detalles */}
        <div className="card-boutique p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-wine">Prendas Recibidas</h2>
            <button type="button" onClick={agregarFila} className="btn-outline-boutique">
              <Plus className="w-4 h-4" /> Agregar Ítem
            </button>
          </div>

          <div className="space-y-3">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-xl border border-line bg-appBg/50 p-3"
              >
                <div className="sm:col-span-6">
                  <label className="label-boutique">Prenda y Variante *</label>
                  <select
                    required
                    value={it.id_variante}
                    onChange={(e) => actualizarFila(idx, 'id_variante', e.target.value)}
                    className="input-boutique"
                  >
                    <option value="">Selecciona una variante...</option>
                    {variantesFlat.map((v) => (
                      <option key={v.id_variante} value={v.id_variante}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label-boutique">Cantidad *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={it.cantidad}
                    onChange={(e) => actualizarFila(idx, 'cantidad', e.target.value)}
                    className="input-boutique"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="label-boutique">Costo Unit. (Bs) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={it.costo_unitario}
                    onChange={(e) => actualizarFila(idx, 'costo_unitario', e.target.value)}
                    className="input-boutique"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => eliminarFila(idx)}
                      className="p-2.5 rounded-xl border border-line text-danger hover:bg-danger-bg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-line flex items-center justify-between">
            <span className="text-sm font-bold text-muted uppercase">Total Inversión:</span>
            <span className="text-2xl font-extrabold text-primary">{formatMoney(totalCompra)}</span>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/compras"
            className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-wine hover:bg-peach-light"
          >
            Cancelar
          </Link>
          <button type="submit" disabled={guardando} className="btn-boutique">
            <Save className="w-4 h-4" />
            {guardando ? 'Registrando...' : 'Registrar Compra e Ingresar Stock'}
          </button>
        </div>
      </form>
    </div>
  );
}
