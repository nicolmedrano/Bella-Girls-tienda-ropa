<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class Usuario extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $table = 'usuarios';
    protected $primaryKey = 'id_usuario';

    protected $fillable = [
        'nombre',
        'apellido',
        'usuario',
        'password',
        'rol',
        'estado',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'estado' => 'boolean',
    ];

    /**
     * Módulo Usuario se relaciona con Venta (quién registra la venta)
     */
    public function ventas()
    {
        return $this->hasMany(Venta::class, 'id_usuario', 'id_usuario');
    }

    /**
     * Módulo Usuario se relaciona con Compra (quién registra la compra)
     */
    public function compras()
    {
        return $this->hasMany(Compra::class, 'id_usuario', 'id_usuario');
    }

    public function movimientosInventario()
    {
        return $this->hasMany(MovimientoInventario::class, 'id_usuario', 'id_usuario');
    }

    public function cajasAbiertas()
    {
        return $this->hasMany(Caja::class, 'id_usuario_apertura', 'id_usuario');
    }

    public function movimientosCaja()
    {
        return $this->hasMany(MovimientoCaja::class, 'id_usuario', 'id_usuario');
    }

    public function auditoriasCaja()
    {
        return $this->hasMany(AuditoriaCaja::class, 'id_usuario', 'id_usuario');
    }

    public function esAdmin(): bool
    {
        return $this->rol === 'administrador';
    }

    public function getNombreCompletoAttribute(): string
    {
        return "{$this->nombre} {$this->apellido}";
    }
}
