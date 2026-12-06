import { HardDrive } from 'lucide-react'
import { useConnectionStore } from '@/store/connection'

export function DemoBanner() {
  const demoMode = useConnectionStore((s) => s.demoMode)
  if (demoMode !== true) return null
  return (
    <div className="flex items-center justify-center gap-2 border-b border-gold-500/20 bg-navy-900/90 px-4 py-1.5 text-center text-xs font-medium text-gold-300">
      <HardDrive size={14} className="text-gold-400" />
      <span>
        MODO LOCAL — Operando com armazenamento local do navegador (sem conexão com API/nuvem).
      </span>
    </div>
  )
}
