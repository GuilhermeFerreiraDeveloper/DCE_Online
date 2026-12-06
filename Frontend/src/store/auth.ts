import { create } from 'zustand'
import type { Oficial } from '@/types'
import { ApiHttpError, dceApi, setAuthToken } from '@/services/api'
import { useConnectionStore } from './connection'

const TOKEN_KEY = 'dce_token'
const USER_KEY = 'dce_user'

interface AuthState {
  oficial: Oficial | null
  token: string | null
  carregando: boolean
  login: (identificador: string, senha: string) => Promise<void>
  logout: () => void
  restaurar: () => void
  sincronizarSessao: () => Promise<void>
  atualizarOficial: (patch: Partial<Oficial>) => void
  podeNivel: (...niveis: number[]) => boolean
  podeRecrutamento: () => boolean
  podeInteligencia: () => boolean
}

function lerUsuario(): Oficial | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as Oficial) : null
  } catch {
    return null
  }
}

const tokenInicial = localStorage.getItem(TOKEN_KEY)
if (tokenInicial) setAuthToken(tokenInicial)

export const useAuthStore = create<AuthState>((set, get) => ({
  oficial: lerUsuario(),
  token: tokenInicial,
  carregando: false,

  restaurar: () => {
    const t = localStorage.getItem(TOKEN_KEY)
    if (t) setAuthToken(t)
    set({ token: t, oficial: lerUsuario() })
  },

  sincronizarSessao: async () => {
    const t = get().token
    if (!t) return
    try {
      const atualizado = await dceApi.me()
      localStorage.setItem(USER_KEY, JSON.stringify(atualizado))
      set({ oficial: atualizado })
    } catch (err) {
      if (err instanceof ApiHttpError && (err.status === 401 || err.status === 403)) {
        get().logout()
      } else if (!t.startsWith('demo.')) {
        // API externa desconectada: limpa token antigo para permitir login em modo local.
        get().logout()
      }
    }
  },

  login: async (identificador, senha) => {
    set({ carregando: true })
    try {
      const { token, oficial } = await dceApi.login(identificador, senha)
      localStorage.setItem(TOKEN_KEY, token)
      localStorage.setItem(USER_KEY, JSON.stringify(oficial))
      setAuthToken(token)
      set({ token, oficial })
    } finally {
      set({ carregando: false })
    }
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setAuthToken(null)
    useConnectionStore.getState().setDemoMode(null)
    set({ token: null, oficial: null })
  },

  atualizarOficial: (patch) => {
    const atual = get().oficial
    if (!atual) return
    const atualizado = { ...atual, ...patch }
    localStorage.setItem(USER_KEY, JSON.stringify(atualizado))
    set({ oficial: atualizado })
  },

  podeNivel: (...niveis) => {
    const n = get().oficial?.nivelAcesso
    return n != null && niveis.includes(n)
  },

  podeRecrutamento: () => {
    const oficial = get().oficial
    return !!oficial && (oficial.nivelAcesso === 1 || oficial.recrutador === true)
  },

  podeInteligencia: () => {
    const oficial = get().oficial
    return !!oficial && (oficial.nivelAcesso === 1 || oficial.inteligencia === true)
  },
}))
