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
  ResumoInteligencia,
  OrganizacaoResumo,
  OrganizacaoDetalhe,
  Vinculo,
  PessoaBusca,
  Evidencia,
  AnotacaoInteligencia,
  HistoricoInteligencia,
  SituacaoRegistro,
  CategoriaOrganizacao,
  GrauConfiabilidade,
  SituacaoVinculo,
} from '@/types'
import { useConnectionStore } from '@/store/connection'
import * as demo from './demoStore'

// Em produção (build da Vercel) a API roda no Render; em desenvolvimento, no backend local.
// VITE_API_URL, quando definida, sempre tem prioridade.
const API_URL_PADRAO = import.meta.env.PROD
  ? 'https://dce-online-api.onrender.com/api'
  : 'http://localhost:5080/api'
const API_URL = (import.meta.env.VITE_API_URL ?? API_URL_PADRAO).replace(/\/$/, '')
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

/**
 * Obtém uma URL exibível para uma evidência PRIVADA do módulo de Inteligência.
 * - No modo demo a `url` já é uma data URL (uso direto).
 * - No servidor real a imagem é servida por um endpoint protegido que exige o
 *   token de autenticação. Como `<img>` não envia o cabeçalho Authorization,
 *   baixamos o binário autenticado e devolvemos um blob URL temporário — sem
 *   expor URLs públicas permanentes para evidências privadas.
 */
export async function obterUrlEvidencia(url?: string | null): Promise<string> {
  if (!url) return ''
  if (url.startsWith('data:') || url.startsWith('blob:')) return url

  const alvo = url.startsWith('http') ? url : `${API_ORIGIN}${url}`
  const headers: Record<string, string> = {}
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  const res = await fetch(alvo, { headers })
  if (!res.ok) throw new ApiHttpError(`Não foi possível carregar a imagem (${res.status}).`, res.status)
  const blob = await res.blob()
  return URL.createObjectURL(blob)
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
 * Executa a chamada real SEM recorrer ao Modo Local. Usado por operações que não
 * podem ter efeito fictício (ex.: cadastro de novas contas): o dado é persistido
 * no servidor real (Render/Neon) ou o erro é exibido ao usuário, sem gravar uma
 * conta falsa no navegador.
 */
async function httpEstrito<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await http<T>(path, init)
  } catch (err) {
    if (err instanceof ApiHttpError) throw err
    throw new Error(
      `Não foi possível contatar o servidor da API (${API_URL}). ` +
        `O serviço pode estar iniciando (aguarde alguns segundos e tente novamente) ` +
        `ou estar temporariamente indisponível. Verifique sua conexão com a internet.`,
    )
  }
}

/**
 * Executa a chamada real; se o usuário estiver em sessão demo (`demo.*`) ou se
 * a API estiver inacessível antes de autenticar, usa o Modo Demonstração.
 * Sessões autenticadas na API real NÃO mascaram erros de rede com dados fictícios.
 */
async function withFallback<T>(
  real: () => Promise<T>,
  fallback: () => Promise<T>,
  forcarProbe = false,
): Promise<T> {
  if (authToken && authToken.startsWith('demo.')) {
    useConnectionStore.getState().setDemoMode(true)
    return fallback()
  }

  if (!forcarProbe && !authToken && useConnectionStore.getState().demoMode === true) {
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
    useConnectionStore.getState().setMotivo('Operando em modo local')
    return fallback()
  }
}

const corpoJson = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

/** Fallback para operações do Recrutamento: só existem no servidor real. */
function semServidor(): Promise<never> {
  throw new Error('Esta operação está disponível apenas com o servidor da API conectado.')
}

