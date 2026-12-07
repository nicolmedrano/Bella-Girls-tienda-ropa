<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreClienteRequest;
use App\Models\Cliente;
use App\Models\ClienteDireccion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ClienteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filtros = $request->only(['buscar', 'origen', 'etiqueta', 'estado', 'tipo_cliente']);

        $clientes = Cliente::with(['direcciones', 'direccionPrincipal'])
            ->withCount([
                'ventas as total_compras' => fn ($q) => $q->where('estado', 'completada'),
            ])
            ->withSum([
                'ventas as monto_total_gastado' => fn ($q) => $q->where('estado', 'completada'),
            ], 'total')
            ->filtrar($filtros)
            ->orderByDesc('id_cliente')
            ->paginate(12);

        $clientes->getCollection()->transform(function (Cliente $cliente) {
            $cliente->append(['nombre_completo', 'whatsapp_url', 'direccion_completa']);
            return $cliente;
        });

        $totalClientes = Cliente::count();
        $totalActivos = Cliente::where('estado', true)->count();
        $totalVip = Cliente::whereJsonContains('etiquetas', 'VIP')->count();
        $totalWhatsapp = Cliente::where('origen', 'whatsapp')->count();

        return response()->json([
            'success' => true,
            'clientes' => $clientes,
            'metricas' => [
                'totalClientes' => $totalClientes,
                'totalActivos' => $totalActivos,
                'totalVip' => $totalVip,
                'totalWhatsapp' => $totalWhatsapp,
            ],
        ], 200);
    }

    public function verificarDuplicado(Request $request): JsonResponse
    {
        $idIgnorar = $request->input('id_cliente');
        $telefonoRaw = $request->input('telefono');
        $emailRaw = $request->input('email');

        if ($telefonoRaw) {
            $telNormalizado = Cliente::normalizarNumeroBolivia((string) $telefonoRaw);
            $soloDigitos = preg_replace('/\D/', '', (string) $telefonoRaw);
            $ultimos8 = strlen($soloDigitos) >= 8 ? substr($soloDigitos, -8) : $soloDigitos;

            $query = Cliente::query()->where(function ($q) use ($telNormalizado, $ultimos8) {
                if ($telNormalizado) {
                    $q->where('telefono', $telNormalizado);
                }
                if ($ultimos8 !== '') {
                    $q->orWhere('telefono', 'ilike', "%{$ultimos8}%");
                }
            });

            if ($idIgnorar) {
                $query->where('id_cliente', '!=', $idIgnorar);
            }

            $existente = $query->first();
            if ($existente) {
                return response()->json([
                    'duplicado' => true,
                    'campo' => 'telefono',
                    'mensaje' => "Ya existe un cliente con este teléfono: {$existente->nombre_completo} ({$existente->telefono}).",
                    'cliente' => [
                        'id_cliente' => $existente->id_cliente,
                        'nombre_completo' => $existente->nombre_completo,
                        'telefono' => $existente->telefono,
                    ],
                ], 200);
            }
        }

        if ($emailRaw) {
            $email = strtolower(trim((string) $emailRaw));
            $query = Cliente::whereRaw('LOWER(email) = ?', [$email]);
            if ($idIgnorar) {
                $query->where('id_cliente', '!=', $idIgnorar);
            }

            $existente = $query->first();
            if ($existente) {
                return response()->json([
                    'duplicado' => true,
                    'campo' => 'email',
                    'mensaje' => "Ya existe un cliente registrado con ese correo: {$existente->nombre_completo}.",
                    'cliente' => [
                        'id_cliente' => $existente->id_cliente,
                        'nombre_completo' => $existente->nombre_completo,
                        'email' => $existente->email,
                    ],
                ], 200);
            }
        }

        return response()->json([
            'duplicado' => false,
            'campo' => null,
            'mensaje' => null,
        ], 200);
    }

    public function store(StoreClienteRequest $request): JsonResponse
    {
        $cliente = DB::transaction(function () use ($request) {
            $data = $request->validated();
            $data['apellido'] = $data['apellido'] ?? '';
            $data['estado'] = $request->has('estado') ? $request->boolean('estado') : true;

            $cliente = Cliente::create($data);
            $this->procesarDirecciones($cliente, $request);

            return $cliente;
        });

        $cliente->load(['direcciones', 'direccionPrincipal']);
        $cliente->append(['nombre_completo', 'whatsapp_numero', 'whatsapp_url', 'direccion_completa']);

        return response()->json([
            'success' => true,
            'message' => "Cliente '{$cliente->nombre_completo}' registrado correctamente.",
            'cliente' => $cliente,
        ], 201);
    }

    public function show(Cliente $cliente): JsonResponse
    {
        $cliente->load([
            'direcciones',
            'ventas' => fn ($q) => $q->orderByDesc('fecha_venta')->with(['detalles.variante.producto', 'pagos']),
        ]);
        $cliente->append(['nombre_completo', 'whatsapp_url', 'direccion_completa']);

        $ventasCompletadas = $cliente->ventas->where('estado', 'completada');
        $totalCompras = $ventasCompletadas->count();
        $montoGastado = (float) $ventasCompletadas->sum('total');
        $ultimaCompra = $ventasCompletadas->first()?->fecha_venta;
        $ticketPromedio = $totalCompras > 0 ? round($montoGastado / $totalCompras, 2) : 0;

        return response()->json([
            'success' => true,
            'cliente' => $cliente,
            'estadisticas' => [
                'totalCompras' => $totalCompras,
                'montoGastado' => $montoGastado,
                'ultimaCompra' => $ultimaCompra,
                'ticketPromedio' => $ticketPromedio,
            ],
        ], 200);
    }

    public function update(StoreClienteRequest $request, Cliente $cliente): JsonResponse
    {
        DB::transaction(function () use ($request, $cliente) {
            $data = $request->validated();
            if ($request->has('estado')) {
                $data['estado'] = $request->boolean('estado');
            }

            $cliente->update($data);

            if ($request->has('direcciones') || $request->filled('dir_ciudad') || $request->filled('dir_calle')) {
                $this->procesarDirecciones($cliente, $request, true);
            }
        });

        $cliente = $cliente->fresh(['direcciones', 'direccionPrincipal']);
        $cliente->append(['nombre_completo', 'whatsapp_url', 'direccion_completa']);

        return response()->json([
            'success' => true,
            'message' => "Datos de '{$cliente->nombre_completo}' actualizados correctamente.",
            'cliente' => $cliente,
        ], 200);
    }

    public function toggleEstado(Cliente $cliente): JsonResponse
    {
        $cliente->update(['estado' => !$cliente->estado]);
        $cliente->append(['nombre_completo', 'whatsapp_url', 'direccion_completa']);

        $estadoTexto = $cliente->estado ? 'activado' : 'inactivado';

        return response()->json([
            'success' => true,
            'message' => "Cliente '{$cliente->nombre_completo}' {$estadoTexto}.",
            'cliente' => $cliente,
        ], 200);
    }

    public function storeDireccion(Request $request, Cliente $cliente): JsonResponse
    {
        $data = $request->validate([
            'alias' => 'required|string|max:60',
            'ciudad' => 'nullable|string|max:80',
            'zona' => 'nullable|string|max:80',
            'calle' => 'required|string|max:180',
            'referencia' => 'nullable|string|max:250',
            'latitud' => 'nullable|numeric|between:-90,90',
            'longitud' => 'nullable|numeric|between:-180,180',
            'es_principal' => 'nullable|boolean',
        ], [
            'alias.required' => 'El alias de la dirección es obligatorio (ej: Casa, Trabajo).',
            'calle.required' => 'La calle o avenida es obligatoria.',
        ]);

        $direccion = DB::transaction(function () use ($cliente, $data, $request) {
            $esPrincipal = $request->boolean('es_principal', false) || $cliente->direcciones()->count() === 0;
            if ($esPrincipal) {
                $cliente->direcciones()->update(['es_principal' => false]);
            }
            $data['es_principal'] = $esPrincipal;
            return $cliente->direcciones()->create($data);
        });

        return response()->json([
            'success' => true,
            'message' => 'Dirección agregada correctamente.',
            'direccion' => $direccion,
        ], 201);
    }

    public function updateDireccion(Request $request, Cliente $cliente, ClienteDireccion $direccion): JsonResponse
    {
        if ((int) $direccion->id_cliente !== (int) $cliente->id_cliente) {
            return response()->json([
                'success' => false,
                'message' => 'La dirección no pertenece a este cliente.',
            ], 404);
        }

        $data = $request->validate([
            'alias' => 'required|string|max:60',
            'ciudad' => 'nullable|string|max:80',
            'zona' => 'nullable|string|max:80',
            'calle' => 'required|string|max:180',
            'referencia' => 'nullable|string|max:250',
            'latitud' => 'nullable|numeric|between:-90,90',
            'longitud' => 'nullable|numeric|between:-180,180',
            'es_principal' => 'nullable|boolean',
        ]);

        DB::transaction(function () use ($cliente, $direccion, $data, $request) {
            if ($request->boolean('es_principal')) {
                $cliente->direcciones()->where('id_direccion', '!=', $direccion->id_direccion)->update(['es_principal' => false]);
                $data['es_principal'] = true;
            }
            $direccion->update($data);
        });

        return response()->json([
            'success' => true,
            'message' => 'Dirección actualizada correctamente.',
            'direccion' => $direccion->fresh(),
        ], 200);
    }

    public function destroyDireccion(Cliente $cliente, ClienteDireccion $direccion): JsonResponse
    {
        if ((int) $direccion->id_cliente !== (int) $cliente->id_cliente) {
            return response()->json([
                'success' => false,
                'message' => 'La dirección no pertenece a este cliente.',
            ], 404);
        }

        DB::transaction(function () use ($cliente, $direccion) {
            $eraPrincipal = $direccion->es_principal;
            $direccion->delete();

            if ($eraPrincipal) {
                $primera = $cliente->direcciones()->first();
                if ($primera) {
                    $primera->update(['es_principal' => true]);
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Dirección eliminada correctamente.',
        ], 200);
    }

    public function setPrincipalDireccion(Cliente $cliente, ClienteDireccion $direccion): JsonResponse
    {
        if ((int) $direccion->id_cliente !== (int) $cliente->id_cliente) {
            return response()->json([
                'success' => false,
                'message' => 'La dirección no pertenece a este cliente.',
            ], 404);
        }

        DB::transaction(function () use ($cliente, $direccion) {
            $cliente->direcciones()->update(['es_principal' => false]);
            $direccion->update(['es_principal' => true]);
        });

        return response()->json([
            'success' => true,
            'message' => 'Dirección marcada como principal.',
            'direccion' => $direccion->fresh(),
        ], 200);
    }

    private function procesarDirecciones(Cliente $cliente, Request $request, bool $esActualizacion = false): void
    {
        $direcciones = $request->input('direcciones');

        if (is_array($direcciones)) {
            $tienePrincipal = false;
            $limpias = [];

            foreach ($direcciones as $dir) {
                if (empty($dir['calle']) && empty($dir['ciudad']) && empty($dir['zona'])) {
                    continue;
                }
                $esP = !empty($dir['es_principal']) && !$tienePrincipal;
                if ($esP) {
                    $tienePrincipal = true;
                }
                $limpias[] = [
                    'id_direccion' => $dir['id_direccion'] ?? null,
                    'alias' => !empty($dir['alias']) ? trim((string) $dir['alias']) : 'Principal',
                    'ciudad' => !empty($dir['ciudad']) ? trim((string) $dir['ciudad']) : 'Santa Cruz',
                    'zona' => !empty($dir['zona']) ? trim((string) $dir['zona']) : null,
                    'calle' => !empty($dir['calle']) ? trim((string) $dir['calle']) : '',
                    'referencia' => !empty($dir['referencia']) ? trim((string) $dir['referencia']) : null,
                    'latitud' => isset($dir['latitud']) && $dir['latitud'] !== '' ? (float) $dir['latitud'] : null,
                    'longitud' => isset($dir['longitud']) && $dir['longitud'] !== '' ? (float) $dir['longitud'] : null,
                    'es_principal' => $esP,
                ];
            }

            if (!empty($limpias) && !$tienePrincipal) {
                $limpias[0]['es_principal'] = true;
            }

            if ($esActualizacion) {
                $idsConservar = collect($limpias)->pluck('id_direccion')->filter()->all();
                $cliente->direcciones()->whereNotIn('id_direccion', $idsConservar)->delete();
            }

            foreach ($limpias as $item) {
                $idDir = $item['id_direccion'];
                unset($item['id_direccion']);

                if ($idDir) {
                    $cliente->direcciones()->where('id_direccion', $idDir)->update($item);
                } else {
                    $cliente->direcciones()->create($item);
                }
            }
            return;
        }

        // Soporte legacy para campos planos dir_ciudad / dir_zona / dir_calle
        if ($request->filled('dir_calle') || $request->filled('dir_zona')) {
            $principal = $cliente->direccionPrincipal()->first();
            $payload = [
                'alias' => $request->input('dir_alias', 'Principal'),
                'ciudad' => $request->input('dir_ciudad', 'Santa Cruz'),
                'zona' => $request->input('dir_zona'),
                'calle' => $request->input('dir_calle', ''),
                'referencia' => $request->input('dir_referencia'),
                'latitud' => $request->input('dir_latitud'),
                'longitud' => $request->input('dir_longitud'),
                'es_principal' => true,
            ];

            if ($principal) {
                $principal->update($payload);
            } else {
                $cliente->direcciones()->create($payload);
            }
        }
    }
}
