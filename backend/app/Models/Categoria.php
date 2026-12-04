<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Categoria extends Model
{
    protected $table = 'categorias';
    protected $primaryKey = 'id_categoria';

    protected $fillable = [
        'nombre',
        'prefijo',
        'descripcion',
        'usa_talla',
        'estado',
    ];

    protected $casts = [
        'usa_talla' => 'boolean',
        'estado' => 'boolean',
    ];

    public function setPrefijoAttribute($value): void
    {
        $limpio = preg_replace('/[^A-Z]/', '', strtoupper(Str::ascii(trim((string) $value))));
        $this->attributes['prefijo'] = substr($limpio, 0, 3);
    }

    public function productos()
    {
        return $this->hasMany(Producto::class, 'id_categoria', 'id_categoria');
    }

    /**
     * Sugiere un prefijo único de 3 letras mayúsculas a partir del nombre.
     */
    public static function sugerirPrefijoUnico(string $nombre, ?int $ignorarId = null): string
    {
        $soloLetras = preg_replace('/[^A-Z]/', '', strtoupper(Str::ascii($nombre))) ?: 'CAT';
        $soloLetras = str_pad($soloLetras, 3, 'X');

        $usados = static::query()
            ->when($ignorarId, fn ($q) => $q->where('id_categoria', '!=', $ignorarId))
            ->pluck('prefijo')
            ->filter()
            ->map(fn ($p) => strtoupper((string) $p))
            ->all();

        $candidato = substr($soloLetras, 0, 3);
        if (!in_array($candidato, $usados, true)) {
            return $candidato;
        }

        $len = strlen($soloLetras);
        for ($i = 0; $i < $len; $i++) {
            for ($j = $i + 1; $j < $len; $j++) {
                for ($k = $j + 1; $k < $len; $k++) {
                    $try = $soloLetras[$i] . $soloLetras[$j] . $soloLetras[$k];
                    if (!in_array($try, $usados, true)) {
                        return $try;
                    }
                }
            }
        }

        $base2 = substr($soloLetras, 0, 2);
        foreach (range('A', 'Z') as $letra) {
            $try = $base2 . $letra;
            if (!in_array($try, $usados, true)) {
                return $try;
            }
        }

        return $candidato;
    }
}
