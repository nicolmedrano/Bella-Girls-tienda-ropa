<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CerrarCajaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'arqueo_ciego' => 'nullable|boolean',
            'denominaciones' => 'nullable|array',
            'denominaciones.*' => 'nullable|integer|min:0',
            'total_efectivo_contado' => 'nullable|numeric|min:0',
            'conciliacion_digital' => 'nullable|array',
            'observaciones' => 'nullable|string|max:1000',
        ];
    }
}
