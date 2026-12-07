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
 * A imagem é servida por um endpoint protegido que exige o token de autenticação.
 * Como `<img>` não envia o cabeçalho Authorization, baixamos o binário autenticado
 * e devolvemos um blob URL temporário — sem expor URLs públicas permanentes.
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

/**
 * Mensagem amigável para falhas de rede (API indisponível).
 * Não há mais modo local/demo: tudo vai ao servidor real e, em caso de falha,
 * o erro é exibido ao usuário.
 */
function erroRede(err: unknown): Error {
  if (err instanceof ApiHttpError) return err
  return new Error(
    `Não foi possível contatar o servidor da API (${API_URL}). ` +
      `O serviço pode estar iniciando (aguarde alguns segundos e tente novamente) ` +
      `ou estar temporariamente indisponível. Verifique sua conexão com a internet.`,
  )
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
  } catch (err) {
    throw erroRede(err)
  } finally {
    window.clearTimeout(timeoutId)
  }
}

const corpoJson = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

export const dceApi = {
  // ----------------------------- Autenticação -----------------------------
  login: (identificador: string, senha: string): Promise<LoginResponse> =>
    http<LoginResponse>('/auth/login', corpoJson({ identificador, senha })),

  me: (): Promise<Oficial> => http<Oficial>('/auth/me'),

  register: (payload: {
    passaporte: string
    nome: string
    email: string
    departamento: string
    senha: string
  }): Promise<{ ok: boolean }> => http<{ ok: boolean }>('/auth/register', corpoJson(payload)),

  alterarSenha: (
    payload: { senhaAtual: string; novaSenha: string },
    _oficial: Oficial,
  ): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>('/auth/senha', { ...corpoJson(payload), method: 'PUT' }),

  atualizarPerfil: (payload: { fotoUrl: string | null }, _oficial: Oficial): Promise<Oficial> =>
    http<Oficial>('/auth/perfil', { ...corpoJson(payload), method: 'PUT' }),

  // --------------------------- Arquivos (Banco) ---------------------------
  salvarArquivo: (dataUrl: string, nomeOriginal?: string): Promise<ArquivoSalvo> =>
    http<ArquivoSalvo>('/arquivos', corpoJson({ dataUrl, nomeOriginal })),

  // --------------------------- Consulta pública ---------------------------
  fichaPublica: (passaporte: string): Promise<FichaPublica> =>
    http<FichaPublica>(`/public/ficha/${encodeURIComponent(passaporte)}`),

  foragidos: (): Promise<Foragido[]> => http<Foragido[]>('/public/foragidos'),

  recrutamento: (payload: {
    passaporte: string
    nome: string
    email: string
    senha: string
    respostasEdital: string
    divisaoPretendida: string
  }): Promise<{ message: string }> =>
    http<{ message: string }>('/public/recrutamento', corpoJson(payload)),

  validarDocumento: (protocolo: string): Promise<DocumentoEmitido> =>
    http<DocumentoEmitido>(`/public/documentos/${encodeURIComponent(protocolo)}`),

  // -------------------------------- Detentos -------------------------------
  listarDetentos: (busca = ''): Promise<Detento[]> =>
    http<Detento[]>(`/detentos?busca=${encodeURIComponent(busca)}`),

  obterDetento: (id: number): Promise<Detento | null> => http<Detento>(`/detentos/${id}`),

  verificarPassaporte: (passaporte: string): Promise<VerificacaoPassaporte> =>
    http<VerificacaoPassaporte>(`/detentos/verificar-passaporte/${encodeURIComponent(passaporte)}`),

  historicoFichas: (passaporte: string): Promise<HistoricoFichas | null> =>
    http<HistoricoFichas>(`/detentos/passaporte/${encodeURIComponent(passaporte)}/historico`),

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
    _oficial: { id: number; nome: string },
  ): Promise<Detento> => http<Detento>('/detentos', corpoJson(payload)),

  atualizarDetento: (
    id: number,
    payload: Partial<Detento> & { artigoIds?: number[] },
    _oficial: { id: number; nome: string },
  ): Promise<Detento | null> =>
    http<Detento>(`/detentos/${id}`, { ...corpoJson(payload), method: 'PUT' }),

  darBaixa: (id: number, motivo: string, _oficial: { id: number; nome: string }): Promise<Detento | null> =>
    http<Detento>(`/detentos/${id}/baixa`, corpoJson({ motivo })),

  excluirDetento: (id: number, _oficial: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/detentos/${id}`, { method: 'DELETE' }),

  // ------------------------------ Documentos ------------------------------
  emitirDocumento: (payload: {
    tipo: TipoDocumento
    detentoId?: number | null
    passaporteDetento: string
    nomeDetento: string
    statusSnapshot: string
    resumo?: string | null
  }): Promise<DocumentoEmitido> => http<DocumentoEmitido>('/documentos', corpoJson(payload)),

  listarDocumentos: (passaporte?: string): Promise<DocumentoEmitido[]> =>
    http<DocumentoEmitido[]>(
      passaporte ? `/documentos?passaporte=${encodeURIComponent(passaporte)}` : '/documentos',
    ),

  documentosDetento: (detentoId: number): Promise<DocumentoEmitido[]> =>
    http<DocumentoEmitido[]>(`/documentos/detento/${detentoId}`),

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
    _oficial: { id: number; nome: string },
  ): Promise<HistoricoComportamento | null> =>
    http<HistoricoComportamento>(`/detentos/${detentoId}/comportamento`, corpoJson(payload)),

  obterHistorico: (detentoId: number): Promise<HistoricoComportamento[]> =>
    http<HistoricoComportamento[]>(`/detentos/${detentoId}/historico`),

  // -------------------------------- Oficiais -------------------------------
  listarOficiais: (): Promise<Oficial[]> => http<Oficial[]>('/oficiais'),

  listarPendentes: (): Promise<Oficial[]> => http<Oficial[]>('/oficiais/pendentes'),

  aprovarOficial: (
    id: number,
    dados: { patente: string; nivelAcesso: number },
    _aprovador: { id: number; nome: string },
  ): Promise<Oficial | null> => http<Oficial>(`/oficiais/${id}/aprovar`, corpoJson(dados)),

  concederMedalha: (
    oficialId: number,
    payload: { nomeMedalha: string; descricao: string; icone?: string },
  ): Promise<Medalha> => http<Medalha>(`/oficiais/${oficialId}/medalhas`, corpoJson(payload)),

  recusarOficial: (id: number, _aprovador: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/oficiais/${id}/recusar`, { method: 'POST' }),

  atualizarOficial: (
    id: number,
    patch: Partial<Pick<Oficial, 'patente' | 'nivelAcesso' | 'departamento' | 'statusConta'>>,
    _autor: { id: number; nome: string },
  ): Promise<Oficial | null> =>
    http<Oficial>(`/oficiais/${id}`, { ...corpoJson(patch), method: 'PUT' }),

  excluirOficial: (id: number, _autor: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/oficiais/${id}`, { method: 'DELETE' }),

  // ------------------------------- Recrutamento -------------------------------
  listarRecrutadores: (): Promise<Oficial[]> => http<Oficial[]>('/recrutamento/recrutadores'),

  concederRecrutador: (id: number): Promise<Oficial> =>
    http<Oficial>(`/recrutamento/${id}/conceder`, { method: 'POST' }),

  revogarRecrutador: (id: number): Promise<Oficial> =>
    http<Oficial>(`/recrutamento/${id}/revogar`, { method: 'POST' }),

  listarNivel3: (): Promise<Oficial[]> => http<Oficial[]>('/recrutamento/nivel-3'),

  historicoRecrutamento: (id: number): Promise<LogAuditoria[]> =>
    http<LogAuditoria[]>(`/recrutamento/nivel-3/${id}/historico`),

  aprovarRecruta: (id: number, patente: string): Promise<Oficial> =>
    http<Oficial>(`/recrutamento/nivel-3/${id}/aprovar`, corpoJson({ patente })),

  recusarRecruta: (id: number): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/recrutamento/nivel-3/${id}/recusar`, { method: 'POST' }),

  atualizarRecruta: (
    id: number,
    patch: { patente?: string; statusConta?: Oficial['statusConta'] },
  ): Promise<Oficial> =>
    http<Oficial>(`/recrutamento/nivel-3/${id}`, { ...corpoJson(patch), method: 'PUT' }),

  // ------------------------------ Código Penal ----------------------------
  listarCodigoPenal: (): Promise<CodigoPenalArtigo[]> => http<CodigoPenalArtigo[]>('/codigo-penal'),

  criarArtigo: (
    payload: Omit<CodigoPenalArtigo, 'id'>,
    _autor: { id: number; nome: string },
  ): Promise<CodigoPenalArtigo> => http<CodigoPenalArtigo>('/codigo-penal', corpoJson(payload)),

  atualizarArtigo: (
    id: number,
    payload: Omit<CodigoPenalArtigo, 'id'>,
    _autor: { id: number; nome: string },
  ): Promise<CodigoPenalArtigo | null> =>
    http<CodigoPenalArtigo>(`/codigo-penal/${id}`, { ...corpoJson(payload), method: 'PUT' }),

  excluirArtigo: (id: number, _autor: { id: number; nome: string }): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/codigo-penal/${id}`, { method: 'DELETE' }),

  // ----------------------------- Mural de Avisos -----------------------------
  avisos: (): Promise<Aviso[]> => http<Aviso[]>('/avisos'),

  postAviso: (payload: {
    titulo: string
    mensagem: string
    imagemUrl?: string
    nivelUrgencia: string
  }): Promise<Aviso> => http<Aviso>('/avisos', corpoJson(payload)),

  excluirAviso: (id: number): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/avisos/${id}`, { method: 'DELETE' }),

  // ----------------------------- Chat -----------------------------
  chat: (): Promise<ChatMessage[]> => http<ChatMessage[]>('/chat'),

  postChatMessage: (mensagem: string): Promise<ChatMessage> =>
    http<ChatMessage>('/chat', corpoJson({ mensagem })),

  // ----------------------------- Bate-Ponto -----------------------------
  meuPontoAtivo: (): Promise<RegistroPonto | null> => http<RegistroPonto | null>('/ponto/meu-ativo'),

  iniciarPonto: (): Promise<RegistroPonto> => http<RegistroPonto>('/ponto/iniciar', { method: 'POST' }),

  encerrarPonto: (): Promise<RegistroPonto> => http<RegistroPonto>('/ponto/encerrar', { method: 'POST' }),

  pontoAtivos: (): Promise<RegistroPonto[]> => http<RegistroPonto[]>('/ponto/ativos'),

  pontoRanking: (): Promise<RankingPonto[]> => http<RankingPonto[]>('/ponto/ranking'),

  // ------------------------ Auditoria & Estatísticas ----------------------
  listarAuditoria: (pagina = 1, tamanho = 50): Promise<LogAuditoria[]> =>
    http<LogAuditoria[]>(`/auditoria?pagina=${pagina}&tamanho=${tamanho}`),

  estatisticas: (): Promise<Estatisticas> => http<Estatisticas>('/estatisticas'),

  // ------------------------------ Inteligência -----------------------------
  inteligenciaResumo: (): Promise<ResumoInteligencia> =>
    http<ResumoInteligencia>('/inteligencia/resumo'),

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
    return http<OrganizacaoResumo[]>(`/inteligencia/organizacoes${q ? `?${q}` : ''}`)
  },

  inteligenciaOrganizacao: (id: number): Promise<OrganizacaoDetalhe> =>
    http<OrganizacaoDetalhe>(`/inteligencia/organizacoes/${id}`),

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
    http<OrganizacaoDetalhe>('/inteligencia/organizacoes', corpoJson(payload)),

  inteligenciaAtualizarOrganizacao: (id: number, payload: Record<string, unknown>): Promise<OrganizacaoDetalhe> =>
    http<OrganizacaoDetalhe>(`/inteligencia/organizacoes/${id}`, { ...corpoJson(payload), method: 'PUT' }),

  inteligenciaArquivarOrganizacao: (id: number): Promise<OrganizacaoDetalhe> =>
    http<OrganizacaoDetalhe>(`/inteligencia/organizacoes/${id}/arquivar`, { method: 'POST' }),

  inteligenciaExcluirOrganizacao: (id: number): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/inteligencia/organizacoes/${id}`, { method: 'DELETE' }),

  inteligenciaVinculos: (organizacaoId: number): Promise<Vinculo[]> =>
    http<Vinculo[]>(`/inteligencia/organizacoes/${organizacaoId}/vinculos`),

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
    http<Vinculo>(`/inteligencia/organizacoes/${organizacaoId}/vinculos`, corpoJson(payload)),

  inteligenciaAtualizarVinculo: (id: number, payload: Record<string, unknown>): Promise<Vinculo> =>
    http<Vinculo>(`/inteligencia/vinculos/${id}`, { ...corpoJson(payload), method: 'PUT' }),

  inteligenciaExcluirVinculo: (id: number): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/inteligencia/vinculos/${id}`, { method: 'DELETE' }),

  inteligenciaPessoas: (busca = ''): Promise<PessoaBusca[]> =>
    http<PessoaBusca[]>(`/inteligencia/pessoas?busca=${encodeURIComponent(busca)}`),

  inteligenciaEvidencias: (organizacaoId: number): Promise<Evidencia[]> =>
    http<Evidencia[]>(`/inteligencia/organizacoes/${organizacaoId}/evidencias`),

  inteligenciaUploadEvidencia: (
    organizacaoId: number,
    payload: { dataUrl: string; nomeOriginal?: string; legenda?: string | null; descricao?: string | null },
  ): Promise<Evidencia> =>
    http<Evidencia>(`/inteligencia/organizacoes/${organizacaoId}/evidencias`, corpoJson(payload)),

  inteligenciaAtualizarEvidencia: (
    id: number,
    payload: { legenda?: string | null; descricao?: string | null },
  ): Promise<Evidencia> =>
    http<Evidencia>(`/inteligencia/evidencias/${id}`, { ...corpoJson(payload), method: 'PUT' }),

  inteligenciaExcluirEvidencia: (id: number): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/inteligencia/evidencias/${id}`, { method: 'DELETE' }),

  inteligenciaAnotacoes: (organizacaoId: number): Promise<AnotacaoInteligencia[]> =>
    http<AnotacaoInteligencia[]>(`/inteligencia/organizacoes/${organizacaoId}/anotacoes`),

  inteligenciaCriarAnotacao: (
    organizacaoId: number,
    payload: { titulo: string; conteudo: string },
  ): Promise<AnotacaoInteligencia> =>
    http<AnotacaoInteligencia>(`/inteligencia/organizacoes/${organizacaoId}/anotacoes`, corpoJson(payload)),

  inteligenciaAtualizarAnotacao: (
    id: number,
    payload: { titulo?: string; conteudo?: string },
  ): Promise<AnotacaoInteligencia> =>
    http<AnotacaoInteligencia>(`/inteligencia/anotacoes/${id}`, { ...corpoJson(payload), method: 'PUT' }),

  inteligenciaExcluirAnotacao: (id: number): Promise<{ ok: boolean }> =>
    http<{ ok: boolean }>(`/inteligencia/anotacoes/${id}`, { method: 'DELETE' }),

  inteligenciaHistorico: (organizacaoId: number): Promise<HistoricoInteligencia[]> =>
    http<HistoricoInteligencia[]>(`/inteligencia/organizacoes/${organizacaoId}/historico`),

  inteligenciaHistoricoGlobal: (): Promise<HistoricoInteligencia[]> =>
    http<HistoricoInteligencia[]>('/inteligencia/historico'),

  inteligenciaAcessos: (): Promise<Oficial[]> => http<Oficial[]>('/inteligencia/acessos'),

  inteligenciaConcederAcesso: (id: number): Promise<Oficial> =>
    http<Oficial>(`/inteligencia/acessos/${id}/conceder`, { method: 'POST' }),

  inteligenciaRevogarAcesso: (id: number): Promise<Oficial> =>
    http<Oficial>(`/inteligencia/acessos/${id}/revogar`, { method: 'POST' }),
}
