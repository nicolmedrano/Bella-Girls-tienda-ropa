import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const mensajeInfo = location.state?.info || '';

  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const autocompletar = (usr, pwd) => {
    setUsuario(usr);
    setPassword(pwd);
    setError('');
  };

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);

    try {
      await login({ usuario, password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.errors?.usuario?.[0] ||
        'No se pudo iniciar sesión. Verifique sus credenciales.';
      setError(msg);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-grad-base flex items-center justify-center p-4 relative overflow-hidden">
      {/* Formas orgánicas decorativas */}
      <div className="pointer-events-none absolute -top-16 -left-20 w-96 h-96 rounded-full bg-roseSoft/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-[420px] h-[420px] rounded-full bg-peach/60 blur-3xl" />

      {/* Tarjeta Glassmorphism */}
      <div className="relative z-10 w-full max-w-md rounded-[30px] bg-white/80 backdrop-blur-xl border border-white/90 shadow-2xl p-8 sm:p-9 text-center">
        <div className="flex flex-col items-center">
          <img
            src="/images/logo-bella-girls.png"
            alt="Bella Girls Logo"
            className="w-20 h-20 rounded-full object-contain bg-white p-1 border-2 border-peach shadow-md"
          />
          <h1 className="font-serif text-3xl font-bold text-wine mt-3">Iniciar sesión</h1>
          <p className="text-sm text-muted mt-1 mb-6">
            Bella Girls &bull; Panel de Gestión Boutique
          </p>
        </div>

        {mensajeInfo && !error && (
          <div className="mb-4 rounded-xl bg-peach/30 border border-peach text-wine px-4 py-2.5 text-sm text-left font-medium">
            {mensajeInfo}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-danger-bg border border-danger/30 text-danger px-4 py-2.5 text-sm text-left font-medium">
            {error}
          </div>
        )}

        <form onSubmit={manejarSubmit} className="space-y-5 text-left">
          <div>
            <label htmlFor="usuario" className="block text-xs font-bold uppercase tracking-wider text-wine mb-1">
              Usuario
            </label>
            <div className="relative flex items-center">
              <User size={18} className="absolute left-0.5 text-primary pointer-events-none" />
              <input
                id="usuario"
                type="text"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="ej. admin o vendedor"
                required
                autoFocus
                className="w-full bg-transparent border-0 border-b-2 border-roseSoft py-2.5 pl-7 pr-3 text-wine font-medium focus:outline-none focus:border-primary transition"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-wine mb-1">
              Contraseña
            </label>
            <div className="relative flex items-center">
              <Lock size={18} className="absolute left-0.5 text-primary pointer-events-none" />
              <input
                id="password"
                type={verPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-transparent border-0 border-b-2 border-roseSoft py-2.5 pl-7 pr-8 text-wine font-medium focus:outline-none focus:border-primary transition"
              />
              <button
                type="button"
                onClick={() => setVerPassword((v) => !v)}
                className="absolute right-0.5 text-roseSoft hover:text-primary transition"
                aria-label="Mostrar u ocultar contraseña"
              >
                {verPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="btn-boutique w-full py-3 text-base mt-2"
          >
            {cargando ? (
              <span>Ingresando...</span>
            ) : (
              <>
                <span>Ingresar al Sistema</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="flex items-center my-6 text-[11px] font-bold uppercase tracking-widest text-muted">
          <span className="flex-1 h-px bg-roseSoft/50" />
          <span className="px-3">Acceso rápido</span>
          <span className="flex-1 h-px bg-roseSoft/50" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => autocompletar('admin', 'admin123')}
            className="rounded-full bg-white/70 border border-roseSoft py-2 px-3 text-xs font-semibold text-wine hover:border-primary hover:bg-white transition"
          >
            👑 Admin
          </button>
          <button
            type="button"
            onClick={() => autocompletar('vendedor', 'vendedor123')}
            className="rounded-full bg-white/70 border border-roseSoft py-2 px-3 text-xs font-semibold text-wine hover:border-primary hover:bg-white transition"
          >
            🛍️ Ventas
          </button>
        </div>
      </div>
    </div>
  );
}
