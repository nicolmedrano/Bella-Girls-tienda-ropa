<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Agregar estado de pago, método, vencimiento y vínculo a movimiento de caja
     */
    public function up(): void
    {
        Schema::table('compras', function (Blueprint $table) {
            $table->string('metodo_pago', 30)->default('efectivo')->after('total');
            $table->string('estado_pago', 20)->default('pagada')->after('metodo_pago'); // 'pagada' | 'pendiente'
            $table->date('fecha_vencimiento')->nullable()->after('estado_pago');
            $table->foreignId('id_movimiento_caja')
                ->nullable()
                ->after('fecha_vencimiento')
                ->constrained('movimientos_caja', 'id_movimiento_caja')
                ->onDelete('set null');

            $table->index('estado_pago');
            $table->index('fecha_vencimiento');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('compras', function (Blueprint $table) {
            $table->dropForeign(['id_movimiento_caja']);
            $table->dropIndex(['estado_pago']);
            $table->dropIndex(['fecha_vencimiento']);
            $table->dropColumn([
                'metodo_pago',
                'estado_pago',
                'fecha_vencimiento',
                'id_movimiento_caja',
            ]);
        });
    }
};
