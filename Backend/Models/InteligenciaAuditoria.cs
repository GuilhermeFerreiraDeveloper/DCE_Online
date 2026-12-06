using System.ComponentModel.DataAnnotations;

namespace DCE.Api.Models;

/// <summary>
/// Histórico de alterações do módulo de Inteligência (quem criou, alterou, arquivou,
/// anexou evidências, criou vínculos/anotações e concedeu/revogou acesso).
/// Nunca é apagado por usuários comuns. Tabela: inteligencia_auditoria.
/// </summary>
public class InteligenciaAuditoria
{
    public int Id { get; set; }

    /// <summary>Organização afetada. Nulo em ações de permissão (sem organização específica).</summary>
    public int? OrganizacaoId { get; set; }

    public EntidadeInteligencia Entidade { get; set; }

    public int? EntidadeId { get; set; }

    [Required, MaxLength(80)]
    public string Acao { get; set; } = string.Empty;

    public string? Detalhe { get; set; }

    public int? OficialId { get; set; }
    public Oficial? Oficial { get; set; }

    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}
