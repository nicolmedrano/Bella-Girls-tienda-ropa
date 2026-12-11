<?php

namespace Tests\Feature;

use App\Models\Caja;
use App\Models\Categoria;
use App\Models\Cliente;
use App\Models\Producto;
use App\Models\ProductoVariante;
use App\Models\Usuario;
use App\Models\Venta;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ArqueoCajaTest extends TestCase
{
    use RefreshDatabase;

    private Usuario $admin;
    private Usuario $vendedor;
    private Cliente $cliente;
    private ProductoVariante $varianteA;
    private ProductoVariante $varianteB;

    protected function setUp(): void
    {
        parent::setUp();

        // Salvaguarda estricta: nunca correr pruebas destructivas sobre la BD principal
        $this->assertSame('tienda_ropa_test', config('database.connections.pgsql.database'));

        $this->admin = Usuario::create([
            'nombre' => 'Camila',
            'apellido' => 'Admin',
            'usuario' => 'admin_test',
            'password' => Hash::make('secret123'),
            'rol' => 'administrador',
            'estado' => true,
        ]);

        $this->vendedor = Usuario::create([
            'nombre' => 'Valeria',
            'apellido' => 'Vendedora',
            'usuario' => 'vendedor_test',
            'password' => Hash::make('secret123'),
            'rol' => 'vendedor',
            'estado' => true,
        ]);

        $this->cliente = Cliente::create([
            'nombre' => 'Clienta',
            'apellido' => 'Prueba',
            'ci_nit' => '11223344',
            'telefono' => '70011223',
            'tipo_cliente' => 'regular',
            'estado' => true,
        ]);

        $categoria = Categoria::create([
            'nombre' => 'Blusas Test',
            'prefijo' => 'BLT',
            'descripcion' => 'Categoría prueba',
            'estado' => true,
            'usa_talla' => true,
        ]);

        $productoA = Producto::create([
            'id_categoria' => $categoria->id_categoria,
            'codigo' => 'TST-001',
            'nombre' => 'Blusa Seda Test',
            'costo_compra' => 50.00,
            'precio_venta' => 100.00,
            'estado' => true,
        ]);

        $productoB = Producto::create([
            'id_categoria' => $categoria->id_categoria,
            'codigo' => 'TST-002',
            'nombre' => 'Falda Plisada Test',
            'costo_compra' => 80.00,
            'precio_venta' => 150.00,
            'estado' => true,
        ]);

        $this->varianteA = ProductoVariante::create([
            'id_producto' => $productoA->id_producto,
            'codigo_sku' => 'TST-001-M-BLANCO',
            'talla' => 'M',
            'color' => 'Blanco',
            'stock_actual' => 15,
            'estado' => true,
        ]);

        $this->varianteB = ProductoVariante::create([
            'id_producto' => $productoB->id_producto,
            'codigo_sku' => 'TST-002-S-ROSA',
            'talla' => 'S',
            'color' => 'Rosa',
            'stock_actual' => 10,
            'estado' => true,
        ]);
    }

    public function test_abrir_caja_inicia_contadores_en_cero_y_registra_auditoria(): void
    {
        Sanctum::actingAs($this->vendedor);

        $res = $this->postJson('/api/cajas/abrir', [
            'fondo_inicial' => 150.00,
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('caja.estado', 'abierta')
            ->assertJsonPath('resumen.totales_por_metodo.efectivo', 0)
            ->assertJsonPath('resumen.totales_por_metodo.qr', 0)
            ->assertJsonMissingPath('resumen.totales_por_metodo.tarjeta')
            ->assertJsonMissingPath('resumen.totales_por_metodo.transferencia')
            ->assertJsonPath('resumen.efectivo_esperado', 150);

        $this->assertDatabaseHas('auditoria_caja', [
            'id_usuario' => $this->vendedor->id_usuario,
            'accion' => 'apertura',
        ]);
    }

    public function test_no_permite_dos_cajas_abiertas_en_la_misma_sucursal(): void
    {
        Sanctum::actingAs($this->vendedor);
        $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 100])->assertStatus(201);

        $segunda = $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 200]);
        $segunda->assertStatus(422)
            ->assertJsonValidationErrors(['caja']);
    }

    public function test_no_permite_vender_sin_caja_abierta(): void
    {
        Sanctum::actingAs($this->vendedor);

        $res = $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'metodo_pago' => 'efectivo',
            'items' => [
                ['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1],
            ],
        ]);

        $res->assertStatus(422)
            ->assertJsonValidationErrors(['caja']);
    }

    public function test_venta_y_pago_mixto_suman_al_metodo_correcto_solo_efectivo_y_qr(): void
    {
        Sanctum::actingAs($this->vendedor);
        $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 100])->assertStatus(201);

        // Venta 1: QR puro Bs 100 (sin referencia para probar alerta)
        $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'metodo_pago' => 'qr',
            'items' => [
                ['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1],
            ],
        ])->assertStatus(201);

        // Venta 2: Pago mixto válido solo con Efectivo + QR (Bs 100 efectivo + Bs 50 QR = Bs 150)
        $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'monto_recibido' => 100,
            'pagos' => [
                ['metodo' => 'efectivo', 'monto' => 100],
                ['metodo' => 'qr', 'monto' => 50, 'referencia' => 'QR-771'],
            ],
            'items' => [
                ['id_variante' => $this->varianteB->id_variante, 'cantidad' => 1],
            ],
        ])->assertStatus(201);

        // Métodos retirados (tarjeta y transferencia) deben ser rechazados en ventas nuevas (422)
        $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'metodo_pago' => 'tarjeta',
            'items' => [
                ['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1],
            ],
        ])->assertStatus(422)->assertJsonValidationErrors(['metodo_pago']);

        $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'metodo_pago' => 'transferencia',
            'items' => [
                ['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1],
            ],
        ])->assertStatus(422)->assertJsonValidationErrors(['metodo_pago']);

        $actual = $this->getJson('/api/cajas/actual');
        $actual->assertStatus(200)
            ->assertJsonPath('resumen.totales_por_metodo.qr', 150)
            ->assertJsonPath('resumen.totales_por_metodo.efectivo', 100)
            ->assertJsonMissingPath('resumen.totales_por_metodo.tarjeta')
            ->assertJsonMissingPath('resumen.totales_por_metodo.transferencia')
            ->assertJsonPath('resumen.pagos_mixtos.cantidad', 1)
            ->assertJsonPath('resumen.alertas.pagos_pendientes_verificar', 1)
            ->assertJsonPath('resumen.efectivo_esperado', 200);
    }

    public function test_anulacion_venta_resta_del_metodo_correspondiente_y_restaura_stock(): void
    {
        Sanctum::actingAs($this->vendedor);
        $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 50])->assertStatus(201);

        // Venta 1: 2 prendas (Bs 200) en efectivo
        $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'metodo_pago' => 'efectivo',
            'monto_recibido' => 200,
            'items' => [
                ['id_variante' => $this->varianteA->id_variante, 'cantidad' => 2],
            ],
        ])->assertStatus(201);
        $this->assertSame(13, $this->varianteA->fresh()->stock_actual);

        // Venta 2: 1 prenda (Bs 100) en efectivo
        $venta2Res = $this->postJson('/api/ventas', [
            'id_cliente' => $this->cliente->id_cliente,
            'metodo_pago' => 'efectivo',
            'monto_recibido' => 100,
            'items' => [
                ['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1],
            ],
        ])->assertStatus(201);
        $this->assertSame(12, $this->varianteA->fresh()->stock_actual);

        $idVenta2 = $venta2Res->json('venta.id_venta');

        // Anular Venta 2 (Bs 100) debe restaurar su stock y descontar el pago del efectivo en caja
        $anularRes = $this->patchJson("/api/ventas/{$idVenta2}/anular", [
            'motivo_anulacion' => 'Cambio de opinión',
        ]);

        $anularRes->assertStatus(200)
            ->assertJsonPath('venta.estado', 'anulada');

        $this->assertSame(13, $this->varianteA->fresh()->stock_actual);
        $this->assertDatabaseHas('auditoria_caja', [
            'id_venta' => $idVenta2,
            'accion' => 'anulacion_venta',
        ]);

        // Efectivo neto = 300 - 100 = 200; esperado = 50 + 200 = 250
        $this->getJson('/api/cajas/actual')
            ->assertStatus(200)
            ->assertJsonPath('resumen.totales_por_metodo.efectivo', 200)
            ->assertJsonPath('resumen.efectivo_esperado', 250)
            ->assertJsonPath('resumen.indicadores.ventas_anuladas', 1);
    }

    public function test_calculo_de_diferencia_con_faltante_y_con_sobrante(): void
    {
        Sanctum::actingAs($this->vendedor);

        // 1) Faltante: fondo 100 + venta 100 - egreso 20 = 180 esperado. Contamos 170 => faltante -10
        $caja1Id = $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 100])
            ->assertStatus(201)
            ->json('caja.id_caja');

        $this->postJson('/api/ventas', [
            'metodo_pago' => 'efectivo',
            'monto_recibido' => 100,
            'items' => [['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1]],
        ])->assertStatus(201);

        $this->postJson('/api/movimientos-caja', [
            'tipo' => 'egreso',
            'categoria' => 'gasto_menor',
            'concepto' => 'Compra de cinta',
            'monto' => 20,
        ])->assertStatus(201);

        // Sin observación cuando hay diferencia debe fallar (422)
        $this->postJson("/api/cajas/{$caja1Id}/cerrar", [
            'denominaciones' => ['100' => 1, '50' => 1, '20' => 1], // 170
        ])->assertStatus(422)->assertJsonValidationErrors(['observaciones']);

        $cierreFaltante = $this->postJson("/api/cajas/{$caja1Id}/cerrar", [
            'denominaciones' => ['100' => 1, '50' => 1, '20' => 1], // 170
            'observaciones' => 'Faltó un billete de Bs 10 en cambio.',
        ]);

        $cierreFaltante->assertStatus(200)
            ->assertJsonPath('caja.resultado', 'faltante')
            ->assertJsonPath('caja.total_efectivo_esperado', '180.00')
            ->assertJsonPath('caja.total_efectivo_contado', '170.00')
            ->assertJsonPath('caja.diferencia', '-10.00');

        // 2) Sobrante: nueva caja fondo 100, contamos 105 => sobrante +5
        $caja2Id = $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 100])
            ->assertStatus(201)
            ->json('caja.id_caja');

        $cierreSobrante = $this->postJson("/api/cajas/{$caja2Id}/cerrar", [
            'arqueo_ciego' => true,
            'denominaciones' => ['100' => 1, '5' => 1], // 105
            'observaciones' => 'Sobrante de Bs 5 en monedas.',
        ]);

        $cierreSobrante->assertStatus(200)
            ->assertJsonPath('caja.resultado', 'sobrante')
            ->assertJsonPath('caja.arqueo_ciego', true)
            ->assertJsonPath('caja.diferencia', '5.00');
    }

    public function test_caja_cerrada_es_inmutable_y_solo_admin_puede_reabrir(): void
    {
        Sanctum::actingAs($this->vendedor);
        $idCaja = $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 100])
            ->assertStatus(201)
            ->json('caja.id_caja');

        $ventaRes = $this->postJson('/api/ventas', [
            'metodo_pago' => 'efectivo',
            'monto_recibido' => 100,
            'items' => [['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1]],
        ])->assertStatus(201);

        $idVenta = $ventaRes->json('venta.id_venta');

        // Cerrar caja cuadrado (200)
        $this->postJson("/api/cajas/{$idCaja}/cerrar", [
            'denominaciones' => ['200' => 1],
        ])->assertStatus(200);

        // Intentar anular venta de caja cerrada debe fallar por inmutabilidad
        $this->patchJson("/api/ventas/{$idVenta}/anular", [
            'motivo_anulacion' => 'Intento sobre caja cerrada',
        ])->assertStatus(422)->assertJsonValidationErrors(['caja']);

        // Vendedor no puede reabrir (403)
        $this->postJson("/api/cajas/{$idCaja}/reabrir", [
            'motivo_reapertura' => 'Intento sin permisos',
        ])->assertStatus(403);

        // Admin sí puede reabrir con motivo y queda en auditoría
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/cajas/{$idCaja}/reabrir", [
            'motivo_reapertura' => 'Corrección autorizada de venta errónea.',
        ])->assertStatus(200)->assertJsonPath('caja.estado', 'reabierta');

        $this->assertDatabaseHas('auditoria_caja', [
            'id_caja' => $idCaja,
            'id_usuario' => $this->admin->id_usuario,
            'accion' => 'reapertura',
        ]);
    }

    public function test_genera_pdf_del_arqueo_al_cerrar_y_permite_descargarlo(): void
    {
        Sanctum::actingAs($this->vendedor);
        $idCaja = $this->postJson('/api/cajas/abrir', ['fondo_inicial' => 100])
            ->assertStatus(201)
            ->json('caja.id_caja');

        $this->postJson('/api/ventas', [
            'metodo_pago' => 'efectivo',
            'monto_recibido' => 100,
            'items' => [['id_variante' => $this->varianteA->id_variante, 'cantidad' => 1]],
        ])->assertStatus(201);

        $cierre = $this->postJson("/api/cajas/{$idCaja}/cerrar", [
            'denominaciones' => ['200' => 1],
        ])->assertStatus(200);

        $codigo = $cierre->json('caja.codigo_arqueo');
        $this->assertStringStartsWith('ARQ-', $codigo);

        $pdfRes = $this->get("/api/cajas/{$idCaja}/pdf");
        $pdfRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', $pdfRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF', $pdfRes->getContent());
    }
}
