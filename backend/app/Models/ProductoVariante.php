<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductoVariante extends Model
{
    protected $table = 'variantes_producto';
    protected $primaryKey = 'id_variante';

    protected $fillable = [
        'id_producto',
        'codigo_sku',
        'talla',
        'color',
        'hex',
        'stock_actual',
        'estado',
    ];

    protected $casts = [
        'stock_actual' => 'integer',
        'estado' => 'boolean',
    ];

    public function setColorAttribute($value): void
    {
        $texto = trim((string) $value);
        if (preg_match('/^(.*?)\s*\(?\s*(#[0-9A-Fa-f]{6})\s*\)?\s*$/u', $texto, $matches)) {
            $limpio = trim((string) preg_replace('/\s+/', ' ', $matches[1]));
            $this->attributes['color'] = $limpio !== '' ? $limpio : $texto;
            if (empty($this->attributes['hex'])) {
                $this->attributes['hex'] = strtolower($matches[2]);
            }
            return;
        }

        $this->attributes['color'] = $texto;
    }

    public function setHexAttribute($value): void
    {
        $limpio = trim((string) $value);
        if (preg_match('/^#[0-9A-Fa-f]{6}$/', $limpio)) {
            $this->attributes['hex'] = strtolower($limpio);
            return;
        }

        $this->attributes['hex'] = null;
    }

    public function producto()
    {
        return $this->belongsTo(Producto::class, 'id_producto', 'id_producto');
    }

    public function detalleVentas()
    {
        return $this->hasMany(DetalleVenta::class, 'id_variante', 'id_variante');
    }

    public function detalleCompras()
    {
        return $this->hasMany(DetalleCompra::class, 'id_variante', 'id_variante');
    }

    public function movimientosInventario()
    {
        return $this->hasMany(MovimientoInventario::class, 'id_variante', 'id_variante');
    }

    public function getDescripcionCompletaAttribute(): string
    {
        $nombre = $this->producto ? $this->producto->nombre : 'Prenda';
        return "{$nombre} (Talla: {$this->talla}, Color: {$this->color})";
    }
}
