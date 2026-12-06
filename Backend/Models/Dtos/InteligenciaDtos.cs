using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models.Dtos;

// ============================ Módulo de Inteligência ============================
// Nomes adaptados à stack existente (EF Core + PostgreSQL). Os "registros de
// organização" correspondem às sugestões OrganizationRecord/OrganizationColor etc.

// ------------------------------ Organização ------------------------------

public class OrganizacaoResumoDto
{
    public int Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string? NomeAlternativo { get; set; }
    public string? Sigla { get; set; }
    public List<string> Cores { get; set; } = new();
    public string? AreaAtuacao { get; set; }
    public CategoriaOrganizacao Categoria { get; set; }
    public SituacaoRegistro Situacao { get; set; }
    public string? ImagemUrl { get; set; }
    public int TotalPessoas { get; set; }
    public int TotalEvidencias { get; set; }
    public int TotalAnotacoes { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
}

public class OrganizacaoDetalheDto : OrganizacaoResumoDto
{
    public string? Descricao { get; set; }
    public string? Observacoes { get; set; }
    public int? CriadoPorId { get; set; }
    public string? CriadoPorNome { get; set; }
}

public class CriarOrganizacaoRequest
{
    [Required, MaxLength(160)]
    public string Nome { get; set; } = string.Empty;

    [MaxLength(160)]
    public string? NomeAlternativo { get; set; }

    [MaxLength(40)]
    public string? Sigla { get; set; }

    public string? Descricao { get; set; }

    public List<string>? Cores { get; set; }

    [MaxLength(200)]
    public string? AreaAtuacao { get; set; }

    public CategoriaOrganizacao Categoria { get; set; } = CategoriaOrganizacao.Gangue;

    public SituacaoRegistro Situacao { get; set; } = SituacaoRegistro.Ativo;

    public string? Observacoes { get; set; }
}

public class AtualizarOrganizacaoRequest
{
    [MaxLength(160)]
    public string? Nome { get; set; }

    [MaxLength(160)]
    public string? NomeAlternativo { get; set; }

    [MaxLength(40)]
    public string? Sigla { get; set; }

    public string? Descricao { get; set; }

    public List<string>? Cores { get; set; }

    [MaxLength(200)]
    public string? AreaAtuacao { get; set; }

    public CategoriaOrganizacao? Categoria { get; set; }

    public SituacaoRegistro? Situacao { get; set; }

    public string? Observacoes { get; set; }
}

// ------------------------------- Resumo/Painel -------------------------------

public class ResumoInteligenciaDto
{
    public int TotalOrganizacoes { get; set; }
    public int RegistrosAtivos { get; set; }
    public int TotalPessoasVinculadas { get; set; }
    public int TotalEvidencias { get; set; }
    public int AtualizadosRecentes { get; set; }
    public List<OrganizacaoResumoDto> UltimosRegistros { get; set; } = new();
    public List<OrganizacaoResumoDto> AtualizadosRecentemente { get; set; } = new();
}

// --------------------------------- Vínculos ---------------------------------

public class VinculoDto
{
    public int Id { get; set; }
    public int OrganizacaoId { get; set; }
    public int? DetentoId { get; set; }
    public string PessoaNome { get; set; } = string.Empty;
    public string? PessoaPassaporte { get; set; }
    public string? Descricao { get; set; }
    public string? OrigemInformacao { get; set; }
    public GrauConfiabilidade Confiabilidade { get; set; }
    public SituacaoVinculo Situacao { get; set; }
    public string? Observacoes { get; set; }
    public int? RegistradoPorId { get; set; }
    public string? RegistradoPorNome { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
}

public class CriarVinculoRequest
{
    /// <summary>Ficha de detento já existente no DCE (opcional).</summary>
    public int? DetentoId { get; set; }

    /// <summary>Passaporte de pessoa existente; quando informado, vincula sem duplicar cadastro.</summary>
    [MaxLength(32)]
    public string? PessoaPassaporte { get; set; }

    [MaxLength(120)]
    public string? PessoaNome { get; set; }

    [MaxLength(200)]
    public string? Descricao { get; set; }

    [MaxLength(200)]
    public string? OrigemInformacao { get; set; }

    public GrauConfiabilidade Confiabilidade { get; set; } = GrauConfiabilidade.NaoAvaliada;

    public SituacaoVinculo Situacao { get; set; } = SituacaoVinculo.Suspeita;

    public string? Observacoes { get; set; }
}

public class AtualizarVinculoRequest
{
    [MaxLength(200)]
    public string? Descricao { get; set; }

    [MaxLength(200)]
    public string? OrigemInformacao { get; set; }

    public GrauConfiabilidade? Confiabilidade { get; set; }

    public SituacaoVinculo? Situacao { get; set; }

    public string? Observacoes { get; set; }
}

/// <summary>Resultado da pesquisa de pessoas já cadastradas no sistema DCE.</summary>
public class PessoaBuscaDto
{
    public int? DetentoId { get; set; }
    public string Passaporte { get; set; } = string.Empty;
    public string Nome { get; set; } = string.Empty;
    public string? FotoUrl { get; set; }
    public bool EmCustodia { get; set; }
    public bool Foragido { get; set; }
    public int TotalFichas { get; set; }
}

// -------------------------------- Evidências --------------------------------

public class EvidenciaDto
{
    public int Id { get; set; }
    public int OrganizacaoId { get; set; }
    public string NomeOriginal { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long TamanhoBytes { get; set; }
    public string? Legenda { get; set; }
    public string? Descricao { get; set; }
    public int? EnviadoPorId { get; set; }
    public string? EnviadoPorNome { get; set; }
    public DateTime CriadoEm { get; set; }
    /// <summary>URL do endpoint privado que serve o binário (requer permissão do módulo).</summary>
    public string Url { get; set; } = string.Empty;
}

public class UploadEvidenciaRequest
{
    [Required]
    public string DataUrl { get; set; } = string.Empty;

    [MaxLength(255)]
    public string? NomeOriginal { get; set; }

    [MaxLength(200)]
    public string? Legenda { get; set; }

    public string? Descricao { get; set; }
}

public class AtualizarEvidenciaRequest
{
    [MaxLength(200)]
    public string? Legenda { get; set; }

    public string? Descricao { get; set; }
}

// -------------------------------- Anotações ---------------------------------

public class AnotacaoDto
{
    public int Id { get; set; }
    public int OrganizacaoId { get; set; }
    public string Titulo { get; set; } = string.Empty;
    public string Conteudo { get; set; } = string.Empty;
    public int? AutorId { get; set; }
    public string? AutorNome { get; set; }
    public string? AutorPatente { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
    public bool Editado { get; set; }
}

public class CriarAnotacaoRequest
{
    [Required, MaxLength(160)]
    public string Titulo { get; set; } = string.Empty;

    [Required]
    public string Conteudo { get; set; } = string.Empty;
}

public class AtualizarAnotacaoRequest
{
    [MaxLength(160)]
    public string? Titulo { get; set; }

    public string? Conteudo { get; set; }
}

// ----------------------- Histórico de alterações ----------------------------

public class HistoricoInteligenciaDto
{
    public int Id { get; set; }
    public int? OrganizacaoId { get; set; }
    public EntidadeInteligencia Entidade { get; set; }
    public int? EntidadeId { get; set; }
    public string Acao { get; set; } = string.Empty;
    public string? Detalhe { get; set; }
    public int? OficialId { get; set; }
    public string? OficialNome { get; set; }
    public DateTime CriadoEm { get; set; }
}
