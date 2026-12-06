namespace DCE.Api.Models;

/// <summary>
/// Setores do DCE. Substituem a antiga divisão por departamentos.
/// Todo novo recruta, ao ser aprovado, é direcionado automaticamente para SENTINELA.
/// </summary>
public static class Departamentos
{
    public const string Alpha = "ALPHA";
    public const string Garra = "GARRA";
    public const string Nexus = "NEXUS";
    public const string Sentinela = "SENTINELA";
    public const string Aguia = "ÁGUIA";

    /// <summary>Setor padrão para novos recrutas aprovados.</summary>
    public const string SetorPadraoNovatos = Sentinela;

    /// <summary>Setor geral — Comando e Direção (nível de acesso 1).</summary>
    public const string SetorGeral = Alpha;

    /// <summary>Todos os setores aceitos pelo sistema.</summary>
    public static readonly IReadOnlyList<string> Todos = new[]
    {
        Alpha, Garra, Nexus, Sentinela, Aguia,
    };

    /// <summary>Descrições exibidas nas telas.</summary>
    public static readonly IReadOnlyDictionary<string, string> Descricoes = new Dictionary<string, string>
    {
        [Alpha] = "Setor Geral — Comando e Direção do DCE.",
        [Garra] = "Grupo de Ação e Resposta Rápida — Unidade tática de elite do DCE.",
        [Nexus] = "Núcleo de Inteligência e Investigação — Investigação, inteligência e análise criminal.",
        [Sentinela] = "Divisão de Patrulhamento Urbano — Policiamento ostensivo e atendimento de ocorrências.",
        [Aguia] = "Grupamento de Apoio Aéreo — Operações aéreas e suporte às unidades terrestres.",
    };

    /// <summary>Verifica se o valor informado corresponde a um setor válido.</summary>
    public static bool EhValido(string? valor) =>
        !string.IsNullOrWhiteSpace(valor) && Todos.Contains(valor.Trim());
}
