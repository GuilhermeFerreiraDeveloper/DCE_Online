using DCE.Api.Models;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace DCE.Api.Data;

/// <summary>
/// Converte os enums entre a representação C# (PascalCase) e os valores
/// SCREAMING_SNAKE_CASE usados no banco (VARCHAR + CHECK) e na API JSON.
/// Ex.: <c>EmCustodia</c> &lt;-&gt; <c>EM_CUSTODIA</c>.
/// </summary>
public static class DbEnum
{
    public static string ToDb(StatusConta v) => v switch
    {
        StatusConta.Pendente => "PENDENTE",
        StatusConta.Ativo => "ATIVO",
        StatusConta.Bloqueado => "BLOQUEADO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    /// <summary>
    /// Lê o status da conta do banco de forma tolerante (ignora maiúsculas/minúsculas e
    /// espaços). Assim um valor gravado manualmente no SQL Editor como 'Ativo'/'ativo'
    /// não lança exceção e não derruba o login com um "erro interno".
    /// </summary>
    public static StatusConta ContaFromDb(string v) => v.Trim().ToUpperInvariant() switch
    {
        "PENDENTE" => StatusConta.Pendente,
        "ATIVO" => StatusConta.Ativo,
        "BLOQUEADO" => StatusConta.Bloqueado,
        _ => throw new ArgumentOutOfRangeException(
            nameof(v), v, "Status de conta inválido no banco. Use PENDENTE, ATIVO ou BLOQUEADO."),
    };

    public static string ToDb(StatusPrisao v) => v switch
    {
        StatusPrisao.EmCustodia => "EM_CUSTODIA",
        StatusPrisao.Liberado => "LIBERADO",
        StatusPrisao.Foragido => "FORAGIDO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static StatusPrisao PrisaoFromDb(string v) => v switch
    {
        "EM_CUSTODIA" => StatusPrisao.EmCustodia,
        "LIBERADO" => StatusPrisao.Liberado,
        "FORAGIDO" => StatusPrisao.Foragido,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static string ToDb(TipoRegistro v) => v switch
    {
        TipoRegistro.BomComportamento => "BOM_COMPORTAMENTO",
        TipoRegistro.MauComportamento => "MAU_COMPORTAMENTO",
        TipoRegistro.Solitaria => "SOLITARIA",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static TipoRegistro RegistroFromDb(string v) => v switch
    {
        "BOM_COMPORTAMENTO" => TipoRegistro.BomComportamento,
        "MAU_COMPORTAMENTO" => TipoRegistro.MauComportamento,
        "SOLITARIA" => TipoRegistro.Solitaria,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static string ToDb(NivelPericulosidade v) => v switch
    {
        NivelPericulosidade.Baixo => "BAIXO",
        NivelPericulosidade.Moderado => "MODERADO",
        NivelPericulosidade.Alto => "ALTO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static NivelPericulosidade PericulosidadeFromDb(string v) => v switch
    {
        "BAIXO" => NivelPericulosidade.Baixo,
        "MODERADO" => NivelPericulosidade.Moderado,
        "ALTO" => NivelPericulosidade.Alto,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static string ToDb(NivelUrgencia v) => v.ToString().ToUpper();

    public static NivelUrgencia UrgenciaFromDb(string v) => v switch
    {
        "INFORMATIVO" => NivelUrgencia.INFORMATIVO,
        "ALERTA" => NivelUrgencia.ALERTA,
        "URGENTE" => NivelUrgencia.URGENTE,
        _ => NivelUrgencia.INFORMATIVO
    };

    /// <summary>
    /// Conversor do enum anulável <see cref="NivelPericulosidade"/> usado em
    /// colunas que podem ser nulas (detentos.nivel_periculosidade e
    /// historico_comportamento.nivel_periculosidade).
    /// </summary>
    public static ValueConverter<NivelPericulosidade?, string?> ConverterNivel() =>
        new(
            v => v == null ? null : ToDb(v.Value),
            v => string.IsNullOrEmpty(v) ? null : PericulosidadeFromDb(v));

    // ------------------------- Módulo de Inteligência -------------------------

    public static string ToDb(SituacaoRegistro v) => v switch
    {
        SituacaoRegistro.Ativo => "ATIVO",
        SituacaoRegistro.Inativo => "INATIVO",
        SituacaoRegistro.EmAnalise => "EM_ANALISE",
        SituacaoRegistro.Arquivado => "ARQUIVADO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static SituacaoRegistro SituacaoRegistroFromDb(string v) => v switch
    {
        "ATIVO" => SituacaoRegistro.Ativo,
        "INATIVO" => SituacaoRegistro.Inativo,
        "EM_ANALISE" => SituacaoRegistro.EmAnalise,
        "ARQUIVADO" => SituacaoRegistro.Arquivado,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static ValueConverter<SituacaoRegistro, string> ConverterSituacaoRegistro() =>
        new(v => ToDb(v), v => SituacaoRegistroFromDb(v));

    public static string ToDb(CategoriaOrganizacao v) => v switch
    {
        CategoriaOrganizacao.Faccao => "FACCAO",
        CategoriaOrganizacao.Gangue => "GANGUE",
        CategoriaOrganizacao.Milicia => "MILICIA",
        CategoriaOrganizacao.Cartel => "CARTEL",
        CategoriaOrganizacao.OrganizacaoCriminosa => "ORGANIZACAO_CRIMINOSA",
        CategoriaOrganizacao.Outro => "OUTRO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static CategoriaOrganizacao CategoriaFromDb(string v) => v switch
    {
        "FACCAO" => CategoriaOrganizacao.Faccao,
        "GANGUE" => CategoriaOrganizacao.Gangue,
        "MILICIA" => CategoriaOrganizacao.Milicia,
        "CARTEL" => CategoriaOrganizacao.Cartel,
        "ORGANIZACAO_CRIMINOSA" => CategoriaOrganizacao.OrganizacaoCriminosa,
        "OUTRO" => CategoriaOrganizacao.Outro,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static ValueConverter<CategoriaOrganizacao, string> ConverterCategoria() =>
        new(v => ToDb(v), v => CategoriaFromDb(v));

    public static string ToDb(GrauConfiabilidade v) => v switch
    {
        GrauConfiabilidade.NaoAvaliada => "NAO_AVALIADA",
        GrauConfiabilidade.Baixa => "BAIXA",
        GrauConfiabilidade.Media => "MEDIA",
        GrauConfiabilidade.Alta => "ALTA",
        GrauConfiabilidade.Confirmada => "CONFIRMADA",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static GrauConfiabilidade ConfiabilidadeFromDb(string v) => v switch
    {
        "NAO_AVALIADA" => GrauConfiabilidade.NaoAvaliada,
        "BAIXA" => GrauConfiabilidade.Baixa,
        "MEDIA" => GrauConfiabilidade.Media,
        "ALTA" => GrauConfiabilidade.Alta,
        "CONFIRMADA" => GrauConfiabilidade.Confirmada,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static ValueConverter<GrauConfiabilidade, string> ConverterConfiabilidade() =>
        new(v => ToDb(v), v => ConfiabilidadeFromDb(v));

    public static string ToDb(SituacaoVinculo v) => v switch
    {
        SituacaoVinculo.Suspeita => "SUSPEITA",
        SituacaoVinculo.EmAnalise => "EM_ANALISE",
        SituacaoVinculo.Documentado => "DOCUMENTADO",
        SituacaoVinculo.Confirmado => "CONFIRMADO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static SituacaoVinculo SituacaoVinculoFromDb(string v) => v switch
    {
        "SUSPEITA" => SituacaoVinculo.Suspeita,
        "EM_ANALISE" => SituacaoVinculo.EmAnalise,
        "DOCUMENTADO" => SituacaoVinculo.Documentado,
        "CONFIRMADO" => SituacaoVinculo.Confirmado,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static ValueConverter<SituacaoVinculo, string> ConverterSituacaoVinculo() =>
        new(v => ToDb(v), v => SituacaoVinculoFromDb(v));

    public static string ToDb(EntidadeInteligencia v) => v switch
    {
        EntidadeInteligencia.Organizacao => "ORGANIZACAO",
        EntidadeInteligencia.Vinculo => "VINCULO",
        EntidadeInteligencia.Evidencia => "EVIDENCIA",
        EntidadeInteligencia.Anotacao => "ANOTACAO",
        EntidadeInteligencia.Permissao => "PERMISSAO",
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static EntidadeInteligencia EntidadeInteligenciaFromDb(string v) => v switch
    {
        "ORGANIZACAO" => EntidadeInteligencia.Organizacao,
        "VINCULO" => EntidadeInteligencia.Vinculo,
        "EVIDENCIA" => EntidadeInteligencia.Evidencia,
        "ANOTACAO" => EntidadeInteligencia.Anotacao,
        "PERMISSAO" => EntidadeInteligencia.Permissao,
        _ => throw new ArgumentOutOfRangeException(nameof(v), v, null),
    };

    public static ValueConverter<EntidadeInteligencia, string> ConverterEntidadeInteligencia() =>
        new(v => ToDb(v), v => EntidadeInteligenciaFromDb(v));
}
