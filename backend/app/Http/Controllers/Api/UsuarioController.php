<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUsuarioRequest;
use App\Models\Usuario;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UsuarioController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Usuario::query();

        if ($request->filled('buscar')) {
            $buscar = trim((string) $request->get('buscar'));
            $query->where(function ($q) use ($buscar) {
                $q->where('nombre', 'ilike', "%{$buscar}%")
                  ->orWhere('apellido', 'ilike', "%{$buscar}%")
                  ->orWhere('usuario', 'ilike', "%{$buscar}%");
            });
        }

        $usuarios = $query->orderBy('id_usuario', 'asc')->paginate(15);

        return response()->json([
            'success' => true,
            'usuarios' => $usuarios,
        ], 200);
    }

    public function store(StoreUsuarioRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['password'] = Hash::make($data['password']);
        $data['estado'] = true;

        $usuario = Usuario::create($data);

        return response()->json([
            'success' => true,
            'message' => "Usuario '{$usuario->usuario}' registrado correctamente.",
            'usuario' => $usuario,
        ], 201);
    }

    public function update(Request $request, Usuario $usuario): JsonResponse
    {
        $data = $request->validate([
            'nombre' => 'required|string|max:100',
            'apellido' => 'required|string|max:100',
            'usuario' => [
                'required',
                'string',
                'max:50',
                Rule::unique('usuarios', 'usuario')->ignore($usuario->id_usuario, 'id_usuario'),
            ],
            'password' => 'nullable|string|min:6',
            'rol' => 'required|in:administrador,vendedor',
        ], [
            'nombre.required' => 'El nombre es obligatorio.',
            'apellido.required' => 'El apellido es obligatorio.',
            'usuario.required' => 'El nombre de usuario es obligatorio.',
            'usuario.unique' => 'Este nombre de usuario ya está en uso.',
            'password.min' => 'La contraseña debe tener al menos 6 caracteres.',
            'rol.in' => 'El rol debe ser administrador o vendedor.',
        ]);

        if (!empty($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }

        $usuario->update($data);

        return response()->json([
            'success' => true,
            'message' => "Usuario '{$usuario->usuario}' actualizado.",
            'usuario' => $usuario->fresh(),
        ], 200);
    }

    public function toggleEstado(Usuario $usuario): JsonResponse
    {
        if ((int) $usuario->id_usuario === 1) {
            return response()->json([
                'success' => false,
                'message' => 'No se puede desactivar al administrador principal del sistema.',
            ], 422);
        }

        if ((int) $usuario->id_usuario === (int) Auth::id()) {
            return response()->json([
                'success' => false,
                'message' => 'No puedes desactivar tu propia sesión activa.',
            ], 422);
        }

        $usuario->update(['estado' => !$usuario->estado]);
        $estadoTexto = $usuario->estado ? 'activado' : 'desactivado';

        return response()->json([
            'success' => true,
            'message' => "Usuario '{$usuario->usuario}' {$estadoTexto}.",
            'usuario' => $usuario->fresh(),
        ], 200);
    }
}
