import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Layers,
  LockOpen,
  Minus,
  Plus,
  QrCode,
  Search,
  Shirt,
  ShoppingCart,
  Trash2,
  UserCheck,
} from 'lucide-react';
import api from '../../api/client';
import { extractApiError, formatMoney, resolveImgUrl } from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import TicketModal from '../../components/TicketModal';

const METODOS_PAGO = [
  { id: 'efectivo', label: 'Efectivo', icono: Banknote },
  { id: 'qr', label: 'QR / Banco', icono: QrCode },
  { id: 'tarjeta', label: 'Tarjeta', icono: CreditCard },
  { id: 'transferencia', label: 'Transferencia', icono: CheckCircle2 },
];

export default function PosPage() {
  const toast = useToast();

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cajaAbierta, setCajaAbierta] = useState(null);
  const [cajaAnteriorSinCerrar, setCajaAnteriorSinCerrar] = useState(false);
  const [cargando, setCargando] = useState(true);

  const [buscarPrenda, setBuscarPrenda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');

  const [carrito, setCarrito] = useState([]);
  const [idCliente, setIdCliente] = useState('');
  const [descuento, setDescuento] = useState('0');
  const [tipoVenta, setTipoVenta] = useState('contado'); // 'contado' | 'apartado'
  const [abonoInicial, setAbonoInicial] = useState('');

  const [pagoMixto, setPagoMixto] = useState(false);
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [referenciaPago, setReferenciaPago] = useState('');
  const [montoRecibido, setMontoRecibido] = useState('');

  // Pago mixto (2 métodos)
  const [monto1, setMonto1] = useState('');
  const [metodo2, setMetodo2] = useState('qr');
  const [referencia2, setReferencia2] = useState('');

  const [procesando, setProcesando] = useState(false);
  const [ventaTicket, setVentaTicket] = useState(null);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const res = await api.get('/ventas/pos-datos');
      setClientes(res.data.clientes || []);
      setProductos(res.data.productos || []);
      setCajaAbierta(res.data.caja_abierta || null);
      setCajaAnteriorSinCerrar(Boolean(res.data.caja_anterior_sin_cerrar));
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
    return Array.from(map.values());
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

  const agregarVariante = (producto, variante) => {
    if (variante.stock_actual <= 0) {
      toast.error('Esta variante no tiene existencias disponibles.');
      return;
    }

    setCarrito((prev) => {
      const existe = prev.find((item) => item.id_variante === variante.id_variante);
      if (existe) {
        if (existe.cantidad >= variante.stock_actual) {
          toast.error(`Solo hay ${variante.stock_actual} unidades disponibles.`);
          return prev;
        }
        return prev.map((item) =>
          item.id_variante === variante.id_variante
            ? { ...item, cantidad: item.cantidad + 1 }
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
          precio: Number(producto.precio_venta),
          stock_max: variante.stock_actual,
          cantidad: 1,
        },
      ];
    });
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
  const total = Math.max(0, Math.round((subtotal - descuentoNum) * 100) / 100);
  const montoACobrarHoy = tipoVenta === 'apartado' ? Math.max(0, Math.min(total, Number(abonoInicial || 0))) : total;

  const monto1Num = Math.max(0, Math.min(montoACobrarHoy, Number(monto1 || 0)));
  const monto2Num = Math.max(0, Math.round((montoACobrarHoy - monto1Num) * 100) / 100);

  const cambio =
    !pagoMixto && metodoPago === 'efectivo' && montoRecibido !== ''
      ? Math.max(0, Number(montoRecibido) - montoACobrarHoy)
      : 0;

  const confirmarVenta = async () => {
    if (!cajaAbierta || cajaAnteriorSinCerrar) {
      toast.error('Debes tener una caja abierta del día actual para registrar ventas.');
      return;
    }
    if (carrito.length === 0) {
      toast.error('Agrega al menos una prenda al carrito para cobrar.');
      return;
    }
    if (tipoVenta === 'apartado' && !idCliente) {
      toast.error('Para un apartado debes seleccionar a la clienta.');
      return;
    }
    if (!pagoMixto && metodoPago === 'efectivo' && montoRecibido !== '' && Number(montoRecibido) < montoACobrarHoy) {
      toast.error('El monto recibido en efectivo es menor al total a cobrar.');
      return;
    }
    if (pagoMixto && (monto1Num <= 0 || monto2Num <= 0)) {
      toast.error('En pago mixto ambos métodos deben tener un monto mayor a Bs 0,00.');
      return;
    }

    setProcesando(true);
    try {
      const payload = {
        id_cliente: idCliente ? Number(idCliente) : null,
        descuento: descuentoNum,
        tipo_venta: tipoVenta,
        abono_inicial: tipoVenta === 'apartado' ? montoACobrarHoy : undefined,
        items: carrito.map((item) => ({
          id_variante: item.id_variante,
          cantidad: item.cantidad,
        })),
      };

      if (pagoMixto && montoACobrarHoy > 0) {
        payload.pagos = [
          {
            metodo: metodoPago,
            monto: monto1Num,
            referencia: referenciaPago.trim() || null,
          },
          {
            metodo: metodo2,
            monto: monto2Num,
            referencia: referencia2.trim() || null,
          },
        ];
      } else {
        payload.metodo_pago = metodoPago;
        payload.referencia_pago = referenciaPago.trim() || null;
      }

      const res = await api.post('/ventas', payload);
      toast.exito(res.data.message);
      setVentaTicket(res.data.venta);
      setCarrito([]);
      setDescuento('0');
      setReferenciaPago('');
      setReferencia2('');
      setMonto1('');
      setMontoRecibido('');
      setAbonoInicial('');
      setIdCliente('');
      setTipoVenta('contado');
      setPagoMixto(false);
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
          <p className="text-sm text-muted">Selecciona prendas por talla/color y emite el comprobante.</p>
        </div>
        {cajaAbierta && !cajaAnteriorSinCerrar && (
          <Badge variante="success">
            Caja abierta · {cajaAbierta.sucursal}
          </Badge>
        )}
      </div>

      {!cargando && (!cajaAbierta || cajaAnteriorSinCerrar) && (
        <div className="rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-danger">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {cajaAnteriorSinCerrar
                  ? 'Existe una caja de un día anterior sin cerrar.'
                  : 'No hay una caja abierta para la jornada de hoy.'}
              </p>
              <p>No puedes registrar ventas hasta abrir la caja del día.</p>
            </div>
          </div>
          <Link to="/pagos" className="btn-boutique py-2 px-4 text-xs">
            <LockOpen className="w-4 h-4" /> Ir a Arqueo Diario
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Catálogo rápido izquierda */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="card-boutique p-3.5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscarPrenda}
                onChange={(e) => setBuscarPrenda(e.target.value)}
                placeholder="Buscar prenda por nombre o SKU..."
                className="input-boutique pl-10"
              />
            </div>
            <select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
              className="input-boutique sm:w-48"
            >
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id_categoria} value={c.id_categoria}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          {cargando ? (
            <div className="card-boutique p-10 text-center text-muted">Cargando prendas...</div>
          ) : productosFiltrados.length === 0 ? (
            <div className="card-boutique p-10 text-center text-muted">
              No se encontraron prendas con ese criterio.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {productosFiltrados.map((prod) => {
                const src = resolveImgUrl(prod.imagen_url, prod.imagen);
                const variantes = prod.variantes || [];
                return (
                  <div key={prod.id_producto} className="card-boutique p-3.5 flex flex-col justify-between gap-3">
                    <div className="flex gap-3">
                      <div className="w-16 h-16 rounded-xl bg-peach-light border border-line overflow-hidden flex items-center justify-center shrink-0">
                        {src ? (
                          <img
                            src={src}
                            alt={prod.nombre}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Shirt className="w-6 h-6 text-primary/60" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-muted">{prod.codigo}</p>
                        <h3 className="font-bold text-sm text-wine line-clamp-1">{prod.nombre}</h3>
                        <p className="text-base font-extrabold text-primary mt-0.5">
                          {formatMoney(prod.precio_venta)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-line">
                      {variantes.length === 0 ? (
                        <span className="text-xs text-muted">Sin variantes activas</span>
                      ) : (
                        variantes.map((v) => {
                          const sinStock = v.stock_actual <= 0;
                          return (
                            <button
                              key={v.id_variante}
                              type="button"
                              disabled={sinStock}
                              onClick={() => agregarVariante(prod, v)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                sinStock
                                  ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                                  : 'border-line bg-appBg text-wine hover:border-primary hover:bg-peach-light'
                              }`}
                            >
                              {v.talla} · {v.color}{' '}
                              <span className={sinStock ? '' : 'text-primary font-bold'}>
                                ({v.stock_actual})
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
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
            {/* Tipo de operación: Contado vs Apartado */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipoVenta('contado')}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  tipoVenta === 'contado'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white border-line text-wine'
                }`}
              >
                Venta al Contado
              </button>
              <button
                type="button"
                onClick={() => setTipoVenta('apartado')}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  tipoVenta === 'apartado'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white border-line text-wine'
                }`}
              >
                Apartado / Abono
              </button>
            </div>

            {/* Clienta */}
            <div>
              <label className="label-boutique flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-primary" /> Clienta {tipoVenta === 'apartado' ? '(Obligatoria)' : '(Opcional)'}
              </label>
              <select
                value={idCliente}
                onChange={(e) => setIdCliente(e.target.value)}
                className="input-boutique"
              >
                <option value="">{tipoVenta === 'apartado' ? 'Selecciona una clienta...' : 'Público General'}</option>
                {clientes.map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.nombre_completo} {c.telefono ? `(${c.telefono})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Ítems del carrito */}
            <div className="max-h-52 overflow-y-auto divide-y divide-line border border-line rounded-xl bg-appBg/40">
              {carrito.length === 0 ? (
                <p className="py-7 px-4 text-center text-xs text-muted">
                  Toca una variante de prenda para añadirla al carrito.
                </p>
              ) : (
                carrito.map((item) => (
                  <div key={item.id_variante} className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-wine truncate">{item.nombre}</p>
                      <p className="text-[11px] text-muted">
                        {item.talla} · {item.color} · {formatMoney(item.precio)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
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

                    <div className="text-right min-w-[68px]">
                      <p className="text-xs font-extrabold text-primary">
                        {formatMoney(item.precio * item.cantidad)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => quitarItem(item.id_variante)}
                      className="text-muted hover:text-danger p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {tipoVenta === 'apartado' && (
              <div>
                <label className="label-boutique">Abono inicial cobrado hoy (Bs)</label>
                <input
                  type="number"
                  min="0"
                  max={total}
                  step="0.50"
                  value={abonoInicial}
                  onChange={(e) => setAbonoInicial(e.target.value)}
                  placeholder="Ej. 50.00"
                  className="input-boutique font-bold"
                />
              </div>
            )}

            {/* Método de pago + Toggle Pago Mixto */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label-boutique mb-0">
                  {pagoMixto ? 'Método 1' : 'Método de pago'}
                </label>
                <button
                  type="button"
                  onClick={() => setPagoMixto((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border transition ${
                    pagoMixto
                      ? 'bg-wine text-white border-wine'
                      : 'bg-white text-wine border-line hover:bg-peach-light'
                  }`}
                >
                  <Layers className="w-3 h-3" /> {pagoMixto ? 'Pago mixto ON' : 'Dividir en 2 métodos'}
                </button>
              </div>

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

            {pagoMixto && (
              <div className="rounded-xl border border-line bg-peach-light/30 p-3 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label-boutique">Monto 1 ({metodoPago})</label>
                    <input
                      type="number"
                      min="0.10"
                      max={montoACobrarHoy}
                      step="0.50"
                      value={monto1}
                      onChange={(e) => setMonto1(e.target.value)}
                      className="input-boutique py-1.5"
                    />
                  </div>
                  {metodoPago !== 'efectivo' && (
                    <div>
                      <label className="label-boutique">Ref. 1</label>
                      <input
                        type="text"
                        value={referenciaPago}
                        onChange={(e) => setReferenciaPago(e.target.value)}
                        className="input-boutique py-1.5"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label-boutique">Método 2 ({formatMoney(monto2Num)})</label>
                    <select
                      value={metodo2}
                      onChange={(e) => setMetodo2(e.target.value)}
                      className="input-boutique py-1.5"
                    >
                      {METODOS_PAGO.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                  {metodo2 !== 'efectivo' && (
                    <div>
                      <label className="label-boutique">Ref. 2</label>
                      <input
                        type="text"
                        value={referencia2}
                        onChange={(e) => setReferencia2(e.target.value)}
                        className="input-boutique py-1.5"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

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

              {!pagoMixto && (
                metodoPago === 'efectivo' ? (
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
                )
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
                <span>{tipoVenta === 'apartado' ? 'Total Apartado' : 'Total a Cobrar'}</span>
                <span className="text-primary">{formatMoney(total)}</span>
              </div>
              {tipoVenta === 'apartado' && (
                <div className="flex justify-between text-xs font-bold text-wine">
                  <span>Cobrado hoy en caja</span>
                  <span className="text-success">{formatMoney(montoACobrarHoy)}</span>
                </div>
              )}
              {!pagoMixto && metodoPago === 'efectivo' && montoRecibido !== '' && (
                <div className="flex justify-between text-xs font-bold text-success pt-1">
                  <span>Cambio a devolver</span>
                  <span>{formatMoney(cambio)}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={procesando || carrito.length === 0 || !cajaAbierta || cajaAnteriorSinCerrar}
              onClick={confirmarVenta}
              className="btn-boutique w-full py-3 text-base"
            >
              {procesando ? 'Procesando Venta...' : 'Confirmar Venta y Emitir Ticket'}
            </button>
          </div>
        </div>
      </div>

      <TicketModal venta={ventaTicket} onClose={() => setVentaTicket(null)} />
    </div>
  );
}
