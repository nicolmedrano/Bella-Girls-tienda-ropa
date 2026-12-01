<?php

namespace App\Http\Controllers;

use App\Models\Categoria;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class CategoriaController extends Controller
{
    /**
     * Verificar que el usuario tenga rol de administrador
     */
    private function autorizarAdmin(): void
    {
        if (!Auth::check() || !Auth::user()->esAdmin()) {
            abort(403, 'Acceso restringido. Solo los administradores pueden gestionar categorías.');
        }
    }

    /**
     * Listado con buscador, conteo de productos, filtros y ordenamiento
     */
    public function index(Request $request)
    {
        $this->autorizarAdmin();

        $query = Categoria::withCount('productos');

        if ($request->filled('buscar')) {
            $buscar = trim($request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('nombre', 'ilike', "%{$buscar}%")
                  ->orWhere('descripcion', 'ilike', "%{$buscar}%");
            });
        }

        if ($request->filled('estado')) {
            $estado = $request->get('estado') === '1';
            $query->where('estado', $estado);
        }

        $sort = $request->get('sort', 'nombre');
        $dir = strtolower((string) $request->get('dir', 'asc')) === 'desc' ? 'desc' : 'asc';
        if (!in_array($sort, ['nombre', 'productos'], true)) {
            $sort = 'nombre';
        }

        $orderColumn = $sort === 'productos' ? 'productos_count' : 'nombre';

        $categorias = $query->orderBy($orderColumn, $dir)
            ->when($sort !== 'nombre', fn ($q) => $q->orderBy('nombre', 'asc'))
            ->paginate(10)
            ->withQueryString();

        $nombresExistentes = Categoria::select('id_categoria', 'nombre')
            ->orderBy('nombre')
            ->get();

        return view('categorias.index', compact('categorias', 'sort', 'dir', 'nombresExistentes'));
    }

    /**
     * Crear una nueva categoría
     */
    public function store(Request $request)
    {
        $this->autorizarAdmin();

        $request->merge([
            'nombre' => trim((string) $request->input('nombre')),
            'descripcion' => $request->filled('descripcion') ? trim((string) $request->input('descripcion')) : null,
        ]);

        $data = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:100',
                function ($attribute, $value, $fail) {
                    $normalizado = mb_strtolower(trim((string) $value), 'UTF-8');
                    if ($normalizado !== '' && Categoria::whereRaw('LOWER(TRIM(nombre)) = ?', [$normalizado])->exists()) {
                        $fail('Ya existe una categoría registrada con ese nombre.');
                    }
                },
            ],
            'descripcion' => 'nullable|string|max:500',
            'usa_talla' => 'nullable|boolean',
        ], [
            'nombre.required' => 'El nombre de la categoría es obligatorio.',
            'nombre.max' => 'El nombre no debe superar los 100 caracteres.',
            'descripcion.max' => 'La descripción no debe exceder los 500 caracteres.',
        ]);

        $data['usa_talla'] = $request->boolean('usa_talla', true);
        $data['estado'] = true;

        $categoria = Categoria::create($data);

        return redirect()->route('categorias.index')
            ->with('success', "Categoría '{$categoria->nombre}' creada exitosamente.");
    }

    /**
     * Actualizar datos de una categoría existente
     */
    public function update(Request $request, Categoria $categoria)
    {
        $this->autorizarAdmin();

        $request->merge([
            'nombre' => trim((string) $request->input('nombre')),
            'descripcion' => $request->filled('descripcion') ? trim((string) $request->input('descripcion')) : null,
        ]);

        $data = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:100',
                function ($attribute, $value, $fail) use ($categoria) {
                    $normalizado = mb_strtolower(trim((string) $value), 'UTF-8');
                    if (
                        $normalizado !== '' &&
                        Categoria::whereRaw('LOWER(TRIM(nombre)) = ?', [$normalizado])
                            ->where('id_categoria', '!=', $categoria->id_categoria)
                            ->exists()
                    ) {
                        $fail('Ya existe otra categoría registrada con ese nombre.');
                    }
                },
            ],
            'descripcion' => 'nullable|string|max:500',
            'usa_talla' => 'nullable|boolean',
            'estado' => 'nullable|boolean',
        ], [
            'nombre.required' => 'El nombre de la categoría es obligatorio.',
            'nombre.max' => 'El nombre no debe superar los 100 caracteres.',
            'descripcion.max' => 'La descripción no debe exceder los 500 caracteres.',
        ]);

        $data['usa_talla'] = $request->boolean('usa_talla');
        $data['estado'] = $request->boolean('estado');

        $categoria->update($data);

        return redirect()->route('categorias.index')
            ->with('success', "Categoría '{$categoria->nombre}' actualizada correctamente.");
    }

    /**
     * Cambiar estado activo/inactivo (Desactivar/Activar)
     */
    public function toggleEstado(Categoria $categoria)
    {
        $this->autorizarAdmin();

        $categoria->update([
            'estado' => !$categoria->estado,
        ]);

        $accion = $categoria->estado ? 'activada' : 'desactivada';

        return redirect()->route('categorias.index')
            ->with('success', "Categoría '{$categoria->nombre}' {$accion} exitosamente.");
    }

    /**
     * Eliminar categoría (Protección: Solo si no tiene productos asociados)
     */
    public function destroy(Categoria $categoria)
    {
        $this->autorizarAdmin();

        $cantProductos = $categoria->productos()->count();

        if ($cantProductos > 0) {
            return redirect()->route('categorias.index')
                ->with('error', "No es posible eliminar la categoría '{$categoria->nombre}' porque tiene {$cantProductos} producto(s) vinculado(s). Puede desactivarla para ocultarla en nuevos registros sin alterar el historial.");
        }

        $categoria->delete();

        return redirect()->route('categorias.index')
            ->with('success', "Categoría '{$categoria->nombre}' eliminada permanentemente del sistema.");
    }
}