export const dceApi = {
  // ----------------------------- Autenticação -----------------------------
  login: (identificador: string, senha: string): Promise<LoginResponse> =>
    withFallback(
      () => http<LoginResponse>('/auth/login', corpoJson({ identificador, senha })),
      // O fallback só é acionado quando o servidor da API está inacessível (a menos que já
      // estejamos numa sessão demo). Nesse caso, se a conta também não existir no Modo
      // Demonstração, informamos o motivo real — servidor fora do ar — em vez de um
      // enganoso "Credenciais inválidas".
      () => {
        const emDemo = authToken?.startsWith('demo.') ?? false
        return demo.demoLogin(identificador, senha).catch((e) => {
          const detalhe = e instanceof Error ? e.message : String(e)
          throw new Error(
            emDemo
              ? detalhe
              : `Não foi possível contatar o servidor da API (${API_URL}). ` +
                  `Confirme que o backend está no ar e que VITE_API_URL aponta para ele. ` +
                  `Detalhe do Modo Local: ${detalhe}`,
          )
        })
      },
      true,
    ),

  me: (): Promise<Oficial> =>
    withFallback(
      () => http<Oficial>('/auth/me'),
      () => demo.demoMe(),
    ),

  // Operação ESTRITA: nunca cai no Modo Local — a conta é criada apenas no servidor real.
  register: (payload: {
    passaporte: string
    nome: string
    email: string
    departamento: string
    senha: string
  }): Promise<{ ok: boolean }> => httpEstrito<{ ok: boolean }>('/auth/register', corpoJson(payload)),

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

  // Operação ESTRITA: a candidatura pública é gravada apenas no servidor real.
  recrutamento: (payload: {
    passaporte: string
    nome: string
    email: string
    senha: string
    respostasEdital: string
    divisaoPretendida: string
  }): Promise<{ message: string }> =>
    httpEstrito<{ message: string }>('/public/recrutamento', corpoJson(payload)),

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
    dados: { patente: string; nivelAcesso: number },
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
    patch: Partial<Pick<Oficial, 'patente' | 'nivelAcesso' | 'departamento' | 'statusConta'>>,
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

  // ------------------------------- Recrutamento -------------------------------
  listarRecrutadores: (): Promise<Oficial[]> =>
    withFallback(() => http<Oficial[]>('/recrutamento/recrutadores'), semServidor),

  concederRecrutador: (id: number): Promise<Oficial> =>
    withFallback(() => http<Oficial>(`/recrutamento/${id}/conceder`, { method: 'POST' }), semServidor),

  revogarRecrutador: (id: number): Promise<Oficial> =>
    withFallback(() => http<Oficial>(`/recrutamento/${id}/revogar`, { method: 'POST' }), semServidor),

  listarNivel3: (): Promise<Oficial[]> =>
    withFallback(() => http<Oficial[]>('/recrutamento/nivel-3'), semServidor),

  historicoRecrutamento: (id: number): Promise<LogAuditoria[]> =>
    withFallback(() => http<LogAuditoria[]>(`/recrutamento/nivel-3/${id}/historico`), semServidor),

  aprovarRecruta: (id: number, patente: string): Promise<Oficial> =>
    withFallback(() => http<Oficial>(`/recrutamento/nivel-3/${id}/aprovar`, corpoJson({ patente })), semServidor),

  recusarRecruta: (id: number): Promise<{ ok: boolean }> =>
    withFallback(() => http<{ ok: boolean }>(`/recrutamento/nivel-3/${id}/recusar`, { method: 'POST' }), semServidor),

  atualizarRecruta: (
    id: number,
    patch: { patente?: string; statusConta?: Oficial['statusConta'] },
  ): Promise<Oficial> =>
    withFallback(() => http<Oficial>(`/recrutamento/nivel-3/${id}`, { ...corpoJson(patch), method: 'PUT' }), semServidor),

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

  // ------------------------------ Inteligência -----------------------------
  inteligenciaResumo: (): Promise<ResumoInteligencia> =>
    withFallback(() => http<ResumoInteligencia>('/inteligencia/resumo'), () => demo.demoInteligenciaResumo()),

  inteligenciaOrganizacoes: (filtros?: {
    busca?: string
    situacao?: SituacaoRegistro
    categoria?: CategoriaOrganizacao
    de?: string
    ate?: string
  }): Promise<OrganizacaoResumo[]> => {
    const qs = new URLSearchParams()
    if (filtros?.busca) qs.set('busca', filtros.busca)
    if (filtros?.situacao) qs.set('situacao', filtros.situacao)
    if (filtros?.categoria) qs.set('categoria', filtros.categoria)
    if (filtros?.de) qs.set('de', filtros.de)
    if (filtros?.ate) qs.set('ate', filtros.ate)
    const q = qs.toString()
    return withFallback(
      () => http<OrganizacaoResumo[]>(`/inteligencia/organizacoes${q ? `?${q}` : ''}`),
      () => demo.demoInteligenciaOrganizacoes(filtros),
    )
  },

  inteligenciaOrganizacao: (id: number): Promise<OrganizacaoDetalhe> =>
    withFallback(() => http<OrganizacaoDetalhe>(`/inteligencia/organizacoes/${id}`), () => demo.demoInteligenciaOrganizacao(id)),

  inteligenciaCriarOrganizacao: (payload: {
    nome: string
    nomeAlternativo?: string | null
    sigla?: string | null
    descricao?: string | null
    cores?: string[]
    areaAtuacao?: string | null
    categoria: CategoriaOrganizacao
    situacao: SituacaoRegistro
    observacoes?: string | null
  }): Promise<OrganizacaoDetalhe> =>
    withFallback(
      () => http<OrganizacaoDetalhe>('/inteligencia/organizacoes', corpoJson(payload)),
      () => demo.demoInteligenciaCriarOrganizacao(payload),
    ),

  inteligenciaAtualizarOrganizacao: (id: number, payload: Record<string, unknown>): Promise<OrganizacaoDetalhe> =>
    withFallback(
      () => http<OrganizacaoDetalhe>(`/inteligencia/organizacoes/${id}`, { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoInteligenciaAtualizarOrganizacao(id, payload),
    ),

  inteligenciaArquivarOrganizacao: (id: number): Promise<OrganizacaoDetalhe> =>
    withFallback(
      () => http<OrganizacaoDetalhe>(`/inteligencia/organizacoes/${id}/arquivar`, { method: 'POST' }),
      () => demo.demoInteligenciaArquivarOrganizacao(id),
    ),

  inteligenciaExcluirOrganizacao: (id: number): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/inteligencia/organizacoes/${id}`, { method: 'DELETE' }),
      () => demo.demoInteligenciaExcluirOrganizacao(id),
    ),

  inteligenciaVinculos: (organizacaoId: number): Promise<Vinculo[]> =>
    withFallback(
      () => http<Vinculo[]>(`/inteligencia/organizacoes/${organizacaoId}/vinculos`),
      () => demo.demoInteligenciaVinculos(organizacaoId),
    ),

  inteligenciaCriarVinculo: (
    organizacaoId: number,
    payload: {
      detentoId?: number | null
      pessoaPassaporte?: string | null
      pessoaNome?: string | null
      descricao?: string | null
      origemInformacao?: string | null
      confiabilidade: GrauConfiabilidade
      situacao: SituacaoVinculo
      observacoes?: string | null
    },
  ): Promise<Vinculo> =>
    withFallback(
      () => http<Vinculo>(`/inteligencia/organizacoes/${organizacaoId}/vinculos`, corpoJson(payload)),
      () => demo.demoInteligenciaCriarVinculo(organizacaoId, payload),
    ),

  inteligenciaAtualizarVinculo: (id: number, payload: Record<string, unknown>): Promise<Vinculo> =>
    withFallback(
      () => http<Vinculo>(`/inteligencia/vinculos/${id}`, { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoInteligenciaAtualizarVinculo(id, payload),
    ),

  inteligenciaExcluirVinculo: (id: number): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/inteligencia/vinculos/${id}`, { method: 'DELETE' }),
      () => demo.demoInteligenciaExcluirVinculo(id),
    ),

  inteligenciaPessoas: (busca = ''): Promise<PessoaBusca[]> =>
    withFallback(
      () => http<PessoaBusca[]>(`/inteligencia/pessoas?busca=${encodeURIComponent(busca)}`),
      () => demo.demoInteligenciaPessoas(busca),
    ),

  inteligenciaEvidencias: (organizacaoId: number): Promise<Evidencia[]> =>
    withFallback(
      () => http<Evidencia[]>(`/inteligencia/organizacoes/${organizacaoId}/evidencias`),
      () => demo.demoInteligenciaEvidencias(organizacaoId),
    ),

  inteligenciaUploadEvidencia: (
    organizacaoId: number,
    payload: { dataUrl: string; nomeOriginal?: string; legenda?: string | null; descricao?: string | null },
  ): Promise<Evidencia> =>
    withFallback(
      () => http<Evidencia>(`/inteligencia/organizacoes/${organizacaoId}/evidencias`, corpoJson(payload)),
      () => demo.demoInteligenciaUploadEvidencia(organizacaoId, payload),
    ),

  inteligenciaAtualizarEvidencia: (id: number, payload: { legenda?: string | null; descricao?: string | null }): Promise<Evidencia> =>
    withFallback(
      () => http<Evidencia>(`/inteligencia/evidencias/${id}`, { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoInteligenciaAtualizarEvidencia(id, payload),
    ),

  inteligenciaExcluirEvidencia: (id: number): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/inteligencia/evidencias/${id}`, { method: 'DELETE' }),
      () => demo.demoInteligenciaExcluirEvidencia(id),
    ),

  inteligenciaAnotacoes: (organizacaoId: number): Promise<AnotacaoInteligencia[]> =>
    withFallback(
      () => http<AnotacaoInteligencia[]>(`/inteligencia/organizacoes/${organizacaoId}/anotacoes`),
      () => demo.demoInteligenciaAnotacoes(organizacaoId),
    ),

  inteligenciaCriarAnotacao: (
    organizacaoId: number,
    payload: { titulo: string; conteudo: string },
  ): Promise<AnotacaoInteligencia> =>
    withFallback(
      () => http<AnotacaoInteligencia>(`/inteligencia/organizacoes/${organizacaoId}/anotacoes`, corpoJson(payload)),
      () => demo.demoInteligenciaCriarAnotacao(organizacaoId, payload),
    ),

  inteligenciaAtualizarAnotacao: (
    id: number,
    payload: { titulo?: string; conteudo?: string },
  ): Promise<AnotacaoInteligencia> =>
    withFallback(
      () => http<AnotacaoInteligencia>(`/inteligencia/anotacoes/${id}`, { ...corpoJson(payload), method: 'PUT' }),
      () => demo.demoInteligenciaAtualizarAnotacao(id, payload),
    ),

  inteligenciaExcluirAnotacao: (id: number): Promise<{ ok: boolean }> =>
    withFallback(
      () => http<{ ok: boolean }>(`/inteligencia/anotacoes/${id}`, { method: 'DELETE' }),
      () => demo.demoInteligenciaExcluirAnotacao(id),
    ),

  inteligenciaHistorico: (organizacaoId: number): Promise<HistoricoInteligencia[]> =>
    withFallback(
      () => http<HistoricoInteligencia[]>(`/inteligencia/organizacoes/${organizacaoId}/historico`),
      () => demo.demoInteligenciaHistorico(organizacaoId),
    ),

  inteligenciaHistoricoGlobal: (): Promise<HistoricoInteligencia[]> =>
    withFallback(
      () => http<HistoricoInteligencia[]>('/inteligencia/historico'),
      () => demo.demoInteligenciaHistoricoGlobal(),
    ),

  inteligenciaAcessos: (): Promise<Oficial[]> =>
    withFallback(() => http<Oficial[]>('/inteligencia/acessos'), () => demo.demoInteligenciaAcessos()),

  inteligenciaConcederAcesso: (id: number): Promise<Oficial> =>
    withFallback(
      () => http<Oficial>(`/inteligencia/acessos/${id}/conceder`, { method: 'POST' }),
      () => demo.demoInteligenciaConcederAcesso(id),
    ),

  inteligenciaRevogarAcesso: (id: number): Promise<Oficial> =>
    withFallback(
      () => http<Oficial>(`/inteligencia/acessos/${id}/revogar`, { method: 'POST' }),
      () => demo.demoInteligenciaRevogarAcesso(id),
    ),
}

export { resetDemoDB } from './demoStore'
