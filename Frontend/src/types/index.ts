// Tipos compartilhados do sistema DCE

export type StatusConta = 'PENDENTE' | 'ATIVO' | 'BLOQUEADO'
export type NivelAcesso = 1 | 2 | 3
export type StatusPrisao = 'EM_CUSTODIA' | 'LIBERADO' | 'FORAGIDO'
export type TipoRegistro = 'BOM_COMPORTAMENTO' | 'MAU_COMPORTAMENTO' | 'SOLITARIA'
export type NivelPericulosidade = 'BAIXO' | 'MODERADO' | 'ALTO'
export type NivelUrgencia = 'INFORMATIVO' | 'ALERTA' | 'URGENTE'

export const PATENTES_NIVEL_2 = [
  'Coronel',
  'Tenente Coronel',
  'Major',
  'Capitão',
  '1º Tenente',
  '2º Tenente',
  'Sub.Tenente',
  'Supervisor do Estado',
] as const

export const PATENTES_NIVEL_3 = [
  'Agente do Estado',
  '1º Sargento',
  '2º Sargento',
  'Cabo',
  '1º Soldado',
  '2º Soldado',
  'Recruta',
] as const

export const PATENTES_NIVEL_1 = ['COMANDO', 'Diretor Geral', 'Diretor Executivo'] as const

export const TODAS_PATENTES = [
  ...PATENTES_NIVEL_1,
  ...PATENTES_NIVEL_2,
  ...PATENTES_NIVEL_3,
] as const

/**
 * Setores do DCE. Substituem a antiga divisão por departamentos.
 * Todo novo recruta, ao ser aprovado, é direcionado automaticamente para SENTINELA.
 */
export const SETORES = ['GARRA', 'NEXUS', 'SENTINELA', 'ÁGUIA', 'ALPHA'] as const

export type Setor = (typeof SETORES)[number]

/** Setor atribuído automaticamente aos recrutas/novatos aprovados. */
export const SETOR_PADRAO_NOVATOS: Setor = 'SENTINELA'

/** Setor geral — Comando e Direção (nível de acesso 1). */
export const SETOR_GERAL: Setor = 'ALPHA'

export interface Oficial {
  id: number
  passaporte: string
  nome: string
  email: string
  /** Foto de perfil (rosto) em Base64/data URL. Opcional — definida na área do oficial. */
  fotoUrl?: string | null
  patente: string
  departamento: string
  nivelAcesso: NivelAcesso
  statusConta: StatusConta
  /** Permissão extra de recrutamento (independente do nível/patente). */
  recrutador?: boolean
  /** Permissão extra de acesso ao módulo de Inteligência (independente do nível/patente). */
  inteligencia?: boolean
  aprovadoPor: number | null
  respostasEdital?: string | null
  divisaoPretendida?: string | null
  criadoEm: string
  medalhas: Medalha[]
}

export interface Medalha {
  id: number
  nomeMedalha: string
  descricao: string
  icone: string | null
  dataConcessao: string
  concedidoPorNome: string
  concedidoPorPatente: string
}

export interface Aviso {
  id: number
  autorId: number
  autorNome: string
  autorPatente: string
  titulo: string
  mensagem: string
  imagemUrl: string | null
  nivelUrgencia: NivelUrgencia
  dataCriacao: string
}

export interface ChatMessage {
  id: number
  oficialId: number
  nomeOficial: string
  patente: string
  mensagem: string
  dataEnvio: string
}

export interface RegistroPonto {
  id: number
  oficialId: number
  nomeOficial: string
  patente: string
  entrada: string
  saida: string | null
  duracaoMinutos: number | null
}

export interface RankingPonto {
  oficialId: number
  nomeOficial: string
  patente: string
  totalMinutos: number
  totalTurnos: number
}

export interface Foragido {
  id: number
  passaporte: string
  nome: string
  fotoUrl: string | null
  crimes: string[]
  recompensa: number | null
}

export interface CodigoPenalArtigo {
  id: number
  artigo: string
  crime: string
  tornozeleira: boolean
  permiteFianca: boolean
  valorFianca: number
  tempoMeses: number
  valorMulta: number
  descricao: string
}

export interface CrimeCometido {
  artigoId: number
  artigo: string
  crime: string
  tempoMeses: number
  valorMulta: number
  valorFianca: number
  tornozeleira: boolean
  permiteFianca: boolean
}

export interface Detento {
  id: number
  passaporteDetento: string
  nomeDetento: string
  fotoUrl: string | null
  crimesCometidos: CrimeCometido[]
  tempoTotalMeses: number
  valorMultaTotal: number
  exigeTornozeleira: boolean
  permiteFianca: boolean
  recompensa: number | null
  destaqueProcurado: boolean
  statusPrisao: StatusPrisao
  policialCondutor: string | null
  oficialRegistrouId: number | null
  oficialRegistrouNome?: string | null
  dataEntrada: string
  previsaoSoltura: string | null
  nivelPericulosidade?: NivelPericulosidade
  emSolitaria?: boolean
  motivoSolitaria?: string | null
  terminoSolitaria?: string | null
}

