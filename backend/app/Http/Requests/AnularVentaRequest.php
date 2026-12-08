<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AnularVentaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'motivo_anulacion' => 'required|string|min:3|max:500',
        ];
    }

    public function messages(): array
    {
        return [
            'motivo_anulacion.required' => 'Debes indicar el motivo de la anulación.',
            'motivo_anulacion.min' => 'El motivo debe tener al menos 3 caracteres.',
        ];
    }
}
