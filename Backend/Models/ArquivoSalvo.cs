using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Arquivo binário (mugshot, foto de perfil, anexo de aviso) salvo no PostgreSQL.
/// Tabela: arquivos.
/// </summary>
public class ArquivoSalvo
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required, MaxLength(255)]
    public string NomeOriginal { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string MimeType { get; set; } = "application/octet-stream";

    public long TamanhoBytes { get; set; }

    [Required]
    public byte[] Dados { get; set; } = Array.Empty<byte>();

    public int? OficialId { get; set; }
    public Oficial? Oficial { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}
