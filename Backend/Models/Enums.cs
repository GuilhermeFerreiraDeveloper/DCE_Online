namespace DCE.Api.Models;

/// <summary>Situação da conta de um oficial no processo de aprovação.</summary>
public enum StatusConta
{
    Pendente,
    Ativo,
    Bloqueado,
}

/// <summary>Situação atual do detento no sistema de custódia.</summary>
public enum StatusPrisao
{
    EmCustodia,
    Liberado,
    Foragido,
}

/// <summary>Tipo de registro na linha do tempo disciplinar.</summary>
public enum TipoRegistro
{
    BomComportamento,
    MauComportamento,
    Solitaria,
}

/// <summary>Nível de periculosidade atribuído ao detento.</summary>
public enum NivelPericulosidade
{
    Baixo,
    Moderado,
    Alto,
}

/// <summary>Nível de urgência para avisos do comando.</summary>
public enum NivelUrgencia
{
    INFORMATIVO,
    ALERTA,
    URGENTE
}

// ------------------------- Módulo de Inteligência -------------------------

/// <summary>Situação de um registro de organização no módulo de Inteligência.</summary>
public enum SituacaoRegistro
{
    Ativo,
    Inativo,
    EmAnalise,
    Arquivado,
}

/// <summary>Categoria da organização criminosa no módulo de Inteligência.</summary>
public enum CategoriaOrganizacao
{
    Faccao,
    Gangue,
    Milicia,
    Cartel,
    OrganizacaoCriminosa,
    Outro,
}

/// <summary>Grau de confiabilidade da informação de um vínculo pessoa↔organização.</summary>
public enum GrauConfiabilidade
{
    NaoAvaliada,
    Baixa,
    Media,
    Alta,
    Confirmada,
}

/// <summary>Situação da investigação de um vínculo pessoa↔organização.</summary>
public enum SituacaoVinculo
{
    Suspeita,
    EmAnalise,
    Documentado,
    Confirmado,
}

/// <summary>Entidade afetada em um registro de histórico do módulo de Inteligência.</summary>
public enum EntidadeInteligencia
{
    Organizacao,
    Vinculo,
    Evidencia,
    Anotacao,
    Permissao,
}
