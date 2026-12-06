<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Ingresos y egresos de efectivo de caja
     */
    public function up(): void
    {
        Schema::create('movimientos_caja', function (Blueprint $table) {
            $table->id('id_movimiento_caja');
            $table->foreignId('id_caja')->constrained('cajas', 'id_caja')->onDelete('cascade');
            $table->foreignId('id_usuario')->constrained('usuarios', 'id_usuario')->onDelete('restrict');
            $table->string('tipo', 20); // 'ingreso', 'egreso'
            $table->string('metodo', 30)->default('efectivo');
            $table->string('categoria', 40); // 'gasto_menor', 'retiro', 'pago_proveedor', 'ingreso_extra'
            $table->string('concepto', 255);
            $table->decimal('monto', 12, 2);
            $table->string('comprobante', 100)->nullable();
            $table->timestamp('fecha_movimiento')->useCurrent();
            $table->timestamps();

            $table->index(['id_caja', 'tipo']);
            $table->index('fecha_movimiento');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('movimientos_caja');
    }
};
