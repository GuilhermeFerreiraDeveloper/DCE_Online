import type {
  CodigoPenalArtigo,
  Detento,
  DocumentoEmitido,
  Estatisticas,
  FichaPublica,
  HistoricoComportamento,
  HistoricoFichas,
  LogAuditoria,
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
  OrganizacaoDetalhe,
  OrganizacaoResumo,
  ResumoInteligencia,
  Vinculo,
  PessoaBusca,
  Evidencia,
  AnotacaoInteligencia,
  HistoricoInteligencia,
  EntidadeInteligencia,
  CategoriaOrganizacao,
  SituacaoRegistro,
  GrauConfiabilidade,
  SituacaoVinculo,
} from '@/types'
import { SETORES, SETOR_GERAL, SETOR_PADRAO_NOVATOS, type Setor } from '@/types'
import { gerarId } from '@/utils/format'
import { calcularPena } from '@/utils/penal'
import {
  DEMO_CODIGO_PENAL,
  DEMO_DETENTOS,
  DEMO_HISTORICO,
  DEMO_INTELIGENCIA_ANOTACOES,
  DEMO_INTELIGENCIA_HISTORICO,
  DEMO_INTELIGENCIA_ORGS,
  DEMO_INTELIGENCIA_VINCULOS,
  DEMO_LOGS,
  DEMO_OFICIAIS,
  DEMO_SENHAS,
} from './demoData'

// ============================================================================
// MODO DEMONSTRAÇÃO — banco em memória com persistência em localStorage
// ============================================================================

interface DemoDB {
  oficiais: Oficial[]
  detentos: Detento[]
  historico: HistoricoComportamento[]
  logs: LogAuditoria[]
  codigoPenal: CodigoPenalArtigo[]
  senhas: Record<string, string>
  avisos: Aviso[]
  chat: ChatMessage[]
  ponto: RegistroPonto[]
  medalhas: Medalha[]
  documentos: DocumentoEmitido[]
  // Módulo de Inteligência
  organizacoesInteligencia: OrganizacaoDetalhe[]
  inteligenciaVinculos: Vinculo[]
  inteligenciaEvidencias: Evidencia[]
  inteligenciaAnotacoes: AnotacaoInteligencia[]
  inteligenciaHistorico: HistoricoInteligencia[]
}

const STORAGE_KEY = 'dce_demo_db_v2'
const LATENCY = 180

function seed(): DemoDB {
  return {
    oficiais: structuredClone(DEMO_OFICIAIS),
    detentos: structuredClone(DEMO_DETENTOS),
    historico: structuredClone(DEMO_HISTORICO),
    logs: structuredClone(DEMO_LOGS),
    codigoPenal: structuredClone(DEMO_CODIGO_PENAL),
    senhas: { ...DEMO_SENHAS },
    avisos: [],
    chat: [],
    ponto: [],
    medalhas: [],
    documentos: [],
    organizacoesInteligencia: structuredClone(DEMO_INTELIGENCIA_ORGS),
    inteligenciaVinculos: structuredClone(DEMO_INTELIGENCIA_VINCULOS),
    inteligenciaEvidencias: [],
    inteligenciaAnotacoes: structuredClone(DEMO_INTELIGENCIA_ANOTACOES),
    inteligenciaHistorico: structuredClone(DEMO_INTELIGENCIA_HISTORICO),
  }
}

let db: DemoDB = load()

function load(): DemoDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoDB>
      const base = seed()
      const merged: DemoDB = {
        ...base,
        ...parsed,
        documentos: parsed.documentos ?? [],
        organizacoesInteligencia: parsed.organizacoesInteligencia ?? base.organizacoesInteligencia,
        inteligenciaVinculos: parsed.inteligenciaVinculos ?? base.inteligenciaVinculos,
        inteligenciaEvidencias: parsed.inteligenciaEvidencias ?? [],
        inteligenciaAnotacoes: parsed.inteligenciaAnotacoes ?? base.inteligenciaAnotacoes,
        inteligenciaHistorico: parsed.inteligenciaHistorico ?? base.inteligenciaHistorico,
      }
      migrarSetores(merged)
      persist(merged)
      return merged
    }
  } catch {
    /* ignora e re-semeia */
  }
  const fresh = seed()
  persist(fresh)
  return fresh
}

/** Normaliza setores de dados antigos do demo (valores legados de "departamento"). */
function migrarSetores(dados: DemoDB) {
  for (const o of dados.oficiais) {
    if (o.nivelAcesso === 1) o.departamento = SETOR_GERAL
    else if (!SETORES.includes(o.departamento as Setor)) o.departamento = SETOR_PADRAO_NOVATOS
  }
}

function persist(next: DemoDB = db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* localStorage indisponível */
  }
}

/** Restaura o banco de demonstração para o estado inicial. */
export function resetDemoDB() {
  db = seed()
  persist()
}

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), LATENCY))
}

function oficialAtual(): Oficial {
  try {
    const raw = localStorage.getItem('dce_user')
    if (raw) return JSON.parse(raw) as Oficial
  } catch {
    /* fallback */
  }
  return db.oficiais[0]
}

function nomeOficial(id: number | null): string | null {
  if (!id) return null
  return db.oficiais.find((o) => o.id === id)?.nome ?? null
}

function registrarLog(
  oficial: { id: number; nome: string } | null,
  acao: string,
  entidade: string,
  entidadeId: number | null,
  detalhe: string,
) {
  db.logs.unshift({
    id: gerarId(),
    oficialId: oficial?.id ?? null,
    oficialNome: oficial?.nome ?? 'Sistema',
    acao,
    entidade,
    entidadeId,
    detalhe,
    criadoEm: new Date().toISOString(),
  })
  db.logs = db.logs.slice(0, 200)
}

function solitariaAtiva(d: Detento): boolean {
  if (d.statusPrisao !== 'EM_CUSTODIA' || !d.emSolitaria) return false
  if (!d.terminoSolitaria) return true
  return new Date(d.terminoSolitaria).getTime() > Date.now()
}

function enriquecer(d: Detento): Detento {
  const emSolitaria = solitariaAtiva(d)
  return {
    ...d,
    emSolitaria,
    motivoSolitaria: emSolitaria ? d.motivoSolitaria ?? null : null,
    terminoSolitaria: emSolitaria ? d.terminoSolitaria ?? null : null,
    oficialRegistrouNome: nomeOficial(d.oficialRegistrouId),
  }
}

// ----------------------------- Autenticação --------------------------------

export async function demoLogin(identificador: string, senha: string) {
  const id = identificador.trim().toLowerCase()
  const oficial = db.oficiais.find(
    (o) => o.email.toLowerCase() === id || o.passaporte === identificador.trim(),
  )
  if (!oficial) throw new DemoError('Credenciais inválidas. Verifique os dados informados.', 401)
  const senhaValida = db.senhas[oficial.passaporte] === senha
  if (!senhaValida) throw new DemoError('Credenciais inválidas. Verifique os dados informados.', 401)
  if (oficial.statusConta === 'PENDENTE')
    throw new DemoError('Sua conta ainda está PENDENTE de aprovação pelo Comando.', 403)
  if (oficial.statusConta === 'BLOQUEADO')
    throw new DemoError('Sua conta está BLOQUEADA. Procure o Comando do DCE.', 403)
  return { token: `demo.${oficial.id}.${Date.now()}`, oficial }
}

export async function demoMe(): Promise<Oficial> {
  const atual = oficialAtual()
  const found = db.oficiais.find((o) => o.id === atual.id) ?? atual
  return delay({ ...found })
}

