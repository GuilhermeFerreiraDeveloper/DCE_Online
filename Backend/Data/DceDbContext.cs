using DCE.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DCE.Api.Data;

/// <summary>
/// Contexto EF Core da aplicação DCE (provider PostgreSQL/Npgsql).
/// Mapeia as tabelas: oficiais, codigo_penal, detentos,
/// historico_comportamento e logs_auditoria.
/// </summary>
public class DceDbContext : DbContext
{
    public DceDbContext(DbContextOptions<DceDbContext> options) : base(options) { }

    public DbSet<Oficial> Oficiais => Set<Oficial>();
    public DbSet<CodigoPenalArtigo> CodigoPenal => Set<CodigoPenalArtigo>();
    public DbSet<Detento> Detentos => Set<Detento>();
    public DbSet<HistoricoComportamento> HistoricoComportamento => Set<HistoricoComportamento>();
    public DbSet<LogAuditoria> LogsAuditoria => Set<LogAuditoria>();
    public DbSet<Aviso> Avisos => Set<Aviso>();
    public DbSet<ChatMessage> ChatMensagens => Set<ChatMessage>();
    public DbSet<MedalhaOficial> MedalhasOficiais => Set<MedalhaOficial>();
    public DbSet<RegistroPonto> RegistrosPonto => Set<RegistroPonto>();
    public DbSet<ArquivoSalvo> Arquivos => Set<ArquivoSalvo>();
    public DbSet<DocumentoEmitido> DocumentosEmitidos => Set<DocumentoEmitido>();

