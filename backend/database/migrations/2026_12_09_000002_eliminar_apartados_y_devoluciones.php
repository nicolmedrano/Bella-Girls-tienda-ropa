<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Elimina tablas y columnas obsoletas de apartados, abonos y devoluciones/cambios.
     */
    public function up(): void
    {
        Schema::dropIfExists('detalle_devoluciones');
        Schema::dropIfExists('devoluciones');

        if (Schema::hasTable('pagos')) {
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('DROP INDEX IF EXISTS pagos_tipo_pago_index');
            }

            Schema::table('pagos', function (Blueprint $table) {
                if (Schema::hasColumn('pagos', 'tipo_pago')) {
                    if (DB::getDriverName() !== 'pgsql') {
                        $table->dropIndex(['tipo_pago']);
                    }
                    $table->dropColumn('tipo_pago');
                }
            });
        }

        if (Schema::hasTable('ventas')) {
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('DROP INDEX IF EXISTS ventas_tipo_venta_index');
            }

            Schema::table('ventas', function (Blueprint $table) {
                $cols = array_values(array_filter([
                    Schema::hasColumn('ventas', 'tipo_venta') ? 'tipo_venta' : null,
                    Schema::hasColumn('ventas', 'estado_apartado') ? 'estado_apartado' : null,
                    Schema::hasColumn('ventas', 'monto_pagado') ? 'monto_pagado' : null,
                ]));

                if (!empty($cols)) {
                    if (in_array('tipo_venta', $cols, true) && DB::getDriverName() !== 'pgsql') {
                        $table->dropIndex(['tipo_venta']);
                    }
                    $table->dropColumn($cols);
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('ventas', function (Blueprint $table) {
            if (!Schema::hasColumn('ventas', 'tipo_venta')) {
                $table->string('tipo_venta', 20)->default('contado')->after('estado');
                $table->index('tipo_venta');
            }
            if (!Schema::hasColumn('ventas', 'estado_apartado')) {
                $table->string('estado_apartado', 20)->nullable()->after('tipo_venta');
            }
            if (!Schema::hasColumn('ventas', 'monto_pagado')) {
                $table->decimal('monto_pagado', 12, 2)->default(0.00)->after('total');
            }
        });

        Schema::table('pagos', function (Blueprint $table) {
            if (!Schema::hasColumn('pagos', 'tipo_pago')) {
                $table->string('tipo_pago', 30)->default('venta')->after('estado');
                $table->index('tipo_pago');
            }
        });
    }
};
