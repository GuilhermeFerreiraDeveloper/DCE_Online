import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/auth'

interface ProtectedRouteProps {
  niveis?: number[]
  /** Exige a permissão extra de recrutador (ou Nível 1 — Comando). */
  exigirRecrutador?: boolean
  /** Exige a permissão extra do módulo de Inteligência (ou Nível 1 — Comando). */
  exigirInteligencia?: boolean
}

export function ProtectedRoute({ niveis, exigirRecrutador, exigirInteligencia }: ProtectedRouteProps) {
  const { oficial } = useAuthStore()
  const location = useLocation()

  if (!oficial) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (niveis && !niveis.includes(oficial.nivelAcesso)) {
    return <Navigate to="/painel" replace />
  }

  if (exigirRecrutador && !(oficial.nivelAcesso === 1 || oficial.recrutador === true)) {
    return <Navigate to="/painel" replace />
  }

  if (exigirInteligencia && !(oficial.nivelAcesso === 1 || oficial.inteligencia === true)) {
    return <Navigate to="/painel" replace />
  }

  return <Outlet />
}
