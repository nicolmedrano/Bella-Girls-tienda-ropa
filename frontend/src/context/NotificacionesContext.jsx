import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';

const NotificacionesContext = createContext(null);

function storageKey(userId) {
  return `bg_notif_leidas_${userId || 'anon'}`;
}

function leerIdsGuardados(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function NotificacionesProvider({ children }) {
  const { estaAutenticado, usuario } = useAuth();
  const [notificaciones, setNotificaciones] = useState([]);
  const [resumen, setResumen] = useState({
    total: 0,
    agotados: 0,
    stockBajo: 0,
    ventasHoy: 0,
    cumpleanos: 0,
    compras: 0,
  });
  const [cargando, setCargando] = useState(false);
  const [leidasIds, setLeidasIds] = useState([]);

  useEffect(() => {
    if (estaAutenticado && usuario?.id_usuario) {
      setLeidasIds(leerIdsGuardados(usuario.id_usuario));
    } else {
      setLeidasIds([]);
      setNotificaciones([]);
    }
  }, [estaAutenticado, usuario?.id_usuario]);

  const cargarNotificaciones = useCallback(async () => {
    if (!estaAutenticado) return;
    setCargando(true);
    try {
      const res = await api.get('/notificaciones');
      setNotificaciones(res.data.notificaciones || []);
      if (res.data.resumen) {
        setResumen(res.data.resumen);
      }
    } catch {
      // Silencioso para no interrumpir la navegación si falla un refresh en segundo plano
    } finally {
      setCargando(false);
    }
  }, [estaAutenticado]);

  useEffect(() => {
    if (!estaAutenticado) return;
    cargarNotificaciones();
    const timer = setInterval(cargarNotificaciones, 60000);
    return () => clearInterval(timer);
  }, [estaAutenticado, cargarNotificaciones]);

  const leidasSet = useMemo(() => new Set(leidasIds), [leidasIds]);

  const guardarLeidas = useCallback(
    (lista) => {
      const unicos = Array.from(new Set(lista)).slice(-300);
      setLeidasIds(unicos);
      if (usuario?.id_usuario) {
        localStorage.setItem(storageKey(usuario.id_usuario), JSON.stringify(unicos));
      }
    },
    [usuario?.id_usuario]
  );

  const marcarComoLeida = useCallback(
    (id) => {
      if (!leidasSet.has(id)) {
        guardarLeidas([...leidasIds, id]);
      }
    },
    [leidasIds, leidasSet, guardarLeidas]
  );

  const marcarTodasLeidas = useCallback(() => {
    guardarLeidas([...leidasIds, ...notificaciones.map((n) => n.id)]);
  }, [leidasIds, notificaciones, guardarLeidas]);

  const marcarTodasNoLeidas = useCallback(() => {
    guardarLeidas([]);
  }, [guardarLeidas]);

  const notificacionesConEstado = useMemo(
    () =>
      notificaciones.map((n) => ({
        ...n,
        leida: leidasSet.has(n.id),
      })),
    [notificaciones, leidasSet]
  );

  const noLeidasCount = useMemo(
    () => notificacionesConEstado.filter((n) => !n.leida).length,
    [notificacionesConEstado]
  );

  return (
    <NotificacionesContext.Provider
      value={{
        notificaciones: notificacionesConEstado,
        resumen,
        cargando,
        noLeidasCount,
        cargarNotificaciones,
        marcarComoLeida,
        marcarTodasLeidas,
        marcarTodasNoLeidas,
      }}
    >
      {children}
    </NotificacionesContext.Provider>
  );
}

export function useNotificaciones() {
  const ctx = useContext(NotificacionesContext);
  if (!ctx) {
    throw new Error('useNotificaciones debe usarse dentro de NotificacionesProvider');
  }
  return ctx;
}
