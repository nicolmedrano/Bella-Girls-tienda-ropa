import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, {
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => getStoredUser());
  const [cargando, setCargando] = useState(Boolean(getStoredToken()));

  const verificarSesion = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setCargando(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUsuario(data.usuario);
      setStoredSession(token, data.usuario);
    } catch {
      clearStoredSession();
      setUsuario(null);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    verificarSesion();
  }, [verificarSesion]);

  const login = async (credenciales) => {
    const { data } = await api.post('/auth/login', credenciales);
    setStoredSession(data.token, data.usuario);
    setUsuario(data.usuario);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Si el token ya expiró en servidor, limpiamos sesión local de todas formas
    } finally {
      clearStoredSession();
      setUsuario(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        usuario,
        cargando,
        estaAutenticado: Boolean(usuario && getStoredToken()),
        esAdmin: Boolean(usuario?.es_admin || usuario?.rol === 'administrador'),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return ctx;
}
