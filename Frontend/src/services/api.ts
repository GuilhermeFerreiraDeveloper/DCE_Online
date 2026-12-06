import type {
  ArquivoSalvo,
  CodigoPenalArtigo,
  Detento,
  DocumentoEmitido,
  Estatisticas,
  FichaPublica,
  HistoricoComportamento,
  HistoricoFichas,
  LogAuditoria,
  LoginResponse,
  NivelPericulosidade,
  Oficial,
  TipoDocumento,
  VerificacaoPassaporte,
  Aviso,
  ChatMessage,
  Medalha,
  RegistroPonto,
  RankingPonto,
  Foragido,
} from '@/types'
import { useConnectionStore } from '@/store/connection'
import * as demo from './demoStore'

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5080/api').replace(/\/$/, '')
const API_ORIGIN = API_URL.replace(/\/api$/, '')
const REQUEST_TIMEOUT_MS = 45000

let authToken: string | null = null
export function setAuthToken(token: string | null) {
  authToken = token
}

/** Resolve URLs relativas do backend (ex.: /api/arquivos/{id}) para a origem configurada da API. */
export function resolverMidiaUrl(url?: string | null): string | null {
  if (!url) return null
  if (url.startsWith('/api/')) return `${API_ORIGIN}${url}`
  return url
}

export class ApiHttpError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  }
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const res = await fetch(`${API_URL}${path}`, { ...init, headers, signal: controller.signal })
    const raw = await res.text()
    const data = raw ? JSON.parse(raw) : null

    if (!res.ok) {
      const msg = (data && (data.mensagem || data.erro || data.message)) || `Erro ${res.status}`
      throw new ApiHttpError(msg, res.status)
    }
    return data as T
  } finally {
    window.clearTimeout(timeoutId)
  }
}

/**
 * Executa a chamada real; se o usuário estiver em sessão demo (`demo.*`) ou se
 * a API estiver inacessível antes de autenticar, usa o Modo Demonstração.
 * Sessões autenticadas na API real NÃO mascaram erros de rede com dados fictícios.
 */
async function withFallback<T>(real: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  if (authToken && authToken.startsWith('demo.')) {
    useConnectionStore.getState().setDemoMode(true)
    return fallback()
  }

  try {
    const result = await real()
    useConnectionStore.getState().setDemoMode(false)
    useConnectionStore.getState().setMotivo(null)
    return result
  } catch (err) {
    if (err instanceof ApiHttpError) throw err

    // Se já está autenticado no servidor real, não grava nem lê dados falsos no localStorage.
    if (authToken && !authToken.startsWith('demo.')) {
      throw new Error('Servidor da API indisponível no momento. Verifique sua conexão e tente novamente.')
    }

    useConnectionStore.getState().setDemoMode(true)
    useConnectionStore.getState().setMotivo('API .NET inacessível')
    return fallback()
  }
}

/**
 * Executa a chamada real sem recorrer ao modo demonstração. Usado nas rotas de
 * autenticação/cadastro: se a API estiver inacessível, informa o erro real em vez
 * de gravar/ler dados fictícios no localStorage (o que fazia contas "sumirem").
 */
async function semModoDemo<T>(real: () => Promise<T>): Promise<T> {
  try {
    const result = await real()
    useConnectionStore.getState().setDemoMode(false)
    useConnectionStore.getState().setMotivo(null)
    return result
  } catch (err) {
    if (err instanceof ApiHttpError) throw err
    useConnectionStore.getState().setDemoMode(false)
    useConnectionStore.getState().setMotivo('API .NET inacessível')
    throw new Error(
      'Não foi possível conectar ao servidor da API. Verifique sua conexão e tente novamente.',
    )
  }
}

const corpoJson = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

