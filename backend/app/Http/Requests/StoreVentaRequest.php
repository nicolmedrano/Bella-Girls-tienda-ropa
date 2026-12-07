<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreVentaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $descuentoTipo = $this->input('descuento_tipo', 'bs');
        $descuentoValor = $this->input('descuento_valor', $this->input('descuento', 0));
        $montoRecibido = $this->input('monto_recibido');
        $abonoInicial = $this->input('abono_inicial');

        $this->merge([
            'descuento_tipo' => is_string($descuentoTipo) ? strtolower(trim($descuentoTipo)) : 'bs',
            'descuento_valor' => $this->normalizarDecimal($descuentoValor) ?? 0,
            'motivo_descuento' => is_string($this->input('motivo_descuento'))
                ? (trim($this->input('motivo_descuento')) ?: null)
                : null,
            'monto_recibido' => $montoRecibido === '' || $montoRecibido === null
                ? null
                : $this->normalizarDecimal($montoRecibido),
            'abono_inicial' => $abonoInicial === '' || $abonoInicial === null
                ? null
                : $this->normalizarDecimal($abonoInicial),
        ]);
    }

    public function rules(): array
    {
        return [
            'id_cliente' => 'nullable|exists:clientes,id_cliente',
            'descuento_tipo' => 'nullable|in:bs,porcentaje',
            'descuento_valor' => 'nullable|numeric|min:0|regex:/^\d+(\.\d{1,2})?$/',
            'descuento' => 'nullable|numeric|min:0',
            'motivo_descuento' => 'nullable|string|max:255',
            'tipo_venta' => 'nullable|in:contado,apartado',
            'abono_inicial' => 'nullable|numeric|min:0|regex:/^\d+(\.\d{1,2})?$/',
            'metodo_pago' => 'required_without:pagos|nullable|in:efectivo,tarjeta,transferencia,qr',
            'monto_recibido' => 'nullable|numeric|min:0|regex:/^\d+(\.\d{1,2})?$/',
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
            'descuento_valor.numeric' => 'El descuento debe ser un número válido.',
            'descuento_valor.min' => 'El descuento no puede ser negativo.',
            'descuento_valor.regex' => 'El descuento admite máximo 2 decimales.',
            'monto_recibido.numeric' => 'El monto recibido debe ser un número válido.',
            'monto_recibido.min' => 'El monto recibido no puede ser negativo.',
            'monto_recibido.regex' => 'El monto recibido admite máximo 2 decimales.',
        ];
    }

    private function normalizarDecimal($valor)
    {
        if ($valor === null || $valor === '') {
            return null;
        }
        if (is_string($valor)) {
            $limpio = str_replace(',', '.', trim($valor));
            return is_numeric($limpio) ? $limpio : $valor;
        }
        return $valor;
    }
}
