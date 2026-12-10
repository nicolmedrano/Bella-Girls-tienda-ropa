<?php

namespace Database\Seeders;

use App\Models\AuditoriaCaja;
use App\Models\Caja;
use App\Models\Categoria;
use App\Models\Cliente;
use App\Models\DetalleVenta;
use App\Models\MovimientoCaja;
use App\Models\Pago;
use App\Models\Producto;
use App\Models\ProductoVariante;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class ArqueoCajaSeeder extends Seeder
{
    /**
     * Crea jornadas de arqueo ficticias para demostración (sin datos reales de clientes).
     */
    public function run(): void
    {
        if (Caja::where('codigo_arqueo', 'ARQ-2026-0001')->exists()) {
            return;
        }

        $admin = Usuario::firstOrCreate(
            ['usuario' => 'admin'],
            [
                'nombre' => 'Camila',
                'apellido' => 'Mendoza',
                'password' => Hash::make('admin123'),
                'rol' => 'administrador',
                'estado' => true,
            ]
        );

        $vendedor = Usuario::firstOrCreate(
            ['usuario' => 'vendedor'],
            [
                'nombre' => 'Valeria',
                'apellido' => 'Quispe',
                'password' => Hash::make('vendedor123'),
                'rol' => 'vendedor',
                'estado' => true,
            ]
        );

        $clienteFicticio = Cliente::firstOrCreate(
            ['ci_nit' => '99001122'],
            [
                'nombre' => 'Elena',
                'apellido' => 'Vargas (Demo)',
                'telefono' => '70000001',
                'tipo_cliente' => 'frecuente',
                'estado' => true,
            ]
        );

        $categoria = Categoria::firstOrCreate(
            ['nombre' => 'Vestidos'],
            ['descripcion' => 'Colección boutique', 'estado' => true, 'usa_talla' => true]
        );

        $producto = Producto::firstOrCreate(
            ['codigo' => 'DEMO-VES-01'],
            [
                'id_categoria' => $categoria->id_categoria,
                'nombre' => 'Vestido Gala Sakura (Demo)',
                'descripcion' => 'Prenda ficticia para pruebas de arqueo',
                'precio_compra' => 110.00,
                'precio_venta' => 200.00,
                'estado' => true,
            ]
        );

        $variante = ProductoVariante::firstOrCreate(
            ['codigo_sku' => 'DEMO-VES-01-M-ROSA'],
            [
                'id_producto' => $producto->id_producto,
                'talla' => 'M',
                'color' => 'Rosa',
                'stock_actual' => 20,
                'estado' => true,
            ]
        );

        // Jornada 1 (hace 2 días): Cuadrada
        $fecha1 = now()->subDays(2);
        $caja1 = Caja::create([
            'codigo_arqueo' => 'ARQ-2026-0001',
            'sucursal' => 'Casa Matriz',
            'id_usuario_apertura' => $vendedor->id_usuario,
            'id_usuario_cierre' => $vendedor->id_usuario,
            'fecha_jornada' => $fecha1->toDateString(),
            'fecha_apertura' => $fecha1->copy()->setTime(9, 0),
            'fecha_cierre' => $fecha1->copy()->setTime(20, 0),
            'fondo_inicial' => 150.00,
            'total_efectivo_esperado' => 330.00,
            'total_efectivo_contado' => 330.00,
            'diferencia' => 0.00,
            'resultado' => 'cuadrado',
            'arqueo_ciego' => false,
            'detalle_denominaciones' => ['200' => 1, '100' => 1, '20' => 1, '10' => 1],
            'observaciones' => 'Jornada demo cerrada sin novedades.',
            'estado' => 'cerrada',
        ]);

        $venta1 = Venta::create([
            'numero_factura' => 'FAC-DEMO-001',
            'id_cliente' => $clienteFicticio->id_cliente,
            'id_usuario' => $vendedor->id_usuario,
            'id_caja' => $caja1->id_caja,
            'fecha_venta' => $fecha1->copy()->setTime(11, 30),
            'subtotal' => 200.00,
            'descuento' => 0.00,
            'total' => 200.00,
            'estado' => 'completada',
        ]);

        DetalleVenta::create([
            'id_venta' => $venta1->id_venta,
            'id_variante' => $variante->id_variante,
            'cantidad' => 1,
            'precio_unitario' => 200.00,
            'subtotal' => 200.00,
            'created_at' => $fecha1->copy()->setTime(11, 30),
        ]);

        Pago::create([
            'id_venta' => $venta1->id_venta,
            'id_caja' => $caja1->id_caja,
            'monto' => 200.00,
            'metodo' => 'efectivo',
            'verificado' => true,
            'estado' => 'completado',
            'fecha_pago' => $fecha1->copy()->setTime(11, 30),
        ]);

        MovimientoCaja::create([
            'id_caja' => $caja1->id_caja,
            'id_usuario' => $vendedor->id_usuario,
            'tipo' => 'egreso',
            'metodo' => 'efectivo',
            'categoria' => 'gasto_menor',
            'concepto' => 'Bolsas y papel seda boutique (Demo)',
            'monto' => 20.00,
            'fecha_movimiento' => $fecha1->copy()->setTime(15, 0),
        ]);

        // Jornada 2 (ayer): Sobrante con pago mixto
        $fecha2 = now()->subDay();
        $caja2 = Caja::create([
            'codigo_arqueo' => 'ARQ-2026-0002',
            'sucursal' => 'Casa Matriz',
            'id_usuario_apertura' => $vendedor->id_usuario,
            'id_usuario_cierre' => $admin->id_usuario,
            'fecha_jornada' => $fecha2->toDateString(),
            'fecha_apertura' => $fecha2->copy()->setTime(9, 15),
            'fecha_cierre' => $fecha2->copy()->setTime(20, 10),
            'fondo_inicial' => 100.00,
            'total_efectivo_esperado' => 400.00,
            'total_efectivo_contado' => 405.00,
            'diferencia' => 5.00,
            'resultado' => 'sobrante',
            'arqueo_ciego' => true,
            'detalle_denominaciones' => ['200' => 2, '5' => 1],
            'observaciones' => 'Sobrante de Bs 5,00 por redondeo en cambio.',
            'estado' => 'cerrada',
        ]);

        $venta2 = Venta::create([
            'numero_factura' => 'FAC-DEMO-002',
            'id_cliente' => $clienteFicticio->id_cliente,
            'id_usuario' => $vendedor->id_usuario,
            'id_caja' => $caja2->id_caja,
            'fecha_venta' => $fecha2->copy()->setTime(14, 0),
            'subtotal' => 400.00,
            'descuento' => 0.00,
            'total' => 400.00,
            'estado' => 'completada',
        ]);

        DetalleVenta::create([
            'id_venta' => $venta2->id_venta,
            'id_variante' => $variante->id_variante,
            'cantidad' => 2,
            'precio_unitario' => 200.00,
            'subtotal' => 400.00,
            'created_at' => $fecha2->copy()->setTime(14, 0),
        ]);

        // Pago mixto: Bs 300 efectivo + Bs 100 QR (esperado = 100 + 300 = 400)
        Pago::create([
            'id_venta' => $venta2->id_venta,
            'id_caja' => $caja2->id_caja,
            'monto' => 300.00,
            'metodo' => 'efectivo',
            'verificado' => true,
            'estado' => 'completado',
            'fecha_pago' => $fecha2->copy()->setTime(14, 0),
        ]);
        Pago::create([
            'id_venta' => $venta2->id_venta,
            'id_caja' => $caja2->id_caja,
            'monto' => 100.00,
            'metodo' => 'qr',
            'referencia' => 'QR-DEMO-1020',
            'verificado' => true,
            'estado' => 'completado',
            'fecha_pago' => $fecha2->copy()->setTime(14, 0),
        ]);

        AuditoriaCaja::create([
            'id_caja' => $caja1->id_caja,
            'id_usuario' => $vendedor->id_usuario,
            'accion' => 'cierre',
            'detalle' => 'Cierre de caja demo ARQ-2026-0001 (cuadrado).',
            'created_at' => $fecha1->copy()->setTime(20, 0),
        ]);

        AuditoriaCaja::create([
            'id_caja' => $caja2->id_caja,
            'id_usuario' => $admin->id_usuario,
            'accion' => 'cierre',
            'detalle' => 'Cierre ciego de caja demo ARQ-2026-0002 (sobrante Bs 5,00).',
            'created_at' => $fecha2->copy()->setTime(20, 10),
        ]);
    }
}
