<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreDevolucionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id_venta_original' => 'required|exists:ventas,id_venta',
            'tipo' => 'required|in:devolucion,cambio',
            'metodo_reembolso' => 'required|in:efectivo,qr,tarjeta,transferencia',
            'motivo' => 'required|string|min:3|max:500',
            'items_devueltos' => 'required|array|min:1',
            'items_devueltos.*.id_variante' => 'required|exists:variantes_producto,id_variante',
            'items_devueltos.*.cantidad' => 'required|integer|min:1',
            'items_nuevos' => 'nullable|array',
            'items_nuevos.*.id_variante' => 'required_with:items_nuevos|exists:variantes_producto,id_variante',
            'items_nuevos.*.cantidad' => 'required_with:items_nuevos|integer|min:1',
            'metodo_diferencia' => 'nullable|in:efectivo,qr,tarjeta,transferencia',
            'referencia_diferencia' => 'nullable|string|max:100',
        ];
    }

    public function messages(): array
    {
        return [
            'id_venta_original.required' => 'Selecciona la venta original.',
            'items_devueltos.required' => 'Selecciona al menos una prenda a devolver.',
            'motivo.required' => 'Indica el motivo de la devolución o cambio.',
        ];
    }
}
