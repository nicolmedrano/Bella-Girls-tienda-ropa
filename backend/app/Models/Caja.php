<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Caja extends Model
{
    protected $table = 'cajas';
    protected $primaryKey = 'id_caja';

    protected $fillable = [
        'codigo_arqueo',
        'sucursal',
        'id_usuario_apertura',
        'id_usuario_cierre',
        'id_usuario_reapertura',
        'fecha_jornada',
        'fecha_apertura',
        'fecha_cierre',
        'fecha_reapertura',
        'fondo_inicial',
        'total_efectivo_esperado',
        'total_efectivo_contado',
        'diferencia',
        'resultado',
        'arqueo_ciego',
        'detalle_denominaciones',
        'conciliacion_digital',
        'observaciones',
        'motivo_cierre_forzado',
        'motivo_reapertura',
        'estado',
    ];

    protected $casts = [
        'fecha_jornada' => 'date',
        'fecha_apertura' => 'datetime',
        'fecha_cierre' => 'datetime',
        'fecha_reapertura' => 'datetime',
        'fondo_inicial' => 'decimal:2',
        'total_efectivo_esperado' => 'decimal:2',
        'total_efectivo_contado' => 'decimal:2',
        'diferencia' => 'decimal:2',
        'arqueo_ciego' => 'boolean',
        'detalle_denominaciones' => 'array',
        'conciliacion_digital' => 'array',
    ];

    public function usuarioApertura()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_apertura', 'id_usuario');
    }

    public function usuarioCierre()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_cierre', 'id_usuario');
    }

    public function usuarioReapertura()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_reapertura', 'id_usuario');
    }

    public function ventas()
    {
        return $this->hasMany(Venta::class, 'id_caja', 'id_caja');
    }

    public function pagos()
    {
        return $this->hasMany(Pago::class, 'id_caja', 'id_caja');
    }

    public function movimientos()
    {
        return $this->hasMany(MovimientoCaja::class, 'id_caja', 'id_caja');
    }

    public function devoluciones()
    {
        return $this->hasMany(Devolucion::class, 'id_caja', 'id_caja');
    }

    public function auditorias()
    {
        return $this->hasMany(AuditoriaCaja::class, 'id_caja', 'id_caja');
    }

    public function estaAbierta(): bool
    {
        return in_array($this->estado, ['abierta', 'reabierta'], true);
    }

    public function estaCerrada(): bool
    {
        return in_array($this->estado, ['cerrada', 'forzada_cierre'], true);
    }
}
