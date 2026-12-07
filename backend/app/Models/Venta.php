<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Venta extends Model
{
    protected $table = 'ventas';
    protected $primaryKey = 'id_venta';

    protected $fillable = [
        'numero_factura',
        'id_cliente',
        'id_usuario',
        'id_caja',
        'fecha_venta',
        'subtotal',
        'descuento_tipo',
        'descuento_valor',
        'descuento',
        'motivo_descuento',
        'total',
        'monto_recibido',
        'cambio_devuelto',
        'monto_pagado',
        'estado',
        'tipo_venta',
        'estado_apartado',
        'motivo_anulacion',
        'id_usuario_anulacion',
        'fecha_anulacion',
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'descuento_valor' => 'decimal:2',
        'descuento' => 'decimal:2',
        'total' => 'decimal:2',
        'monto_recibido' => 'decimal:2',
        'cambio_devuelto' => 'decimal:2',
        'monto_pagado' => 'decimal:2',
        'fecha_venta' => 'datetime',
        'fecha_anulacion' => 'datetime',
    ];

    /**
     * Caja diaria a la que pertenece la venta
     */
    public function caja()
    {
        return $this->belongsTo(Caja::class, 'id_caja', 'id_caja');
    }

    /**
     * Usuario que anuló la venta
     */
    public function usuarioAnulacion()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_anulacion', 'id_usuario');
    }

    /**
     * Devoluciones asociadas a esta venta original
     */
    public function devoluciones()
    {
        return $this->hasMany(Devolucion::class, 'id_venta_original', 'id_venta');
    }

    /**
     * Cliente se relaciona con Venta para proporcionar los datos del cliente
     */
    public function cliente()
    {
        return $this->belongsTo(Cliente::class, 'id_cliente', 'id_cliente');
    }

    /**
     * Usuario se relaciona con Venta para identificar quién registra la operación
     */
    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario', 'id_usuario');
    }

    /**
     * Venta se relaciona con Producto a través de los detalles de ítems vendidos
     */
    public function detalles()
    {
        return $this->hasMany(DetalleVenta::class, 'id_venta', 'id_venta');
    }

    /**
     * Pagos registrados para esta venta
     */
    public function pagos()
    {
        return $this->hasMany(Pago::class, 'id_venta', 'id_venta');
    }
}
