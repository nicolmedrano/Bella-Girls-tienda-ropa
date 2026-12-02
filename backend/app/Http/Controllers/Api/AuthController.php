<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Usuario;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Iniciar sesión y emitir token Bearer con Sanctum.
     */
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'usuario' => 'required|string',
            'password' => 'required|string',
        ], [
            'usuario.required' => 'Ingrese su nombre de usuario.',
            'password.required' => 'Ingrese su contraseña.',
        ]);

        $usuario = Usuario::where('usuario', trim($credentials['usuario']))->first();

        if (!$usuario || !Hash::check($credentials['password'], $usuario->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Credenciales inválidas. Por favor verifique sus datos.',
            ], 401);
        }

        if (!$usuario->estado) {
            return response()->json([
                'success' => false,
                'message' => 'Su cuenta se encuentra inactiva. Comuníquese con el administrador.',
            ], 403);
        }

        // Opcional: limpiar tokens anteriores si no seleccionó recordar sesión
        $token = $usuario->createToken('bella-girls-react')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => "Bienvenida/o {$usuario->nombre} al sistema de Bella Girls.",
            'token' => $token,
            'usuario' => [
                'id_usuario' => $usuario->id_usuario,
                'nombre' => $usuario->nombre,
                'apellido' => $usuario->apellido,
                'nombre_completo' => $usuario->nombre_completo,
                'usuario' => $usuario->usuario,
                'rol' => $usuario->rol,
                'es_admin' => $usuario->esAdmin(),
                'estado' => $usuario->estado,
            ],
        ], 200);
    }

    /**
     * Retornar información del usuario autenticado actual.
     */
    public function me(Request $request): JsonResponse
    {
        $usuario = $request->user();

        return response()->json([
            'success' => true,
            'usuario' => [
                'id_usuario' => $usuario->id_usuario,
                'nombre' => $usuario->nombre,
                'apellido' => $usuario->apellido,
                'nombre_completo' => $usuario->nombre_completo,
                'usuario' => $usuario->usuario,
                'rol' => $usuario->rol,
                'es_admin' => $usuario->esAdmin(),
                'estado' => $usuario->estado,
            ],
        ], 200);
    }

    /**
     * Cerrar sesión revocando el token actual.
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token) {
            $token->delete();
        }

        $mensaje = $request->boolean('cambiar_cuenta')
            ? 'Ingresa con otra cuenta.'
            : 'Sesión finalizada correctamente.';

        return response()->json([
            'success' => true,
            'message' => $mensaje,
        ], 200);
    }
}