export interface HistoricoComportamento {
  id: number
  detentoId: number
  tipoRegistro: TipoRegistro
  nivelPericulosidade: NivelPericulosidade | null
  emSolitaria: boolean
  motivoSolitaria: string | null
  terminoSolitaria: string | null
  descricao: string | null
  oficialResponsavelId: number | null
  oficialResponsavelNome?: string | null
  criadoEm: string
}

export interface LogAuditoria {
  id: number
  oficialId: number | null
  oficialNome?: string | null
  acao: string
  entidade: string
  entidadeId: number | null
  detalhe: string | null
  criadoEm: string
}

export interface Estatisticas {
  totalDetentos: number
  emCustodia: number
  liberados: number
  foragidos: number
  emSolitaria: number
  exigeTornozeleira: number
  oficiaisAtivos: number
  oficiaisPendentes: number
  totalArtigos: number
  totalOcorrencias: number
}

export interface LoginResponse {
  token: string
  oficial: Oficial
}

export interface PassagemPublica {
  id: number
  artigo: string
  crime: string
  tempoMeses: number
  multa: number
  dataEntrada: string
  statusPrisao: StatusPrisao
}

export interface FichaPublica {
  encontrado: boolean
  nome?: string
  passaporte?: string
  statusAtual?: 'EM_CUSTODIA' | 'LIBERADO' | 'FORAGIDO' | 'TORNOZELEIRA'
  fotoUrl?: string | null
  emSolitaria?: boolean
  nivelPericulosidade?: NivelPericulosidade
  totalMeses?: number
  totalMulta?: number
  passagens?: PassagemPublica[]
}

export interface VerificacaoPassaporte {
  existe: boolean
  emCustodia: boolean
  totalPassagens: number
  nome?: string | null
  fotoUrl?: string | null
  ultimaFichaId?: number | null
  statusPrisao?: StatusPrisao | null
  ultimaEntrada?: string | null
}

export interface ArtigoResumo {
  artigo: string
  crime: string
  ocorrencias: number
}

export interface FichaResumo {
  id: number
  numeroPrisioneiro: number
  nomeDetento: string
  passaporteDetento: string
  dataEntrada: string
  statusPrisao: StatusPrisao
  tempoTotalMeses: number
  valorMultaTotal: number
  exigeTornozeleira: boolean
  permiteFianca: boolean
  policialCondutor?: string | null
  oficialRegistrouNome?: string | null
  artigos: string[]
  crimes: string[]
}

export interface HistoricoFichas {
  nomeDetento: string
  passaporteDetento: string
  totalFichas: number
  totalMesesPena: number
  totalMultas: number
  artigos: ArtigoResumo[]
  fichas: FichaResumo[]
}

export interface PenalCalcResult {
  crimes: CrimeCometido[]
  tempoTotalMeses: number
  valorMultaTotal: number
  exigeTornozeleira: boolean
  permiteFianca: boolean
  valorFianca: number
  previsaoSoltura: Date
}

export type TipoDocumento = 'CERTIDAO' | 'ALVARA' | 'MANDADO'

export interface ArquivoSalvo {
  id: string
  nomeOriginal: string
  mimeType: string
  tamanhoBytes: number
  url: string
  criadoEm: string
}

export interface DocumentoEmitido {
  id: number
  protocolo: string
  tipo: TipoDocumento
  detentoId: number | null
  passaporteDetento: string
  nomeDetento: string
  statusSnapshot: string
  resumo?: string | null
  oficialEmissorId?: number | null
  oficialEmissorNome: string
  oficialEmissorPatente: string
  criadoEm: string
}

// ============================================================================
// MÓDULO DE INTELIGÊNCIA — central privada de registros de gangs e facções
// ============================================================================

export type SituacaoRegistro = 'ATIVO' | 'INATIVO' | 'EM_ANALISE' | 'ARQUIVADO'
export type CategoriaOrganizacao =
  | 'FACCAO'
  | 'GANGUE'
  | 'MILICIA'
  | 'CARTEL'
  | 'ORGANIZACAO_CRIMINOSA'
  | 'OUTRO'
export type GrauConfiabilidade = 'NAO_AVALIADA' | 'BAIXA' | 'MEDIA' | 'ALTA' | 'CONFIRMADA'
export type SituacaoVinculo = 'SUSPEITA' | 'EM_ANALISE' | 'DOCUMENTADO' | 'CONFIRMADO'
export type EntidadeInteligencia = 'ORGANIZACAO' | 'VINCULO' | 'EVIDENCIA' | 'ANOTACAO' | 'PERMISSAO'

