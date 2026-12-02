<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class LogApiRequests
{
    /**
     * Registra en la salida del servidor (`php artisan serve`) cada llamada API
     * con método HTTP, ruta, código de estado (200, 202, 400, 404, 500, etc.), puertos y latencia.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $inicio = microtime(true);

        $response = $next($request);

        $duracionMs = round((microtime(true) - $inicio) * 1000, 1);
        $status = $response->getStatusCode();
        $metodo = strtoupper($request->getMethod());
        $uri = '/' . ltrim($request->getRequestUri(), '/');
        $clientPort = $request->server('REMOTE_PORT') ?? '-';
        $serverPort = $request->getPort() ?? 8000;
        $usuario = $request->user()?->usuario ?? 'invitado';

        if (PHP_SAPI === 'cli-server') {
            $stderr = @fopen('php://stderr', 'wb');
            if ($stderr) {
                $linea = sprintf(
                    "API_LOG|%s|%s|%d|%s|%s|%.1f|%s\n",
                    $metodo,
                    $uri,
                    $status,
                    $clientPort,
                    $serverPort,
                    $duracionMs,
                    $usuario
                );
                @fwrite($stderr, $linea);
                @fclose($stderr);
            }
        }

        return $response;
    }
}
