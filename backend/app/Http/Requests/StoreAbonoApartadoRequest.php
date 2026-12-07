<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreAbonoApartadoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'monto' => 'required|numeric|min:0.01|max:9999999.99',
            'metodo_pago' => 'required|in:efectivo,qr,tarjeta,transferencia',
            'referencia_pago' => 'nullable|string|max:100',
        ];
    }

    public function messages(): array
    {
        return [
            'monto.required' => 'Debes ingresar el monto del abono.',
            'monto.min' => 'El abono debe ser mayor a Bs 0,00.',
            'metodo_pago.required' => 'Selecciona el método de pago del abono.',
        ];
    }
}
