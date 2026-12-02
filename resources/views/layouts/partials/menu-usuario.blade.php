{{-- Pie del menú lateral: tarjeta del usuario autenticado y acciones de sesión --}}
@php
    $usuarioActual = Auth::user();
    $nombreCompleto = trim(($usuarioActual->nombre ?? 'Usuario') . ' ' . ($usuarioActual->apellido ?? ''));
    $inicialUsuario = mb_strtoupper(mb_substr($usuarioActual->nombre ?? 'U', 0, 1));
    $rolUsuario = ucfirst($usuarioActual->rol ?? 'Usuario');
@endphp

<div class="sidebar-user-footer">
    <div class="d-flex align-items-center gap-2 mb-2 sidebar-user-info">
        <div class="sidebar-user-avatar" title="{{ $nombreCompleto }} ({{ $rolUsuario }})">
            {{ $inicialUsuario }}
        </div>
        <div class="sidebar-user-meta text-truncate">
            <div class="fw-bold sidebar-user-name text-truncate" title="{{ $nombreCompleto }}">
                {{ $nombreCompleto }}
            </div>
            <span class="badge-role-gold">
                {{ $rolUsuario }}
            </span>
        </div>
    </div>

    <div class="sidebar-user-actions">
        {{-- Acción: Cambiar de cuenta --}}
        <form method="POST" action="{{ route('logout') }}" class="sidebar-user-action-form m-0">
            @csrf
            <input type="hidden" name="cambiar_cuenta" value="1">
            <button type="submit" class="btn btn-sidebar-logout btn-sidebar-switch w-100" title="Cambiar de cuenta" aria-label="Cambiar de cuenta">
                <i class="bi bi-arrow-repeat"></i>
                <span>Cambiar de cuenta</span>
            </button>
        </form>

        {{-- Acción: Cerrar sesión --}}
        <form method="POST" action="{{ route('logout') }}" class="sidebar-user-action-form m-0">
            @csrf
            <button type="submit" class="btn btn-sidebar-logout w-100" title="Cerrar sesión" aria-label="Cerrar sesión">
                <i class="bi bi-box-arrow-right"></i>
                <span>Cerrar sesión</span>
            </button>
        </form>
    </div>
</div>