export async function demoRegister(payload: {
  passaporte: string
  nome: string
  email: string
  departamento: string
  senha: string
  respostasEdital?: string
  divisaoPretendida?: string
}) {
  const passaporte = payload.passaporte.trim()
  const email = payload.email.trim().toLowerCase()
  if (db.oficiais.some((o) => o.passaporte === passaporte))
    throw new DemoError('Já existe uma solicitação com este Passaporte.', 409)
  if (db.oficiais.some((o) => o.email.toLowerCase() === email))
    throw new DemoError('Já existe uma solicitação com este E-mail.', 409)

  const novo: Oficial = {
    id: gerarId(),
    passaporte,
    nome: payload.nome.trim(),
    email,
    patente: 'Recruta',
    departamento: payload.departamento,
    nivelAcesso: 3,
    statusConta: 'PENDENTE',
    aprovadoPor: null,
    respostasEdital: payload.respostasEdital ?? null,
    divisaoPretendida: payload.divisaoPretendida ?? null,
    criadoEm: new Date().toISOString(),
    medalhas: [],
  }
  db.oficiais.push(novo)
  db.senhas[passaporte] = payload.senha
  persist()
  return delay({ ok: true })
}

export async function demoAlterarSenha(
  oficial: Oficial,
  senhaAtual: string,
  novaSenha: string,
): Promise<{ ok: boolean }> {
  const alvo = db.oficiais.find((o) => o.passaporte === oficial.passaporte)
  if (!alvo) throw new DemoError('Oficial não encontrado.', 404)
  if (db.senhas[alvo.passaporte] !== senhaAtual)
    throw new DemoError('A senha atual está incorreta.', 400)
  if (senhaAtual === novaSenha)
    throw new DemoError('A nova senha deve ser diferente da atual.', 400)
  db.senhas[alvo.passaporte] = novaSenha
  persist()
  return delay({ ok: true })
}

export async function demoAtualizarPerfil(oficial: Oficial, fotoUrl: string | null): Promise<Oficial> {
  const alvo = db.oficiais.find((o) => o.passaporte === oficial.passaporte)
  if (!alvo) throw new DemoError('Oficial não encontrado.', 404)
  alvo.fotoUrl = fotoUrl && fotoUrl.trim() ? fotoUrl.trim() : null
  persist()
  return delay({ ...alvo })
}

// --------------------------- Consulta pública ------------------------------

export async function demoFichaPublica(passaporte: string): Promise<FichaPublica> {
  const fichas = db.detentos
    .filter((d) => d.passaporteDetento === passaporte.trim())
    .sort((a, b) => +new Date(b.dataEntrada) - +new Date(a.dataEntrada))

  if (fichas.length === 0) return delay({ encontrado: false })

  const atual = enriquecer(fichas[0])
  const status = atual.emSolitaria ? 'EM_CUSTODIA' : atual.statusPrisao
  const statusAtual: FichaPublica['statusAtual'] =
    status === 'EM_CUSTODIA' && atual.exigeTornozeleira ? 'TORNOZELEIRA' : status

  return delay({
    encontrado: true,
    nome: atual.nomeDetento,
    passaporte: atual.passaporteDetento,
    fotoUrl: atual.fotoUrl,
    emSolitaria: atual.emSolitaria,
    nivelPericulosidade: atual.nivelPericulosidade,
    statusAtual,
    totalMeses: fichas.reduce((s, f) => s + f.tempoTotalMeses, 0),
    totalMulta: fichas.reduce((s, f) => s + f.valorMultaTotal, 0),
    passagens: fichas.map((f) => ({
      id: f.id,
      artigo: f.crimesCometidos.map((c) => c.artigo).join(', ') || '—',
      crime: f.crimesCometidos.map((c) => c.crime).join(' • ') || '—',
      tempoMeses: f.tempoTotalMeses,
      multa: f.valorMultaTotal,
      dataEntrada: f.dataEntrada,
      statusPrisao: f.statusPrisao,
    })),
  })
}

// ------------------------------- Detentos ----------------------------------

export async function demoVerificarPassaporte(passaporte: string): Promise<VerificacaoPassaporte> {
  const fichas = db.detentos
    .filter((d) => d.passaporteDetento === passaporte.trim())
    .sort((a, b) => +new Date(b.dataEntrada) - +new Date(a.dataEntrada))

  if (fichas.length === 0) return delay({ existe: false, emCustodia: false, totalPassagens: 0 })

  const atual = fichas[0]
  return delay({
    existe: true,
    emCustodia: atual.statusPrisao === 'EM_CUSTODIA',
    totalPassagens: fichas.length,
    nome: atual.nomeDetento,
    fotoUrl: atual.fotoUrl,
    ultimaFichaId: atual.id,
    statusPrisao: atual.statusPrisao,
    ultimaEntrada: atual.dataEntrada,
  })
}

export async function demoHistoricoFichas(passaporte: string): Promise<HistoricoFichas | null> {
  const fichas = db.detentos
    .filter((d) => d.passaporteDetento === passaporte.trim())
    .sort((a, b) => +new Date(a.dataEntrada) - +new Date(b.dataEntrada))

  if (fichas.length === 0) return delay(null)

  const contagem = new Map<string, { artigo: string; crime: string; ocorrencias: number }>()
  for (const f of fichas) {
    for (const c of f.crimesCometidos) {
      const atual = contagem.get(c.artigo)
      if (atual) {
        atual.ocorrencias += 1
      } else {
        contagem.set(c.artigo, { artigo: c.artigo, crime: c.crime, ocorrencias: 1 })
      }
    }
  }

  const artigos = [...contagem.values()].sort((a, b) => b.ocorrencias - a.ocorrencias)
  const lista = fichas
    .map((f, i) => ({
      id: f.id,
      numeroPrisioneiro: i + 1,
      nomeDetento: f.nomeDetento,
      passaporteDetento: f.passaporteDetento,
      dataEntrada: f.dataEntrada,
      statusPrisao: f.statusPrisao,
      tempoTotalMeses: f.tempoTotalMeses,
      valorMultaTotal: f.valorMultaTotal,
      exigeTornozeleira: f.exigeTornozeleira,
      permiteFianca: f.permiteFianca,
      policialCondutor: f.policialCondutor,
      oficialRegistrouNome: nomeOficial(f.oficialRegistrouId ?? null),
      artigos: f.crimesCometidos.map((c) => c.artigo),
      crimes: f.crimesCometidos.map((c) => c.crime),
    }))
    .sort((a, b) => +new Date(b.dataEntrada) - +new Date(a.dataEntrada))

  return delay({
    nomeDetento: fichas[0].nomeDetento,
    passaporteDetento: passaporte.trim(),
    totalFichas: fichas.length,
    totalMesesPena: fichas.reduce((acc, f) => acc + f.tempoTotalMeses, 0),
    totalMultas: fichas.reduce((acc, f) => acc + f.valorMultaTotal, 0),
    artigos,
    fichas: lista,
  })
}

export async function demoListarDetentos(busca = ''): Promise<Detento[]> {
  const termo = busca.trim().toLowerCase()
  const lista = db.detentos
    .filter(
      (d) =>
        !termo ||
        d.nomeDetento.toLowerCase().includes(termo) ||
        d.passaporteDetento.includes(termo),
    )
    .sort((a, b) => {
      const ordem = { EM_CUSTODIA: 0, FORAGIDO: 1, LIBERADO: 2 }
      return ordem[a.statusPrisao] - ordem[b.statusPrisao]
    })
    .map(enriquecer)
  return delay(lista)
}

export async function demoObterDetento(id: number): Promise<Detento | null> {
  const d = db.detentos.find((x) => x.id === id)
  return delay(d ? enriquecer(d) : null)
}

