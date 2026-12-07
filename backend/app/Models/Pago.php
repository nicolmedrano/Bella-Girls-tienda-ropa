<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pago extends Model
{
    protected $table = 'pagos';
    protected $primaryKey = 'id_pago';

    protected $fillable = [
        'id_venta',
        'id_caja',
        'monto',
        'metodo',
        'referencia',
        'verificado',
        'estado',
        'tipo_pago',
        'fecha_pago',
    ];

    protected $casts = [
        'monto' => 'decimal:2',
        'verificado' => 'boolean',
        'fecha_pago' => 'datetime',
    ];

    public function caja()
    {
        return $this->belongsTo(Caja::class, 'id_caja', 'id_caja');
    }

    public function venta()
    {
        return $this->belongsTo(Venta::class, 'id_venta', 'id_venta');
    }
}
