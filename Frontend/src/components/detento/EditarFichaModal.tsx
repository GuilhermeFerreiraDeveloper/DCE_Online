import { useEffect, useState } from 'react'
import { Check, Save } from 'lucide-react'
import type { CodigoPenalArtigo, Detento, NivelPericulosidade, StatusPrisao } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Field } from '@/components/ui/Field'
import { InlineError } from '@/components/ui/Feedback'
import { dceApi } from '@/services/api'
import { useAuthStore } from '@/store/auth'

interface Props {
  detento: Detento | null
  aberto: boolean
  onFechar: () => void
  onSalvo: () => void
}

const STATUS: { valor: StatusPrisao; label: string }[] = [
  { valor: 'EM_CUSTODIA', label: 'Em Custódia' },
  { valor: 'LIBERADO', label: 'Liberado' },
  { valor: 'FORAGIDO', label: 'Foragido' },
]

export function EditarFichaModal({ detento, aberto, onFechar, onSalvo }: Props) {
  const oficial = useAuthStore((s) => s.oficial)
  const [form, setForm] = useState({
    nomeDetento: '',
    fotoUrl: '',
    policialCondutor: '',
    nivelPericulosidade: 'MODERADO' as NivelPericulosidade,
    statusPrisao: 'EM_CUSTODIA' as StatusPrisao,
    destaqueProcurado: false,
    recompensa: '',
  })
  const [artigos, setArtigos] = useState<CodigoPenalArtigo[]>([])
  const [artigoIds, setArtigoIds] = useState<number[]>([])
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (aberto && detento) {
      setForm({
        nomeDetento: detento.nomeDetento,
        fotoUrl: detento.fotoUrl ?? '',
        policialCondutor: detento.policialCondutor ?? '',
        nivelPericulosidade: detento.nivelPericulosidade ?? 'MODERADO',
        statusPrisao: detento.statusPrisao,
        destaqueProcurado: detento.destaqueProcurado,
        recompensa: detento.recompensa != null ? String(detento.recompensa) : '',
      })
      setArtigoIds(detento.crimesCometidos.map((c) => c.artigoId))
      setErro('')
      dceApi.listarCodigoPenal().then(setArtigos).catch(() => {})
    }
  }, [aberto, detento])

  if (!detento || !oficial) return null

  const toggleArtigo = (id: number) =>
    setArtigoIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const salvar = async () => {
    setErro('')
    if (!form.nomeDetento.trim()) {
      setErro('Informe o nome do detento.')
      return
    }
    if (artigoIds.length === 0) {
      setErro('Mantenha ao menos um artigo do código penal.')
      return
    }

    setSalvando(true)
    try {
      const ehForagido = form.statusPrisao === 'FORAGIDO'
      const recompensaNum = ehForagido && form.recompensa.trim() ? Number(form.recompensa) : null

      await dceApi.atualizarDetento(
        detento.id,
        {
          nomeDetento: form.nomeDetento.trim(),
          fotoUrl: form.fotoUrl.trim() || null,
          policialCondutor: form.policialCondutor.trim() || null,
          nivelPericulosidade: form.nivelPericulosidade,
          statusPrisao: form.statusPrisao,
          destaqueProcurado: ehForagido ? form.destaqueProcurado : false,
          recompensa: ehForagido && recompensaNum && recompensaNum > 0 ? recompensaNum : null,
          artigoIds,
        },
        { id: oficial.id, nome: oficial.nome },
      )
      onSalvo()
      onFechar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar as alterações.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo="Editar Ficha"
      subtitulo={`ID ${detento.passaporteDetento}`}
      larguraMax="max-w-2xl"
      footer={
        <>
          <button onClick={onFechar} className="dce-btn-ghost">
            Cancelar
          </button>
          <button onClick={salvar} disabled={salvando} className="dce-btn-primary">
            <Save size={16} />
            {salvando ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {erro && <InlineError>{erro}</InlineError>}
        <Field label="Nome Completo (RP)">
          <input
            value={form.nomeDetento}
            onChange={(e) => setForm((f) => ({ ...f, nomeDetento: e.target.value }))}
            className="dce-input"
          />
        </Field>
        <Field label="Link da Foto (Mugshot)">
          <input
            value={form.fotoUrl}
            onChange={(e) => setForm((f) => ({ ...f, fotoUrl: e.target.value }))}
            className="dce-input text-xs"
            placeholder="https://... ou /api/arquivos/..."
          />
        </Field>
        <Field label="Órgão / Policial Condutor">
          <input
            value={form.policialCondutor}
            onChange={(e) => setForm((f) => ({ ...f, policialCondutor: e.target.value }))}
            className="dce-input"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nível de Periculosidade">
            <select
              value={form.nivelPericulosidade}
              onChange={(e) => setForm((f) => ({ ...f, nivelPericulosidade: e.target.value as NivelPericulosidade }))}
              className="dce-input"
            >
              <option value="BAIXO">🟢 Baixo</option>
              <option value="MODERADO">🟡 Moderado</option>
              <option value="ALTO">🔴 Alto / Perigoso</option>
            </select>
          </Field>
          <Field label="Status da Prisão">
            <select
              value={form.statusPrisao}
              onChange={(e) => setForm((f) => ({ ...f, statusPrisao: e.target.value as StatusPrisao }))}
              className="dce-input"
            >
              {STATUS.map((s) => (
                <option key={s.valor} value={s.valor}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {form.statusPrisao === 'FORAGIDO' && (
          <div className="grid gap-4 rounded-md border border-orange-500/25 bg-orange-500/5 p-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm text-orange-200">
              <input
                type="checkbox"
                checked={form.destaqueProcurado}
                onChange={(e) => setForm((f) => ({ ...f, destaqueProcurado: e.target.checked }))}
                className="h-4 w-4 accent-[#c9a227]"
              />
              Destacar em "Mais Procurados"
            </label>
            <Field label="Recompensa ($)">
              <input
                type="number"
                min={0}
                step="100"
                value={form.recompensa}
                onChange={(e) => setForm((f) => ({ ...f, recompensa: e.target.value }))}
                className="dce-input"
                placeholder="Ex.: 15000"
              />
            </Field>
          </div>
        )}

        {artigos.length > 0 && (
          <Field label="Artigos Cometidos (recalcula pena e multa)">
            <div className="grid max-h-48 gap-2 overflow-y-auto rounded border border-white/10 bg-navy-950/50 p-2 sm:grid-cols-2">
              {artigos.map((a) => {
                const marcado = artigoIds.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleArtigo(a.id)}
                    className={`flex items-center gap-2 rounded border px-2.5 py-2 text-left text-xs transition ${
                      marcado
                        ? 'border-gold-500/50 bg-gold-500/10 text-white'
                        : 'border-white/5 bg-white/[0.02] text-slate-400 hover:border-white/15'
                    }`}
                  >
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                        marcado ? 'border-gold-500 bg-gold-500 text-navy-950' : 'border-white/20 text-transparent'
                      }`}
                    >
                      <Check size={11} />
                    </span>
                    <span className="truncate">
                      <span className="font-mono text-gold-300">{a.artigo}</span> · {a.crime}
                    </span>
                  </button>
                )
              })}
            </div>
          </Field>
        )}
      </div>
    </Modal>
  )
}
