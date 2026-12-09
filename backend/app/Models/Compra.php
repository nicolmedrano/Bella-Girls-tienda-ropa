<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Compra extends Model
{
    protected $table = 'compras';
    protected $primaryKey = 'id_compra';

    protected $fillable = [
        'numero_comprobante',
        'numero_factura_proveedor',
        'id_proveedor',
        'id_usuario',
        'fecha_compra',
        'total',
        'metodo_pago',
        'estado_pago',
        'fecha_vencimiento',
        'id_movimiento_caja',
        'estado',
        'observaciones',
    ];

    protected $casts = [
        'total' => 'decimal:2',
        'fecha_compra' => 'datetime',
        'fecha_vencimiento' => 'date:Y-m-d',
    ];

    /**
     * Proveedor se relaciona con Compra para proporcionar los datos del proveedor
     */
    public function proveedor()
    {
        return $this->belongsTo(Proveedor::class, 'id_proveedor', 'id_proveedor');
    }

    /**
     * Usuario se relaciona con Compra para identificar quién registra la adquisición
     */
    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario', 'id_usuario');
    }

    /**
     * Detalle de prendas adquiridas
     */
    public function detalles()
    {
        return $this->hasMany(DetalleCompra::class, 'id_compra', 'id_compra');
    }

    /**
     * Egreso en arqueo de caja vinculado cuando la compra se pagó en efectivo con caja abierta
     */
    public function movimientoCaja()
    {
        return $this->belongsTo(MovimientoCaja::class, 'id_movimiento_caja', 'id_movimiento_caja');
    }
}
