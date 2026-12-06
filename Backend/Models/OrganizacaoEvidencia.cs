using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Imagem/evidência privada anexada a um registro de inteligência.
/// O binário fica armazenado no PostgreSQL (coluna BYTEA) e é servido
/// exclusivamente por endpoint privado com verificação de permissão.
/// Tabela: inteligencia_evidencias.
/// </summary>
public class OrganizacaoEvidencia
{
    public int Id { get; set; }

    public int OrganizacaoId { get; set; }
    public OrganizacaoInteligencia? Organizacao { get; set; }

    [Required, MaxLength(255)]
    public string NomeOriginal { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string MimeType { get; set; } = "image/png";

    public long TamanhoBytes { get; set; }

    /// <summary>Conteúdo binário da evidência (nunca exposto em DTOs).</summary>
    [Required]
    public byte[] Dados { get; set; } = Array.Empty<byte>();

    [MaxLength(200)]
    public string? Legenda { get; set; }

    public string? Descricao { get; set; }

    public int? EnviadoPorId { get; set; }
    public Oficial? EnviadoPor { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}
