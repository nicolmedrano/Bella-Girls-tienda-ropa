<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Métodos de pago válidos en POS y registro de ventas
    |--------------------------------------------------------------------------
    */
    'metodos_pago' => ['efectivo', 'qr', 'tarjeta', 'transferencia'],

    /*
    |--------------------------------------------------------------------------
    | Límite máximo de descuento para usuarios sin rol Administrador (%)
    |--------------------------------------------------------------------------
    */
    'descuento_max_vendedor_porcentaje' => (float) env('VENTAS_DESCUENTO_MAX_VENDEDOR', 20),
];
