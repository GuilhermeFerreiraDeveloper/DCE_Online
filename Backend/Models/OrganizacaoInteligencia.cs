using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Registro de inteligência de uma gangue/facção/organização criminosa da cidade PRISM.
/// Tabela: inteligencia_organizacoes.
/// </summary>
public class OrganizacaoInteligencia
{
    public int Id { get; set; }

    [Required, MaxLength(160)]
    public string Nome { get; set; } = string.Empty;

    /// <summary>Nome alternativo, apelido ou codinome usado nas ruas.</summary>
    [MaxLength(160)]
    public string? NomeAlternativo { get; set; }

    [MaxLength(40)]
    public string? Sigla { get; set; }

    public string? Descricao { get; set; }

    /// <summary>Cores características da organização (lista de cores em HEX ou nome).</summary>
    public List<string> Cores { get; set; } = new();

    /// <summary>Área de atuação ou território dentro da cidade PRISM.</summary>
    [MaxLength(200)]
    public string? AreaAtuacao { get; set; }

    public CategoriaOrganizacao Categoria { get; set; } = CategoriaOrganizacao.Gangue;

    public SituacaoRegistro Situacao { get; set; } = SituacaoRegistro.Ativo;

    public string? Observacoes { get; set; }

    public int? CriadoPorId { get; set; }
    public Oficial? CriadoPor { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public DateTime AtualizadoEm { get; set; } = DateTime.UtcNow;

    // Navegação
    public ICollection<OrganizacaoVinculoPessoa> Vinculos { get; set; } = new List<OrganizacaoVinculoPessoa>();
    public ICollection<OrganizacaoEvidencia> Evidencias { get; set; } = new List<OrganizacaoEvidencia>();
    public ICollection<OrganizacaoAnotacao> Anotacoes { get; set; } = new List<OrganizacaoAnotacao>();
}
