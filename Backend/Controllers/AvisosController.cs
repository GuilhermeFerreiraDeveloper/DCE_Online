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

[Authorize(Policy = "Operacional")]
[ApiController]
[Route("api/[controller]")]
public class AvisosController : ControllerBase
{
    private readonly DceDbContext _context;
    private readonly AuditoriaService _auditoria;

    public AvisosController(DceDbContext context, AuditoriaService auditoria)
    {
        _context = context;
        _auditoria = auditoria;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<AvisoDto>>> GetAvisos()
    {
        var avisos = await _context.Avisos
            .AsNoTracking()
            .Include(a => a.Autor)
            .OrderByDescending(a => a.DataCriacao)
            .ToListAsync();

        return Ok(avisos.Select(DtoMapper.ParaDto));
    }

    [HttpPost]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<AvisoDto>> PostAviso([FromBody] CreateAvisoDto dto)
    {
        var oficialId = User.GetId();
        var oficial = await _context.Oficiais.FindAsync(oficialId)
            ?? throw AppException.NaoAutorizado("Oficial não encontrado.");

        var aviso = new Aviso
        {
            AutorId = oficialId,
            Titulo = dto.Titulo.Trim(),
            Mensagem = dto.Mensagem.Trim(),
            ImagemUrl = string.IsNullOrWhiteSpace(dto.ImagemUrl) ? null : dto.ImagemUrl.Trim(),
            NivelUrgencia = dto.NivelUrgencia,
            DataCriacao = DateTime.UtcNow
        };

        _context.Avisos.Add(aviso);
        await _context.SaveChangesAsync();

        _auditoria.Registrar(oficialId, "CRIACAO_AVISO", "avisos", aviso.Id, $"Publicou aviso: {aviso.Titulo}");
        await _context.SaveChangesAsync();

        await _context.Entry(aviso).Reference(a => a.Autor).LoadAsync();

        return CreatedAtAction(nameof(GetAvisos), new { id = aviso.Id }, DtoMapper.ParaDto(aviso));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<OkResponse>> DeleteAviso(int id)
    {
        var aviso = await _context.Avisos.FindAsync(id)
            ?? throw AppException.NaoEncontrado("Aviso não encontrado.");

        _context.Avisos.Remove(aviso);
        await _context.SaveChangesAsync();

        _auditoria.Registrar(User.GetId(), "EXCLUSAO_AVISO", "avisos", id, $"Removeu aviso: {aviso.Titulo}");
        await _context.SaveChangesAsync();

        return Ok(new OkResponse());
    }
}
