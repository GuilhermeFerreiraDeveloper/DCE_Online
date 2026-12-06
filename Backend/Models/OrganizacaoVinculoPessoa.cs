using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Vínculo entre uma pessoa (registro de detento/ocorrência já existente no DCE) e
/// uma organização de inteligência. Tabela: inteligencia_vinculos.
/// Uma pessoa pode estar vinculada a mais de uma organização.
/// </summary>
public class OrganizacaoVinculoPessoa
{
    public int Id { get; set; }

    public int OrganizacaoId { get; set; }
    public OrganizacaoInteligencia? Organizacao { get; set; }

    /// <summary>Ficha de detento associada, quando a pessoa já existe no sistema DCE.</summary>
    public int? DetentoId { get; set; }
    public Detento? Detento { get; set; }

    [Required, MaxLength(120)]
    public string PessoaNome { get; set; } = string.Empty;

    [MaxLength(32)]
    public string? PessoaPassaporte { get; set; }

    [MaxLength(200)]
    public string? Descricao { get; set; }

    /// <summary>Origem da informação (ex.: depoimento, vigilância, denúncia anônima).</summary>
    [MaxLength(200)]
    public string? OrigemInformacao { get; set; }

    public GrauConfiabilidade Confiabilidade { get; set; } = GrauConfiabilidade.NaoAvaliada;

    public SituacaoVinculo Situacao { get; set; } = SituacaoVinculo.Suspeita;

    public string? Observacoes { get; set; }

    public int? RegistradoPorId { get; set; }
    public Oficial? RegistradoPor { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public DateTime AtualizadoEm { get; set; } = DateTime.UtcNow;
}
