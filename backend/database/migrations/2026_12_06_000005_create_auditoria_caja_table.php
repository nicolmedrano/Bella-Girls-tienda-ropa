<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Bitácora de auditoría de caja y operaciones
     */
    public function up(): void
    {
        Schema::create('auditoria_caja', function (Blueprint $table) {
            $table->id('id_auditoria');
            $table->foreignId('id_caja')->nullable()->constrained('cajas', 'id_caja')->onDelete('set null');
            $table->foreignId('id_venta')->nullable()->constrained('ventas', 'id_venta')->onDelete('set null');
            $table->foreignId('id_usuario')->constrained('usuarios', 'id_usuario')->onDelete('restrict');
            $table->string('accion', 50); // apertura, cierre, cierre_forzado, reapertura, anulacion_venta, devolucion, cambio, movimiento_caja, abono_apartado
            $table->text('detalle');
            $table->jsonb('datos_antes')->nullable();
            $table->jsonb('datos_despues')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index('id_caja');
            $table->index('id_venta');
            $table->index('id_usuario');
            $table->index('accion');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('auditoria_caja');
    }
};
