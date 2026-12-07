<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Límite máximo de descuento para usuarios sin rol Administrador (%)
    |--------------------------------------------------------------------------
    */
    'descuento_max_vendedor_porcentaje' => (float) env('VENTAS_DESCUENTO_MAX_VENDEDOR', 20),
];
