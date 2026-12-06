import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  History,
  Pencil,
  Search,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Field } from '@/components/ui/Field'
import { EmptyState, InlineError, InlineSuccess, Spinner } from '@/components/ui/Feedback'
import { StatusContaBadge, Tag } from '@/components/ui/Badges'
import { Avatar } from '@/components/ui/Avatar'
import { dceApi } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import { PATENTES_NIVEL_3, SETOR_PADRAO_NOVATOS, type LogAuditoria, type Oficial, type StatusConta } from '@/types'

const FILTROS_STATUS: { valor: '' | StatusConta; label: string }[] = [
  { valor: '', label: 'Todas as situações' },
  { valor: 'PENDENTE', label: 'Pendentes' },
  { valor: 'ATIVO', label: 'Ativos' },
  { valor: 'BLOQUEADO', label: 'Bloqueados' },
]

function formatarData(valor?: string | null) {
  if (!valor) return '—'
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleString('pt-BR')
}

function StatCard({ titulo, valor, icone }: { titulo: string; valor: number; icone: ReactNode }) {
  return (
    <div className="dce-panel flex items-center gap-3 p-4">
      <div className="rounded-md border border-gold-500/20 bg-gold-500/10 p-2 text-gold-300">{icone}</div>
      <div>
        <p className="text-2xl font-semibold text-white">{valor}</p>
        <p className="text-xs uppercase tracking-wider text-slate-400">{titulo}</p>
      </div>
    </div>
  )
}

