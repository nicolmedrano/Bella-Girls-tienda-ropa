<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ventas', function (Blueprint $table) {
            $table->string('descuento_tipo', 20)->default('bs')->after('subtotal');
            $table->decimal('descuento_valor', 12, 2)->default(0.00)->after('descuento_tipo');
            $table->string('motivo_descuento', 255)->nullable()->after('descuento');
            $table->decimal('monto_recibido', 12, 2)->nullable()->after('total');
            $table->decimal('cambio_devuelto', 12, 2)->default(0.00)->after('monto_recibido');
        });
    }

    public function down(): void
    {
        Schema::table('ventas', function (Blueprint $table) {
            $table->dropColumn([
                'descuento_tipo',
                'descuento_valor',
                'motivo_descuento',
                'monto_recibido',
                'cambio_devuelto',
            ]);
        });
    }
};
