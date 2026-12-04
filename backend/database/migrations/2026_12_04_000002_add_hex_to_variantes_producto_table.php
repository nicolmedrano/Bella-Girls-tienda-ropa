<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('variantes_producto', 'hex')) {
            Schema::table('variantes_producto', function (Blueprint $table) {
                $table->string('hex', 7)->nullable()->after('color');
            });
        }

        // Separar el código hexadecimal del texto de color sin modificar los codigo_sku existentes
        $variantes = DB::table('variantes_producto')
            ->orderBy('id_variante')
            ->get(['id_variante', 'color', 'hex']);

        foreach ($variantes as $variante) {
            $colorOriginal = (string) ($variante->color ?? '');
            $hexActual = $variante->hex;

            if (preg_match('/^(.*?)\s*\(?\s*(#[0-9A-Fa-f]{6})\s*\)?\s*$/u', $colorOriginal, $matches)) {
                $nombreLimpio = trim((string) preg_replace('/\s+/', ' ', $matches[1]));
                $hexExtraido = strtolower($matches[2]);

                if ($nombreLimpio !== '') {
                    DB::table('variantes_producto')
                        ->where('id_variante', $variante->id_variante)
                        ->update([
                            'color' => $nombreLimpio,
                            'hex' => $hexActual ?: $hexExtraido,
                        ]);
                }
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('variantes_producto', 'hex')) {
            Schema::table('variantes_producto', function (Blueprint $table) {
                $table->dropColumn('hex');
            });
        }
    }
};
