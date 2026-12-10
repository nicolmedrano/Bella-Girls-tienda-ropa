import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Plus, Save, Trash2, X } from 'lucide-react';
import api from '../../api/client';
import { extractApiError, imagenUrl } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import ColorSwatch from '../../components/ui/ColorSwatch';

export default function ProductoFormPage() {
  const { id } = useParams();
  const esEdicion = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [form, setForm] = useState({
    codigo: '',
    nombre: '',
    descripcion: '',
    id_categoria: '',
    costo_compra: '',
    precio_venta: '',
    stock_minimo: '5',
    estado: true,
  });

  const [codigoPreview, setCodigoPreview] = useState('');
  const [cargandoPreview, setCargandoPreview] = useState(false);

  const [variantes, setVariantes] = useState([
    { talla: 'M', color: 'Rosa', hex: '#db5f84', stock: 0 },
  ]);
  const [variantesActuales, setVariantesActuales] = useState([]);

  const [archivoImagen, setArchivoImagen] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [conservarImagen, setConservarImagen] = useState(true);

  useEffect(() => {
    let activo = true;
    setCargando(true);

    const cargar = async () => {
      try {
        if (esEdicion) {
          const res = await api.get(`/productos/${id}`);
          if (!activo) return;
          const p = res.data.producto;
          setCategorias(res.data.categorias || []);
          setVariantesActuales(p.variantes || []);
          setForm({
            codigo: p.codigo || '',
            nombre: p.nombre || '',
            descripcion: p.descripcion || '',
            id_categoria: String(p.id_categoria || ''),
            costo_compra: String(p.costo_compra ?? ''),
            precio_venta: String(p.precio_venta ?? ''),
            stock_minimo: String(p.stock_minimo ?? 5),
            estado: Boolean(p.estado),
          });
          setPreviewUrl(imagenUrl(p.imagen_url || p.imagen));
          setConservarImagen(Boolean(p.imagen));
        } else {
          const res = await api.get('/productos');
          if (!activo) return;
          setCategorias(res.data.categorias || []);
          setCodigoPreview('');
        }
      } catch (err) {
        toast.error(extractApiError(err, 'No se pudo cargar la información de la prenda.'));
        navigate('/productos');
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargar();
    return () => {
      activo = false;
    };
  }, [esEdicion, id, navigate, toast]);

  // Al cambiar de categoría en Nueva Prenda, actualizar vista previa desde el backend
  useEffect(() => {
    if (esEdicion) return;
    if (!form.id_categoria) {
      setCodigoPreview('');
      return;
    }

    const catLocal = categorias.find((c) => String(c.id_categoria) === String(form.id_categoria));
    if (catLocal?.siguiente_codigo) {
      setCodigoPreview(catLocal.siguiente_codigo);
    }

    let activo = true;
    setCargandoPreview(true);
    api
      .get('/productos/siguiente-codigo', { params: { id_categoria: form.id_categoria } })
      .then((res) => {
        if (activo && res.data?.codigo) {
          setCodigoPreview(res.data.codigo);
        }
      })
      .catch(() => {
        // Conserva el valor previo si fallara la consulta de vista previa
      })
      .finally(() => {
        if (activo) setCargandoPreview(false);
      });

    return () => {
      activo = false;
    };
  }, [esEdicion, form.id_categoria, categorias]);

  const categoriaSeleccionada = useMemo(
    () => categorias.find((c) => String(c.id_categoria) === String(form.id_categoria)),
    [categorias, form.id_categoria]
  );
  const usaTalla = categoriaSeleccionada ? Boolean(categoriaSeleccionada.usa_talla) : true;

  const manejarImagen = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
    const maxBytes = 5 * 1024 * 1024;

    if (!tiposPermitidos.includes(file.type)) {
      toast.error('Formato no permitido. Solo se aceptan imágenes JPG, JPEG, PNG o WEBP.');
      e.target.value = '';
      return;
    }

    if (file.size > maxBytes) {
      toast.error('La imagen supera el tamaño máximo permitido de 5 MB.');
      e.target.value = '';
      return;
    }

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    setArchivoImagen(file);
    setConservarImagen(true);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const quitarImagen = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setArchivoImagen(null);
    setPreviewUrl(null);
    setConservarImagen(false);
  };

  const agregarVariante = () => {
    setVariantes((prev) => [
      ...prev,
      { talla: usaTalla ? 'M' : 'Única', color: '', hex: '', stock: 0 },
    ]);
  };

  const actualizarVariante = (index, campo, valor) => {
    setVariantes((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [campo]: valor } : item))
    );
  };

  const eliminarVariante = (index) => {
    setVariantes((prev) => prev.filter((_, i) => i !== index));
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);

    try {
      const fd = new FormData();
      fd.append('nombre', form.nombre.trim());
      if (form.descripcion.trim()) fd.append('descripcion', form.descripcion.trim());
      fd.append('id_categoria', form.id_categoria);
      fd.append('costo_compra', form.costo_compra);
      fd.append('precio_venta', form.precio_venta);
      fd.append('stock_minimo', form.stock_minimo || '0');

      if (archivoImagen) {
        fd.append('imagen', archivoImagen);
      }

      if (esEdicion) {
        fd.append('_method', 'PUT');
        fd.append('estado', form.estado ? '1' : '0');
        fd.append('conservar_imagen', conservarImagen ? '1' : '0');

        const res = await api.post(`/productos/${id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.exito(res.data.message);
        navigate(`/productos/${id}`);
      } else {
        variantes.forEach((v, i) => {
          if (v.color.trim()) {
            fd.append(`variantes[${i}][talla]`, usaTalla ? (v.talla.trim() || 'Única') : 'Única');
            fd.append(`variantes[${i}][color]`, v.color.trim());
            if (v.hex && /^#[0-9A-Fa-f]{6}$/.test(v.hex)) {
              fd.append(`variantes[${i}][hex]`, v.hex);
            }
            fd.append(`variantes[${i}][stock]`, String(Number(v.stock || 0)));
          }
        });

        const res = await api.post('/productos', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.exito(res.data.message);
        navigate(`/productos/${res.data.producto.id_producto}`);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Revisa los campos del formulario.'));
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return <div className="card-boutique p-10 text-center text-muted">Cargando formulario...</div>;
  }

  const valorCodigoMostrado = esEdicion
    ? form.codigo
    : form.id_categoria
      ? (cargandoPreview && !codigoPreview ? 'Calculando...' : codigoPreview || '...')
      : 'Selecciona una categoría';

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-muted mb-0.5">
            Catálogo /{' '}
            <Link to="/productos" className="text-primary hover:underline">
              Productos
            </Link>{' '}
            / {esEdicion ? 'Editar producto' : 'Nuevo producto'}
          </p>
          <Link
            to={esEdicion ? `/productos/${id}` : '/productos'}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {esEdicion ? 'Volver al detalle' : 'Volver al catálogo'}
          </Link>
          <h1 className="font-serif text-2xl font-bold text-wine">
            {esEdicion ? `Editar Prenda: ${form.nombre}` : 'Registrar Nueva Prenda'}
          </h1>
        </div>
      </div>

      <form onSubmit={guardar} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Imagen */}
          <div className="card-boutique p-5 flex flex-col items-center justify-center gap-3">
            <label className="label-boutique w-full text-center">Fotografía de la Prenda</label>
            <div className="relative w-full aspect-[4/5] rounded-2xl border-2 border-dashed border-line bg-peach-light/40 overflow-hidden flex items-center justify-center">
              {previewUrl ? (
                <>
                  <img
                    src={previewUrl}
                    alt="Vista previa"
                    onError={() => setPreviewUrl(null)}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={quitarImagen}
                    title="Quitar imagen"
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-danger text-white shadow hover:bg-danger/90 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="text-center p-4 text-muted">
                  <ImagePlus className="w-10 h-10 mx-auto mb-2 opacity-60" />
                  <p className="text-xs font-semibold">JPG, PNG o WEBP (máx 5MB)</p>
                </div>
              )}
            </div>

            <label className="btn-outline-boutique w-full cursor-pointer text-center">
              <ImagePlus className="w-4 h-4" />
              {previewUrl ? 'Cambiar Foto' : 'Subir Foto'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={manejarImagen}
                className="hidden"
              />
            </label>
          </div>

          {/* Datos generales */}
          <div className="card-boutique p-5 md:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-boutique">Código SKU / Interno</label>
                <input
                  type="text"
                  readOnly
                  value={valorCodigoMostrado}
                  className={`input-boutique bg-peach-light/35 cursor-not-allowed ${
                    !esEdicion && !form.id_categoria
                      ? 'text-muted italic'
                      : 'font-mono font-bold text-wine uppercase'
                  }`}
                />
                <p className="text-[11px] text-muted mt-1">
                  {esEdicion
                    ? 'El código asignado no cambia al editar.'
                    : 'Se genera automáticamente al guardar según la categoría.'}
                </p>
              </div>
              <div>
                <label className="label-boutique">Categoría *</label>
                <select
                  required
                  value={form.id_categoria}
                  onChange={(e) => setForm((f) => ({ ...f, id_categoria: e.target.value }))}
                  className="input-boutique"
                >
                  <option value="">Selecciona una categoría</option>
                  {categorias.map((c) => (
                    <option key={c.id_categoria} value={c.id_categoria}>
                      {c.nombre} ({c.prefijo})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label-boutique">Nombre de la Prenda *</label>
              <input
                type="text"
                required
                maxLength={150}
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Ej: Vestido Satinado Primavera"
                className="input-boutique"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label-boutique">Costo de Compra (Bs) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.costo_compra}
                  onChange={(e) => setForm((f) => ({ ...f, costo_compra: e.target.value }))}
                  className="input-boutique"
                />
              </div>
              <div>
                <label className="label-boutique">Precio de Venta (Bs) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.precio_venta}
                  onChange={(e) => setForm((f) => ({ ...f, precio_venta: e.target.value }))}
                  className="input-boutique"
                />
              </div>
              <div>
                <label className="label-boutique">Stock Mínimo *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.stock_minimo}
                  onChange={(e) => setForm((f) => ({ ...f, stock_minimo: e.target.value }))}
                  className="input-boutique"
                />
              </div>
            </div>

            <div>
              <label className="label-boutique">Descripción</label>
              <textarea
                rows={3}
                value={form.descripcion}
                onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                placeholder="Tela, corte, detalles especiales..."
                className="input-boutique resize-none"
              />
            </div>

            {esEdicion && (
              <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-appBg px-4 py-3 cursor-pointer">
                <div>
                  <p className="text-sm font-bold text-wine">Prenda activa en catálogo</p>
                  <p className="text-xs text-muted">Disponible para búsquedas y Nueva Venta.</p>
                </div>
                <input
                  type="checkbox"
                  checked={form.estado}
                  onChange={(e) => setForm((f) => ({ ...f, estado: e.target.checked }))}
                  className="h-5 w-5 accent-primary rounded"
                />
              </label>
            )}
          </div>
        </div>

        {/* Variantes */}
        {!esEdicion ? (
          <div className="card-boutique p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-wine">Variantes Iniciales (Talla / Color)</h2>
                <p className="text-xs text-muted">
                  {usaTalla
                    ? 'Define tallas, colores y stock inicial por variante.'
                    : 'Esta categoría no requiere tallas (se asignará talla Única automáticamente).'}
                </p>
              </div>
              <button type="button" onClick={agregarVariante} className="btn-outline-boutique">
                <Plus className="w-4 h-4" /> Añadir Variante
              </button>
            </div>

            <div className="space-y-3">
              {variantes.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-xl border border-line bg-appBg/60 p-3"
                >
                  <div className="sm:col-span-3">
                    <label className="label-boutique">Talla</label>
                    <input
                      type="text"
                      maxLength={10}
                      disabled={!usaTalla}
                      value={usaTalla ? v.talla : 'Única'}
                      onChange={(e) => actualizarVariante(idx, 'talla', e.target.value)}
                      placeholder="S, M, L..."
                      className="input-boutique disabled:bg-gray-100"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="label-boutique">Color *</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={50}
                        value={v.color}
                        onChange={(e) => actualizarVariante(idx, 'color', e.target.value)}
                        placeholder="Ej: Rosa Pastel, Negro, Beige"
                        className="input-boutique flex-1"
                      />
                      <label
                        title="Elegir tono de color"
                        className="relative flex items-center justify-center w-10 h-10 rounded-xl border border-line bg-white cursor-pointer hover:border-primary transition shrink-0"
                      >
                        <ColorSwatch hex={v.hex} size="md" />
                        <input
                          type="color"
                          aria-label="Selector visual de tono"
                          value={v.hex && /^#[0-9A-Fa-f]{6}$/.test(v.hex) ? v.hex : '#db5f84'}
                          onChange={(e) => actualizarVariante(idx, 'hex', e.target.value)}
                          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                        />
                      </label>
                      {v.hex && (
                        <button
                          type="button"
                          onClick={() => actualizarVariante(idx, 'hex', '')}
                          title="Quitar tono (usar círculo gris neutro)"
                          className="p-2 rounded-lg border border-line bg-white text-muted hover:text-wine transition shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="label-boutique">Stock Inicial</label>
                    <input
                      type="number"
                      min="0"
                      value={v.stock}
                      onChange={(e) => actualizarVariante(idx, 'stock', e.target.value)}
                      className="input-boutique"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    {variantes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => eliminarVariante(idx)}
                        className="p-2.5 rounded-xl border border-line text-danger hover:bg-danger-bg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="card-boutique p-5">
            <h2 className="font-serif text-lg font-bold text-wine mb-2">Variantes registradas</h2>
            <p className="text-xs text-muted mb-3">
              El inventario de variantes se ajusta mediante compras o ventas registradas.
            </p>
            <div className="flex flex-wrap gap-2">
              {variantesActuales.map((v) => (
                <span
                  key={v.id_variante}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-peach-light/50 px-3 py-1 text-xs font-semibold text-wine"
                >
                  <ColorSwatch hex={v.hex} nombre={v.color} size="xs" />
                  {v.talla} · {v.color}: <strong>{v.stock_actual} u.</strong>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <Link
            to={esEdicion ? `/productos/${id}` : '/productos'}
            className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-wine hover:bg-peach-light transition"
          >
            Cancelar
          </Link>
          <button type="submit" disabled={guardando} className="btn-boutique">
            <Save className="w-4 h-4" />
            {guardando ? 'Guardando...' : esEdicion ? 'Actualizar Prenda' : 'Guardar Prenda'}
          </button>
        </div>
      </form>
    </div>
  );
}