export async function demoCriarDetento(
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
): Promise<Detento> {
  const passaporte = payload.passaporteDetento.trim()
  if (db.detentos.some((d) => d.passaporteDetento === passaporte && d.statusPrisao === 'EM_CUSTODIA')) {
    throw new DemoError('Este cidadão já possui uma ficha ativa (EM_CUSTODIA).', 409)
  }

  const ids = [...new Set(payload.artigoIds)]
  const artigos = db.codigoPenal.filter((a) => ids.includes(a.id))
  const calc = calcularPena(artigos)
  const novo: Detento = {
    id: gerarId(),
    passaporteDetento: passaporte,
    nomeDetento: payload.nomeDetento.trim(),
    fotoUrl: payload.fotoUrl,
    crimesCometidos: calc.crimes,
    tempoTotalMeses: calc.tempoTotalMeses,
    valorMultaTotal: calc.valorMultaTotal,
    exigeTornozeleira: calc.exigeTornozeleira,
    permiteFianca: calc.permiteFianca,
    recompensa: payload.recompensa ?? null,
    destaqueProcurado: payload.destaqueProcurado ?? false,
    statusPrisao: 'EM_CUSTODIA',
    policialCondutor: payload.policialCondutor,
    oficialRegistrouId: oficial.id,
    dataEntrada: new Date().toISOString(),
    previsaoSoltura: calc.previsaoSoltura.toISOString(),
    nivelPericulosidade: payload.nivelPericulosidade,
    emSolitaria: false,
  }
  db.detentos.unshift(novo)
  registrarLog(
    oficial,
    'CRIACAO_DETENTO',
    'detentos',
    novo.id,
    `Registrou a entrada de ${novo.nomeDetento} (Passaporte ${novo.passaporteDetento}).`,
  )
  persist()
  return delay(enriquecer(novo))
}

export async function demoAtualizarDetento(
  id: number,
  payload: Partial<Detento> & { artigoIds?: number[] },
  oficial: { id: number; nome: string },
): Promise<Detento | null> {
  const d = db.detentos.find((x) => x.id === id)
  if (!d) return delay(null)
  const { artigoIds, ...campos } = payload
  Object.assign(d, campos)
  if (d.statusPrisao !== 'FORAGIDO') {
    d.destaqueProcurado = false
    d.recompensa = null
  }
  if (artigoIds && artigoIds.length > 0) {
    const artigos = db.codigoPenal.filter((a) => [...new Set(artigoIds)].includes(a.id))
    const calc = calcularPena(artigos, new Date(d.dataEntrada))
    d.crimesCometidos = calc.crimes
    d.tempoTotalMeses = calc.tempoTotalMeses
    d.valorMultaTotal = calc.valorMultaTotal
    d.exigeTornozeleira = calc.exigeTornozeleira
    d.permiteFianca = calc.permiteFianca
    d.previsaoSoltura = calc.previsaoSoltura.toISOString()
  }
  registrarLog(oficial, 'EDICAO_DETENTO', 'detentos', id, `Editou a ficha de ${d.nomeDetento}.`)
  persist()
  return delay(enriquecer(d))
}

export async function demoDarBaixa(
  id: number,
  motivo: string,
  oficial: { id: number; nome: string },
): Promise<Detento | null> {
  const d = db.detentos.find((x) => x.id === id)
  if (!d) return delay(null)
  d.statusPrisao = 'LIBERADO'
  d.emSolitaria = false
  d.motivoSolitaria = null
  d.terminoSolitaria = null
  registrarLog(oficial, 'BAIXA_DETENTO', 'detentos', id, `Concedeu liberdade a ${d.nomeDetento}. Motivo: ${motivo}`)
  persist()
  return delay(enriquecer(d))
}

export async function demoExcluirDetento(id: number, oficial: { id: number; nome: string }) {
  const d = db.detentos.find((x) => x.id === id)
  db.detentos = db.detentos.filter((x) => x.id !== id)
  db.historico = db.historico.filter((h) => h.detentoId !== id)
  if (d) registrarLog(oficial, 'EXCLUSAO_DETENTO', 'detentos', id, `Excluiu a ficha de ${d.nomeDetento}.`)
  persist()
  return delay({ ok: true })
}

// --------------------- Comportamento / Solitária ---------------------------

export async function demoRegistrarComportamento(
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
): Promise<HistoricoComportamento | null> {
  const d = db.detentos.find((x) => x.id === detentoId)
  if (!d) return delay(null)

  const registro: HistoricoComportamento = {
    id: gerarId(),
    detentoId,
    tipoRegistro: payload.tipoRegistro,
    nivelPericulosidade: payload.nivelPericulosidade,
    emSolitaria: payload.emSolitaria,
    motivoSolitaria: payload.motivoSolitaria ?? null,
    terminoSolitaria: payload.terminoSolitaria ?? null,
    descricao: payload.descricao ?? null,
    oficialResponsavelId: oficial.id,
    oficialResponsavelNome: oficial.nome,
    criadoEm: new Date().toISOString(),
  }
  db.historico.unshift(registro)

  d.nivelPericulosidade = payload.nivelPericulosidade
  if (payload.tipoRegistro === 'SOLITARIA' || payload.emSolitaria) {
    d.emSolitaria = true
    d.motivoSolitaria = payload.motivoSolitaria ?? d.motivoSolitaria ?? null
    d.terminoSolitaria = payload.terminoSolitaria ?? null
  } else {
    d.emSolitaria = false
    d.motivoSolitaria = null
    d.terminoSolitaria = null
  }

  registrarLog(
    oficial,
    'REGISTRO_COMPORTAMENTO',
    'historico_comportamento',
    registro.id,
    `Registrou ${payload.tipoRegistro} para ${d.nomeDetento}.`,
  )
  persist()
  return delay(registro)
}

export async function demoObterHistorico(detentoId: number): Promise<HistoricoComportamento[]> {
  const lista = db.historico
    .filter((h) => h.detentoId === detentoId)
    .map((h) => ({ ...h, oficialResponsavelNome: nomeOficial(h.oficialResponsavelId) }))
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
  return delay(lista)
}

// ------------------------------- Oficiais ----------------------------------

export async function demoListarOficiais(): Promise<Oficial[]> {
  return delay([...db.oficiais].sort((a, b) => a.nivelAcesso - b.nivelAcesso))
}

export async function demoListarPendentes(): Promise<Oficial[]> {
  return delay(db.oficiais.filter((o) => o.statusConta === 'PENDENTE'))
}

export async function demoAprovarOficial(
  id: number,
  dados: { patente: string; nivelAcesso: number },
  aprovador: { id: number; nome: string },
): Promise<Oficial | null> {
  const o = db.oficiais.find((x) => x.id === id)
  if (!o) return delay(null)
  o.statusConta = 'ATIVO'
  o.patente = dados.patente
  o.nivelAcesso = dados.nivelAcesso as Oficial['nivelAcesso']
  // Recrutas/novatos (Níveis 2 e 3) vão para SENTINELA; o Comando (Nível 1) vai para o setor geral ALPHA.
  o.departamento = o.nivelAcesso === 1 ? SETOR_GERAL : SETOR_PADRAO_NOVATOS
  o.aprovadoPor = aprovador.id
  registrarLog(aprovador, 'APROVACAO_CADASTRO', 'oficiais', id, `Aprovou ${o.nome} como ${o.patente} (Nível ${o.nivelAcesso}).`)
  persist()
  return delay(o)
}

export async function demoRecusarOficial(id: number, aprovador: { id: number; nome: string }) {
  const o = db.oficiais.find((x) => x.id === id)
  db.oficiais = db.oficiais.filter((x) => x.id !== id)
  if (o) registrarLog(aprovador, 'RECUSA_CADASTRO', 'oficiais', id, `Recusou a solicitação de ${o.nome}.`)
  persist()
  return delay({ ok: true })
}

