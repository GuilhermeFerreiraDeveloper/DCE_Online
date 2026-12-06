using Microsoft.EntityFrameworkCore;

namespace DCE.Api.Data;

/// <summary>
/// Garante de forma idempotente que todas as tabelas, colunas novas e índices
/// existam em bancos PostgreSQL já inicializados (ex.: Neon), sem apagar dados.
/// </summary>
public static class SchemaMigrator
{
    public static void EnsureSchema(DceDbContext db)
    {
        const string sql = """
            CREATE TABLE IF NOT EXISTS oficiais (
                id                 SERIAL PRIMARY KEY,
                passaporte         VARCHAR(32)  UNIQUE NOT NULL,
                nome               VARCHAR(120) NOT NULL,
                email              VARCHAR(160) UNIQUE NOT NULL,
                foto_url           TEXT,
                senha_hash         VARCHAR(255) NOT NULL,
                patente            VARCHAR(60)  NOT NULL DEFAULT 'Recruta',
                departamento       VARCHAR(60)  NOT NULL DEFAULT 'SENTINELA',
                nivel_acesso       SMALLINT     NOT NULL DEFAULT 3,
                status_conta       VARCHAR(20)  NOT NULL DEFAULT 'PENDENTE',
                recrutador         BOOLEAN      NOT NULL DEFAULT FALSE,
                aprovado_por       INTEGER      REFERENCES oficiais(id) ON DELETE SET NULL,
                respostas_edital   TEXT,
                divisao_pretendida VARCHAR(100),
                criado_em          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
            );

            ALTER TABLE oficiais ADD COLUMN IF NOT EXISTS foto_url TEXT;
            ALTER TABLE oficiais ADD COLUMN IF NOT EXISTS respostas_edital TEXT;
            ALTER TABLE oficiais ADD COLUMN IF NOT EXISTS divisao_pretendida VARCHAR(100);
            ALTER TABLE oficiais ADD COLUMN IF NOT EXISTS recrutador BOOLEAN NOT NULL DEFAULT FALSE;
            ALTER TABLE oficiais ADD COLUMN IF NOT EXISTS inteligencia BOOLEAN NOT NULL DEFAULT FALSE;

            CREATE TABLE IF NOT EXISTS codigo_penal (
                id              SERIAL PRIMARY KEY,
                artigo          VARCHAR(40)   NOT NULL,
                crime           VARCHAR(160)  NOT NULL,
                tornozeleira    BOOLEAN       NOT NULL DEFAULT FALSE,
                permite_fianca  BOOLEAN       NOT NULL DEFAULT TRUE,
                valor_fianca    NUMERIC(12,2) NOT NULL DEFAULT 0,
                tempo_meses     INTEGER       NOT NULL DEFAULT 0,
                valor_multa     NUMERIC(12,2) NOT NULL DEFAULT 0,
                descricao       TEXT
            );

            CREATE TABLE IF NOT EXISTS detentos (
                id                     SERIAL PRIMARY KEY,
                passaporte_detento     VARCHAR(32)   NOT NULL,
                nome_detento           VARCHAR(120)  NOT NULL,
                foto_url               TEXT,
                crimes_cometidos       TEXT          NOT NULL DEFAULT '[]',
                tempo_total_meses      INTEGER       NOT NULL DEFAULT 0,
                valor_multa_total      NUMERIC(12,2) NOT NULL DEFAULT 0,
                exige_tornozeleira     BOOLEAN       NOT NULL DEFAULT FALSE,
                permite_fianca         BOOLEAN       NOT NULL DEFAULT TRUE,
                recompensa             NUMERIC(12,2),
                destaque_procurado     BOOLEAN       NOT NULL DEFAULT FALSE,
                status_prisao          VARCHAR(20)   NOT NULL DEFAULT 'EM_CUSTODIA',
                policial_condutor      VARCHAR(120),
                oficial_registrou_id   INTEGER       REFERENCES oficiais(id) ON DELETE SET NULL,
                data_entrada           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
                previsao_soltura       TIMESTAMPTZ,
                nivel_periculosidade   VARCHAR(15)
            );

            ALTER TABLE detentos ADD COLUMN IF NOT EXISTS recompensa NUMERIC(12,2);
            ALTER TABLE detentos ADD COLUMN IF NOT EXISTS destaque_procurado BOOLEAN NOT NULL DEFAULT FALSE;

            CREATE INDEX IF NOT EXISTS ix_detentos_passaporte ON detentos (passaporte_detento);
            CREATE INDEX IF NOT EXISTS ix_detentos_status     ON detentos (status_prisao);

            CREATE TABLE IF NOT EXISTS historico_comportamento (
                id                     SERIAL PRIMARY KEY,
                detento_id             INTEGER NOT NULL REFERENCES detentos(id) ON DELETE CASCADE,
                tipo_registro          VARCHAR(30) NOT NULL,
                nivel_periculosidade   VARCHAR(15),
                em_solitaria           BOOLEAN NOT NULL DEFAULT FALSE,
                motivo_solitaria       TEXT,
                termino_solitaria      TIMESTAMPTZ,
                descricao              TEXT,
                oficial_responsavel_id INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em              TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_historico_detento ON historico_comportamento (detento_id);

            CREATE TABLE IF NOT EXISTS avisos (
                id             SERIAL PRIMARY KEY,
                autor_id       INTEGER NOT NULL REFERENCES oficiais(id) ON DELETE CASCADE,
                titulo         VARCHAR(200) NOT NULL,
                mensagem       TEXT NOT NULL,
                imagem_url     TEXT,
                nivel_urgencia VARCHAR(20) NOT NULL DEFAULT 'INFORMATIVO',
                data_criacao   TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS chat_mensagens (
                id            SERIAL PRIMARY KEY,
                oficial_id    INTEGER NOT NULL REFERENCES oficiais(id) ON DELETE CASCADE,
                nome_oficial  VARCHAR(120) NOT NULL,
                patente       VARCHAR(60) NOT NULL,
                mensagem      TEXT NOT NULL,
                data_envio    TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS medalhas_oficiais (
                id               SERIAL PRIMARY KEY,
                oficial_id       INTEGER NOT NULL REFERENCES oficiais(id) ON DELETE CASCADE,
                concedido_por_id INTEGER NOT NULL REFERENCES oficiais(id) ON DELETE RESTRICT,
                nome_medalha     VARCHAR(100) NOT NULL,
                descricao        TEXT NOT NULL,
                icone            TEXT,
                data_concessao   TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS registros_ponto (
                id              SERIAL PRIMARY KEY,
                oficial_id      INTEGER NOT NULL REFERENCES oficiais(id) ON DELETE CASCADE,
                entrada         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                saida           TIMESTAMPTZ,
                duracao_minutos INTEGER
            );

            CREATE TABLE IF NOT EXISTS logs_auditoria (
                id           SERIAL PRIMARY KEY,
                oficial_id   INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                acao         VARCHAR(80) NOT NULL,
                entidade     VARCHAR(40) NOT NULL,
                entidade_id  INTEGER,
                detalhe      TEXT,
                criado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_logs_criado_em ON logs_auditoria (criado_em DESC);

            CREATE TABLE IF NOT EXISTS arquivos (
                id            UUID PRIMARY KEY,
                nome_original VARCHAR(255) NOT NULL,
                mime_type     VARCHAR(100) NOT NULL,
                tamanho_bytes BIGINT NOT NULL,
                dados         BYTEA NOT NULL,
                oficial_id    INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS documentos_emitidos (
                id                      SERIAL PRIMARY KEY,
                protocolo               VARCHAR(64) UNIQUE NOT NULL,
                tipo                    VARCHAR(20) NOT NULL,
                detento_id              INTEGER REFERENCES detentos(id) ON DELETE SET NULL,
                passaporte_detento      VARCHAR(32) NOT NULL,
                nome_detento            VARCHAR(120) NOT NULL,
                status_snapshot         VARCHAR(30) NOT NULL,
                resumo                  TEXT,
                oficial_emissor_id      INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                oficial_emissor_nome    VARCHAR(120) NOT NULL,
                oficial_emissor_patente VARCHAR(60) NOT NULL,
                criado_em               TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_documentos_passaporte ON documentos_emitidos (passaporte_detento);
            CREATE INDEX IF NOT EXISTS ix_documentos_protocolo  ON documentos_emitidos (protocolo);

            -- =========================== Módulo de Inteligência ===========================
            CREATE TABLE IF NOT EXISTS inteligencia_organizacoes (
                id               SERIAL PRIMARY KEY,
                nome             VARCHAR(160) NOT NULL,
                nome_alternativo VARCHAR(160),
                sigla            VARCHAR(40),
                descricao        TEXT,
                cores            TEXT NOT NULL DEFAULT '[]',
                area_atuacao     VARCHAR(200),
                categoria        VARCHAR(30) NOT NULL DEFAULT 'GANGUE',
                situacao         VARCHAR(20) NOT NULL DEFAULT 'ATIVO',
                observacoes      TEXT,
                criado_por_id    INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                atualizado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_intel_org_situacao  ON inteligencia_organizacoes (situacao);
            CREATE INDEX IF NOT EXISTS ix_intel_org_categoria ON inteligencia_organizacoes (categoria);
            CREATE INDEX IF NOT EXISTS ix_intel_org_nome      ON inteligencia_organizacoes (nome);

            CREATE TABLE IF NOT EXISTS inteligencia_vinculos (
                id                SERIAL PRIMARY KEY,
                organizacao_id    INTEGER NOT NULL REFERENCES inteligencia_organizacoes(id) ON DELETE CASCADE,
                detento_id        INTEGER REFERENCES detentos(id) ON DELETE SET NULL,
                pessoa_nome       VARCHAR(120) NOT NULL,
                pessoa_passaporte VARCHAR(32),
                descricao         VARCHAR(200),
                origem_informacao VARCHAR(200),
                confiabilidade    VARCHAR(20) NOT NULL DEFAULT 'NAO_AVALIADA',
                situacao          VARCHAR(20) NOT NULL DEFAULT 'SUSPEITA',
                observacoes       TEXT,
                registrado_por_id INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                atualizado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_intel_vinc_org     ON inteligencia_vinculos (organizacao_id);
            CREATE INDEX IF NOT EXISTS ix_intel_vinc_detento ON inteligencia_vinculos (detento_id);

            CREATE TABLE IF NOT EXISTS inteligencia_evidencias (
                id              SERIAL PRIMARY KEY,
                organizacao_id  INTEGER NOT NULL REFERENCES inteligencia_organizacoes(id) ON DELETE CASCADE,
                nome_original   VARCHAR(255) NOT NULL,
                mime_type       VARCHAR(100) NOT NULL,
                tamanho_bytes   BIGINT NOT NULL,
                dados           BYTEA NOT NULL,
                legenda         VARCHAR(200),
                descricao       TEXT,
                enviado_por_id  INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_intel_evid_org ON inteligencia_evidencias (organizacao_id);

            CREATE TABLE IF NOT EXISTS inteligencia_anotacoes (
                id             SERIAL PRIMARY KEY,
                organizacao_id INTEGER NOT NULL REFERENCES inteligencia_organizacoes(id) ON DELETE CASCADE,
                titulo         VARCHAR(160) NOT NULL,
                conteudo       TEXT NOT NULL,
                autor_id       INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                editado        BOOLEAN NOT NULL DEFAULT FALSE
            );

            CREATE INDEX IF NOT EXISTS ix_intel_anot_org ON inteligencia_anotacoes (organizacao_id);

            -- Histórico de alterações do módulo. Sem FK para a organização: preservado
            -- mesmo que o registro seja removido. Nunca apagado por usuários comuns.
            CREATE TABLE IF NOT EXISTS inteligencia_auditoria (
                id              SERIAL PRIMARY KEY,
                organizacao_id  INTEGER,
                entidade        VARCHAR(20) NOT NULL,
                entidade_id     INTEGER,
                acao            VARCHAR(80) NOT NULL,
                detalhe         TEXT,
                oficial_id      INTEGER REFERENCES oficiais(id) ON DELETE SET NULL,
                criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS ix_intel_aud_criado ON inteligencia_auditoria (criado_em DESC);
            CREATE INDEX IF NOT EXISTS ix_intel_aud_org    ON inteligencia_auditoria (organizacao_id);

            -- Migração de setores: Comando/Direção (Nível 1) sempre no setor geral ALPHA;
            -- demais setores antigos/inválidos são normalizados para SENTINELA.
            UPDATE oficiais SET departamento = 'ALPHA' WHERE nivel_acesso = 1;
            UPDATE oficiais SET departamento = 'SENTINELA'
              WHERE departamento IS NULL
                 OR departamento NOT IN ('ALPHA', 'GARRA', 'NEXUS', 'SENTINELA', 'ÁGUIA');
            """;

        db.Database.ExecuteSqlRaw(sql);
    }
}
