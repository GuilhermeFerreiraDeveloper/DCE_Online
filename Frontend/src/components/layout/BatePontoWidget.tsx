import { useState, useEffect } from 'react'
import { Clock, Play, Square, Timer } from 'lucide-react'
import { dceApi } from '@/services/api'
import type { RegistroPonto } from '@/types'

export function BatePontoWidget() {
  const [pontoAtivo, setPontoAtivo] = useState<RegistroPonto | null>(null)
  const [segundos, setSegundos] = useState(0)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true
    dceApi
      .meuPontoAtivo()
      .then((meuPonto) => {
        if (!ativo) return
        if (meuPonto) {
          setPontoAtivo(meuPonto)
          const inicio = new Date(meuPonto.entrada).getTime()
          setSegundos(Math.max(0, Math.floor((Date.now() - inicio) / 1000)))
        } else {
          setPontoAtivo(null)
          setSegundos(0)
        }
      })
      .catch(() => {
        /* silencioso na inicialização */
      })
    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    let interval: number | undefined
    if (pontoAtivo) {
      interval = window.setInterval(() => {
        const inicio = new Date(pontoAtivo.entrada).getTime()
        setSegundos(Math.max(0, Math.floor((Date.now() - inicio) / 1000)))
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [pontoAtivo])

  const iniciar = async () => {
    setCarregando(true)
    setErro('')
    try {
      const res = await dceApi.iniciarPonto()
      setPontoAtivo(res)
      setSegundos(0)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao iniciar plantão.')
    } finally {
      setCarregando(false)
    }
  }

  const encerrar = async () => {
    setCarregando(true)
    setErro('')
    try {
      await dceApi.encerrarPonto()
      setPontoAtivo(null)
      setSegundos(0)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao encerrar plantão.')
    } finally {
      setCarregando(false)
    }
  }

  const formatTimer = (sec: number) => {
    const hrs = Math.floor(sec / 3600)
    const mins = Math.floor((sec % 3600) / 60)
    const s = sec % 60
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div
      title={erro || undefined}
      className="flex items-center gap-3 rounded-lg border border-white/5 bg-navy-900/50 px-3 py-2 shadow-lg backdrop-blur-md sm:gap-4 sm:px-4"
    >
      <div className="flex items-center gap-2 border-r border-white/10 pr-3 sm:pr-4">
        <Clock size={16} className={pontoAtivo ? 'animate-pulse text-amber-500' : 'text-slate-500'} />
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Status:{' '}
          <span className={pontoAtivo ? 'text-green-500' : 'text-red-500'}>
            {pontoAtivo ? 'Em Serviço' : 'Fora de Serviço'}
          </span>
        </span>
      </div>

      {pontoAtivo && (
        <div className="flex items-center gap-2 border-r border-white/10 pr-3 sm:pr-4">
          <Timer size={16} className="text-gold-400" />
          <span className="font-mono text-sm font-bold text-white">{formatTimer(segundos)}</span>
        </div>
      )}

      <button
        disabled={carregando}
        onClick={pontoAtivo ? encerrar : iniciar}
        className={`flex items-center gap-2 rounded px-3 py-1 text-[10px] font-bold uppercase transition-all disabled:opacity-50 ${
          pontoAtivo
            ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30'
            : 'bg-green-600/20 text-green-400 hover:bg-green-600/30'
        }`}
      >
        {pontoAtivo ? (
          <>
            <Square size={12} fill="currentColor" /> Encerrar Plantão
          </>
        ) : (
          <>
            <Play size={12} fill="currentColor" /> Iniciar Plantão
          </>
        )}
      </button>

      {erro && <span className="hidden text-[10px] text-red-400 xl:inline">{erro}</span>}
    </div>
  )
}