export async function demoAtualizarOficial(
  id: number,
  patch: Partial<Pick<Oficial, 'patente' | 'nivelAcesso' | 'departamento' | 'statusConta'>>,
  autor: { id: number; nome: string },
): Promise<Oficial | null> {
  const o = db.oficiais.find((x) => x.id === id)
  if (!o) return delay(null)
  Object.assign(o, patch)
  // Oficiais de Nível 1 (Comando/Direção) pertencem sempre ao setor geral ALPHA.
  if (o.nivelAcesso === 1) o.departamento = SETOR_GERAL
  registrarLog(autor, 'ALTERACAO_OFICIAL', 'oficiais', id, `Atualizou o cadastro de ${o.nome}.`)
  persist()
  return delay(o)
}

export async function demoExcluirOficial(id: number, autor: { id: number; nome: string }) {
  const o = db.oficiais.find((x) => x.id === id)
  db.oficiais = db.oficiais.filter((x) => x.id !== id)
  if (o) registrarLog(autor, 'EXCLUSAO_OFICIAL', 'oficiais', id, `Excluiu o cadastro de ${o.nome}.`)
  persist()
  return delay({ ok: true })
}

// ----------------------------- Código Penal --------------------------------

export async function demoListarCodigoPenal(): Promise<CodigoPenalArtigo[]> {
  return delay([...db.codigoPenal].sort((a, b) => a.id - b.id))
}

export async function demoCriarArtigo(
  payload: Omit<CodigoPenalArtigo, 'id'>,
  autor: { id: number; nome: string },
): Promise<CodigoPenalArtigo> {
  const novo: CodigoPenalArtigo = { ...payload, id: gerarId() }
  db.codigoPenal.push(novo)
  registrarLog(autor, 'CRIACAO_ARTIGO', 'codigo_penal', novo.id, `Criou o artigo ${novo.artigo} — ${novo.crime}.`)
  persist()
  return delay(novo)
}

export async function demoAtualizarArtigo(
  id: number,
  payload: Omit<CodigoPenalArtigo, 'id'>,
  autor: { id: number; nome: string },
): Promise<CodigoPenalArtigo | null> {
  const a = db.codigoPenal.find((x) => x.id === id)
  if (!a) return delay(null)
  Object.assign(a, payload)
  registrarLog(autor, 'EDICAO_ARTIGO', 'codigo_penal', id, `Editou o artigo ${a.artigo}.`)
  persist()
  return delay(a)
}

export async function demoExcluirArtigo(id: number, autor: { id: number; nome: string }) {
  const a = db.codigoPenal.find((x) => x.id === id)
  db.codigoPenal = db.codigoPenal.filter((x) => x.id !== id)
  if (a) registrarLog(autor, 'EXCLUSAO_ARTIGO', 'codigo_penal', id, `Excluiu o artigo ${a.artigo}.`)
  persist()
  return delay({ ok: true })
}

// ----------------------- Auditoria & Estatísticas --------------------------

export async function demoListarAuditoria(): Promise<LogAuditoria[]> {
  return delay(db.logs.map((l) => ({ ...l, oficialNome: l.oficialNome ?? nomeOficial(l.oficialId) })))
}

export async function demoEstatisticas(): Promise<Estatisticas> {
  const estatisticas: Estatisticas = {
    totalDetentos: db.detentos.length,
    emCustodia: db.detentos.filter((d) => d.statusPrisao === 'EM_CUSTODIA').length,
    liberados: db.detentos.filter((d) => d.statusPrisao === 'LIBERADO').length,
    foragidos: db.detentos.filter((d) => d.statusPrisao === 'FORAGIDO').length,
    emSolitaria: db.detentos.filter((d) => solitariaAtiva(d)).length,
    exigeTornozeleira: db.detentos.filter((d) => d.exigeTornozeleira).length,
    oficiaisAtivos: db.oficiais.filter((o) => o.statusConta === 'ATIVO').length,
    oficiaisPendentes: db.oficiais.filter((o) => o.statusConta === 'PENDENTE').length,
    totalArtigos: db.codigoPenal.length,
    totalOcorrencias: db.historico.length,
  }
  return delay(estatisticas)
}

// --- Mural de Avisos ---
export function demoAvisos(): Promise<Aviso[]> {
  return delay(db.avisos)
}

export function demoPostAviso(payload: {
  titulo: string
  mensagem: string
  imagemUrl?: string
  nivelUrgencia: string
}): Promise<Aviso> {
  const autor = oficialAtual()
  const novo: Aviso = {
    id: gerarId(),
    autorId: autor.id,
    autorNome: autor.nome,
    autorPatente: autor.patente,
    titulo: payload.titulo,
    mensagem: payload.mensagem,
    imagemUrl: payload.imagemUrl || null,
    nivelUrgencia: payload.nivelUrgencia as Aviso['nivelUrgencia'],
    dataCriacao: new Date().toISOString(),
  }
  db.avisos.unshift(novo)
  persist()
  return delay(novo)
}

export function demoExcluirAviso(id: number): Promise<{ ok: boolean }> {
  db.avisos = db.avisos.filter((a) => a.id !== id)
  persist()
  return delay({ ok: true })
}

// --- Chat (histórico preservado) ---
export function demoChat(): Promise<ChatMessage[]> {
  return delay([...db.chat].slice(-200))
}

export function demoPostChatMessage(mensagem: string): Promise<ChatMessage> {
  const autor = oficialAtual()
  const novo: ChatMessage = {
    id: gerarId(),
    oficialId: autor.id,
    nomeOficial: autor.nome,
    patente: autor.patente,
    mensagem,
    dataEnvio: new Date().toISOString(),
  }
  db.chat.push(novo)
  persist()
  return delay(novo)
}

// --- Bate-Ponto ---
export function demoMeuPontoAtivo(): Promise<RegistroPonto | null> {
  const autor = oficialAtual()
  const ponto = db.ponto.find((p) => p.oficialId === autor.id && !p.saida) ?? null
  return delay(ponto)
}

export function demoIniciarPonto(): Promise<RegistroPonto> {
  const autor = oficialAtual()
  const aberto = db.ponto.find((p) => p.oficialId === autor.id && !p.saida)
  if (aberto) throw new DemoError('Você já possui um plantão ativo.', 409)
  const novo: RegistroPonto = {
    id: gerarId(),
    oficialId: autor.id,
    nomeOficial: autor.nome,
    patente: autor.patente,
    entrada: new Date().toISOString(),
    saida: null,
    duracaoMinutos: null,
  }
  db.ponto.push(novo)
  persist()
  return delay(novo)
}

export function demoEncerrarPonto(): Promise<RegistroPonto> {
  const autor = oficialAtual()
  const ponto = db.ponto.find((p) => p.oficialId === autor.id && !p.saida)
  if (!ponto) throw new DemoError('Nenhum plantão ativo encontrado.', 400)
  ponto.saida = new Date().toISOString()
  ponto.duracaoMinutos = Math.max(
    0,
    Math.floor((new Date(ponto.saida).getTime() - new Date(ponto.entrada).getTime()) / 60000),
  )
  persist()
  return delay(ponto)
}

export function demoPontoAtivos(): Promise<RegistroPonto[]> {
  return delay(db.ponto.filter((p) => !p.saida))
}

export function demoPontoRanking(): Promise<RankingPonto[]> {
  const mapa = new Map<number, RankingPonto>()
  for (const p of db.ponto.filter((x) => x.saida)) {
    const atual = mapa.get(p.oficialId) ?? {
      oficialId: p.oficialId,
      nomeOficial: p.nomeOficial,
      patente: p.patente,
      totalMinutos: 0,
      totalTurnos: 0,
    }
    atual.totalMinutos += p.duracaoMinutos ?? 0
    atual.totalTurnos += 1
    mapa.set(p.oficialId, atual)
  }
  return delay([...mapa.values()].sort((a, b) => b.totalMinutos - a.totalMinutos))
}

