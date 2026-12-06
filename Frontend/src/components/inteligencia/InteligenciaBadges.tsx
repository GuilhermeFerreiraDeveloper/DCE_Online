import type { ReactNode } from 'react'
import {
  Archive,
  CircleDot,
  FileCheck2,
  HelpCircle,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react'
import { Tag } from '@/components/ui/Badges'
import {
  CATEGORIAS_ORGANIZACAO,
  GRAUS_CONFIABILIDADE,
  SITUACOES_REGISTRO,
  SITUACOES_VINCULO,
  type CategoriaOrganizacao,
  type GrauConfiabilidade,
  type SituacaoRegistro,
  type SituacaoVinculo,
} from '@/types'

const CLS_SITUACAO_REGISTRO: Record<SituacaoRegistro, { label: string; cls: string; icon: ReactNode }> = {
  ATIVO: { label: 'Ativo', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', icon: <CircleDot size={13} /> },
  INATIVO: { label: 'Inativo', cls: 'border-slate-500/40 bg-slate-500/10 text-slate-300', icon: <CircleDot size={13} /> },
  EM_ANALISE: { label: 'Em análise', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300', icon: <ShieldQuestion size={13} /> },
  ARQUIVADO: { label: 'Arquivado', cls: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-300', icon: <Archive size={13} /> },
}

export function SituacaoRegistroBadge({ situacao }: { situacao: SituacaoRegistro }) {
  const it = CLS_SITUACAO_REGISTRO[situacao]
  return (
    <Tag className={it.cls}>
      {it.icon}
      {it.label}
    </Tag>
  )
}

const CLS_VINCULO: Record<SituacaoVinculo, { label: string; cls: string; icon: ReactNode }> = {
  SUSPEITA: { label: 'Suspeita', cls: 'border-slate-500/40 bg-slate-500/10 text-slate-300', icon: <HelpCircle size={13} /> },
  EM_ANALISE: { label: 'Em análise', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300', icon: <ShieldQuestion size={13} /> },
  DOCUMENTADO: { label: 'Documentado', cls: 'border-sky-500/40 bg-sky-500/10 text-sky-300', icon: <FileCheck2 size={13} /> },
  CONFIRMADO: { label: 'Confirmado', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', icon: <ShieldCheck size={13} /> },
}

export function SituacaoVinculoBadge({ situacao }: { situacao: SituacaoVinculo }) {
  const it = CLS_VINCULO[situacao]
  return (
    <Tag className={it.cls}>
      {it.icon}
      {it.label}
    </Tag>
  )
}

const CLS_CONFIABILIDADE: Record<GrauConfiabilidade, string> = {
  NAO_AVALIADA: 'border-white/10 bg-white/5 text-slate-300',
  BAIXA: 'border-slate-500/40 bg-slate-500/10 text-slate-300',
  MEDIA: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  ALTA: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  CONFIRMADA: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
}

export function ConfiabilidadeBadge({ grau }: { grau: GrauConfiabilidade }) {
  const label = GRAUS_CONFIABILIDADE.find((g) => g.value === grau)?.label ?? grau
  return <Tag className={CLS_CONFIABILIDADE[grau]}>Confiabilidade: {label}</Tag>
}

export function CategoriaTag({ categoria }: { categoria: CategoriaOrganizacao }) {
  const label = CATEGORIAS_ORGANIZACAO.find((c) => c.value === categoria)?.label ?? categoria
  return <Tag className="border-white/10 bg-white/5 text-slate-300">{label}</Tag>
}

export function RotuloSituacao(situacao: SituacaoRegistro): string {
  return SITUACOES_REGISTRO.find((s) => s.value === situacao)?.label ?? situacao
}

export function RotuloVinculo(situacao: SituacaoVinculo): string {
  return SITUACOES_VINCULO.find((s) => s.value === situacao)?.label ?? situacao
}

/** Bolinhas com as cores características da organização. */
export function CoresOrganizacao({ cores, tamanho = 14 }: { cores: string[]; tamanho?: number }) {
  if (!cores || cores.length === 0) return <span className="text-xs text-slate-500">—</span>
  return (
    <span className="inline-flex items-center gap-1">
      {cores.map((c, i) => (
        <span
          key={`${c}-${i}`}
          title={c}
          style={{ backgroundColor: c, width: tamanho, height: tamanho }}
          className="inline-block rounded-full border border-white/20 shadow-sm"
        />
      ))}
    </span>
  )
}
