<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations - Agregar rubro y lugar de origen a proveedores
     */
    public function up(): void
    {
        Schema::table('proveedores', function (Blueprint $table) {
            $table->string('que_provee', 255)->nullable()->after('nombre_empresa');
            $table->string('ciudad', 100)->nullable()->after('direccion');
            $table->string('pais', 100)->nullable()->default('Bolivia')->after('ciudad');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('proveedores', function (Blueprint $table) {
            $table->dropColumn(['que_provee', 'ciudad', 'pais']);
        });
    }
};
