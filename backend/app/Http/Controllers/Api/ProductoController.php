<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductoRequest;
use App\Http\Requests\UpdateProductoRequest;
use App\Models\Categoria;
use App\Models\MovimientoInventario;
use App\Models\Producto;
use App\Models\ProductoVariante;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProductoController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $soloActivos = !$request->boolean('incluir_inactivos');
        $query = Producto::with(['categoria', 'variantes']);

        if ($soloActivos) {
            $query->where('estado', true);
        }

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('nombre', 'ilike', "%{$buscar}%")
                  ->orWhere('codigo', 'ilike', "%{$buscar}%");
            });
        }

        if ($request->filled('categoria')) {
            $query->where('id_categoria', $request->get('categoria'));
        }

        if ($request->get('stock') === 'critico') {
            $query->where('productos.estado', true)
                ->whereIn(
                    'productos.id_producto',
                    ProductoVariante::criticas()->select('variantes_producto.id_producto')
                );
        }

        $perPage = $request->boolean('incluir_inactivos') ? 15 : 12;
        $productos = $query
            ->orderBy($request->boolean('incluir_inactivos') ? 'id_producto' : 'nombre', $request->boolean('incluir_inactivos') ? 'desc' : 'asc')
            ->paginate($perPage);

        $categorias = Categoria::where('estado', true)
            ->orderBy('nombre')
            ->get()
            ->map(function (Categoria $cat) {
                $cat->setAttribute('siguiente_codigo', Producto::generarSiguienteCodigo($cat));
                return $cat;
            });

        return response()->json([
            'success' => true,
            'productos' => $productos,
            'categorias' => $categorias,
        ], 200);
    }

    public function siguienteCodigo(Request $request): JsonResponse
    {
        $request->validate([
            'id_categoria' => 'required|exists:categorias,id_categoria',
        ]);

        $categoria = Categoria::findOrFail($request->integer('id_categoria'));
        $codigo = Producto::generarSiguienteCodigo($categoria);

        return response()->json([
            'success' => true,
            'prefijo' => $categoria->prefijo,
            'codigo' => $codigo,
        ], 200);
    }

    public function store(StoreProductoRequest $request): JsonResponse
    {
        $producto = DB::transaction(function () use ($request) {
            $data = $request->validated();

            // Bloquear la fila de la categoría para serializar la generación concurrente del código
            $categoria = Categoria::where('id_categoria', $data['id_categoria'])
                ->lockForUpdate()
                ->firstOrFail();

            // El backend genera siempre el código correlativo e ignora cualquier código enviado por el cliente
            $data['codigo'] = Producto::generarSiguienteCodigo($categoria);

            if ($request->hasFile('imagen')) {
                $data['imagen'] = $this->guardarImagenProducto($request->file('imagen'));
            }

            $producto = Producto::create($data);

            if (!empty($data['variantes'])) {
                foreach ($data['variantes'] as $idx => $v) {
                    $color = !empty($v['color']) ? trim($v['color']) : null;
                    if (!empty($color)) {
                        $talla = !empty($v['talla']) ? trim($v['talla']) : 'Única';
                        $skuBase = strtoupper($producto->codigo . '-' . Str::slug($talla) . '-' . Str::slug(substr($color, 0, 3)));
                        $sku = $skuBase;
                        if (ProductoVariante::where('codigo_sku', $sku)->exists()) {
                            $sku = $skuBase . '-' . ($idx + 1);
                        }

                        $variante = ProductoVariante::create([
                            'id_producto' => $producto->id_producto,
                            'codigo_sku' => $sku,
                            'talla' => $talla,
                            'color' => $color,
                            'hex' => !empty($v['hex']) ? $v['hex'] : null,
                            'stock_actual' => $v['stock'] ?? 0,
                            'estado' => true,
                        ]);

                        if (($v['stock'] ?? 0) > 0) {
                            MovimientoInventario::create([
                                'id_variante' => $variante->id_variante,
                                'tipo' => 'ajuste_manual',
                                'cantidad' => $v['stock'],
                                'stock_anterior' => 0,
                                'stock_posterior' => $v['stock'],
                                'motivo' => 'Inventario inicial al registrar producto',
                                'id_usuario' => Auth::id() ?? 1,
                                'fecha' => now(),
                            ]);
                        }
                    }
                }
            }

            return $producto->load(['categoria', 'variantes']);
        });

        return response()->json([
            'success' => true,
            'message' => "Prenda '{$producto->nombre}' ({$producto->codigo}) registrada exitosamente.",
            'producto' => $producto,
        ], 201);
    }

    public function show(Producto $producto): JsonResponse
    {
        $producto->load(['categoria', 'variantes.movimientosInventario']);

        $categorias = Categoria::where('estado', true)
            ->orWhere('id_categoria', $producto->id_categoria)
            ->orderBy('nombre')
            ->get()
            ->map(function (Categoria $cat) {
                $cat->setAttribute('siguiente_codigo', Producto::generarSiguienteCodigo($cat));
                return $cat;
            });

        return response()->json([
            'success' => true,
            'producto' => $producto,
            'categorias' => $categorias,
            'tiene_movimientos' => $producto->tieneMovimientosAsociados(),
        ], 200);
    }

    public function update(UpdateProductoRequest $request, Producto $producto): JsonResponse
    {
        $producto = DB::transaction(function () use ($request, $producto) {
            $data = $request->validated();

            // Al editar, el código nunca cambia aunque cambie la categoría
            unset($data['codigo']);

            if ($request->has('estado')) {
                $data['estado'] = $request->boolean('estado');
            }

            $imagenAnterior = $producto->imagen;

            if ($request->hasFile('imagen')) {
                $data['imagen'] = $this->guardarImagenProducto($request->file('imagen'));
            } elseif (!$request->boolean('conservar_imagen', true)) {
                $data['imagen'] = null;
            } else {
                unset($data['imagen']);
            }

            $producto->update($data);

            if (array_key_exists('imagen', $data) && $imagenAnterior && $data['imagen'] !== $imagenAnterior) {
                $this->eliminarImagenSiNoSeUsa($imagenAnterior, (int) $producto->id_producto);
            }

            return $producto->fresh(['categoria', 'variantes']);
        });

        return response()->json([
            'success' => true,
            'message' => "Prenda '{$producto->nombre}' actualizada correctamente.",
            'producto' => $producto,
        ], 200);
    }

    public function destroy(Producto $producto): JsonResponse
    {
        try {
            $tieneMovimientos = $producto->tieneMovimientosAsociados();

            if ($tieneMovimientos) {
                DB::transaction(function () use ($producto) {
                    $producto->update(['estado' => false]);
                    ProductoVariante::where('id_producto', $producto->id_producto)
                        ->update(['estado' => false]);
                });

                return response()->json([
                    'success' => true,
                    'eliminacion_fisica' => false,
                    'message' => 'El producto tiene movimientos, se dio de baja y ya no aparecerá en el catálogo',
                ], 200);
            }

            DB::transaction(function () use ($producto) {
                $varianteIds = $producto->variantes()->pluck('id_variante');
                $imagenAnterior = $producto->imagen;

                if ($varianteIds->isNotEmpty()) {
                    MovimientoInventario::whereIn('id_variante', $varianteIds)->delete();
                    $producto->variantes()->delete();
                }

                $producto->delete();

                if ($imagenAnterior) {
                    $this->eliminarImagenSiNoSeUsa($imagenAnterior, (int) $producto->id_producto);
                }
            });

            return response()->json([
                'success' => true,
                'eliminacion_fisica' => true,
                'message' => 'Producto eliminado',
            ], 200);
        } catch (\Throwable $e) {
            // Respaldo seguro para nunca exponer un error 500 técnico al usuario
            DB::transaction(function () use ($producto) {
                $producto->update(['estado' => false]);
                ProductoVariante::where('id_producto', $producto->id_producto)
                    ->update(['estado' => false]);
            });

            return response()->json([
                'success' => true,
                'eliminacion_fisica' => false,
                'message' => 'El producto tiene movimientos, se dio de baja y ya no aparecerá en el catálogo',
            ], 200);
        }
    }

    private function guardarImagenProducto($file): string
    {
        if (!$file || !$file->isValid()) {
            throw ValidationException::withMessages([
                'imagen' => 'El archivo de imagen no se subió correctamente. Intenta seleccionarlo de nuevo.',
            ]);
        }

        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'jpg');
        $nombreLimpio = Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'prenda';
        $nombreArchivo = 'prod-' . $nombreLimpio . '-' . time() . '.' . $extension;

        $rutaAlmacenada = $file->storeAs('productos', $nombreArchivo, 'public');

        if (!$rutaAlmacenada || !Storage::disk('public')->exists($rutaAlmacenada)) {
            throw ValidationException::withMessages([
                'imagen' => 'No se pudo guardar la fotografía en el disco de almacenamiento público.',
            ]);
        }

        return $rutaAlmacenada;
    }

    private function eliminarImagenSiNoSeUsa(?string $ruta, int $idProductoActual): void
    {
        $relativa = Producto::normalizarRutaImagen($ruta);
        if (!$relativa || str_starts_with($relativa, 'http://') || str_starts_with($relativa, 'https://')) {
            return;
        }

        $enUso = Producto::where('id_producto', '!=', $idProductoActual)
            ->whereIn('imagen', [$relativa, '/storage/' . $relativa, 'storage/' . $relativa])
            ->exists();

        if (!$enUso && Storage::disk('public')->exists($relativa)) {
            Storage::disk('public')->delete($relativa);
        }
    }
}
