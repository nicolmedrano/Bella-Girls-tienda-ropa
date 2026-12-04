<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Categoria;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoriaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Categoria::withCount('productos');

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('nombre', 'ilike', "%{$buscar}%")
                  ->orWhere('prefijo', 'ilike', "%{$buscar}%")
                  ->orWhere('descripcion', 'ilike', "%{$buscar}%");
            });
        }

        if ($request->filled('estado')) {
            $estado = $request->get('estado') === '1' || $request->get('estado') === 'true';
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
            ->paginate(10);

        $nombresExistentes = Categoria::select('id_categoria', 'nombre', 'prefijo')
            ->orderBy('nombre')
            ->get();

        return response()->json([
            'success' => true,
            'categorias' => $categorias,
            'sort' => $sort,
            'dir' => $dir,
            'nombresExistentes' => $nombresExistentes,
        ], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $prefijoInput = $this->normalizarPrefijo($request->input('prefijo'));
        $request->merge([
            'nombre' => trim((string) $request->input('nombre')),
            'prefijo' => $prefijoInput !== '' ? $prefijoInput : Categoria::sugerirPrefijoUnico((string) $request->input('nombre')),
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
            'prefijo' => [
                'required',
                'string',
                'size:3',
                'regex:/^[A-Z]{3}$/',
                Rule::unique('categorias', 'prefijo'),
            ],
            'descripcion' => 'nullable|string|max:500',
            'usa_talla' => 'nullable|boolean',
        ], [
            'nombre.required' => 'El nombre de la categoría es obligatorio.',
            'nombre.max' => 'El nombre no debe superar los 100 caracteres.',
            'prefijo.required' => 'El prefijo de 3 letras es obligatorio.',
            'prefijo.size' => 'El prefijo debe tener exactamente 3 letras.',
            'prefijo.regex' => 'El prefijo debe contener solo 3 letras mayúsculas (A-Z).',
            'prefijo.unique' => 'Ya existe otra categoría registrada con ese prefijo.',
            'descripcion.max' => 'La descripción no debe exceder los 500 caracteres.',
        ]);

        $data['usa_talla'] = $request->boolean('usa_talla', true);
        $data['estado'] = true;

        $categoria = Categoria::create($data);

        return response()->json([
            'success' => true,
            'message' => "Categoría '{$categoria->nombre}' creada exitosamente.",
            'categoria' => $categoria,
        ], 201);
    }

    public function update(Request $request, Categoria $categoria): JsonResponse
    {
        $request->merge([
            'nombre' => trim((string) $request->input('nombre')),
            'prefijo' => $this->normalizarPrefijo($request->input('prefijo')),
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
            'prefijo' => [
                'required',
                'string',
                'size:3',
                'regex:/^[A-Z]{3}$/',
                Rule::unique('categorias', 'prefijo')->ignore($categoria->id_categoria, 'id_categoria'),
            ],
            'descripcion' => 'nullable|string|max:500',
            'usa_talla' => 'nullable|boolean',
            'estado' => 'nullable|boolean',
        ], [
            'nombre.required' => 'El nombre de la categoría es obligatorio.',
            'nombre.max' => 'El nombre no debe superar los 100 caracteres.',
            'prefijo.required' => 'El prefijo de 3 letras es obligatorio.',
            'prefijo.size' => 'El prefijo debe tener exactamente 3 letras.',
            'prefijo.regex' => 'El prefijo debe contener solo 3 letras mayúsculas (A-Z).',
            'prefijo.unique' => 'Ya existe otra categoría registrada con ese prefijo.',
            'descripcion.max' => 'La descripción no debe exceder los 500 caracteres.',
        ]);

        $data['usa_talla'] = $request->boolean('usa_talla');
        $data['estado'] = $request->boolean('estado');

        $categoria->update($data);

        return response()->json([
            'success' => true,
            'message' => "Categoría '{$categoria->nombre}' actualizada correctamente.",
            'categoria' => $categoria->fresh(),
        ], 200);
    }

    public function toggleEstado(Categoria $categoria): JsonResponse
    {
        $categoria->update([
            'estado' => !$categoria->estado,
        ]);

        $accion = $categoria->estado ? 'activada' : 'desactivada';

        return response()->json([
            'success' => true,
            'message' => "Categoría '{$categoria->nombre}' {$accion} exitosamente.",
            'categoria' => $categoria->fresh(),
        ], 200);
    }

    public function destroy(Categoria $categoria): JsonResponse
    {
        $cantProductos = $categoria->productos()->count();

        if ($cantProductos > 0) {
            return response()->json([
                'success' => false,
                'message' => "No es posible eliminar la categoría '{$categoria->nombre}' porque tiene {$cantProductos} producto(s) vinculado(s).",
            ], 422);
        }

        $nombre = $categoria->nombre;
        $categoria->delete();

        return response()->json([
            'success' => true,
            'message' => "Categoría '{$nombre}' eliminada permanentemente del sistema.",
        ], 200);
    }

    private function normalizarPrefijo(mixed $valor): string
    {
        $texto = strtoupper(Str::ascii(trim((string) $valor)));
        return preg_replace('/[^A-Z]/', '', $texto) ?: '';
    }
}
