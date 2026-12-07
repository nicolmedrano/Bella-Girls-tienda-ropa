<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuditoriaCaja extends Model
{
    protected $table = 'auditoria_caja';
    protected $primaryKey = 'id_auditoria';
    public $timestamps = false;

    protected $fillable = [
        'id_caja',
        'id_venta',
        'id_usuario',
        'accion',
        'detalle',
        'datos_antes',
        'datos_despues',
        'created_at',
    ];

    protected $casts = [
        'datos_antes' => 'array',
        'datos_despues' => 'array',
        'created_at' => 'datetime',
    ];

    public function caja()
    {
        return $this->belongsTo(Caja::class, 'id_caja', 'id_caja');
    }

    public function venta()
    {
        return $this->belongsTo(Venta::class, 'id_venta', 'id_venta');
    }

    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'id_usuario', 'id_usuario');
    }
}
