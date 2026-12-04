import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  QrCode,
  Search,
  Shirt,
  ShoppingCart,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatMoney, resolveImgUrl } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ColorSwatch from '../../components/ui/ColorSwatch';
import TicketModal from '../../components/TicketModal';

const METODOS_PAGO = [
  { id: 'efectivo', label: 'Efectivo', icono: Banknote },
  { id: 'qr', label: 'QR / Banco', icono: QrCode },
  { id: 'tarjeta', label: 'Tarjeta', icono: CreditCard },
  { id: 'transferencia', label: 'Transferencia', icono: CheckCircle2 },
];

const ORDEN_TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'ÚNICA', 'UNICA'];

function ordenarTallas(a, b) {
  const ia = ORDEN_TALLAS.indexOf(String(a).toUpperCase());
  const ib = ORDEN_TALLAS.indexOf(String(b).toUpperCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return String(a).localeCompare(String(b), 'es');
}

function PosProductoCard({ prod, onSelect }) {
  const [imgError, setImgError] = useState(false);
  const src = resolveImgUrl(prod.imagen_url, prod.imagen);

  const variantesActivas = (prod.variantes || []).filter((v) => v.estado !== false);
  const stockTotal = variantesActivas.reduce(
    (acc, v) => acc + Number(v.stock_actual || 0),
    0
  );
  const agotado = stockTotal <= 0 || variantesActivas.length === 0;

  return (
    <button
      type="button"
      disabled={agotado}
      onClick={() => !agotado && onSelect(prod)}
      className={`card-boutique overflow-hidden text-left flex flex-col h-full transition-all duration-200 ${
        agotado
          ? 'opacity-60 cursor-not-allowed grayscale-[30%]'
          : 'hover:-translate-y-1 hover:shadow-lg hover:border-primary/50 cursor-pointer group'
      }`}
    >
      {/* Imagen de alto uniforme */}
      <div className="relative h-44 w-full bg-gradient-to-br from-peach-light to-[#FAD9E6]/40 overflow-hidden flex items-center justify-center shrink-0">
        {src && !imgError ? (
          <img
            src={src}
            alt={prod.nombre}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-muted/60">
            <Shirt className="w-10 h-10 mb-1" />
            <span className="text-[11px] font-semibold">Sin imagen</span>
          </div>
        )}

        {agotado && (
          <div className="absolute top-2.5 right-2.5">
            <Badge variante="danger">Agotado</Badge>
          </div>
        )}
      </div>

      {/* Cuerpo uniforme */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2 w-full">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted">
            {prod.codigo}
          </p>
          <h3 className="font-serif text-sm font-bold text-wine line-clamp-2 min-h-[2.5rem] leading-snug mt-0.5 group-hover:text-primary transition">
            {prod.nombre}
          </h3>
        </div>

        <div className="pt-2 border-t border-line flex items-baseline justify-between gap-2">
          <span className="text-base font-extrabold text-primary">
            {formatMoney(prod.precio_venta)}
          </span>
          <span className={`text-xs font-semibold ${agotado ? 'text-danger' : 'text-muted'}`}>
            {stockTotal} u. disponibles
          </span>
        </div>
      </div>
    </button>
  );
}

export default function PosPage() {
  const toast = useToast();

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);

  // Búsqueda y filtro catálogo
  const [buscarPrenda, setBuscarPrenda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');

  // Selector de variante (modal compacto)
  const [productoModal, setProductoModal] = useState(null);
  const [tallaElegida, setTallaElegida] = useState('');
  const [varianteElegidaId, setVarianteElegidaId] = useState(null);
  const [cantidadModal, setCantidadModal] = useState(1);

  // Carrito y cobro
  const [carrito, setCarrito] = useState([]);
  const [idCliente, setIdCliente] = useState('');
  const [descuento, setDescuento] = useState('0');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [referenciaPago, setReferenciaPago] = useState('');
  const [montoRecibido, setMontoRecibido] = useState('');

  const [procesando, setProcesando] = useState(false);
  const [ventaTicket, setVentaTicket] = useState(null);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const res = await api.get('/ventas/pos-datos');
      setClientes(res.data.clientes || []);
      setProductos(res.data.productos || []);
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo inicializar el Punto de Venta.'));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const categorias = useMemo(() => {
    const map = new Map();
    productos.forEach((p) => {
      if (p.categoria) map.set(p.categoria.id_categoria, p.categoria);
    });
    return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const q = buscarPrenda.trim().toLowerCase();
    return productos.filter((p) => {
      const matchCat = !categoriaFiltro || String(p.id_categoria) === String(categoriaFiltro);
      const matchText =
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [productos, buscarPrenda, categoriaFiltro]);

  const agregarVarianteAlCarrito = (producto, variante, cantidad = 1) => {
    if (!variante || variante.stock_actual <= 0) {
      toast.error('Esta combinación no tiene existencias disponibles.');
      return false;
    }

    let ok = true;
    setCarrito((prev) => {
      const existe = prev.find((item) => item.id_variante === variante.id_variante);
      const cantidadActual = existe ? existe.cantidad : 0;
      if (cantidadActual + cantidad > variante.stock_actual) {
        ok = false;
        toast.error(
          `Solo quedan ${Math.max(0, variante.stock_actual - cantidadActual)} u. disponibles de ${producto.nombre} (${variante.talla} · ${variante.color}).`
        );
        return prev;
      }

      if (existe) {
        return prev.map((item) =>
          item.id_variante === variante.id_variante
            ? { ...item, cantidad: item.cantidad + cantidad }
            : item
        );
      }

      return [
        ...prev,
        {
          id_variante: variante.id_variante,
          nombre: producto.nombre,
          talla: variante.talla,
          color: variante.color,
          hex: variante.hex || null,
          precio: Number(producto.precio_venta),
          stock_max: variante.stock_actual,
          cantidad,
        },
      ];
    });

    return ok;
  };

  // Al tocar una tarjeta del catálogo POS
  const manejarClickProducto = (prod) => {
    const activas = (prod.variantes || []).filter((v) => v.estado !== false);
    if (activas.length === 0) return;

    // Si tiene una sola variante (ej. Única y un color), añade directo sin abrir modal
    if (activas.length === 1) {
      agregarVarianteAlCarrito(prod, activas[0], 1);
      return;
    }

    // Preparar modal selector por tallas y colores
    const tallasUnicas = Array.from(new Set(activas.map((v) => v.talla))).sort(ordenarTallas);
    const primeraTallaConStock =
      tallasUnicas.find((t) =>
        activas.some((v) => v.talla === t && Number(v.stock_actual) > 0)
      ) || tallasUnicas[0];

    const variantesDeTalla = activas.filter((v) => v.talla === primeraTallaConStock);
    const primeraVariante =
      variantesDeTalla.find((v) => Number(v.stock_actual) > 0) || variantesDeTalla[0];

    setProductoModal(prod);
    setTallaElegida(primeraTallaConStock);
    setVarianteElegidaId(primeraVariante?.id_variante ?? null);
    setCantidadModal(1);
  };

  // Opciones de talla y color para el modal abierto
  const tallasModal = useMemo(() => {
    if (!productoModal) return [];
    const activas = (productoModal.variantes || []).filter((v) => v.estado !== false);
    const grupos = new Map();

    activas.forEach((v) => {
      const actual = grupos.get(v.talla) || { talla: v.talla, stockTotal: 0 };
      actual.stockTotal += Number(v.stock_actual || 0);
      grupos.set(v.talla, actual);
    });

    return Array.from(grupos.values()).sort((a, b) => ordenarTallas(a.talla, b.talla));
  }, [productoModal]);

  // Colores disponibles para la talla seleccionada, deduplicando nombres repetidos
  const coloresDeTalla = useMemo(() => {
    if (!productoModal || !tallaElegida) return [];
    const activas = (productoModal.variantes || []).filter(
      (v) => v.estado !== false && v.talla === tallaElegida
    );

    const porNombre = new Map();
    activas.forEach((v) => {
      const clave = String(v.color || '').trim().toLowerCase();
      const previo = porNombre.get(clave);
      if (!previo || Number(v.stock_actual) > Number(previo.stock_actual)) {
        porNombre.set(clave, v);
      }
    });

    return Array.from(porNombre.values());
  }, [productoModal, tallaElegida]);

  const varianteSeleccionada = useMemo(() => {
    if (!coloresDeTalla.length) return null;
    return (
      coloresDeTalla.find((v) => v.id_variante === varianteElegidaId) ||
      coloresDeTalla.find((v) => Number(v.stock_actual) > 0) ||
      coloresDeTalla[0]
    );
  }, [coloresDeTalla, varianteElegidaId]);

  const enCarritoActual = useMemo(() => {
    if (!varianteSeleccionada) return 0;
    const item = carrito.find((i) => i.id_variante === varianteSeleccionada.id_variante);
    return item ? item.cantidad : 0;
  }, [carrito, varianteSeleccionada]);

  const stockDisponibleModal = varianteSeleccionada
    ? Math.max(0, Number(varianteSeleccionada.stock_actual || 0) - enCarritoActual)
    : 0;

  const seleccionarTalla = (talla) => {
    setTallaElegida(talla);
    const activas = (productoModal?.variantes || []).filter(
      (v) => v.estado !== false && v.talla === talla
    );
    const primera = activas.find((v) => Number(v.stock_actual) > 0) || activas[0];
    setVarianteElegidaId(primera?.id_variante ?? null);
    setCantidadModal(1);
  };

  const confirmarAgregarModal = (e) => {
    if (e) e.preventDefault();
    if (!productoModal || !varianteSeleccionada) return;
    if (stockDisponibleModal <= 0) {
      toast.error('Ya agregaste todo el stock disponible de esta variante.');
      return;
    }

    const cant = Math.min(Math.max(1, Number(cantidadModal || 1)), stockDisponibleModal);
    const agregado = agregarVarianteAlCarrito(productoModal, varianteSeleccionada, cant);
    if (agregado) {
      setProductoModal(null);
    }
  };

  const cambiarCantidad = (idVariante, delta) => {
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.id_variante !== idVariante) return item;
          const nueva = item.cantidad + delta;
          if (nueva > item.stock_max) {
            toast.error(`Stock máximo disponible: ${item.stock_max} u.`);
            return item;
          }
          return { ...item, cantidad: nueva };
        })
        .filter((item) => item.cantidad > 0)
    );
  };

  const quitarItem = (idVariante) => {
    setCarrito((prev) => prev.filter((item) => item.id_variante !== idVariante));
  };

  const subtotal = useMemo(
    () => carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0),
    [carrito]
  );

  const descuentoNum = Math.max(0, Math.min(subtotal, Number(descuento || 0)));
  const total = Math.max(0, subtotal - descuentoNum);
  const cambio =
    metodoPago === 'efectivo' && montoRecibido !== ''
      ? Math.max(0, Number(montoRecibido) - total)
      : 0;

  const confirmarVenta = async () => {
    if (carrito.length === 0) {
      toast.error('Agrega al menos una prenda al carrito para cobrar.');
      return;
    }
    if (metodoPago === 'efectivo' && montoRecibido !== '' && Number(montoRecibido) < total) {
      toast.error('El monto recibido en efectivo es menor al total a cobrar.');
      return;
    }

    setProcesando(true);
    try {
      const payload = {
        id_cliente: idCliente ? Number(idCliente) : null,
        descuento: descuentoNum,
        metodo_pago: metodoPago,
        referencia_pago: referenciaPago.trim() || null,
        items: carrito.map((item) => ({
          id_variante: item.id_variante,
          cantidad: item.cantidad,
        })),
      };

      const res = await api.post('/ventas', payload);
      toast.exito(res.data.message);
      setVentaTicket(res.data.venta);
      setCarrito([]);
      setDescuento('0');
      setReferenciaPago('');
      setMontoRecibido('');
      setIdCliente('');
      cargarDatos();
    } catch (err) {
      toast.error(extractApiError(err, 'No se pudo completar la venta.'));
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-wine">Punto de Venta (POS)</h1>
          <p className="text-sm text-muted">
            Toca una prenda para elegir su talla, tono y cantidad, y emite el comprobante.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Catálogo uniforme izquierda */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Buscador y filtro por categoría (estilo catálogo de Productos) */}
          <div className="card-boutique p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscarPrenda}
                onChange={(e) => setBuscarPrenda(e.target.value)}
                placeholder="Buscar prenda por nombre o código..."
                className="input-boutique pl-10"
              />
            </div>
            <select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
              className="input-boutique sm:w-52"
            >
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id_categoria} value={c.id_categoria}>
                  {c.nombre}
                </option>
              ))}
            </select>
            {(buscarPrenda || categoriaFiltro) && (
              <button
                type="button"
                onClick={() => {
                  setBuscarPrenda('');
                  setCategoriaFiltro('');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-wine hover:bg-peach-light transition"
              >
                <X className="w-3.5 h-3.5" /> Limpiar
              </button>
            )}
          </div>

          {cargando ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {[...Array(6)].map((_, idx) => (
                <div key={idx} className="h-72 rounded-2xl bg-white border border-line animate-pulse" />
              ))}
            </div>
          ) : productosFiltrados.length === 0 ? (
            <div className="card-boutique p-10 text-center text-muted">
              No se encontraron prendas con ese criterio.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
              {productosFiltrados.map((prod) => (
                <PosProductoCard
                  key={prod.id_producto}
                  prod={prod}
                  onSelect={manejarClickProducto}
                />
              ))}
            </div>
          )}
        </div>

        {/* Ticket / Carrito derecha */}
        <div className="lg:col-span-5 xl:col-span-4 card-boutique overflow-hidden sticky top-20">
          <div className="px-5 py-4 bg-gradient-to-r from-[#FAD9E6] to-[#FFE7D4] border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-primary" />
              <h2 className="font-serif text-lg font-bold text-wine">Resumen de Cobro</h2>
            </div>
            <Badge variante="primary">
              {carrito.reduce((a, b) => a + b.cantidad, 0)} prendas
            </Badge>
          </div>

          <div className="p-4 space-y-4">
            {/* Clienta */}
            <div>
              <label className="label-boutique flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-primary" /> Clienta (Opcional)
              </label>
              <select
                value={idCliente}
                onChange={(e) => setIdCliente(e.target.value)}
                className="input-boutique"
              >
                <option value="">Público General</option>
                {clientes.map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.nombre_completo} {c.telefono ? `(${c.telefono})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Ítems del carrito */}
            <div className="max-h-64 overflow-y-auto divide-y divide-line border border-line rounded-xl bg-appBg/40">
              {carrito.length === 0 ? (
                <p className="py-8 px-4 text-center text-xs text-muted">
                  Toca una variante de prenda para añadirla al carrito.
                </p>
              ) : (
                carrito.map((item) => (
                  <div key={item.id_variante} className="p-3 flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-wine truncate">{item.nombre}</p>
                      <p className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5 truncate">
                        <ColorSwatch hex={item.hex} nombre={item.color} size="xs" />
                        <span className="truncate">
                          {item.talla} · {item.color}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.id_variante, -1)}
                        className="w-6 h-6 rounded-md border border-line bg-white flex items-center justify-center hover:bg-peach-light"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{item.cantidad}</span>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(item.id_variante, 1)}
                        className="w-6 h-6 rounded-md border border-line bg-white flex items-center justify-center hover:bg-peach-light"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right min-w-[72px] shrink-0">
                      <p className="text-xs font-extrabold text-primary">
                        {formatMoney(item.precio * item.cantidad)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => quitarItem(item.id_variante)}
                      className="text-muted hover:text-danger p-1 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Método de pago */}
            <div>
              <label className="label-boutique">Método de pago</label>
              <div className="grid grid-cols-2 gap-2">
                {METODOS_PAGO.map((m) => {
                  const Icono = m.icono;
                  const activo = metodoPago === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMetodoPago(m.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        activo
                          ? 'bg-grad-accent text-white border-transparent shadow-sm'
                          : 'bg-white border-line text-wine hover:bg-peach-light'
                      }`}
                    >
                      <Icono className="w-3.5 h-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Descuento + Recibido/Referencia */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-boutique">Descuento (Bs)</label>
                <input
                  type="number"
                  min="0"
                  step="0.50"
                  value={descuento}
                  onChange={(e) => setDescuento(e.target.value)}
                  className="input-boutique"
                />
              </div>

              {metodoPago === 'efectivo' ? (
                <div>
                  <label className="label-boutique">Recibido (Bs)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.50"
                    value={montoRecibido}
                    onChange={(e) => setMontoRecibido(e.target.value)}
                    placeholder="Opcional"
                    className="input-boutique"
                  />
                </div>
              ) : (
                <div>
                  <label className="label-boutique">N° Referencia</label>
                  <input
                    type="text"
                    value={referenciaPago}
                    onChange={(e) => setReferenciaPago(e.target.value)}
                    placeholder="Comprobante"
                    className="input-boutique"
                  />
                </div>
              )}
            </div>

            {/* Totales */}
            <div className="rounded-xl bg-appBg border border-line p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span className="font-semibold text-wine">{formatMoney(subtotal)}</span>
              </div>
              {descuentoNum > 0 && (
                <div className="flex justify-between text-primary">
                  <span>Descuento</span>
                  <span className="font-semibold">- {formatMoney(descuentoNum)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold text-wine border-t border-line pt-2">
                <span>Total a Cobrar</span>
                <span className="text-primary">{formatMoney(total)}</span>
              </div>
              {metodoPago === 'efectivo' && montoRecibido !== '' && (
                <div className="flex justify-between text-xs font-bold text-success pt-1">
                  <span>Cambio a devolver</span>
                  <span>{formatMoney(cambio)}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={procesando || carrito.length === 0}
              onClick={confirmarVenta}
              className="btn-boutique w-full py-3 text-base"
            >
              {procesando ? 'Procesando Venta...' : 'Confirmar Venta y Emitir Ticket'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal selector compacto de talla y color */}
      <Modal
        abierto={Boolean(productoModal)}
        onClose={() => setProductoModal(null)}
        titulo="Seleccionar Talla y Color"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setProductoModal(null)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-pos-variante"
              disabled={!varianteSeleccionada || stockDisponibleModal <= 0}
              className="btn-boutique"
            >
              Añadir al carrito
            </button>
          </>
        }
      >
        {productoModal && (
          <form id="form-pos-variante" onSubmit={confirmarAgregarModal} className="space-y-4">
            {/* Cabecera producto */}
            <div className="flex items-center gap-3.5 pb-3 border-b border-line">
              <div className="w-16 h-16 rounded-xl bg-peach-light border border-line overflow-hidden flex items-center justify-center shrink-0">
                {resolveImgUrl(productoModal.imagen_url, productoModal.imagen) ? (
                  <img
                    src={resolveImgUrl(productoModal.imagen_url, productoModal.imagen)}
                    alt={productoModal.nombre}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Shirt className="w-7 h-7 text-primary/60" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] font-bold text-muted">{productoModal.codigo}</p>
                <h3 className="font-serif text-base font-bold text-wine leading-snug line-clamp-2">
                  {productoModal.nombre}
                </h3>
                <p className="text-lg font-extrabold text-primary mt-0.5">
                  {formatMoney(productoModal.precio_venta)}
                </p>
              </div>
            </div>

            {/* Tallas */}
            <div>
              <label className="label-boutique">Talla</label>
              <div className="flex flex-wrap gap-2">
                {tallasModal.map((t) => {
                  const sinStock = t.stockTotal <= 0;
                  const activa = tallaElegida === t.talla;
                  return (
                    <button
                      key={t.talla}
                      type="button"
                      disabled={sinStock}
                      onClick={() => seleccionarTalla(t.talla)}
                      className={`min-w-[46px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        sinStock
                          ? 'border-gray-200 bg-gray-100 text-gray-400 line-through cursor-not-allowed'
                          : activa
                            ? 'bg-grad-accent text-white border-transparent shadow-sm'
                            : 'bg-white border-line text-wine hover:bg-peach-light'
                      }`}
                    >
                      {t.talla}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Colores de la talla elegida */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label-boutique mb-0">Color disponible</label>
                {varianteSeleccionada && (
                  <span
                    className={`text-xs font-bold ${
                      stockDisponibleModal > 0 ? 'text-success' : 'text-danger'
                    }`}
                  >
                    {varianteSeleccionada.stock_actual} u. disponibles
                    {enCarritoActual > 0 ? ` (${enCarritoActual} en carrito)` : ''}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-3 max-h-44 overflow-y-auto py-2 px-1">
                {coloresDeTalla.map((v) => {
                  const sinStockColor = Number(v.stock_actual) <= 0;
                  const seleccionado = varianteSeleccionada?.id_variante === v.id_variante;
                  return (
                    <button
                      key={v.id_variante}
                      type="button"
                      disabled={sinStockColor}
                      onClick={() => {
                        setVarianteElegidaId(v.id_variante);
                        setCantidadModal(1);
                      }}
                      title={`${v.color} (${v.stock_actual} u.)`}
                      className={`flex flex-col items-center gap-1.5 w-16 group transition ${
                        sinStockColor ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <ColorSwatch
                        hex={v.hex}
                        nombre={v.color}
                        size="lg"
                        seleccionado={seleccionado}
                      />
                      <span
                        className={`text-[11px] leading-tight text-center line-clamp-2 ${
                          seleccionado ? 'font-bold text-primary' : 'font-medium text-wine'
                        }`}
                      >
                        {v.color}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selector de cantidad */}
            <div className="flex items-center justify-between rounded-xl border border-line bg-appBg px-4 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Cantidad</p>
                <p className="text-[11px] text-muted">
                  Máximo por agregar: {stockDisponibleModal} u.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={cantidadModal <= 1}
                  onClick={() => setCantidadModal((c) => Math.max(1, c - 1))}
                  className="w-8 h-8 rounded-lg border border-line bg-white flex items-center justify-center text-wine hover:bg-peach-light disabled:opacity-40"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, stockDisponibleModal)}
                  value={cantidadModal}
                  autoFocus
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (Number.isNaN(val)) {
                      setCantidadModal(1);
                    } else {
                      setCantidadModal(Math.max(1, Math.min(val, Math.max(1, stockDisponibleModal))));
                    }
                  }}
                  className="w-14 text-center rounded-lg border border-line bg-white py-1 text-sm font-bold text-wine focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={cantidadModal >= stockDisponibleModal}
                  onClick={() =>
                    setCantidadModal((c) => Math.min(Math.max(1, stockDisponibleModal), c + 1))
                  }
                  className="w-8 h-8 rounded-lg border border-line bg-white flex items-center justify-center text-wine hover:bg-peach-light disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <TicketModal venta={ventaTicket} onClose={() => setVentaTicket(null)} />
    </div>
  );
}
