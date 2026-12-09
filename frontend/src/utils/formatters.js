export function formatMoney(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Bs 0,00';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Bs ${formattedInt},${decPart}`;
}

export function formatNumber(value, decimals = 0) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return decimals > 0 ? `0,${'0'.repeat(decimals)}` : '0';
  return num.toLocaleString('es-BO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDate(value, withTime = false) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  if (withTime) {
    return date.toLocaleString('es-BO', {
      timeZone: 'America/La_Paz',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function imagenUrl(ruta) {
  if (!ruta) return null;

  const texto = String(ruta).trim();
  if (!texto) return null;

  if (
    texto.startsWith('http://') ||
    texto.startsWith('https://') ||
    texto.startsWith('blob:') ||
    texto.startsWith('data:')
  ) {
    return texto;
  }

  let relativa = texto.replace(/^\/+/, '');
  if (relativa.startsWith('storage/')) {
    relativa = relativa.slice('storage/'.length);
  }
  relativa = relativa.replace(/^\/+/, '');
  if (!relativa) return null;

  const storageEnv = (import.meta.env.VITE_STORAGE_URL || '').trim().replace(/\/+$/, '');
  if (storageEnv) {
    return `${storageEnv}/${relativa}`;
  }

  const apiEnv = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (apiEnv && apiEnv !== '/api') {
    const baseSinApi = apiEnv.replace(/\/api$/, '');
    return `${baseSinApi}/storage/${relativa}`;
  }

  return `/storage/${relativa}`;
}

export const METODOS_PAGO_OPCIONES = [
  { id: 'efectivo', label: 'Efectivo' },
  { id: 'qr', label: 'QR / Banco' },
  { id: 'tarjeta', label: 'Tarjeta' },
  { id: 'transferencia', label: 'Transferencia' },
];

export const METODOS_PAGO_LABELS = Object.fromEntries(
  METODOS_PAGO_OPCIONES.map((m) => [m.id, m.label])
);

export function extractApiError(err, fallback = 'Ocurrió un error al procesar la solicitud.') {
  if (err?.response?.data?.errors) {
    const firstKey = Object.keys(err.response.data.errors)[0];
    if (firstKey && Array.isArray(err.response.data.errors[firstKey])) {
      return err.response.data.errors[firstKey][0];
    }
  }

  const backendMessage = err?.response?.data?.message;
  if (typeof backendMessage === 'string' && backendMessage.trim()) {
    return backendMessage.trim();
  }

  if (!err?.response) {
    return 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.';
  }

  if (err.response.status >= 500) {
    return 'Ocurrió un error interno en el servidor. Inténtalo nuevamente.';
  }

  return fallback;
}

export function calcularMargenProducto(costoCompra, precioVenta) {
  const costo = Number(costoCompra ?? 0);
  const venta = Number(precioVenta ?? 0);
  if (Number.isNaN(costo) || Number.isNaN(venta) || venta <= 0) {
    return { costo: 0, venta: 0, ganancia: 0, margen: null };
  }
  const ganancia = venta - costo;
  const margen = (ganancia / venta) * 100;
  return { costo, venta, ganancia, margen };
}