export interface OrganizacaoResumo {
  id: number
  nome: string
  nomeAlternativo: string | null
  sigla: string | null
  cores: string[]
  areaAtuacao: string | null
  categoria: CategoriaOrganizacao
  situacao: SituacaoRegistro
  imagemUrl: string | null
  totalPessoas: number
  totalEvidencias: number
  totalAnotacoes: number
  criadoEm: string
  atualizadoEm: string
}

export interface OrganizacaoDetalhe extends OrganizacaoResumo {
  descricao: string | null
  observacoes: string | null
  criadoPorId: number | null
  criadoPorNome: string | null
}

export interface ResumoInteligencia {
  totalOrganizacoes: number
  registrosAtivos: number
  totalPessoasVinculadas: number
  totalEvidencias: number
  atualizadosRecentes: number
  ultimosRegistros: OrganizacaoResumo[]
  atualizadosRecentemente: OrganizacaoResumo[]
}

export interface Vinculo {
  id: number
  organizacaoId: number
  detentoId: number | null
  pessoaNome: string
  pessoaPassaporte: string | null
  descricao: string | null
  origemInformacao: string | null
  confiabilidade: GrauConfiabilidade
  situacao: SituacaoVinculo
  observacoes: string | null
  registradoPorId: number | null
  registradoPorNome: string | null
  criadoEm: string
  atualizadoEm: string
}

export interface PessoaBusca {
  detentoId: number | null
  passaporte: string
  nome: string
  fotoUrl: string | null
  emCustodia: boolean
  foragido: boolean
  totalFichas: number
}

export interface Evidencia {
  id: number
  organizacaoId: number
  nomeOriginal: string
  mimeType: string
  tamanhoBytes: number
  legenda: string | null
  descricao: string | null
  enviadoPorId: number | null
  enviadoPorNome: string | null
  criadoEm: string
  /** URL do endpoint privado que serve o binário (requer permissão do módulo). */
  url: string
}

export interface AnotacaoInteligencia {
  id: number
  organizacaoId: number
  titulo: string
  conteudo: string
  autorId: number | null
  autorNome: string | null
  autorPatente: string | null
  criadoEm: string
  atualizadoEm: string
  editado: boolean
}

export interface HistoricoInteligencia {
  id: number
  organizacaoId: number | null
  entidade: EntidadeInteligencia
  entidadeId: number | null
  acao: string
  detalhe: string | null
  oficialId: number | null
  oficialNome: string | null
  criadoEm: string
}

/** Rótulos das situações de registro (organização). */
export const SITUACOES_REGISTRO: { value: SituacaoRegistro; label: string }[] = [
  { value: 'ATIVO', label: 'Ativo' },
  { value: 'EM_ANALISE', label: 'Em análise' },
  { value: 'INATIVO', label: 'Inativo' },
  { value: 'ARQUIVADO', label: 'Arquivado' },
]

/** Rótulos das categorias de organização criminosa. */
export const CATEGORIAS_ORGANIZACAO: { value: CategoriaOrganizacao; label: string }[] = [
  { value: 'FACCAO', label: 'Facção' },
  { value: 'GANGUE', label: 'Gangue' },
  { value: 'MILICIA', label: 'Milícia' },
  { value: 'CARTEL', label: 'Cartel' },
  { value: 'ORGANIZACAO_CRIMINOSA', label: 'Organização Criminosa' },
  { value: 'OUTRO', label: 'Outro' },
]

/** Rótulos do grau de confiabilidade da informação. */
export const GRAUS_CONFIABILIDADE: { value: GrauConfiabilidade; label: string }[] = [
  { value: 'NAO_AVALIADA', label: 'Não avaliada' },
  { value: 'BAIXA', label: 'Baixa' },
  { value: 'MEDIA', label: 'Média' },
  { value: 'ALTA', label: 'Alta' },
  { value: 'CONFIRMADA', label: 'Confirmada' },
]

/** Rótulos da situação do vínculo pessoa↔organização. */
export const SITUACOES_VINCULO: { value: SituacaoVinculo; label: string }[] = [
  { value: 'SUSPEITA', label: 'Suspeita' },
  { value: 'EM_ANALISE', label: 'Em análise' },
  { value: 'DOCUMENTADO', label: 'Documentado' },
  { value: 'CONFIRMADO', label: 'Confirmado' },
]

/** Paleta sugerida de cores para identificação de facções (basta clicar para adicionar). */
export const PALETA_FACCAO: string[] = [
  '#e11d48',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#ca8a04',
  '#65a30d',
  '#16a34a',
  '#059669',
  '#0891b2',
  '#2563eb',
  '#4f46e5',
  '#7c3aed',
  '#9333ea',
  '#c026d3',
  '#db2777',
  '#0f172a',
  '#334155',
  '#64748b',
  '#e2e5ec',
  '#ffffff',
]
