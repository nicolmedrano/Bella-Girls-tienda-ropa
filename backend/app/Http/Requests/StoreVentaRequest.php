<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreVentaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $metodoPago = strtolower(trim((string) $this->input('metodo_pago', '')));
        $descuentoTipo = $this->input('descuento_tipo', 'bs');
        $descuentoValor = $this->input('descuento_valor', $this->input('descuento', 0));
        $abonoInicial = $this->input('abono_inicial');
        $pagosRaw = $this->input('pagos');

        // En pago simple con QR, Tarjeta o Transferencia ignoramos monto_recibido
        $esPagoSimpleNoEfectivo = empty($pagosRaw) && $metodoPago !== '' && $metodoPago !== 'efectivo';
        $montoRecibido = $esPagoSimpleNoEfectivo
            ? null
            : $this->normalizarDecimal($this->input('monto_recibido'));

        // La referencia siempre se preserva como texto (sin perder ceros a la izquierda)
        $refRaw = $this->input('referencia_pago');
        $referencia = is_scalar($refRaw) ? (trim((string) $refRaw) ?: null) : null;

        $mergeData = [
            'metodo_pago' => $metodoPago !== '' ? $metodoPago : null,
            'descuento_tipo' => is_string($descuentoTipo) ? strtolower(trim($descuentoTipo)) : 'bs',
            'descuento_valor' => $this->normalizarDecimal($descuentoValor) ?? 0,
            'motivo_descuento' => is_string($this->input('motivo_descuento'))
                ? (trim($this->input('motivo_descuento')) ?: null)
                : null,
            'monto_recibido' => $montoRecibido,
            'referencia_pago' => $referencia,
            'abono_inicial' => $abonoInicial === '' || $abonoInicial === null
                ? null
                : $this->normalizarDecimal($abonoInicial),
        ];

        if (is_array($pagosRaw)) {
            $mergeData['pagos'] = array_map(function ($pago) {
                if (!is_array($pago)) {
                    return $pago;
                }
                $refItem = $pago['referencia'] ?? null;
                return [
                    ...$pago,
                    'metodo' => isset($pago['metodo']) ? strtolower(trim((string) $pago['metodo'])) : null,
                    'monto' => $this->normalizarDecimal($pago['monto'] ?? null),
                    'referencia' => is_scalar($refItem) ? (trim((string) $refItem) ?: null) : null,
                ];
            }, $pagosRaw);
        }

        $this->merge($mergeData);
    }

    public function rules(): array
    {
        $metodosValidos = config('ventas.metodos_pago', ['efectivo', 'qr', 'tarjeta', 'transferencia']);

        return [
            'id_cliente' => 'nullable|exists:clientes,id_cliente',
            'descuento_tipo' => 'nullable|in:bs,porcentaje',
            'descuento_valor' => 'nullable|numeric|min:0|regex:/^\d+(\.\d{1,2})?$/',
            'descuento' => 'nullable|numeric|min:0',
            'motivo_descuento' => 'nullable|string|max:255',
            'tipo_venta' => 'nullable|in:contado,apartado',
            'abono_inicial' => 'nullable|numeric|min:0|regex:/^\d+(\.\d{1,2})?$/',
            'metodo_pago' => ['required_without:pagos', 'nullable', 'string', Rule::in($metodosValidos)],
            'monto_recibido' => 'nullable|numeric|min:0|regex:/^\d+(\.\d{1,2})?$/',
            'referencia_pago' => 'nullable|string|max:100',
            'pagos' => 'nullable|array|min:1|max:2',
            'pagos.*.metodo' => ['required_with:pagos', 'string', Rule::in($metodosValidos)],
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
            'metodo_pago.in' => 'El método de pago seleccionado no es válido.',
            'pagos.*.metodo.in' => 'Uno de los métodos de pago seleccionados no es válido.',
            'descuento_valor.numeric' => 'El descuento debe ser un número válido.',
            'descuento_valor.min' => 'El descuento no puede ser negativo.',
            'descuento_valor.regex' => 'El descuento admite máximo 2 decimales.',
            'monto_recibido.numeric' => 'El monto recibido debe ser un número válido.',
            'monto_recibido.min' => 'El monto recibido no puede ser negativo.',
            'monto_recibido.regex' => 'El monto recibido admite máximo 2 decimales.',
            'referencia_pago.string' => 'La referencia de pago debe ser texto.',
            'referencia_pago.max' => 'La referencia de pago no debe superar los 100 caracteres.',
            'pagos.*.referencia.string' => 'La referencia de pago debe ser texto.',
            'pagos.*.referencia.max' => 'La referencia de pago no debe superar los 100 caracteres.',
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
