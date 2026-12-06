using DCE.Api.Data;
using DCE.Api.Exceptions;
using DCE.Api.Extensions;
using DCE.Api.Models;
using DCE.Api.Models.Dtos;
using DCE.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DCE.Api.Controllers;

[ApiController]
[Route("api/documentos")]
public class DocumentosController : ControllerBase
{
    private static readonly HashSet<string> TiposValidos = new(StringComparer.OrdinalIgnoreCase)
    {
        "CERTIDAO",
        "ALVARA",
        "MANDADO",
    };

    private readonly DceDbContext _db;
    private readonly AuditoriaService _auditoria;

    public DocumentosController(DceDbContext db, AuditoriaService auditoria)
    {
        _db = db;
        _auditoria = auditoria;
    }

    /// <summary>Emite e persiste um documento oficial no banco de dados.</summary>
    [HttpPost]
    [AllowAnonymous]
    public async Task<ActionResult<DocumentoEmitidoDto>> Emitir([FromBody] EmitirDocumentoRequest req)
    {
        var tipo = req.Tipo.Trim().ToUpperInvariant();
        if (!TiposValidos.Contains(tipo))
            throw AppException.Validacao("Tipo de documento inválido. Use CERTIDAO, ALVARA ou MANDADO.");

        var autenticado = User.Identity?.IsAuthenticated == true;
        if (!autenticado && tipo != "CERTIDAO")
            return Unauthorized(new ApiErrorResponse
            {
                Erro = "NAO_AUTORIZADO",
                Mensagem = "Autenticação obrigatória para emitir Alvará ou Mandado.",
                StatusCode = StatusCodes.Status401Unauthorized,
            });

        int? emissorId = null;
        var emissorNome = "Portal Público DCE";
        var emissorPatente = "Consulta Pública";

        if (autenticado)
        {
            var uid = User.GetId();
            var oficial = await _db.Oficiais.AsNoTracking().FirstOrDefaultAsync(o => o.Id == uid);
            if (oficial is null || oficial.StatusConta != StatusConta.Ativo)
                throw AppException.NaoAutorizado("Oficial não autorizado.");

            emissorId = oficial.Id;
            emissorNome = oficial.Nome;
            emissorPatente = oficial.Patente;
        }

        var protocolo = $"DCE-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

        var doc = new DocumentoEmitido
        {
            Protocolo = protocolo,
            Tipo = tipo,
            DetentoId = req.DetentoId,
            PassaporteDetento = req.PassaporteDetento.Trim(),
            NomeDetento = req.NomeDetento.Trim(),
            StatusSnapshot = req.StatusSnapshot.Trim().ToUpperInvariant(),
            Resumo = string.IsNullOrWhiteSpace(req.Resumo) ? null : req.Resumo.Trim(),
            OficialEmissorId = emissorId,
            OficialEmissorNome = emissorNome,
            OficialEmissorPatente = emissorPatente,
            CriadoEm = DateTime.UtcNow,
        };

        _db.DocumentosEmitidos.Add(doc);
        await _db.SaveChangesAsync();

        if (emissorId is not null)
        {
            _auditoria.Registrar(emissorId, "EMISSAO_DOCUMENTO", "documentos_emitidos", doc.Id,
                $"Emitiu {doc.Tipo} ({doc.Protocolo}) para {doc.NomeDetento} (Passaporte {doc.PassaporteDetento}).");
            await _db.SaveChangesAsync();
        }

        return Ok(DtoMapper.ParaDto(doc));
    }

    /// <summary>Lista documentos emitidos salvos no banco.</summary>
    [HttpGet]
    [Authorize(Policy = "Operacional")]
    public async Task<ActionResult<List<DocumentoEmitidoDto>>> Listar([FromQuery] string? passaporte)
    {
        var query = _db.DocumentosEmitidos.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(passaporte))
        {
            var alvo = passaporte.Trim();
            query = query.Where(d => d.PassaporteDetento == alvo);
        }

        var docs = await query
            .OrderByDescending(d => d.CriadoEm)
            .Take(100)
            .ToListAsync();

        return Ok(docs.Select(DtoMapper.ParaDto).ToList());
    }

    /// <summary>Lista documentos emitidos vinculados a um detento ou seu passaporte.</summary>
    [HttpGet("detento/{detentoId:int}")]
    [Authorize(Policy = "Operacional")]
    public async Task<ActionResult<List<DocumentoEmitidoDto>>> PorDetento(int detentoId)
    {
        var detento = await _db.Detentos.AsNoTracking().FirstOrDefaultAsync(d => d.Id == detentoId);
        var passaporte = detento?.PassaporteDetento;

        var docs = await _db.DocumentosEmitidos
            .AsNoTracking()
            .Where(d => d.DetentoId == detentoId || (passaporte != null && d.PassaporteDetento == passaporte))
            .OrderByDescending(d => d.CriadoEm)
            .Take(50)
            .ToListAsync();

        return Ok(docs.Select(DtoMapper.ParaDto).ToList());
    }
}