// --- Medalhas ---
export function demoConcederMedalha(
  oficialId: number,
  payload: { nomeMedalha: string; descricao: string; icone?: string },
): Promise<Medalha> {
  const autor = oficialAtual()
  const nova: Medalha = {
    id: gerarId(),
    nomeMedalha: payload.nomeMedalha,
    descricao: payload.descricao,
    icone: payload.icone ?? null,
    dataConcessao: new Date().toISOString(),
    concedidoPorNome: autor.nome,
    concedidoPorPatente: autor.patente,
  }
  const oficial = db.oficiais.find((o) => o.id === oficialId)
  if (oficial) {
    if (!oficial.medalhas) oficial.medalhas = []
    oficial.medalhas.push(nova)
  }
  persist()
  return delay(nova)
}

// --- Documentos Emitidos ---
export function demoEmitirDocumento(payload: {
  tipo: TipoDocumento
  detentoId?: number | null
  passaporteDetento: string
  nomeDetento: string
  statusSnapshot: string
  resumo?: string | null
}): Promise<DocumentoEmitido> {
  const usuarioLogado = (() => {
    try {
      const raw = localStorage.getItem('dce_user')
      return raw ? (JSON.parse(raw) as Oficial) : null
    } catch {
      return null
    }
  })()

  const doc: DocumentoEmitido = {
    id: gerarId(),
    protocolo: `DCE-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`,
    tipo: payload.tipo,
    detentoId: payload.detentoId ?? null,
    passaporteDetento: payload.passaporteDetento,
    nomeDetento: payload.nomeDetento,
    statusSnapshot: payload.statusSnapshot,
    resumo: payload.resumo ?? null,
    oficialEmissorId: usuarioLogado?.id ?? null,
    oficialEmissorNome: usuarioLogado?.nome ?? 'Portal Público DCE',
    oficialEmissorPatente: usuarioLogado?.patente ?? 'Consulta Pública',
    criadoEm: new Date().toISOString(),
  }
  db.documentos.unshift(doc)
  persist()
  return delay(doc)
}

export function demoListarDocumentos(passaporte?: string): Promise<DocumentoEmitido[]> {
  const lista = passaporte
    ? db.documentos.filter((d) => d.passaporteDetento === passaporte.trim())
    : db.documentos
  return delay(lista.slice(0, 100))
}

export function demoDocumentosDetento(detentoId: number): Promise<DocumentoEmitido[]> {
  const detento = db.detentos.find((d) => d.id === detentoId)
  return delay(
    db.documentos.filter(
      (doc) => doc.detentoId === detentoId || (detento && doc.passaporteDetento === detento.passaporteDetento),
    ),
  )
}

export function demoValidarDocumento(protocolo: string): Promise<DocumentoEmitido> {
  const alvo = protocolo.trim().toUpperCase()
  const doc = db.documentos.find((d) => d.protocolo.toUpperCase() === alvo)
  if (!doc) throw new DemoError('Protocolo de documento não encontrado.', 404)
  return delay(doc)
}

// --- Foragidos ---
export function demoForagidos(): Promise<Foragido[]> {
  const foragidos = db.detentos
    .filter((d) => d.statusPrisao === 'FORAGIDO' && d.destaqueProcurado)
    .sort((a, b) => (b.recompensa ?? 0) - (a.recompensa ?? 0))
    .slice(0, 5)
    .map((d) => ({
      id: d.id,
      passaporte: d.passaporteDetento,
      nome: d.nomeDetento,
      fotoUrl: d.fotoUrl,
      crimes: d.crimesCometidos.map((c) => c.crime),
      recompensa: d.recompensa,
    }))
  return delay(foragidos)
}

// ============================================================================
// MÓDULO DE INTELIGÊNCIA — central privada de registros (modo demonstração)
// Espelha as regras do InteligenciaController.cs (contagens, histórico,
// permissões de exclusão/edição e validação de evidências).
// ============================================================================

const TAMANHO_MAXIMO_EVIDENCIA = 5 * 1024 * 1024 // 5 MB
const MIMES_EVIDENCIA = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
const EXTENSOES_EVIDENCIA = ['JPG', 'JPEG', 'PNG', 'WEBP']

function normalizarCores(cores?: string[] | null): string[] {
  if (!cores) return []
  return [...new Set(cores.map((c) => c.trim()).filter(Boolean))].slice(0, 12)
}

/** Enriquecendo o registro com contagens calculadas e a URL da capa (1ª evidência). */
function enriquecerOrg(org: OrganizacaoDetalhe): OrganizacaoDetalhe {
  const evidencias = db.inteligenciaEvidencias
    .filter((e) => e.organizacaoId === org.id)
    .sort((a, b) => a.id - b.id)
  return {
    ...org,
    imagemUrl: evidencias[0]?.url ?? null,
    totalPessoas: db.inteligenciaVinculos.filter((v) => v.organizacaoId === org.id).length,
    totalEvidencias: evidencias.length,
    totalAnotacoes: db.inteligenciaAnotacoes.filter((a) => a.organizacaoId === org.id).length,
  }
}

function tocarAtualizacaoInteligencia(organizacaoId: number) {
  const org = db.organizacoesInteligencia.find((o) => o.id === organizacaoId)
  if (org) org.atualizadoEm = new Date().toISOString()
}

function registrarHistoricoInteligencia(
  organizacaoId: number | null,
  entidade: EntidadeInteligencia,
  entidadeId: number | null,
  acao: string,
  detalhe: string,
) {
  const autor = oficialAtual()
  db.inteligenciaHistorico.unshift({
    id: gerarId(),
    organizacaoId,
    entidade,
    entidadeId,
    acao,
    detalhe,
    oficialId: autor?.id ?? null,
    oficialNome: autor?.nome ?? 'Sistema',
    criadoEm: new Date().toISOString(),
  })
  db.inteligenciaHistorico = db.inteligenciaHistorico.slice(0, 500)
}

/** Extrai o mime e o tamanho aproximado (bytes) de uma data URL base64. */
function parseDataUrl(dataUrl: string): { mime: string; tamanho: number } {
  const raw = (dataUrl ?? '').trim()
  let mime = 'image/png'
  let base64 = raw
  if (raw.toLowerCase().startsWith('data:')) {
    const comma = raw.indexOf(',')
    if (comma <= 5) throw new DemoError('Formato de imagem inválido.', 400)
    const header = raw.slice(5, comma)
    const semi = header.indexOf(';')
    mime = (semi > 0 ? header.slice(0, semi) : header).toLowerCase()
    base64 = raw.slice(comma + 1)
  }
  if (!base64) throw new DemoError('Nenhuma imagem foi recebida.', 400)
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  const tamanho = Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
  return { mime, tamanho }
}

export function demoInteligenciaResumo(): Promise<ResumoInteligencia> {
  const limite = Date.now() - 7 * 86400000
  const pessoas = new Set<string>()
  for (const v of db.inteligenciaVinculos) pessoas.add(v.pessoaPassaporte ?? v.pessoaNome)

  const porCriacao = [...db.organizacoesInteligencia]
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
    .slice(0, 5)
    .map(enriquecerOrg)
  const porAtualizacao = [...db.organizacoesInteligencia]
    .sort((a, b) => +new Date(b.atualizadoEm) - +new Date(a.atualizadoEm))
    .slice(0, 5)
    .map(enriquecerOrg)

  return delay({
    totalOrganizacoes: db.organizacoesInteligencia.length,
    registrosAtivos: db.organizacoesInteligencia.filter((o) => o.situacao === 'ATIVO').length,
    totalPessoasVinculadas: pessoas.size,
    totalEvidencias: db.inteligenciaEvidencias.length,
    atualizadosRecentes: db.organizacoesInteligencia.filter((o) => +new Date(o.atualizadoEm) >= limite).length,
    ultimosRegistros: porCriacao,
    atualizadosRecentemente: porAtualizacao,
  })
}

