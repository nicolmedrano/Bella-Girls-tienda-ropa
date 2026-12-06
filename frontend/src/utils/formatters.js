export function formatMoney(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Bs 0,00';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Bs ${formattedInt},${decPart}`;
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

export function resolveImgUrl(imagenUrl, imagen) {
  if (imagenUrl) return imagenUrl;
  if (!imagen) return null;
  if (imagen.startsWith('http://') || imagen.startsWith('https://') || imagen.startsWith('/')) {
    return imagen;
  }
  return `/storage/${imagen.replace(/^\/+/, '')}`;
}

export function extractApiError(err, fallback = 'Ocurrió un error al procesar la solicitud.') {
  if (err?.response?.data?.errors) {
    const firstKey = Object.keys(err.response.data.errors)[0];
    if (firstKey && Array.isArray(err.response.data.errors[firstKey])) {
      return err.response.data.errors[firstKey][0];
    }
  }
  return err?.response?.data?.message || err?.message || fallback;
}
