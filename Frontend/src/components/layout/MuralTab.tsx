import { useState, useEffect } from 'react'
import { AlertTriangle, Info, Bell, Plus, Send, Trash2 } from 'lucide-react'
import { dceApi, resolverMidiaUrl } from '@/services/api'
import { useAuthStore } from '@/store/auth'
import { InlineError } from '@/components/ui/Feedback'
import type { Aviso, NivelUrgencia } from '@/types'
import { formatDateTime } from '@/utils/format'

export function MuralTab() {
  const oficial = useAuthStore((s) => s.oficial)
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [mostrandoForm, setMostrandoForm] = useState(false)

  const [novo, setNovo] = useState({
    titulo: '',
    mensagem: '',
    imagemUrl: '',
    nivelUrgencia: 'INFORMATIVO' as NivelUrgencia,
  })

  const carregar = async () => {
    setErro('')
    try {
      const res = await dceApi.avisos()
      setAvisos(res)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível carregar os avisos.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    try {
      await dceApi.postAviso(novo)
      setMostrandoForm(false)
      setNovo({ titulo: '', mensagem: '', imagemUrl: '', nivelUrgencia: 'INFORMATIVO' })
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível publicar o aviso.')
    } finally {
      setEnviando(false)
    }
  }

  const excluir = async (id: number) => {
    setErro('')
    try {
      await dceApi.excluirAviso(id)
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível excluir o aviso.')
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.includes('image'))
    if (!item) return
    const blob = item.getAsFile()
    if (!blob) return
    e.preventDefault()
    const reader = new FileReader()
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string
      try {
        const salvo = await dceApi.salvarArquivo(dataUrl, blob.name || 'aviso.png')
        setNovo((prev) => ({ ...prev, imagemUrl: salvo.url }))
      } catch (err) {
        setErro(err instanceof Error ? err.message : 'Não foi possível salvar a imagem no banco.')
      }
    }
    reader.readAsDataURL(blob)
  }

  const getUrgenciaIcon = (nivel: NivelUrgencia) => {
    switch (nivel) {
      case 'URGENTE':
        return <AlertTriangle className="text-red-500" size={16} />
      case 'ALERTA':
        return <Bell className="text-amber-500" size={16} />
      default:
        return <Info className="text-gold-400" size={16} />
    }
  }

  return (
    <div className="space-y-6">
      {erro && <InlineError>{erro}</InlineError>}

      {oficial?.nivelAcesso === 1 && (
        <div className="dce-panel p-4">
          {!mostrandoForm ? (
            <button
              onClick={() => setMostrandoForm(true)}
              className="flex w-full items-center justify-center gap-2 rounded border border-dashed border-white/20 py-3 text-sm text-slate-400 hover:border-gold-500/50 hover:text-gold-400"
            >
              <Plus size={16} /> Publicar Novo Aviso do Comando
            </button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  required
                  placeholder="Título do Aviso"
                  className="w-full rounded border border-white/10 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                  value={novo.titulo}
                  onChange={(e) => setNovo({ ...novo, titulo: e.target.value })}
                />
                <select
                  className="w-full rounded border border-white/10 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                  value={novo.nivelUrgencia}
                  onChange={(e) => setNovo({ ...novo, nivelUrgencia: e.target.value as NivelUrgencia })}
                >
                  <option value="INFORMATIVO">Informativo</option>
                  <option value="ALERTA">Alerta</option>
                  <option value="URGENTE">Urgente</option>
                </select>
              </div>
              <textarea
                required
                onPaste={handlePaste}
                placeholder="Mensagem (Você pode colar uma imagem diretamente aqui com Ctrl+V)"
                className="w-full rounded border border-white/10 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                rows={4}
                value={novo.mensagem}
                onChange={(e) => setNovo({ ...novo, mensagem: e.target.value })}
              />
              {novo.imagemUrl && (
                <div className="relative inline-block">
                  <img
                    src={resolverMidiaUrl(novo.imagemUrl) ?? undefined}
                    className="max-h-40 rounded border border-white/10"
                    alt="Preview"
                  />
                  <button
                    type="button"
                    onClick={() => setNovo({ ...novo, imagemUrl: '' })}
                    className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white shadow-lg"
                  >
                    <Plus size={12} className="rotate-45" />
                  </button>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setMostrandoForm(false)} className="dce-btn-ghost text-xs">
                  Cancelar
                </button>
                <button type="submit" disabled={enviando} className="dce-btn-primary text-xs">
                  <Send size={14} /> {enviando ? 'Publicando...' : 'Publicar Aviso'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="space-y-4">
        {avisos.map((a) => {
          const imgSrc = resolverMidiaUrl(a.imagemUrl)
          return (
            <div
              key={a.id}
              className={`dce-panel overflow-hidden border-l-4 ${
                a.nivelUrgencia === 'URGENTE'
                  ? 'border-l-red-600'
                  : a.nivelUrgencia === 'ALERTA'
                    ? 'border-l-amber-500'
                    : 'border-l-gold-500'
              }`}
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      {getUrgenciaIcon(a.nivelUrgencia)}
                      <span
                        className={`text-[10px] font-bold uppercase tracking-widest ${
                          a.nivelUrgencia === 'URGENTE'
                            ? 'text-red-400'
                            : a.nivelUrgencia === 'ALERTA'
                              ? 'text-amber-400'
                              : 'text-gold-400'
                        }`}
                      >
                        {a.nivelUrgencia}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-white">{a.titulo}</h3>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-300">{a.autorNome}</p>
                      <p className="text-[10px] uppercase text-gold-400">{a.autorPatente}</p>
                    </div>
                    {oficial?.nivelAcesso === 1 && (
                      <button
                        type="button"
                        onClick={() => void excluir(a.id)}
                        className="rounded p-1.5 text-red-300 hover:bg-red-500/10"
                        title="Excluir aviso"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{a.mensagem}</p>

                {imgSrc && (
                  <div className="mt-4 overflow-hidden rounded border border-white/5">
                    <img src={imgSrc} className="w-full" alt="Aviso" />
                  </div>
                )}

                <div className="mt-4 border-t border-white/5 pt-3 text-[10px] text-slate-500">
                  Publicado em: {formatDateTime(a.dataCriacao)}
                </div>
              </div>
            </div>
          )
        })}
        {avisos.length === 0 && !carregando && (
          <div className="py-10 text-center text-slate-500">Nenhum aviso publicado no mural.</div>
        )}
      </div>
    </div>
  )
}
