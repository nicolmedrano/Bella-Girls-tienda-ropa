export default function ColorSwatch({
  hex,
  nombre = '',
  size = 'sm',
  seleccionado = false,
  className = '',
}) {
  const sizes = {
    xs: 'w-3 h-3',
    sm: 'w-3.5 h-3.5',
    md: 'w-6 h-6',
    lg: 'w-9 h-9',
  };

  const valido = typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
  const colorFondo = valido ? hex.trim() : '#D1D5DB';

  return (
    <span
      title={nombre || undefined}
      aria-label={nombre || 'Muestra de color'}
      style={{ backgroundColor: colorFondo }}
      className={`inline-block rounded-full border border-wine/25 shrink-0 transition ${
        sizes[size] || sizes.sm
      } ${
        seleccionado ? 'ring-2 ring-primary ring-offset-2 scale-105 border-primary' : ''
      } ${className}`}
    />
  );
}