export function demoInteligenciaOrganizacoes(filtros?: {
  busca?: string
  situacao?: SituacaoRegistro
  categoria?: CategoriaOrganizacao
  de?: string
  ate?: string
}): Promise<OrganizacaoResumo[]> {
  const termo = filtros?.busca?.trim().toLowerCase() ?? ''
  const de = filtros?.de ? +new Date(filtros.de) : null
  const ate = filtros?.ate
    ? +new Date(filtros.ate.length === 10 ? `${filtros.ate}T23:59:59` : filtros.ate)
    : null

  const lista = db.organizacoesInteligencia
    .filter((o) => {
      if (termo) {
        const alvos = [o.nome, o.nomeAlternativo, o.sigla, o.areaAtuacao]
        if (!alvos.some((a) => a && a.toLowerCase().includes(termo))) return false
      }
      if (filtros?.situacao && o.situacao !== filtros.situacao) return false
      if (filtros?.categoria && o.categoria !== filtros.categoria) return false
      if (de !== null && +new Date(o.criadoEm) < de) return false
      if (ate !== null && +new Date(o.criadoEm) > ate) return false
      return true
    })
    .sort((a, b) => +new Date(b.atualizadoEm) - +new Date(a.atualizadoEm))
    .map(enriquecerOrg)

  return delay(lista)
}

export function demoInteligenciaOrganizacao(id: number): Promise<OrganizacaoDetalhe> {
  const org = db.organizacoesInteligencia.find((o) => o.id === id)
  if (!org) throw new DemoError('Registro não encontrado.', 404)
  return delay(enriquecerOrg(org))
}

export function demoInteligenciaCriarOrganizacao(payload: {
  nome: string
  nomeAlternativo?: string | null
  sigla?: string | null
  descricao?: string | null
  cores?: string[]
  areaAtuacao?: string | null
  categoria: CategoriaOrganizacao
  situacao: SituacaoRegistro
  observacoes?: string | null
}): Promise<OrganizacaoDetalhe> {
  const nome = payload.nome.trim()
  if (!nome) throw new DemoError('Informe o nome da organização.', 400)
  if (db.organizacoesInteligencia.some((o) => o.nome.toLowerCase() === nome.toLowerCase()))
    throw new DemoError('Já existe um registro com este nome.', 409)

  const autor = oficialAtual()
  const agora = new Date().toISOString()
  const org: OrganizacaoDetalhe = {
    id: gerarId(),
    nome,
    nomeAlternativo: payload.nomeAlternativo?.trim() || null,
    sigla: payload.sigla?.trim() || null,
    cores: normalizarCores(payload.cores),
    areaAtuacao: payload.areaAtuacao ?? null,
    categoria: payload.categoria,
    situacao: payload.situacao,
    descricao: payload.descricao ?? null,
    observacoes: payload.observacoes ?? null,
    imagemUrl: null,
    totalPessoas: 0,
    totalEvidencias: 0,
    totalAnotacoes: 0,
    criadoPorId: autor?.id ?? null,
    criadoPorNome: autor?.nome ?? null,
    criadoEm: agora,
    atualizadoEm: agora,
  }
  db.organizacoesInteligencia.push(org)
  registrarHistoricoInteligencia(org.id, 'ORGANIZACAO', org.id, 'CRIACAO', `Criou o registro '${org.nome}'.`)
  persist()
  return delay(enriquecerOrg(org))
}

export function demoInteligenciaAtualizarOrganizacao(
  id: number,
  payload: Record<string, unknown>,
): Promise<OrganizacaoDetalhe> {
  const org = db.organizacoesInteligencia.find((o) => o.id === id)
  if (!org) throw new DemoError('Registro não encontrado.', 404)

  const p = payload as Partial<{
    nome: string
    nomeAlternativo: string | null
    sigla: string | null
    descricao: string | null
    cores: string[]
    areaAtuacao: string | null
    categoria: CategoriaOrganizacao
    situacao: SituacaoRegistro
    observacoes: string | null
  }>
  const alteracoes: string[] = []

  if (p.nome != null && p.nome.trim() !== org.nome) {
    const nome = p.nome.trim()
    if (!nome) throw new DemoError('O nome não pode ficar em branco.', 400)
    if (db.organizacoesInteligencia.some((o) => o.id !== id && o.nome.toLowerCase() === nome.toLowerCase()))
      throw new DemoError('Já existe um registro com este nome.', 409)
    alteracoes.push(`nome: '${org.nome}' → '${nome}'`)
    org.nome = nome
  }
  if (p.nomeAlternativo !== undefined) {
    const v = p.nomeAlternativo?.trim() || null
    if (v !== org.nomeAlternativo) { alteracoes.push('nome alternativo'); org.nomeAlternativo = v }
  }
  if (p.sigla !== undefined) {
    const v = p.sigla?.trim() || null
    if (v !== org.sigla) { alteracoes.push('sigla'); org.sigla = v }
  }
  if (p.descricao !== undefined && p.descricao !== org.descricao) { alteracoes.push('descrição'); org.descricao = p.descricao }
  if (p.cores !== undefined) {
    const v = normalizarCores(p.cores)
    if (v.join('|') !== org.cores.join('|')) { alteracoes.push('cores'); org.cores = v }
  }
  if (p.areaAtuacao !== undefined && p.areaAtuacao !== org.areaAtuacao) { alteracoes.push('área de atuação'); org.areaAtuacao = p.areaAtuacao }
  if (p.categoria && p.categoria !== org.categoria) { alteracoes.push(`categoria: ${org.categoria} → ${p.categoria}`); org.categoria = p.categoria }
  if (p.situacao && p.situacao !== org.situacao) { alteracoes.push(`situação: ${org.situacao} → ${p.situacao}`); org.situacao = p.situacao }
  if (p.observacoes !== undefined && p.observacoes !== org.observacoes) { alteracoes.push('observações'); org.observacoes = p.observacoes }

  if (alteracoes.length > 0) {
    org.atualizadoEm = new Date().toISOString()
    registrarHistoricoInteligencia(org.id, 'ORGANIZACAO', org.id, 'ATUALIZACAO', `Alterou: ${alteracoes.join('; ')}.`)
  }
  persist()
  return delay(enriquecerOrg(org))
}

export function demoInteligenciaArquivarOrganizacao(id: number): Promise<OrganizacaoDetalhe> {
  const org = db.organizacoesInteligencia.find((o) => o.id === id)
  if (!org) throw new DemoError('Registro não encontrado.', 404)
  if (org.situacao !== 'ARQUIVADO') {
    const anterior = org.situacao
    org.situacao = 'ARQUIVADO'
    org.atualizadoEm = new Date().toISOString()
    registrarHistoricoInteligencia(org.id, 'ORGANIZACAO', org.id, 'ARQUIVAMENTO', `Arquivou o registro (situação anterior: ${anterior}).`)
    persist()
  }
  return delay(enriquecerOrg(org))
}

export function demoInteligenciaExcluirOrganizacao(id: number): Promise<{ ok: boolean }> {
  const org = db.organizacoesInteligencia.find((o) => o.id === id)
  if (!org) throw new DemoError('Registro não encontrado.', 404)
  const nome = org.nome
  db.organizacoesInteligencia = db.organizacoesInteligencia.filter((o) => o.id !== id)
  db.inteligenciaVinculos = db.inteligenciaVinculos.filter((v) => v.organizacaoId !== id)
  db.inteligenciaEvidencias = db.inteligenciaEvidencias.filter((e) => e.organizacaoId !== id)
  db.inteligenciaAnotacoes = db.inteligenciaAnotacoes.filter((a) => a.organizacaoId !== id)
  registrarHistoricoInteligencia(id, 'ORGANIZACAO', id, 'EXCLUSAO', `Excluiu o registro '${nome}'.`)
  persist()
  return delay({ ok: true })
}

