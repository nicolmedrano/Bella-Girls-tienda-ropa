<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreMovimientoCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'tipo' => 'required|in:ingreso,egreso',
            'metodo' => 'nullable|in:efectivo,qr,tarjeta,transferencia',
            'categoria' => 'required|in:gasto_menor,retiro,pago_proveedor,ingreso_extra',
            'concepto' => 'required|string|min:3|max:255',
            'monto' => 'required|numeric|min:0.01|max:9999999.99',
            'comprobante' => 'nullable|string|max:100',
        ];
    }

    public function messages(): array
    {
        return [
            'tipo.required' => 'Selecciona si el movimiento es ingreso o egreso.',
            'categoria.required' => 'Selecciona la categoría del movimiento.',
            'concepto.required' => 'Ingresa el concepto del movimiento.',
            'monto.required' => 'Ingresa el monto del movimiento.',
            'monto.min' => 'El monto debe ser mayor a cero.',
        ];
    }
}
