import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  ArrowLeft,
  FileText,
  History,
  Images,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Field } from '@/components/ui/Field'
import { EmptyState, InlineError, Spinner } from '@/components/ui/Feedback'
import { ImagemPrivada } from '@/components/ui/ImagemPrivada'
import { Avatar } from '@/components/ui/Avatar'
import {
  CategoriaTag,
  ConfiabilidadeBadge,
  CoresOrganizacao,
  SituacaoRegistroBadge,
  SituacaoVinculoBadge,
} from '@/components/inteligencia/InteligenciaBadges'
import { ModalOrganizacao } from '@/components/inteligencia/ModalOrganizacao'
import { GaleriaEvidencias } from '@/components/inteligencia/GaleriaEvidencias'
import { dceApi } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import {
  GRAUS_CONFIABILIDADE,
  SITUACOES_VINCULO,
  type AnotacaoInteligencia,
  type GrauConfiabilidade,
  type HistoricoInteligencia,
  type OrganizacaoDetalhe,
  type PessoaBusca,
  type SituacaoVinculo,
  type Vinculo,
} from '@/types'
import { formatDateTime, iniciais } from '@/utils/format'

type Aba = 'geral' | 'pessoas' | 'evidencias' | 'anotacoes' | 'historico'

function Info({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-200">{valor}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Modal de vínculo pessoa ↔ organização
// ---------------------------------------------------------------------------
function ModalVinculo({
  aberto,
  organizacaoId,
  inicial,
  onFechar,
  onSalvo,
}: {
  aberto: boolean
  organizacaoId: number
  inicial?: Vinculo | null
  onFechar: () => void
  onSalvo: () => void
}) {
  const [busca, setBusca] = useState('')
  const [resultados, setResultados] = useState<PessoaBusca[]>([])
  const [selecionada, setSelecionada] = useState<PessoaBusca | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [descricao, setDescricao] = useState('')
  const [origemInformacao, setOrigemInformacao] = useState('')
  const [confiabilidade, setConfiabilidade] = useState<GrauConfiabilidade>('NAO_AVALIADA')
  const [situacao, setSituacao] = useState<SituacaoVinculo>('SUSPEITA')
  const [observacoes, setObservacoes] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    setErro('')
    setBusca('')
    setResultados([])
    setSelecionada(null)
    if (inicial) {
      setDescricao(inicial.descricao ?? '')
      setOrigemInformacao(inicial.origemInformacao ?? '')
      setConfiabilidade(inicial.confiabilidade)
      setSituacao(inicial.situacao)
      setObservacoes(inicial.observacoes ?? '')
    } else {
      setDescricao('')
      setOrigemInformacao('')
      setConfiabilidade('NAO_AVALIADA')
      setSituacao('SUSPEITA')
      setObservacoes('')
    }
  }, [aberto, inicial])

  useEffect(() => {
    if (!aberto || inicial) return
    const t = window.setTimeout(async () => {
      setBuscando(true)
      try {
        setResultados(await dceApi.inteligenciaPessoas(busca))
      } catch {
        setResultados([])
      } finally {
        setBuscando(false)
      }
    }, 250)
    return () => window.clearTimeout(t)
  }, [aberto, busca, inicial])

  const salvar = async () => {
    setErro('')
    if (!inicial && !selecionada) {
      setErro('Selecione a pessoa a ser vinculada.')
      return
    }
    setSalvando(true)
    try {
      if (inicial) {
        await dceApi.inteligenciaAtualizarVinculo(inicial.id, {
          descricao: descricao.trim() || null,
          origemInformacao: origemInformacao.trim() || null,
          confiabilidade,
          situacao,
          observacoes: observacoes.trim() || null,
        })
      } else if (selecionada) {
        await dceApi.inteligenciaCriarVinculo(organizacaoId, {
          detentoId: selecionada.detentoId,
          pessoaPassaporte: selecionada.passaporte,
          pessoaNome: selecionada.nome,
          descricao: descricao.trim() || null,
          origemInformacao: origemInformacao.trim() || null,
          confiabilidade,
          situacao,
          observacoes: observacoes.trim() || null,
        })
      }
      onSalvo()
      onFechar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar o vínculo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo={inicial ? 'Editar Vínculo' : 'Relacionar Pessoa'}
      subtitulo={inicial ? inicial.pessoaNome : 'Busque uma pessoa já cadastrada no DCE'}
      larguraMax="max-w-2xl"
      footer={
        <>
          <button onClick={onFechar} className="dce-btn-ghost">
            Cancelar
          </button>
          <button onClick={salvar} disabled={salvando} className="dce-btn-primary">
            {salvando ? 'Salvando...' : 'Salvar Vínculo'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {erro && <InlineError>{erro}</InlineError>}

        {inicial ? (
          <div className="rounded-md border border-white/10 bg-white/[0.02] p-3 text-sm">
            <p className="font-medium text-white">{inicial.pessoaNome}</p>
            {inicial.pessoaPassaporte && <p className="font-mono text-xs text-slate-400">Passaporte {inicial.pessoaPassaporte}</p>}
          </div>
        ) : (
          <div className="space-y-2">
            <label className="relative block">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="dce-input pl-9"
                placeholder="Buscar por nome ou passaporte..."
                autoFocus
              />
            </label>
            {selecionada ? (
              <div className="flex items-center gap-3 rounded-md border border-gold-500/40 bg-gold-500/10 p-3">
                <Avatar nome={selecionada.nome} fotoUrl={selecionada.fotoUrl} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{selecionada.nome}</p>
                  <p className="font-mono text-xs text-slate-400">Passaporte {selecionada.passaporte}</p>
                </div>
                <button onClick={() => setSelecionada(null)} className="dce-btn-ghost !py-1.5 text-xs">
                  Trocar
                </button>
              </div>
            ) : (
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-md border border-white/10 bg-navy-950/40 p-1">
                {buscando ? (
                  <p className="py-3 text-center text-xs text-slate-500">Buscando...</p>
                ) : resultados.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-500">Nenhuma pessoa encontrada.</p>
                ) : (
                  resultados.map((p) => (
                    <button
                      key={`${p.detentoId}-${p.passaporte}`}
                      type="button"
                      onClick={() => setSelecionada(p)}
                      className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition hover:bg-white/5"
                    >
                      <Avatar nome={p.nome} fotoUrl={p.fotoUrl} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-slate-100">{p.nome}</p>
                        <p className="font-mono text-[0.68rem] text-slate-500">
                          {p.passaporte}
                          {p.emCustodia ? ' · em custódia' : p.foragido ? ' · foragido' : ''}
                          {p.totalFichas > 1 ? ` · ${p.totalFichas} fichas` : ''}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
            <p className="text-[0.7rem] text-slate-500">
              Somente pessoas já cadastradas no DCE podem ser vinculadas — evitando cadastros duplicados.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Situação do vínculo">
            <select value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoVinculo)} className="dce-input">
              {SITUACOES_VINCULO.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Grau de confiabilidade">
            <select value={confiabilidade} onChange={(e) => setConfiabilidade(e.target.value as GrauConfiabilidade)} className="dce-input">
              {GRAUS_CONFIABILIDADE.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Origem da informação">
          <input
            value={origemInformacao}
            onChange={(e) => setOrigemInformacao(e.target.value)}
            className="dce-input"
            placeholder="Ex: delação premiada, relatório de campo, apreensão..."
          />
        </Field>

        <Field label="Descrição do vínculo">
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} className="dce-input" rows={3} placeholder="Descreva a natureza do vínculo observado..." />
        </Field>

        <Field label="Observações" hint="Não presumir associação a partir de histórico de prisão. Distinga suspeita, análise e vínculo documentado.">
          <textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="dce-input" rows={2} />
        </Field>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Página de detalhe
// ---------------------------------------------------------------------------
export default function InteligenciaDetalhe() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const oficial = useAuthStore((s) => s.oficial)
  const organizacaoId = Number(id)

  const [org, setOrg] = useState<OrganizacaoDetalhe | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState<Aba>('geral')

  const [vinculos, setVinculos] = useState<Vinculo[]>([])
  const [anotacoes, setAnotacoes] = useState<AnotacaoInteligencia[]>([])
  const [historico, setHistorico] = useState<HistoricoInteligencia[]>([])

  const [editarOrg, setEditarOrg] = useState(false)
  const [confirmarArquivar, setConfirmarArquivar] = useState(false)
  const [confirmarExcluir, setConfirmarExcluir] = useState(false)
  const [acaoEmAndamento, setAcaoEmAndamento] = useState(false)

  const [vinculoAberto, setVinculoAberto] = useState(false)
  const [vinculoEditando, setVinculoEditando] = useState<Vinculo | null>(null)
  const [excluirVinculo, setExcluirVinculo] = useState<Vinculo | null>(null)

  const [anotacaoAberta, setAnotacaoAberta] = useState(false)
  const [anotacaoEditando, setAnotacaoEditando] = useState<AnotacaoInteligencia | null>(null)
  const [anotTitulo, setAnotTitulo] = useState('')
  const [anotConteudo, setAnotConteudo] = useState('')
  const [anotErro, setAnotErro] = useState('')
  const [anotSalvando, setAnotSalvando] = useState(false)
  const [excluirAnotacao, setExcluirAnotacao] = useState<AnotacaoInteligencia | null>(null)

  const carregar = useCallback(async () => {
    if (!organizacaoId) return
    setCarregando(true)
    setErro('')
    try {
      const [d, v, a, h] = await Promise.all([
        dceApi.inteligenciaOrganizacao(organizacaoId),
        dceApi.inteligenciaVinculos(organizacaoId),
        dceApi.inteligenciaAnotacoes(organizacaoId),
        dceApi.inteligenciaHistorico(organizacaoId),
      ])
      setOrg(d)
      setVinculos(v)
      setAnotacoes(a)
      setHistorico(h)
    } catch {
      setErro('Não foi possível carregar o registro.')
    } finally {
      setCarregando(false)
    }
  }, [organizacaoId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  useEffect(() => {
    if (anotacaoEditando) {
      setAnotTitulo(anotacaoEditando.titulo)
      setAnotConteudo(anotacaoEditando.conteudo)
    } else {
      setAnotTitulo('')
      setAnotConteudo('')
    }
    setAnotErro('')
  }, [anotacaoEditando, anotacaoAberta])

  const arquivar = async () => {
    if (!org) return
    setAcaoEmAndamento(true)
    try {
      const atualizada = await dceApi.inteligenciaArquivarOrganizacao(org.id)
      setOrg(atualizada)
      setConfirmarArquivar(false)
      await carregar()
    } catch {
      setErro('Não foi possível arquivar o registro.')
    } finally {
      setAcaoEmAndamento(false)
    }
  }

  const excluir = async () => {
    if (!org) return
    setAcaoEmAndamento(true)
    try {
      await dceApi.inteligenciaExcluirOrganizacao(org.id)
      navigate('/inteligencia')
    } catch {
      setErro('Não foi possível excluir o registro.')
      setAcaoEmAndamento(false)
    }
  }

  const salvarAnotacao = async () => {
    setAnotErro('')
    if (!anotTitulo.trim() || !anotConteudo.trim()) {
      setAnotErro('Informe o título e o conteúdo da anotação.')
      return
    }
    setAnotSalvando(true)
    try {
      if (anotacaoEditando) {
        await dceApi.inteligenciaAtualizarAnotacao(anotacaoEditando.id, { titulo: anotTitulo, conteudo: anotConteudo })
      } else {
        await dceApi.inteligenciaCriarAnotacao(organizacaoId, { titulo: anotTitulo, conteudo: anotConteudo })
      }
      setAnotacaoAberta(false)
      setAnotacaoEditando(null)
      await carregar()
    } catch (err) {
      setAnotErro(err instanceof Error ? err.message : 'Não foi possível salvar a anotação.')
    } finally {
      setAnotSalvando(false)
    }
  }

  const confirmarExclusaoAnotacao = async () => {
    if (!excluirAnotacao) return
    try {
      await dceApi.inteligenciaExcluirAnotacao(excluirAnotacao.id)
      setExcluirAnotacao(null)
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível excluir a anotação.')
    }
  }

  const confirmarExclusaoVinculo = async () => {
    if (!excluirVinculo) return
    try {
      await dceApi.inteligenciaExcluirVinculo(excluirVinculo.id)
      setExcluirVinculo(null)
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível remover o vínculo.')
    }
  }

  if (carregando) return <Spinner label="Carregando registro..." />
  if (erro && !org)
    return (
      <div className="space-y-4">
        <InlineError>{erro}</InlineError>
        <Link to="/inteligencia" className="dce-btn-ghost !px-2 -ml-2">
          <ArrowLeft size={16} /> Voltar
        </Link>
      </div>
    )
  if (!org) return null

  const nivel = oficial?.nivelAcesso ?? 3
  const podeEditar = nivel <= 2 || oficial?.inteligencia === true
  const podeExcluir = nivel === 1
  const podeEditarAnotacao = (a: AnotacaoInteligencia) => nivel === 1 || a.autorId === oficial?.id

  const ABAS: { v: Aba; label: string; icon: typeof Users }[] = [
    { v: 'geral', label: 'Visão Geral', icon: FileText },
    { v: 'pessoas', label: `Pessoas Relacionadas (${vinculos.length})`, icon: Users },
    { v: 'evidencias', label: `Imagens e Evidências (${org.totalEvidencias})`, icon: Images },
    { v: 'anotacoes', label: `Anotações (${anotacoes.length})`, icon: Pencil },
    { v: 'historico', label: 'Histórico de Alterações', icon: History },
  ]

  return (
    <div className="space-y-6">
      <Link to="/inteligencia" className="dce-btn-ghost !px-2 -ml-2">
        <ArrowLeft size={16} /> Voltar ao Painel
      </Link>

      {/* Cabeçalho */}
      <header className="dce-panel flex flex-col gap-5 p-5 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-white/10 bg-navy-950">
            {org.imagemUrl ? (
              <ImagemPrivada url={org.imagemUrl} alt={org.nome} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full w-full place-items-center font-display text-3xl text-gold-300">{iniciais(org.nome)}</div>
            )}
          </div>
          <div>
            <p className="dce-section-title">
              <Users size={14} /> Registro de Inteligência
            </p>
            <h1 className="mt-1 font-display text-3xl text-white">{org.nome}</h1>
            <p className="text-sm text-slate-400">
              {org.sigla && <span className="font-mono text-gold-300/90">{org.sigla}</span>}
              {org.sigla && org.nomeAlternativo ? ' · ' : ''}
              {org.nomeAlternativo ?? ''}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <SituacaoRegistroBadge situacao={org.situacao} />
              <CategoriaTag categoria={org.categoria} />
              <CoresOrganizacao cores={org.cores} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {podeEditar && (
            <button onClick={() => setEditarOrg(true)} className="dce-btn-secondary">
              <Pencil size={16} /> Editar
            </button>
          )}
          {podeEditar && org.situacao !== 'ARQUIVADO' && (
            <button onClick={() => setConfirmarArquivar(true)} className="dce-btn-secondary">
              <Archive size={16} /> Arquivar
            </button>
          )}
          {podeExcluir && (
            <button onClick={() => setConfirmarExcluir(true)} className="dce-btn-danger">
              <Trash2 size={16} /> Excluir
            </button>
          )}
        </div>
      </header>

      {erro && <InlineError>{erro}</InlineError>}

      {/* Abas */}
      <div className="flex flex-wrap gap-1 border-b border-white/10">
        {ABAS.map((t) => (
          <button
            key={t.v}
            onClick={() => setAba(t.v)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              aba === t.v ? 'border-gold-500 text-gold-300' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>

      {aba === 'geral' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="dce-panel p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-500">Pessoas vinculadas</p>
              <p className="font-display text-2xl text-white">{org.totalPessoas}</p>
            </div>
            <div className="dce-panel p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-500">Evidências</p>
              <p className="font-display text-2xl text-white">{org.totalEvidencias}</p>
            </div>
            <div className="dce-panel p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-500">Anotações</p>
              <p className="font-display text-2xl text-white">{org.totalAnotacoes}</p>
            </div>
            <div className="dce-panel p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-500">Situação</p>
              <div className="mt-1">
                <SituacaoRegistroBadge situacao={org.situacao} />
              </div>
            </div>
          </div>

          <section className="dce-panel p-5">
            <p className="dce-section-title mb-4">Informações do Registro</p>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Info label="Área de atuação / território" valor={org.areaAtuacao ?? '—'} />
              <Info label="Categoria" valor={org.categoria} />
              <Info label="Sigla" valor={org.sigla ?? '—'} />
              <Info label="Nome alternativo" valor={org.nomeAlternativo ?? '—'} />
              <Info label="Cadastrado por" valor={org.criadoPorNome ?? '—'} />
              <Info label="Data do cadastro" valor={formatDateTime(org.criadoEm)} />
              <Info label="Última atualização" valor={formatDateTime(org.atualizadoEm)} />
            </dl>
          </section>

          <section className="dce-panel p-5">
            <p className="dce-section-title mb-3">Descrição</p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{org.descricao || 'Sem descrição registrada.'}</p>
          </section>

          {org.observacoes && (
            <section className="dce-panel p-5">
              <p className="dce-section-title mb-3">Observações Gerais</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{org.observacoes}</p>
            </section>
          )}
        </div>
      )}

      {aba === 'pessoas' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setVinculoEditando(null)
                setVinculoAberto(true)
              }}
              className="dce-btn-primary"
            >
              <UserPlus size={16} /> Relacionar Pessoa
            </button>
          </div>

          {vinculos.length === 0 ? (
            <EmptyState titulo="Nenhuma pessoa relacionada" descricao="Vincule pessoas já cadastradas no DCE a este registro." />
          ) : (
            <div className="space-y-3">
              {vinculos.map((v) => (
                <article key={v.id} className="dce-panel p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar nome={v.pessoaNome} size={42} />
                      <div>
                        <p className="font-medium text-white">{v.pessoaNome}</p>
                        {v.pessoaPassaporte && <p className="font-mono text-xs text-slate-500">Passaporte {v.pessoaPassaporte}</p>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SituacaoVinculoBadge situacao={v.situacao} />
                      <ConfiabilidadeBadge grau={v.confiabilidade} />
                      <button
                        onClick={() => {
                          setVinculoEditando(v)
                          setVinculoAberto(true)
                        }}
                        className="rounded-md border border-white/10 p-1.5 text-slate-400 hover:border-gold-500/40 hover:text-white"
                        title="Editar vínculo"
                      >
                        <Pencil size={14} />
                      </button>
                      {podeEditar && (
                        <button
                          onClick={() => setExcluirVinculo(v)}
                          className="rounded-md border border-white/10 p-1.5 text-red-300 hover:bg-red-500/10"
                          title="Remover vínculo"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  {v.descricao && <p className="mt-3 text-sm text-slate-300">{v.descricao}</p>}
                  {v.observacoes && <p className="mt-1 text-xs text-slate-400">{v.observacoes}</p>}
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/5 pt-2 text-[0.68rem] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Link2 size={12} /> Origem: {v.origemInformacao ?? '—'}
                    </span>
                    <span>Registrado por {v.registradoPorNome ?? '—'}</span>
                    <span>{formatDateTime(v.criadoEm)}</span>
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {aba === 'evidencias' && <GaleriaEvidencias organizacaoId={org.id} onAlterou={() => void carregar()} />}

      {aba === 'anotacoes' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setAnotacaoEditando(null)
                setAnotacaoAberta(true)
              }}
              className="dce-btn-primary"
            >
              <Plus size={16} /> Nova Anotação
            </button>
          </div>

          {anotacoes.length === 0 ? (
            <EmptyState titulo="Nenhuma anotação registrada" descricao="Registre observações e análises complementares sobre este registro." />
          ) : (
            <div className="space-y-3">
              {anotacoes.map((a) => (
                <article key={a.id} className="dce-panel p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base text-white">
                        {a.titulo}
                        {a.editado && <span className="ml-2 text-[0.68rem] font-normal uppercase tracking-wide text-slate-500">editado</span>}
                      </h3>
                      <p className="text-[0.68rem] text-slate-500">
                        {a.autorNome ?? 'Desconhecido'}
                        {a.autorPatente ? ` · ${a.autorPatente}` : ''} · {formatDateTime(a.criadoEm)}
                      </p>
                    </div>
                    {podeEditarAnotacao(a) && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setAnotacaoEditando(a)
                            setAnotacaoAberta(true)
                          }}
                          className="rounded-md border border-white/10 p-1.5 text-slate-400 hover:border-gold-500/40 hover:text-white"
                          title="Editar anotação"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setExcluirAnotacao(a)}
                          className="rounded-md border border-white/10 p-1.5 text-red-300 hover:bg-red-500/10"
                          title="Excluir anotação"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{a.conteudo}</p>
                  {a.editado && <p className="mt-2 text-[0.68rem] text-slate-500">Atualizada em {formatDateTime(a.atualizadoEm)}</p>}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {aba === 'historico' && (
        <section className="dce-panel p-5">
          <p className="dce-section-title mb-5">Histórico de Alterações</p>
          {historico.length === 0 ? (
            <EmptyState titulo="Sem histórico registrado" />
          ) : (
            <ol className="relative space-y-4 border-l border-white/10 pl-5">
              {historico.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full border border-gold-500/60 bg-navy-950" />
                  <p className="text-sm text-slate-200">{h.detalhe ?? h.acao}</p>
                  <p className="text-[0.68rem] uppercase tracking-wide text-slate-500">
                    {h.entidade} · {h.oficialNome ?? 'Sistema'} · {formatDateTime(h.criadoEm)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* Modais */}
      <ModalOrganizacao
        aberto={editarOrg}
        onFechar={() => setEditarOrg(false)}
        inicial={org}
        onSalvo={() => void carregar()}
      />

      <ModalVinculo
        aberto={vinculoAberto}
        organizacaoId={org.id}
        inicial={vinculoEditando}
        onFechar={() => setVinculoAberto(false)}
        onSalvo={() => void carregar()}
      />

      <Modal
        aberto={anotacaoAberta}
        onFechar={() => setAnotacaoAberta(false)}
        titulo={anotacaoEditando ? 'Editar Anotação' : 'Nova Anotação'}
        footer={
          <>
            <button onClick={() => setAnotacaoAberta(false)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={salvarAnotacao} disabled={anotSalvando} className="dce-btn-primary">
              {anotSalvando ? 'Salvando...' : 'Salvar Anotação'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {anotErro && <InlineError>{anotErro}</InlineError>}
          <Field label="Título">
            <input value={anotTitulo} onChange={(e) => setAnotTitulo(e.target.value)} className="dce-input" placeholder="Ex: Padrão de atuação" />
          </Field>
          <Field label="Conteúdo">
            <textarea value={anotConteudo} onChange={(e) => setAnotConteudo(e.target.value)} className="dce-input" rows={6} placeholder="Registre observações complementares..." />
          </Field>
        </div>
      </Modal>

      <Modal
        aberto={confirmarArquivar}
        onFechar={() => setConfirmarArquivar(false)}
        titulo="Arquivar Registro"
        footer={
          <>
            <button onClick={() => setConfirmarArquivar(false)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={arquivar} disabled={acaoEmAndamento} className="dce-btn-primary">
              <Archive size={16} /> {acaoEmAndamento ? 'Arquivando...' : 'Arquivar'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          Arquivar <strong className="text-gold-300">{org.nome}</strong>? O registro permanece no acervo com a situação
          &quot;Arquivado&quot; e a ação é registrada no histórico.
        </p>
      </Modal>

      <Modal
        aberto={confirmarExcluir}
        onFechar={() => setConfirmarExcluir(false)}
        titulo="Excluir Registro"
        footer={
          <>
            <button onClick={() => setConfirmarExcluir(false)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={excluir} disabled={acaoEmAndamento} className="dce-btn-danger">
              <Trash2 size={16} /> {acaoEmAndamento ? 'Excluindo...' : 'Excluir'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          Excluir definitivamente <strong className="text-gold-300">{org.nome}</strong>? Vínculos, evidências e anotações
          associados serão removidos. Esta ação será registrada na auditoria.
        </p>
      </Modal>

      <Modal
        aberto={!!excluirVinculo}
        onFechar={() => setExcluirVinculo(null)}
        titulo="Remover Vínculo"
        footer={
          <>
            <button onClick={() => setExcluirVinculo(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={confirmarExclusaoVinculo} className="dce-btn-danger">
              <Trash2 size={16} /> Remover
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          Remover o vínculo de <strong className="text-gold-300">{excluirVinculo?.pessoaNome}</strong> com esta organização?
        </p>
      </Modal>

      <Modal
        aberto={!!excluirAnotacao}
        onFechar={() => setExcluirAnotacao(null)}
        titulo="Excluir Anotação"
        footer={
          <>
            <button onClick={() => setExcluirAnotacao(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={confirmarExclusaoAnotacao} className="dce-btn-danger">
              <Trash2 size={16} /> Excluir
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          Excluir a anotação <strong className="text-gold-300">{excluirAnotacao?.titulo}</strong>?
        </p>
      </Modal>
    </div>
  )
}
