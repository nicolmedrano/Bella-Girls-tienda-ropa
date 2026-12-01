@extends('layouts.app')

@section('title', 'Gestión de Categorías')

@push('styles')
<style>
    .sortable-th-link {
        color: #FFFFFF !important;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        transition: opacity 0.2s ease;
    }

    .sortable-th-link:hover {
        color: var(--color-peach, #FED7B8) !important;
        opacity: 0.95;
    }

    .desc-counter {
        font-size: 0.76rem;
        font-weight: 600;
        color: var(--muted, #8A606E);
    }

    .desc-counter.near-limit {
        color: var(--color-warning, #B87333);
    }

    .desc-counter.at-limit {
        color: var(--color-danger, #C0392B);
    }

    .bella-toast {
        border-radius: 14px;
        border: 1px solid var(--color-border, #F4D3C6);
        box-shadow: 0 10px 30px rgba(74, 31, 42, 0.18);
        min-width: 310px;
        max-width: 420px;
        overflow: hidden;
        background: var(--color-surface, #FFFFFF);
        color: var(--color-text, #4A1F2A);
    }

    .bella-toast.toast-success {
        border-left: 5px solid var(--color-success, #2E7D52);
    }

    .bella-toast.toast-error {
        border-left: 5px solid var(--color-danger, #C0392B);
    }
</style>
@endpush

@section('content')
@php
    $sortActual = $sort ?? request('sort', 'nombre');
    $dirActual = $dir ?? (strtolower((string) request('dir', 'asc')) === 'desc' ? 'desc' : 'asc');
    $siguienteDirNombre = ($sortActual === 'nombre' && $dirActual === 'asc') ? 'desc' : 'asc';
    $siguienteDirProductos = ($sortActual === 'productos' && $dirActual === 'asc') ? 'desc' : 'asc';
@endphp

<div class="container-fluid p-0">
    <!-- Encabezado del Módulo -->
    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-3">
        <div>
            <h2 class="font-serif fw-bold mb-1" style="color: var(--color-text-dark);">Gestión de Categorías</h2>
            <p class="text-muted m-0">Administre las clasificaciones para prendas de vestir, accesorios, carteras y bisutería.</p>
        </div>
        <div class="d-flex gap-2">
            <button type="button" class="btn btn-boutique-rose" data-bs-toggle="modal" data-bs-target="#modalCrearCategoria">
                <i class="bi bi-plus-lg me-1"></i> Nueva Categoría
            </button>
        </div>
    </div>

    <!-- Barra de Filtros y Búsqueda -->
    <div class="card-boutique p-3 mb-4">
        <form action="{{ route('categorias.index') }}" method="GET" class="row g-2 align-items-center">
            @if(request()->filled('sort'))
                <input type="hidden" name="sort" value="{{ $sortActual }}">
                <input type="hidden" name="dir" value="{{ $dirActual }}">
            @endif
            <div class="col-12 col-md-6">
                <div class="input-group">
                    <span class="input-group-text border-end-0"><i class="bi bi-search"></i></span>
                    <input type="text" name="buscar" class="form-control border-start-0" placeholder="Buscar por nombre o descripción..." value="{{ request('buscar') }}">
                </div>
            </div>
            <div class="col-12 col-md-3">
                <select name="estado" class="form-select" onchange="this.form.submit()">
                    <option value="">Todos los Estados</option>
                    <option value="1" {{ request('estado') === '1' ? 'selected' : '' }}>Solo Activas</option>
                    <option value="0" {{ request('estado') === '0' ? 'selected' : '' }}>Solo Inactivas</option>
                </select>
            </div>
            <div class="col-12 col-md-3 d-flex gap-2">
                <button type="submit" class="btn btn-boutique w-100">
                    <i class="bi bi-funnel me-1"></i> Filtrar
                </button>
                @if(request()->hasAny(['buscar', 'estado', 'sort']))
                    <a href="{{ route('categorias.index') }}" class="btn btn-outline-secondary" title="Limpiar filtros">
                        <i class="bi bi-x-lg"></i>
                    </a>
                @endif
            </div>
        </form>
    </div>

    <!-- Tabla de Categorías -->
    <div class="card-boutique overflow-hidden mb-4">
        <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
                <thead>
                    <tr>
                        <th style="width: 65px;" class="text-center">#</th>
                        <th>
                            <a href="{{ request()->fullUrlWithQuery(['sort' => 'nombre', 'dir' => $siguienteDirNombre, 'page' => 1]) }}"
                               class="sortable-th-link"
                               title="Ordenar por nombre">
                                <span>Nombre y Descripción</span>
                                @if($sortActual === 'nombre')
                                    <i class="bi {{ $dirActual === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down' }}"></i>
                                @else
                                    <i class="bi bi-arrow-down-up opacity-50"></i>
                                @endif
                            </a>
                        </th>
                        <th style="width: 160px;" class="text-center">
                            <a href="{{ request()->fullUrlWithQuery(['sort' => 'productos', 'dir' => $siguienteDirProductos, 'page' => 1]) }}"
                               class="sortable-th-link justify-content-center"
                               title="Ordenar por cantidad de productos">
                                <span>Productos</span>
                                @if($sortActual === 'productos')
                                    <i class="bi {{ $dirActual === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down' }}"></i>
                                @else
                                    <i class="bi bi-arrow-down-up opacity-50"></i>
                                @endif
                            </a>
                        </th>
                        <th style="width: 135px;" class="text-center">Estado</th>
                        <th style="width: 160px;" class="text-center">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($categorias as $cat)
                        <tr>
                            <td class="text-center text-muted fw-semibold">
                                {{ ($categorias->firstItem() ?? 1) + $loop->index }}
                            </td>
                            <td>
                                <div class="fw-bold" style="color: var(--color-text-dark); font-size: 0.95rem;">
                                    {{ $cat->nombre }}
                                </div>
                                @if($cat->descripcion)
                                    <div class="text-muted small text-truncate" style="max-width: 620px;" title="{{ $cat->descripcion }}">
                                        {{ $cat->descripcion }}
                                    </div>
                                @else
                                    <small class="text-muted fst-italic">Sin descripción</small>
                                @endif
                            </td>
                            <td class="text-center">
                                <span class="badge {{ $cat->productos_count > 0 ? 'bg-light text-dark border' : 'text-muted' }}">
                                    <i class="bi bi-tag me-1"></i> {{ $cat->productos_count }} {{ Str::plural('producto', $cat->productos_count) }}
                                </span>
                            </td>
                            <td class="text-center">
                                @if($cat->estado)
                                    <span class="badge bg-success">
                                        <i class="bi bi-check-circle-fill me-1"></i> Activa
                                    </span>
                                @else
                                    <span class="badge bg-secondary">
                                        <i class="bi bi-dash-circle me-1"></i> Inactiva
                                    </span>
                                @endif
                            </td>
                            <td class="text-center">
                                <div class="d-inline-flex gap-1 align-items-center">
                                    <!-- Botón Editar (Modal) -->
                                    <button type="button"
                                            class="btn btn-sm btn-outline-secondary"
                                            title="Editar categoría"
                                            onclick="abrirModalEditar({{ json_encode($cat) }})">
                                        <i class="bi bi-pencil-square"></i>
                                    </button>

                                    <!-- Botón Toggle Estado -->
                                    <form action="{{ route('categorias.toggle', $cat->id_categoria) }}"
                                          method="POST"
                                          class="d-inline m-0"
                                          id="formToggle{{ $cat->id_categoria }}"
                                          onsubmit="return manejarToggleEstado(event, {{ $cat->id_categoria }}, {{ $cat->estado ? 'true' : 'false' }}, {{ (int) $cat->productos_count }});">
                                        @csrf
                                        @method('PATCH')
                                        <button type="submit"
                                                class="btn btn-sm {{ $cat->estado ? 'btn-outline-warning' : 'btn-outline-success' }}"
                                                title="{{ $cat->estado ? 'Desactivar categoría' : 'Activar categoría' }}">
                                            <i class="bi {{ $cat->estado ? 'bi-eye-slash' : 'bi-eye' }}"></i>
                                        </button>
                                    </form>

                                    <!-- Botón Eliminar Físicamente -->
                                    @if($cat->productos_count > 0)
                                        <span class="d-inline-block"
                                              tabindex="0"
                                              data-bs-toggle="tooltip"
                                              data-bs-placement="top"
                                              title="No se puede eliminar: tiene productos asociados">
                                            <button type="button"
                                                    class="btn btn-sm btn-outline-secondary opacity-50"
                                                    disabled
                                                    aria-disabled="true"
                                                    style="pointer-events: none;">
                                                <i class="bi bi-trash text-muted"></i>
                                            </button>
                                        </span>
                                    @else
                                        <form action="{{ route('categorias.destroy', $cat->id_categoria) }}"
                                              method="POST"
                                              class="d-inline m-0"
                                              onsubmit="return confirm('¿Está seguro de eliminar definitivamente la categoría \'{{ addslashes($cat->nombre) }}\'? Esta acción no se puede deshacer.');">
                                            @csrf
                                            @method('DELETE')
                                            <button type="submit" class="btn btn-sm btn-outline-danger" title="Eliminar categoría">
                                                <i class="bi bi-trash"></i>
                                            </button>
                                        </form>
                                    @endif
                                </div>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="5" class="text-center py-5 text-muted">
                                <div class="mb-2">
                                    <i class="bi bi-tags display-5 text-muted opacity-50"></i>
                                </div>
                                <div class="fw-semibold">No se encontraron categorías registradas</div>
                                <small>Haga clic en "+ Nueva Categoría" para crear la primera o ajuste los filtros de búsqueda.</small>
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        @if($categorias->hasPages())
            <div class="p-3 border-top d-flex justify-content-between align-items-center">
                <span class="text-muted small">
                    Mostrando {{ $categorias->firstItem() ?? 0 }} a {{ $categorias->lastItem() ?? 0 }} de {{ $categorias->total() }} categorías
                </span>
                <div>
                    {{ $categorias->links() }}
                </div>
            </div>
        @endif
    </div>
</div>

<!-- =========================================================================
     MODAL: CREAR CATEGORÍA
     ========================================================================= -->
<div class="modal fade" id="modalCrearCategoria" tabindex="-1" aria-labelledby="modalCrearCategoriaLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title font-serif fw-bold" id="modalCrearCategoriaLabel">
                    <i class="bi bi-tag-fill me-2" style="color: var(--fucsia-oscuro);"></i> Nueva Categoría
                </h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <form action="{{ route('categorias.store') }}" method="POST" id="formCrearCategoria" novalidate>
                @csrf
                <div class="modal-body p-4">
                    <div class="mb-3">
                        <label for="crearNombre" class="form-label fw-semibold small">Nombre de la Categoría <span class="text-danger">*</span></label>
                        <input type="text"
                               name="nombre"
                               id="crearNombre"
                               class="form-control"
                               placeholder="ej. Carteras, Vestidos, Bisutería..."
                               required
                               maxlength="100">
                        <div class="invalid-feedback" id="crearNombreError">
                            El nombre de la categoría es obligatorio.
                        </div>
                    </div>

                    <div class="mb-3">
                        <label for="crearDescripcion" class="form-label fw-semibold small">Descripción (Opcional)</label>
                        <textarea name="descripcion"
                                  id="crearDescripcion"
                                  rows="3"
                                  class="form-control"
                                  placeholder="Detalle o características de los artículos pertenecientes a este grupo..."
                                  maxlength="500"></textarea>
                        <div class="d-flex justify-content-between align-items-center mt-1">
                            <small class="text-muted" style="font-size: 0.74rem;">Límite máximo: 500 caracteres</small>
                            <small id="crearDescContador" class="desc-counter">0 / 500</small>
                        </div>
                    </div>

                    <!-- Switch: ¿Aplica tallas de ropa? -->
                    <div class="p-3 rounded" style="background-color: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                        <div class="form-check form-switch m-0">
                            <input class="form-check-input"
                                   type="checkbox"
                                   role="switch"
                                   name="usa_talla"
                                   value="1"
                                   id="crearUsaTalla"
                                   checked>
                            <label class="form-check-label fw-semibold" for="crearUsaTalla" style="color: var(--color-text-dark);">
                                ¿Aplica tallas de ropa (XS, S, M, L, XL)?
                            </label>
                        </div>
                        <small class="text-muted d-block mt-1" style="font-size: 0.78rem;">
                            Mantenga activo para prendas de vestir. Desmárquelo para productos como <strong>carteras, bolsos, bisutería o accesorios</strong> que manejan talla única.
                        </small>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-light border" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-boutique-rose px-4 fw-bold">
                        <i class="bi bi-check2 me-1"></i> Guardar Categoría
                    </button>
                </div>
            </form>
        </div>
    </div>
</div>

<!-- =========================================================================
     MODAL: EDITAR CATEGORÍA
     ========================================================================= -->
<div class="modal fade" id="modalEditarCategoria" tabindex="-1" aria-labelledby="modalEditarCategoriaLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title font-serif fw-bold" id="modalEditarCategoriaLabel">
                    <i class="bi bi-pencil-square me-2" style="color: var(--fucsia-oscuro);"></i> Editar Categoría
                </h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <form id="formEditarCategoria" method="POST" novalidate>
                @csrf
                @method('PUT')
                <div class="modal-body p-4">
                    <div class="mb-3">
                        <label for="editarNombre" class="form-label fw-semibold small">Nombre de la Categoría <span class="text-danger">*</span></label>
                        <input type="text"
                               name="nombre"
                               id="editarNombre"
                               class="form-control"
                               required
                               maxlength="100">
                        <div class="invalid-feedback" id="editarNombreError">
                            El nombre de la categoría es obligatorio.
                        </div>
                    </div>

                    <div class="mb-3">
                        <label for="editarDescripcion" class="form-label fw-semibold small">Descripción (Opcional)</label>
                        <textarea name="descripcion"
                                  id="editarDescripcion"
                                  rows="3"
                                  class="form-control"
                                  maxlength="500"></textarea>
                        <div class="d-flex justify-content-between align-items-center mt-1">
                            <small class="text-muted" style="font-size: 0.74rem;">Límite máximo: 500 caracteres</small>
                            <small id="editarDescContador" class="desc-counter">0 / 500</small>
                        </div>
                    </div>

                    <!-- Switch: ¿Aplica tallas de ropa? -->
                    <div class="p-3 rounded mb-3" style="background-color: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                        <div class="form-check form-switch m-0">
                            <input class="form-check-input"
                                   type="checkbox"
                                   role="switch"
                                   name="usa_talla"
                                   value="1"
                                   id="editarUsaTalla">
                            <label class="form-check-label fw-semibold" for="editarUsaTalla" style="color: var(--color-text-dark);">
                                ¿Aplica tallas de ropa (XS, S, M, L, XL)?
                            </label>
                        </div>
                        <small class="text-muted d-block mt-1" style="font-size: 0.78rem;">
                            Desactivar si corresponde a carteras, accesorios o bisutería de talla única.
                        </small>
                    </div>

                    <!-- Switch: Estado Activo -->
                    <div class="p-3 rounded" style="background-color: var(--color-bg-subtle); border: 1px solid var(--color-border);">
                        <div class="form-check form-switch m-0">
                            <input class="form-check-input"
                                   type="checkbox"
                                   role="switch"
                                   name="estado"
                                   value="1"
                                   id="editarEstado">
                            <label class="form-check-label fw-semibold" for="editarEstado" style="color: var(--color-text-dark);">
                                Categoría activa en catálogo
                            </label>
                        </div>
                        <small class="text-muted d-block mt-1" style="font-size: 0.78rem;">
                            Las categorías inactivas no se muestran al registrar nuevos productos.
                        </small>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-light border" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-boutique-rose px-4 fw-bold">
                        <i class="bi bi-check2 me-1"></i> Guardar Cambios
                    </button>
                </div>
            </form>
        </div>
    </div>
</div>

<!-- =========================================================================
     MODAL: CONFIRMAR DESACTIVACIÓN CON PRODUCTOS ASOCIADOS
     ========================================================================= -->
<div class="modal fade" id="modalConfirmarDesactivar" tabindex="-1" aria-labelledby="modalConfirmarDesactivarLabel" aria-hidden="true" style="z-index: 1065;">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title font-serif fw-bold" id="modalConfirmarDesactivarLabel">
                    <i class="bi bi-exclamation-triangle-fill me-2" style="color: var(--color-warning, #B87333);"></i> Confirmar desactivación
                </h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body p-4">
                <p id="textoConfirmarDesactivar" class="mb-0" style="color: var(--color-text, #4A1F2A); line-height: 1.55;"></p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-light border" data-bs-dismiss="modal">Cancelar</button>
                <button type="button" class="btn btn-boutique-rose px-4 fw-bold" id="btnConfirmarDesactivar">
                    <i class="bi bi-eye-slash me-1"></i> Sí, desactivar
                </button>
            </div>
        </div>
    </div>
</div>

<!-- =========================================================================
     TOAST DE NOTIFICACIONES
     ========================================================================= -->
<div class="toast-container position-fixed top-0 end-0 p-3" style="z-index: 1090;">
    <div id="categoriaToast" class="toast bella-toast border-0" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="d-flex align-items-center justify-content-between p-3 gap-2">
            <div class="d-flex align-items-center gap-2">
                <i id="categoriaToastIcon" class="bi bi-check-circle-fill fs-5"></i>
                <div>
                    <div id="categoriaToastTitulo" class="fw-bold small"></div>
                    <div id="categoriaToastMensaje" class="small"></div>
                </div>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Cerrar"></button>
        </div>
    </div>
</div>
@endsection

@push('scripts')
<script>
    const CATEGORIAS_EXISTENTES = @json($nombresExistentes ?? []);
    const MAX_DESC_CHARS = 500;

    let editandoId = null;
    let editandoEstadoOriginal = true;
    let editandoProductosCount = 0;

    let estadoInicialCrear = null;
    let estadoInicialEditar = null;
    let omitirConfirmacionCrear = false;
    let omitirConfirmacionEditar = false;
    let accionDesactivarPendiente = null;

    function normalizarTexto(texto) {
        return (texto || '').trim().toLowerCase();
    }

    function actualizarContador(textareaId, contadorId) {
        const textarea = document.getElementById(textareaId);
        const contador = document.getElementById(contadorId);
        if (!textarea || !contador) return;

        const largo = textarea.value.length;
        contador.textContent = `${largo} / ${MAX_DESC_CHARS}`;
        contador.classList.remove('near-limit', 'at-limit');
        if (largo >= MAX_DESC_CHARS) {
            contador.classList.add('at-limit');
        } else if (largo >= 450) {
            contador.classList.add('near-limit');
        }
    }

    function validarNombreUnico(inputId, errorId, excluirId = null) {
        const input = document.getElementById(inputId);
        const errorEl = document.getElementById(errorId);
        if (!input || !errorEl) return true;

        const limpio = normalizarTexto(input.value);
        if (!limpio) {
            input.classList.add('is-invalid');
            errorEl.textContent = 'El nombre de la categoría es obligatorio.';
            return false;
        }

        const duplicado = CATEGORIAS_EXISTENTES.some(item => {
            if (excluirId !== null && Number(item.id_categoria) === Number(excluirId)) {
                return false;
            }
            return normalizarTexto(item.nombre) === limpio;
        });

        if (duplicado) {
            input.classList.add('is-invalid');
            errorEl.textContent = 'Ya existe una categoría registrada con ese nombre.';
            return false;
        }

        input.classList.remove('is-invalid');
        return true;
    }

    function obtenerEstadoCrear() {
        return JSON.stringify({
            nombre: document.getElementById('crearNombre').value,
            descripcion: document.getElementById('crearDescripcion').value,
            usa_talla: document.getElementById('crearUsaTalla').checked
        });
    }

    function obtenerEstadoEditar() {
        return JSON.stringify({
            nombre: document.getElementById('editarNombre').value,
            descripcion: document.getElementById('editarDescripcion').value,
            usa_talla: document.getElementById('editarUsaTalla').checked,
            estado: document.getElementById('editarEstado').checked
        });
    }

    function mostrarToastCategoria(mensaje, tipo = 'success') {
        const toastEl = document.getElementById('categoriaToast');
        const iconEl = document.getElementById('categoriaToastIcon');
        const tituloEl = document.getElementById('categoriaToastTitulo');
        const msgEl = document.getElementById('categoriaToastMensaje');
        if (!toastEl) return;

        toastEl.classList.remove('toast-success', 'toast-error');
        if (tipo === 'error') {
            toastEl.classList.add('toast-error');
            iconEl.className = 'bi bi-exclamation-triangle-fill fs-5';
            iconEl.style.color = 'var(--color-danger, #C0392B)';
            tituloEl.textContent = 'Atención';
        } else {
            toastEl.classList.add('toast-success');
            iconEl.className = 'bi bi-check-circle-fill fs-5';
            iconEl.style.color = 'var(--color-success, #2E7D52)';
            tituloEl.textContent = 'Operación exitosa';
        }

        msgEl.textContent = mensaje;
        const toast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 4500 });
        toast.show();
    }

    function abrirConfirmacionDesactivar(cantProductos, callbackConfirmar) {
        const textoEl = document.getElementById('textoConfirmarDesactivar');
        const palabra = Number(cantProductos) === 1 ? 'producto' : 'productos';
        textoEl.textContent = `Esta categoría tiene ${cantProductos} ${palabra}. Seguirán existiendo, pero no se podrá elegir al registrar productos nuevos.`;

        accionDesactivarPendiente = callbackConfirmar;
        const modalConfirmar = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConfirmarDesactivar'));
        modalConfirmar.show();
    }

    function manejarToggleEstado(event, idCategoria, estaActiva, cantProductos) {
        if (estaActiva && Number(cantProductos) > 0) {
            event.preventDefault();
            abrirConfirmacionDesactivar(cantProductos, function() {
                document.getElementById(`formToggle${idCategoria}`).submit();
            });
            return false;
        }
        return true;
    }

    function abrirModalEditar(categoria) {
        const form = document.getElementById('formEditarCategoria');
        form.action = `/categorias/${categoria.id_categoria}`;

        editandoId = categoria.id_categoria;
        editandoEstadoOriginal = !!categoria.estado;
        editandoProductosCount = Number(categoria.productos_count || 0);

        const inputNombre = document.getElementById('editarNombre');
        const inputDesc = document.getElementById('editarDescripcion');

        inputNombre.value = categoria.nombre || '';
        inputNombre.classList.remove('is-invalid');
        inputDesc.value = categoria.descripcion || '';
        document.getElementById('editarUsaTalla').checked = !!categoria.usa_talla;
        document.getElementById('editarEstado').checked = !!categoria.estado;

        actualizarContador('editarDescripcion', 'editarDescContador');
        omitirConfirmacionEditar = false;
        estadoInicialEditar = obtenerEstadoEditar();

        const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEditarCategoria'));
        modal.show();
    }

    document.addEventListener('DOMContentLoaded', function() {
        // Inicializar tooltips de Bootstrap
        document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(el => {
            new bootstrap.Tooltip(el);
        });

        // Eventos del modal Crear
        const modalCrearEl = document.getElementById('modalCrearCategoria');
        const formCrear = document.getElementById('formCrearCategoria');
        const crearNombre = document.getElementById('crearNombre');
        const crearDesc = document.getElementById('crearDescripcion');

        modalCrearEl.addEventListener('show.bs.modal', function() {
            formCrear.reset();
            crearNombre.classList.remove('is-invalid');
            document.getElementById('crearUsaTalla').checked = true;
            actualizarContador('crearDescripcion', 'crearDescContador');
            omitirConfirmacionCrear = false;
            estadoInicialCrear = obtenerEstadoCrear();
        });

        modalCrearEl.addEventListener('hide.bs.modal', function(e) {
            if (!omitirConfirmacionCrear && estadoInicialCrear !== null && obtenerEstadoCrear() !== estadoInicialCrear) {
                e.preventDefault();
                if (confirm('Tienes cambios sin guardar. ¿Deseas cerrar y descartar los cambios?')) {
                    omitirConfirmacionCrear = true;
                    bootstrap.Modal.getInstance(modalCrearEl).hide();
                }
            }
        });

        crearNombre.addEventListener('input', () => validarNombreUnico('crearNombre', 'crearNombreError'));
        crearDesc.addEventListener('input', () => actualizarContador('crearDescripcion', 'crearDescContador'));

        formCrear.addEventListener('submit', function(e) {
            crearNombre.value = crearNombre.value.trim();
            if (!validarNombreUnico('crearNombre', 'crearNombreError')) {
                e.preventDefault();
                crearNombre.focus();
                return;
            }
            omitirConfirmacionCrear = true;
        });

        // Eventos del modal Editar
        const modalEditarEl = document.getElementById('modalEditarCategoria');
        const formEditar = document.getElementById('formEditarCategoria');
        const editarNombre = document.getElementById('editarNombre');
        const editarDesc = document.getElementById('editarDescripcion');

        modalEditarEl.addEventListener('hide.bs.modal', function(e) {
            if (!omitirConfirmacionEditar && estadoInicialEditar !== null && obtenerEstadoEditar() !== estadoInicialEditar) {
                e.preventDefault();
                if (confirm('Tienes cambios sin guardar. ¿Deseas cerrar y descartar los cambios?')) {
                    omitirConfirmacionEditar = true;
                    bootstrap.Modal.getInstance(modalEditarEl).hide();
                }
            }
        });

        editarNombre.addEventListener('input', () => validarNombreUnico('editarNombre', 'editarNombreError', editandoId));
        editarDesc.addEventListener('input', () => actualizarContador('editarDescripcion', 'editarDescContador'));

        formEditar.addEventListener('submit', function(e) {
            editarNombre.value = editarNombre.value.trim();
            if (!validarNombreUnico('editarNombre', 'editarNombreError', editandoId)) {
                e.preventDefault();
                editarNombre.focus();
                return;
            }

            const estaActivoAhora = document.getElementById('editarEstado').checked;
            if (editandoEstadoOriginal && !estaActivoAhora && editandoProductosCount > 0 && !omitirConfirmacionEditar) {
                e.preventDefault();
                abrirConfirmacionDesactivar(editandoProductosCount, function() {
                    omitirConfirmacionEditar = true;
                    formEditar.submit();
                });
                return;
            }

            omitirConfirmacionEditar = true;
        });

        // Botón confirmar del modal de desactivación
        document.getElementById('btnConfirmarDesactivar').addEventListener('click', function() {
            const modalConfirmar = bootstrap.Modal.getInstance(document.getElementById('modalConfirmarDesactivar'));
            if (modalConfirmar) modalConfirmar.hide();
            if (typeof accionDesactivarPendiente === 'function') {
                const fn = accionDesactivarPendiente;
                accionDesactivarPendiente = null;
                fn();
            }
        });

        // Mostrar Toast automático ante respuesta del servidor
        @if(session('success'))
            mostrarToastCategoria(@json(session('success')), 'success');
        @elseif(session('error'))
            mostrarToastCategoria(@json(session('error')), 'error');
        @elseif(isset($errors) && $errors->any())
            mostrarToastCategoria(@json($errors->first()), 'error');
        @endif
    });
</script>
@endpush
