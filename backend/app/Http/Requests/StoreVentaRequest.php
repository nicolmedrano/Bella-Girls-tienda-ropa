<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreVentaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id_cliente' => 'nullable|exists:clientes,id_cliente',
            'descuento' => 'nullable|numeric|min:0',
            'tipo_venta' => 'nullable|in:contado,apartado',
            'abono_inicial' => 'nullable|numeric|min:0',
            'metodo_pago' => 'required_without:pagos|nullable|in:efectivo,tarjeta,transferencia,qr',
            'referencia_pago' => 'nullable|string|max:100',
            'pagos' => 'nullable|array|min:1|max:2',
            'pagos.*.metodo' => 'required_with:pagos|in:efectivo,tarjeta,transferencia,qr',
            'pagos.*.monto' => 'required_with:pagos|numeric|min:0',
            'pagos.*.referencia' => 'nullable|string|max:100',
            'items' => 'required|array|min:1',
            'items.*.id_variante' => 'required|exists:variantes_producto,id_variante',
            'items.*.cantidad' => 'required|integer|min:1',
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Debe agregar al menos una prenda al carrito de venta.',
            'items.min' => 'El carrito no puede estar vacío.',
            'metodo_pago.required_without' => 'Debe seleccionar un método de pago.',
        ];
    }
}
