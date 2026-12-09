<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreProveedorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nombre_empresa' => 'required|string|max:150',
            'que_provee' => 'nullable|string|max:255',
            'contacto' => 'required|string|max:100',
            'telefono' => 'required|string|max:30',
            'email' => 'nullable|email|max:150',
            'direccion' => 'nullable|string|max:255',
            'ciudad' => 'nullable|string|max:100',
            'pais' => 'nullable|string|max:100',
        ];
    }

    public function messages(): array
    {
        return [
            'nombre_empresa.required' => 'La razón social o nombre de la empresa proveedora es obligatoria.',
            'contacto.required' => 'El nombre del contacto del proveedor es obligatorio.',
            'telefono.required' => 'El teléfono de contacto es obligatorio.',
            'que_provee.max' => 'El campo "¿Qué nos provee?" no debe exceder 255 caracteres.',
            'ciudad.max' => 'La ciudad no debe exceder 100 caracteres.',
            'pais.max' => 'El país no debe exceder 100 caracteres.',
        ];
    }
}
