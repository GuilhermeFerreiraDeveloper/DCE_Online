import { useEffect, useState, type ReactNode } from 'react'
import { ImageOff } from 'lucide-react'
import { obterUrlEvidencia } from '@/services/api'

interface ImagemPrivadaProps {
  /** URL da evidência privada (endpoint protegido) ou data URL no modo demo. */
  url?: string | null
  alt?: string
  className?: string
  /** Conteúdo exibido enquanto a imagem não está disponível. */
  fallback?: ReactNode
}

/**
 * Exibe uma evidência PRIVADA do módulo de Inteligência.
 * No servidor real o binário exige autenticação, então é baixado via fetch
 * (com o token) e convertido em blob URL temporário — jamais expondo uma URL
 * pública permanente. O blob é revogado ao desmontar/trocar de imagem.
 */
export function ImagemPrivada({ url, alt = '', className = '', fallback }: ImagemPrivadaProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    let ativo = true
    let objectUrl: string | null = null
    setSrc(null)
    setErro(false)

    if (!url) return

    obterUrlEvidencia(url)
      .then((resolvida) => {
        if (!ativo) {
          if (resolvida.startsWith('blob:')) URL.revokeObjectURL(resolvida)
          return
        }
        if (resolvida.startsWith('blob:')) objectUrl = resolvida
        setSrc(resolvida)
      })
      .catch(() => {
        if (ativo) setErro(true)
      })

    return () => {
      ativo = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url])

  if (!url || erro || !src) {
    return (
      <div className={`flex items-center justify-center text-slate-600 ${className}`}>
        {fallback ?? <ImageOff size={22} />}
      </div>
    )
  }

  return <img src={src} alt={alt} className={className} loading="lazy" />
}
