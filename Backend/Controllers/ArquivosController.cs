using System.ComponentModel.DataAnnotations;
using DCE.Api.Data;
using DCE.Api.Exceptions;
using DCE.Api.Extensions;
using DCE.Api.Models;
using DCE.Api.Models.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DCE.Api.Controllers;

public record UploadArquivoRequest(
    [Required] string DataUrl,
    [MaxLength(255)] string? NomeOriginal
);

[ApiController]
[Route("api/arquivos")]
public class ArquivosController : ControllerBase
{
    private const long TamanhoMaximoBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly HashSet<string> TiposPermitidos = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
        "image/gif",
        "application/pdf",
    };

    private readonly DceDbContext _db;

    public ArquivosController(DceDbContext db) => _db = db;

    /// <summary>Salva uma imagem ou arquivo (Base64/data URL) no banco de dados PostgreSQL.</summary>
    [HttpPost]
    [Authorize(Policy = "Operacional")]
    public async Task<ActionResult<ArquivoSalvoDto>> Upload([FromBody] UploadArquivoRequest req)
    {
        var raw = req.DataUrl.Trim();
        var mime = "image/png";
        var base64 = raw;

        if (raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
        {
            var commaIdx = raw.IndexOf(',');
            if (commaIdx <= 5)
                throw AppException.Validacao("Formato de arquivo (data URL) inválido.");

            var header = raw[5..commaIdx];
            var semiIdx = header.IndexOf(';');
            mime = semiIdx > 0 ? header[..semiIdx] : header;
            base64 = raw[(commaIdx + 1)..];
        }

        if (!TiposPermitidos.Contains(mime))
            throw AppException.Validacao($"Tipo de arquivo não permitido: {mime}");

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(base64);
        }
        catch (FormatException)
        {
            throw AppException.Validacao("Conteúdo Base64 inválido.");
        }

        if (bytes.Length == 0)
            throw AppException.Validacao("O arquivo enviado está vazio.");

        if (bytes.Length > TamanhoMaximoBytes)
            throw AppException.Validacao("O arquivo excede o limite máximo de 5 MB.");

        var extensao = mime.Split('/').LastOrDefault() ?? "bin";
        var nome = string.IsNullOrWhiteSpace(req.NomeOriginal)
            ? $"arquivo-{DateTime.UtcNow:yyyyMMddHHmmss}.{extensao}"
            : req.NomeOriginal.Trim();

        var arquivo = new ArquivoSalvo
        {
            Id = Guid.NewGuid(),
            NomeOriginal = nome,
            MimeType = mime == "image/jpg" ? "image/jpeg" : mime,
            TamanhoBytes = bytes.LongLength,
            Dados = bytes,
            OficialId = User.GetId(),
            CriadoEm = DateTime.UtcNow,
        };

        _db.Arquivos.Add(arquivo);
        await _db.SaveChangesAsync();

        return Ok(new ArquivoSalvoDto(
            arquivo.Id,
            arquivo.NomeOriginal,
            arquivo.MimeType,
            arquivo.TamanhoBytes,
            $"/api/arquivos/{arquivo.Id}",
            arquivo.CriadoEm
        ));
    }

    /// <summary>Retorna o binário do arquivo salvo no banco de dados.</summary>
    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    [ResponseCache(Duration = 31536000, Location = ResponseCacheLocation.Any)]
    public async Task<IActionResult> Obter(Guid id)
    {
        var arquivo = await _db.Arquivos
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == id);

        if (arquivo is null) return NotFound();

        return File(arquivo.Dados, arquivo.MimeType);
    }

    /// <summary>Lista os metadados de todos os arquivos salvos no banco (exclusivo Comando).</summary>
    [HttpGet]
    [Authorize(Policy = "Comando")]
    public async Task<ActionResult<List<ArquivoSalvoDto>>> Listar()
    {
        var lista = await _db.Arquivos
            .AsNoTracking()
            .OrderByDescending(a => a.CriadoEm)
            .Take(200)
            .Select(a => new ArquivoSalvoDto(
                a.Id,
                a.NomeOriginal,
                a.MimeType,
                a.TamanhoBytes,
                $"/api/arquivos/{a.Id}",
                a.CriadoEm
            ))
            .ToListAsync();

        return Ok(lista);
    }
}
