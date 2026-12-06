import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  BellRing,
  ClipboardList,
  Fingerprint,
  Image as ImageIcon,
  Plus,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { EmptyState, InlineError, Spinner } from '@/components/ui/Feedback'
import { ImagemPrivada } from '@/components/ui/ImagemPrivada'
import {
  CategoriaTag,
  CoresOrganizacao,
  RotuloSituacao,
  SituacaoRegistroBadge,
} from '@/components/inteligencia/InteligenciaBadges'
import { ModalOrganizacao } from '@/components/inteligencia/ModalOrganizacao'
import { dceApi } from '@/services/api'
import {
  CATEGORIAS_ORGANIZACAO,
  SITUACOES_REGISTRO,
  type CategoriaOrganizacao,
  type OrganizacaoResumo,
  type ResumoInteligencia,
  type SituacaoRegistro,
} from '@/types'
import { formatDateTime, iniciais } from '@/utils/format'

function Indicador({
  icon,
  label,
  valor,
  destaque,
}: {
  icon: React.ReactNode
  label: string
  valor: string | number
  destaque?: boolean
}) {
  return (
    <div className={`dce-panel flex items-center gap-3 p-4 ${destaque ? 'border-gold-500/30' : ''}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-md ${destaque ? 'bg-gold-500/15 text-gold-300' : 'bg-white/5 text-slate-300'}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="font-display text-2xl text-white">{valor}</p>
      </div>
    </div>
  )
}

function CartaoOrganizacao({ org }: { org: OrganizacaoResumo }) {
  return (
    <Link
      to={`/inteligencia/${org.id}`}
      className="dce-panel group flex flex-col overflow-hidden transition hover:border-gold-500/40"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-navy-950">
        {org.imagemUrl ? (
          <ImagemPrivada
            url={org.imagemUrl}
            alt={org.nome}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full w-full place-items-center font-display text-3xl text-gold-300/70">
            {iniciais(org.nome)}
          </div>
        )}
        <div className="absolute left-2 top-2 flex gap-1">
          {org.cores.slice(0, 4).map((c, i) => (
            <span key={`${c}-${i}`} style={{ backgroundColor: c }} className="h-4 w-4 rounded-full border border-white/30 shadow" />
          ))}
        </div>
        <div className="absolute right-2 top-2">
          <SituacaoRegistroBadge situacao={org.situacao} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <h3 className="font-display text-lg leading-tight text-white group-hover:text-gold-200">{org.nome}</h3>
          <p className="text-xs text-slate-400">
            {org.sigla ? <span className="font-mono text-gold-300/90">{org.sigla}</span> : null}
            {org.sigla && org.nomeAlternativo ? ' · ' : ''}
            {org.nomeAlternativo ?? ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoriaTag categoria={org.categoria} />
          <CoresOrganizacao cores={org.cores} tamanho={12} />
        </div>
        {org.areaAtuacao && <p className="line-clamp-1 text-xs text-slate-500">{org.areaAtuacao}</p>}
        <div className="mt-auto flex items-center justify-between border-t border-white/5 pt-3 text-[0.7rem] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Users size={13} /> {org.totalPessoas} pessoa(s)
          </span>
          <span className="inline-flex items-center gap-1">
            <ImageIcon size={13} /> {org.totalEvidencias}
          </span>
          <span>Atualizado {formatDateTime(org.atualizadoEm)}</span>
        </div>
      </div>
    </Link>
  )
}

export default function Inteligencia() {
  const [resumo, setResumo] = useState<ResumoInteligencia | null>(null)
  const [orgs, setOrgs] = useState<OrganizacaoResumo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [situacao, setSituacao] = useState<SituacaoRegistro | ''>('')
  const [categoria, setCategoria] = useState<CategoriaOrganizacao | ''>('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [novoAberto, setNovoAberto] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const [res, lista] = await Promise.all([
        dceApi.inteligenciaResumo(),
        dceApi.inteligenciaOrganizacoes({
          busca: busca.trim() || undefined,
          situacao: situacao || undefined,
          categoria: categoria || undefined,
          de: de || undefined,
          ate: ate || undefined,
        }),
      ])
      setResumo(res)
      setOrgs(lista)
    } catch {
      setErro('Não foi possível carregar o painel de inteligência.')
    } finally {
      setCarregando(false)
    }
  }, [busca, situacao, categoria, de, ate])

  // Debounce leve da busca/filtros para evitar requisições a cada tecla.
  useEffect(() => {
    const t = window.setTimeout(() => {
      void carregar()
    }, 250)
    return () => window.clearTimeout(t)
  }, [carregar])

  const limparFiltros = () => {
    setBusca('')
    setSituacao('')
    setCategoria('')
    setDe('')
    setAte('')
  }

  const temFiltro = !!(busca || situacao || categoria || de || ate)

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="dce-section-title">
            <Fingerprint size={14} /> Central de Inteligência · PRISM
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-white">Módulo de Inteligência</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Acervo privado de registros de gangs e facções. Acesso restrito a setores autorizados — todas as operações são auditadas.
          </p>
        </div>
        <button onClick={() => setNovoAberto(true)} className="dce-btn-primary shrink-0">
          <Plus size={16} /> Novo Registro
        </button>
      </header>

      {resumo && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Indicador icon={<ClipboardList size={20} />} label="Organizações" valor={resumo.totalOrganizacoes} destaque />
          <Indicador icon={<ShieldAlert size={20} />} label="Registros ativos" valor={resumo.registrosAtivos} />
          <Indicador icon={<Users size={20} />} label="Pessoas vinculadas" valor={resumo.totalPessoasVinculadas} />
          <Indicador icon={<ImageIcon size={20} />} label="Evidências" valor={resumo.totalEvidencias} />
          <Indicador icon={<BellRing size={20} />} label="Atualizados (7d)" valor={resumo.atualizadosRecentes} />
        </div>
      )}

      <section className="dce-panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="dce-input pl-9"
            placeholder="Buscar nome, sigla, território..."
          />
        </label>
        <select value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoRegistro | '')} className="dce-input">
          <option value="">Todas as situações</option>
          {SITUACOES_REGISTRO.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaOrganizacao | '')} className="dce-input">
          <option value="">Todas as categorias</option>
          {CATEGORIAS_ORGANIZACAO.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="dce-input" title="Cadastro a partir de" />
        <div className="flex gap-2">
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="dce-input" title="Cadastro até" />
          {temFiltro && (
            <button onClick={limparFiltros} className="dce-btn-ghost shrink-0 !px-3" title="Limpar filtros">
              Limpar
            </button>
          )}
        </div>
      </section>

      {erro && <InlineError>{erro}</InlineError>}

      {carregando ? (
        <Spinner label="Carregando registros..." />
      ) : orgs.length === 0 ? (
        <EmptyState
          titulo={temFiltro ? 'Nenhum registro encontrado' : 'Nenhum registro cadastrado'}
          descricao={temFiltro ? 'Ajuste os filtros ou a busca para localizar registros.' : 'Cadastre a primeira gang ou facção para iniciar o acervo.'}
          acao={
            !temFiltro ? (
              <button onClick={() => setNovoAberto(true)} className="dce-btn-primary mt-2">
                <Plus size={16} /> Novo Registro
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {orgs.map((org) => (
            <CartaoOrganizacao key={org.id} org={org} />
          ))}
        </div>
      )}

      {resumo && (resumo.ultimosRegistros.length > 0 || resumo.atualizadosRecentemente.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="dce-panel overflow-hidden">
            <div className="border-b border-white/5 px-4 py-3">
              <p className="dce-section-title">
                <Plus size={14} /> Últimos registros adicionados
              </p>
            </div>
            <ul className="divide-y divide-white/5">
              {resumo.ultimosRegistros.map((o) => (
                <li key={o.id}>
                  <Link to={`/inteligencia/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-white/[0.03]">
                    <span className="truncate text-slate-200">{o.nome}</span>
                    <span className="shrink-0 text-xs text-slate-500">{formatDateTime(o.criadoEm)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="dce-panel overflow-hidden">
            <div className="border-b border-white/5 px-4 py-3">
              <p className="dce-section-title">
                <Archive size={14} /> Registros atualizados recentemente
              </p>
            </div>
            <ul className="divide-y divide-white/5">
              {resumo.atualizadosRecentemente.map((o) => (
                <li key={o.id}>
                  <Link to={`/inteligencia/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-white/[0.03]">
                    <span className="truncate text-slate-200">{o.nome}</span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {RotuloSituacao(o.situacao)} · {formatDateTime(o.atualizadoEm)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <ModalOrganizacao aberto={novoAberto} onFechar={() => setNovoAberto(false)} onSalvo={() => void carregar()} />
    </div>
  )
}
