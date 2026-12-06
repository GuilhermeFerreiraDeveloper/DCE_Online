using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Oficial do Departamento de Custódia do Estado (DCE). Tabela: oficiais.
/// </summary>
public class Oficial
{
    public int Id { get; set; }

    [Required, MaxLength(32)]
    public string Passaporte { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Nome { get; set; } = string.Empty;

    [Required, MaxLength(160)]
    public string Email { get; set; } = string.Empty;

    /// <summary>
    /// Foto de perfil (rosto) do oficial — Base64/data URL ou link externo.
    /// Opcional: não é exigida no cadastro, sendo definida depois na área do oficial.
    /// </summary>
    public string? FotoUrl { get; set; }

    /// <summary>Hash BCrypt da senha (nunca exposto em DTOs).</summary>
    [Required, MaxLength(255)]
    public string SenhaHash { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Patente { get; set; } = "Recruta";

    /// <summary>Setor ao qual o oficial pertence (ver <see cref="Departamentos"/>). Padrão: SENTINELA.</summary>
    [Required, MaxLength(60)]
    public string Departamento { get; set; } = Departamentos.SetorPadraoNovatos;

    /// <summary>Nível hierárquico: 1 = Comando, 2 = Oficialidade, 3 = Praças.</summary>
    public int NivelAcesso { get; set; } = 3;

    public StatusConta StatusConta { get; set; } = StatusConta.Pendente;

    /// <summary>
    /// Permissão adicional de recrutamento. É um role EXTRA, independente do nível,
    /// patente ou setor: concede acesso à área de Recrutamento (gestão do Nível 3).
    /// </summary>
    public bool Recrutador { get; set; }

    /// <summary>
    /// Permissão extra de acesso ao módulo de Inteligência. Concedida/revogada pelo
    /// Comando (Nível 1), independente do nível ou do setor do oficial.
    /// </summary>
    public bool Inteligencia { get; set; }

    public int? AprovadoPor { get; set; }

    /// <summary>Respostas do questionário de recrutamento (JSON/Texto).</summary>
    public string? RespostasEdital { get; set; }

    /// <summary>Divisão pretendida pelo candidato.</summary>
    public string? DivisaoPretendida { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;

    // Navegação
    public ICollection<Detento> DetentosRegistrados { get; set; } = new List<Detento>();
    public ICollection<HistoricoComportamento> RegistrosDisciplinares { get; set; } = new List<HistoricoComportamento>();
    public ICollection<MedalhaOficial> Medalhas { get; set; } = new List<MedalhaOficial>();
    public ICollection<RegistroPonto> RegistrosPonto { get; set; } = new List<RegistroPonto>();
}
