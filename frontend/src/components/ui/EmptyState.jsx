import { Inbox } from 'lucide-react';

export default function EmptyState({
  icono: Icono = Inbox,
  titulo = 'No se encontraron registros',
  descripcion = 'Intenta ajustar los filtros o crea un nuevo registro.',
  accion,
}) {
  return (
    <div className="py-12 px-4 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-peach-light border border-line flex items-center justify-center text-primary mb-3">
        <Icono className="w-6 h-6" />
      </div>
      <p className="text-base font-bold text-wine">{titulo}</p>
      <p className="text-xs text-muted mt-1 max-w-sm">{descripcion}</p>
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}
