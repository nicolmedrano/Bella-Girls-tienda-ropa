import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Layers,
  LockOpen,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  Shirt,
  ShoppingCart,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  extractApiError,
  formatDate,
  formatMoney,
  formatNumber,
  imagenUrl,
  METODOS_PAGO_LABELS,
  METODOS_PAGO_OPCIONES,
} from '../../utils/formatters';
import { useToast } from '../../components/ui/ToastContext';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ColorSwatch from '../../components/ui/ColorSwatch';
import TicketModal from '../../components/TicketModal';

const ICONOS_METODO_PAGO = {
  efectivo: Banknote,
  qr: QrCode,
  tarjeta: CreditCard,
  transferencia: CheckCircle2,
};

const METODOS_PAGO = METODOS_PAGO_OPCIONES.map((m) => ({
  ...m,
  icono: ICONOS_METODO_PAGO[m.id] || Banknote,
}));

const BILLETES_BOLIVIA = [10, 20, 50, 100, 200];

const REGEX_DECIMAL_2 = /^\d+(?:[.,]\d{1,2})?$/;

function redondear2(valor) {
  const num = Number(valor || 0);
  if (Number.isNaN(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function formatearInputDecimal(num) {
  return redondear2(num).toFixed(2).replace('.', ',');
}

function construirEnlaceWhatsappVenta(venta) {
  const telRaw = venta?.cliente?.whatsapp_numero || venta?.cliente?.telefono || '';
  let digitos = String(telRaw).replace(/\D/g, '');
  if (!digitos) return null;
  if (digitos.length === 8) digitos = `591${digitos}`;

  const metodo =
    METODOS_PAGO_LABELS[venta?.pagos?.[0]?.metodo] ||
    venta?.pagos?.[0]?.metodo ||
    'Efectivo';

  const lineas = [
    `*Bella Girls Boutique* 🌸`,
    `Comprobante *#${venta.numero_factura}*`,
    `Fecha: ${formatDate(venta.fecha_venta, true)}`,
    ``,
    `*Detalle:*`,
    ...(venta.detalles || []).map(
      (d) =>
        `• ${d.cantidad}x ${d.variante?.producto?.nombre || 'Prenda'} (${d.variante?.talla} · ${d.variante?.color}) — ${formatMoney(d.subtotal)}`
    ),
    ``,
    `Subtotal: ${formatMoney(venta.subtotal)}`,
  ];

  if (Number(venta.descuento || 0) > 0) {
    lineas.push(`Descuento: - ${formatMoney(venta.descuento)}`);
  }

  lineas.push(`*Total: ${formatMoney(venta.total)}*`);
  lineas.push(`Método de pago: ${metodo}`);

  if (venta.monto_recibido !== null && venta.monto_recibido !== undefined) {
    lineas.push(`Recibido: ${formatMoney(venta.monto_recibido)}`);
  }
  if (Number(venta.cambio_devuelto || 0) > 0) {
    lineas.push(`Cambio: ${formatMoney(venta.cambio_devuelto)}`);
  }

  lineas.push(``, `¡Gracias por tu compra! ✨`);
  return `https://wa.me/${digitos}?text=${encodeURIComponent(lineas.join('\n'))}`;
}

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
  const src = imagenUrl(prod.imagen_url || prod.imagen);

  useEffect(() => {
    setImgError(false);
  }, [src]);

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
  const { esAdmin } = useAuth();

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cajaAbierta, setCajaAbierta] = useState(null);
  const [cajaAnteriorSinCerrar, setCajaAnteriorSinCerrar] = useState(false);
  const [cargando, setCargando] = useState(true);

  // Búsqueda y filtro catálogo
  const [buscarPrenda, setBuscarPrenda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');

  // Selector de variante (modal compacto)
  const [productoModal, setProductoModal] = useState(null);
  const [modalImgError, setModalImgError] = useState(false);
  const [tallaElegida, setTallaElegida] = useState('');
  const [varianteElegidaId, setVarianteElegidaId] = useState(null);
  const [cantidadModal, setCantidadModal] = useState(1);

  // Carrito, apartados y cobro
  const [carrito, setCarrito] = useState([]);
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const [idCliente, setIdCliente] = useState('');
  const [descuentoTipo, setDescuentoTipo] = useState('bs');
  const [descuento, setDescuento] = useState('');
  const [motivoDescuento, setMotivoDescuento] = useState('');
  const [descuentoMaxVendedor, setDescuentoMaxVendedor] = useState(20);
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

  // Mini-modal clienta rápida
  const [modalNuevaClienta, setModalNuevaClienta] = useState(false);
  const [nuevaClientaForm, setNuevaClientaForm] = useState({ nombre: '', telefono: '' });
  const [guardandoClienta, setGuardandoClienta] = useState(false);
  const [errorClienta, setErrorClienta] = useState('');

  const [procesando, setProcesando] = useState(false);
  const procesandoRef = useRef(false);
  const [ventaCompletada, setVentaCompletada] = useState(null);
  const [ventaTicket, setVentaTicket] = useState(null);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const res = await api.get('/ventas/pos-datos');
      setClientes(res.data.clientes || []);
      setProductos(res.data.productos || []);
      if (res.data.config_cobro?.descuento_max_vendedor_porcentaje !== undefined) {
        setDescuentoMaxVendedor(Number(res.data.config_cobro.descuento_max_vendedor_porcentaje));
      }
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
    setModalImgError(false);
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
    setCarrito((prev) => {
      const next = prev.filter((item) => item.id_variante !== idVariante);
      if (next.length === 0) setConfirmarVaciar(false);
      return next;
    });
  };

  const vaciarCarrito = () => {
    setCarrito([]);
    setConfirmarVaciar(false);
    setDescuento('');
    setMotivoDescuento('');
    setMontoRecibido('');
    setAbonoInicial('');
    setMonto1('');
    setReferenciaPago('');
    setReferencia2('');
    setPagoMixto(false);
    setTipoVenta('contado');
  };

  const totalPrendas = useMemo(
    () => carrito.reduce((acc, item) => acc + item.cantidad, 0),
    [carrito]
  );

  const subtotal = useMemo(
    () => redondear2(carrito.reduce((acc, item) => acc + redondear2(item.precio * item.cantidad), 0)),
    [carrito]
  );

  const descuentoEstado = useMemo(() => {
    const raw = String(descuento || '').trim();
    if (raw === '') {
      return { valido: true, valor: 0, montoBs: 0, error: '' };
    }

    if (!REGEX_DECIMAL_2.test(raw)) {
      return {
        valido: false,
        valor: 0,
        montoBs: 0,
        error: 'Ingresa un monto válido (no negativo, máximo 2 decimales).',
      };
    }

    const valor = redondear2(raw.replace(',', '.'));
    if (valor < 0) {
      return { valido: false, valor: 0, montoBs: 0, error: 'El descuento no puede ser negativo.' };
    }

    if (descuentoTipo === 'porcentaje') {
      if (valor > 100) {
        return {
          valido: false,
          valor,
          montoBs: 0,
          error: 'El porcentaje debe estar entre 0 y 100.',
        };
      }
      const montoBs = redondear2(subtotal * (valor / 100));
      if (!esAdmin && valor > 0 && valor > descuentoMaxVendedor + 0.0001) {
        return {
          valido: false,
          valor,
          montoBs,
          error: `Descuentos mayores al ${formatNumber(descuentoMaxVendedor)} % requieren rol Administrador.`,
        };
      }
      return { valido: true, valor, montoBs, error: '' };
    }

    // Tipo Bs
    if (valor > subtotal) {
      return {
        valido: false,
        valor,
        montoBs: 0,
        error: 'El descuento no puede superar el subtotal.',
      };
    }
    const porcentajeEquivalente = subtotal > 0 ? (valor / subtotal) * 100 : 0;
    if (!esAdmin && valor > 0 && porcentajeEquivalente > descuentoMaxVendedor + 0.0001) {
      return {
        valido: false,
        valor,
        montoBs: valor,
        error: `Descuentos mayores al ${formatNumber(descuentoMaxVendedor)} % requieren rol Administrador.`,
      };
    }

    return { valido: true, valor, montoBs: valor, error: '' };
  }, [descuento, descuentoTipo, subtotal, esAdmin, descuentoMaxVendedor]);

  const descuentoNum = carrito.length === 0 ? 0 : descuentoEstado.montoBs;
  const total = carrito.length === 0 ? 0 : redondear2(Math.max(0, subtotal - descuentoNum));

  const abonoInicialRaw = redondear2(String(abonoInicial || '').replace(',', '.'));
  const montoACobrarHoy =
    tipoVenta === 'apartado'
      ? redondear2(Math.max(0, Math.min(total, Number.isNaN(abonoInicialRaw) ? 0 : abonoInicialRaw)))
      : total;

  const monto1Raw = redondear2(String(monto1 || '').replace(',', '.'));
  const monto1Num = redondear2(Math.max(0, Math.min(montoACobrarHoy, Number.isNaN(monto1Raw) ? 0 : monto1Raw)));
  const monto2Num = redondear2(Math.max(0, montoACobrarHoy - monto1Num));

  const recibidoEstado = useMemo(() => {
    if (pagoMixto || metodoPago !== 'efectivo' || carrito.length === 0 || montoACobrarHoy <= 0) {
      return { valido: true, valor: 0, cambio: 0, falta: 0, vacio: true, error: '' };
    }

    const raw = String(montoRecibido || '').trim();
    if (raw === '') {
      return {
        valido: false,
        valor: 0,
        cambio: 0,
        falta: montoACobrarHoy,
        vacio: true,
        error: '',
      };
    }

    if (!REGEX_DECIMAL_2.test(raw)) {
      return {
        valido: false,
        valor: 0,
        cambio: 0,
        falta: montoACobrarHoy,
        vacio: false,
        error: 'Ingresa un monto válido (máximo 2 decimales).',
      };
    }

    const valor = redondear2(raw.replace(',', '.'));
    if (valor < montoACobrarHoy) {
      return {
        valido: false,
        valor,
        cambio: 0,
        falta: redondear2(montoACobrarHoy - valor),
        vacio: false,
        error: '',
      };
    }

    return {
      valido: true,
      valor,
      cambio: redondear2(valor - montoACobrarHoy),
      falta: 0,
      vacio: false,
      error: '',
    };
  }, [pagoMixto, metodoPago, montoRecibido, carrito.length, montoACobrarHoy]);

  const puedeConfirmar =
    !procesando &&
    carrito.length > 0 &&
    Boolean(cajaAbierta) &&
    !cajaAnteriorSinCerrar &&
    descuentoEstado.valido &&
    (pagoMixto || metodoPago !== 'efectivo' || montoACobrarHoy <= 0 || recibidoEstado.valido);

  const seleccionarMetodoPago = (nuevoMetodo) => {
    setMetodoPago(nuevoMetodo);
    setMontoRecibido('');
    if (nuevoMetodo === 'efectivo') {
      setReferenciaPago('');
    }
  };

  const aplicarExacto = () => {
    setMontoRecibido(formatearInputDecimal(montoACobrarHoy));
  };

  const sumarBillete = (billete) => {
    const raw = String(montoRecibido || '').trim().replace(',', '.');
    const actual = raw !== '' && REGEX_DECIMAL_2.test(raw) ? redondear2(raw) : 0;
    setMontoRecibido(formatearInputDecimal(actual + billete));
  };

  const guardarClientaRapida = async (e) => {
    e.preventDefault();
    const nombreLimpio = nuevaClientaForm.nombre.trim();
    const telefonoLimpio = nuevaClientaForm.telefono.trim();

    if (!nombreLimpio) {
      setErrorClienta('El nombre es obligatorio.');
      return;
    }
    if (!telefonoLimpio) {
      setErrorClienta('El teléfono es obligatorio.');
      return;
    }

    const partes = nombreLimpio.split(/\s+/);
    const nombre = partes[0];
    const apellido = partes.slice(1).join(' ');

    setGuardandoClienta(true);
    setErrorClienta('');
    try {
      const res = await api.post('/clientes', {
        nombre,
        apellido,
        telefono: telefonoLimpio,
        origen: 'tienda_fisica',
        canal_preferido: 'whatsapp',
        rapido: true,
      });

      const creada = res.data.cliente;
      setClientes((prev) => [creada, ...prev]);
      setIdCliente(String(creada.id_cliente));
      setModalNuevaClienta(false);
      setNuevaClientaForm({ nombre: '', telefono: '' });
      toast.exito(res.data.message);
    } catch (err) {
      setErrorClienta(extractApiError(err, 'No se pudo registrar la clienta.'));
    } finally {
      setGuardandoClienta(false);
    }
  };

  const confirmarVenta = async () => {
    if (procesandoRef.current) return;

    if (!cajaAbierta || cajaAnteriorSinCerrar) {
      toast.error('Debes tener una caja abierta del día actual para registrar ventas.');
      return;
    }
    if (carrito.length === 0) {
      toast.error('Agrega al menos una prenda al carrito para cobrar.');
      return;
    }
    if (!descuentoEstado.valido) {
      toast.error(descuentoEstado.error || 'Revisa el descuento ingresado.');
      return;
    }
    if (tipoVenta === 'apartado' && !idCliente) {
      toast.error('Para un apartado debes seleccionar a la clienta.');
      return;
    }
    if (!pagoMixto && metodoPago === 'efectivo' && montoACobrarHoy > 0 && !recibidoEstado.valido) {
      toast.error(
        recibidoEstado.error ||
          `Ingresa el monto recibido en efectivo (mínimo ${formatMoney(montoACobrarHoy)}).`
      );
      return;
    }
    if (pagoMixto && montoACobrarHoy > 0 && (monto1Num <= 0 || monto2Num <= 0)) {
      toast.error('En pago mixto ambos métodos deben tener un monto mayor a Bs 0,00.');
      return;
    }

    procesandoRef.current = true;
    setProcesando(true);
    try {
      const payload = {
        id_cliente: idCliente ? Number(idCliente) : null,
        descuento_tipo: descuentoTipo,
        descuento_valor: descuentoEstado.valor,
        motivo_descuento: descuentoNum > 0 ? (motivoDescuento.trim() || null) : null,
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
            referencia: metodoPago !== 'efectivo' ? (referenciaPago.trim() || null) : null,
          },
          {
            metodo: metodo2,
            monto: monto2Num,
            referencia: metodo2 !== 'efectivo' ? (referencia2.trim() || null) : null,
          },
        ];
      } else {
        payload.metodo_pago = metodoPago;
        payload.monto_recibido =
          metodoPago === 'efectivo' && montoACobrarHoy > 0 ? recibidoEstado.valor : null;
        payload.referencia_pago = metodoPago !== 'efectivo' ? (referenciaPago.trim() || null) : null;
      }

      const res = await api.post('/ventas', payload);
      setVentaCompletada(res.data.venta);
      setCarrito([]);
      setConfirmarVaciar(false);
      setDescuentoTipo('bs');
      setDescuento('');
      setMotivoDescuento('');
      setMetodoPago('efectivo');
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
      procesandoRef.current = false;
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
          <div className="px-5 py-4 bg-gradient-to-r from-[#FAD9E6] to-[#FFE7D4] border-b border-line flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingCart className="w-5 h-5 text-primary shrink-0" />
              <h2 className="font-serif text-lg font-bold text-wine truncate">Resumen de Cobro</h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {carrito.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmarVaciar(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/80 border border-line px-2.5 py-1 text-[11px] font-bold text-danger hover:bg-danger-bg transition"
                >
                  <Trash2 className="w-3 h-3" />
                  Vaciar
                </button>
              )}
              <Badge variante="primary">
                {totalPrendas} {totalPrendas === 1 ? 'prenda' : 'prendas'}
              </Badge>
            </div>
          </div>

          {confirmarVaciar && carrito.length > 0 && (
            <div
              role="alert"
              className="px-4 py-2.5 bg-danger-bg border-b border-danger/20 flex items-center justify-between gap-2 text-xs"
            >
              <span className="font-bold text-danger">¿Vaciar el carrito?</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmarVaciar(false)}
                  className="rounded-lg bg-white border border-line px-2.5 py-1 font-semibold text-wine hover:bg-peach-light transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={vaciarCarrito}
                  className="rounded-lg bg-danger px-2.5 py-1 font-bold text-white hover:opacity-90 transition"
                >
                  Sí, vaciar
                </button>
              </div>
            </div>
          )}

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
              <label htmlFor="pos-cliente" className="label-boutique flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-primary" /> Clienta{' '}
                {tipoVenta === 'apartado' ? '(Obligatoria)' : '(Opcional)'}
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="pos-cliente"
                  value={idCliente}
                  onChange={(e) => setIdCliente(e.target.value)}
                  className="input-boutique flex-1 min-w-0"
                >
                  <option value="">
                    {tipoVenta === 'apartado' ? 'Selecciona una clienta...' : 'Público General'}
                  </option>
                  {clientes.map((c) => (
                    <option key={c.id_cliente} value={c.id_cliente}>
                      {c.nombre_completo} {c.telefono ? `(${c.telefono})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setErrorClienta('');
                    setNuevaClientaForm({ nombre: '', telefono: '' });
                    setModalNuevaClienta(true);
                  }}
                  title="Registrar nueva clienta rápida"
                  className="inline-flex items-center gap-1 rounded-xl border border-primary/40 bg-peach-light/70 px-3 py-2.5 text-xs font-bold text-primary hover:bg-grad-accent hover:text-white hover:border-transparent transition shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  + Nueva
                </button>
              </div>
            </div>

            {/* Ítems del carrito */}
            <div className="max-h-64 overflow-y-auto divide-y divide-line border border-line rounded-xl bg-appBg/40">
              {carrito.length === 0 ? (
                <p className="py-7 px-4 text-center text-xs text-muted">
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
                        aria-label={`Disminuir cantidad de ${item.nombre}`}
                        onClick={() => cambiarCantidad(item.id_variante, -1)}
                        className="w-6 h-6 rounded-md border border-line bg-white flex items-center justify-center hover:bg-peach-light"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{item.cantidad}</span>
                      <button
                        type="button"
                        aria-label={`Aumentar cantidad de ${item.nombre}`}
                        onClick={() => cambiarCantidad(item.id_variante, 1)}
                        className="w-6 h-6 rounded-md border border-line bg-white flex items-center justify-center hover:bg-peach-light"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right min-w-[72px] shrink-0">
                      <p className="text-xs font-extrabold text-primary">
                        {formatMoney(redondear2(item.precio * item.cantidad))}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`Quitar ${item.nombre} del carrito`}
                      onClick={() => quitarItem(item.id_variante)}
                      className="text-muted hover:text-danger p-1 shrink-0"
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
                <span className="label-boutique mb-0">
                  {pagoMixto ? 'Método 1' : 'Método de pago'}
                </span>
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

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Método de pago">
                {METODOS_PAGO.map((m) => {
                  const Icono = m.icono;
                  const activo = metodoPago === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => seleccionarMetodoPago(m.id)}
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

            {/* Descuento + Recibido o Referencia */}
            <div className="space-y-3">
              <div>
                <label htmlFor="pos-descuento" className="label-boutique">
                  Descuento ({descuentoTipo === 'porcentaje' ? '%' : 'Bs'})
                </label>
                <div className="flex items-stretch gap-2">
                  <input
                    id="pos-descuento"
                    type="text"
                    inputMode="decimal"
                    value={descuento}
                    onChange={(e) => setDescuento(e.target.value)}
                    placeholder="0,00"
                    aria-invalid={!descuentoEstado.valido}
                    aria-describedby={!descuentoEstado.valido ? 'pos-descuento-error' : undefined}
                    className={`input-boutique flex-1 ${
                      !descuentoEstado.valido
                        ? 'border-danger bg-danger-bg/40 focus:border-danger focus:ring-danger/20'
                        : ''
                    }`}
                  />
                  <div
                    role="group"
                    aria-label="Tipo de descuento"
                    className="inline-flex rounded-xl border border-line bg-appBg p-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      aria-pressed={descuentoTipo === 'bs'}
                      onClick={() => setDescuentoTipo('bs')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                        descuentoTipo === 'bs'
                          ? 'bg-grad-accent text-white shadow-xs'
                          : 'text-wine hover:bg-peach-light/60'
                      }`}
                    >
                      Bs
                    </button>
                    <button
                      type="button"
                      aria-pressed={descuentoTipo === 'porcentaje'}
                      onClick={() => setDescuentoTipo('porcentaje')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                        descuentoTipo === 'porcentaje'
                          ? 'bg-grad-accent text-white shadow-xs'
                          : 'text-wine hover:bg-peach-light/60'
                      }`}
                    >
                      %
                    </button>
                  </div>
                </div>
                {!descuentoEstado.valido && (
                  <p id="pos-descuento-error" role="alert" className="text-xs font-semibold text-danger mt-1">
                    {descuentoEstado.error}
                  </p>
                )}
              </div>

              {descuentoNum > 0 && (
                <div>
                  <label htmlFor="pos-motivo-descuento" className="label-boutique">
                    Motivo del descuento (opcional)
                  </label>
                  <input
                    id="pos-motivo-descuento"
                    type="text"
                    maxLength={255}
                    value={motivoDescuento}
                    onChange={(e) => setMotivoDescuento(e.target.value)}
                    placeholder="Ej: Clienta frecuente, promoción..."
                    className="input-boutique"
                  />
                </div>
              )}

              {!pagoMixto && (
                metodoPago === 'efectivo' ? (
                  <div className="space-y-2">
                    <label htmlFor="pos-monto-recibido" className="label-boutique">
                      Recibido (Bs){montoACobrarHoy > 0 ? ' *' : ''}
                    </label>
                    <input
                      id="pos-monto-recibido"
                      type="text"
                      inputMode="decimal"
                      value={montoRecibido}
                      onChange={(e) => setMontoRecibido(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (puedeConfirmar) {
                            confirmarVenta();
                          }
                        }
                      }}
                      placeholder="0,00"
                      aria-invalid={Boolean(recibidoEstado.error)}
                      aria-describedby={recibidoEstado.error ? 'pos-recibido-error' : undefined}
                      className={`input-boutique ${
                        recibidoEstado.error
                          ? 'border-danger bg-danger-bg/40 focus:border-danger focus:ring-danger/20'
                          : ''
                      }`}
                    />
                    {recibidoEstado.error && (
                      <p id="pos-recibido-error" role="alert" className="text-xs font-semibold text-danger">
                        {recibidoEstado.error}
                      </p>
                    )}

                    {/* Botones rápidos de efectivo (Exacto + billetes de Bolivia) */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={carrito.length === 0 || montoACobrarHoy <= 0}
                        onClick={aplicarExacto}
                        className="rounded-lg border border-primary/40 bg-peach-light/80 px-2.5 py-1 text-xs font-bold text-primary hover:bg-grad-accent hover:text-white hover:border-transparent transition disabled:opacity-40"
                      >
                        Exacto
                      </button>
                      {BILLETES_BOLIVIA.map((billete) => (
                        <button
                          key={billete}
                          type="button"
                          disabled={carrito.length === 0 || montoACobrarHoy <= 0}
                          onClick={() => sumarBillete(billete)}
                          className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-bold text-wine hover:bg-peach-light transition disabled:opacity-40"
                        >
                          +{billete}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="pos-referencia-pago" className="label-boutique">
                      N° Referencia (opcional)
                    </label>
                    <input
                      id="pos-referencia-pago"
                      type="text"
                      maxLength={100}
                      value={referenciaPago}
                      onChange={(e) => setReferenciaPago(e.target.value)}
                      placeholder="N° comprobante o código"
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
                <div className="flex justify-between text-danger">
                  <span>
                    Descuento
                    {descuentoTipo === 'porcentaje' && descuentoEstado.valor > 0
                      ? ` (${formatNumber(descuentoEstado.valor)} %)`
                      : ''}
                  </span>
                  <span className="font-semibold">- {formatMoney(descuentoNum)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline border-t border-line pt-2">
                <span className="font-bold text-wine">
                  {tipoVenta === 'apartado' ? 'Total Apartado' : 'Total a Cobrar'}
                </span>
                <span className="text-xl font-extrabold text-primary">{formatMoney(total)}</span>
              </div>

              {tipoVenta === 'apartado' && (
                <div className="flex justify-between text-xs font-bold text-wine">
                  <span>Cobrado hoy en caja</span>
                  <span className="text-success">{formatMoney(montoACobrarHoy)}</span>
                </div>
              )}

              {!pagoMixto && metodoPago === 'efectivo' && montoACobrarHoy > 0 && (
                <>
                  <div className="flex justify-between text-xs text-muted pt-1">
                    <span>Recibido</span>
                    <span className="font-semibold text-wine">
                      {formatMoney(carrito.length === 0 ? 0 : recibidoEstado.valor)}
                    </span>
                  </div>
                  {carrito.length > 0 && recibidoEstado.falta > 0 ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex justify-between text-xs font-bold text-danger pt-0.5"
                    >
                      <span>Falta</span>
                      <span>{formatMoney(recibidoEstado.falta)}</span>
                    </div>
                  ) : (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex justify-between text-sm font-extrabold text-success pt-0.5"
                    >
                      <span>Cambio a devolver</span>
                      <span>{formatMoney(carrito.length === 0 ? 0 : recibidoEstado.cambio)}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              disabled={!puedeConfirmar}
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
                {imagenUrl(productoModal.imagen_url || productoModal.imagen) && !modalImgError ? (
                  <img
                    src={imagenUrl(productoModal.imagen_url || productoModal.imagen)}
                    alt={productoModal.nombre}
                    onError={() => setModalImgError(true)}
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

      {/* Mini-formulario rápida de nueva clienta */}
      <Modal
        abierto={modalNuevaClienta}
        onClose={() => !guardandoClienta && setModalNuevaClienta(false)}
        titulo="Nueva Clienta Rápida"
        subtitulo="Registra y selecciona sin salir del Punto de Venta"
        size="sm"
        footer={
          <>
            <button
              type="button"
              disabled={guardandoClienta}
              onClick={() => setModalNuevaClienta(false)}
              className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-wine hover:bg-peach-light transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-pos-nueva-clienta"
              disabled={guardandoClienta}
              className="btn-boutique"
            >
              {guardandoClienta ? 'Guardando...' : 'Guardar y Seleccionar'}
            </button>
          </>
        }
      >
        <form id="form-pos-nueva-clienta" onSubmit={guardarClientaRapida} className="space-y-4">
          {errorClienta && (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger-bg px-3 py-2 text-xs font-semibold text-danger">
              {errorClienta}
            </p>
          )}
          <div>
            <label htmlFor="pos-nueva-clienta-nombre" className="label-boutique">
              Nombre completo *
            </label>
            <input
              id="pos-nueva-clienta-nombre"
              type="text"
              required
              autoFocus
              maxLength={150}
              value={nuevaClientaForm.nombre}
              onChange={(e) => setNuevaClientaForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: Camila Rojas"
              className="input-boutique"
            />
          </div>
          <div>
            <label htmlFor="pos-nueva-clienta-tel" className="label-boutique">
              Teléfono / WhatsApp (+591) *
            </label>
            <input
              id="pos-nueva-clienta-tel"
              type="tel"
              inputMode="tel"
              required
              maxLength={30}
              value={nuevaClientaForm.telefono}
              onChange={(e) => setNuevaClientaForm((f) => ({ ...f, telefono: e.target.value }))}
              placeholder="Ej: 71234567"
              className="input-boutique"
            />
            <p className="text-[11px] text-muted mt-1">Celular de Bolivia (8 dígitos iniciando en 6 o 7).</p>
          </div>
        </form>
      </Modal>

      {/* Modal de éxito: Venta registrada */}
      <Modal
        abierto={Boolean(ventaCompletada)}
        onClose={() => setVentaCompletada(null)}
        titulo="Venta registrada"
        subtitulo={
          ventaCompletada
            ? `Comprobante #${ventaCompletada.numero_factura} · ${formatDate(ventaCompletada.fecha_venta, true)}`
            : ''
        }
        size="sm"
        footer={
          <div className="w-full flex flex-wrap items-center justify-end gap-2">
            {construirEnlaceWhatsappVenta(ventaCompletada) && (
              <a
                href={construirEnlaceWhatsappVenta(ventaCompletada)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-success/40 bg-success-bg px-4 py-2 text-sm font-bold text-success hover:bg-success hover:text-white transition"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar por WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setVentaTicket(ventaCompletada);
                setVentaCompletada(null);
              }}
              className="rounded-full border border-primary bg-white px-4 py-2 text-sm font-semibold text-primary hover:bg-peach-light transition inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Imprimir ticket
            </button>
            <button
              type="button"
              onClick={() => setVentaCompletada(null)}
              className="btn-boutique"
            >
              Nueva venta
            </button>
          </div>
        }
      >
        {ventaCompletada && (
          <div className="space-y-4 text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-success-bg text-success flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-line bg-appBg p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Total cobrado</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-primary mt-1">
                  {formatMoney(ventaCompletada.total)}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-success-bg/50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Cambio a devolver</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-success mt-1">
                  {formatMoney(ventaCompletada.cambio_devuelto ?? 0)}
                </p>
              </div>
            </div>

            <p className="text-xs text-muted">
              Clienta:{' '}
              <strong className="text-wine">
                {ventaCompletada.cliente
                  ? `${ventaCompletada.cliente.nombre} ${ventaCompletada.cliente.apellido}`.trim()
                  : 'Público General'}
              </strong>{' '}
              · Método:{' '}
              <strong className="text-wine">
                {METODOS_PAGO_LABELS[ventaCompletada.pagos?.[0]?.metodo] ||
                  ventaCompletada.pagos?.[0]?.metodo ||
                  'Efectivo'}
              </strong>
              {ventaCompletada.pagos?.[0]?.referencia && (
                <>
                  {' '}
                  · Ref: <strong className="font-mono text-wine">{ventaCompletada.pagos[0].referencia}</strong>
                </>
              )}
            </p>
          </div>
        )}
      </Modal>

      <TicketModal venta={ventaTicket} onClose={() => setVentaTicket(null)} />
    </div>
  );
}
