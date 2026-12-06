<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Devoluciones y cambios de prendas
     */
    public function up(): void
    {
        Schema::create('devoluciones', function (Blueprint $table) {
            $table->id('id_devolucion');
            $table->foreignId('id_caja')->constrained('cajas', 'id_caja')->onDelete('restrict');
            $table->foreignId('id_venta_original')->constrained('ventas', 'id_venta')->onDelete('restrict');
            $table->foreignId('id_venta_cambio')->nullable()->constrained('ventas', 'id_venta')->onDelete('set null');
            $table->foreignId('id_usuario')->constrained('usuarios', 'id_usuario')->onDelete('restrict');
            $table->string('tipo', 20); // 'devolucion', 'cambio'
            $table->string('metodo_reembolso', 30)->default('efectivo');
            $table->decimal('monto_devuelto', 12, 2)->default(0.00);
            $table->decimal('diferencia_cobrada', 12, 2)->default(0.00);
            $table->string('metodo_diferencia', 30)->nullable();
            $table->string('referencia_diferencia', 100)->nullable();
            $table->text('motivo');
            $table->timestamp('fecha_devolucion')->useCurrent();
            $table->timestamps();

            $table->index('id_caja');
            $table->index('id_venta_original');
            $table->index('fecha_devolucion');
        });

        Schema::create('detalle_devoluciones', function (Blueprint $table) {
            $table->id('id_detalle_devolucion');
            $table->foreignId('id_devolucion')->constrained('devoluciones', 'id_devolucion')->onDelete('cascade');
            $table->foreignId('id_variante')->constrained('variantes_producto', 'id_variante')->onDelete('restrict');
            $table->integer('cantidad');
            $table->decimal('precio_unitario', 12, 2);
            $table->decimal('subtotal', 12, 2);
            $table->timestamp('created_at')->useCurrent();

            $table->index('id_devolucion');
            $table->index('id_variante');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('detalle_devoluciones');
        Schema::dropIfExists('devoluciones');
    }
};