export function demoInteligenciaVinculos(organizacaoId: number): Promise<Vinculo[]> {
  const lista = db.inteligenciaVinculos
    .filter((v) => v.organizacaoId === organizacaoId)
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
  return delay(lista)
}

export function demoInteligenciaCriarVinculo(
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
): Promise<Vinculo> {
  const org = db.organizacoesInteligencia.find((o) => o.id === organizacaoId)
  if (!org) throw new DemoError('Registro não encontrado.', 404)

  const detento =
    payload.detentoId != null
      ? db.detentos.find((d) => d.id === payload.detentoId)
      : payload.pessoaPassaporte?.trim()
        ? db.detentos.find((d) => d.passaporteDetento === payload.pessoaPassaporte!.trim())
        : undefined

  const nome = detento?.nomeDetento ?? payload.pessoaNome?.trim()
  if (!nome) throw new DemoError('Informe a pessoa (nome ou passaporte) a ser vinculada.', 400)
  const passaporte = detento?.passaporteDetento ?? payload.pessoaPassaporte?.trim() ?? null

  const duplicado = db.inteligenciaVinculos.some(
    (v) =>
      v.organizacaoId === organizacaoId &&
      ((detento != null && v.detentoId === detento.id) ||
        (passaporte != null && v.pessoaPassaporte === passaporte)),
  )
  if (duplicado) throw new DemoError('Esta pessoa já está vinculada a este registro.', 409)

  const autor = oficialAtual()
  const agora = new Date().toISOString()
  const vinculo: Vinculo = {
    id: gerarId(),
    organizacaoId,
    detentoId: detento?.id ?? null,
    pessoaNome: nome,
    pessoaPassaporte: passaporte,
    descricao: payload.descricao ?? null,
    origemInformacao: payload.origemInformacao ?? null,
    confiabilidade: payload.confiabilidade,
    situacao: payload.situacao,
    observacoes: payload.observacoes ?? null,
    registradoPorId: autor?.id ?? null,
    registradoPorNome: autor?.nome ?? null,
    criadoEm: agora,
    atualizadoEm: agora,
  }
  db.inteligenciaVinculos.unshift(vinculo)
  tocarAtualizacaoInteligencia(organizacaoId)
  registrarHistoricoInteligencia(organizacaoId, 'VINCULO', vinculo.id, 'CRIACAO_VINCULO', `Vinculou '${nome}' (situação: ${vinculo.situacao}).`)
  persist()
  return delay(vinculo)
}

export function demoInteligenciaAtualizarVinculo(id: number, payload: Record<string, unknown>): Promise<Vinculo> {
  const v = db.inteligenciaVinculos.find((x) => x.id === id)
  if (!v) throw new DemoError('Vínculo não encontrado.', 404)

  const p = payload as Partial<{
    descricao: string | null
    origemInformacao: string | null
    confiabilidade: GrauConfiabilidade
    situacao: SituacaoVinculo
    observacoes: string | null
  }>
  const alteracoes: string[] = []
  if (p.descricao !== undefined && p.descricao !== v.descricao) { alteracoes.push('descrição'); v.descricao = p.descricao }
  if (p.origemInformacao !== undefined && p.origemInformacao !== v.origemInformacao) { alteracoes.push('origem da informação'); v.origemInformacao = p.origemInformacao }
  if (p.confiabilidade && p.confiabilidade !== v.confiabilidade) { alteracoes.push(`confiabilidade: ${v.confiabilidade} → ${p.confiabilidade}`); v.confiabilidade = p.confiabilidade }
  if (p.situacao && p.situacao !== v.situacao) { alteracoes.push(`situação: ${v.situacao} → ${p.situacao}`); v.situacao = p.situacao }
  if (p.observacoes !== undefined && p.observacoes !== v.observacoes) { alteracoes.push('observações'); v.observacoes = p.observacoes }

  if (alteracoes.length > 0) {
    v.atualizadoEm = new Date().toISOString()
    tocarAtualizacaoInteligencia(v.organizacaoId)
    registrarHistoricoInteligencia(v.organizacaoId, 'VINCULO', v.id, 'ATUALIZACAO_VINCULO', `Alterou o vínculo de '${v.pessoaNome}': ${alteracoes.join('; ')}.`)
    persist()
  }
  return delay(v)
}

export function demoInteligenciaExcluirVinculo(id: number): Promise<{ ok: boolean }> {
  const v = db.inteligenciaVinculos.find((x) => x.id === id)
  if (!v) throw new DemoError('Vínculo não encontrado.', 404)
  db.inteligenciaVinculos = db.inteligenciaVinculos.filter((x) => x.id !== id)
  tocarAtualizacaoInteligencia(v.organizacaoId)
  registrarHistoricoInteligencia(v.organizacaoId, 'VINCULO', id, 'EXCLUSAO_VINCULO', `Removeu o vínculo de '${v.pessoaNome}'.`)
  persist()
  return delay({ ok: true })
}

export function demoInteligenciaPessoas(busca = ''): Promise<PessoaBusca[]> {
  const termo = busca.trim().toLowerCase()
  const lista = db.detentos
    .filter((d) => !termo || d.nomeDetento.toLowerCase().includes(termo) || d.passaporteDetento.includes(termo))
    .sort((a, b) => a.nomeDetento.localeCompare(b.nomeDetento))
    .slice(0, 30)
    .map((d) => ({
      detentoId: d.id,
      passaporte: d.passaporteDetento,
      nome: d.nomeDetento,
      fotoUrl: d.fotoUrl,
      emCustodia: d.statusPrisao === 'EM_CUSTODIA',
      foragido: d.statusPrisao === 'FORAGIDO',
      totalFichas: db.detentos.filter((x) => x.passaporteDetento === d.passaporteDetento).length,
    }))
  return delay(lista)
}

export function demoInteligenciaEvidencias(organizacaoId: number): Promise<Evidencia[]> {
  const lista = db.inteligenciaEvidencias
    .filter((e) => e.organizacaoId === organizacaoId)
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
  return delay(lista)
}

export function demoInteligenciaUploadEvidencia(
  organizacaoId: number,
  payload: { dataUrl: string; nomeOriginal?: string; legenda?: string | null; descricao?: string | null },
): Promise<Evidencia> {
  const org = db.organizacoesInteligencia.find((o) => o.id === organizacaoId)
  if (!org) throw new DemoError('Registro não encontrado.', 404)

  const { mime, tamanho } = parseDataUrl(payload.dataUrl)
  if (!MIMES_EVIDENCIA.includes(mime)) throw new DemoError(`Formato não permitido: ${mime}. Use ${EXTENSOES_EVIDENCIA.join(', ')}.`, 400)
  if (tamanho === 0) throw new DemoError('A imagem enviada está vazia.', 400)
  if (tamanho > TAMANHO_MAXIMO_EVIDENCIA) throw new DemoError('A imagem excede o limite máximo de 5 MB.', 400)

  const autor = oficialAtual()
  const mimeFinal = mime === 'image/jpg' ? 'image/jpeg' : mime
  const extensao = mimeFinal.split('/').pop() ?? 'png'
  const evidencia: Evidencia = {
    id: gerarId(),
    organizacaoId,
    nomeOriginal: payload.nomeOriginal?.trim() || `evidencia-${Date.now()}.${extensao}`,
    mimeType: mimeFinal,
    tamanhoBytes: tamanho,
    legenda: payload.legenda ?? null,
    descricao: payload.descricao ?? null,
    enviadoPorId: autor?.id ?? null,
    enviadoPorNome: autor?.nome ?? null,
    criadoEm: new Date().toISOString(),
    // No modo demo não há servidor para servir o binário: usamos a própria data URL.
    url: payload.dataUrl,
  }
  db.inteligenciaEvidencias.unshift(evidencia)
  tocarAtualizacaoInteligencia(organizacaoId)
  registrarHistoricoInteligencia(organizacaoId, 'EVIDENCIA', evidencia.id, 'UPLOAD_EVIDENCIA', `Anexou a evidência '${evidencia.nomeOriginal}'.`)
  persist()
  return delay(evidencia)
}

