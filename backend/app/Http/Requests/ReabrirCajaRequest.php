<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReabrirCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'motivo_reapertura' => 'required|string|min:5|max:500',
        ];
    }

    public function messages(): array
    {
        return [
            'motivo_reapertura.required' => 'Debes indicar el motivo para reabrir la caja.',
            'motivo_reapertura.min' => 'El motivo debe tener al menos 5 caracteres.',
        ];
    }
}
