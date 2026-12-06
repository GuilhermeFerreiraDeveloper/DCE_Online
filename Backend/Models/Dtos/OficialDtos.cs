using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models.Dtos;

public class OficialDto
{
    public int Id { get; set; }
    public string Passaporte { get; set; } = string.Empty;
    public string Nome { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? FotoUrl { get; set; }
    public string Patente { get; set; } = string.Empty;
    public string Departamento { get; set; } = string.Empty;
    public int NivelAcesso { get; set; }
    public StatusConta StatusConta { get; set; }
    /// <summary>Permissão adicional de recrutamento (role extra, independente do nível).</summary>
    public bool Recrutador { get; set; }
    /// <summary>Permissão adicional de acesso ao módulo de Inteligência (role extra, independente do nível).</summary>
    public bool Inteligencia { get; set; }
    public int? AprovadoPor { get; set; }
    public string? RespostasEdital { get; set; }
    public string? DivisaoPretendida { get; set; }
    public DateTime CriadoEm { get; set; }
    public List<MedalhaDto> Medalhas { get; set; } = new();
}

public class AprovarOficialRequest
{
    [Required, MaxLength(60)]
    public string Patente { get; set; } = string.Empty;

    [Range(1, 3)]
    public int NivelAcesso { get; set; }
}

public class AtualizarOficialRequest
{
    [MaxLength(60)]
    public string? Patente { get; set; }

    [Range(1, 3)]
    public int? NivelAcesso { get; set; }

    /// <summary>Setor do oficial (ver <see cref="Departamentos"/>). Ignorado quando o nível é 1 (sempre ALPHA).</summary>
    [MaxLength(60)]
    public string? Departamento { get; set; }

    public StatusConta? StatusConta { get; set; }
}

/// <summary>Aprovação de uma candidatura feita pelo recrutador: sempre Nível 3 + DCE.</summary>
public class AprovarRecrutaRequest
{
    /// <summary>Patente de Nível 3 (Praças e Graduações) atribuída ao recruta aprovado.</summary>
    [Required, MaxLength(60)]
    public string Patente { get; set; } = string.Empty;
}

/// <summary>Alteração permitida ao recrutador em um usuário de Nível 3.</summary>
public class AtualizarRecrutaRequest
{
    [MaxLength(60)]
    public string? Patente { get; set; }

    public StatusConta? StatusConta { get; set; }
}

public class OkResponse
{
    public bool Ok { get; set; } = true;
}
