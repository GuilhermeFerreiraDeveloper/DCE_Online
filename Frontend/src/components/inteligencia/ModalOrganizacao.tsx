import { useEffect, useState } from 'react'
import { Palette, Plus, Save, X } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Field } from '@/components/ui/Field'
import { InlineError } from '@/components/ui/Feedback'
import { dceApi } from '@/services/api'
import {
  CATEGORIAS_ORGANIZACAO,
  PALETA_FACCAO,
  SITUACOES_REGISTRO,
  type CategoriaOrganizacao,
  type OrganizacaoDetalhe,
  type SituacaoRegistro,
} from '@/types'

interface ModalOrganizacaoProps {
  aberto: boolean
  onFechar: () => void
  onSalvo: (org: OrganizacaoDetalhe) => void
  /** Quando informado, o modal entra em modo de edição. */
  inicial?: OrganizacaoDetalhe | null
}

export function ModalOrganizacao({ aberto, onFechar, onSalvo, inicial }: ModalOrganizacaoProps) {
  const [nome, setNome] = useState('')
  const [nomeAlternativo, setNomeAlternativo] = useState('')
  const [sigla, setSigla] = useState('')
  const [descricao, setDescricao] = useState('')
  const [areaAtuacao, setAreaAtuacao] = useState('')
  const [categoria, setCategoria] = useState<CategoriaOrganizacao>('FACCAO')
  const [situacao, setSituacao] = useState<SituacaoRegistro>('ATIVO')
  const [observacoes, setObservacoes] = useState('')
  const [cores, setCores] = useState<string[]>([])
  const [corCustom, setCorCustom] = useState('#e11d48')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    setErro('')
    if (inicial) {
      setNome(inicial.nome)
      setNomeAlternativo(inicial.nomeAlternativo ?? '')
      setSigla(inicial.sigla ?? '')
      setDescricao(inicial.descricao ?? '')
      setAreaAtuacao(inicial.areaAtuacao ?? '')
      setCategoria(inicial.categoria)
      setSituacao(inicial.situacao)
      setObservacoes(inicial.observacoes ?? '')
      setCores(inicial.cores ?? [])
    } else {
      setNome('')
      setNomeAlternativo('')
      setSigla('')
      setDescricao('')
      setAreaAtuacao('')
      setCategoria('FACCAO')
      setSituacao('ATIVO')
      setObservacoes('')
      setCores([])
    }
  }, [aberto, inicial])

  const toggleCor = (cor: string) => {
    setCores((atual) => (atual.includes(cor) ? atual.filter((c) => c !== cor) : [...atual, cor]))
  }

  const adicionarCor = () => {
    const cor = corCustom.trim().toLowerCase()
    if (!cor || cores.includes(cor)) return
    setCores((atual) => [...atual, cor])
  }

  const salvar = async () => {
    if (!nome.trim()) {
      setErro('Informe o nome da gang/facção.')
      return
    }
    setSalvando(true)
    setErro('')
    const payload = {
      nome: nome.trim(),
      nomeAlternativo: nomeAlternativo.trim() || null,
      sigla: sigla.trim() || null,
      descricao: descricao.trim() || null,
      cores,
      areaAtuacao: areaAtuacao.trim() || null,
      categoria,
      situacao,
      observacoes: observacoes.trim() || null,
    }
    try {
      const org = inicial
        ? await dceApi.inteligenciaAtualizarOrganizacao(inicial.id, payload)
        : await dceApi.inteligenciaCriarOrganizacao(payload)
      onSalvo(org)
      onFechar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar o registro.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo={inicial ? 'Editar Registro' : 'Novo Registro'}
      subtitulo={inicial ? inicial.nome : 'Cadastro de gang / facção na central de inteligência'}
      larguraMax="max-w-3xl"
      footer={
        <>
          <button onClick={onFechar} className="dce-btn-ghost">
            Cancelar
          </button>
          <button onClick={salvar} disabled={salvando} className="dce-btn-primary">
            <Save size={16} /> {salvando ? 'Salvando...' : 'Salvar Registro'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {erro && <InlineError>{erro}</InlineError>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome da gang / facção *">
            <input value={nome} onChange={(e) => setNome(e.target.value)} className="dce-input" placeholder="Ex: Serpentes do Asfalto" />
          </Field>
          <Field label="Nome alternativo / apelido">
            <input
              value={nomeAlternativo}
              onChange={(e) => setNomeAlternativo(e.target.value)}
              className="dce-input"
              placeholder="Ex: ASA"
            />
          </Field>
          <Field label="Sigla">
            <input value={sigla} onChange={(e) => setSigla(e.target.value)} className="dce-input" placeholder="Ex: SERP" />
          </Field>
          <Field label="Área de atuação / território (PRISM)">
            <input
              value={areaAtuacao}
              onChange={(e) => setAreaAtuacao(e.target.value)}
              className="dce-input"
              placeholder="Ex: Zona Industrial — Distrito 07"
            />
          </Field>
          <Field label="Categoria">
            <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaOrganizacao)} className="dce-input">
              {CATEGORIAS_ORGANIZACAO.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Situação do registro">
            <select value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoRegistro)} className="dce-input">
              {SITUACOES_REGISTRO.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Descrição">
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className="dce-input"
            rows={3}
            placeholder="Contexto, estrutura, modus operandi..."
          />
        </Field>

        <Field label={`Cores características${cores.length ? ` (${cores.length})` : ''}`} hint="Clique na paleta para adicionar/remover. Cores múltiplas identificam a facção.">
          <div className="space-y-3 rounded-md border border-white/10 bg-navy-950/40 p-3">
            <div className="flex flex-wrap gap-2">
              {PALETA_FACCAO.map((cor) => {
                const ativo = cores.includes(cor)
                return (
                  <button
                    key={cor}
                    type="button"
                    onClick={() => toggleCor(cor)}
                    title={cor}
                    style={{ backgroundColor: cor }}
                    className={`h-8 w-8 rounded-md border transition ${
                      ativo ? 'ring-2 ring-gold-400 border-white/50' : 'border-white/15 hover:scale-110'
                    }`}
                  >
                    {ativo && <span className="sr-only">selecionada</span>}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                value={corCustom}
                onChange={(e) => setCorCustom(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-md border border-white/15 bg-transparent"
                aria-label="Selecionar cor personalizada"
              />
              <input
                value={corCustom}
                onChange={(e) => setCorCustom(e.target.value)}
                className="dce-input max-w-[140px] font-mono"
                placeholder="#ffffff"
              />
              <button type="button" onClick={adicionarCor} className="dce-btn-secondary !py-2">
                <Plus size={15} /> Adicionar
              </button>
            </div>

            {cores.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-white/5 pt-3">
                {cores.map((cor) => (
                  <span
                    key={cor}
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pl-1 pr-2 text-xs text-slate-300"
                  >
                    <span style={{ backgroundColor: cor }} className="h-4 w-4 rounded-full border border-white/20" />
                    <span className="font-mono">{cor}</span>
                    <button type="button" onClick={() => toggleCor(cor)} className="text-slate-400 hover:text-red-300">
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </Field>

        <Field label="Observações gerais">
          <textarea
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            className="dce-input"
            rows={2}
            placeholder="Notas adicionais, pendências, responsáveis..."
          />
        </Field>

        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Palette size={14} /> A data de cadastro e o responsável são registrados automaticamente.
        </p>
      </div>
    </Modal>
  )
}
