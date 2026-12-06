using DCE.Api.Models;
using DCE.Api.Models.Dtos;

namespace DCE.Api.Services;

/// <summary>Conversão de entidades para DTOs (formato consumido pelo frontend).</summary>
public static class DtoMapper
{
    public static OficialDto ParaDto(Oficial o) => new()
    {
        Id = o.Id,
        Passaporte = o.Passaporte,
        Nome = o.Nome,
        Email = o.Email,
        FotoUrl = o.FotoUrl,
        Patente = o.Patente,
        Departamento = o.Departamento,
        NivelAcesso = o.NivelAcesso,
        StatusConta = o.StatusConta,
        Recrutador = o.Recrutador,
        Inteligencia = o.Inteligencia,
        AprovadoPor = o.AprovadoPor,
        RespostasEdital = o.RespostasEdital,
        DivisaoPretendida = o.DivisaoPretendida,
        CriadoEm = o.CriadoEm,
        Medalhas = o.Medalhas?.Select(ParaDto).ToList() ?? new List<MedalhaDto>()
    };

    public static AvisoDto ParaDto(Aviso a) => new(
        a.Id,
        a.AutorId,
        a.Autor?.Nome ?? "Desconhecido",
        a.Autor?.Patente ?? "Recruta",
        a.Titulo,
        a.Mensagem,
        a.ImagemUrl,
        a.NivelUrgencia.ToString(),
        a.DataCriacao
    );

    public static ChatMessageDto ParaDto(ChatMessage c) => new(
        c.Id,
        c.OficialId,
        c.NomeOficial,
        c.Patente,
        c.Mensagem,
        c.DataEnvio
    );

    public static MedalhaDto ParaDto(MedalhaOficial m) => new(
        m.Id,
        m.NomeMedalha,
        m.Descricao,
        m.Icone,
        m.DataConcessao,
        m.ConcedidoPor?.Nome ?? "Comando",
        m.ConcedidoPor?.Patente ?? "Comando"
    );

    public static RegistroPontoDto ParaDto(RegistroPonto p) => new(
        p.Id,
        p.OficialId,
        p.Oficial?.Nome ?? "Desconhecido",
        p.Oficial?.Patente ?? "Recruta",
        p.Entrada,
        p.Saida,
        p.DuracaoMinutos
    );

    public static HistoricoComportamentoDto ParaDto(HistoricoComportamento h) => new()
    {
        Id = h.Id,
        DetentoId = h.DetentoId,
        TipoRegistro = h.TipoRegistro,
        NivelPericulosidade = h.NivelPericulosidade,
        EmSolitaria = h.EmSolitaria,
        MotivoSolitaria = h.MotivoSolitaria,
        TerminoSolitaria = h.TerminoSolitaria,
        Descricao = h.Descricao,
        OficialResponsavelId = h.OficialResponsavelId,
        OficialResponsavelNome = h.OficialResponsavel?.Nome,
        CriadoEm = h.CriadoEm,
    };

    public static LogAuditoriaDto ParaDto(LogAuditoria l) => new()
    {
        Id = l.Id,
        OficialId = l.OficialId,
        OficialNome = l.Oficial?.Nome,
        Acao = l.Acao,
        Entidade = l.Entidade,
        EntidadeId = l.EntidadeId,
        Detalhe = l.Detalhe,
        CriadoEm = l.CriadoEm,
    };

    public static DetentoDto ParaDto(Detento d)
    {
        var ultimo = d.Historicos.OrderByDescending(h => h.CriadoEm).FirstOrDefault();
        var emSolitaria = d.StatusPrisao == StatusPrisao.EmCustodia
            && ultimo?.EmSolitaria == true
            && (ultimo.TerminoSolitaria is null || ultimo.TerminoSolitaria > DateTime.UtcNow);

        return new DetentoDto
        {
            Id = d.Id,
            PassaporteDetento = d.PassaporteDetento,
            NomeDetento = d.NomeDetento,
            FotoUrl = d.FotoUrl,
            CrimesCometidos = d.CrimesCometidos,
            TempoTotalMeses = d.TempoTotalMeses,
            ValorMultaTotal = d.ValorMultaTotal,
            ExigeTornozeleira = d.ExigeTornozeleira,
            PermiteFianca = d.PermiteFianca,
            Recompensa = d.Recompensa,
            DestaqueProcurado = d.DestaqueProcurado,
            StatusPrisao = d.StatusPrisao,
            PolicialCondutor = d.PolicialCondutor,
            OficialRegistrouId = d.OficialRegistrouId,
            OficialRegistrouNome = d.OficialRegistrou?.Nome,
            DataEntrada = d.DataEntrada,
            PrevisaoSoltura = d.PrevisaoSoltura,
            NivelPericulosidade = d.NivelPericulosidade,
            EmSolitaria = emSolitaria,
            MotivoSolitaria = emSolitaria ? ultimo!.MotivoSolitaria : null,
            TerminoSolitaria = emSolitaria ? ultimo!.TerminoSolitaria : null,
        };
    }

    public static ForagidoDto ParaForagidoDto(Detento d) => new(
        d.Id,
        d.PassaporteDetento,
        d.NomeDetento,
        d.FotoUrl,
        d.CrimesCometidos.Select(c => c.Crime).ToList(),
        d.Recompensa
    );

    public static DocumentoEmitidoDto ParaDto(DocumentoEmitido doc) => new(
        doc.Id,
        doc.Protocolo,
        doc.Tipo,
        doc.DetentoId,
        doc.PassaporteDetento,
        doc.NomeDetento,
        doc.StatusSnapshot,
        doc.Resumo,
        doc.OficialEmissorId,
        doc.OficialEmissorNome,
        doc.OficialEmissorPatente,
        doc.CriadoEm
    );
}
