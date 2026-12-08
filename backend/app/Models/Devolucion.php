<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Devolucion extends Model
{
    protected $table = 'devoluciones';
    protected $primaryKey = 'id_devolucion';

    protected $fillable = [
        'id_caja',
        'id_venta_original',
        'id_venta_cambio',
        'id_usuario',
        'tipo',
        'metodo_reembolso',
        'monto_devuelto',
        'diferencia_cobrada',
        'metodo_diferencia',
        'referencia_diferencia',
        'motivo',
        'fecha_devolucion',
    ];

    protected $casts = [
        'monto_devuelto' => 'decimal:2',
        'diferencia_cobrada' => 'decimal:2',
        'fecha_devolucion' => 'datetime',
    ];

    public function caja()
    {
        return $this->belongsTo(Caja::class, 'id_caja', 'id_caja');
    }

    public function ventaOriginal()
    {
        return $this->belongsTo(Venta::class, 'id_venta_original', 'id_venta');
    }

    public function ventaCambio()
    {
        return $this->belongsTo(Venta::class, 'id_venta_cambio', 'id_venta');
    }

    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario', 'id_usuario');
    }

    public function detalles()
    {
        return $this->hasMany(DetalleDevolucion::class, 'id_devolucion', 'id_devolucion');
    }
}
