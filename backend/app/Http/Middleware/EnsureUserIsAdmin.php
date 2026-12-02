<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $usuario = $request->user() ?? Auth::user();

        if (!$usuario) {
            if ($request->expectsJson() || $request->is('api/*')) {
                return response()->json([
                    'success' => false,
                    'message' => 'No autenticado. Debe iniciar sesión para continuar.',
                ], 401);
            }

            return redirect()->route('login');
        }

        if (!$usuario->esAdmin()) {
            if ($request->expectsJson() || $request->is('api/*')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Acceso denegado. Se requieren permisos de administrador para realizar esta acción.',
                ], 403);
            }

            abort(403, 'Acceso denegado. Este módulo está reservado exclusivamente para administradores.');
        }

        return $next($request);
    }
}
