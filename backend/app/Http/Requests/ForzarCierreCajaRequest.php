<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ForzarCierreCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'motivo_cierre_forzado' => 'required|string|min:5|max:500',
            'total_efectivo_contado' => 'nullable|numeric|min:0',
            'observaciones' => 'nullable|string|max:1000',
        ];
    }

    public function messages(): array
    {
        return [
            'motivo_cierre_forzado.required' => 'Debes indicar el motivo del cierre forzado.',
            'motivo_cierre_forzado.min' => 'El motivo debe tener al menos 5 caracteres.',
        ];
    }
}
