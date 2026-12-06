import { useEffect, useState } from 'react'
import { CheckCircle, Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Modal } from '@/components/ui/Modal'
import { InlineError, Spinner } from '@/components/ui/Feedback'
import { dceApi } from '@/services/api'
import type { Detento, DocumentoEmitido, Oficial, TipoDocumento } from '@/types'
import { formatDateTime } from '@/utils/format'

interface Props {
  detento?: Detento | null
  fichaPublica?: {
    nome: string
    passaporte: string
    statusAtual: string
    resumo?: string
  } | null
  oficial?: Oficial | null
  aberto: boolean
  onFechar: () => void
  tipo?: TipoDocumento
  documentoExistente?: DocumentoEmitido | null
  onEmitido?: (doc: DocumentoEmitido) => void
}

export function DocumentoModal({
  detento,
  fichaPublica,
  oficial,
  aberto,
  onFechar,
  tipo,
  documentoExistente,
  onEmitido,
}: Props) {
  const [doc, setDoc] = useState<DocumentoEmitido | null>(null)
  const [emitindo, setEmitindo] = useState(false)
  const [erro, setErro] = useState('')

  const tipoResolvido: TipoDocumento =
    documentoExistente?.tipo ??
    tipo ??
    (detento?.statusPrisao === 'LIBERADO'
      ? 'ALVARA'
      : detento?.statusPrisao === 'FORAGIDO'
        ? 'MANDADO'
        : 'CERTIDAO')

  useEffect(() => {
    if (!aberto) {
      setDoc(null)
      setErro('')
      return
    }

    if (documentoExistente) {
      setDoc(documentoExistente)
      return
    }

    const alvoPassaporte = detento?.passaporteDetento ?? fichaPublica?.passaporte
    const alvoNome = detento?.nomeDetento ?? fichaPublica?.nome
    const alvoStatus = detento?.statusPrisao ?? fichaPublica?.statusAtual ?? 'NADA_CONSTA'

    if (!alvoPassaporte || !alvoNome) return

    const resumo =
      fichaPublica?.resumo ??
      (detento
        ? `Pena: ${detento.tempoTotalMeses} meses | Crimes: ${detento.crimesCometidos.map((c) => c.artigo).join(', ') || '—'}`
        : undefined)

    let cancelado = false
    setEmitindo(true)
    setErro('')

    dceApi
      .emitirDocumento({
        tipo: tipoResolvido,
        detentoId: detento?.id ?? null,
        passaporteDetento: alvoPassaporte,
        nomeDetento: alvoNome,
        statusSnapshot: alvoStatus,
        resumo,
      })
      .then((criado) => {
        if (cancelado) return
        setDoc(criado)
        onEmitido?.(criado)
      })
      .catch((err) => {
        if (cancelado) return
        setErro(err instanceof Error ? err.message : 'Não foi possível registrar o documento no banco.')
      })
      .finally(() => {
        if (!cancelado) setEmitindo(false)
      })

    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, documentoExistente?.id, detento?.id, fichaPublica?.passaporte, tipoResolvido])

  const nomeExibido = doc?.nomeDetento ?? detento?.nomeDetento ?? fichaPublica?.nome ?? '—'
  const passaporteExibido = doc?.passaporteDetento ?? detento?.passaporteDetento ?? fichaPublica?.passaporte ?? '—'
  const statusExibido = doc?.statusSnapshot ?? detento?.statusPrisao ?? fichaPublica?.statusAtual ?? 'NADA_CONSTA'
  const ehSoltura = tipoResolvido === 'ALVARA'
  const ehCertidao = tipoResolvido === 'CERTIDAO'
  const emissorNome = doc?.oficialEmissorNome ?? oficial?.nome ?? 'Portal Público DCE'
  const emissorPatente = doc?.oficialEmissorPatente ?? oficial?.patente ?? 'Consulta Pública'

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Documento Oficial do Estado" larguraMax="max-w-2xl">
      <div className="space-y-6">
        {erro && <InlineError>{erro}</InlineError>}
        {emitindo && !doc && <Spinner label="Registrando protocolo oficial no banco de dados..." />}

        {(!emitindo || doc) && (
          <div id="documento-oficial" className="bg-white p-8 text-slate-900 shadow-2xl">
            {/* CABEÇALHO DO DOCUMENTO */}
            <div className="flex items-center justify-between border-b-2 border-navy-900 pb-4">
              <div className="flex items-center gap-4">
                <Link to="/" className="group transition-transform hover:scale-105">
                  <img
                    src="/DCELOGO.png"
                    alt="DCE Logo"
                    className="h-16 w-16 object-contain transition-transform duration-300 group-hover:scale-110"
                  />
                </Link>
                <div>
                  <h1 className="font-display text-xl font-bold uppercase tracking-tight text-navy-950">
                    Departamento de Custódia
                  </h1>
                  <p className="text-[0.7rem] font-bold uppercase tracking-[0.2em] text-navy-800">
                    Estado de San Andreas · GTA RP
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[0.6rem] font-bold uppercase text-slate-500">Protocolo de Registro</p>
                <p className="font-mono text-sm font-bold text-navy-900">{doc?.protocolo ?? 'PENDENTE'}</p>
              </div>
            </div>

            {/* TÍTULO DO DOCUMENTO */}
            <div className="mt-8 text-center">
              <h2 className="font-display text-2xl font-black uppercase text-navy-950 underline decoration-slate-800 decoration-4 underline-offset-8">
                {ehCertidao
                  ? 'Certidão de Antecedentes Criminais'
                  : ehSoltura
                    ? 'Alvará de Soltura Judicial'
                    : 'Mandado de Custódia Operacional'}
              </h2>
            </div>

            {/* CORPO DO DOCUMENTO */}
            <div className="mt-10 space-y-4 text-sm leading-relaxed">
              <p>
                O <strong>DEPARTAMENTO DE CUSTÓDIA DO ESTADO (DCE)</strong>, no uso de suas atribuições legais,
                {ehCertidao
                  ? ' CERTIFICA para os devidos fins os registros do cidadão abaixo identificado:'
                  : ehSoltura
                    ? ' DECLARA a liberdade imediata do cidadão abaixo identificado:'
                    : ' DETERMINA a custódia obrigatória do cidadão abaixo identificado:'}
              </p>

              <div className="rounded border border-slate-200 bg-slate-50 p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[0.6rem] font-bold uppercase text-slate-500">Nome do Cidadão</p>
                    <p className="font-bold uppercase text-navy-950">{nomeExibido}</p>
                  </div>
                  <div>
                    <p className="text-[0.6rem] font-bold uppercase text-slate-500">Passaporte/ID</p>
                    <p className="font-bold text-navy-950">{passaporteExibido}</p>
                  </div>
                  <div>
                    <p className="text-[0.6rem] font-bold uppercase text-slate-500">Status no Sistema</p>
                    <p
                      className={`font-bold uppercase ${
                        statusExibido === 'LIBERADO' || statusExibido === 'NADA_CONSTA'
                          ? 'text-green-600'
                          : 'text-red-600'
                      }`}
                    >
                      {statusExibido.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.6rem] font-bold uppercase text-slate-500">Data de Emissão</p>
                    <p className="font-bold text-navy-950">
                      {formatDateTime(doc?.criadoEm ?? new Date().toISOString())}
                    </p>
                  </div>
                </div>
                {(doc?.resumo ?? fichaPublica?.resumo) && (
                  <div className="mt-3 border-t border-slate-200 pt-3">
                    <p className="text-[0.6rem] font-bold uppercase text-slate-500">Síntese do Registro</p>
                    <p className="text-xs text-slate-700">{doc?.resumo ?? fichaPublica?.resumo}</p>
                  </div>
                )}
              </div>

              <p>
                Fica ciente o referido cidadão das obrigações legais impostas pela justiça do Estado, sob pena de
                reincidência e agravamento de pena conforme o Código Penal vigente.
              </p>
            </div>

            {/* ASSINATURA E CARIMBO */}
            <div className="mt-12 flex items-end justify-between">
              <div className="text-center">
                <div className="mb-1 w-48 border-b border-slate-400"></div>
                <p className="text-[0.6rem] font-bold uppercase text-navy-900">{emissorNome}</p>
                <p className="text-[0.5rem] uppercase text-slate-500">{emissorPatente} · Responsável</p>
              </div>

              <div className="relative rotate-[-15deg]">
                <div className="flex flex-col items-center justify-center rounded-full border-4 border-slate-800/40 p-2 text-slate-800">
                  <CheckCircle size={32} />
                  <span className="text-[0.6rem] font-black uppercase">Validado</span>
                  <span className="text-[0.5rem] font-bold">DCE-SEC</span>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-2 text-center text-[0.5rem] text-slate-400">
              Documento salvo e autenticado sob protocolo {doc?.protocolo ?? '—'}. A autenticidade pode ser confirmada
              no portal oficial do DCE.
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 print:hidden">
          <button onClick={onFechar} className="dce-btn-ghost">
            Fechar
          </button>
          <button onClick={() => window.print()} disabled={emitindo} className="dce-btn-primary">
            <Download size={18} /> Baixar / Imprimir PDF
          </button>
        </div>
      </div>
    </Modal>
  )
}
