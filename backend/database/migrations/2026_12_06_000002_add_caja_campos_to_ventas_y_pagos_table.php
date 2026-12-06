<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Asociar ventas y pagos a caja diaria, apartados y anulaciones
     */
    public function up(): void
    {
        Schema::table('ventas', function (Blueprint $table) {
            $table->foreignId('id_caja')->nullable()->after('id_usuario')->constrained('cajas', 'id_caja')->onDelete('set null');
            $table->string('tipo_venta', 20)->default('contado')->after('estado'); // 'contado', 'apartado', 'cambio'
            $table->string('estado_apartado', 20)->nullable()->after('tipo_venta'); // 'pendiente', 'completado'
            $table->decimal('monto_pagado', 12, 2)->default(0.00)->after('total');
            $table->text('motivo_anulacion')->nullable()->after('estado_apartado');
            $table->foreignId('id_usuario_anulacion')->nullable()->after('motivo_anulacion')->constrained('usuarios', 'id_usuario')->onDelete('set null');
            $table->timestamp('fecha_anulacion')->nullable()->after('id_usuario_anulacion');

            $table->index('id_caja');
            $table->index('tipo_venta');
        });

        // Para ventas históricas ya existentes, conservar monto_pagado = total en ventas completadas
        DB::table('ventas')
            ->where('estado', 'completada')
            ->update(['monto_pagado' => DB::raw('total')]);

        Schema::table('pagos', function (Blueprint $table) {
            $table->foreignId('id_caja')->nullable()->after('id_venta')->constrained('cajas', 'id_caja')->onDelete('set null');
            $table->string('tipo_pago', 30)->default('venta')->after('estado'); // 'venta', 'abono_apartado', 'cambio_diferencia', 'reembolso_devolucion'
            $table->boolean('verificado')->default(true)->after('referencia');

            $table->index('id_caja');
            $table->index('tipo_pago');
            $table->index('verificado');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('pagos', function (Blueprint $table) {
            $table->dropForeign(['id_caja']);
            $table->dropIndex(['id_caja']);
            $table->dropIndex(['tipo_pago']);
            $table->dropIndex(['verificado']);
            $table->dropColumn(['id_caja', 'tipo_pago', 'verificado']);
        });

        Schema::table('ventas', function (Blueprint $table) {
            $table->dropForeign(['id_caja']);
            $table->dropForeign(['id_usuario_anulacion']);
            $table->dropIndex(['id_caja']);
            $table->dropIndex(['tipo_venta']);
            $table->dropColumn([
                'id_caja',
                'tipo_venta',
                'estado_apartado',
                'monto_pagado',
                'motivo_anulacion',
                'id_usuario_anulacion',
                'fecha_anulacion',
            ]);
        });
    }
};
