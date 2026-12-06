import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ClipboardPaste,
  ImagePlus,
  Maximize2,
  Pencil,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Field } from '@/components/ui/Field'
import { EmptyState, InlineError, Spinner } from '@/components/ui/Feedback'
import { ImagemPrivada } from '@/components/ui/ImagemPrivada'
import { dceApi } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import type { Evidencia } from '@/types'
import { formatDateTime } from '@/utils/format'

const MIMES_ACEITOS = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
const EXTENSOES_ACEITAS = ['JPG', 'JPEG', 'PNG', 'WEBP']
const TAMANHO_MAXIMO = 5 * 1024 * 1024

function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function lerComoDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}

export function GaleriaEvidencias({
  organizacaoId,
  onAlterou,
}: {
  organizacaoId: number
  /** Notificado após upload/edição/exclusão para o painel-pai recalcular contagens. */
  onAlterou?: () => void
}) {
  const oficial = useAuthStore((s) => s.oficial)
  const [evidencias, setEvidencias] = useState<Evidencia[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(0)
  const [arrastando, setArrastando] = useState(false)
  const [ampliada, setAmpliada] = useState<Evidencia | null>(null)
  const [editando, setEditando] = useState<Evidencia | null>(null)
  const [legenda, setLegenda] = useState('')
  const [descricao, setDescricao] = useState('')
  const [excluir, setExcluir] = useState<Evidencia | null>(null)
  const [salvando, setSalvando] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      setEvidencias(await dceApi.inteligenciaEvidencias(organizacaoId))
    } catch {
      setErro('Não foi possível carregar as evidências.')
    } finally {
      setCarregando(false)
    }
  }, [organizacaoId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  useEffect(() => {
    if (editando) {
      setLegenda(editando.legenda ?? '')
      setDescricao(editando.descricao ?? '')
    }
  }, [editando])

  const enviarArquivos = useCallback(
    async (arquivos: File[]) => {
      if (arquivos.length === 0) return
      setErro('')
      const validos: File[] = []
      for (const f of arquivos) {
        if (!MIMES_ACEITOS.includes(f.type)) {
          setErro(`Formato não permitido: ${f.name}. Use ${EXTENSOES_ACEITAS.join(', ')}.`)
          continue
        }
        if (f.size > TAMANHO_MAXIMO) {
          setErro(`"${f.name}" excede o limite de 5 MB.`)
          continue
        }
        validos.push(f)
      }
      if (validos.length === 0) return

      setEnviando(validos.length)
      try {
        for (const f of validos) {
          const dataUrl = await lerComoDataUrl(f)
          await dceApi.inteligenciaUploadEvidencia(organizacaoId, { dataUrl, nomeOriginal: f.name })
        }
        await carregar()
        onAlterou?.()
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível enviar a imagem.')
      } finally {
        setEnviando(0)
      }
    },
    [organizacaoId, carregar, onAlterou],
  )

  const aoSelecionar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : []
    void enviarArquivos(files)
    e.target.value = ''
  }

  const aoColar = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items
    if (!items) return
    const arquivos: File[] = []
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile()
        if (f) arquivos.push(f)
      }
    }
    if (arquivos.length > 0) {
      e.preventDefault()
      void enviarArquivos(arquivos)
    }
  }

  const aoSoltar = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setArrastando(false)
    const files = Array.from(e.dataTransfer?.files ?? [])
    void enviarArquivos(files)
  }

  const podeExcluir = (e: Evidencia) => oficial?.nivelAcesso === 1 || e.enviadoPorId === oficial?.id

  const salvarEdicao = async () => {
    if (!editando) return
    setSalvando(true)
    setErro('')
    try {
      await dceApi.inteligenciaAtualizarEvidencia(editando.id, {
        legenda: legenda.trim() || null,
        descricao: descricao.trim() || null,
      })
      setEditando(null)
      await carregar()
      onAlterou?.()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar a evidência.')
    } finally {
      setSalvando(false)
    }
  }

  const confirmarExclusao = async () => {
    if (!excluir) return
    setErro('')
    try {
      await dceApi.inteligenciaExcluirEvidencia(excluir.id)
      setExcluir(null)
      await carregar()
      onAlterou?.()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível excluir a evidência.')
    }
  }

  return (
    <div className="space-y-4">
      {erro && <InlineError>{erro}</InlineError>}

      {/* Área de upload: arquivo, arrastar e CTRL+V */}
      <div
        tabIndex={0}
        onPaste={aoColar}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={aoSoltar}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center outline-none transition ${
          arrastando ? 'border-gold-500/70 bg-gold-500/10' : 'border-white/15 bg-white/[0.02] hover:border-gold-500/40 hover:bg-white/[0.04]'
        } focus:border-gold-500/70 focus:ring-2 focus:ring-gold-500/20`}
      >
        <UploadCloud size={26} className="text-gold-400" />
        <p className="text-sm font-medium text-slate-200">
          {enviando > 0 ? `Enviando ${enviando} imagem(ns)...` : 'Arraste imagens, clique para selecionar ou use CTRL + V'}
        </p>
        <p className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <ImagePlus size={13} /> {EXTENSOES_ACEITAS.join(' · ')}
          </span>
          <span className="inline-flex items-center gap-1">
            <ClipboardPaste size={13} /> Colar da área de transferência
          </span>
          <span>Máx. 5 MB por imagem</span>
        </p>
        <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png,.webp,image/*" multiple hidden onChange={aoSelecionar} />
      </div>

      {carregando ? (
        <Spinner label="Carregando evidências..." />
      ) : evidencias.length === 0 ? (
        <EmptyState titulo="Nenhuma evidência anexada" descricao="As imagens anexadas ficam privadas e só são exibidas para usuários autorizados." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {evidencias.map((e) => (
            <figure key={e.id} className="dce-panel group overflow-hidden">
              <button
                type="button"
                onClick={() => setAmpliada(e)}
                className="relative block aspect-video w-full overflow-hidden bg-navy-950"
                title="Visualizar ampliada"
              >
                <ImagemPrivada url={e.url} alt={e.legenda ?? e.nomeOriginal} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                <span className="absolute right-2 top-2 rounded-md bg-black/60 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                  <Maximize2 size={15} />
                </span>
              </button>
              <figcaption className="space-y-2 p-3">
                <p className="truncate text-sm font-medium text-slate-100">{e.legenda || e.nomeOriginal}</p>
                {e.descricao && <p className="line-clamp-2 text-xs text-slate-400">{e.descricao}</p>}
                <p className="text-[0.68rem] text-slate-500">
                  {formatDateTime(e.criadoEm)} · {e.enviadoPorNome ?? 'Desconhecido'} · {formatarTamanho(e.tamanhoBytes)}
                </p>
                <div className="flex justify-end gap-1">
                  <button
                    onClick={() => setEditando(e)}
                    className="rounded-md border border-white/10 p-1.5 text-slate-400 hover:border-gold-500/40 hover:text-white"
                    title="Editar legenda/descrição"
                  >
                    <Pencil size={14} />
                  </button>
                  {podeExcluir(e) && (
                    <button
                      onClick={() => setExcluir(e)}
                      className="rounded-md border border-white/10 p-1.5 text-red-300 hover:bg-red-500/10"
                      title="Excluir evidência"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {/* Visualização ampliada */}
      {ampliada && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setAmpliada(null)}
        >
          <button
            onClick={() => setAmpliada(null)}
            className="absolute right-4 top-4 rounded-md bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
          <div className="max-h-full w-full max-w-4xl" onClick={(ev) => ev.stopPropagation()}>
            <ImagemPrivada url={ampliada.url} alt={ampliada.legenda ?? ampliada.nomeOriginal} className="mx-auto max-h-[75vh] rounded-lg object-contain" />
            <div className="mt-3 text-center text-sm text-slate-300">
              <p className="font-medium text-white">{ampliada.legenda || ampliada.nomeOriginal}</p>
              {ampliada.descricao && <p className="mt-1 text-slate-400">{ampliada.descricao}</p>}
              <p className="mt-1 text-xs text-slate-500">
                {formatDateTime(ampliada.criadoEm)} · {ampliada.enviadoPorNome ?? 'Desconhecido'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Editar metadados */}
      <Modal
        aberto={!!editando}
        onFechar={() => setEditando(null)}
        titulo="Editar Evidência"
        subtitulo={editando?.nomeOriginal}
        footer={
          <>
            <button onClick={() => setEditando(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={salvarEdicao} disabled={salvando} className="dce-btn-primary">
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Legenda">
            <input value={legenda} onChange={(e) => setLegenda(e.target.value)} className="dce-input" placeholder="Título curto da imagem" />
          </Field>
          <Field label="Descrição">
            <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} className="dce-input" rows={3} placeholder="Contexto, origem, relevância..." />
          </Field>
        </div>
      </Modal>

      {/* Excluir */}
      <Modal
        aberto={!!excluir}
        onFechar={() => setExcluir(null)}
        titulo="Excluir Evidência"
        footer={
          <>
            <button onClick={() => setExcluir(null)} className="dce-btn-ghost">
              Cancelar
            </button>
            <button onClick={confirmarExclusao} className="dce-btn-danger">
              <Trash2 size={16} /> Excluir
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          Remover a evidência <strong className="text-gold-300">{excluir?.legenda || excluir?.nomeOriginal}</strong>? Esta ação será
          registrada no histórico.
        </p>
      </Modal>
    </div>
  )
}
