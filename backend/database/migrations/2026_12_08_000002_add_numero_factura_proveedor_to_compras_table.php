<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Agregar numero_factura_proveedor y migrar números manuales existentes
     */
    public function up(): void
    {
        Schema::table('compras', function (Blueprint $table) {
            $table->string('numero_factura_proveedor', 80)->nullable()->after('numero_comprobante');
            $table->index('numero_factura_proveedor');
        });

        DB::transaction(function () {
            $compras = DB::table('compras')
                ->orderBy('fecha_compra')
                ->orderBy('id_compra')
                ->get(['id_compra', 'numero_comprobante', 'fecha_compra']);

            // Calcular el correlativo máximo ya existente por año para formato COM-YYYY-NNNN
            $maximosPorAnio = [];
            foreach ($compras as $c) {
                if (preg_match('/^COM-(\d{4})-(\d+)$/', (string) $c->numero_comprobante, $m)) {
                    $anio = (int) $m[1];
                    $seq = (int) $m[2];
                    $maximosPorAnio[$anio] = max($maximosPorAnio[$anio] ?? 0, $seq);
                }
            }

            // Las compras con número manual (no COM-YYYY-NNNN) conservan su número en numero_factura_proveedor
            // y reciben un N° automático consecutivo COM-YYYY-NNNN
            foreach ($compras as $c) {
                if (preg_match('/^COM-\d{4}-\d+$/', (string) $c->numero_comprobante)) {
                    continue;
                }

                $anio = $c->fecha_compra ? (int) date('Y', strtotime((string) $c->fecha_compra)) : (int) date('Y');
                $siguiente = ($maximosPorAnio[$anio] ?? 0) + 1;
                $maximosPorAnio[$anio] = $siguiente;
                $nuevoNumero = sprintf('COM-%d-%04d', $anio, $siguiente);

                DB::table('compras')
                    ->where('id_compra', $c->id_compra)
                    ->update([
                        'numero_factura_proveedor' => $c->numero_comprobante,
                        'numero_comprobante' => $nuevoNumero,
                    ]);
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('compras', function (Blueprint $table) {
            $table->dropIndex(['numero_factura_proveedor']);
            $table->dropColumn('numero_factura_proveedor');
        });
    }
};
