@extends('layouts.app')

@section('title', 'Detalle de Prenda: ' . $producto->nombre)

@section('content')
@php
    $stockTotal = $producto->stock_total;
    $margen = (float) $producto->precio_venta - (float) $producto->costo_compra;
    $movimientosRecientes = $producto->variantes
        ->flatMap(fn ($v) => $v->movimientosInventario->map(function ($m) use ($v) {
            $m->variante_info = $v;
            return $m;
        }))
        ->sortByDesc('fecha')
        ->take(10);
@endphp

<div class="container-fluid p-0" style="max-width: 1100px;">
    <!-- Encabezado -->
    <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between mb-4 gap-3">
        <div>
            <div class="d-flex align-items-center gap-2 mb-1">
                <a href="{{ route('productos.index') }}" class="btn btn-sm btn-light border py-1 px-2 text-muted" title="Volver al catálogo">
                    <i class="bi bi-arrow-left"></i>
                </a>
                <h2 class="font-serif fw-bold m-0" style="color: var(--color-text-dark);">{{ $producto->nombre }}</h2>
            </div>
            <div class="d-flex flex-wrap align-items-center gap-2 mt-1">
                <span class="badge bg-light text-dark border font-monospace">Código: {{ $producto->codigo }}</span>
                <span class="badge badge-pink-soft">{{ $producto->categoria->nombre ?? 'Sin Categoría' }}</span>
                <span class="badge {{ $producto->estado ? 'bg-success' : 'bg-secondary' }}">
                    {{ $producto->estado ? 'Activo en Catálogo' : 'Inactivo' }}
                </span>
            </div>
        </div>

        <div class="d-flex flex-wrap gap-2">
            <a href="{{ route('productos.edit', $producto->id_producto) }}" class="btn btn-outline-boutique">
                <i class="bi bi-pencil-square me-1"></i> Editar Prenda
            </a>
            @if($stockTotal > 0)
                <a href="{{ route('ventas.pos') }}?agregar={{ $producto->id_producto }}" class="btn btn-boutique-rose">
                    <i class="bi bi-cart-plus me-1"></i> Vender en POS
                </a>
            @endif
        </div>
    </div>

    <div class="row g-4 mb-4">
        <!-- Columna izquierda: Fotografía -->
        <div class="col-12 col-md-5">
            <div class="card-boutique p-4 h-100 d-flex flex-column justify-content-center align-items-center">
                <div class="w-100 rounded p-3 d-flex align-items-center justify-content-center"
                     style="min-height: 320px; background: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                    @if($producto->imagen_url)
                        <img src="{{ $producto->imagen_url }}"
                             alt="{{ $producto->nombre }}"
                             class="img-fluid rounded"
                             style="max-height: 340px; object-fit: contain;"
                             onerror="this.onerror=null; this.parentElement.innerHTML='<div class=\'text-center text-muted py-4\'><div style=\'width: 80px; height: 80px; border-radius: 50%; background: var(--color-bg-light); border: 1px solid var(--color-border); display: inline-flex; align-items: center; justify-content: center; margin-bottom: 10px;\'><i class=\'bi bi-handbag\' style=\'font-size: 2.2rem; color: var(--color-primary);\'></i></div><div class=\'fw-semibold\'>Sin imagen disponible</div><small class=\'d-block text-muted\'>El archivo de fotografía no se encontró</small></div>';">
                    @else
                        <div class="text-center text-muted py-4">
                            <div style="width: 84px; height: 84px; border-radius: 50%; background: var(--color-bg-light); border: 1px solid var(--color-border); display: inline-flex; align-items: center; justify-content: center; margin-bottom: 10px;">
                                <i class="bi bi-handbag" style="font-size: 2.3rem; color: var(--color-primary);"></i>
                            </div>
                            <div class="fw-semibold" style="color: var(--color-text-dark);">Sin imagen</div>
                            <small class="d-block text-muted mt-1">Esta prenda aún no tiene fotografía registrada.</small>
                        </div>
                    @endif
                </div>
            </div>
        </div>

        <!-- Columna derecha: Información comercial y resumen -->
        <div class="col-12 col-md-7">
            <div class="card-boutique p-4 h-100 d-flex flex-column justify-content-between">
                <div>
                    <h5 class="font-serif fw-bold mb-3" style="color: var(--color-text-dark);">Información Comercial</h5>

                    <div class="row g-3 mb-4">
                        <div class="col-6 col-sm-4">
                            <div class="p-3 rounded" style="background: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                                <small class="text-muted d-block">Precio de Venta</small>
                                <span class="fs-4 fw-bold" style="color: var(--color-primary);">
                                    Bs. {{ number_format($producto->precio_venta, 2) }}
                                </span>
                            </div>
                        </div>
                        <div class="col-6 col-sm-4">
                            <div class="p-3 rounded" style="background: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                                <small class="text-muted d-block">Costo de Compra</small>
                                <span class="fs-5 fw-bold" style="color: var(--color-text-dark);">
                                    Bs. {{ number_format($producto->costo_compra, 2) }}
                                </span>
                            </div>
                        </div>
                        <div class="col-12 col-sm-4">
                            <div class="p-3 rounded" style="background: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                                <small class="text-muted d-block">Margen Unitario</small>
                                <span class="fs-5 fw-bold" style="color: {{ $margen >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }};">
                                    Bs. {{ number_format($margen, 2) }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="mb-4">
                        <h6 class="fw-bold small text-uppercase text-muted mb-2">Descripción</h6>
                        <p class="mb-0" style="color: var(--color-text-dark); line-height: 1.55;">
                            {{ $producto->descripcion ?: 'Sin descripción registrada para esta prenda.' }}
                        </p>
                    </div>
                </div>

                <div class="row g-3 pt-3 border-top" style="border-color: var(--color-border) !important;">
                    <div class="col-6">
                        <small class="text-muted d-block">Stock Total Disponible</small>
                        <span class="badge {{ $stockTotal > $producto->stock_minimo ? 'bg-success' : ($stockTotal > 0 ? 'bg-warning' : 'bg-danger') }} mt-1">
                            {{ $stockTotal }} {{ Str::plural('unidad', $stockTotal) }}
                        </span>
                    </div>
                    <div class="col-6">
                        <small class="text-muted d-block">Stock Mínimo de Alerta</small>
                        <span class="fw-semibold" style="color: var(--color-text-dark);">
                            {{ $producto->stock_minimo }} {{ Str::plural('unidad', $producto->stock_minimo) }}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Tabla de Variantes -->
    <div class="card-boutique overflow-hidden mb-4">
        <div class="p-3 border-bottom d-flex justify-content-between align-items-center" style="border-color: var(--color-border) !important;">
            <h5 class="font-serif fw-bold m-0" style="color: var(--color-text-dark);">Variantes por Talla y Color</h5>
            <span class="badge bg-light text-dark border">{{ $producto->variantes->count() }} {{ Str::plural('variante', $producto->variantes->count()) }}</span>
        </div>
        <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
                <thead>
                    <tr>
                        <th>SKU</th>
                        <th>Talla</th>
                        <th>Color</th>
                        <th class="text-center">Stock Actual</th>
                        <th class="text-center">Estado</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($producto->variantes as $variante)
                        <tr>
                            <td><code style="color: var(--color-primary);">{{ $variante->codigo_sku }}</code></td>
                            <td><span class="badge bg-light text-dark border">{{ $variante->talla }}</span></td>
                            <td>{{ $variante->color }}</td>
                            <td class="text-center fw-bold" style="color: {{ $variante->stock_actual <= $producto->stock_minimo ? 'var(--color-danger)' : 'var(--color-primary)' }};">
                                {{ $variante->stock_actual }} un.
                            </td>
                            <td class="text-center">
                                <span class="badge {{ $variante->estado ? 'bg-success' : 'bg-secondary' }}">
                                    {{ $variante->estado ? 'Activa' : 'Inactiva' }}
                                </span>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="5" class="text-center py-4 text-muted">
                                Esta prenda no tiene variantes registradas.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>

    <!-- Movimientos Recientes de Inventario -->
    @if($movimientosRecientes->isNotEmpty())
        <div class="card-boutique overflow-hidden mb-4">
            <div class="p-3 border-bottom" style="border-color: var(--color-border) !important;">
                <h5 class="font-serif fw-bold m-0" style="color: var(--color-text-dark);">Últimos Movimientos de Inventario</h5>
            </div>
            <div class="table-responsive">
                <table class="table table-sm table-hover align-middle mb-0">
                    <thead>
                        <tr>
                            <th>Fecha</th>
                            <th>Variante</th>
                            <th>Tipo</th>
                            <th class="text-center">Cantidad</th>
                            <th class="text-center">Stock Resultante</th>
                            <th>Motivo</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($movimientosRecientes as $mov)
                            <tr>
                                <td class="small text-muted">{{ $mov->fecha ? $mov->fecha->format('d/m/Y H:i') : '—' }}</td>
                                <td class="small">
                                    {{ $mov->variante_info->talla ?? '' }} &bull; {{ $mov->variante_info->color ?? '' }}
                                </td>
                                <td><span class="badge bg-light text-dark border">{{ ucfirst(str_replace('_', ' ', $mov->tipo)) }}</span></td>
                                <td class="text-center fw-semibold">{{ $mov->cantidad }}</td>
                                <td class="text-center fw-bold" style="color: var(--color-primary);">{{ $mov->stock_posterior }}</td>
                                <td class="small text-muted">{{ $mov->motivo ?? '—' }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        </div>
    @endif
</div>
@endsection
