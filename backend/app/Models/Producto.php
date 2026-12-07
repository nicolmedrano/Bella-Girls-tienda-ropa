<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Producto extends Model
{
    protected $table = 'productos';
    protected $primaryKey = 'id_producto';

    protected $fillable = [
        'codigo',
        'nombre',
        'descripcion',
        'id_categoria',
        'precio_venta',
        'costo_compra',
        'stock_minimo',
        'imagen',
        'estado',
    ];

    protected $casts = [
        'precio_venta' => 'decimal:2',
        'costo_compra' => 'decimal:2',
        'stock_minimo' => 'integer',
        'estado' => 'boolean',
    ];

    protected $appends = [
        'stock_total',
        'imagen_url',
    ];

    public function categoria()
    {
        return $this->belongsTo(Categoria::class, 'id_categoria', 'id_categoria');
    }

    /**
     * Tallas, Colores y Stock
     */
    public function variantes()
    {
        return $this->hasMany(ProductoVariante::class, 'id_producto', 'id_producto');
    }

    public function getStockTotalAttribute(): int
    {
        return (int) $this->variantes()->where('estado', true)->sum('stock_actual');
    }

    /**
     * Genera el siguiente código correlativo PREFIJO-NNN tomando el máximo existente
     * (incluyendo productos dados de baja / inactivos) + 1.
     */
    public static function generarSiguienteCodigo(Categoria $categoria): string
    {
        $prefijo = strtoupper(trim((string) $categoria->prefijo));

        $codigos = static::where('codigo', 'ilike', "{$prefijo}-%")
            ->pluck('codigo');

        $maxNumero = 0;
        $patron = '/^' . preg_quote($prefijo, '/') . '-(\d+)$/i';

        foreach ($codigos as $codigo) {
            if (preg_match($patron, trim((string) $codigo), $coincidencia)) {
                $num = (int) $coincidencia[1];
                if ($num > $maxNumero) {
                    $maxNumero = $num;
                }
            }
        }

        $siguiente = $maxNumero + 1;
        $sufijo = str_pad((string) $siguiente, 3, '0', STR_PAD_LEFT);

        return "{$prefijo}-{$sufijo}";
    }

    /**
     * Indica si el producto tiene ventas/pedidos o compras asociadas a alguna de sus variantes.
     */
    public function tieneMovimientosAsociados(): bool
    {
        $varianteIds = $this->variantes()->pluck('id_variante');
        if ($varianteIds->isEmpty()) {
            return false;
        }

        return DetalleVenta::whereIn('id_variante', $varianteIds)->exists()
            || DetalleCompra::whereIn('id_variante', $varianteIds)->exists();
    }

    public static function normalizarRutaImagen(?string $ruta): ?string
    {
        if (!$ruta) {
            return null;
        }

        $limpia = trim($ruta);
        if ($limpia === '') {
            return null;
        }

        if (str_starts_with($limpia, 'http://') || str_starts_with($limpia, 'https://')) {
            return $limpia;
        }

        $limpia = ltrim($limpia, '/');
        if (str_starts_with($limpia, 'storage/')) {
            $limpia = substr($limpia, strlen('storage/'));
        }

        $limpia = ltrim($limpia, '/');

        return $limpia !== '' ? $limpia : null;
    }

    public function getImagenUrlAttribute(): ?string
    {
        return static::normalizarRutaImagen($this->imagen);
    }
}