export function demoInteligenciaAtualizarEvidencia(
  id: number,
  payload: { legenda?: string | null; descricao?: string | null },
): Promise<Evidencia> {
  const e = db.inteligenciaEvidencias.find((x) => x.id === id)
  if (!e) throw new DemoError('Evidência não encontrada.', 404)
  const alteracoes: string[] = []
  if (payload.legenda !== undefined && payload.legenda !== e.legenda) { alteracoes.push('legenda'); e.legenda = payload.legenda }
  if (payload.descricao !== undefined && payload.descricao !== e.descricao) { alteracoes.push('descrição'); e.descricao = payload.descricao }
  if (alteracoes.length > 0) {
    registrarHistoricoInteligencia(e.organizacaoId, 'EVIDENCIA', e.id, 'ATUALIZACAO_EVIDENCIA', `Alterou ${alteracoes.join(' e ')} da evidência '${e.nomeOriginal}'.`)
    persist()
  }
  return delay(e)
}

export function demoInteligenciaExcluirEvidencia(id: number): Promise<{ ok: boolean }> {
  const e = db.inteligenciaEvidencias.find((x) => x.id === id)
  if (!e) throw new DemoError('Evidência não encontrada.', 404)
  const autor = oficialAtual()
  if (autor?.nivelAcesso !== 1 && e.enviadoPorId !== autor?.id)
    throw new DemoError('Apenas o autor do envio ou o Comando podem excluir esta evidência.', 403)
  const orgId = e.organizacaoId
  const nome = e.nomeOriginal
  db.inteligenciaEvidencias = db.inteligenciaEvidencias.filter((x) => x.id !== id)
  tocarAtualizacaoInteligencia(orgId)
  registrarHistoricoInteligencia(orgId, 'EVIDENCIA', id, 'EXCLUSAO_EVIDENCIA', `Removeu a evidência '${nome}'.`)
  persist()
  return delay({ ok: true })
}

export function demoInteligenciaAnotacoes(organizacaoId: number): Promise<AnotacaoInteligencia[]> {
  const lista = db.inteligenciaAnotacoes
    .filter((a) => a.organizacaoId === organizacaoId)
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
  return delay(lista)
}

export function demoInteligenciaCriarAnotacao(
  organizacaoId: number,
  payload: { titulo: string; conteudo: string },
): Promise<AnotacaoInteligencia> {
  const org = db.organizacoesInteligencia.find((o) => o.id === organizacaoId)
  if (!org) throw new DemoError('Registro não encontrado.', 404)
  const titulo = payload.titulo?.trim()
  const conteudo = payload.conteudo?.trim()
  if (!titulo || !conteudo) throw new DemoError('Informe o título e o conteúdo da anotação.', 400)

  const autor = oficialAtual()
  const agora = new Date().toISOString()
  const anotacao: AnotacaoInteligencia = {
    id: gerarId(),
    organizacaoId,
    titulo,
    conteudo,
    autorId: autor?.id ?? null,
    autorNome: autor?.nome ?? null,
    autorPatente: autor?.patente ?? null,
    criadoEm: agora,
    atualizadoEm: agora,
    editado: false,
  }
  db.inteligenciaAnotacoes.unshift(anotacao)
  tocarAtualizacaoInteligencia(organizacaoId)
  registrarHistoricoInteligencia(organizacaoId, 'ANOTACAO', anotacao.id, 'CRIACAO_ANOTACAO', `Adicionou a anotação '${titulo}'.`)
  persist()
  return delay(anotacao)
}

export function demoInteligenciaAtualizarAnotacao(
  id: number,
  payload: { titulo?: string; conteudo?: string },
): Promise<AnotacaoInteligencia> {
  const a = db.inteligenciaAnotacoes.find((x) => x.id === id)
  if (!a) throw new DemoError('Anotação não encontrada.', 404)
  const autor = oficialAtual()
  if (autor?.nivelAcesso !== 1 && a.autorId !== autor?.id)
    throw new DemoError('Você só pode editar as suas próprias anotações.', 403)

  const alteracoes: string[] = []
  if (payload.titulo !== undefined && payload.titulo.trim() !== a.titulo) { alteracoes.push('título'); a.titulo = payload.titulo.trim() }
  if (payload.conteudo !== undefined && payload.conteudo.trim() !== a.conteudo) { alteracoes.push('conteúdo'); a.conteudo = payload.conteudo.trim() }

  if (alteracoes.length > 0) {
    a.editado = true
    a.atualizadoEm = new Date().toISOString()
    tocarAtualizacaoInteligencia(a.organizacaoId)
    registrarHistoricoInteligencia(a.organizacaoId, 'ANOTACAO', a.id, 'EDICAO_ANOTACAO', `Editou a anotação '${a.titulo}' (${alteracoes.join(' e ')}).`)
    persist()
  }
  return delay(a)
}

export function demoInteligenciaExcluirAnotacao(id: number): Promise<{ ok: boolean }> {
  const a = db.inteligenciaAnotacoes.find((x) => x.id === id)
  if (!a) throw new DemoError('Anotação não encontrada.', 404)
  const autor = oficialAtual()
  if (autor?.nivelAcesso !== 1 && a.autorId !== autor?.id)
    throw new DemoError('Você só pode excluir as suas próprias anotações.', 403)
  const orgId = a.organizacaoId
  const titulo = a.titulo
  db.inteligenciaAnotacoes = db.inteligenciaAnotacoes.filter((x) => x.id !== id)
  tocarAtualizacaoInteligencia(orgId)
  registrarHistoricoInteligencia(orgId, 'ANOTACAO', id, 'EXCLUSAO_ANOTACAO', `Removeu a anotação '${titulo}'.`)
  persist()
  return delay({ ok: true })
}

export function demoInteligenciaHistorico(organizacaoId: number): Promise<HistoricoInteligencia[]> {
  const lista = db.inteligenciaHistorico
    .filter((h) => h.organizacaoId === organizacaoId)
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
    .slice(0, 300)
  return delay(lista)
}

export function demoInteligenciaHistoricoGlobal(): Promise<HistoricoInteligencia[]> {
  const lista = [...db.inteligenciaHistorico]
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
    .slice(0, 200)
  return delay(lista)
}

// --- Gestão de acesso ao módulo (Comando / Nível 1) ---

export function demoInteligenciaAcessos(): Promise<Oficial[]> {
  return delay(
    db.oficiais.filter((o) => o.inteligencia).sort((a, b) => a.nome.localeCompare(b.nome)),
  )
}

export function demoInteligenciaConcederAcesso(id: number): Promise<Oficial> {
  const o = db.oficiais.find((x) => x.id === id)
  if (!o) throw new DemoError('Oficial não encontrado.', 404)
  if (!o.inteligencia) {
    o.inteligencia = true
    registrarHistoricoInteligencia(null, 'PERMISSAO', o.id, 'CONCESSAO_ACESSO', `Concedeu acesso ao módulo de Inteligência a ${o.nome} (${o.patente}).`)
    persist()
  }
  return delay({ ...o })
}

export function demoInteligenciaRevogarAcesso(id: number): Promise<Oficial> {
  const o = db.oficiais.find((x) => x.id === id)
  if (!o) throw new DemoError('Oficial não encontrado.', 404)
  if (o.inteligencia) {
    o.inteligencia = false
    registrarHistoricoInteligencia(null, 'PERMISSAO', o.id, 'REVOGACAO_ACESSO', `Revogou o acesso ao módulo de Inteligência de ${o.nome} (${o.patente}).`)
    persist()
  }
  return delay({ ...o })
}

export class DemoError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
