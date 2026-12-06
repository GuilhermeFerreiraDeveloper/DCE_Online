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

/// <summary>
/// Área de Recrutamento. Acessível ao Comando (Nível 1) e a oficiais com a permissão
/// extra <c>recrutador</c>. O recrutador administra exclusivamente usuários de Nível 3,
/// não altera níveis, não concede permissões e não gerencia outros níveis.
/// </summary>
[ApiController]
[Route("api/recrutamento")]
[Authorize(Policy = "Recrutamento")]
public class RecrutamentoController : ControllerBase
{
    private readonly DceDbContext _db;
    private readonly AuditoriaService _auditoria;

    public RecrutamentoController(DceDbContext db, AuditoriaService auditoria)
    {
        _db = db;
        _auditoria = auditoria;
    }

    private int OperadorId => User.GetId();

    /// <summary>Patentes válidas de Nível 3 (Praças e Graduações).</summary>
    private static readonly string[] PatentesNivel3 =
    {
        "Agente do Estado", "1º Sargento", "2º Sargento", "Cabo", "1º Soldado", "2º Soldado", "Recruta",
    };

    // ------------------------------- Permissão (Comando) -------------------------------

    /// <summary>Lista os oficiais que possuem a permissão extra de recrutador.</summary>
    [HttpGet("recrutadores")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<List<OficialDto>>> ListarRecrutadores()
    {
        var lista = await _db.Oficiais
            .AsNoTracking()
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .Where(o => o.Recrutador)
            .OrderBy(o => o.Nome)
            .ToListAsync();

        return Ok(lista.Select(DtoMapper.ParaDto).ToList());
    }

    /// <summary>Concede a permissão de recrutador a um oficial (exclusivo do Comando).</summary>
    [HttpPost("{id:int}/conceder")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<OficialDto>> Conceder(int id)
    {
        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Oficial não encontrado.");

        oficial.Recrutador = true;
        await _db.SaveChangesAsync();

        _auditoria.Registrar(OperadorId, "CONCESSAO_RECRUTADOR", "oficiais", oficial.Id,
            $"Concedeu a permissão de recrutador a {oficial.Nome} ({oficial.Patente}).");
        await _db.SaveChangesAsync();

        return Ok(DtoMapper.ParaDto(oficial));
    }

    /// <summary>Revoga a permissão de recrutador de um oficial (exclusivo do Comando).</summary>
    [HttpPost("{id:int}/revogar")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<OficialDto>> Revogar(int id)
    {
        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Oficial não encontrado.");

        oficial.Recrutador = false;
        await _db.SaveChangesAsync();

        _auditoria.Registrar(OperadorId, "REVOGACAO_RECRUTADOR", "oficiais", oficial.Id,
            $"Revogou a permissão de recrutador de {oficial.Nome} ({oficial.Patente}).");
        await _db.SaveChangesAsync();

        return Ok(DtoMapper.ParaDto(oficial));
    }

    // ----------------------------- Gestão de Nível 3 (Recrutador) -----------------------------

    /// <summary>Lista os usuários de Nível 3 (candidatos e praças) para o recrutador.</summary>
    [HttpGet("nivel-3")]
    public async Task<ActionResult<List<OficialDto>>> ListarNivel3()
    {
        var lista = await _db.Oficiais
            .AsNoTracking()
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .Where(o => o.NivelAcesso == 3)
            .OrderBy(o => o.StatusConta)
            .ThenBy(o => o.Nome)
            .ToListAsync();

        return Ok(lista.Select(DtoMapper.ParaDto).ToList());
    }

    /// <summary>Histórico de ações de auditoria aplicadas a um usuário de Nível 3.</summary>
    [HttpGet("nivel-3/{id:int}/historico")]
    public async Task<ActionResult<List<LogAuditoriaDto>>> Historico(int id)
    {
        await ObterNivel3Async(id);

        var logs = await _db.LogsAuditoria
            .AsNoTracking()
            .Include(l => l.Oficial)
            .Where(l => l.Entidade == "oficiais" && l.EntidadeId == id)
            .OrderByDescending(l => l.CriadoEm)
            .Take(100)
            .ToListAsync();

        return Ok(logs.Select(DtoMapper.ParaDto).ToList());
    }

    /// <summary>Aprova uma candidatura de Nível 3 atribuindo patente (mantém Nível 3 e DCE).</summary>
    [HttpPost("nivel-3/{id:int}/aprovar")]
    public async Task<ActionResult<OficialDto>> Aprovar(int id, [FromBody] AprovarRecrutaRequest req)
    {
        var oficial = await ObterNivel3Async(id);

        var patente = req.Patente.Trim();
        if (!PatentesNivel3.Contains(patente))
            throw AppException.Validacao("Patente inválida para o Nível 3.");

        oficial.StatusConta = StatusConta.Ativo;
        oficial.Patente = patente;
        oficial.NivelAcesso = 3;
        // Recrutas aprovados são direcionados automaticamente ao setor SENTINELA.
        oficial.Departamento = Departamentos.SetorPadraoNovatos;
        oficial.AprovadoPor = OperadorId;

        await _db.SaveChangesAsync();
        _auditoria.Registrar(OperadorId, "APROVACAO_RECRUTA", "oficiais", oficial.Id,
            $"Aprovou {oficial.Nome} como {oficial.Patente} (Nível 3).");
        await _db.SaveChangesAsync();

        return Ok(DtoMapper.ParaDto(oficial));
    }

    /// <summary>Recusa e remove a solicitação de Nível 3.</summary>
    [HttpPost("nivel-3/{id:int}/recusar")]
    public async Task<ActionResult<OkResponse>> Recusar(int id)
    {
        var oficial = await ObterNivel3Async(id);
        var nome = oficial.Nome;

        _db.Oficiais.Remove(oficial);
        await _db.SaveChangesAsync();
        _auditoria.Registrar(OperadorId, "RECUSA_RECRUTA", "oficiais", id, $"Recusou a solicitação de {nome}.");
        await _db.SaveChangesAsync();

        return Ok(new OkResponse());
    }

    /// <summary>Atualiza patente e status de um usuário de Nível 3 (sem alterar o nível).</summary>
    [HttpPut("nivel-3/{id:int}")]
    public async Task<ActionResult<OficialDto>> Atualizar(int id, [FromBody] AtualizarRecrutaRequest req)
    {
        var oficial = await ObterNivel3Async(id);

        if (req.Patente is not null)
        {
            var patente = req.Patente.Trim();
            if (!PatentesNivel3.Contains(patente))
                throw AppException.Validacao("Patente inválida para o Nível 3.");
            oficial.Patente = patente;
        }

        if (req.StatusConta is not null)
        {
            if (id == OperadorId && req.StatusConta != StatusConta.Ativo)
                throw AppException.Validacao("Você não pode bloquear a sua própria conta.");
            oficial.StatusConta = req.StatusConta.Value;
        }

        // Garante que o nível permaneça 3 (o recrutador nunca altera níveis).
        oficial.NivelAcesso = 3;

        await _db.SaveChangesAsync();
        _auditoria.Registrar(OperadorId, "ALTERACAO_RECRUTA", "oficiais", oficial.Id,
            $"Atualizou o cadastro de {oficial.Nome} (Nível 3).");
        await _db.SaveChangesAsync();

        return Ok(DtoMapper.ParaDto(oficial));
    }

    /// <summary>Carrega um oficial garantindo que ele pertença ao Nível 3.</summary>
    private async Task<Oficial> ObterNivel3Async(int id)
    {
        var oficial = await _db.Oficiais
            .Include(o => o.Medalhas).ThenInclude(m => m.ConcedidoPor)
            .FirstOrDefaultAsync(o => o.Id == id)
            ?? throw AppException.NaoEncontrado("Usuário não encontrado.");

        if (oficial.NivelAcesso != 3)
            throw AppException.AcessoNegado("Você só pode administrar usuários de Nível 3.");

        return oficial;
    }
}
