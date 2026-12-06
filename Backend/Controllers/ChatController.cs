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
public class ChatController : ControllerBase
{
    private readonly DceDbContext _context;

    public ChatController(DceDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ChatMessageDto>>> GetMessages()
    {
        // Mantém todo o histórico salvo no banco e retorna as 200 mensagens mais recentes em ordem cronológica.
        var mensagens = await _context.ChatMensagens
            .AsNoTracking()
            .OrderByDescending(m => m.DataEnvio)
            .Take(200)
            .OrderBy(m => m.DataEnvio)
            .ToListAsync();

        return Ok(mensagens.Select(DtoMapper.ParaDto));
    }

    [HttpPost]
    public async Task<ActionResult<ChatMessageDto>> PostMessage([FromBody] CreateChatMessageDto dto)
    {
        var texto = dto.Mensagem?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(texto))
            throw AppException.Validacao("A mensagem não pode estar vazia.");

        var oficialId = User.GetId();
        var oficial = await _context.Oficiais.FindAsync(oficialId)
            ?? throw AppException.NaoAutorizado("Oficial não encontrado.");

        var mensagem = new ChatMessage
        {
            OficialId = oficialId,
            NomeOficial = oficial.Nome,
            Patente = oficial.Patente,
            Mensagem = texto,
            DataEnvio = DateTime.UtcNow
        };

        _context.ChatMensagens.Add(mensagem);
        await _context.SaveChangesAsync();

        return Ok(DtoMapper.ParaDto(mensagem));
    }
}
