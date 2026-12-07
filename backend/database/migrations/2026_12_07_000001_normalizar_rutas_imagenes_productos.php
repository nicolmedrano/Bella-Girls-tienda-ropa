<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    public function up(): void
    {
        $productos = DB::table('productos')
            ->whereNotNull('imagen')
            ->select('id_producto', 'imagen')
            ->get();

        foreach ($productos as $prod) {
            $raw = trim((string) $prod->imagen);
            if ($raw === '') {
                DB::table('productos')
                    ->where('id_producto', $prod->id_producto)
                    ->update(['imagen' => null]);
                continue;
            }

            if (str_starts_with($raw, 'http://') || str_starts_with($raw, 'https://')) {
                continue;
            }

            $relativa = ltrim($raw, '/');
            if (str_starts_with($relativa, 'storage/')) {
                $relativa = substr($relativa, strlen('storage/'));
            }
            $relativa = ltrim($relativa, '/');

            $nuevoValor = ($relativa !== '' && Storage::disk('public')->exists($relativa))
                ? $relativa
                : null;

            if ($nuevoValor !== $prod->imagen) {
                DB::table('productos')
                    ->where('id_producto', $prod->id_producto)
                    ->update(['imagen' => $nuevoValor]);
            }
        }
    }

    public function down(): void
    {
        // Migración de normalización segura; no se revierten rutas limpias a prefijos redundantes.
    }
};
