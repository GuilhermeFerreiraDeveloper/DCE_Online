using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Registro persistente de documentos oficiais emitidos (Certidão, Alvará, Mandado).
/// Tabela: documentos_emitidos.
/// </summary>
public class DocumentoEmitido
{
    public int Id { get; set; }

    [Required, MaxLength(64)]
    public string Protocolo { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Tipo { get; set; } = "CERTIDAO";

    public int? DetentoId { get; set; }
    public Detento? Detento { get; set; }

    [Required, MaxLength(32)]
    public string PassaporteDetento { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string NomeDetento { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string StatusSnapshot { get; set; } = string.Empty;

    public string? Resumo { get; set; }

    public int? OficialEmissorId { get; set; }
    public Oficial? OficialEmissor { get; set; }

    [Required, MaxLength(120)]
    public string OficialEmissorNome { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string OficialEmissorPatente { get; set; } = string.Empty;

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}
