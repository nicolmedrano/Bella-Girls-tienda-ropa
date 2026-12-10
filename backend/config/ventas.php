<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Métodos de pago válidos en Nueva Venta y registro de ventas
    |--------------------------------------------------------------------------
    */
    'metodos_pago' => ['efectivo', 'qr'],

    /*
    |--------------------------------------------------------------------------
    | Límite máximo de descuento para usuarios sin rol Administrador (%)
    |--------------------------------------------------------------------------
    */
    'descuento_max_vendedor_porcentaje' => (float) env('VENTAS_DESCUENTO_MAX_VENDEDOR', 20),
];