    // Módulo de Inteligência
    public DbSet<OrganizacaoInteligencia> OrganizacoesInteligencia => Set<OrganizacaoInteligencia>();
    public DbSet<OrganizacaoVinculoPessoa> InteligenciaVinculos => Set<OrganizacaoVinculoPessoa>();
    public DbSet<OrganizacaoEvidencia> InteligenciaEvidencias => Set<OrganizacaoEvidencia>();
    public DbSet<OrganizacaoAnotacao> InteligenciaAnotacoes => Set<OrganizacaoAnotacao>();
    public DbSet<InteligenciaAuditoria> InteligenciaAuditoria => Set<InteligenciaAuditoria>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        // ------------------------------- oficiais -------------------------------
        b.Entity<Oficial>(e =>
        {
            e.ToTable("oficiais");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Passaporte).HasColumnName("passaporte").HasMaxLength(32).IsRequired();
            e.Property(x => x.Nome).HasColumnName("nome").HasMaxLength(120).IsRequired();
            e.Property(x => x.Email).HasColumnName("email").HasMaxLength(160).IsRequired();
            e.Property(x => x.FotoUrl).HasColumnName("foto_url");
            e.Property(x => x.SenhaHash).HasColumnName("senha_hash").HasMaxLength(255).IsRequired();
            e.Property(x => x.Patente).HasColumnName("patente").HasMaxLength(60).IsRequired();
            e.Property(x => x.Departamento).HasColumnName("departamento").HasMaxLength(60).IsRequired();
            e.Property(x => x.NivelAcesso).HasColumnName("nivel_acesso").IsRequired();
            e.Property(x => x.StatusConta)
                .HasColumnName("status_conta")
                .HasMaxLength(20)
                .HasConversion(v => DbEnum.ToDb(v), v => DbEnum.ContaFromDb(v))
                .IsRequired();
            e.Property(x => x.Recrutador).HasColumnName("recrutador").HasDefaultValue(false).IsRequired();
            e.Property(x => x.Inteligencia).HasColumnName("inteligencia").HasDefaultValue(false).IsRequired();
            e.Property(x => x.AprovadoPor).HasColumnName("aprovado_por");
            e.Property(x => x.RespostasEdital).HasColumnName("respostas_edital");
            e.Property(x => x.DivisaoPretendida).HasColumnName("divisao_pretendida");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasIndex(x => x.Passaporte).IsUnique();
            e.HasIndex(x => x.Email).IsUnique();
        });

        // ----------------------------- codigo_penal -----------------------------
        b.Entity<CodigoPenalArtigo>(e =>
        {
            e.ToTable("codigo_penal");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Artigo).HasColumnName("artigo").HasMaxLength(40).IsRequired();
            e.Property(x => x.Crime).HasColumnName("crime").HasMaxLength(160).IsRequired();
            e.Property(x => x.Tornozeleira).HasColumnName("tornozeleira").IsRequired();
            e.Property(x => x.PermiteFianca).HasColumnName("permite_fianca").IsRequired();
            e.Property(x => x.ValorFianca).HasColumnName("valor_fianca").HasColumnType("numeric(12,2)").IsRequired();
            e.Property(x => x.TempoMeses).HasColumnName("tempo_meses").IsRequired();
            e.Property(x => x.ValorMulta).HasColumnName("valor_multa").HasColumnType("numeric(12,2)").IsRequired();
            e.Property(x => x.Descricao).HasColumnName("descricao");

            e.HasData(SeedCodigoPenal());
        });

        // -------------------------------- detentos -------------------------------
        b.Entity<Detento>(e =>
        {
            e.ToTable("detentos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.PassaporteDetento).HasColumnName("passaporte_detento").HasMaxLength(32).IsRequired();
            e.Property(x => x.NomeDetento).HasColumnName("nome_detento").HasMaxLength(120).IsRequired();
            e.Property(x => x.FotoUrl).HasColumnName("foto_url");
            e.Property(x => x.CrimesCometidos)
                .HasColumnName("crimes_cometidos")
                .HasColumnType("text")
                .HasConversion(new JsonListConverter<CrimeCometido>())
                .IsRequired();
            e.Property(x => x.TempoTotalMeses).HasColumnName("tempo_total_meses").IsRequired();
            e.Property(x => x.ValorMultaTotal).HasColumnName("valor_multa_total").HasColumnType("numeric(12,2)").IsRequired();
            e.Property(x => x.ExigeTornozeleira).HasColumnName("exige_tornozeleira").IsRequired();
            e.Property(x => x.PermiteFianca).HasColumnName("permite_fianca").IsRequired();
            e.Property(x => x.Recompensa).HasColumnName("recompensa").HasColumnType("numeric(12,2)");
            e.Property(x => x.DestaqueProcurado).HasColumnName("destaque_procurado").HasDefaultValue(false);
            e.Property(x => x.StatusPrisao)
                .HasColumnName("status_prisao")
                .HasMaxLength(20)
                .HasConversion(v => DbEnum.ToDb(v), v => DbEnum.PrisaoFromDb(v))
                .IsRequired();
            e.Property(x => x.PolicialCondutor).HasColumnName("policial_condutor").HasMaxLength(120);
            e.Property(x => x.OficialRegistrouId).HasColumnName("oficial_registrou_id");
            e.Property(x => x.DataEntrada).HasColumnName("data_entrada").IsRequired();
            e.Property(x => x.PrevisaoSoltura).HasColumnName("previsao_soltura");
            e.Property(x => x.NivelPericulosidade)
                .HasColumnName("nivel_periculosidade")
                .HasMaxLength(15)
                .HasConversion(DbEnum.ConverterNivel());

            e.HasIndex(x => x.PassaporteDetento);

            e.HasOne(x => x.OficialRegistrou)
                .WithMany(o => o.DetentosRegistrados)
                .HasForeignKey(x => x.OficialRegistrouId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // ------------------------- historico_comportamento -----------------------
        b.Entity<HistoricoComportamento>(e =>
        {
            e.ToTable("historico_comportamento");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.DetentoId).HasColumnName("detento_id").IsRequired();
            e.Property(x => x.TipoRegistro)
                .HasColumnName("tipo_registro")
                .HasMaxLength(30)
                .HasConversion(v => DbEnum.ToDb(v), v => DbEnum.RegistroFromDb(v))
                .IsRequired();
            e.Property(x => x.NivelPericulosidade)
                .HasColumnName("nivel_periculosidade")
                .HasMaxLength(15)
                .HasConversion(DbEnum.ConverterNivel());
            e.Property(x => x.EmSolitaria).HasColumnName("em_solitaria").IsRequired();
            e.Property(x => x.MotivoSolitaria).HasColumnName("motivo_solitaria");
            e.Property(x => x.TerminoSolitaria).HasColumnName("termino_solitaria");
            e.Property(x => x.Descricao).HasColumnName("descricao");
            e.Property(x => x.OficialResponsavelId).HasColumnName("oficial_responsavel_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasOne(x => x.Detento)
                .WithMany(d => d.Historicos)
                .HasForeignKey(x => x.DetentoId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.OficialResponsavel)
                .WithMany(o => o.RegistrosDisciplinares)
                .HasForeignKey(x => x.OficialResponsavelId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // ------------------------------ logs_auditoria ---------------------------
        b.Entity<LogAuditoria>(e =>
        {
            e.ToTable("logs_auditoria");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OficialId).HasColumnName("oficial_id");
            e.Property(x => x.Acao).HasColumnName("acao").HasMaxLength(80).IsRequired();
            e.Property(x => x.Entidade).HasColumnName("entidade").HasMaxLength(40).IsRequired();
            e.Property(x => x.EntidadeId).HasColumnName("entidade_id");
            e.Property(x => x.Detalhe).HasColumnName("detalhe");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasOne(x => x.Oficial)
                .WithMany()
                .HasForeignKey(x => x.OficialId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // --------------------------------- avisos --------------------------------
        b.Entity<Aviso>(e =>
        {
            e.ToTable("avisos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.AutorId).HasColumnName("autor_id").IsRequired();
            e.Property(x => x.Titulo).HasColumnName("titulo").HasMaxLength(200).IsRequired();
            e.Property(x => x.Mensagem).HasColumnName("mensagem").IsRequired();
            e.Property(x => x.ImagemUrl).HasColumnName("imagem_url");
            e.Property(x => x.NivelUrgencia)
                .HasColumnName("nivel_urgencia")
                .HasMaxLength(20)
                .HasConversion(v => DbEnum.ToDb(v), v => DbEnum.UrgenciaFromDb(v))
                .IsRequired();
            e.Property(x => x.DataCriacao).HasColumnName("data_criacao").IsRequired();

            e.HasOne(x => x.Autor)
                .WithMany()
                .HasForeignKey(x => x.AutorId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ---------------------------- chat_mensagens -----------------------------
        b.Entity<ChatMessage>(e =>
        {
            e.ToTable("chat_mensagens");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OficialId).HasColumnName("oficial_id").IsRequired();
            e.Property(x => x.NomeOficial).HasColumnName("nome_oficial").HasMaxLength(120).IsRequired();
            e.Property(x => x.Patente).HasColumnName("patente").HasMaxLength(60).IsRequired();
            e.Property(x => x.Mensagem).HasColumnName("mensagem").IsRequired();
            e.Property(x => x.DataEnvio).HasColumnName("data_envio").IsRequired();

            e.HasOne(x => x.Oficial)
                .WithMany()
                .HasForeignKey(x => x.OficialId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // --------------------------- medalhas_oficiais ---------------------------
        b.Entity<MedalhaOficial>(e =>
        {
            e.ToTable("medalhas_oficiais");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OficialId).HasColumnName("oficial_id").IsRequired();
            e.Property(x => x.ConcedidoPorId).HasColumnName("concedido_por_id").IsRequired();
            e.Property(x => x.NomeMedalha).HasColumnName("nome_medalha").HasMaxLength(100).IsRequired();
            e.Property(x => x.Descricao).HasColumnName("descricao").IsRequired();
            e.Property(x => x.Icone).HasColumnName("icone");
            e.Property(x => x.DataConcessao).HasColumnName("data_concessao").IsRequired();

            e.HasOne(x => x.Oficial)
                .WithMany(o => o.Medalhas)
                .HasForeignKey(x => x.OficialId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.ConcedidoPor)
                .WithMany()
                .HasForeignKey(x => x.ConcedidoPorId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ---------------------------- registros_ponto ----------------------------
        b.Entity<RegistroPonto>(e =>
        {
            e.ToTable("registros_ponto");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OficialId).HasColumnName("oficial_id").IsRequired();
            e.Property(x => x.Entrada).HasColumnName("entrada").IsRequired();
            e.Property(x => x.Saida).HasColumnName("saida");
            e.Property(x => x.DuracaoMinutos).HasColumnName("duracao_minutos");

            e.HasOne(x => x.Oficial)
                .WithMany(o => o.RegistrosPonto)
                .HasForeignKey(x => x.OficialId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ------------------------------- arquivos --------------------------------
        b.Entity<ArquivoSalvo>(e =>
        {
            e.ToTable("arquivos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.NomeOriginal).HasColumnName("nome_original").HasMaxLength(255).IsRequired();
            e.Property(x => x.MimeType).HasColumnName("mime_type").HasMaxLength(100).IsRequired();
            e.Property(x => x.TamanhoBytes).HasColumnName("tamanho_bytes").IsRequired();
            e.Property(x => x.Dados).HasColumnName("dados").IsRequired();
            e.Property(x => x.OficialId).HasColumnName("oficial_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasOne(x => x.Oficial)
                .WithMany()
                .HasForeignKey(x => x.OficialId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // -------------------------- documentos_emitidos --------------------------
        b.Entity<DocumentoEmitido>(e =>
        {
            e.ToTable("documentos_emitidos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Protocolo).HasColumnName("protocolo").HasMaxLength(64).IsRequired();
            e.Property(x => x.Tipo).HasColumnName("tipo").HasMaxLength(20).IsRequired();
            e.Property(x => x.DetentoId).HasColumnName("detento_id");
            e.Property(x => x.PassaporteDetento).HasColumnName("passaporte_detento").HasMaxLength(32).IsRequired();
            e.Property(x => x.NomeDetento).HasColumnName("nome_detento").HasMaxLength(120).IsRequired();
            e.Property(x => x.StatusSnapshot).HasColumnName("status_snapshot").HasMaxLength(30).IsRequired();
            e.Property(x => x.Resumo).HasColumnName("resumo");
            e.Property(x => x.OficialEmissorId).HasColumnName("oficial_emissor_id");
            e.Property(x => x.OficialEmissorNome).HasColumnName("oficial_emissor_nome").HasMaxLength(120).IsRequired();
            e.Property(x => x.OficialEmissorPatente).HasColumnName("oficial_emissor_patente").HasMaxLength(60).IsRequired();
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasIndex(x => x.Protocolo).IsUnique();
            e.HasIndex(x => x.PassaporteDetento);

            e.HasOne(x => x.Detento)
                .WithMany()
                .HasForeignKey(x => x.DetentoId)
                .OnDelete(DeleteBehavior.SetNull);

            e.HasOne(x => x.OficialEmissor)
                .WithMany()
                .HasForeignKey(x => x.OficialEmissorId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // ========================= Módulo de Inteligência =========================

        // --------------------- inteligencia_organizacoes ------------------------
        b.Entity<OrganizacaoInteligencia>(e =>
        {
            e.ToTable("inteligencia_organizacoes");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Nome).HasColumnName("nome").HasMaxLength(160).IsRequired();
            e.Property(x => x.NomeAlternativo).HasColumnName("nome_alternativo").HasMaxLength(160);
            e.Property(x => x.Sigla).HasColumnName("sigla").HasMaxLength(40);
            e.Property(x => x.Descricao).HasColumnName("descricao");
            e.Property(x => x.Cores).HasColumnName("cores").HasColumnType("text")
                .HasConversion(new JsonListConverter<string>()).IsRequired();
            e.Property(x => x.AreaAtuacao).HasColumnName("area_atuacao").HasMaxLength(200);
            e.Property(x => x.Categoria).HasColumnName("categoria").HasMaxLength(30)
                .HasConversion(DbEnum.ConverterCategoria()).IsRequired();
            e.Property(x => x.Situacao).HasColumnName("situacao").HasMaxLength(20)
                .HasConversion(DbEnum.ConverterSituacaoRegistro()).IsRequired();
            e.Property(x => x.Observacoes).HasColumnName("observacoes");
            e.Property(x => x.CriadoPorId).HasColumnName("criado_por_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();
            e.Property(x => x.AtualizadoEm).HasColumnName("atualizado_em").IsRequired();

            e.HasOne(x => x.CriadoPor).WithMany()
                .HasForeignKey(x => x.CriadoPorId).OnDelete(DeleteBehavior.SetNull);
        });

        // ------------------------ inteligencia_vinculos -------------------------
        b.Entity<OrganizacaoVinculoPessoa>(e =>
        {
            e.ToTable("inteligencia_vinculos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OrganizacaoId).HasColumnName("organizacao_id").IsRequired();
            e.Property(x => x.DetentoId).HasColumnName("detento_id");
            e.Property(x => x.PessoaNome).HasColumnName("pessoa_nome").HasMaxLength(120).IsRequired();
            e.Property(x => x.PessoaPassaporte).HasColumnName("pessoa_passaporte").HasMaxLength(32);
            e.Property(x => x.Descricao).HasColumnName("descricao").HasMaxLength(200);
            e.Property(x => x.OrigemInformacao).HasColumnName("origem_informacao").HasMaxLength(200);
            e.Property(x => x.Confiabilidade).HasColumnName("confiabilidade").HasMaxLength(20)
                .HasConversion(DbEnum.ConverterConfiabilidade()).IsRequired();
            e.Property(x => x.Situacao).HasColumnName("situacao").HasMaxLength(20)
                .HasConversion(DbEnum.ConverterSituacaoVinculo()).IsRequired();
            e.Property(x => x.Observacoes).HasColumnName("observacoes");
            e.Property(x => x.RegistradoPorId).HasColumnName("registrado_por_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();
            e.Property(x => x.AtualizadoEm).HasColumnName("atualizado_em").IsRequired();

            e.HasOne(x => x.Organizacao).WithMany(o => o.Vinculos)
                .HasForeignKey(x => x.OrganizacaoId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Detento).WithMany()
                .HasForeignKey(x => x.DetentoId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(x => x.RegistradoPor).WithMany()
                .HasForeignKey(x => x.RegistradoPorId).OnDelete(DeleteBehavior.SetNull);
        });

        // ----------------------- inteligencia_evidencias ------------------------
        b.Entity<OrganizacaoEvidencia>(e =>
        {
            e.ToTable("inteligencia_evidencias");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OrganizacaoId).HasColumnName("organizacao_id").IsRequired();
            e.Property(x => x.NomeOriginal).HasColumnName("nome_original").HasMaxLength(255).IsRequired();
            e.Property(x => x.MimeType).HasColumnName("mime_type").HasMaxLength(100).IsRequired();
            e.Property(x => x.TamanhoBytes).HasColumnName("tamanho_bytes").IsRequired();
            e.Property(x => x.Dados).HasColumnName("dados").IsRequired();
            e.Property(x => x.Legenda).HasColumnName("legenda").HasMaxLength(200);
            e.Property(x => x.Descricao).HasColumnName("descricao");
            e.Property(x => x.EnviadoPorId).HasColumnName("enviado_por_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasOne(x => x.Organizacao).WithMany(o => o.Evidencias)
                .HasForeignKey(x => x.OrganizacaoId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.EnviadoPor).WithMany()
                .HasForeignKey(x => x.EnviadoPorId).OnDelete(DeleteBehavior.SetNull);
        });

        // ------------------------ inteligencia_anotacoes ------------------------
        b.Entity<OrganizacaoAnotacao>(e =>
        {
            e.ToTable("inteligencia_anotacoes");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OrganizacaoId).HasColumnName("organizacao_id").IsRequired();
            e.Property(x => x.Titulo).HasColumnName("titulo").HasMaxLength(160).IsRequired();
            e.Property(x => x.Conteudo).HasColumnName("conteudo").IsRequired();
            e.Property(x => x.AutorId).HasColumnName("autor_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();
            e.Property(x => x.AtualizadoEm).HasColumnName("atualizado_em").IsRequired();
            e.Property(x => x.Editado).HasColumnName("editado").HasDefaultValue(false).IsRequired();

            e.HasOne(x => x.Organizacao).WithMany(o => o.Anotacoes)
                .HasForeignKey(x => x.OrganizacaoId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Autor).WithMany()
                .HasForeignKey(x => x.AutorId).OnDelete(DeleteBehavior.SetNull);
        });

        // ----------------------- inteligencia_auditoria -------------------------
        b.Entity<InteligenciaAuditoria>(e =>
        {
            e.ToTable("inteligencia_auditoria");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            // Sem FK para a organização: o histórico é preservado mesmo se o registro for excluído.
            e.Property(x => x.OrganizacaoId).HasColumnName("organizacao_id");
            e.Property(x => x.Entidade).HasColumnName("entidade").HasMaxLength(20)
                .HasConversion(DbEnum.ConverterEntidadeInteligencia()).IsRequired();
            e.Property(x => x.EntidadeId).HasColumnName("entidade_id");
            e.Property(x => x.Acao).HasColumnName("acao").HasMaxLength(80).IsRequired();
            e.Property(x => x.Detalhe).HasColumnName("detalhe");
            e.Property(x => x.OficialId).HasColumnName("oficial_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").IsRequired();

            e.HasOne(x => x.Oficial).WithMany()
                .HasForeignKey(x => x.OficialId).OnDelete(DeleteBehavior.SetNull);
        });
    }

    /// <summary>Seed dos artigos do código penal (mesmos dados do modo demonstração).</summary>
    public static IEnumerable<CodigoPenalArtigo> SeedCodigoPenal() => new List<CodigoPenalArtigo>
    {
        new() { Id = 1, Artigo = "ART. 01", Crime = "Roubo à Caixa Registradora", Tornozeleira = false, PermiteFianca = true, ValorFianca = 3000m, TempoMeses = 6, ValorMulta = 1500m, Descricao = "Subtração de valores do caixa de estabelecimentos comerciais." },
        new() { Id = 2, Artigo = "ART. 02", Crime = "Roubo a Loja de Conveniência", Tornozeleira = false, PermiteFianca = true, ValorFianca = 3500m, TempoMeses = 8, ValorMulta = 2000m, Descricao = "Assalto a mão armada a lojas de conveniência e postos." },
        new() { Id = 3, Artigo = "ART. 03", Crime = "Assalto ao Banco Central", Tornozeleira = true, PermiteFianca = false, ValorFianca = 0m, TempoMeses = 60, ValorMulta = 25000m, Descricao = "Ação criminosa de alta periculosidade contra instituição bancária federal." },
        new() { Id = 4, Artigo = "ART. 04", Crime = "Sequestro", Tornozeleira = true, PermiteFianca = false, ValorFianca = 0m, TempoMeses = 45, ValorMulta = 20000m, Descricao = "Privação ilegal da liberdade de um cidadão mediante cárcere privado." },
        new() { Id = 5, Artigo = "ART. 05", Crime = "Porte Ilegal de Arma de Fogo", Tornozeleira = false, PermiteFianca = true, ValorFianca = 5000m, TempoMeses = 12, ValorMulta = 4000m, Descricao = "Porte, posse ou transporte de arma de fogo sem autorização legal." },
        new() { Id = 6, Artigo = "ART. 06", Crime = "Tráfico de Drogas", Tornozeleira = true, PermiteFianca = false, ValorFianca = 0m, TempoMeses = 30, ValorMulta = 12000m, Descricao = "Comércio e distribuição de entorpecentes ilícitos." },
        new() { Id = 7, Artigo = "ART. 07", Crime = "Violação de Condicional", Tornozeleira = true, PermiteFianca = false, ValorFianca = 0m, TempoMeses = 20, ValorMulta = 6000m, Descricao = "Descumprimento das condições impostas na liberdade condicional." },
        new() { Id = 8, Artigo = "ART. 08", Crime = "Direção Perigosa", Tornozeleira = false, PermiteFianca = true, ValorFianca = 1200m, TempoMeses = 4, ValorMulta = 800m, Descricao = "Condução de veículo gerando risco à vida no perímetro urbano." },
        new() { Id = 9, Artigo = "ART. 09", Crime = "Resistência à Prisão", Tornozeleira = false, PermiteFianca = true, ValorFianca = 3000m, TempoMeses = 10, ValorMulta = 2500m, Descricao = "Oposição à ação de agente do Estado no cumprimento de ordem legal." },
        new() { Id = 10, Artigo = "ART. 10", Crime = "Homicídio", Tornozeleira = true, PermiteFianca = false, ValorFianca = 0m, TempoMeses = 90, ValorMulta = 40000m, Descricao = "Privação da vida de outro cidadão, isolado ou em conjunto." },
    };
}
