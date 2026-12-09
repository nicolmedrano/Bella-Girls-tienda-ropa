<?php

namespace Database\Seeders;

use App\Models\Proveedor;
use Illuminate\Database\Seeder;

class ProveedorSeeder extends Seeder
{
    public function run(): void
    {
        $proveedores = [
            [
                'nombre_empresa' => 'Textiles & Confecciones Alta Moda S.A.',
                'que_provee' => 'Vestidos, blusas y conjuntos casuales',
                'contacto' => 'Mariana Restrepo',
                'telefono' => '+591 71234567',
                'email' => 'contacto@altamodatextil.com',
                'direccion' => 'Av. Industrial 1450, Zona Fabril',
                'ciudad' => 'La Paz',
                'pais' => 'Bolivia',
            ],
            [
                'nombre_empresa' => 'Distribuidora Lino & Algodón Premium',
                'que_provee' => 'Ropa de lino y algodón',
                'contacto' => 'Roberto Paz',
                'telefono' => '+591 76543210',
                'email' => 'ventas@linoalgodon.com',
                'direccion' => 'Calle Comercio 890, Centro',
                'ciudad' => 'Santa Cruz',
                'pais' => 'Bolivia',
            ],
            [
                'nombre_empresa' => 'Moda & Estilo Internacional Ltda.',
                'que_provee' => 'Accesorios, bolsos y calzado',
                'contacto' => 'Claudia Montero',
                'telefono' => '+591 72345678',
                'email' => 'c.montero@modaint.com',
                'direccion' => 'Parque Empresarial Torre 2, Of. 401',
                'ciudad' => 'Lima',
                'pais' => 'Perú',
            ],
        ];

        foreach ($proveedores as $p) {
            $proveedor = Proveedor::where('nombre_empresa', $p['nombre_empresa'])->first();

            if ($proveedor) {
                $proveedor->update([
                    'que_provee' => $proveedor->que_provee ?: $p['que_provee'],
                    'ciudad' => $proveedor->ciudad ?: $p['ciudad'],
                    'pais' => $p['pais'],
                ]);
            } else {
                Proveedor::create(array_merge($p, ['estado' => true]));
            }
        }
    }
}
