<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AbrirCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'fondo_inicial' => 'required|numeric|min:0|max:9999999.99',
            'sucursal' => 'nullable|string|max:80',
        ];
    }

    public function messages(): array
    {
        return [
            'fondo_inicial.required' => 'Debes ingresar el fondo inicial en efectivo.',
            'fondo_inicial.numeric' => 'El fondo inicial debe ser un monto numérico válido.',
            'fondo_inicial.min' => 'El fondo inicial no puede ser negativo.',
        ];
    }
}