export default function Recrutamento() {
  const oficialLogado = useAuthStore((s) => s.oficial)
  const ehAdmin = oficialLogado?.nivelAcesso === 1

  const [nivel3, setNivel3] = useState<Oficial[]>([])
  const [recrutadores, setRecrutadores] = useState<Oficial[]>([])
  const [todosOficiais, setTodosOficiais] = useState<Oficial[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [salvando, setSalvando] = useState(false)

  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<'' | StatusConta>('')

  const [detalhe, setDetalhe] = useState<Oficial | null>(null)
  const [historico, setHistorico] = useState<LogAuditoria[]>([])
  const [carregandoHistorico, setCarregandoHistorico] = useState(false)

  const [aprovando, setAprovando] = useState<Oficial | null>(null)
  const [patenteAprovacao, setPatenteAprovacao] = useState<string>('Recruta')

  const [editando, setEditando] = useState<Oficial | null>(null)
  const [editPatente, setEditPatente] = useState<string>('Recruta')
  const [editStatus, setEditStatus] = useState<StatusConta>('ATIVO')

  const [recusando, setRecusando] = useState<Oficial | null>(null)
  const [buscaAdmin, setBuscaAdmin] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const lista = await dceApi.listarNivel3()
      setNivel3(lista)
      if (ehAdmin) {
        const [recs, todos] = await Promise.all([dceApi.listarRecrutadores(), dceApi.listarOficiais()])
        setRecrutadores(recs)
        setTodosOficiais(todos)
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível carregar a área de recrutamento.')
    } finally {
      setCarregando(false)
    }
  }, [ehAdmin])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const abrirDetalhe = async (o: Oficial) => {
    setDetalhe(o)
    setHistorico([])
    setCarregandoHistorico(true)
    try {
      setHistorico(await dceApi.historicoRecrutamento(o.id))
    } catch {
      setHistorico([])
    } finally {
      setCarregandoHistorico(false)
    }
  }

  const abrirAprovacao = (o: Oficial) => {
    setAprovando(o)
    setPatenteAprovacao(PATENTES_NIVEL_3.includes(o.patente as (typeof PATENTES_NIVEL_3)[number]) ? o.patente : 'Recruta')
  }

  const abrirEdicao = (o: Oficial) => {
    setEditando(o)
    setEditPatente(PATENTES_NIVEL_3.includes(o.patente as (typeof PATENTES_NIVEL_3)[number]) ? o.patente : PATENTES_NIVEL_3[0])
    setEditStatus(o.statusConta)
  }

  const aprovar = async () => {
    if (!aprovando) return
    setSalvando(true)
    setErro('')
    try {
      await dceApi.aprovarRecruta(aprovando.id, patenteAprovacao)
      setSucesso(`Candidatura de ${aprovando.nome} aprovada como ${patenteAprovacao}.`)
      setAprovando(null)
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível aprovar a candidatura.')
    } finally {
      setSalvando(false)
    }
  }

  const salvarEdicao = async () => {
    if (!editando) return
    setSalvando(true)
    setErro('')
    try {
      await dceApi.atualizarRecruta(editando.id, { patente: editPatente, statusConta: editStatus })
      setSucesso(`Cadastro de ${editando.nome} atualizado.`)
      setEditando(null)
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível atualizar o cadastro.')
    } finally {
      setSalvando(false)
    }
  }

  const confirmarRecusa = async () => {
    if (!recusando) return
    setSalvando(true)
    setErro('')
    try {
      await dceApi.recusarRecruta(recusando.id)
      setSucesso(`Solicitação de ${recusando.nome} recusada.`)
      setRecusando(null)
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível recusar a solicitação.')
    } finally {
      setSalvando(false)
    }
  }

  const alternarRecrutador = async (o: Oficial) => {
    setSalvando(true)
    setErro('')
    try {
      if (o.recrutador) {
        await dceApi.revogarRecrutador(o.id)
        setSucesso(`Permissão de recrutador revogada de ${o.nome}.`)
      } else {
        await dceApi.concederRecrutador(o.id)
        setSucesso(`Permissão de recrutador concedida a ${o.nome}.`)
      }
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível alterar a permissão.')
    } finally {
      setSalvando(false)
    }
  }

  const termo = busca.trim().toLowerCase()
  const filtrados = useMemo(
    () =>
      nivel3.filter(
        (o) =>
          (!filtroStatus || o.statusConta === filtroStatus) &&
          (!termo ||
            o.nome.toLowerCase().includes(termo) ||
            o.passaporte.includes(termo) ||
            o.email.toLowerCase().includes(termo)),
      ),
    [nivel3, filtroStatus, termo],
  )

  const termoAdmin = buscaAdmin.trim().toLowerCase()
  const candidatosAdmin = useMemo(
    () =>
      todosOficiais
        .filter(
          (o) =>
            !termoAdmin ||
            o.nome.toLowerCase().includes(termoAdmin) ||
            o.passaporte.includes(termoAdmin) ||
            o.email.toLowerCase().includes(termoAdmin),
        )
        .slice(0, 12),
    [todosOficiais, termoAdmin],
  )

  const pendentes = nivel3.filter((o) => o.statusConta === 'PENDENTE').length
  const ativos = nivel3.filter((o) => o.statusConta === 'ATIVO').length

  return (
    <div className="space-y-6">
      <header>
        <p className="dce-section-title">
          <ClipboardList size={14} /> Recrutamento
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-white">Central de Recrutamento</h1>
        <p className="mt-1 text-sm text-slate-400">
          Gestão de candidaturas e praças de Nível 3. Patente, situação e histórico dos recrutas.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard titulo="Usuários Nível 3" valor={nivel3.length} icone={<Users size={18} />} />
        <StatCard titulo="Pendentes" valor={pendentes} icone={<UserPlus size={18} />} />
        <StatCard titulo="Ativos" valor={ativos} icone={<BadgeCheck size={18} />} />
        {ehAdmin && <StatCard titulo="Recrutadores" valor={recrutadores.length} icone={<ShieldCheck size={18} />} />}
      </div>

      {ehAdmin && (
        <div className="dce-panel space-y-4 p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-gold-400" />
            <h2 className="font-display text-lg text-white">Gestão de Recrutadores</h2>
          </div>
          <p className="text-xs text-slate-400">
            Conceda ou revogue a permissão extra de recrutador. Recrutadores ativos:
          </p>
          {recrutadores.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum recrutador ativo no momento.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {recrutadores.map((r) => (
                <Tag key={r.id} className="border-gold-500/40 bg-gold-500/10 text-gold-200">
                  <ShieldCheck size={13} /> {r.nome} · {r.patente}
                </Tag>
              ))}
            </div>
          )}
          <div className="border-t border-white/5 pt-4">
            <Field label="Buscar oficial para conceder/revogar">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  value={buscaAdmin}
                  onChange={(e) => setBuscaAdmin(e.target.value)}
                  className="dce-input pl-9"
                  placeholder="Nome, passaporte ou e-mail..."
                />
              </div>
            </Field>
            <div className="mt-3 space-y-1">
              {candidatosAdmin.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/5 bg-white/[0.02] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar nome={o.nome} fotoUrl={o.fotoUrl} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-sm text-white">{o.nome}</p>
                      <p className="truncate text-xs text-slate-500">
                        {o.passaporte} · {o.patente} · N{o.nivelAcesso}
                      </p>
                    </div>
                  </div>
                  {o.recrutador ? (
                    <button
                      onClick={() => alternarRecrutador(o)}
                      disabled={salvando}
                      className="dce-btn-ghost !text-red-300 hover:!bg-red-500/10"
                      title="Revogar permissão de recrutador"
                    >
                      <ShieldOff size={15} /> Revogar
                    </button>
                  ) : (
                    <button
                      onClick={() => alternarRecrutador(o)}
                      disabled={salvando}
                      className="dce-btn-secondary"
                      title="Conceder permissão de recrutador"
                    >
                      <ShieldCheck size={15} /> Conceder
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="dce-panel grid gap-3 p-3 sm:grid-cols-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="dce-input pl-9"
            placeholder="Buscar por nome, passaporte ou e-mail..."
          />
        </div>
        <select value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value as '' | StatusConta)} className="dce-input">
          {FILTROS_STATUS.map((f) => (
            <option key={f.valor} value={f.valor}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {erro && <InlineError>{erro}</InlineError>}
      {sucesso && <InlineSuccess>{sucesso}</InlineSuccess>}

      {carregando ? (
        <Spinner label="Carregando usuários de Nível 3..." />
      ) : filtrados.length === 0 ? (
        <EmptyState titulo="Nenhum usuário de Nível 3 encontrado" />
      ) : (
        <div className="dce-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="dce-table min-w-[920px]">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Passaporte</th>
                  <th>Patente</th>
                  <th>Setor</th>
                  <th>Situação</th>
                  <th>Recrutador</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar nome={o.nome} fotoUrl={o.fotoUrl} size={36} />
                        <div>
                          <p className="font-medium text-white">{o.nome}</p>
                          <p className="text-xs text-slate-500">{o.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono text-slate-300">{o.passaporte}</td>
                    <td className="text-slate-200">{o.patente}</td>
                    <td className="text-slate-300">{o.departamento}</td>
                    <td>
                      <StatusContaBadge status={o.statusConta} />
                    </td>
                    <td>
                      {o.recrutador ? (
                        <Tag className="border-gold-500/40 bg-gold-500/10 text-gold-200">
                          <ShieldCheck size={13} /> Recrutador
                        </Tag>
                      ) : (
                        <span className="text-xs text-slate-600">—</span>
                      )}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => abrirDetalhe(o)}
                          className="rounded-md border border-white/10 p-2 text-slate-400 hover:border-gold-500/40 hover:text-white"
                          title="Detalhes"
                        >
                          <UserRound size={15} />
                        </button>
                        {o.statusConta === 'PENDENTE' && (
                          <>
                            <button
                              onClick={() => abrirAprovacao(o)}
                              className="rounded-md border border-emerald-500/30 p-2 text-emerald-300 hover:bg-emerald-500/10"
                              title="Aprovar candidatura"
                            >
                              <CheckCircle2 size={15} />
                            </button>
                            <button
                              onClick={() => setRecusando(o)}
                              className="rounded-md border border-red-500/30 p-2 text-red-300 hover:bg-red-500/10"
                              title="Recusar candidatura"
                            >
                              <XCircle size={15} />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => abrirEdicao(o)}
                          className="rounded-md border border-white/10 p-2 text-slate-400 hover:border-gold-500/40 hover:text-white"
                          title="Editar patente e situação"
                        >
                          <Pencil size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Painel de detalhes do usuário */}
      <Modal
        aberto={!!detalhe}
        onFechar={() => setDetalhe(null)}
        titulo="Ficha de Recrutamento"
        subtitulo={detalhe?.nome}
        larguraMax="max-w-2xl"
      >
        {detalhe && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar nome={detalhe.nome} fotoUrl={detalhe.fotoUrl} size={56} />
              <div>
                <p className="text-lg font-semibold text-white">{detalhe.nome}</p>
                <p className="text-sm text-slate-400">
                  {detalhe.patente} · Nível {detalhe.nivelAcesso}
                </p>
                <div className="mt-1 flex gap-2">
                  <StatusContaBadge status={detalhe.statusConta} />
                  {detalhe.recrutador && (
                    <Tag className="border-gold-500/40 bg-gold-500/10 text-gold-200">
                      <ShieldCheck size={13} /> Recrutador
                    </Tag>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <InfoRotulo rotulo="Passaporte" valor={detalhe.passaporte} />
              <InfoRotulo rotulo="E-mail" valor={detalhe.email} />
              <InfoRotulo rotulo="Setor" valor={detalhe.departamento} />
              <InfoRotulo rotulo="Divisão pretendida" valor={detalhe.divisaoPretendida || '—'} />
              <InfoRotulo rotulo="Cadastrado em" valor={formatarData(detalhe.criadoEm)} />
              <InfoRotulo rotulo="Medalhas" valor={String(detalhe.medalhas?.length ?? 0)} />
            </div>

            {detalhe.respostasEdital && (
              <div>
                <p className="dce-label">Respostas do edital</p>
                <p className="rounded-md border border-white/5 bg-white/[0.02] p-3 text-sm text-slate-300">
                  {detalhe.respostasEdital}
                </p>
              </div>
            )}

            <div>
              <p className="dce-label flex items-center gap-2">
                <History size={14} /> Histórico de alterações
              </p>
              {carregandoHistorico ? (
                <Spinner label="Carregando histórico..." />
              ) : historico.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhuma alteração registrada.</p>
              ) : (
                <ul className="space-y-1">
                  {historico.map((h) => (
                    <li key={h.id} className="rounded-md border border-white/5 bg-white/[0.02] px-3 py-2">
                      <p className="text-sm text-slate-200">{h.detalhe}</p>
                      <p className="text-xs text-slate-500">
                        {h.acao} · {h.oficialNome ?? 'Sistema'} · {formatarData(h.criadoEm)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Aprovar candidatura */}
      <Modal
        aberto={!!aprovando}
        onFechar={() => setAprovando(null)}
        titulo="Aprovar Candidatura"
        subtitulo={aprovando?.nome}
        footer={
          <>
            <button onClick={() => setAprovando(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={aprovar} disabled={salvando} className="dce-btn-primary">
              <CheckCircle2 size={16} /> {salvando ? 'Aprovando...' : 'Aprovar'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Patente de Nível 3" hint="O recrutador aprova mantendo o nível 3; o recruta é direcionado automaticamente ao setor SENTINELA.">
            <select value={patenteAprovacao} onChange={(e) => setPatenteAprovacao(e.target.value)} className="dce-input">
              {PATENTES_NIVEL_3.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-center justify-between rounded-md border border-white/5 bg-white/[0.02] px-3 py-2">
            <span className="text-xs uppercase tracking-wider text-slate-500">Setor</span>
            <span className="text-sm font-semibold text-white">{SETOR_PADRAO_NOVATOS}</span>
          </div>
        </div>
      </Modal>

      {/* Editar patente / situação */}
      <Modal
        aberto={!!editando}
        onFechar={() => setEditando(null)}
        titulo="Editar Recruta"
        subtitulo={editando?.nome}
        footer={
          <>
            <button onClick={() => setEditando(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={salvarEdicao} disabled={salvando} className="dce-btn-primary">
              <Pencil size={16} /> {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Patente">
            <select value={editPatente} onChange={(e) => setEditPatente(e.target.value)} className="dce-input">
              {PATENTES_NIVEL_3.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Situação da conta">
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as StatusConta)}
              className="dce-input"
            >
              <option value="ATIVO">Ativo</option>
              <option value="PENDENTE">Pendente</option>
              <option value="BLOQUEADO">Bloqueado</option>
            </select>
          </Field>
        </div>
      </Modal>

      {/* Recusar candidatura */}
      <Modal
        aberto={!!recusando}
        onFechar={() => setRecusando(null)}
        titulo="Recusar Candidatura"
        footer={
          <>
            <button onClick={() => setRecusando(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={confirmarRecusa} className="dce-btn-danger">
              <XCircle size={16} /> Recusar
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          Remover definitivamente a solicitação de <strong className="text-gold-300">{recusando?.nome}</strong>? A ação
          será registrada no histórico.
        </p>
      </Modal>
    </div>
  )
}

function InfoRotulo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-md border border-white/5 bg-white/[0.02] px-3 py-2">
      <p className="text-[0.68rem] uppercase tracking-wider text-slate-500">{rotulo}</p>
      <p className="truncate text-sm text-slate-200">{valor}</p>
    </div>
  )
}