export const dceApi = {
  // ----------------------------- Autenticação -----------------------------
  login: (identificador: string, senha: string): Promise<LoginResponse> =>
    semModoDemo(() => http<LoginResponse>('/auth/login', corpoJson({ identificador, senha }))),

  me: (): Promise<Oficial> =>
    withFallback(
      () => http<Oficial>('/auth/me'),
      () => demo.demoMe(),
    ),

  register: (payload: {
    passaporte: string
    nome: string
    email: string
    departamento: string
    senha: string
  }): Promise<{ ok: boolean }> =>
    semModoDemo(() => http<{ ok: boolean }>('/auth/register', corpoJson(payload))),

  alterarSenha: (
    payload: { senhaAtual: string; novaSenha: string },
    oficial: Oficial,
  ): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>('/auth/senha', { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoAlterarSenha(oficial, payload.senhaAtual, payload.novaSenha),
    ),

  atualizarPerfil: (payload: { fotoUrl: string | null }, oficial: Oficial): Promise<Oficial> =>
    withFallback(
      () => http<Oficial>('/auth/perfil', { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoAtualizarPerfil(oficial, payload.fotoUrl),
    ),

  // --------------------------- Arquivos (Banco) ---------------------------
  salvarArquivo: (dataUrl: string, nomeOriginal?: string): Promise<ArquivoSalvo> =>
    withFallback(
      () => http<ArquivoSalvo>('/arquivos', corpoJson({ dataUrl, nomeOriginal })),
      () =>
        Promise.resolve({
          id: `demo-${Date.now()}`,
          nomeOriginal: nomeOriginal ?? 'imagem.png',
          mimeType: 'image/png',
          tamanhoBytes: dataUrl.length,
          url: dataUrl,
          criadoEm: new Date().toISOString(),
        }),
    ),

  // --------------------------- Consulta pública ---------------------------
  fichaPublica: (passaporte: string): Promise<FichaPublica> =>
    withFallback(
      () => http<FichaPublica>(`/public/ficha/${encodeURIComponent(passaporte)}`),
      () => demo.demoFichaPublica(passaporte),
    ),

  foragidos: (): Promise<Foragido[]> =>
    withFallback(
      () => http<Foragido[]>('/public/foragidos'),
      () => demo.demoForagidos(),
    ),

  recrutamento: (payload: {
    passaporte: string
    nome: string
    email: string
    senha: string
    respostasEdital: string
    divisaoPretendida: string
  }): Promise<{ message: string }> =>
    semModoDemo(() => http<{ message: string }>('/public/recrutamento', corpoJson(payload))),

  validarDocumento: (protocolo: string): Promise<DocumentoEmitido> =>
    withFallback(
      () => http<DocumentoEmitido>(`/public/documentos/${encodeURIComponent(protocolo)}`),
      () => demo.demoValidarDocumento(protocolo),
    ),

  // -------------------------------- Detentos -------------------------------
  listarDetentos: (busca = ''): Promise<Detento[]> =>
    withFallback(
      () => http<Detento[]>(`/detentos?busca=${encodeURIComponent(busca)}`),
      () => demo.demoListarDetentos(busca),
    ),

  obterDetento: (id: number): Promise<Detento | null> =>
    withFallback(
      () => http<Detento>(`/detentos/${id}`),
      () => demo.demoObterDetento(id),
    ),

  verificarPassaporte: (passaporte: string): Promise<VerificacaoPassaporte> =>
    withFallback(
      () => http<VerificacaoPassaporte>(`/detentos/verificar-passaporte/${encodeURIComponent(passaporte)}`),
      () => demo.demoVerificarPassaporte(passaporte),
    ),

  historicoFichas: (passaporte: string): Promise<HistoricoFichas | null> =>
    withFallback(
      () => http<HistoricoFichas>(`/detentos/passaporte/${encodeURIComponent(passaporte)}/historico`),
      () => demo.demoHistoricoFichas(passaporte),
    ),

  criarDetento: (
    payload: {
      passaporteDetento: string
      nomeDetento: string
      fotoUrl: string | null
      artigoIds: number[]
      policialCondutor: string
      nivelPericulosidade: NivelPericulosidade
      recompensa?: number | null
      destaqueProcurado?: boolean
    },
    oficial: { id: number; nome: string },
  ): Promise<Detento> =>
    withFallback(
      () => http<Detento>('/detentos', corpoJson(payload)),
      () => demo.demoCriarDetento(payload, oficial),
    ),

  atualizarDetento: (
    id: number,
    payload: Partial<Detento> & { artigoIds?: number[] },
    oficial: { id: number; nome: string },
  ): Promise<Detento | null> =>
    withFallback(
      () => http<Detento>(`/detentos/${id}`, { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoAtualizarDetento(id, payload, oficial),
    ),

  darBaixa: (id: number, motivo: string, oficial: { id: number; nome: string }): Promise<Detento | null> =>
    withFallback(
      () => http<Detento>(`/detentos/${id}/baixa`, corpoJson({ motivo })),
      () => demo.demoDarBaixa(id, motivo, oficial),
    ),

  excluirDetento: (id: number, oficial: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/detentos/${id}`, { method: 'DELETE' }),
      () => demo.demoExcluirDetento(id, oficial),
    ),

  // ------------------------------ Documentos ------------------------------
  emitirDocumento: (payload: {
    tipo: TipoDocumento
    detentoId?: number | null
    passaporteDetento: string
    nomeDetento: string
    statusSnapshot: string
    resumo?: string | null
  }): Promise<DocumentoEmitido> =>
    withFallback(
      () => http<DocumentoEmitido>('/documentos', corpoJson(payload)),
      () => demo.demoEmitirDocumento(payload),
    ),

  listarDocumentos: (passaporte?: string): Promise<DocumentoEmitido[]> =>
    withFallback(
      () => http<DocumentoEmitido[]>(passaporte ? `/documentos?passaporte=${encodeURIComponent(passaporte)}` : '/documentos'),
      () => demo.demoListarDocumentos(passaporte),
    ),

  documentosDetento: (detentoId: number): Promise<DocumentoEmitido[]> =>
    withFallback(
      () => http<DocumentoEmitido[]>(`/documentos/detento/${detentoId}`),
      () => demo.demoDocumentosDetento(detentoId),
    ),

  // --------------------- Comportamento / Solitária ------------------------
  registrarComportamento: (
    detentoId: number,
    payload: {
      tipoRegistro: HistoricoComportamento['tipoRegistro']
      nivelPericulosidade: NivelPericulosidade
      emSolitaria: boolean
      motivoSolitaria?: string | null
      terminoSolitaria?: string | null
      descricao?: string | null
    },
    oficial: { id: number; nome: string },
  ): Promise<HistoricoComportamento | null> =>
    withFallback(
      () => http<HistoricoComportamento>(`/detentos/${detentoId}/comportamento`, corpoJson(payload)),
      () => demo.demoRegistrarComportamento(detentoId, payload, oficial),
    ),

  obterHistorico: (detentoId: number): Promise<HistoricoComportamento[]> =>
    withFallback(
      () => http<HistoricoComportamento[]>(`/detentos/${detentoId}/historico`),
      () => demo.demoObterHistorico(detentoId),
    ),

  // -------------------------------- Oficiais -------------------------------
  listarOficiais: (): Promise<Oficial[]> =>
    withFallback(() => http<Oficial[]>('/oficiais'), () => demo.demoListarOficiais()),

  listarPendentes: (): Promise<Oficial[]> =>
    withFallback(() => http<Oficial[]>('/oficiais/pendentes'), () => demo.demoListarPendentes()),

  aprovarOficial: (
    id: number,
    dados: { patente: string; nivelAcesso: number; departamento: string },
    aprovador: { id: number; nome: string },
  ): Promise<Oficial | null> =>
    withFallback(
      () => http<Oficial>(`/oficiais/${id}/aprovar`, corpoJson(dados)),
      () => demo.demoAprovarOficial(id, dados, aprovador),
    ),

  concederMedalha: (
    oficialId: number,
    payload: { nomeMedalha: string; descricao: string; icone?: string },
  ): Promise<Medalha> =>
    withFallback(
      () => http<Medalha>(`/oficiais/${oficialId}/medalhas`, corpoJson(payload)),
      () => demo.demoConcederMedalha(oficialId, payload),
    ),

  recusarOficial: (id: number, aprovador: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/oficiais/${id}/recusar`, { method: 'POST' }),
      () => demo.demoRecusarOficial(id, aprovador),
    ),

  atualizarOficial: (
    id: number,
    patch: Partial<Pick<Oficial, 'patente' | 'nivelAcesso' | 'statusConta'>>,
    autor: { id: number; nome: string },
  ): Promise<Oficial | null> =>
    withFallback(
      () => http<Oficial>(`/oficiais/${id}`, { ...corpoJson(patch), method: 'PUT' }),
      () => demo.demoAtualizarOficial(id, patch, autor),
    ),

  excluirOficial: (id: number, autor: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/oficiais/${id}`, { method: 'DELETE' }),
      () => demo.demoExcluirOficial(id, autor),
    ),

  // ------------------------------ Código Penal ----------------------------
  listarCodigoPenal: (): Promise<CodigoPenalArtigo[]> =>
    withFallback(() => http<CodigoPenalArtigo[]>('/codigo-penal'), () => demo.demoListarCodigoPenal()),

  criarArtigo: (
    payload: Omit<CodigoPenalArtigo, 'id'>,
    autor: { id: number; nome: string },
  ): Promise<CodigoPenalArtigo> =>
    withFallback(
      () => http<CodigoPenalArtigo>('/codigo-penal', corpoJson(payload)),
      () => demo.demoCriarArtigo(payload, autor),
    ),

  atualizarArtigo: (
    id: number,
    payload: Omit<CodigoPenalArtigo, 'id'>,
    autor: { id: number; nome: string },
  ): Promise<CodigoPenalArtigo | null> =>
    withFallback(
      () => http<CodigoPenalArtigo>(`/codigo-penal/${id}`, { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoAtualizarArtigo(id, payload, autor),
    ),

  excluirArtigo: (id: number, autor: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/codigo-penal/${id}`, { method: 'DELETE' }),
      () => demo.demoExcluirArtigo(id, autor),
    ),

  // ----------------------------- Mural de Avisos -----------------------------
  avisos: (): Promise<Aviso[]> =>
    withFallback(
      () => http<Aviso[]>('/avisos'),
      () => demo.demoAvisos(),
    ),

  postAviso: (payload: {
    titulo: string
    mensagem: string
    imagemUrl?: string
    nivelUrgencia: string
  }): Promise<Aviso> =>
    withFallback(
      () => http<Aviso>('/avisos', corpoJson(payload)),
      () => demo.demoPostAviso(payload),
    ),

  excluirAviso: (id: number): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/avisos/${id}`, { method: 'DELETE' }),
      () => demo.demoExcluirAviso(id),
    ),

  // ----------------------------- Chat -----------------------------
  chat: (): Promise<ChatMessage[]> =>
    withFallback(
      () => http<ChatMessage[]>('/chat'),
      () => demo.demoChat(),
    ),

  postChatMessage: (mensagem: string): Promise<ChatMessage> =>
    withFallback(
      () => http<ChatMessage>('/chat', corpoJson({ mensagem })),
      () => demo.demoPostChatMessage(mensagem),
    ),

  // ----------------------------- Bate-Ponto -----------------------------
  meuPontoAtivo: (): Promise<RegistroPonto | null> =>
    withFallback(
      () => http<RegistroPonto | null>('/ponto/meu-ativo'),
      () => demo.demoMeuPontoAtivo(),
    ),

  iniciarPonto: (): Promise<RegistroPonto> =>
    withFallback(
      () => http<RegistroPonto>('/ponto/iniciar', { method: 'POST' }),
      () => demo.demoIniciarPonto(),
    ),

  encerrarPonto: (): Promise<RegistroPonto> =>
    withFallback(
      () => http<RegistroPonto>('/ponto/encerrar', { method: 'POST' }),
      () => demo.demoEncerrarPonto(),
    ),

  pontoAtivos: (): Promise<RegistroPonto[]> =>
    withFallback(
      () => http<RegistroPonto[]>('/ponto/ativos'),
      () => demo.demoPontoAtivos(),
    ),

  pontoRanking: (): Promise<RankingPonto[]> =>
    withFallback(
      () => http<RankingPonto[]>('/ponto/ranking'),
      () => demo.demoPontoRanking(),
    ),

  // ------------------------ Auditoria & Estatísticas ----------------------
  listarAuditoria: (pagina = 1, tamanho = 50): Promise<LogAuditoria[]> =>
    withFallback(
      () => http<LogAuditoria[]>(`/auditoria?pagina=${pagina}&tamanho=${tamanho}`),
      () => demo.demoListarAuditoria(),
    ),

  estatisticas: (): Promise<Estatisticas> =>
    withFallback(() => http<Estatisticas>('/estatisticas'), () => demo.demoEstatisticas()),
}

export { resetDemoDB } from './demoStore'
