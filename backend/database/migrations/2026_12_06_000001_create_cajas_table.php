<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Jornadas diarias y arqueos de caja
     */
    public function up(): void
    {
        Schema::create('cajas', function (Blueprint $table) {
            $table->id('id_caja');
            $table->string('codigo_arqueo', 30)->unique()->nullable();
            $table->string('sucursal', 80)->default('Casa Matriz');
            $table->foreignId('id_usuario_apertura')->constrained('usuarios', 'id_usuario')->onDelete('restrict');
            $table->foreignId('id_usuario_cierre')->nullable()->constrained('usuarios', 'id_usuario')->onDelete('set null');
            $table->foreignId('id_usuario_reapertura')->nullable()->constrained('usuarios', 'id_usuario')->onDelete('set null');
            $table->date('fecha_jornada');
            $table->timestamp('fecha_apertura')->useCurrent();
            $table->timestamp('fecha_cierre')->nullable();
            $table->timestamp('fecha_reapertura')->nullable();
            $table->decimal('fondo_inicial', 12, 2)->default(0.00);
            $table->decimal('total_efectivo_esperado', 12, 2)->nullable();
            $table->decimal('total_efectivo_contado', 12, 2)->nullable();
            $table->decimal('diferencia', 12, 2)->nullable();
            $table->string('resultado', 20)->nullable(); // 'cuadrado', 'sobrante', 'faltante'
            $table->boolean('arqueo_ciego')->default(false);
            $table->jsonb('detalle_denominaciones')->nullable();
            $table->jsonb('conciliacion_digital')->nullable();
            $table->text('observaciones')->nullable();
            $table->text('motivo_cierre_forzado')->nullable();
            $table->text('motivo_reapertura')->nullable();
            $table->string('estado', 25)->default('abierta'); // 'abierta', 'cerrada', 'forzada_cierre', 'reabierta'
            $table->timestamps();

            $table->index(['sucursal', 'estado']);
            $table->index('fecha_jornada');
            $table->index('id_usuario_apertura');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("CREATE UNIQUE INDEX cajas_una_abierta_por_sucursal ON cajas (sucursal) WHERE estado IN ('abierta', 'reabierta')");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS cajas_una_abierta_por_sucursal');
        }

        Schema::dropIfExists('cajas');
    }
};
