const ESTILOS = {
  success: 'bg-success-bg text-success border-success/20',
  danger: 'bg-danger-bg text-danger border-danger/20',
  warning: 'bg-warning-bg text-warning border-warning/20',
  primary: 'bg-peach-light text-primary border-primary/20',
  neutral: 'bg-gray-100 text-muted border-gray-200',
};

export default function Badge({ children, variante = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        ESTILOS[variante] || ESTILOS.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
