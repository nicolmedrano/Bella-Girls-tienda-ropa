<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCompraRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id_proveedor' => 'required|exists:proveedores,id_proveedor',
            'numero_factura_proveedor' => 'nullable|string|max:80',
            'metodo_pago' => 'nullable|in:efectivo,transferencia,qr,tarjeta',
            'estado_pago' => 'nullable|in:pagada,pendiente',
            'fecha_vencimiento' => 'nullable|date',
            'observaciones' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.id_variante' => 'required_without:items.*.id_producto|nullable|exists:variantes_producto,id_variante',
            'items.*.id_producto' => 'required_without:items.*.id_variante|nullable|exists:productos,id_producto',
            'items.*.talla' => 'required_with:items.*.id_producto|nullable|string|max:10',
            'items.*.color' => 'required_with:items.*.id_producto|nullable|string|max:50',
            'items.*.hex' => 'nullable|regex:/^#[0-9A-Fa-f]{6}$/',
            'items.*.cantidad' => 'required|integer|min:1',
            'items.*.costo_unitario' => 'required|numeric|min:0',
        ];
    }

    public function messages(): array
    {
        return [
            'id_proveedor.required' => 'Debe seleccionar un proveedor.',
            'numero_factura_proveedor.max' => 'El número de factura del proveedor no debe exceder 80 caracteres.',
            'metodo_pago.in' => 'El método de pago seleccionado no es válido.',
            'estado_pago.in' => 'El estado de pago debe ser pagada o pendiente.',
            'fecha_vencimiento.date' => 'La fecha de vencimiento debe tener un formato válido.',
            'items.required' => 'Debe agregar al menos una prenda para registrar la compra.',
            'items.*.talla.required_with' => 'Debe indicar la talla de la prenda.',
            'items.*.talla.max' => 'La talla no debe superar 10 caracteres.',
            'items.*.color.required_with' => 'Debe indicar el color de la prenda.',
            'items.*.color.max' => 'El color no debe superar 50 caracteres.',
        ];
    }
}
