<?php

namespace App\Console\Commands;

use Illuminate\Foundation\Console\ServeCommand as BaseServeCommand;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand(name: 'serve', description: 'Inicia el servidor API de Bella Girls con registro HTTP detallado y enlace al frontend React')]
class ServeCommand extends BaseServeCommand
{
    /**
     * Descripción del comando.
     *
     * @var string
     */
    protected $description = 'Inicia el servidor API de Bella Girls con registro HTTP detallado y enlace al frontend React';

    /**
     * Ejecuta el comando de consola.
     */
    public function handle()
    {
        $this->liberarPuertoSiEstaOcupado();

        $host = $this->host();
        $port = $this->port();
        $url = "http://{$host}:{$port}";

        $this->newLine();
        $this->line("  <fg=bright-magenta;options=bold>🌸 BELLA GIRLS — BACKEND API (LARAVEL + POSTGRESQL)</>");
        $this->line("  <fg=gray>─────────────────────────────────────────────────────────────────</>");
        $this->line("  <fg=green;options=bold>➜</>  <fg=white;options=bold>API Health Check:</> <fg=bright-cyan;options=bold,underscore>{$url}/api/health</>");
        $this->line("  <fg=green;options=bold>➜</>  <fg=white;options=bold>Frontend React:</>   <fg=bright-cyan;options=bold,underscore>http://localhost:5173</>");
        $this->line("  <fg=gray>─────────────────────────────────────────────────────────────────</>");
        $this->line("  <fg=yellow;options=bold>Credenciales de prueba:</>");
        $this->line("    • <fg=bright-yellow>Administrador:</> admin    <fg=gray>|</>  <fg=bright-yellow>Contraseña:</> admin123");
        $this->line("    • <fg=bright-yellow>Vendedor:</>      vendedor <fg=gray>|</>  <fg=bright-yellow>Contraseña:</> vendedor123");
        $this->line("  <fg=gray>─────────────────────────────────────────────────────────────────</>");
        $this->newLine();

        return parent::handle();
    }

    /**
     * Procesa la salida del servidor PHP para mostrar códigos HTTP (200, 202, 400, 404, 500...) y puertos en consola.
     */
    protected function flushOutputBuffer()
    {
        $lines = str($this->outputBuffer)->explode("\n");
        $pendiente = (string) $lines->pop();
        $restantes = [];

        foreach ($lines as $rawLine) {
            $line = trim((string) $rawLine);
            if ($line === '') {
                continue;
            }

            if (str_contains($line, 'API_LOG|')) {
                $payload = substr($line, strpos($line, 'API_LOG|'));
                $partes = explode('|', $payload);

                if (count($partes) >= 8) {
                    [, $metodo, $uri, $statusStr, $clientPort, $serverPort, $duracion, $usuario] = $partes;
                    $status = (int) $statusStr;

                    $badgeStyle = match (true) {
                        $status >= 500 => 'bg=red;fg=white;options=bold',
                        $status >= 400 => 'bg=yellow;fg=black;options=bold',
                        $status === 202 => 'bg=cyan;fg=black;options=bold',
                        $status >= 200 && $status < 300 => 'bg=green;fg=black;options=bold',
                        default => 'bg=blue;fg=white;options=bold',
                    };

                    $hora = now()->format('H:i:s');
                    $this->output->writeln(sprintf(
                        '  <fg=gray>%s</> <%s> %d </> <fg=bright-white;options=bold>%-6s</> <fg=bright-cyan>%s</> <fg=gray>[puerto:%s→:%s | usr:%s | %sms]</>',
                        $hora,
                        $badgeStyle,
                        $status,
                        $metodo,
                        $uri,
                        $clientPort,
                        $serverPort,
                        $usuario,
                        $duracion
                    ));
                    continue;
                }
            }

            $restantes[] = $rawLine;
        }

        $this->outputBuffer = empty($restantes)
            ? $pendiente
            : implode("\n", $restantes) . "\n" . $pendiente;

        if (!empty($restantes)) {
            parent::flushOutputBuffer();
        }
    }

    /**
     * Si otro proceso en Windows (como PalmaSIG u otro php huérfano) está bloqueando el puerto,
     * lo libera para que Bella Girls responda siempre en el enlace esperado.
     */
    protected function liberarPuertoSiEstaOcupado(): void
    {
        $port = (int) $this->port();

        if (PHP_OS_FAMILY === 'Windows') {
            $output = @shell_exec("netstat -ano | findstr :{$port}");
            if ($output && preg_match_all('/LISTENING\s+(\d+)/', $output, $matches)) {
                $pids = array_unique(array_map('intval', $matches[1]));
                $miPid = getmypid();

                foreach ($pids as $pid) {
                    if ($pid > 0 && $pid !== $miPid) {
                        $cmdOutput = @shell_exec("powershell -NoProfile -Command \"(Get-CimInstance Win32_Process -Filter 'ProcessId = {$pid}').CommandLine\" 2>nul");

                        // Si el proceso no pertenece a este proyecto (ej: PalmaSIG), cerrarlo para evitar colisiones
                        if (!$cmdOutput || !str_contains($cmdOutput, 'tienda-ropa')) {
                            @shell_exec("taskkill /F /T /PID {$pid} 2>nul");
                            $this->components->warn("Se liberó el puerto {$port} (se cerró el proceso externo PID {$pid} que lo estaba ocupando).");
                            usleep(400000);
                        }
                    }
                }
            }
        }
    }
}
