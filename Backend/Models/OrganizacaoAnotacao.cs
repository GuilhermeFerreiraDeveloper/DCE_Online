using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Anotação/observação complementar de um registro de inteligência.
/// Tabela: inteligencia_anotacoes.
/// </summary>
public class OrganizacaoAnotacao
{
    public int Id { get; set; }

    public int OrganizacaoId { get; set; }
    public OrganizacaoInteligencia? Organizacao { get; set; }

    [Required, MaxLength(160)]
    public string Titulo { get; set; } = string.Empty;

    [Required]
    public string Conteudo { get; set; } = string.Empty;

    public int? AutorId { get; set; }
    public Oficial? Autor { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public DateTime AtualizadoEm { get; set; } = DateTime.UtcNow;

    /// <summary>Indica que a anotação já foi editada após a criação.</summary>
    public bool Editado { get; set; }
}
